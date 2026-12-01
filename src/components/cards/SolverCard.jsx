import { fmt } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { solver, setQuality, setAuto, startSolve, stopSolve } from '../../state/engine.js';
import { Row, Check } from '../fields.jsx';
import { useT } from '../../i18n.js';

export default function SolverCard() {
  const t = useT();
  const quality = useStore(s => s.ui.quality), auto = useStore(s => s.ui.auto);
  const progress = useStore(s => s.progress), meta = useStore(s => s.fieldMeta), status = useStore(s => s.solveStatus);
  const tag = progress ? progress.backend : meta ? meta.backend : (solver.gpuAvailable() ? 'GPU' : 'CPU');
  const pct = progress ? Math.min(100, 100 * progress.simT / progress.maxT) : meta ? 100 : 0;
  let detail = '';
  if (progress) {
    detail = t('s.detailRun', {
      nx: progress.nx, ny: progress.ny, nz: progress.nz, k: (progress.nFluid / 1000).toFixed(1),
      h: fmt(progress.h, 2), t: fmt(progress.simT, 1), max: progress.maxT
    }) + (Number.isFinite(progress.rate) ? t('s.rate', { r: fmt(100 * progress.rate, 1) }) : '');
  } else if (meta) {
    detail = t('s.detailDone', { nx: meta.nx, ny: meta.ny, nz: meta.nz, h: fmt(meta.h, 2), t: fmt(meta.simTime, 0) });
  }
  return (
    <section className="card">
      <h2>{t('s.title')} <span className="tag">{tag}</span></h2>
      <Row label={t('s.quality')}>
        <select value={quality} onChange={e => setQuality(e.target.value)}>
          {['fast', 'normal', 'fine'].map(k => <option key={k} value={k}>{t('s.' + k)}</option>)}
        </select>
      </Row>
      <Check checked={auto} onChange={setAuto}>{t('s.auto')}</Check>
      <div className="progress"><i style={{ width: pct + '%' }} /></div>
      <div className={'note' + (status.kind ? ' ' + status.kind : '')}>{status.key ? t(status.key, status.p) : ''}</div>
      <div className="btns">
        <button className="btn primary" onClick={() => startSolve(0)}>{t('s.solve')}</button>
        <button className="btn" disabled={!progress} onClick={() => stopSolve('st.stopped')}>{t('s.stop')}</button>
      </div>
      <div className="note">{detail}</div>
    </section>
  );
}
