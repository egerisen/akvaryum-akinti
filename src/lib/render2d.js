// Çizim: 2B plan (alt katman), hareketli parçacıklar (orta katman), seçim ve taslaklar (üst katman)
import { clamp, DEG, fmtN, ramp, rgba } from './utils.js';
import { bbox, area, isFullWall, wallTop, inWater2D, crossesWall, intakeActive, rockAxes, rockE } from './geometry.js';
import { planAt } from './field.js';
import { store, sim, view, gfx, ix } from '../state/runtime.js';
import { t } from '../i18n.js';

export const toS = (x, y) => [x * view.s + view.ox, y * view.s + view.oy];
export const toW = (sx, sy) => [(sx - view.ox) / view.s, (sy - view.oy) / view.s];

export function tankPath(c, tank, f) {
  c.beginPath();
  tank.forEach(([x, y], i) => { const [sx, sy] = f(x, y); i ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
  c.closePath();
}

export function arrowHead(c, x, y, ang, size, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y);
  c.lineTo(x - size * Math.cos(ang - 0.45), y - size * Math.sin(ang - 0.45));
  c.lineTo(x - size * Math.cos(ang + 0.45), y - size * Math.sin(ang + 0.45));
  c.closePath(); c.fill();
}

// Renkleri parçalar halinde çiz (her parça ortalama hızın rengini alır)
export function drawPolylineColored(c, pts, sps, proj, width, alpha, vmax) {
  c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < pts.length - 1; i += 5) {
    const end = Math.min(pts.length - 1, i + 5);
    let s = 0; for (let k = i; k <= end; k++) s += sps[k]; s /= (end - i + 1);
    c.strokeStyle = rgba(ramp(s / vmax), alpha);
    c.beginPath();
    for (let k = i; k <= end; k++) { const [sx, sy] = proj(pts[k]); k === i ? c.moveTo(sx, sy) : c.lineTo(sx, sy); }
    c.stroke();
  }
}

const roundRect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };

// Kaya tutamakları (ekran koordinatı): uzun eksen ucu (boyut + dönüş), kısa eksen ucu (genişlik)
export function rockHandles(r) {
  const [U, V] = rockAxes(r);
  return [toS(r.x + U[0] * r.rx, r.y + U[1] * r.rx), toS(r.x + V[0] * r.ry, r.y + V[1] * r.ry)];
}
export function rockPath(c, r) {
  const [sx, sy] = toS(r.x, r.y);
  c.beginPath(); c.ellipse(sx, sy, r.rx * view.s, r.ry * view.s, -r.a * Math.PI / 180, 0, Math.PI * 2);
}
// Kayalar: yarı saydam dolgu (üstünden geçen akış görünür kalsın), kubbe için iç halkalar
function drawRocks2D(c, model) {
  for (const r of model.rocks) {
    rockPath(c, r);
    c.fillStyle = 'rgba(120,98,76,0.38)'; c.fill();
    c.strokeStyle = '#5c4b3b'; c.lineWidth = 1.6; c.setLineDash([]); c.stroke();
    if (r.shape === 'dome') {
      const [sx, sy] = toS(r.x, r.y);
      c.strokeStyle = 'rgba(92,75,59,0.45)'; c.lineWidth = 1;
      for (const k of [0.66, 0.33]) {
        c.beginPath(); c.ellipse(sx, sy, r.rx * view.s * k, r.ry * view.s * k, -r.a * Math.PI / 180, 0, Math.PI * 2); c.stroke();
      }
    }
  }
}
function drawRockLabels(c, model) {
  c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'middle';
  model.rocks.forEach((r, i) => {
    // üstünde başka kaya duruyorsa etiketi elipsin alt kenarına kaydır (üstteki kayanın etiketiyle çakışmasın)
    const covered = model.rocks.some((o, j) => j > i && rockE(r, o.x, o.y) < 0.6);
    const V = rockAxes(r)[1], side = V[1] >= 0 ? 1 : -1, k = covered ? 0.72 * side : 0;
    const [sx, sy] = toS(r.x + V[0] * r.ry * k, r.y + V[1] * r.ry * k);
    const label = r.z0 > 0.05 ? `${t('cv.rock')} ${fmtN(r.z0)}–${fmtN(r.z1)} cm` : `${t('cv.rock')} ↑${fmtN(r.z1)} cm`;
    const tw = c.measureText(label).width + 8;
    c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(sx - tw / 2, sy - 8, tw, 16);
    c.fillStyle = '#4a3c2f'; c.fillText(label, sx, sy);
  });
}

export function motorHandle(p) {
  const [sx, sy] = toS(p.x, p.y), a = p.a * DEG;
  return [sx + Math.cos(a) * 34, sy - Math.sin(a) * 34];
}

function drawMotor2D(c, p, i) {
  const [sx, sy] = toS(p.x, p.y), [hx, hy] = motorHandle(p), wave = p.type === 'wave';
  const col = !p.on ? '#adb5bd' : wave ? '#f08c00' : '#0c8599';
  c.strokeStyle = col; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(sx, sy); c.lineTo(hx, hy); c.stroke();
  arrowHead(c, hx, hy, Math.atan2(hy - sy, hx - sx), 8, col);
  c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 2;
  if (wave) {
    c.beginPath(); c.arc(sx, sy, 9, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(sx - 4, sy); c.lineTo(sx + 4, sy); c.moveTo(sx, sy - 4); c.lineTo(sx, sy + 4); c.stroke();
  } else {
    roundRect(c, sx - 8, sy - 8, 16, 16, 4); c.fill(); c.stroke();
    c.beginPath(); c.arc(sx, sy, 3, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  }
  c.font = '600 11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom';
  const label = `M${i + 1} · ${fmtN(p.q)} ${t('unit.lhShort')}`, tw = c.measureText(label).width + 8;
  c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(sx - tw / 2, sy - 29, tw, 16);
  c.fillStyle = '#1d2730'; c.fillText(label, sx, sy - 14);
}

export function render2D() {
  sim.need2D = false;
  const { model, ui } = store.get(), { SW, SH, DPR } = gfx, c = gfx.ctx, plan = sim.plan, F = sim.field;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.clearRect(0, 0, SW, SH);
  const bb = bbox(model.tank);
  // ızgara
  if (ui.layers.grid) {
    const step = view.s * 10 >= 28 ? 10 : view.s * 20 >= 28 ? 20 : 50;
    c.strokeStyle = '#e4eaef'; c.lineWidth = 1; c.beginPath();
    const [wx0, wy0] = toW(0, 0), [wx1, wy1] = toW(SW, SH);
    for (let x = Math.floor(wx0 / step) * step; x <= wx1; x += step) { const sx = Math.round(toS(x, 0)[0]) + 0.5; c.moveTo(sx, 0); c.lineTo(sx, SH); }
    for (let y = Math.floor(wy0 / step) * step; y <= wy1; y += step) { const sy = Math.round(toS(0, y)[1]) + 0.5; c.moveTo(0, sy); c.lineTo(SW, sy); }
    c.stroke();
  }
  // tank ve hız haritası
  tankPath(c, model.tank, toS); c.fillStyle = '#e9f3fa'; c.fill();
  c.save(); tankPath(c, model.tank, toS); c.clip();
  if (plan && ui.layers.heat) {
    const [sx, sy] = toS(plan.x0, plan.y0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.globalAlpha = F && F.stale ? 0.55 : 1;
    c.drawImage(sim.heat, sx, sy, plan.nx * plan.h * view.s, plan.ny * plan.h * view.s);
    c.globalAlpha = 1;
  }
  drawRocks2D(c, model);
  if (plan && ui.layers.lines) {
    for (const L of sim.lines2D) {
      drawPolylineColored(c, L.pts, L.sps, p => toS(p[0], p[1]), 1.6, 0.95, ui.vmax);
      const mid = Math.floor(L.pts.length * 0.55);
      if (mid > 0 && mid < L.pts.length) {
        const [ax, ay] = toS(...L.pts[mid - 1]), [bx, by] = toS(...L.pts[mid]);
        arrowHead(c, bx, by, Math.atan2(by - ay, bx - ax), 6, rgba(ramp(L.sps[mid] / ui.vmax), 1));
      }
    }
  }
  if (plan && ui.layers.arrows) {
    const st = 26;
    for (let sy = st / 2; sy < SH; sy += st) for (let sx = st / 2; sx < SW; sx += st) {
      const [wx, wy] = toW(sx, sy), a = planAt(plan, wx, wy); if (!a || a[2] < 0.3) continue;
      const mg = Math.hypot(a[0], a[1]); if (mg < 1e-3) continue;
      const len = Math.min(st * 0.9, 5 + a[2] * 0.6), ux = a[0] / mg * len / 2, uy = a[1] / mg * len / 2;
      c.strokeStyle = 'rgba(20,30,40,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sx - ux, sy - uy); c.lineTo(sx + ux, sy + uy); c.stroke();
      arrowHead(c, sx + ux, sy + uy, Math.atan2(uy, ux), 5, 'rgba(20,30,40,.75)');
    }
  }
  if (ui.layers.deposits && sim.depositPts.length) {
    c.fillStyle = 'rgba(120,72,30,.85)';
    for (const [x, y] of sim.depositPts) { const [sx, sy] = toS(x, y); c.fillRect(sx - 1.5, sy - 1.5, 3, 3); }
  }
  c.restore();
  tankPath(c, model.tank, toS); c.strokeStyle = '#2b3640'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  // ölçüler
  if (ui.layers.grid) {
    c.fillStyle = '#56656f'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom';
    const [ax, ay] = toS(bb.minx, bb.miny), [bx] = toS(bb.maxx, bb.miny), [, by] = toS(bb.minx, bb.maxy);
    c.fillText(`${fmtN(bb.maxx - bb.minx)} cm`, (ax + bx) / 2, ay - 8);
    c.save(); c.translate(ax - 10, (ay + by) / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'bottom';
    c.fillText(`${fmtN(bb.maxy - bb.miny)} cm`, 0, 0); c.restore();
  }
  drawRockLabels(c, model);
  // bölmeler
  for (const w of model.walls) {
    const [ax, ay] = toS(...w.a), [bx, by] = toS(...w.b), full = isFullWall(w);
    c.lineCap = 'round'; c.strokeStyle = full ? '#2b3640' : '#6b7a86'; c.lineWidth = Math.max(3, 1 * view.s);
    c.setLineDash(full ? [] : [7, 4]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
    if (!full) {
      c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const label = `${fmtN(w.z0)}–${fmtN(wallTop(model, w))} cm`, mx = (ax + bx) / 2, my = (ay + by) / 2;
      const tw = c.measureText(label).width + 8;
      c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(mx - tw / 2, my - 9, tw, 18); c.fillStyle = '#34424e'; c.fillText(label, mx, my);
    }
  }
  // filtre girişi
  {
    const [sx, sy] = toS(model.intake.x, model.intake.y), act = intakeActive(model);
    c.fillStyle = act ? '#495867' : '#c3ccd4'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
    roundRect(c, sx - 8, sy - 8, 16, 16, 3); c.fill(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.beginPath();
    for (const dx of [-3, 0, 3]) { c.moveTo(sx + dx, sy - 4); c.lineTo(sx + dx, sy + 4); }
    c.stroke();
    c.fillStyle = '#34424e'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText(t(act ? 'cv.intake' : 'cv.intakeOff'), sx, sy + 11);
  }
  // motorlar
  model.motors.forEach((p, i) => drawMotor2D(c, p, i));
}

// --- Hareketli parçacıklar (2B, plan alanında) ---
function spawn2D(p, plan, model) {
  for (let t = 0; t < 60; t++) {
    const i = Math.floor(Math.random() * plan.nx), j = Math.floor(Math.random() * plan.ny);
    if (!plan.ok[j * plan.nx + i]) continue;
    p.x = plan.x0 + (i + Math.random()) * plan.h; p.y = plan.y0 + (j + Math.random()) * plan.h;
    if (inWater2D(model, p.x, p.y)) break;
  }
  p.age = 0; p.life = 4 + Math.random() * 8;
}

export function stepParticles2D(dt) {
  const { model, ui } = store.get(), { SW, SH, DPR } = gfx, pctx = gfx.pctx, plan = sim.plan, parts = sim.parts2D;
  const show = ui.view === '2d' && ui.layers.particles && plan;
  pctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!show) { if (parts.length) { pctx.clearRect(0, 0, SW, SH); parts.length = 0; } return; }
  const want = clamp(Math.round(area(model.tank) * view.s * view.s / 450), 150, 1400);
  while (parts.length < want) { const p = {}; spawn2D(p, plan, model); p.age = Math.random() * p.life; parts.push(p); }
  parts.length = Math.min(parts.length, want);
  pctx.save(); pctx.globalCompositeOperation = 'destination-out'; pctx.fillStyle = 'rgba(0,0,0,0.09)'; pctx.fillRect(0, 0, SW, SH); pctx.restore();
  pctx.lineWidth = 1.3; pctx.lineCap = 'round';
  const zw = ui.mode === 'slice' ? ui.zs : 0.5;
  for (const p of parts) {
    p.age += dt;
    const a = planAt(plan, p.x, p.y);
    if (!a || p.age > p.life || a[2] < 0.05) { spawn2D(p, plan, model); continue; }
    const b = planAt(plan, p.x + a[0] * dt * 0.5, p.y + a[1] * dt * 0.5) || a;
    const nx = p.x + b[0] * dt, ny = p.y + b[1] * dt;
    if (!inWater2D(model, nx, ny) || crossesWall(model, p.x, p.y, nx, ny, zw)) { spawn2D(p, plan, model); continue; }
    const [ax, ay] = toS(p.x, p.y), [bx, by] = toS(nx, ny);
    pctx.strokeStyle = 'rgba(15,25,35,0.55)';
    pctx.beginPath(); pctx.moveTo(ax, ay); pctx.lineTo(bx, by); pctx.stroke();
    p.x = nx; p.y = ny;
  }
}

// --- Üst katman: seçim, taslaklar, cisimler ---
export function renderOverlay2D(c) {
  const { model, ui } = store.get();
  const dot = (sx, sy, r = 5, fill = '#fff') => {
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.stroke();
  };
  const S = ui.sel, hover = ix.hover, drag = ix.drag;
  if (hover && (!S || hover.kind !== S.kind || hover.i !== S.i)) {
    c.strokeStyle = 'rgba(28,126,214,.45)'; c.lineWidth = 2;
    if (hover.kind === 'motor' && model.motors[hover.i]) {
      const [sx, sy] = toS(model.motors[hover.i].x, model.motors[hover.i].y);
      c.beginPath(); c.arc(sx, sy, 14, 0, Math.PI * 2); c.stroke();
    }
    if (hover.kind === 'rock' && model.rocks[hover.i]) { rockPath(c, model.rocks[hover.i]); c.lineWidth = 3; c.stroke(); }
    if (hover.kind === 'wall' && model.walls[hover.i]) {
      const w = model.walls[hover.i]; const [ax, ay] = toS(...w.a), [bx, by] = toS(...w.b);
      c.lineWidth = Math.max(6, view.s * 1 + 5); c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    }
  }
  if (S && S.kind === 'tank') {
    model.tank.forEach((A, k) => {
      const B = model.tank[(k + 1) % model.tank.length], [ax, ay] = toS(...A), [bx, by] = toS(...B);
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      c.fillStyle = '#1c7ed6'; c.font = '11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const nxv = -(by - ay), nyv = bx - ax, nl = Math.hypot(nxv, nyv) || 1;
      if (len > 1) c.fillText(`${fmtN(len)} cm`, (ax + bx) / 2 - nxv / nl * 14, (ay + by) / 2 - nyv / nl * 14);
      const [mx, my] = toS((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
      c.beginPath(); c.arc(mx, my, 4, 0, Math.PI * 2); c.fillStyle = 'rgba(28,126,214,.25)'; c.fill();
      c.strokeStyle = '#1c7ed6'; c.lineWidth = 1.5; c.stroke();
    });
    model.tank.forEach(([x, y]) => dot(...toS(x, y)));
  }
  if (S && S.kind === 'wall' && model.walls[S.i]) {
    const w = model.walls[S.i], [ax, ay] = toS(...w.a), [bx, by] = toS(...w.b);
    c.strokeStyle = 'rgba(28,126,214,.5)'; c.lineWidth = Math.max(7, view.s + 6); c.lineCap = 'round';
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    dot(ax, ay); dot(bx, by);
  }
  if (S && S.kind === 'motor' && model.motors[S.i]) {
    const p = model.motors[S.i], [sx, sy] = toS(p.x, p.y);
    c.beginPath(); c.arc(sx, sy, 34, 0, Math.PI * 2); c.setLineDash([3, 4]); c.strokeStyle = 'rgba(28,126,214,.55)'; c.lineWidth = 1; c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(sx, sy, 14, 0, Math.PI * 2); c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.stroke();
    dot(...motorHandle(p), 6);
  }
  if (S && S.kind === 'rock' && model.rocks[S.i]) {
    const r = model.rocks[S.i], [sx, sy] = toS(r.x, r.y), [hu, hv] = rockHandles(r);
    rockPath(c, r); c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(28,126,214,.6)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(...hu); c.moveTo(sx, sy); c.lineTo(...hv); c.stroke();
    dot(...hu, 6); dot(...hv, 5, '#d0e5f8');
  }
  if (S && S.kind === 'intake') {
    const [sx, sy] = toS(model.intake.x, model.intake.y);
    c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.strokeRect(sx - 12, sy - 12, 24, 24);
  }
  // cisimler
  sim.objs.forEach((o, i) => {
    if (o.trail.length > 1) {
      c.beginPath(); o.trail.forEach(([x, y], k) => { const [sx, sy] = toS(x, y); k ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
      c.strokeStyle = o.c; c.globalAlpha = 0.8; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1;
    }
    const [sx, sy] = toS(o.x, o.y);
    c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fillStyle = o.c; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    if (S && S.kind === 'obj' && S.i === i) { c.beginPath(); c.arc(sx, sy, 11, 0, Math.PI * 2); c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.stroke(); }
    c.fillStyle = '#1d2730'; c.font = '600 11px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.fillText(t('id.obj') + (i + 1) + (o.status === 'captured' ? t('cv.captured') : o.status === 'settled' ? t('cv.settled') : ''), sx, sy - 9);
  });
  // çizim taslakları
  c.font = '12px Segoe UI'; c.textAlign = 'center'; c.textBaseline = 'bottom';
  if (drag && drag.type === 'rect') {
    const x0 = Math.min(drag.a[0], drag.b[0]), x1 = Math.max(drag.a[0], drag.b[0]), y0 = Math.min(drag.a[1], drag.b[1]), y1 = Math.max(drag.a[1], drag.b[1]);
    const [a, b] = toS(x0, y0), [cc, d] = toS(x1, y1);
    c.setLineDash([6, 4]); c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.strokeRect(a, b, cc - a, d - b); c.setLineDash([]);
    c.fillStyle = '#1c7ed6'; c.fillText(`${fmtN(x1 - x0)} × ${fmtN(y1 - y0)} cm`, (a + cc) / 2, b - 6);
  }
  if (drag && drag.type === 'rockNew') {
    const [a, b] = toS(...drag.a), [cc, d] = toS(...drag.b);
    c.beginPath(); c.ellipse((a + cc) / 2, (b + d) / 2, Math.abs(cc - a) / 2, Math.abs(d - b) / 2, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(120,98,76,0.3)'; c.fill();
    c.setLineDash([6, 4]); c.strokeStyle = '#5c4b3b'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
    c.fillStyle = '#5c4b3b';
    c.fillText(`${fmtN(Math.abs(drag.b[0] - drag.a[0]))} × ${fmtN(Math.abs(drag.b[1] - drag.a[1]))} cm`, (a + cc) / 2, Math.min(b, d) - 6);
  }
  if (drag && drag.type === 'wall') {
    const [a, b] = toS(...drag.a), [cc, d] = toS(...drag.b);
    c.strokeStyle = '#2b3640'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.lineTo(cc, d); c.stroke();
    c.fillStyle = '#2b3640'; c.fillText(`${fmtN(Math.hypot(drag.b[0] - drag.a[0], drag.b[1] - drag.a[1]))} cm`, (a + cc) / 2, (b + d) / 2 - 8);
  }
  if (ui.tool === 'poly' && ix.polyPts.length) {
    c.beginPath(); ix.polyPts.forEach(([x, y], i) => { const [sx, sy] = toS(x, y); i ? c.lineTo(sx, sy) : c.moveTo(sx, sy); });
    if (ix.cursorW) { const [cx, cy] = toS(...ix.cursorW); c.lineTo(cx, cy); }
    c.strokeStyle = '#1c7ed6'; c.lineWidth = 2; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
    ix.polyPts.forEach(([x, y], i) => dot(...toS(x, y), i === 0 ? 6 : 4, i === 0 ? '#d0e5f8' : '#fff'));
  }
  if (['wave', 'return', 'intake', 'obj', 'rock'].includes(ui.tool) && !drag && ix.cursorW && inWater2D(model, ...ix.cursorW)) {
    const [sx, sy] = toS(...ix.cursorW); c.globalAlpha = 0.5;
    c.fillStyle = { wave: '#f08c00', return: '#0c8599', intake: '#495867', obj: '#e8590c', rock: '#7a6450' }[ui.tool];
    c.beginPath(); c.arc(sx, sy, 8, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  }
}
