import { fmtN } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { setMapMode, setZs, setVmax, setLayer } from '../../state/engine.js';
import { Row, NumRow, Check } from '../fields.jsx';
import { useT, rich } from '../../i18n.js';

const LAYERS = ['heat', 'lines', 'particles', 'arrows', 'grid'];

export default function ViewCard() {
  const t = useT();
  const ui = useStore(s => s.ui), depth = useStore(s => s.model.depth);
  return (
    <section className="card">
      <h2>{t('v.title')}</h2>
      <Row label={t('v.map')}>
        <select value={ui.mode} onChange={e => setMapMode(e.target.value)}>
          {['slice', 'bottom', 'mean', 'max'].map(k => <option key={k} value={k}>{t('v.' + k)}</option>)}
        </select>
      </Row>
      {ui.mode === 'slice' && (
        <div>
          <Row label={t('v.zs')}><span className="val">{fmtN(ui.zs)} cm</span></Row>
          <input
            type="range" min={0} max={depth} step={0.5} value={ui.zs}
            onChange={e => setZs(e.target.value, false)}
            onPointerUp={e => setZs(e.currentTarget.value, true)}
            onKeyUp={e => setZs(e.currentTarget.value, true)}
          />
        </div>
      )}
      {LAYERS.map(k => <Check key={k} checked={ui.layers[k]} onChange={v => setLayer(k, v)}>{t('v.' + k)}</Check>)}
      <NumRow label={t('v.vmax')} unit="cm/s" value={ui.vmax} min={2} max={300} step={1} dec={0} onCommit={setVmax} />
    </section>
  );
}
