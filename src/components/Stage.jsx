// Çizim alanı: üç katmanlı tuval, fare etkileşimi ve çizim döngüsü
import { useEffect, useRef } from 'react';
import { clamp, DEG, fmt } from '../lib/utils.js';
import { inside, segDist, inWater2D, area, rockE, rockAxes } from '../lib/geometry.js';
import { planAt } from '../lib/field.js';
import { stepObjects } from '../lib/particles.js';
import { render2D, renderOverlay2D, stepParticles2D, toS, toW, motorHandle, rockHandles } from '../lib/render2d.js';
import { render3D, renderOverlay3D } from '../lib/render3d.js';
import { store, sim, view, cam, gfx, ix } from '../state/runtime.js';
import {
  editModel, commit, select, setTool, hint, setCursor, pruneOutside, fit2D, resetCam, addObj, clearParticles, addRock
} from '../state/engine.js';
import StageOverlays from './StageOverlays.jsx';
import { t } from '../i18n.js';

const snapV = (v, e) => (e && e.altKey ? v : Math.round(v * 2) / 2);

function hitTest(mx, my) {
  const { model, ui } = store.get(), S = ui.sel;
  if (S && S.kind === 'motor' && model.motors[S.i]) {
    const [hx, hy] = motorHandle(model.motors[S.i]);
    if (Math.hypot(mx - hx, my - hy) < 11) return { kind: 'rotate', i: S.i };
  }
  if (S && S.kind === 'rock' && model.rocks[S.i]) {
    const [hu, hv] = rockHandles(model.rocks[S.i]);
    if (Math.hypot(mx - hu[0], my - hu[1]) < 10) return { kind: 'rockRx', i: S.i };
    if (Math.hypot(mx - hv[0], my - hv[1]) < 10) return { kind: 'rockRy', i: S.i };
  }
  if (S && S.kind === 'tank') {
    for (let k = 0; k < model.tank.length; k++) {
      const [sx, sy] = toS(...model.tank[k]);
      if (Math.hypot(mx - sx, my - sy) < 9) return { kind: 'vertex', i: k };
    }
    for (let k = 0; k < model.tank.length; k++) {
      const A = model.tank[k], B = model.tank[(k + 1) % model.tank.length];
      const [sx, sy] = toS((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
      if (Math.hypot(mx - sx, my - sy) < 8) return { kind: 'mid', i: k };
    }
  }
  if (S && S.kind === 'wall' && model.walls[S.i]) {
    const w = model.walls[S.i];
    for (const e of ['a', 'b']) { const [sx, sy] = toS(...w[e]); if (Math.hypot(mx - sx, my - sy) < 9) return { kind: 'wallEnd', i: S.i, end: e }; }
  }
  for (let i = model.motors.length - 1; i >= 0; i--) {
    const [sx, sy] = toS(model.motors[i].x, model.motors[i].y);
    if (Math.hypot(mx - sx, my - sy) < 12) return { kind: 'motor', i };
  }
  { const [sx, sy] = toS(model.intake.x, model.intake.y); if (Math.abs(mx - sx) < 11 && Math.abs(my - sy) < 11) return { kind: 'intake' }; }
  for (let i = sim.objs.length - 1; i >= 0; i--) {
    const [sx, sy] = toS(sim.objs[i].x, sim.objs[i].y);
    if (Math.hypot(mx - sx, my - sy) < 10) return { kind: 'obj', i };
  }
  const [wx, wy] = toW(mx, my);
  for (let i = model.walls.length - 1; i >= 0; i--) {
    if (segDist(wx, wy, model.walls[i].a, model.walls[i].b) * view.s < 8) return { kind: 'wall', i };
  }
  for (let i = model.rocks.length - 1; i >= 0; i--) if (rockE(model.rocks[i], wx, wy) <= 1) return { kind: 'rock', i };
  if (inside(wx, wy, model.tank)) return { kind: 'tank' };
  return null;
}

export function finishPoly() {
  const pts = [];
  for (const p of ix.polyPts) {
    if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.01) pts.push(p);
  }
  ix.polyPts = [];
  if (pts.length >= 3 && area(pts) > 10) {
    editModel(m => { m.tank = pts; pruneOutside(m); });
    select({ kind: 'tank' }); fit2D(); commit();
  } else hint('hint.minCorners');
  setTool('select');
}

export default function Stage() {
  const stageRef = useRef(null), cvRef = useRef(null), pcRef = useRef(null), ovRef = useRef(null);

  // Tuval boyutu ve çizim döngüsü
  useEffect(() => {
    const stage = stageRef.current, cvs = [cvRef.current, pcRef.current, ovRef.current];
    gfx.ctx = cvs[0].getContext('2d'); gfx.pctx = cvs[1].getContext('2d'); gfx.octx = cvs[2].getContext('2d');
    const resize = () => {
      const r = stage.getBoundingClientRect();
      gfx.SW = Math.max(100, r.width); gfx.SH = Math.max(100, r.height); gfx.DPR = window.devicePixelRatio || 1;
      for (const c of cvs) {
        c.width = Math.round(gfx.SW * gfx.DPR); c.height = Math.round(gfx.SH * gfx.DPR);
        c.style.width = gfx.SW + 'px'; c.style.height = gfx.SH + 'px';
      }
      sim.need2D = sim.need3D = true; sim.parts2D.length = 0;
      if (!view.userMoved) fit2D(); // kullanıcı kaydırmadıysa her boyut değişiminde sığdır
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(stage);

    let raf = 0, lastT = performance.now();
    const frame = t => {
      const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
      const { ui, model } = store.get();
      if (ui.view === '2d') { if (sim.need2D) render2D(); stepParticles2D(dt); }
      else if (sim.need3D) render3D();
      stepObjects(sim.objs, model, sim.field, dt);
      const c = gfx.octx;
      c.setTransform(gfx.DPR, 0, 0, gfx.DPR, 0, 0); c.clearRect(0, 0, gfx.SW, gfx.SH);
      if (ui.view === '3d') renderOverlay3D(c); else renderOverlay2D(c);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  // Fare etkileşimi
  useEffect(() => {
    const stage = stageRef.current;
    const pos = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

    const onDown = e => {
      if (e.target.tagName !== 'CANVAS') return; // rozet, lejant, düğme gibi üst öğeler
      try { stage.setPointerCapture(e.pointerId); } catch { /* yoksay */ }
      const [mx, my] = pos(e);
      const { ui, model } = store.get();
      if (ui.view === '3d') { ix.drag = { type: e.button === 2 || e.shiftKey ? 'pan3' : 'rot3', x: mx, y: my }; return; }
      if (e.button === 1 || (e.button === 0 && ix.spaceDown)) {
        ix.drag = { type: 'pan', x: mx, y: my, ox: view.ox, oy: view.oy }; stage.style.cursor = 'grabbing'; return;
      }
      if (e.button !== 0) return;
      const [wx, wy] = toW(mx, my), sx = snapV(wx, e), sy = snapV(wy, e);
      const t = ui.tool;
      if (t === 'rect') { ix.drag = { type: 'rect', a: [sx, sy], b: [sx, sy] }; return; }
      if (t === 'wall') { ix.drag = { type: 'wall', a: [sx, sy], b: [sx, sy] }; return; }
      if (t === 'rock') {
        if (!inside(wx, wy, model.tank)) { hint('hint.rockInside'); return; }
        ix.drag = { type: 'rockNew', a: [sx, sy], b: [sx, sy] }; return;
      }
      if (t === 'poly') {
        if (ix.polyPts.length >= 3) {
          const [fx, fy] = toS(...ix.polyPts[0]);
          if (Math.hypot(mx - fx, my - fy) < 12) { finishPoly(); return; }
        }
        ix.polyPts.push([sx, sy]); return;
      }
      if (t === 'wave' || t === 'return') {
        if (!inWater2D(model, wx, wy)) { hint('hint.motorInside'); return; }
        const D = model.depth;
        const zNew = f => (ui.mode === 'slice' ? clamp(Math.round(ui.zs), 1, D - 1) : Math.round(D * f));
        editModel(m => m.motors.push(t === 'wave'
          ? { type: 'wave', x: sx, y: sy, z: zNew(0.7), a: 0, tilt: 0, q: 2500, d: 35, on: true }
          : { type: 'return', x: sx, y: sy, z: zNew(0.8), a: 0, tilt: 0, q: 1000, d: 20, on: true }));
        select({ kind: 'motor', i: store.get().model.motors.length - 1 }); setTool('select'); commit(); return;
      }
      if (t === 'intake') {
        if (!inWater2D(model, wx, wy)) { hint('hint.intakeInside'); return; }
        editModel(m => { m.intake.x = sx; m.intake.y = sy; });
        select({ kind: 'intake' }); setTool('select'); commit(); return;
      }
      if (t === 'obj') {
        if (!inWater2D(model, wx, wy)) { hint('hint.objInside'); return; }
        const i = addObj(wx, wy);
        select({ kind: 'obj', i }); setTool('select');
        if (!sim.field) hint('hint.objWaits');
        return;
      }
      const h = hitTest(mx, my);
      if (!h) { select(null); return; }
      switch (h.kind) {
        case 'rotate': ix.drag = { type: 'rotate', i: h.i }; break;
        case 'vertex': ix.drag = { type: 'vertex', i: h.i }; break;
        case 'mid': {
          editModel(m => {
            const A = m.tank[h.i], B = m.tank[(h.i + 1) % m.tank.length];
            m.tank.splice(h.i + 1, 0, [snapV((A[0] + B[0]) / 2, e), snapV((A[1] + B[1]) / 2, e)]);
          });
          ix.drag = { type: 'vertex', i: h.i + 1 }; break;
        }
        case 'wallEnd': ix.drag = { type: 'wallEnd', i: h.i, end: h.end }; break;
        case 'rockRx': ix.drag = { type: 'rockRx', i: h.i }; break;
        case 'rockRy': ix.drag = { type: 'rockRy', i: h.i }; break;
        case 'rock':
          select({ kind: 'rock', i: h.i });
          ix.drag = { type: 'rockMove', i: h.i, off: [model.rocks[h.i].x - wx, model.rocks[h.i].y - wy] }; break;
        case 'motor':
          select({ kind: 'motor', i: h.i });
          ix.drag = { type: 'move', what: 'motor', i: h.i, off: [model.motors[h.i].x - wx, model.motors[h.i].y - wy] }; break;
        case 'intake':
          select({ kind: 'intake' });
          ix.drag = { type: 'move', what: 'intake', off: [model.intake.x - wx, model.intake.y - wy] }; break;
        case 'obj': select({ kind: 'obj', i: h.i }); break;
        case 'wall':
          select({ kind: 'wall', i: h.i });
          ix.drag = { type: 'wallMove', i: h.i, start: [wx, wy], a: [...model.walls[h.i].a], b: [...model.walls[h.i].b] }; break;
        case 'tank': select({ kind: 'tank' }); break;
      }
    };

    const onMove = e => {
      const [mx, my] = pos(e);
      const { ui, model } = store.get(), drag = ix.drag;
      if (ui.view === '3d') {
        if (drag && drag.type === 'rot3') {
          cam.yaw += (mx - drag.x) * 0.008; cam.pitch = clamp(cam.pitch + (my - drag.y) * 0.008, 0.02, Math.PI / 2);
          drag.x = mx; drag.y = my; sim.need3D = true;
        } else if (drag && drag.type === 'pan3') {
          cam.px += mx - drag.x; cam.py += my - drag.y; drag.x = mx; drag.y = my; sim.need3D = true;
        }
        return;
      }
      const [wx, wy] = toW(mx, my), sx = snapV(wx, e), sy = snapV(wy, e);
      ix.cursorW = [sx, sy];
      const a = planAt(sim.plan, wx, wy);
      setCursor(inside(wx, wy, model.tank) ? `x ${fmt(wx, 1)} · y ${fmt(wy, 1)} cm` + (a ? ` · ${t('cur.speed')} ${fmt(a[2], 1)} cm/s` : '') : '');
      if (!drag) {
        const h = ui.tool === 'select' ? hitTest(mx, my) : null;
        ix.hover = h && (h.kind === 'motor' || h.kind === 'wall' || h.kind === 'rock') ? h : null;
        stage.style.cursor = ui.tool !== 'select' ? 'crosshair' : h ? (h.kind === 'tank' ? 'default' : 'pointer') : 'default';
        return;
      }
      switch (drag.type) {
        case 'pan':
          view.ox = drag.ox + mx - drag.x; view.oy = drag.oy + my - drag.y; view.userMoved = true; sim.need2D = true; clearParticles(); break;
        case 'rect': case 'wall': case 'rockNew': drag.b = [sx, sy]; break;
        case 'rockMove': {
          const nx = snapV(wx + drag.off[0], e), ny = snapV(wy + drag.off[1], e);
          if (!inside(nx, ny, model.tank)) break;
          editModel(m => { m.rocks[drag.i].x = nx; m.rocks[drag.i].y = ny; });
          break;
        }
        case 'rockRx': {
          // uzun eksen tutamağı: boyutu ve dönüş açısını birlikte ayarlar
          const r = model.rocks[drag.i], dx = wx - r.x, dy = wy - r.y;
          let ang = Math.atan2(-dy, dx) / DEG; if (!e.altKey) ang = Math.round(ang / 5) * 5;
          const rx = Math.max(0.5, snapV(Math.hypot(dx, dy), e));
          editModel(m => { const q = m.rocks[drag.i]; q.rx = rx; q.a = ((ang % 360) + 360) % 360; });
          break;
        }
        case 'rockRy': {
          const r = model.rocks[drag.i], V = rockAxes(r)[1];
          const ry = Math.max(0.5, snapV(Math.abs((wx - r.x) * V[0] + (wy - r.y) * V[1]), e));
          editModel(m => { m.rocks[drag.i].ry = ry; });
          break;
        }
        case 'rotate': {
          const p = model.motors[drag.i], [px, py] = toS(p.x, p.y);
          let ang = Math.atan2(-(my - py), mx - px) / DEG;
          if (!e.altKey) ang = Math.round(ang / 5) * 5;
          editModel(m => { m.motors[drag.i].a = ((ang % 360) + 360) % 360; });
          break;
        }
        case 'vertex': editModel(m => { m.tank[drag.i] = [sx, sy]; }); break;
        case 'wallEnd': editModel(m => { m.walls[drag.i][drag.end] = [sx, sy]; }); break;
        case 'wallMove': {
          const dx = snapV(wx - drag.start[0], e), dy = snapV(wy - drag.start[1], e);
          editModel(m => { const w = m.walls[drag.i]; w.a = [drag.a[0] + dx, drag.a[1] + dy]; w.b = [drag.b[0] + dx, drag.b[1] + dy]; });
          break;
        }
        case 'move': {
          const nx = snapV(wx + drag.off[0], e), ny = snapV(wy + drag.off[1], e);
          if (!inWater2D(model, nx, ny)) break;
          editModel(m => {
            if (drag.what === 'motor') { m.motors[drag.i].x = nx; m.motors[drag.i].y = ny; }
            else { m.intake.x = nx; m.intake.y = ny; }
          });
          break;
        }
      }
    };

    const onUp = () => {
      const d = ix.drag; ix.drag = null;
      if (!d) return;
      if (d.type === 'pan') { stage.style.cursor = 'default'; return; }
      if (d.type === 'rot3' || d.type === 'pan3') return;
      if (d.type === 'rect') {
        const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), y0 = Math.min(d.a[1], d.b[1]), y1 = Math.max(d.a[1], d.b[1]);
        if (x1 - x0 >= 5 && y1 - y0 >= 5) {
          editModel(m => { m.tank = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; pruneOutside(m); });
          select({ kind: 'tank' }); fit2D(); commit();
        }
        setTool('select'); return;
      }
      if (d.type === 'rockNew') {
        const rx = Math.abs(d.b[0] - d.a[0]) / 2, ry = Math.abs(d.b[1] - d.a[1]) / 2;
        const big = rx >= 1.5 && ry >= 1.5;
        addRock(big ? (d.a[0] + d.b[0]) / 2 : d.a[0], big ? (d.a[1] + d.b[1]) / 2 : d.a[1], rx, ry);
        setTool('select'); return;
      }
      if (d.type === 'wall') {
        if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) >= 1) {
          editModel(m => { m.walls.push({ a: d.a, b: d.b, z0: 0, z1: null }); });
          select({ kind: 'wall', i: store.get().model.walls.length - 1 }); commit();
        }
        setTool('select'); return;
      }
      if (d.type === 'vertex') editModel(m => pruneOutside(m));
      commit();
    };

    const onDbl = e => {
      if (e.target.tagName !== 'CANVAS') return;
      const { ui, model } = store.get();
      if (ui.view === '3d') { resetCam(); return; }
      if (ui.tool === 'poly' && ix.polyPts.length >= 2) { finishPoly(); return; }
      const [mx, my] = pos(e), h = hitTest(mx, my);
      if (h && h.kind === 'vertex' && model.tank.length > 3) {
        editModel(m => { m.tank.splice(h.i, 1); pruneOutside(m); });
        commit(); hint('hint.vertexDeleted');
      }
    };

    const onWheel = e => {
      e.preventDefault();
      if (store.get().ui.view === '3d') { cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0012), 0.25, 8); sim.need3D = true; return; }
      const [mx, my] = pos(e), [wx, wy] = toW(mx, my), k = Math.exp(-e.deltaY * 0.0012);
      view.s = clamp(view.s * k, 0.5, 200); view.ox = mx - wx * view.s; view.oy = my - wy * view.s; view.userMoved = true;
      sim.need2D = true; clearParticles();
    };

    const onLeave = () => { ix.cursorW = null; ix.hover = null; setCursor(''); };
    const noMenu = e => e.preventDefault();

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('dblclick', onDbl);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('contextmenu', noMenu);
    return () => {
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('dblclick', onDbl);
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('contextmenu', noMenu);
    };
  }, []);

  // Araç değişince imleç
  useEffect(() => store.subscribe((s, p) => {
    if (s.ui.tool !== p.ui.tool && stageRef.current) stageRef.current.style.cursor = s.ui.tool === 'select' ? 'default' : 'crosshair';
  }), []);

  return (
    <main id="stage" ref={stageRef}>
      <canvas ref={cvRef} />
      <canvas ref={pcRef} className="passive" />
      <canvas ref={ovRef} className="passive" />
      <StageOverlays />
    </main>
  );
}
