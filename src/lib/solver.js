// Çözücü yönetimi: başlat, ilerlet, yakınsama, durdur.
// React'ten bağımsızdır; sonuçları kancalar (hooks) üzerinden bildirir.
import { clamp, fmt, EMA_TAU } from './utils.js';
import { buildSetup } from './setup.js';
import { GpuLBM } from './gpu.js';
import { createLbmWorker } from './lbmWorker.js';

const MAX_T = { fast: 20, normal: 35, fine: 60 };

// Hesap döngüsü ekran yenilemesinden bağımsızdır: MessageChannel arka planda da kısıtlanmaz.
// Her tur kısa tutulduğu için (görünürken ~20 ms) tarayıcı arada ekranı çizer ve fareye yanıt verir.
const tickChannel = new MessageChannel();
let tickQueue = [];
tickChannel.port1.onmessage = () => { const q = tickQueue; tickQueue = []; q.forEach(f => f()); };
function nextTick(fn) { tickQueue.push(fn); tickChannel.port2.postMessage(0); }

/**
 * hooks:
 *  getModel()                 → güncel düzen (eski sonuç tespiti için)
 *  onField(field|null)        → yeni (ara) sonuç
 *  onProgress(info|null)      → çalışma durumu (ızgara, süre, değişim hızı)
 *  onStatus(text, kind)       → kullanıcıya mesaj ('', 'ok', 'warn')
 */
export class SolverManager {
  constructor(hooks) {
    this.hooks = hooks;
    this.gpuOK = null;
    this.run = null;
  }

  gpuAvailable() {
    if (this.gpuOK === null) this.gpuOK = GpuLBM.probe();
    return this.gpuOK;
  }

  get running() { return !!this.run; }

  stop(msg) {
    const r = this.run;
    if (!r) { if (msg) this.hooks.onStatus(msg); return; }
    r.dead = true;
    if (r.worker) r.worker.terminate();
    if (r.gpu) r.gpu.dispose();
    this.run = null;
    this.hooks.onStatus(msg || '');
    this.hooks.onProgress(null);
  }

  start(model, quality, attempt = 0) {
    this.stop();
    if (!model.motors.some(p => p.on && p.q > 0)) {
      this.hooks.onField(null);
      this.hooks.onStatus('Aktif motor yok; akış hesaplanmadı.');
      this.hooks.onProgress(null);
      return;
    }
    let S;
    try { S = buildSetup(model, quality, attempt, this.gpuAvailable()); }
    catch (e) { this.hooks.onStatus('Hesap kurulamadı: ' + e.message, 'warn'); return; }
    const now = performance.now();
    const r = this.run = {
      S, attempt, quality, model, steps: 0, simT: 0, hist: [], sig: JSON.stringify(model), spt: 8,
      lastRead: now, t0: now, maxT: MAX_T[quality] || 45, rate: Infinity
    };
    r.maxSteps = Math.ceil(r.maxT / S.dt);
    if (this.gpuAvailable()) {
      try { r.gpu = new GpuLBM(S); r.backend = 'GPU'; }
      catch (e) { console.warn('GPU çözücü kullanılamadı, CPU\'ya geçiliyor:', e); this.gpuOK = false; }
    }
    if (!r.gpu) {
      if (S.N > 40000) { this.start(model, quality, attempt); return; } // CPU sınırına göre yeniden kur
      r.backend = 'CPU';
      const w = r.worker = createLbmWorker();
      w.onmessage = e => {
        if (r.dead) return;
        const m = e.data;
        if (m.type === 'snap') { r.steps = m.steps; this.onSnapshot(r, m.U, false); }
        else if (m.type === 'error') this.onUnstable(r);
      };
      w.onerror = e => { this.stop('Hesap hatası: ' + (e.message || 'bilinmiyor')); };
      w.postMessage({
        nx: S.nx, ny: S.ny, nz: S.nz, type: S.type, vec: S.vec, nb: S.nb, tau0: S.tau0, K: S.K,
        emaEvery: S.emaEvery, alpha: S.alpha, reportMs: 450, maxSteps: r.maxSteps
      });
    } else nextTick(() => this.gpuTick(r));
    this.hooks.onStatus('Hesaplanıyor…');
    this.hooks.onProgress(this.info(r));
  }

  info(r) {
    const S = r.S;
    return {
      backend: r.backend, simT: r.simT, maxT: r.maxT, rate: r.rate,
      nx: S.nx, ny: S.ny, nz: S.nz, h: S.h, nFluid: S.nFluid
    };
  }

  gpuTick(r) {
    if (r.dead) return;
    // Her turda GPU'ya belirli bir süre iş ver: görünürken ~20 ms (arayüz akıcı kalsın), arka planda ~250 ms
    const budget = document.hidden ? 250 : 20;
    const n = Math.max(1, Math.min(Math.round(r.spt), r.maxSteps - r.steps));
    const t0 = performance.now();
    r.gpu.step(n); r.gpu.sync();
    const took = Math.max(0.1, performance.now() - t0);
    r.steps += n;
    r.spt = clamp(0.7 * r.spt + 0.3 * n * budget / took, Math.max(2, r.spt * 0.5), Math.min(20000, r.spt * 2 + 2));
    if (performance.now() - r.lastRead > 400 || r.steps >= r.maxSteps) {
      const buf = r.gpu.readEMA();
      r.lastRead = performance.now();
      if (!this.onSnapshot(r, buf, true)) return;
    }
    nextTick(() => this.gpuTick(r));
  }

  onUnstable(r) {
    this.stop();
    if (r.attempt < 2) {
      this.hooks.onStatus('Hesap kararsızlaştı; daha kararlı ayarlarla yeniden deneniyor…', 'warn');
      this.start(r.model, r.quality, r.attempt + 1);
    } else {
      this.hooks.onStatus('Hesap kararlı hale getirilemedi. Kaliteyi "Hızlı" yapın veya çok yüksek debili/küçük çaplı motorları kontrol edin.', 'warn');
    }
  }

  // Ara sonuç geldi: alanı güncelle, kararlılığı kontrol et. false dönerse çalışma bitti.
  onSnapshot(r, data, isGpu) {
    const S = r.S, sc = S.h / S.dt, U = new Float32Array(S.N * 3);
    let sum = 0, cnt = 0;
    for (let c = 0; c < S.N; c++) {
      if (!S.type[c]) continue;
      const b = isGpu ? 4 * r.gpu.texIdx[c] : 3 * c;
      const ux = data[b] * sc, uy = data[b + 1] * sc, uz = data[b + 2] * sc;
      U[3 * c] = ux; U[3 * c + 1] = uy; U[3 * c + 2] = uz;
      sum += Math.sqrt(ux * ux + uy * uy + uz * uz); cnt++;
    }
    if (!Number.isFinite(sum) || sum / Math.max(cnt, 1) > 1e4) { this.onUnstable(r); return false; }
    r.simT = r.steps * S.dt;
    const mean = sum / Math.max(cnt, 1);
    r.hist.push([r.simT, mean]);
    let rate = Infinity;
    for (let i = r.hist.length - 1; i >= 0; i--) {
      if (r.simT - r.hist[i][0] >= 2) { rate = Math.abs(mean - r.hist[i][1]) / Math.max(mean, 1e-6) / (r.simT - r.hist[i][0]); break; }
    }
    r.rate = rate;
    const converged = r.simT > Math.max(8, 3 * EMA_TAU) && rate < 0.004;
    const field = {
      nx: S.nx, ny: S.ny, nz: S.nz, h: S.h, x0: S.x0, y0: S.y0, type: S.type, U, simTime: r.simT, converged,
      backend: r.backend, sig: r.sig, stale: r.sig !== JSON.stringify(this.hooks.getModel()), dt: S.dt
    };
    this.hooks.onField(field);
    if (converged || r.steps >= r.maxSteps) {
      const msg = converged
        ? `Kararlı akışa ulaşıldı (${fmt(r.simT, 0)} sn simülasyon).`
        : `Süre sınırı doldu (${fmt(r.simT, 0)} sn). Akış hâlâ değişiyor olabilir; "Hassas" kalite daha uzun hesaplar.`;
      const wall = (performance.now() - r.t0) / 1000;
      this.stop();
      this.hooks.onStatus(msg + ` Hesap süresi ${fmt(wall, 0)} sn.`, converged ? 'ok' : 'warn');
      return false;
    }
    this.hooks.onProgress(this.info(r));
    return true;
  }
}
