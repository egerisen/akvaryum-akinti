// Uygulama eylemleri: düzen düzenleme, geri alma, hesap yönetimi, görünüm, testler.
import { clamp, fmtN, fmt } from '../lib/utils.js';
import { bbox, area, inside, inWater2D, solidAt, intakeActive, settleRocks } from '../lib/geometry.js';
import { normModel, normRock, EXAMPLES, saveStored, prefsOut, applyPrefs } from '../lib/model.js';
import { buildPlan, buildHeat, computeLines2D, computeMetrics } from '../lib/field.js';
import { SolverManager } from '../lib/solver.js';
import { makeObj, movePart, partStatus } from '../lib/particles.js';
import { store, sim, view, cam, CAM0, gfx, ix } from './runtime.js';

const S = () => store.get();

// =====================================================================
// Mesajlar
// =====================================================================
export const TOOL_HINT = {
  select: 'Öğeleri tıklayıp seçin ve sürükleyin. Motorun yönünü etrafındaki halkadan çevirin. Tekerlek: yakınlaştır, orta tuş: kaydır.',
  rect: 'Bir köşeden karşı köşeye sürükleyerek dikdörtgen tank çizin.',
  poly: 'Köşeleri sırayla tıklayın; ilk noktaya tıklayarak veya çift tıklayarak kapatın. Esc iptal eder.',
  wall: 'Bölmeyi başlangıçtan bitişe sürükleyin. Yüksekliğini sağ panelden ayarlayabilirsiniz (ör. taşma eşiği).',
  wave: 'Akıntı motorunu yerleştirmek için tankın içine tıklayın.',
  return: 'Dönüş pompası çıkışını (sump\'tan gelen su) yerleştirmek için tıklayın.',
  intake: 'Filtre / taşma girişinin yerini tıklayın.',
  obj: 'Cisim bırakmak için tıklayın. Cisim hesaplanan akışla 3B olarak hareket eder.',
  rock: 'Kayayı tıklayarak yerleştirin ya da sürükleyerek tabanını çizin. Yüksekliğini ve şeklini sağ panelden ayarlayın.'
};
const HINT_3D = '3B: sürükleyerek döndürün, Shift veya sağ tuşla kaydırın, tekerlekle yakınlaştırın. Çift tıklama görünümü sıfırlar. Düzenleme 2B planda yapılır.';

export function hint(t) { store.set({ hint: t }); }
export function setCursor(t) { if (S().cursor !== t) store.set({ cursor: t }); }

// =====================================================================
// Düzen, kayıt ve geri alma
// =====================================================================
function setUi(patch) { store.set(s => ({ ui: { ...s.ui, ...patch } })); }
function savePrefs() { saveStored(S().model, S().ui); }

// Düzenin bir kopyasını değiştirir (geri alma kaydı oluşturmaz). Sürükleme sırasında kullanılır.
export function editModel(fn) {
  const m = structuredClone(S().model);
  const r = fn(m);
  settleRocks(m); // üst üste dizilmiş kayaları yeniden oturt
  store.set({ model: m });
  return r;
}

// Geçerli düzeni geri alma geçmişine yazar; değiştiyse kaydeder ve hesabı planlar.
export function commit() {
  const { model, hist } = S();
  const snap = JSON.stringify(model);
  if (hist.stack[hist.i] === snap) return;
  const stack = hist.stack.slice(0, hist.i + 1);
  stack.push(snap);
  if (stack.length > 120) stack.shift();
  store.set({ hist: { stack, i: stack.length - 1 } });
  onModelChanged();
}

export function editAndCommit(fn) { editModel(fn); commit(); }

function onModelChanged() {
  const { model, ui } = S();
  let sel = ui.sel;
  if (sel && sel.kind === 'motor' && !model.motors[sel.i]) sel = null;
  if (sel && sel.kind === 'wall' && !model.walls[sel.i]) sel = null;
  if (sel && sel.kind === 'rock' && !model.rocks[sel.i]) sel = null;
  setUi({ zs: clamp(ui.zs, 0, model.depth), sel });
  saveStored(model, S().ui);
  sim.need2D = sim.need3D = true;
  scheduleSolve();
}

export function undo() {
  const { hist } = S(); if (hist.i <= 0) return;
  const i = hist.i - 1;
  store.set({ hist: { ...hist, i }, model: JSON.parse(hist.stack[i]) });
  setUi({ sel: null });
  onModelChanged();
}
export function redo() {
  const { hist } = S(); if (hist.i >= hist.stack.length - 1) return;
  const i = hist.i + 1;
  store.set({ hist: { ...hist, i }, model: JSON.parse(hist.stack[i]) });
  setUi({ sel: null });
  onModelChanged();
}

export function setModel(m, msg) {
  store.set({ model: normModel(m) });
  setUi({ sel: null });
  sim.objs = []; sim.depositPts = [];
  store.set({ objCount: 0, deposit: { res: null, running: false, pct: 0 } });
  fit2D(); commit();
  if (msg) hint(msg);
}

export function loadExample(key) {
  if (!EXAMPLES[key]) return;
  if (!confirm('Mevcut düzen bu örnekle değiştirilecek (Geri al ile dönebilirsiniz). Devam edilsin mi?')) return;
  setModel(EXAMPLES[key](), 'Örnek yüklendi.');
}

export function exportModel() {
  const { model, ui } = S();
  const blob = new Blob([JSON.stringify({ app: 'akvaryum-akinti', version: 3, model, prefs: prefsOut(ui) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'akvaryum-duzen.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  hint('Düzen "akvaryum-duzen.json" olarak indirildi.');
}

export async function importFile(file) {
  try {
    const data = JSON.parse(await file.text());
    const m = data.model || data;
    if (!Array.isArray(m.tank) || m.tank.length < 3) throw new Error('Dosyada tank bilgisi yok.');
    store.set(s => ({ ui: applyPrefs(s.ui, data.prefs) }));
    setModel(m, 'Düzen dosyadan yüklendi.');
  } catch (err) { alert('Dosya okunamadı: ' + err.message); }
}

export function setDepth(raw) {
  const { model } = S();
  const v = clamp(+raw || model.depth, 5, 200), k = v / model.depth;
  editModel(m => {
    m.depth = v;
    for (const p of m.motors) p.z = clamp(p.z * k, 0.5, v - 0.5);
    m.intake.z = clamp(m.intake.z * k, 0.5, v - 0.5);
    for (const w of m.walls) {
      w.z0 = clamp(w.z0 * k, 0, v);
      if (w.z1 != null) { w.z1 = w.z1 * k; if (w.z1 >= v - 1e-6) w.z1 = null; }
    }
    for (const r of m.rocks) { r.z0 = clamp(r.z0 * k, 0, v - 0.5); r.z1 = clamp(r.z1 * k, r.z0 + 0.5, v); }
  });
  setUi({ zs: clamp(S().ui.zs * k, 0, v) });
  commit();
}

// Tankın dışında kalan motorları siler, filtre girişini içeri taşır (m'yi yerinde değiştirir).
export function pruneOutside(m) {
  const before = m.motors.length;
  m.motors = m.motors.filter(p => inside(p.x, p.y, m.tank));
  m.rocks = m.rocks.filter(r => inside(r.x, r.y, m.tank));
  const nObj = sim.objs.length;
  sim.objs = sim.objs.filter(o => inside(o.x, o.y, m.tank));
  if (sim.objs.length !== nObj) store.set({ objCount: sim.objs.length });
  if (!inside(m.intake.x, m.intake.y, m.tank)) {
    const bb = bbox(m.tank); let best = null, bd = Infinity;
    for (let y = bb.miny; y <= bb.maxy; y += 1) for (let x = bb.minx; x <= bb.maxx; x += 1) {
      if (inWater2D(m, x, y)) { const d = Math.hypot(x - m.intake.x, y - m.intake.y); if (d < bd) { bd = d; best = [x, y]; } }
    }
    if (best) { m.intake.x = best[0]; m.intake.y = best[1]; }
  }
  if (m.motors.length !== before) hint(`${before - m.motors.length} motor tankın dışında kaldığı için silindi.`);
}

// =====================================================================
// Seçim ve araçlar
// =====================================================================
export function select(sel) { setUi({ sel }); }

export function setTool(t) {
  if (S().ui.view === '3d' && t !== 'select') setView('2d');
  ix.polyPts = [];
  setUi({ tool: t });
  hint(TOOL_HINT[t]);
}

export function setView(v) {
  clearParticles();
  if (v === '3d') { setUi({ view: v, tool: 'select' }); hint(HINT_3D); }
  else { setUi({ view: v }); hint(TOOL_HINT[S().ui.tool]); }
}

export function deleteSel() {
  const sel = S().ui.sel; if (!sel) return;
  if (sel.kind === 'obj') { sim.objs.splice(sel.i, 1); store.set({ objCount: sim.objs.length }); select(null); return; }
  const list = { motor: 'motors', wall: 'walls', rock: 'rocks' }[sel.kind];
  if (!list) return;
  editModel(m => { m[list].splice(sel.i, 1); });
  select(null); commit();
}

// Seçili motoru ya da kayayı kopyalar (Ctrl+D)
export function duplicateSel() {
  const sel = S().ui.sel; if (!sel || (sel.kind !== 'motor' && sel.kind !== 'rock')) return;
  const list = sel.kind === 'motor' ? 'motors' : 'rocks', off = sel.kind === 'motor' ? 4 : 6;
  editModel(m => {
    const p = { ...m[list][sel.i] }; p.x += off; p.y += off;
    if (!inWater2D(m, p.x, p.y)) { p.x -= 2 * off; p.y -= 2 * off; }
    m[list].push(p);
    select({ kind: sel.kind, i: m[list].length - 1 });
  });
  commit();
}

// Yeni kaya ekler; boyut verilmezse tanka göre makul bir varsayılan kullanılır
export function addRock(x, y, rx, ry) {
  const { model } = S();
  if (!(rx >= 1.5 && ry >= 1.5)) {
    const bb = bbox(model.tank), L = Math.min(bb.maxx - bb.minx, bb.maxy - bb.miny);
    rx = Math.max(2, Math.round(L * 0.18)); ry = Math.max(1.5, Math.round(L * 0.13));
  }
  editModel(m => {
    m.rocks.push(normRock({ shape: 'dome', x, y, rx, ry, a: 0, z0: 0, z1: Math.round(m.depth * 0.4), sit: true }, m.depth));
    settleRocks(m);
    const r = m.rocks[m.rocks.length - 1];
    if (r.z0 > 0.5) {
      // başka bir kayanın üstüne kondu: yuvarlak, daha alçak bir kaya yap
      r.shape = 'boulder';
      r.z1 = Math.min(m.depth, r.z0 + clamp(Math.round(Math.min(r.rx, r.ry) * 1.4), 2, Math.max(2, m.depth - r.z0)));
    }
    select({ kind: 'rock', i: m.rocks.length - 1 });
  });
  commit();
}

// Yığın sırasını değiştirir (d = -1 alta, +1 üste). Sonraki sıradaki kaya öncekilerin üstüne oturur.
export function moveRockOrder(i, d) {
  const j = i + d, n = S().model.rocks.length;
  if (j < 0 || j >= n) return;
  editModel(m => { const t = m.rocks[i]; m.rocks[i] = m.rocks[j]; m.rocks[j] = t; });
  select({ kind: 'rock', i: j });
  commit();
}

// =====================================================================
// Görünüm
// =====================================================================
export function clearParticles() {
  sim.parts2D.length = 0;
  if (gfx.pctx) { gfx.pctx.setTransform(gfx.DPR, 0, 0, gfx.DPR, 0, 0); gfx.pctx.clearRect(0, 0, gfx.SW, gfx.SH); }
}

export function fit2D() {
  const bb = bbox(S().model.tank), mg = 56, { SW, SH } = gfx;
  const bw = Math.max(1, bb.maxx - bb.minx), bh = Math.max(1, bb.maxy - bb.miny);
  view.s = Math.max(0.5, Math.min((SW - 2 * mg) / bw, (SH - 2 * mg - 30) / bh));
  view.userMoved = false;
  view.ox = (SW - bw * view.s) / 2 - bb.minx * view.s;
  view.oy = (SH - bh * view.s) / 2 - bb.miny * view.s + 6;
  sim.need2D = true; clearParticles();
}

export function resetCam() { Object.assign(cam, CAM0); sim.need3D = true; }

export function fitView() { if (S().ui.view === '3d') resetCam(); else fit2D(); }

// Plan haritasını, ısı görüntüsünü ve 2B akım çizgilerini güncel ayarlarla yeniden kurar
function rebuildPlan() {
  const { model, ui } = S();
  sim.plan = buildPlan(sim.field, ui.mode, ui.zs, model.depth);
  buildHeat(sim.plan, ui.vmax, sim.heat);
  sim.lines2D = computeLines2D(sim.plan, model, ui.mode, ui.zs);
  sim.need2D = sim.need3D = true;
}

export function setMapMode(mode) { setUi({ mode }); savePrefs(); rebuildPlan(); }
export function setZs(zs, save) { setUi({ zs: +zs }); if (save) savePrefs(); rebuildPlan(); }
export function setVmax(raw) {
  const vmax = clamp(+raw || 30, 2, 300);
  setUi({ vmax }); buildHeat(sim.plan, vmax, sim.heat); sim.need2D = sim.need3D = true; savePrefs();
}
export function setLayer(key, on) { setUi({ layers: { ...S().ui.layers, [key]: on } }); savePrefs(); }

// =====================================================================
// Akış hesabı
// =====================================================================
function setFieldMeta() {
  const F = sim.field;
  store.set({
    fieldMeta: F ? { nx: F.nx, ny: F.ny, nz: F.nz, h: F.h, simTime: F.simTime, converged: F.converged, backend: F.backend, stale: !!F.stale } : null
  });
}

export const solver = new SolverManager({
  getModel: () => S().model,
  onField(F) {
    sim.field = F;
    rebuildPlan();
    sim.lines3D = null;
    store.set({ metrics: computeMetrics(F) });
    setFieldMeta();
  },
  onProgress(progress) { store.set({ progress }); },
  onStatus(text, kind = '') { store.set({ solveStatus: { text, kind } }); }
});

let solveTimer = null;
export function scheduleSolve(delay = 700) {
  if (sim.field) { sim.field.stale = true; setFieldMeta(); sim.need2D = true; }
  if (!S().ui.auto) return;
  clearTimeout(solveTimer);
  solveTimer = setTimeout(() => startSolve(0), delay);
}
export function startSolve(attempt = 0) {
  clearTimeout(solveTimer);
  solver.start(S().model, S().ui.quality, attempt);
}
export function stopSolve(msg) { clearTimeout(solveTimer); solver.stop(msg); }

export function setQuality(quality) { setUi({ quality }); savePrefs(); startSolve(0); }
export function setAuto(auto) {
  setUi({ auto }); savePrefs();
  if (auto && (!sim.field || sim.field.stale)) startSolve(0);
}

// =====================================================================
// Cisimler ve atık testi
// =====================================================================
export function addObj(x, y) {
  const { ui, model } = S();
  const z = ui.mode === 'slice' ? clamp(ui.zs, 0.5, model.depth - 0.5) : model.depth / 2;
  sim.objs.push(makeObj(x, y, z, sim.objs.length));
  store.set({ objCount: sim.objs.length });
  return sim.objs.length - 1;
}
export function restartObj(i) {
  const o = sim.objs[i]; if (!o) return;
  const s = o.trail[0];
  Object.assign(o, { x: s[0], y: s[1], z: s[2], t: 0, dist: 0, status: null, trail: [s.slice()] });
}

export function runDepositTest(nIn, wsIn, TIn) {
  const F = sim.field;
  if (!F) { hint('Önce akışı hesaplayın.'); return; }
  if (S().deposit.running) return;
  const model = S().model;
  const n = clamp(Math.round(+nIn || 400), 50, 3000), ws = clamp(+wsIn || 0, 0, 20), T = clamp(+TIn || 120, 5, 1200);
  const bb = bbox(model.tank), D = model.depth, parts = [];
  let guard = 0;
  while (parts.length < n && guard++ < n * 200) {
    const x = bb.minx + Math.random() * (bb.maxx - bb.minx), y = bb.miny + Math.random() * (bb.maxy - bb.miny), z = 0.3 + Math.random() * (D - 0.6);
    if (!solidAt(model, x, y, z)) parts.push({ x, y, z, st: null, t: 0 });
  }
  const metrics = S().metrics;
  const vmax = Math.max(5, metrics ? metrics.max : 20);
  const dt = clamp(0.4 * F.h / vmax, 0.01, 0.1), steps = Math.ceil(T / dt);
  sim.depositPts = [];
  store.set({ deposit: { res: null, running: true, pct: 0 } });
  let step = 0;
  const tick = () => {
    const t0 = performance.now();
    while (step < steps && performance.now() - t0 < 30) {
      for (const p of parts) {
        if (p.st) continue;
        const sp = movePart(model, F, p, dt, ws, 0.3);
        p.t += dt;
        p.st = partStatus(model, F, p, ws, sp);
      }
      step++;
    }
    if (step < steps) {
      store.set({ deposit: { res: null, running: true, pct: Math.round(100 * step / steps) } });
      setTimeout(tick, 0);
      return;
    }
    const cap = parts.filter(p => p.st === 'captured'), set = parts.filter(p => p.st === 'settled');
    sim.depositPts = set.map(p => [p.x, p.y]);
    const res = {
      n: parts.length, cap: cap.length, set: set.length, ws, T,
      capT: cap.length ? cap.reduce((s, p) => s + p.t, 0) / cap.length : NaN,
      intakeActive: intakeActive(model)
    };
    store.set({ deposit: { res, running: false, pct: 100 } });
    sim.need2D = sim.need3D = true;
  };
  tick();
}
export function clearDeposit() {
  sim.depositPts = [];
  store.set({ deposit: { res: null, running: false, pct: 0 } });
  sim.need2D = sim.need3D = true;
}

// =====================================================================
// Başlangıç
// =====================================================================
let started = false;
export function startApp() {
  if (started) return;
  started = true;
  const { migrated, ui } = S();
  setTool('select');
  if (migrated) hint('Önceki düzeniniz aktarıldı. Motorlar "dönüş pompası" olarak alındı; akıntı motoru olanların türünü sağ panelden değiştirin.');
  savePrefs();
  if (ui.auto) startSolve(0);
}

// Sık kullanılan küçük yardımcılar (bileşenler için)
export const tankStats = m => {
  const bb = bbox(m.tank);
  return { w: bb.maxx - bb.minx, h: bb.maxy - bb.miny, area: area(m.tank) };
};
export { fmtN, fmt };
