import { useState } from 'react';
import { fmt } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { runDepositTest, clearDeposit, setLayer } from '../../state/engine.js';
import { Row, Check } from '../fields.jsx';

function Result({ r }) {
  const pc = v => Math.round(100 * v / r.n) + '%';
  return (
    <>
      <b>{pc(r.cap)}</b> filtre girişine ulaştı{Number.isFinite(r.capT) ? ` (ort. ${fmt(r.capT, 0)} sn)` : ''} · <b>{pc(r.set)}</b> dibe çöktü ·{' '}
      <b>{pc(r.n - r.cap - r.set)}</b> askıda kaldı.<br />
      {r.T} sn, çökme hızı {r.ws} cm/s.{r.intakeActive ? '' : ' Not: dönüş pompası olmadığı için filtre girişi pasif.'}
    </>
  );
}

export default function DepositCard() {
  const dep = useStore(s => s.deposit), showDeposits = useStore(s => s.ui.layers.deposits);
  const [n, setN] = useState('400'), [ws, setWs] = useState('0.5'), [T, setT] = useState('120');
  return (
    <section className="card">
      <h2>Atık / partikül testi</h2>
      <Row label="Partikül sayısı">
        <span><input type="number" min={50} max={3000} step={50} value={n} onChange={e => setN(e.target.value)} /><span className="unit" /></span>
      </Row>
      <Row label="Çökme hızı">
        <span><input type="number" min={0} max={10} step={0.1} value={ws} onChange={e => setWs(e.target.value)} /><span className="unit">cm/s</span></span>
      </Row>
      <Row label="Süre">
        <span><input type="number" min={10} max={900} step={10} value={T} onChange={e => setT(e.target.value)} /><span className="unit">sn</span></span>
      </Row>
      <div className="btns">
        <button className="btn" disabled={dep.running} onClick={() => runDepositTest(n, ws, T)}>Testi çalıştır</button>
        <button className="btn" onClick={clearDeposit}>Temizle</button>
      </div>
      <div className="note">
        {dep.running ? `Çalışıyor… %${dep.pct}`
          : dep.res ? <Result r={dep.res} />
            : 'Tankın her yerine partikül bırakılır; kaçının filtre girişine ulaştığı, kaçının dibe çöktüğü sayılır.'}
      </div>
      <Check checked={showDeposits} onChange={v => setLayer('deposits', v)}>Çöken partikülleri haritada göster</Check>
    </section>
  );
}
