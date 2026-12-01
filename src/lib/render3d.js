// Çizim: 3B (dik izdüşüm)
import { clamp, fmtN, ramp, rgba } from './utils.js';
import { bbox, isFullWall, wallTop, motorDir, intakeActive, rockAxes } from './geometry.js';
import { computeLines3D } from './field.js';
import { arrowHead } from './render2d.js';
import { store, sim, cam, gfx } from '../state/runtime.js';
import { t } from '../i18n.js';

function camSetup(model) {
  const D = model.depth, bb = bbox(model.tank), diag = Math.hypot(bb.maxx - bb.minx, bb.maxy - bb.miny, D) || 100;
  return {
    cx: (bb.minx + bb.maxx) / 2, cy: (bb.miny + bb.maxy) / 2, cz: D / 2, s: Math.min(gfx.SW, gfx.SH) * 0.86 * cam.zoom / diag,
    cyw: Math.cos(cam.yaw), syw: Math.sin(cam.yaw), cp: Math.cos(cam.pitch), sp: Math.sin(cam.pitch)
  };
}

// Kaya yüzeyini dörtgen yüzlere böler. Kaya yığını ve yuvarlak kayaya hafif doğal pürüz eklenir (yalnızca görüntü).
function rockFaces(r, seed) {
  const [U, V] = rockAxes(r), H = r.z1 - r.z0, NA = 22;
  const noise = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453; return v - Math.floor(v); };
  const rough = r.shape === 'block' ? 0 : 0.08;
  let prof; // [yarıçap katsayısı, z] halkaları, alttan üste
  if (r.shape === 'block') prof = [[1, r.z0], [1, r.z1]];
  else if (r.shape === 'dome') prof = Array.from({ length: 8 }, (_, j) => { const b = j / 7 * Math.PI / 2; return [Math.cos(b), r.z0 + H * Math.sin(b)]; });
  else prof = Array.from({ length: 11 }, (_, j) => { const b = -Math.PI / 2 + j / 10 * Math.PI; return [Math.cos(b), r.z0 + H / 2 + H / 2 * Math.sin(b)]; });
  const vert = (j, a) => {
    const [k, z] = prof[j], f = a / NA * Math.PI * 2;
    const w = k < 1e-6 ? 1 : 1 + rough * (noise(j, a % NA) - 0.5) * 2;
    const cu = Math.cos(f) * r.rx * k * w, cv = Math.sin(f) * r.ry * k * w;
    return [r.x + U[0] * cu + V[0] * cv, r.y + U[1] * cu + V[1] * cv, z];
  };
  const tone = 0.9 + 0.2 * noise(seed, 3), base = [176 * tone, 154 * tone, 128 * tone];
  const cen = [r.x, r.y, r.z0 + H * (r.shape === 'dome' ? 0.3 : 0.5)];
  const faces = [];
  const add = (pts, fi) => {
    let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
      cx += p[0]; cy += p[1]; cz += p[2];
    }
    cx /= pts.length; cy /= pts.length; cz /= pts.length;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    let n = [nx / l, ny / l, nz / l];
    if (n[0] * (cx - cen[0]) + n[1] * (cy - cen[1]) + n[2] * (cz - cen[2]) < 0) n = n.map(v => -v);
    const t = 0.94 + 0.12 * noise(fi, seed + 7);
    faces.push({ pts, n, cz, col: base.map(v => v * t) });
  };
  for (let j = 0; j < prof.length - 1; j++) for (let a = 0; a < NA; a++) add([vert(j, a), vert(j, a + 1), vert(j + 1, a + 1), vert(j + 1, a)], j * NA + a);
  if (r.shape === 'block') add(Array.from({ length: NA }, (_, a) => vert(1, a)), 999);
  if (r.shape !== 'boulder' && r.z0 > 0.05) add(Array.from({ length: NA }, (_, a) => vert(0, a)), 998);
  return faces;
}

export function P3(x, y, z) {
  const C = gfx.CAM, X = x - C.cx, Y = -(y - C.cy), Z = z - C.cz;
  const x1 = X * C.cyw - Y * C.syw, y1 = X * C.syw + Y * C.cyw;
  return [gfx.SW / 2 + cam.px + x1 * C.s, gfx.SH / 2 + cam.py - (y1 * C.sp + Z * C.cp) * C.s, y1 * C.cp - Z * C.sp];
}

export function render3D() {
  sim.need3D = false;
  const { model, ui } = store.get(), { SW, SH, DPR } = gfx, c = gfx.ctx, plan = sim.plan;
  gfx.CAM = camSetup(model);
  const D = model.depth, T = model.tank;
  c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, SW, SH);
  gfx.pctx.setTransform(DPR, 0, 0, DPR, 0, 0); gfx.pctx.clearRect(0, 0, SW, SH);
  const ctr = P3(gfx.CAM.cx, gfx.CAM.cy, D / 2)[2];
  const faces = T.map((A, k) => {
    const B = T[(k + 1) % T.length];
    const q = [P3(A[0], A[1], 0), P3(B[0], B[1], 0), P3(B[0], B[1], D), P3(A[0], A[1], D)];
    return { q, depth: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4 };
  });
  const poly = (pts, fill, stroke, lw = 1) => {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  };
  // arka camlar
  faces.filter(f => f.depth >= ctr).forEach(f => poly(f.q, 'rgba(160,200,225,0.16)', 'rgba(120,160,190,0.55)'));
  // taban
  poly(T.map(([x, y]) => P3(x, y, 0)), '#e3edf3', '#8aa0ae', 1.2);
  // hız haritası düzlemi (dik izdüşümde afin dönüşümle)
  if (plan && ui.layers.heat) {
    const zp = ui.mode === 'slice' ? clamp(ui.zs, 0, D) : 0.02;
    const o = P3(0, 0, zp), ex = P3(1, 0, zp), ey = P3(0, 1, zp);
    c.save();
    c.setTransform(DPR * (ex[0] - o[0]), DPR * (ex[1] - o[1]), DPR * (ey[0] - o[0]), DPR * (ey[1] - o[1]), DPR * o[0], DPR * o[1]);
    c.beginPath(); T.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
    c.imageSmoothingEnabled = true; c.globalAlpha = ui.mode === 'slice' ? 0.8 : 0.95;
    c.drawImage(sim.heat, plan.x0, plan.y0, plan.nx * plan.h, plan.ny * plan.h);
    c.restore();
    if (ui.mode === 'slice') poly(T.map(([x, y]) => P3(x, y, zp)), null, 'rgba(28,126,214,.55)', 1);
  }
  if (ui.layers.deposits && sim.depositPts.length) {
    c.fillStyle = 'rgba(120,72,30,.85)';
    for (const [x, y] of sim.depositPts) { const [sx, sy] = P3(x, y, 0.1); c.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4); }
  }
  const zp = plan && ui.layers.heat && ui.mode === 'slice' ? clamp(ui.zs, 0, D) : -1;
  // kayaların zemindeki yumuşak gölgesi
  model.rocks.forEach(r => {
    const [U, V] = rockAxes(r), pts = [];
    for (let j = 0; j < 32; j++) {
      const f = j / 32 * Math.PI * 2, cu = Math.cos(f) * r.rx * 1.1, cv = Math.sin(f) * r.ry * 1.1;
      pts.push(P3(r.x + U[0] * cu + V[0] * cv + 0.6, r.y + U[1] * cu + V[1] * cv + 0.6, 0.05));
    }
    poly(pts, `rgba(25,35,45,${r.z0 > 3 ? 0.07 : 0.14})`, null);
  });

  // Derinliğe göre sıralanan sahne öğeleri (uzaktan yakına): kaya yüzleri, bölmeler, akım çizgisi parçaları
  const items = [];
  const C = gfx.CAM, VD = [C.syw * C.cp, -C.cyw * C.cp, -C.sp]; // kameradan uzağa doğru yön (dünya ekseninde)
  // Işık: kameranın sol üstünden; görünen yüzler her açıdan aydınlık kalır
  const LIGHT = (() => { const v = [-VD[0] - 0.35 * C.cyw, -VD[1] - 0.35 * C.syw, -VD[2] + 1.1], l = Math.hypot(...v); return v.map(x => x / l); })();
  model.rocks.forEach((r, ri) => {
    for (const f of rockFaces(r, ri)) {
      if (f.n[0] * VD[0] + f.n[1] * VD[1] + f.n[2] * VD[2] >= 0) continue; // arka yüz
      const pr = f.pts.map(q => P3(q[0], q[1], q[2]));
      const shade = 0.42 + 0.68 * Math.max(0, f.n[0] * LIGHT[0] + f.n[1] * LIGHT[1] + f.n[2] * LIGHT[2]);
      const col = `rgb(${f.col.map(v => Math.round(Math.min(255, v * shade))).join(',')})`;
      const under = f.cz < zp - 0.05; // kesit düzleminin altında kalan yüz: düzlemin arkasından soluk görünsün
      items.push({
        d: pr.reduce((t, q) => t + q[2], 0) / pr.length,
        draw() {
          if (under) c.globalAlpha = 0.82;
          c.beginPath(); pr.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
          c.fillStyle = col; c.fill(); c.strokeStyle = col; c.lineWidth = 0.6; c.stroke();
          c.globalAlpha = 1;
        }
      });
    }
  });
  model.walls.forEach(w => {
    const q = [P3(w.a[0], w.a[1], w.z0), P3(w.b[0], w.b[1], w.z0), P3(w.b[0], w.b[1], wallTop(model, w)), P3(w.a[0], w.a[1], wallTop(model, w))];
    items.push({ d: (q[0][2] + q[2][2]) / 2, draw: () => poly(q, isFullWall(w) ? 'rgba(55,68,80,0.82)' : 'rgba(85,100,112,0.7)', '#2b3640', 1.2) });
  });
  if (ui.layers.lines && sim.field) {
    if (!sim.lines3D) sim.lines3D = computeLines3D(sim.field, model);
    for (const L of sim.lines3D) {
      const pr = L.pts.map(p => P3(p[0], p[1], p[2])), lw = L.motor ? 2 : 1.1, al = L.motor ? 0.95 : 0.5;
      for (let i = 0; i < pr.length - 1; i += 4) {
        const end = Math.min(pr.length - 1, i + 4);
        let sp = 0; for (let k = i; k <= end; k++) sp += L.sps[k];
        const col = rgba(ramp(sp / (end - i + 1) / ui.vmax), al);
        items.push({
          d: (pr[i][2] + pr[end][2]) / 2,
          draw() {
            c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
            c.beginPath(); c.moveTo(pr[i][0], pr[i][1]);
            for (let k = i + 1; k <= end; k++) c.lineTo(pr[k][0], pr[k][1]);
            c.stroke();
          }
        });
      }
    }
  }
  items.sort((x, y) => y.d - x.d);
  for (const it of items) it.draw();
  // motorlar ve filtre girişi
  model.motors.forEach((p, i) => {
    const [fx, fy] = P3(p.x, p.y, 0), [sx, sy] = P3(p.x, p.y, p.z), d = motorDir(p), [tx, ty] = P3(p.x + d[0] * 10, p.y + d[1] * 10, p.z + d[2] * 10);
    const col = !p.on ? '#adb5bd' : p.type === 'wave' ? '#f08c00' : '#0c8599';
    c.setLineDash([2, 3]); c.strokeStyle = 'rgba(43,54,64,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(fx, fy); c.lineTo(sx, sy); c.stroke(); c.setLineDash([]);
    c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(sx, sy); c.lineTo(tx, ty); c.stroke();
    arrowHead(c, tx, ty, Math.atan2(ty - sy, tx - sx), 8, col);
    c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#1d2730'; c.font = '600 11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText('M' + (i + 1), sx, sy - 8);
  });
  {
    const ik = model.intake, [sx, sy] = P3(ik.x, ik.y, ik.z);
    c.fillStyle = intakeActive(model) ? '#495867' : '#c3ccd4'; c.fillRect(sx - 6, sy - 6, 12, 12);
    c.fillStyle = '#34424e'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(t('cv.intake3d'), sx, sy + 8);
  }
  // ön camlar ve kenarlar
  faces.filter(f => f.depth < ctr).forEach(f => poly(f.q, 'rgba(160,200,225,0.10)', 'rgba(90,130,160,0.7)'));
  poly(T.map(([x, y]) => P3(x, y, D)), null, '#2b3640', 1.6);
  // ölçüler
  c.fillStyle = '#41505c'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'middle';
  T.forEach((A, k) => {
    const B = T[(k + 1) % T.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]); if (len < 6) return;
    const [sx, sy] = P3((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 0); c.fillText(`${fmtN(len)} cm`, sx, sy + 12);
  });
  { const [sx, sy] = P3(T[0][0], T[0][1], D / 2); c.textAlign = 'right'; c.fillText(t('cv.depth', { d: fmtN(D) }), sx - 8, sy); }
}

export function renderOverlay3D(c) {
  if (!gfx.CAM) return;
  sim.objs.forEach((o, i) => {
    if (o.trail.length > 1) {
      c.beginPath(); o.trail.forEach(([x, y, z], k) => { const [sx, sy] = P3(x, y, z); k ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
      c.strokeStyle = o.c; c.globalAlpha = 0.85; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
    }
    const [sx, sy] = P3(o.x, o.y, o.z);
    c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fillStyle = o.c; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#1d2730'; c.font = '600 11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(t('id.obj') + (i + 1), sx, sy - 8);
  });
}
