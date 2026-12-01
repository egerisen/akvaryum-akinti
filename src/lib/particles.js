// Cisimler ve atık testi: hesaplanan 3B alanda partikül izleme
import { clamp, hyp3, gauss } from './utils.js';
import { solidAt, crossesWall, intakeActive } from './geometry.js';
import { fieldAt } from './field.js';

export const OBJ_COLORS = ['#e8590c', '#7048e8', '#0ca678', '#d6336c', '#1971c2', '#5c940d'];
export const captureR = F => Math.max(2.5, 1.5 * (F ? F.h : 1));

// Bir partikülü dt kadar ilerletir. ws: çökme hızı (cm/s), Dt: türbülans yayılımı (cm²/s)
export function movePart(m, F, p, dt, ws, Dt) {
  const D = m.depth;
  const v1 = fieldAt(F, p.x, p.y, p.z);
  const v = fieldAt(F, p.x + v1[0] * dt * 0.5, p.y + v1[1] * dt * 0.5, p.z + (v1[2] - ws) * dt * 0.5);
  let x = p.x + v[0] * dt, y = p.y + v[1] * dt, z = p.z + (v[2] - ws) * dt;
  if (Dt > 0) { const s = Math.sqrt(2 * Dt * dt); x += s * gauss(); y += s * gauss(); z += s * gauss(); }
  z = clamp(z, 0.2, D - 0.2);
  if (solidAt(m, x, y, z) || crossesWall(m, p.x, p.y, x, y, z)) {
    let ok = false;
    for (const c of [[p.x, y, z], [x, p.y, z], [x, y, p.z], [p.x, p.y, z], [p.x, y, p.z], [x, p.y, p.z]]) {
      if (!solidAt(m, c[0], c[1], c[2]) && !crossesWall(m, p.x, p.y, c[0], c[1], c[2])) { x = c[0]; y = c[1]; z = c[2]; ok = true; break; }
    }
    if (!ok) { x = p.x; y = p.y; z = p.z; }
  }
  p.x = x; p.y = y; p.z = z;
  return hyp3(v[0], v[1], v[2]);
}

export function partStatus(m, F, p, ws, speed) {
  if (intakeActive(m)) {
    const ik = m.intake;
    if (hyp3(p.x - ik.x, p.y - ik.y, p.z - ik.z) < captureR(F)) return 'captured';
  }
  // Zemine ya da bir kayanın / bölmenin üstüne çöktü
  if (ws > 0 && speed < 2 && (p.z <= 0.25 || solidAt(m, p.x, p.y, p.z - 0.5))) return 'settled';
  return null;
}

export function makeObj(x, y, z, index) {
  return { x, y, z, ws: 0, t: 0, dist: 0, sp: 0, status: null, trail: [[x, y, z]], c: OBJ_COLORS[index % OBJ_COLORS.length] };
}

// Cisimleri dt kadar ilerletir (yerinde değiştirir)
export function stepObjects(objs, m, F, dt) {
  if (!F) return;
  for (const o of objs) {
    if (o.status) continue;
    const n = Math.max(1, Math.ceil(dt / 0.02)), d = dt / n;
    for (let s = 0; s < n && !o.status; s++) {
      const x0 = o.x, y0 = o.y, z0 = o.z;
      o.sp = movePart(m, F, o, d, o.ws, 0);
      o.dist += hyp3(o.x - x0, o.y - y0, o.z - z0); o.t += d;
      o.status = partStatus(m, F, o, o.ws, o.sp);
    }
    const last = o.trail[o.trail.length - 1];
    if (hyp3(o.x - last[0], o.y - last[1], o.z - last[2]) > 0.4) {
      o.trail.push([o.x, o.y, o.z]);
      if (o.trail.length > 1500) o.trail.shift();
    }
  }
}
