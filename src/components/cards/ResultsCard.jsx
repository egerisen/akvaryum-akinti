import { fmt, ramp, rgba } from '../../lib/utils.js';
import { volumeL, returnFlowLh, motorU0 } from '../../lib/geometry.js';
import { useStore } from '../../state/runtime.js';

const BIN_COLORS = ['#9aa8b5', ...[2.5, 10, 25].map(v => rgba(ramp(v / 30), 1))];
const BIN_NAMES = ['Durgun < 1 cm/s', 'Zayıf 1–5', 'Orta 5–15', 'Güçlü > 15'];

function Kpi({ value, label }) {
  return <div className="kpi"><b>{value}</b><span>{label}</span></div>;
}

export default function ResultsCard() {
  const model = useStore(s => s.model), M = useStore(s => s.metrics);
  const V = volumeL(model), act = model.motors.filter(p => p.on);
  const tot = act.reduce((s, p) => s + p.q, 0), ret = returnFlowLh(model);

  const notes = [];
  if (!act.length) notes.push('Henüz çalışan motor yok.');
  if (M && M.bottomStill > 0.4) notes.push('Dibin büyük kısmında akış zayıf; kir birikebilir. Bir motoru aşağı yönlendirmeyi deneyin.');
  if (M && M.bins[0] > 0.3) notes.push('Hacmin önemli kısmı durgun.');
  for (const p of act) {
    if (motorU0(p) > 400) { notes.push(`M${model.motors.indexOf(p) + 1} çıkış hızı çok yüksek (${fmt(motorU0(p), 0)} cm/s); çıkış çapını kontrol edin.`); break; }
  }

  return (
    <section className="card">
      <h2>Sonuçlar</h2>
      <div className="kpis">
        <Kpi value={M ? `${fmt(M.mean, 1)} cm/s` : '–'} label="Ortalama hız (tüm hacim)" />
        <Kpi value={M ? `${fmt(M.bottomMean, 1)} cm/s` : '–'} label="Dipte ortalama hız" />
        <Kpi value={V > 0 ? `${fmt(tot / V, 1)}×` : '–'} label="Motor devri (tank/saat)" />
        <Kpi value={V > 0 && ret > 0 ? `${fmt(ret / V, 1)}×` : '–'} label="Filtre devri (tank/saat)" />
        <Kpi value={M ? `${Math.round(100 * M.bins[0])}%` : '–'} label="Durgun hacim (<1 cm/s)" />
        <Kpi value={M ? `${Math.round(100 * M.bottomStill)}%` : '–'} label="Dipte zayıf akış (<2 cm/s)" />
      </div>
      <div className="dist">
        {M && M.bins.map((b, i) => <span key={i} style={{ width: `${100 * b}%`, background: BIN_COLORS[i] }} />)}
      </div>
      <div className="distleg">
        {M && M.bins.map((b, i) => (
          <span key={i}><i className="sw" style={{ background: BIN_COLORS[i] }} />{BIN_NAMES[i]}: <b>{Math.round(100 * b)}%</b></span>
        ))}
      </div>
      <div className={'note' + (notes.length && M ? ' warn' : '')}>{notes.join(' ')}</div>
    </section>
  );
}
