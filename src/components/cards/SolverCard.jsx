import { fmt } from '../../lib/utils.js';
import { useStore } from '../../state/runtime.js';
import { solver, setQuality, setAuto, startSolve, stopSolve } from '../../state/engine.js';
import { Row, Check } from '../fields.jsx';

export default function SolverCard() {
  const quality = useStore(s => s.ui.quality), auto = useStore(s => s.ui.auto);
  const progress = useStore(s => s.progress), meta = useStore(s => s.fieldMeta), status = useStore(s => s.solveStatus);
  const tag = progress ? progress.backend : meta ? meta.backend : (solver.gpuAvailable() ? 'GPU' : 'CPU');
  const pct = progress ? Math.min(100, 100 * progress.simT / progress.maxT) : meta ? 100 : 0;
  let detail = '';
  if (progress) {
    detail = `Izgara ${progress.nx}×${progress.ny}×${progress.nz} (${(progress.nFluid / 1000).toFixed(1)} bin su hücresi), hücre ${fmt(progress.h, 2)} cm · simülasyon ${fmt(progress.simT, 1)} / ${progress.maxT} sn`
      + (Number.isFinite(progress.rate) ? ` · değişim %${fmt(100 * progress.rate, 1)}/sn` : '');
  } else if (meta) {
    detail = `Izgara ${meta.nx}×${meta.ny}×${meta.nz}, hücre ${fmt(meta.h, 2)} cm · ${fmt(meta.simTime, 0)} sn simülasyon`;
  }
  return (
    <section className="card">
      <h2>Akış hesabı <span className="tag">{tag}</span></h2>
      <Row label="Kalite">
        <select value={quality} onChange={e => setQuality(e.target.value)}>
          <option value="fast">Hızlı (kaba ızgara)</option>
          <option value="normal">Normal</option>
          <option value="fine">Hassas (yavaş)</option>
        </select>
      </Row>
      <Check checked={auto} onChange={setAuto}>Düzen değişince otomatik hesapla</Check>
      <div className="progress"><i style={{ width: pct + '%' }} /></div>
      <div className={'note' + (status.kind ? ' ' + status.kind : '')}>{status.text}</div>
      <div className="btns">
        <button className="btn primary" onClick={() => startSolve(0)}>Hesapla</button>
        <button className="btn" disabled={!progress} onClick={() => stopSolve('Hesap durduruldu; son ara sonuç gösteriliyor.')}>Durdur</button>
      </div>
      <div className="note">{detail}</div>
    </section>
  );
}
