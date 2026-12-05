// Geometri: çokgen, bölmeler, motorlar
import { clamp, DEG } from './utils.js';

export function bbox(p) {
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const [x, y] of p) {
    if (x < minx) minx = x; if (x > maxx) maxx = x;
    if (y < miny) miny = y; if (y > maxy) maxy = y;
  }
  return { minx, miny, maxx, maxy };
}

export function area(p) {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const [a, b] = p[i], [c, d] = p[(i + 1) % p.length];
    s += a * d - c * b;
  }
  return Math.abs(s) / 2;
}

export function inside(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((x - a[0]) * dx + (y - a[1]) * dy) / L : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

export function segCross(ax, ay, bx, by, c, d) {
  const o = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = o(c[0], c[1], d[0], d[1], ax, ay), d2 = o(c[0], c[1], d[0], d[1], bx, by);
  const d3 = o(ax, ay, bx, by, c[0], c[1]), d4 = o(ax, ay, bx, by, d[0], d[1]);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

// --- Düzene (model) bağlı yardımcılar ---
export const wallTop = (m, w) => (w.z1 == null ? m.depth : w.z1);
export const isFullWall = w => w.z0 <= 0.01 && w.z1 == null;

export function fullWallDist(m, x, y) {
  let d = Infinity;
  for (const w of m.walls) if (isFullWall(w)) d = Math.min(d, segDist(x, y, w.a, w.b));
  return d;
}
export const inWater2D = (m, x, y) => inside(x, y, m.tank) && fullWallDist(m, x, y) > 0.6;

// --- Kayalar ---
// Plan görünümünde elipsin yerel eksenleri: u (uzun, rx) ve v (kısa, ry). Açı motorlar gibi saat yönünün tersine.
export const rockAxes = r => {
  const t = r.a * DEG, c = Math.cos(t), s = Math.sin(t);
  return [[c, -s], [s, c]];
};
// Kayanın tabanına göre (x, y) noktasının elips içindeki konumu: 0 merkez, 1 kenar
export function rockE(r, x, y) {
  const [U, V] = rockAxes(r), dx = x - r.x, dy = y - r.y;
  const u = (dx * U[0] + dy * U[1]) / r.rx, v = (dx * V[0] + dy * V[1]) / r.ry;
  return u * u + v * v;
}
// (x, y) sütununda kayanın kapladığı yükseklik aralığı [alt, üst] ya da null
//  block: dik kenarlı, dome: düz tabanlı yarım elipsoid, boulder: tam elipsoid (yuvarlak kaya, alt yüzü de yuvarlak)
export function rockSpan(r, x, y) {
  const e = rockE(r, x, y);
  if (e > 1) return null;
  const H = r.z1 - r.z0, k = Math.sqrt(1 - e);
  if (r.shape === 'block') return [r.z0, r.z1];
  if (r.shape === 'boulder') { const zc = r.z0 + H / 2; return [zc - H / 2 * k, zc + H / 2 * k]; }
  return [r.z0, r.z0 + H * k];
}
// Yarım elipsoid ile tam elipsoidin hacmi aynıdır: (2/3)·π·rx·ry·H
export const rockVolumeCm3 = r => Math.PI * r.rx * r.ry * (r.z1 - r.z0) * (r.shape === 'block' ? 1 : 2 / 3);

// Kendisinden önce eklenen kayaların (i'den küçük sıradakiler) bu kayanın altındaki en yüksek noktası
export function rockSupportZ(m, i) {
  const r = m.rocks[i], [U, V] = rockAxes(r);
  let base = 0;
  const samples = [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]];
  for (let j = 0; j < i; j++) {
    const o = m.rocks[j];
    for (const [a, b] of samples) {
      const x = r.x + U[0] * a * r.rx + V[0] * b * r.ry, y = r.y + U[1] * a * r.rx + V[1] * b * r.ry;
      const sp = rockSpan(o, x, y);
      if (sp && sp[1] > base) base = sp[1];
    }
  }
  return base;
}

// "Otur" işaretli kayaları alttaki kayaların ya da zeminin üstüne yerleştirir; kaya boyu korunur (m'yi değiştirir).
// Yığın sırası listedeki sıradır: sonra eklenen kaya, öncekilerin üstüne oturur.
export function settleRocks(m) {
  for (let i = 0; i < m.rocks.length; i++) {
    const r = m.rocks[i];
    if (!r.sit) continue;
    const H = Math.max(0.5, r.z1 - r.z0);
    r.z0 = clamp(rockSupportZ(m, i), 0, m.depth - 0.5);
    r.z1 = Math.min(m.depth, r.z0 + H);
  }
  return m;
}
export const rocksVolumeL = m => (m.rocks || []).reduce((s, r) => s + rockVolumeCm3(r), 0) / 1000;

// Bir nokta katı mı? (cam dışı, taban altı, yüzey üstü, bir bölmenin ya da kayanın içi)
export function solidAt(m, x, y, z) {
  if (z < 0 || z > m.depth || !inside(x, y, m.tank)) return true;
  for (const w of m.walls) if (z >= w.z0 && z <= wallTop(m, w) && segDist(x, y, w.a, w.b) <= 0.5) return true;
  for (const r of m.rocks || []) { const sp = rockSpan(r, x, y); if (sp && z >= sp[0] && z <= sp[1]) return true; }
  return false;
}

export function crossesWall(m, x0, y0, x1, y1, z) {
  for (const w of m.walls) {
    if (z >= w.z0 - 0.3 && z <= wallTop(m, w) + 0.3 && segCross(x0, y0, x1, y1, w.a, w.b)) return true;
  }
  return false;
}

export const motorDir = p => [
  Math.cos(p.a * DEG) * Math.cos(p.tilt * DEG),
  -Math.sin(p.a * DEG) * Math.cos(p.tilt * DEG),
  Math.sin(p.tilt * DEG)
];
export const motorQ = p => p.q * 1000 / 3600;               // cm³/s
export const motorA = p => Math.PI * (p.d / 10) ** 2 / 4;   // cm²
export const motorU0 = p => motorQ(p) / motorA(p);          // cm/s
// Jetin itkisi (momentum akısı) = ρ·Q·U0 = ρ·Q²/A; su için ρ = 1 g/cm³ → dyn, 1e-5 ile N.
// Aynı debide çıkış çapı büyüdükçe su yavaş çıkar ve itki düşer: karşılıklı motorlarda belirleyici olan budur.
export const motorThrustN = p => motorQ(p) * motorU0(p) * 1e-5;
// Çalışan motorlar arasında en güçlüsüne göre çok zayıf kalanlar: [{ i, ratio, ref }]
export function weakMotors(m, limit = 0.45) {
  const act = m.motors.map((p, i) => ({ p, i })).filter(o => o.p.on && o.p.q > 0);
  if (act.length < 2) return [];
  const best = act.reduce((a, b) => (motorThrustN(b.p) > motorThrustN(a.p) ? b : a));
  const top = motorThrustN(best.p);
  return act.filter(o => o !== best && motorThrustN(o.p) < limit * top)
    .map(o => ({ i: o.i, ratio: motorThrustN(o.p) / top, ref: best.i }));
}
export const returnFlowLh = m => m.motors.filter(p => p.on && p.type === 'return').reduce((s, p) => s + p.q, 0);
// Su hacmi: tank hacminden kayaların hacmi düşülür
export const volumeL = m => Math.max(0, area(m.tank) * m.depth / 1000 - rocksVolumeL(m));
export const intakeActive = m => returnFlowLh(m) > 0;
