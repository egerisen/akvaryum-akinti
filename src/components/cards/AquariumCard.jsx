import { fmt, fmtN } from '../../lib/utils.js';
import { bbox, volumeL, rocksVolumeL } from '../../lib/geometry.js';
import { useStore } from '../../state/runtime.js';
import { setDepth } from '../../state/engine.js';
import { NumRow, InfoRow } from '../fields.jsx';
import { useT, rich } from '../../i18n.js';

export default function AquariumCard() {
  const t = useT();
  const model = useStore(s => s.model);
  const bb = bbox(model.tank);
  return (
    <section className="card">
      <h2>{t('aq.title')}</h2>
      <NumRow label={t('aq.depth')} unit="cm" value={model.depth} min={5} max={200} step={1} dec={1} onCommit={setDepth} />
      <InfoRow label={t('aq.size')}>{fmtN(bb.maxx - bb.minx)} × {fmtN(bb.maxy - bb.miny)} cm</InfoRow>
      {model.rocks.length > 0 && <InfoRow label={t('aq.rocks', { n: model.rocks.length })}>{fmt(rocksVolumeL(model), 1)} L</InfoRow>}
      <InfoRow label={t(model.rocks.length ? 'aq.volNet' : 'aq.vol')}>{fmt(volumeL(model), 0)} L</InfoRow>
    </section>
  );
}
