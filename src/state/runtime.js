// Uygulamanın ortak çalışma zamanı nesneleri.
//  - store: React arayüzünün izlediği durum (düzen, ayarlar, sonuç özetleri)
//  - sim:   büyük / sık değişen hesap verisi (alan, plan, çizgiler, cisimler) — React'e konmaz
//  - view, cam, gfx, ix: tuval görünümü ve fare etkileşimi
import { createStore, makeUseStore } from './store.js';
import { normModel, EXAMPLES, DEFAULT_PREFS, applyPrefs, loadStored } from '../lib/model.js';

const stored = loadStored();
const baseUi = { tool: 'select', sel: null, view: '2d', ...structuredClone(DEFAULT_PREFS) };
const ui = applyPrefs(baseUi, stored?.prefs);
const model = stored ? stored.model : normModel(EXAMPLES.sump());

export const store = createStore({
  model,
  ui,
  hist: { stack: [JSON.stringify(model)], i: 0 },
  hint: null,           // durum çubuğu mesajı { key, p }
  cursor: '',
  solveStatus: { key: '', p: null, kind: '' },
  progress: null,      // çalışan hesabın durumu ya da null
  fieldMeta: null,     // gösterilen sonucun özeti (ızgara, kararlılık, eski mi)
  metrics: null,
  deposit: { res: null, running: false, pct: 0 },
  objCount: 0,
  migrated: !!stored?.migrated
});
export const useStore = makeUseStore(store);

export const sim = {
  field: null,
  plan: null,
  lines2D: [],
  lines3D: null,
  heat: document.createElement('canvas'),
  objs: [],
  depositPts: [],
  parts2D: [],
  need2D: true,
  need3D: true
};

// Düzen ya da ayarlar değiştiğinde tuvaller yeniden çizilsin
store.subscribe((s, p) => {
  if (s.model !== p.model || s.ui !== p.ui) sim.need2D = sim.need3D = true;
});

export const view = { s: 8, ox: 40, oy: 40, userMoved: false };      // 2B plan: ölçek ve kaydırma
export const CAM0 = { yaw: -0.55, pitch: 0.62, zoom: 1, px: 0, py: 0 };
export const cam = { ...CAM0 };                                  // 3B kamera
export const gfx = { SW: 800, SH: 600, DPR: 1, ctx: null, pctx: null, octx: null, CAM: null };
export const ix = { drag: null, hover: null, cursorW: null, polyPts: [], spaceDown: false };
