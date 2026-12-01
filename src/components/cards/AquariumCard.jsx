import { fmt, fmtN } from '../../lib/utils.js';
import { bbox, volumeL, rocksVolumeL } from '../../lib/geometry.js';
import { useStore } from '../../state/runtime.js';
import { setDepth } from '../../state/engine.js';
import { NumRow, InfoRow } from '../fields.jsx';

export default function AquariumCard() {
  const model = useStore(s => s.model);
  const bb = bbox(model.tank);
  return (
    <section className="card">
      <h2>Akvaryum</h2>
      <NumRow label="Su derinliği" unit="cm" value={model.depth} min={5} max={200} step={1} dec={1} onCommit={setDepth} />
      <InfoRow label="Tank ölçüsü (plan)">{fmtN(bb.maxx - bb.minx)} × {fmtN(bb.maxy - bb.miny)} cm</InfoRow>
      {model.rocks.length > 0 && <InfoRow label={`Kayalar (${model.rocks.length} adet)`}>{fmt(rocksVolumeL(model), 1)} L</InfoRow>}
      <InfoRow label={model.rocks.length ? 'Su hacmi (kayalar düşülmüş)' : 'Su hacmi'}>{fmt(volumeL(model), 0)} L</InfoRow>
    </section>
  );
}
