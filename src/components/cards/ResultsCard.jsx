import { fmt, ramp, rgba } from '../../lib/utils.js';
import { volumeL, returnFlowLh, motorU0, weakMotors } from '../../lib/geometry.js';
import { useStore } from '../../state/runtime.js';
import { useT } from '../../i18n.js';

const BIN_COLORS = ['#9aa8b5', ...[2.5, 10, 25].map(v => rgba(ramp(v / 30), 1))];

function Kpi({ value, label }) {
  return <div className="kpi"><b>{value}</b><span>{label}</span></div>;
}

export default function ResultsCard() {
  const t = useT();
  const model = useStore(s => s.model), M = useStore(s => s.metrics);
  const V = volumeL(model), act = model.motors.filter(p => p.on);
  const tot = act.reduce((s, p) => s + p.q, 0), ret = returnFlowLh(model);

  const notes = [];
  if (!act.length) notes.push(t('res.noMotor'));
  if (M && M.bottomStill > 0.4) notes.push(t('res.bottomWeak'));
  if (M && M.bins[0] > 0.3) notes.push(t('res.stillMuch'));
  for (const w of weakMotors(model)) notes.push(t('res.weak', { n: w.i + 1, pct: Math.round(100 * w.ratio), ref: w.ref + 1 }));
  for (const p of act) {
    if (motorU0(p) > 400) { notes.push(t('res.fast', { n: model.motors.indexOf(p) + 1, u: fmt(motorU0(p), 0) })); break; }
  }

  return (
    <section className="card">
      <h2>{t('res.title')}</h2>
      <div className="kpis">
        <Kpi value={M ? `${fmt(M.mean, 1)} cm/s` : '–'} label={t('res.mean')} />
        <Kpi value={M ? `${fmt(M.bottomMean, 1)} cm/s` : '–'} label={t('res.bottom')} />
        <Kpi value={V > 0 ? `${fmt(tot / V, 1)}×` : '–'} label={t('res.turn')} />
        <Kpi value={V > 0 && ret > 0 ? `${fmt(ret / V, 1)}×` : '–'} label={t('res.filter')} />
        <Kpi value={M ? `${Math.round(100 * M.bins[0])}%` : '–'} label={t('res.still')} />
        <Kpi value={M ? `${Math.round(100 * M.bottomStill)}%` : '–'} label={t('res.bottomStill')} />
      </div>
      <div className="dist">
        {M && M.bins.map((b, i) => <span key={i} style={{ width: `${100 * b}%`, background: BIN_COLORS[i] }} />)}
      </div>
      <div className="distleg">
        {M && M.bins.map((b, i) => (
          <span key={i}><i className="sw" style={{ background: BIN_COLORS[i] }} />{t('res.bin' + i)}: <b>{Math.round(100 * b)}%</b></span>
        ))}
      </div>
      <div className={'note' + (notes.length && M ? ' warn' : '')}>{notes.join(' ')}</div>
    </section>
  );
}
