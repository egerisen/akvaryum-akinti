// Yardımcılar ve sabitler

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const DEG = Math.PI / 180;
export const hyp3 = (a, b, c) => Math.sqrt(a * a + b * b + c * c);
export const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '–');
export const fmtN = v => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : v.toFixed(1));
export const ZERO3 = [0, 0, 0];

export function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// D3Q19 hız kümesi
export const EX = [0, 1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0];
export const EY = [0, 0, 0, 1, -1, 0, 0, 1, -1, -1, 1, 0, 0, 0, 0, 1, -1, 1, -1];
export const EZ = [0, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, 1, -1, -1, 1, 1, -1, -1, 1];
export const WQ = EX.map((_, q) => {
  const s = EX[q] * EX[q] + EY[q] * EY[q] + EZ[q] * EZ[q];
  return s === 0 ? 1 / 3 : s === 1 ? 1 / 18 : 1 / 36;
});
export const OPP = EX.map((_, q) => EX.findIndex((__, j) => EX[j] === -EX[q] && EY[j] === -EY[q] && EZ[j] === -EZ[q]));
export const MIRZ = EX.map((_, q) => EX.findIndex((__, j) => EX[j] === EX[q] && EY[j] === EY[q] && EZ[j] === -EZ[q]));

export const EMA_TAU = 2.5;    // gösterilen alanın zaman ortalaması (sn)
export const NU_WATER = 0.01;  // suyun kinematik viskozitesi (cm²/s)

// Renk skalası (mavi → camgöbeği → yeşil → sarı → kırmızı)
export const STOPS = [
  [0, [24, 64, 200]], [0.2, [28, 140, 235]], [0.42, [40, 200, 200]],
  [0.6, [90, 205, 100]], [0.8, [250, 200, 50]], [1, [230, 60, 50]]
];
export function ramp(t) {
  t = clamp(t, 0, 1);
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [t0, c0] = STOPS[i], [t1, c1] = STOPS[i + 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return STOPS[STOPS.length - 1][1];
}
export const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
