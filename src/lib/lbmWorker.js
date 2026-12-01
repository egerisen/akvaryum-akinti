// CPU çözücü (Web Worker): GPU yoksa aynı fizik, açılmış (unrolled) çekirdek.
// Bu fonksiyon kendi kendine yeterlidir; metni bir Blob'a yazılıp worker olarak çalıştırılır
// (böylece derlenmiş tek dosyalık sürüm de çalışır). Dışarıdaki hiçbir değişkene başvurmamalı.
export function lbmWorkerMain() {
  const EX = [0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0];
  const EY = [0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1];
  const EZ = [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1];
  const Q = 19;
  const W = EX.map((_, q) => { const s = EX[q] * EX[q] + EY[q] * EY[q] + EZ[q] * EZ[q]; return s === 0 ? 1 / 3 : s === 1 ? 1 / 18 : 1 / 36; });
  const OPP = EX.map((_, q) => EX.findIndex((__, j) => EX[j] === -EX[q] && EY[j] === -EY[q] && EZ[j] === -EZ[q]));
  const MIRZ = EX.map((_, q) => EX.findIndex((__, j) => EX[j] === EX[q] && EY[j] === EY[q] && EZ[j] === -EZ[q]));
  const lin = (q, a, b, c) => {
    let s = '';
    for (const [k, v] of [[EX[q], a], [EY[q], b], [EZ[q], c]]) { if (k === 1) s += (s ? '+' : '') + v; else if (k === -1) s += '-' + v; }
    return s ? '(' + s + ')' : '0';
  };
  const sum = (coef, nm) => {
    let s = '';
    for (let q = 0; q < Q; q++) { if (coef[q] === 1) s += '+' + nm + q; else if (coef[q] === -1) s += '-' + nm + q; }
    return s || '0';
  };
  function buildKernel() {
    const L = ['let E=0;', 'for(let c=0;c<nF;c++){', 'const b=c*19;'];
    for (let q = 0; q < Q; q++) L.push(`const f${q}=fA[src[b+${q}]];`);
    L.push('const t=typ[c];');
    L.push('const r=' + Array.from({ length: Q }, (_, q) => 'f' + q).join('+') + ';');
    L.push(`const jx=${sum(EX, 'f')},jy=${sum(EY, 'f')},jz=${sum(EZ, 'f')};`);
    L.push('if(t===2||t===3){let vx,vy,vz;if(t===2){vx=V[3*c];vy=V[3*c+1];vz=V[3*c+2];}else{vx=jx/r;vy=jy/r;vz=jz/r;}');
    L.push(`const usq=1.5*(vx*vx+vy*vy+vz*vz);fB[b]=${W[0]}*(1-usq);`);
    for (let q = 1; q < Q; q++) L.push(`{const u=${lin(q, 'vx', 'vy', 'vz')};fB[b+${q}]=${W[q]}*(1+3*u+4.5*u*u-usq);}`);
    L.push('ux[c]=vx;uy[c]=vy;uz[c]=vz;E+=vx*vx+vy*vy+vz*vz;continue;}');
    L.push('let fx=0,fy=0,fz=0;if(t===4){fx=V[3*c];fy=V[3*c+1];fz=V[3*c+2];}');
    L.push('const ir=1/r;const vx=(jx+0.5*fx)*ir,vy=(jy+0.5*fy)*ir,vz=(jz+0.5*fz)*ir;const usq=1.5*(vx*vx+vy*vy+vz*vz);');
    L.push(`const n0=f0-${W[0]}*r*(1-usq);`);
    for (let q = 1; q < Q; q++) L.push(`const a${q}=${lin(q, 'vx', 'vy', 'vz')};const n${q}=f${q}-${W[q]}*r*(1+3*a${q}+4.5*a${q}*a${q}-usq);`);
    const cf = (A, B) => EX.map((_, q) => A[q] * B[q]);
    L.push(`const pxx=${sum(cf(EX, EX), 'n')},pyy=${sum(cf(EY, EY), 'n')},pzz=${sum(cf(EZ, EZ), 'n')},pxy=${sum(cf(EX, EY), 'n')},pxz=${sum(cf(EX, EZ), 'n')},pyz=${sum(cf(EY, EZ), 'n')};`);
    L.push('const Qm=Math.sqrt(pxx*pxx+pyy*pyy+pzz*pzz+2*(pxy*pxy+pxz*pxz+pyz*pyz));const tau=0.5*(tau0+Math.sqrt(tau0*tau0+K*Qm*ir));const om=1/tau;');
    L.push(`if(t===4){const k1=1-0.5*om;const uf=vx*fx+vy*fy+vz*fz;fB[b]=f0-om*n0-k1*${W[0]}*3*uf;`);
    for (let q = 1; q < Q; q++) L.push(`{const e=${lin(q, 'fx', 'fy', 'fz')};fB[b+${q}]=f${q}-om*n${q}+k1*${W[q]}*(3*(e-uf)+9*a${q}*e);}`);
    L.push('}else{');
    for (let q = 0; q < Q; q++) L.push(`fB[b+${q}]=f${q}-om*n${q};`);
    L.push('}ux[c]=vx;uy[c]=vy;uz[c]=vz;E+=vx*vx+vy*vy+vz*vz;}return E;');
    return new Function('fA', 'fB', 'src', 'typ', 'V', 'ux', 'uy', 'uz', 'nF', 'tau0', 'K', L.join('\n'));
  }
  self.onmessage = e => {
    const m = e.data, nx = m.nx, ny = m.ny, nz = m.nz, N = nx * ny * nz, nxy = nx * ny;
    const fl = new Int32Array(N).fill(-1); let nF = 0;
    for (let c = 0; c < N; c++) if (m.type[c]) fl[c] = nF++;
    const cells = new Int32Array(nF), typ = new Uint8Array(nF), V = new Float32Array(nF * 3), src = new Int32Array(nF * Q);
    for (let c = 0; c < N; c++) {
      const f = fl[c]; if (f < 0) continue;
      cells[f] = c; typ[f] = m.type[c]; V[3 * f] = m.vec[3 * c]; V[3 * f + 1] = m.vec[3 * c + 1]; V[3 * f + 2] = m.vec[3 * c + 2];
    }
    for (let f = 0; f < nF; f++) {
      const c = cells[f], w0 = m.nb[2 * c], w1 = m.nb[2 * c + 1];
      src[f * Q] = f * Q;
      for (let q = 1; q < Q; q++) {
        const mode = q < 16 ? (w0 >>> (2 * q)) & 3 : (w1 >>> (2 * (q - 16))) & 3;
        if (mode === 0) src[f * Q + q] = fl[c - EX[q] - EY[q] * nx - EZ[q] * nxy] * Q + q;
        else if (mode === 2) src[f * Q + q] = fl[c - EX[q] - EY[q] * nx] * Q + MIRZ[q];
        else src[f * Q + q] = f * Q + OPP[q];
      }
    }
    let fA = new Float32Array(nF * Q), fB = new Float32Array(nF * Q);
    for (let f = 0; f < nF; f++) for (let q = 0; q < Q; q++) fA[f * Q + q] = W[q];
    const ux = new Float32Array(nF), uy = new Float32Array(nF), uz = new Float32Array(nF);
    const ex = new Float32Array(nF), ey = new Float32Array(nF), ez = new Float32Array(nF);
    const kernel = buildKernel();
    let steps = 0, emaInit = false, last = performance.now();
    while (steps < m.maxSteps) {
      const E = kernel(fA, fB, src, typ, V, ux, uy, uz, nF, m.tau0, m.K);
      const tmp = fA; fA = fB; fB = tmp; steps++;
      if (!(E < 1e12)) { postMessage({ type: 'error' }); return; }
      if (steps % m.emaEvery === 0) {
        if (!emaInit) { ex.set(ux); ey.set(uy); ez.set(uz); emaInit = true; }
        else {
          const a = m.alpha;
          for (let f = 0; f < nF; f++) { ex[f] += a * (ux[f] - ex[f]); ey[f] += a * (uy[f] - ey[f]); ez[f] += a * (uz[f] - ez[f]); }
        }
      }
      const now = performance.now();
      if (now - last > m.reportMs || steps === m.maxSteps) {
        last = now;
        if (!emaInit) { ex.set(ux); ey.set(uy); ez.set(uz); emaInit = true; }
        const U = new Float32Array(N * 3);
        for (let f = 0; f < nF; f++) { const c = cells[f]; U[3 * c] = ex[f]; U[3 * c + 1] = ey[f]; U[3 * c + 2] = ez[f]; }
        postMessage({ type: 'snap', steps, U }, [U.buffer]);
      }
    }
  };
}

export function createLbmWorker() {
  const url = URL.createObjectURL(new Blob(['(' + lbmWorkerMain.toString() + ')()'], { type: 'text/javascript' }));
  const w = new Worker(url);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return w;
}
