import { fmtN } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { setMapMode, setZs, setVmax, setLayer } from '../../state/engine.js';
import { Row, NumRow, Check } from '../fields.jsx';

const LAYERS = [
  ['heat', 'Hız haritası'],
  ['lines', 'Akım çizgileri'],
  ['particles', 'Hareketli parçacıklar (2B)'],
  ['arrows', 'Hız okları'],
  ['grid', 'Izgara ve ölçüler']
];

export default function ViewCard() {
  const ui = useStore(s => s.ui), depth = useStore(s => s.model.depth);
  return (
    <section className="card">
      <h2>Görünüm</h2>
      <Row label="Harita">
        <select value={ui.mode} onChange={e => setMapMode(e.target.value)}>
          <option value="slice">Yatay kesit</option>
          <option value="bottom">Dip (zemine yakın)</option>
          <option value="mean">Derinlik boyunca ortalama</option>
          <option value="max">Derinlik boyunca en yüksek</option>
        </select>
      </Row>
      {ui.mode === 'slice' && (
        <div>
          <Row label="Kesit yüksekliği"><span className="val">{fmtN(ui.zs)} cm</span></Row>
          <input
            type="range" min={0} max={depth} step={0.5} value={ui.zs}
            onChange={e => setZs(e.target.value, false)}
            onPointerUp={e => setZs(e.currentTarget.value, true)}
            onKeyUp={e => setZs(e.currentTarget.value, true)}
          />
        </div>
      )}
      {LAYERS.map(([k, name]) => <Check key={k} checked={ui.layers[k]} onChange={v => setLayer(k, v)}>{name}</Check>)}
      <NumRow label="Renk ölçeği üst sınırı" unit="cm/s" value={ui.vmax} min={2} max={300} step={1} dec={0} onCommit={setVmax} />
    </section>
  );
}
