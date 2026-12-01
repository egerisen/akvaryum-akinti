// Düzen (model), örnekler, tarayıcı kaydı
import { clamp } from './utils.js';
import { settleRocks } from './geometry.js';

export const EXAMPLES = {
  sump: () => ({
    depth: 30, tank: [[0, 0], [50, 0], [50, 30], [0, 30]],
    walls: [{ a: [27.5, 0], b: [27.5, 13.5], z0: 0, z1: 26 }, { a: [27.5, 13.5], b: [50, 13.5], z0: 0, z1: null }],
    motors: [{ type: 'return', x: 44, y: 15.5, z: 15, a: 190, tilt: 0, q: 900, d: 16, on: true }],
    intake: { x: 40, y: 5, z: 8 }
  }),
  rect: () => ({
    depth: 45, tank: [[0, 0], [120, 0], [120, 50], [0, 50]], walls: [],
    motors: [
      { type: 'wave', x: 5, y: 6, z: 34, a: -20, tilt: 0, q: 3000, d: 40, on: true },
      { type: 'wave', x: 115, y: 6, z: 34, a: 200, tilt: 0, q: 3000, d: 40, on: true },
      { type: 'return', x: 60, y: 4, z: 38, a: 270, tilt: -10, q: 1500, d: 20, on: true }],
    intake: { x: 114, y: 4, z: 40 }
  }),
  opp: () => ({
    depth: 40, tank: [[0, 0], [100, 0], [100, 40], [0, 40]], walls: [],
    motors: [
      { type: 'wave', x: 6, y: 20, z: 20, a: 0, tilt: 0, q: 2500, d: 35, on: true },
      { type: 'wave', x: 94, y: 20, z: 20, a: 180, tilt: 0, q: 2500, d: 35, on: true }],
    intake: { x: 50, y: 3, z: 35 }
  }),
  reef: () => ({
    depth: 45, tank: [[0, 0], [120, 0], [120, 50], [0, 50]], walls: [],
    rocks: [
      { shape: 'dome', x: 32, y: 30, rx: 20, ry: 13, a: 10, z0: 0, z1: 26 },
      { shape: 'dome', x: 84, y: 32, rx: 18, ry: 12, a: -15, z0: 0, z1: 20 },
      { shape: 'block', x: 58, y: 40, rx: 7, ry: 5, a: 0, z0: 0, z1: 12 },
      { shape: 'boulder', x: 30, y: 31, rx: 9, ry: 7, a: 30, z0: 0, z1: 11, sit: true },
      { shape: 'boulder', x: 86, y: 33, rx: 8, ry: 6, a: -40, z0: 0, z1: 9, sit: true },
      { shape: 'dome', x: 100, y: 12, rx: 9, ry: 6, a: 0, z0: 14, z1: 20, sit: false }
    ],
    motors: [
      { type: 'wave', x: 5, y: 6, z: 34, a: -20, tilt: 0, q: 3000, d: 40, on: true },
      { type: 'wave', x: 115, y: 6, z: 34, a: 200, tilt: 0, q: 3000, d: 40, on: true },
      { type: 'return', x: 60, y: 4, z: 38, a: 270, tilt: -10, q: 1500, d: 20, on: true }],
    intake: { x: 114, y: 4, z: 40 }
  }),
  empty: () => ({ depth: 40, tank: [[0, 0], [100, 0], [100, 40], [0, 40]], walls: [], motors: [], intake: { x: 95, y: 5, z: 35 } })
};

// Örnek adları dil dosyasında: 'ex.<anahtar>'
export const EXAMPLE_LIST = ['sump', 'rect', 'reef', 'opp', 'empty'];

export function normModel(m) {
  const num = (v, d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
  m = m || {};
  const depth = clamp(num(m.depth, 30), 5, 200);
  const tank = Array.isArray(m.tank) && m.tank.length >= 3 ? m.tank.map(p => [num(p[0], 0), num(p[1], 0)]) : EXAMPLES.empty().tank;
  const walls = (Array.isArray(m.walls) ? m.walls : []).filter(w => w && w.a && w.b).map(w => {
    const z0 = clamp(num(w.z0, 0), 0, depth);
    let z1 = w.z1 == null ? null : clamp(num(w.z1, depth), 0, depth);
    if (z1 != null && z1 >= depth - 1e-6) z1 = null;
    return { a: [num(w.a[0], 0), num(w.a[1], 0)], b: [num(w.b[0], 0), num(w.b[1], 0)], z0, z1 };
  });
  const motors = (Array.isArray(m.motors) ? m.motors : []).map(p => ({
    type: p.type === 'wave' ? 'wave' : 'return', x: num(p.x, 0), y: num(p.y, 0),
    z: clamp(num(p.z, depth / 2), 0.5, depth - 0.5), a: ((num(p.a, 0) % 360) + 360) % 360, tilt: clamp(num(p.tilt, 0), -90, 90),
    q: Math.max(0, num(p.q, 0)), d: clamp(num(p.d, 16), 3, 300), on: p.on !== false
  }));
  const ik = m.intake || {};
  const intake = { x: num(ik.x, tank[0][0]), y: num(ik.y, tank[0][1]), z: clamp(num(ik.z, depth / 2), 0.5, depth - 0.5) };
  const rocks = (Array.isArray(m.rocks) ? m.rocks : []).filter(r => r).map(r => normRock(r, depth, num));
  return settleRocks({ version: 3, depth, tank, walls, motors, rocks, intake });
}

// Kaya: tabanı elips (x, y merkez; rx, ry yarı eksen; a dönüş açısı), z0 alt, z1 üst kenar.
// shape 'dome' = yarım elipsoid (kaya yığını), 'boulder' = tam elipsoid (yuvarlak kaya), 'block' = dik kenarlı blok.
// sit: true ise taban yüksekliği alttaki kayalara / zemine göre otomatik bulunur (üst üste dizme).
export function normRock(r, depth, num = (v, d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d)) {
  const z0 = clamp(num(r.z0, 0), 0, depth - 0.5);
  return {
    shape: ['block', 'boulder'].includes(r.shape) ? r.shape : 'dome',
    sit: typeof r.sit === 'boolean' ? r.sit : !(z0 > 0.05),
    x: num(r.x, 0), y: num(r.y, 0),
    rx: clamp(num(r.rx, 8), 0.5, 500), ry: clamp(num(r.ry, 6), 0.5, 500),
    a: ((num(r.a, 0) % 360) + 360) % 360,
    z0, z1: clamp(num(r.z1, depth * 0.4), z0 + 0.5, depth)
  };
}

// --- Tercihler (görünüm ayarları) ---
// Başlangıç dili tarayıcı diline göre: Türkçe ise 'tr', değilse 'en'
const browserLang = () => (typeof navigator !== 'undefined' && /^tr/i.test(navigator.language || '') ? 'tr' : 'en');

export const DEFAULT_PREFS = {
  lang: browserLang(),
  mode: 'slice', zs: 15, vmax: 30, quality: 'normal', auto: true,
  layers: { heat: true, lines: true, particles: true, arrows: false, grid: true, deposits: true }
};

export function prefsOut(ui) {
  return { lang: ui.lang, mode: ui.mode, zs: ui.zs, vmax: ui.vmax, quality: ui.quality, auto: ui.auto, layers: ui.layers };
}

// Doğrulanmış tercihleri ui üzerine uygular, yeni ui döndürür.
export function applyPrefs(ui, p) {
  if (!p) return ui;
  const out = { ...ui, layers: { ...ui.layers } };
  if (['tr', 'en'].includes(p.lang)) out.lang = p.lang;
  if (['slice', 'bottom', 'mean', 'max'].includes(p.mode)) out.mode = p.mode;
  if (Number.isFinite(+p.zs)) out.zs = +p.zs;
  if (Number.isFinite(+p.vmax) && +p.vmax > 0) out.vmax = +p.vmax;
  if (['fast', 'normal', 'fine'].includes(p.quality)) out.quality = p.quality;
  if (typeof p.auto === 'boolean') out.auto = p.auto;
  if (p.layers) for (const k of Object.keys(out.layers)) if (typeof p.layers[k] === 'boolean') out.layers[k] = p.layers[k];
  return out;
}

// --- localStorage ---
const STORE = 'akinti-sim-v3';

export function saveStored(model, ui) {
  try { localStorage.setItem(STORE, JSON.stringify({ model, prefs: prefsOut(ui) })); } catch { /* depolama kapalı olabilir */ }
}

// Eski sürümün (v2) kaydını yeni biçime taşır: konumlar, debiler, açılar korunur.
function migrateV2(old) {
  const dep = +old.dep || 30;
  return normModel({
    depth: dep, tank: old.tank,
    walls: (old.walls || []).map(w => ({ a: w.a, b: w.b, z0: 0, z1: null })),
    motors: (old.pumps || []).map(p => ({ type: 'return', x: p.x, y: p.y, z: p.z ?? dep / 2, a: p.a, tilt: p.tilt ?? 0, q: p.q, d: p.d ?? 16, on: true })),
    intake: { x: old.intake?.x, y: old.intake?.y, z: dep / 2 }
  });
}

// { model, prefs, migrated } ya da null döndürür
export function loadStored() {
  try {
    if (/reset/.test(location.search)) {
      ['akinti-sim-v1', 'akinti-sim-v2', STORE].forEach(k => localStorage.removeItem(k));
      return null;
    }
    const s = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (s && s.model) return { model: normModel(s.model), prefs: s.prefs };
    const old = JSON.parse(localStorage.getItem('akinti-sim-v2') || 'null');
    if (old && Array.isArray(old.tank) && old.tank.length >= 3) {
      return { model: migrateV2(old), prefs: Number.isFinite(+old.zs) ? { zs: +old.zs } : null, migrated: true };
    }
  } catch { /* depolama kapalı */ }
  return null;
}
