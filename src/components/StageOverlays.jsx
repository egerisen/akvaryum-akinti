// Çizim alanının üstündeki küçük göstergeler: harita etiketi, durum rozeti, renk lejantı, sığdır düğmesi
import { fmt, fmtN, STOPS } from '../lib/utils.js';
import { useStore } from '../state/runtime.js';
import { fitView } from '../state/engine.js';

const MODE_NAMES = {
  bottom: 'Dip (zemine en yakın hücre)',
  mean: 'Derinlik boyunca ortalama hız',
  max: 'Derinlik boyunca en yüksek hız'
};

function MapLabel() {
  const mode = useStore(s => s.ui.mode), zs = useStore(s => s.ui.zs), v = useStore(s => s.ui.view);
  const name = mode === 'slice' ? `Yatay kesit: ${fmtN(zs)} cm` : MODE_NAMES[mode];
  return <div className="maplabel">{(v === '3d' ? '3B · ' : '') + name}</div>;
}

function Badge() {
  const progress = useStore(s => s.progress), meta = useStore(s => s.fieldMeta), auto = useStore(s => s.ui.auto);
  const hasMotor = useStore(s => s.model.motors.some(p => p.on && p.q > 0));
  let body;
  if (progress) body = <><b>Hesaplanıyor</b> · {fmt(progress.simT, 1)} sn{meta && meta.stale ? ' · eski sonuç gösteriliyor' : ''}</>;
  else if (!meta) body = hasMotor ? 'Akış henüz hesaplanmadı' : 'Motor ekleyin';
  else if (meta.stale) body = <><b style={{ color: 'var(--warn)' }}>Düzen değişti</b> · {auto ? 'yeniden hesaplanıyor' : '"Hesapla"ya basın'}</>;
  else body = meta.converged
    ? <><b style={{ color: 'var(--ok)' }}>Kararlı akış</b> · {meta.backend}</>
    : <>Sonuç (kararlı değil) · {meta.backend}</>;
  return <div className="badge">{body}</div>;
}

const GRADIENT = `linear-gradient(90deg, ${STOPS.map(([t, c]) => `rgb(${c.join(',')}) ${t * 100}%`).join(', ')})`;

function Legend() {
  const vmax = useStore(s => s.ui.vmax);
  return (
    <div className="legend">
      <div>Su hızı (cm/s)</div>
      <div className="bar" style={{ background: GRADIENT }} />
      <div className="ticks">
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => <span key={i}>{fmtN(vmax * t)}{i === 4 ? '+' : ''}</span>)}
      </div>
    </div>
  );
}

export default function StageOverlays() {
  return (
    <>
      <MapLabel />
      <Badge />
      <Legend />
      <button className="fitbtn" title="Görünümü sığdır (0)" onClick={fitView}>⤢</button>
    </>
  );
}
