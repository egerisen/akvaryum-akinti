// Çizim alanının üstündeki küçük göstergeler: harita etiketi, durum rozeti, renk lejantı, sığdır düğmesi
import { fmt, fmtN, STOPS } from '../lib/utils.js';
import { useStore } from '../state/runtime.js';
import { fitView } from '../state/engine.js';
import { useT, rich } from '../i18n.js';

function MapLabel() {
  const t = useT();
  const mode = useStore(s => s.ui.mode), zs = useStore(s => s.ui.zs), v = useStore(s => s.ui.view);
  const name = mode === 'slice' ? t('map.slice', { z: fmtN(zs) }) : t('map.' + mode);
  return <div className="maplabel">{(v === '3d' ? t('map.3dPrefix') : '') + name}</div>;
}

function Badge() {
  const t = useT();
  const progress = useStore(s => s.progress), meta = useStore(s => s.fieldMeta), auto = useStore(s => s.ui.auto);
  const hasMotor = useStore(s => s.model.motors.some(p => p.on && p.q > 0));
  let body;
  if (progress) body = <>{rich(t('badge.solving', { t: fmt(progress.simT, 1) }))}{meta && meta.stale ? t('badge.oldShown') : ''}</>;
  else if (!meta) body = t(hasMotor ? 'badge.notYet' : 'badge.addMotor');
  else if (meta.stale) body = <><b style={{ color: 'var(--warn)' }}>{t('badge.changed')}</b> · {t(auto ? 'badge.resolving' : 'badge.pressSolve')}</>;
  else body = meta.converged
    ? <><b style={{ color: 'var(--ok)' }}>{t('badge.steady')}</b> · {meta.backend}</>
    : <>{t('badge.unsteady')} · {meta.backend}</>;
  return <div className="badge">{body}</div>;
}

const GRADIENT = `linear-gradient(90deg, ${STOPS.map(([t, c]) => `rgb(${c.join(',')}) ${t * 100}%`).join(', ')})`;

function Legend() {
  const t = useT();
  const vmax = useStore(s => s.ui.vmax);
  return (
    <div className="legend">
      <div>{t('legend.title')}</div>
      <div className="bar" style={{ background: GRADIENT }} />
      <div className="ticks">
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => <span key={i}>{fmtN(vmax * t)}{i === 4 ? '+' : ''}</span>)}
      </div>
    </div>
  );
}

export default function StageOverlays() {
  const t = useT();
  return (
    <>
      <MapLabel />
      <Badge />
      <Legend />
      <button className="fitbtn" title={t('fit.tip')} onClick={fitView}>⤢</button>
    </>
  );
}
