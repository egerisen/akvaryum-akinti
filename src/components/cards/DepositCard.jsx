import { useState } from 'react';
import { fmt } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { runDepositTest, clearDeposit, setLayer } from '../../state/engine.js';
import { Row, Check } from '../fields.jsx';
import { useT, rich } from '../../i18n.js';

function Result({ r }) {
  const t = useT();
  const pc = v => Math.round(100 * v / r.n) + '%';
  return (
    <>
      {rich(t('dep.res1', {
        cap: pc(r.cap), set: pc(r.set), rest: pc(r.n - r.cap - r.set),
        capT: Number.isFinite(r.capT) ? t('dep.capT', { t: fmt(r.capT, 0) }) : ''
      }))}
      <br />
      {t('dep.res2', { T: r.T, ws: r.ws })}{r.intakeActive ? '' : t('dep.passive')}
    </>
  );
}

export default function DepositCard() {
  const t = useT();
  const dep = useStore(s => s.deposit), showDeposits = useStore(s => s.ui.layers.deposits);
  const [n, setN] = useState('400'), [ws, setWs] = useState('0.5'), [T, setT] = useState('120');
  return (
    <section className="card">
      <h2>{t('dep.title')}</h2>
      <Row label={t('dep.n')}>
        <span><input type="number" min={50} max={3000} step={50} value={n} onChange={e => setN(e.target.value)} /><span className="unit" /></span>
      </Row>
      <Row label={t('dep.ws')}>
        <span><input type="number" min={0} max={10} step={0.1} value={ws} onChange={e => setWs(e.target.value)} /><span className="unit">cm/s</span></span>
      </Row>
      <Row label={t('dep.T')}>
        <span><input type="number" min={10} max={900} step={10} value={T} onChange={e => setT(e.target.value)} /><span className="unit">{t('unit.s')}</span></span>
      </Row>
      <div className="btns">
        <button className="btn" disabled={dep.running} onClick={() => runDepositTest(n, ws, T)}>{t('dep.run')}</button>
        <button className="btn" onClick={clearDeposit}>{t('dep.clear')}</button>
      </div>
      <div className="note">
        {dep.running ? t('dep.running', { p: dep.pct }) : dep.res ? <Result r={dep.res} /> : t('dep.intro')}
      </div>
      <Check checked={showDeposits} onChange={v => setLayer('deposits', v)}>{t('dep.show')}</Check>
    </section>
  );
}
