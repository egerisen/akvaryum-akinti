// Akış çözücüsü kurulumu: ızgara, motorlar, sınırlar
import { clamp, hyp3, EX, EY, EZ, NU_WATER, EMA_TAU } from './utils.js';
import { bbox, inside, segDist, motorQ, motorA, motorDir, rockSpan } from './geometry.js';

// Hücre tipleri: 0 katı, 1 su, 2 dönüş pompası çıkışı (sabit hız), 3 filtre girişi (sabit basınç), 4 akıntı motoru (itki kuvveti)
export function buildSetup(m, quality, attempt, gpuOK) {
  const tank = m.tank, D = m.depth, bb = bbox(tank);
  const Lx = Math.max(1, bb.maxx - bb.minx), Ly = Math.max(1, bb.maxy - bb.miny);
  const target = { fast: 32, normal: 46, fine: 68 }[quality] || 46;
  let h = Math.max(Lx, Ly) / target;
  h = Math.min(h, D / 5); h = Math.max(h, 0.4);
  const cap = gpuOK ? 520000 : 40000;
  let nx, ny, nz;
  for (let it = 0; it < 100; it++) {
    nx = Math.max(3, Math.ceil(Lx / h)); ny = Math.max(3, Math.ceil(Ly / h)); nz = Math.max(4, Math.round(D / h));
    if (nx * ny * nz <= cap) break;
    h *= 1.06;
  }
  const N = nx * ny * nz, nxy = nx * ny, x0 = bb.minx, y0 = bb.miny;
  const type = new Uint8Array(N), vec = new Float32Array(N * 3), nb = new Uint32Array(N * 2);
  const wr = Math.max(0.71 * h, 0.5); // bölme yarı kalınlığı: çapraz sızıntıyı önler
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cx = x0 + (i + 0.5) * h, cy = y0 + (j + 0.5) * h;
    if (!inside(cx, cy, tank)) continue;
    const blocks = [];
    for (const w of m.walls) if (segDist(cx, cy, w.a, w.b) <= wr) blocks.push([w.z0, w.z1 == null ? 1e9 : w.z1]);
    for (const r of m.rocks || []) { const sp = rockSpan(r, cx, cy); if (sp) blocks.push(sp); }
    for (let k = 0; k < nz; k++) {
      const cz = (k + 0.5) * h; let solid = false;
      for (const [a, b] of blocks) if (cz >= a - 1e-6 && cz <= b + 1e-6) { solid = true; break; }
      if (!solid) type[k * nxy + j * nx + i] = 1;
    }
  }
  const idx = (i, j, k) => k * nxy + j * nx + i;
  const near = (x, y, z, R) => {
    const i0 = Math.floor((x - x0) / h), j0 = Math.floor((y - y0) / h), k0 = Math.floor(z / h), out = [];
    for (let k = k0 - R; k <= k0 + R; k++) for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) {
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
      const c = idx(i, j, k); if (type[c] !== 1) continue;
      out.push({ c, r: [x0 + (i + 0.5) * h - x, y0 + (j + 0.5) * h - y, (k + 0.5) * h - z] });
    }
    return out;
  };
  const specs = []; let Uref = 0, Qret = 0;
  for (const p of m.motors) {
    if (!p.on || p.q <= 0) continue;
    const Q = motorQ(p), A = motorA(p), U0 = Q / A, M = Q * U0, dir = motorDir(p);
    const z = clamp(p.z, 0.5 * h, D - 0.5 * h);
    const proj = r => {
      const ax = r[0] * dir[0] + r[1] * dir[1] + r[2] * dir[2];
      return [ax, Math.sqrt(Math.max(0, r[0] * r[0] + r[1] * r[1] + r[2] * r[2] - ax * ax))];
    };
    if (p.type === 'return') {
      const n = clamp(Math.round(A / (h * h)), 1, 25);
      const cand = near(p.x, p.y, z, Math.ceil(Math.sqrt(n)) + 2)
        .map(o => { const [ax, rad] = proj(o.r); return [o.c, rad * rad + 4 * ax * ax]; })
        .sort((a, b) => a[1] - b[1]).slice(0, n);
      if (!cand.length) continue;
      const Ue = Math.sqrt(M / (cand.length * h * h)); // itkiyi koruyan eşdeğer çıkış hızı
      specs.push({ kind: 2, cells: cand.map(c => c[0]), dir, Ue });
      Uref = Math.max(Uref, Ue); Qret += Q;
    } else {
      const Rd = Math.max(p.d / 20, 0.5 * h);
      let cells = near(p.x, p.y, z, Math.ceil(Rd / h) + 1)
        .filter(o => { const [ax, rad] = proj(o.r); return Math.abs(ax) <= 0.5 * h + 1e-6 && rad <= Rd + 0.35 * h; })
        .map(o => o.c);
      if (!cells.length) {
        const c = near(p.x, p.y, z, 3).sort((a, b) => hyp3(...a.r) - hyp3(...b.r))[0];
        if (!c) continue;
        cells = [c.c];
      }
      const Uw = Math.sqrt(2 * M / (cells.length * h * h)); // itki diski arkasındaki beklenen jet hızı
      specs.push({ kind: 4, cells, dir, M });
      Uref = Math.max(Uref, Uw);
    }
  }
  if (!specs.length) throw Object.assign(new Error('no motor in water'), { key: 'st.noMotorInWater' });
  const uLat = [0.08, 0.06, 0.045][attempt] ?? 0.045; // kafes hızı sınırı (sıkıştırılabilirlik hatasını küçük tutar)
  const dt = uLat * h / Math.max(Uref, 1);
  for (const s of specs) {
    if (s.kind === 2) {
      const u = s.Ue * dt / h;
      for (const c of s.cells) { type[c] = 2; vec[3 * c] = s.dir[0] * u; vec[3 * c + 1] = s.dir[1] * u; vec[3 * c + 2] = s.dir[2] * u; }
    } else {
      const f = (s.M / s.cells.length) * dt * dt / (h * h * h * h);
      for (const c of s.cells) {
        if (type[c] === 2) continue;
        type[c] = 4; vec[3 * c] += s.dir[0] * f; vec[3 * c + 1] += s.dir[1] * f; vec[3 * c + 2] += s.dir[2] * f;
      }
    }
  }
  if (Qret > 0) {
    const o = near(m.intake.x, m.intake.y, clamp(m.intake.z, 0.5 * h, D - 0.5 * h), 3).sort((a, b) => hyp3(...a.r) - hyp3(...b.r))[0];
    if (o) type[o.c] = 3;
  }
  // Her yön için kaynak: 0 komşudan, 1 duvardan geri yansıma, 2 su yüzeyinden aynasal yansıma
  let nFluid = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = idx(i, j, k); if (!type[c]) continue;
    nFluid++;
    let w0 = 0, w1 = 0;
    for (let q = 1; q < 19; q++) {
      const si = i - EX[q], sj = j - EY[q], sk = k - EZ[q]; let mode;
      const inXY = si >= 0 && si < nx && sj >= 0 && sj < ny;
      if (inXY && sk >= 0 && sk < nz && type[idx(si, sj, sk)]) mode = 0;
      else if (inXY && sk >= nz && type[idx(si, sj, k)]) mode = 2;
      else mode = 1;
      if (q < 16) w0 |= mode << (2 * q); else w1 |= mode << (2 * (q - 16));
    }
    nb[2 * c] = w0 >>> 0; nb[2 * c + 1] = w1 >>> 0;
  }
  // Taban viskozite ve Smagorinsky katsayısı serbest yuvarlak jet ölçümlerine göre kalibre edildi (bkz. "Model hakkında")
  const tau0 = Math.max(0.5 + 3 * NU_WATER * dt / (h * h), [0.503, 0.52, 0.56][attempt] ?? 0.56);
  const Cs = [0.12, 0.14, 0.16][attempt] ?? 0.16, K = 18 * Math.SQRT2 * Cs * Cs;
  const emaEvery = Math.max(1, Math.round(0.02 / dt)), alpha = Math.min(1, emaEvery * dt / EMA_TAU);
  return { nx, ny, nz, N, h, x0, y0, dt, type, vec, nb, tau0, K, emaEvery, alpha, nFluid, Qret, depth: D };
}
