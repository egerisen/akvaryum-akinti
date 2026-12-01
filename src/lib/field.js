// Hesaplanan 3B akış alanı → plan (2B) görünümü, hız haritası, akım çizgileri, ölçütler
import { clamp, hyp3, ramp, ZERO3 } from './utils.js';
import { bbox, inWater2D, crossesWall, solidAt, motorDir } from './geometry.js';

// Alan: {nx,ny,nz,h,x0,y0,type,U(cm/s),simTime,converged,backend,sig}
export function fieldAt(F, x, y, z) {
  if (!F) return ZERO3;
  const gx = clamp((x - F.x0) / F.h - 0.5, 0, F.nx - 1), gy = clamp((y - F.y0) / F.h - 0.5, 0, F.ny - 1), gz = clamp(z / F.h - 0.5, 0, F.nz - 1);
  const i0 = gx | 0, j0 = gy | 0, k0 = gz | 0;
  const i1 = i0 + 1 < F.nx ? i0 + 1 : i0, j1 = j0 + 1 < F.ny ? j0 + 1 : j0, k1 = k0 + 1 < F.nz ? k0 + 1 : k0;
  const fx = gx - i0, fy = gy - j0, fz = gz - k0, nx = F.nx, nxy = F.nx * F.ny, U = F.U;
  let ox = 0, oy = 0, oz = 0;
  const add = (i, j, k, w) => {
    if (w > 0) { const c = (k * nxy + j * nx + i) * 3; ox += U[c] * w; oy += U[c + 1] * w; oz += U[c + 2] * w; }
  };
  add(i0, j0, k0, (1 - fx) * (1 - fy) * (1 - fz)); add(i1, j0, k0, fx * (1 - fy) * (1 - fz));
  add(i0, j1, k0, (1 - fx) * fy * (1 - fz)); add(i1, j1, k0, fx * fy * (1 - fz));
  add(i0, j0, k1, (1 - fx) * (1 - fy) * fz); add(i1, j0, k1, fx * (1 - fy) * fz);
  add(i0, j1, k1, (1 - fx) * fy * fz); add(i1, j1, k1, fx * fy * fz);
  return [ox, oy, oz];
}

// Seçilen harita kipine göre 2B alan
export function buildPlan(F, mode, zsIn, depth) {
  if (!F) return null;
  const { nx, ny, nz, h, U, type } = F, nxy = nx * ny;
  const vx = new Float32Array(nxy), vy = new Float32Array(nxy), sp = new Float32Array(nxy), ok = new Uint8Array(nxy);
  const zs = clamp(zsIn, 0, depth);
  const gz = clamp(zs / h - 0.5, 0, nz - 1), ka = gz | 0, kb = Math.min(nz - 1, ka + 1), tz = gz - ka;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c2 = j * nx + i;
    if (mode === 'slice') {
      const a = ka * nxy + c2, b = kb * nxy + c2, wa = type[a] ? 1 - tz : 0, wb = type[b] ? tz : 0, w = wa + wb;
      if (w <= 0) continue;
      const ux = (U[3 * a] * wa + U[3 * b] * wb) / w, uy = (U[3 * a + 1] * wa + U[3 * b + 1] * wb) / w, uz = (U[3 * a + 2] * wa + U[3 * b + 2] * wb) / w;
      vx[c2] = ux; vy[c2] = uy; sp[c2] = hyp3(ux, uy, uz); ok[c2] = 1;
    } else if (mode === 'bottom') {
      for (let k = 0; k < nz; k++) {
        const c = k * nxy + c2;
        if (type[c]) { vx[c2] = U[3 * c]; vy[c2] = U[3 * c + 1]; sp[c2] = hyp3(U[3 * c], U[3 * c + 1], U[3 * c + 2]); ok[c2] = 1; break; }
      }
    } else {
      let sx = 0, sy = 0, ss = 0, n = 0, mx = -1, mvx = 0, mvy = 0;
      for (let k = 0; k < nz; k++) {
        const c = k * nxy + c2; if (!type[c]) continue;
        const s = hyp3(U[3 * c], U[3 * c + 1], U[3 * c + 2]);
        sx += U[3 * c]; sy += U[3 * c + 1]; ss += s; n++;
        if (s > mx) { mx = s; mvx = U[3 * c]; mvy = U[3 * c + 1]; }
      }
      if (!n) continue;
      ok[c2] = 1;
      if (mode === 'mean') { vx[c2] = sx / n; vy[c2] = sy / n; sp[c2] = ss / n; }
      else { vx[c2] = mvx; vy[c2] = mvy; sp[c2] = mx; }
    }
  }
  return { nx, ny, h, x0: F.x0, y0: F.y0, vx, vy, sp, ok };
}

// Hız haritasını küçük bir canvas'a piksel olarak yazar (çizimde büyütülür)
export function buildHeat(P, vmax, canvas) {
  if (!P) return;
  const { nx, ny, sp, ok } = P;
  canvas.width = nx; canvas.height = ny;
  const g = canvas.getContext('2d'), img = g.createImageData(nx, ny), d = img.data;
  for (let c = 0; c < nx * ny; c++) {
    if (!ok[c]) continue;
    const col = ramp(sp[c] / vmax);
    d[4 * c] = col[0]; d[4 * c + 1] = col[1]; d[4 * c + 2] = col[2]; d[4 * c + 3] = 235;
  }
  // Katı sütunların rengini komşulardan doldur (görüntü kenarlarında yumuşatma boşluk bırakmasın)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = j * nx + i; if (ok[c]) continue;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const n = b * nx + a; if (!ok[n]) continue;
      d[4 * c] = d[4 * n]; d[4 * c + 1] = d[4 * n + 1]; d[4 * c + 2] = d[4 * n + 2]; d[4 * c + 3] = 235; break;
    }
  }
  g.putImageData(img, 0, 0);
}

// Plan alanında çift doğrusal örnekleme: [vx, vy, hız] ya da null
export function planAt(P, x, y) {
  if (!P) return null;
  const gx = (x - P.x0) / P.h - 0.5, gy = (y - P.y0) / P.h - 0.5;
  if (gx < -0.5 || gy < -0.5 || gx > P.nx - 0.5 || gy > P.ny - 0.5) return null;
  const cx = clamp(gx, 0, P.nx - 1), cy = clamp(gy, 0, P.ny - 1);
  const i0 = cx | 0, j0 = cy | 0, i1 = Math.min(P.nx - 1, i0 + 1), j1 = Math.min(P.ny - 1, j0 + 1), fx = cx - i0, fy = cy - j0;
  const ic = Math.round(cx), jc = Math.round(cy);
  if (!P.ok[jc * P.nx + ic]) return null;
  let vx = 0, vy = 0, sp = 0, w = 0;
  for (const [i, j, ww] of [[i0, j0, (1 - fx) * (1 - fy)], [i1, j0, fx * (1 - fy)], [i0, j1, (1 - fx) * fy], [i1, j1, fx * fy]]) {
    const c = j * P.nx + i; if (!P.ok[c] || ww <= 0) continue;
    vx += P.vx[c] * ww; vy += P.vy[c] * ww; sp += P.sp[c] * ww; w += ww;
  }
  if (w <= 0) return null;
  return [vx / w, vy / w, sp / w];
}

// Eşit aralıklı akım çizgileri (plan)
export function computeLines2D(P, m, mode, zs) {
  const lines = [];
  if (!P) return lines;
  const W = P.nx * P.h, H = P.ny * P.h, sep = Math.max(W, H) / 26, cs = sep / 2;
  const ow = Math.ceil(W / cs) + 1, oh = Math.ceil(H / cs) + 1, occ = new Int32Array(ow * oh).fill(-1);
  const cellOf = (x, y) => clamp(Math.floor((y - P.y0) / cs), 0, oh - 1) * ow + clamp(Math.floor((x - P.x0) / cs), 0, ow - 1);
  const ds = 0.45 * P.h;
  const zw = mode === 'slice' ? zs : 0.5;
  let id = 0, seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const trace = (x, y, sgn, me) => {
    const pts = [], sps = [];
    for (let s = 0; s < 500; s++) {
      const a = planAt(P, x, y); if (!a) break;
      const mg = Math.hypot(a[0], a[1]); if (a[2] < 0.25 || mg < 1e-4) break;
      const mx = x + sgn * a[0] / mg * ds * 0.5, my = y + sgn * a[1] / mg * ds * 0.5;
      const b = planAt(P, mx, my); if (!b) break;
      const mb = Math.hypot(b[0], b[1]); if (mb < 1e-4) break;
      const nx = x + sgn * b[0] / mb * ds, ny = y + sgn * b[1] / mb * ds;
      if (!inWater2D(m, nx, ny) || crossesWall(m, x, y, nx, ny, zw)) break;
      const oc = cellOf(nx, ny);
      if (occ[oc] !== -1 && occ[oc] !== me) break;
      occ[oc] = me; x = nx; y = ny; pts.push([x, y]); sps.push(b[2]);
    }
    return [pts, sps];
  };
  for (let gy = P.y0 + sep / 2; gy < P.y0 + H; gy += sep) for (let gx = P.x0 + sep / 2; gx < P.x0 + W; gx += sep) {
    const x = gx + (rnd() - 0.5) * sep * 0.6, y = gy + (rnd() - 0.5) * sep * 0.6;
    const a = planAt(P, x, y); if (!a || a[2] < 0.4 || !inWater2D(m, x, y)) continue;
    if (occ[cellOf(x, y)] !== -1) continue;
    const me = id++; occ[cellOf(x, y)] = me;
    const [bp, bs] = trace(x, y, -1, me), [fp, fs] = trace(x, y, 1, me);
    const pts = bp.reverse().concat([[x, y]], fp), sps = bs.reverse().concat([a[2]], fs);
    if (pts.length >= 6) lines.push({ pts, sps, back: bp.length });
  }
  return lines;
}

// 3B akım çizgileri: motor çıkışlarından ve hacimden başlatılır
export function computeLines3D(F, m) {
  const lines = [];
  if (!F) return lines;
  const D = m.depth, bb = bbox(m.tank), L = Math.max(bb.maxx - bb.minx, bb.maxy - bb.miny);
  const ds = 0.6 * F.h, maxSteps = Math.ceil(3.5 * (L + D) / ds);
  const trace = (x, y, z, sgn) => {
    const pts = [], sps = [];
    for (let s = 0; s < maxSteps; s++) {
      const a = fieldAt(F, x, y, z), mg = hyp3(a[0], a[1], a[2]); if (mg < 0.35) break;
      const b = fieldAt(F, x + sgn * a[0] / mg * ds * 0.5, y + sgn * a[1] / mg * ds * 0.5, z + sgn * a[2] / mg * ds * 0.5), mb = hyp3(b[0], b[1], b[2]);
      if (mb < 0.2) break;
      const nx = x + sgn * b[0] / mb * ds, ny = y + sgn * b[1] / mb * ds, nz = z + sgn * b[2] / mb * ds;
      if (solidAt(m, nx, ny, nz) || crossesWall(m, x, y, nx, ny, nz)) break;
      x = nx; y = ny; z = nz; pts.push([x, y, z]); sps.push(mb);
    }
    return [pts, sps];
  };
  for (const p of m.motors) {
    if (!p.on || p.q <= 0) continue;
    const d = motorDir(p), r = Math.max(p.d / 20, 0.7 * F.h);
    let ax = [-d[1], d[0], 0]; if (Math.hypot(ax[0], ax[1]) < 1e-6) ax = [1, 0, 0];
    const al = hyp3(...ax); ax = ax.map(v => v / al);
    const bx = [d[1] * ax[2] - d[2] * ax[1], d[2] * ax[0] - d[0] * ax[2], d[0] * ax[1] - d[1] * ax[0]];
    for (let n = 0; n < 8; n++) {
      const t = n / 8 * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r;
      const x = p.x + d[0] * 1.2 * F.h + ax[0] * c + bx[0] * s, y = p.y + d[1] * 1.2 * F.h + ax[1] * c + bx[1] * s;
      const z = clamp(p.z + d[2] * 1.2 * F.h + ax[2] * c + bx[2] * s, 0.3, D - 0.3);
      if (solidAt(m, x, y, z)) continue;
      const [fp, fs] = trace(x, y, z, 1);
      if (fp.length > 4) lines.push({ pts: fp, sps: fs, motor: true });
    }
  }
  let seed = 777; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const sep = L / 7;
  for (let z = D / 6; z < D; z += D / 3) for (let y = bb.miny + sep / 2; y < bb.maxy; y += sep) for (let x = bb.minx + sep / 2; x < bb.maxx; x += sep) {
    const sx = x + (rnd() - 0.5) * sep * 0.5, sy = y + (rnd() - 0.5) * sep * 0.5, sz = z + (rnd() - 0.5) * D * 0.15;
    if (solidAt(m, sx, sy, sz) || hyp3(...fieldAt(F, sx, sy, sz)) < 0.5) continue;
    const [bp, bs] = trace(sx, sy, sz, -1), [fp, fs] = trace(sx, sy, sz, 1);
    const pts = bp.reverse().concat(fp), sps = bs.reverse().concat(fs);
    if (pts.length > 6) lines.push({ pts, sps, motor: false });
  }
  return lines;
}

export function computeMetrics(F) {
  if (!F) return null;
  const { nx, ny, nz, type, U } = F, nxy = nx * ny;
  let n = 0, sum = 0, max = 0; const bins = [0, 0, 0, 0];
  for (let c = 0; c < nxy * nz; c++) {
    if (!type[c]) continue;
    const s = hyp3(U[3 * c], U[3 * c + 1], U[3 * c + 2]);
    n++; sum += s; if (s > max) max = s;
    bins[s < 1 ? 0 : s < 5 ? 1 : s < 15 ? 2 : 3]++;
  }
  let bn = 0, bs = 0, bstill = 0;
  for (let c2 = 0; c2 < nxy; c2++) for (let k = 0; k < nz; k++) {
    const c = k * nxy + c2; if (!type[c]) continue;
    const s = hyp3(U[3 * c], U[3 * c + 1], U[3 * c + 2]); bn++; bs += s; if (s < 2) bstill++; break;
  }
  return {
    mean: n ? sum / n : 0, max, bins: bins.map(b => (n ? b / n : 0)),
    bottomMean: bn ? bs / bn : 0, bottomStill: bn ? bstill / bn : 0
  };
}
