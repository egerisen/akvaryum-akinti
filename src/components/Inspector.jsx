// Seçili öğenin ayarları (sağ panelin ilk kartı)
import { useEffect, useState } from 'react';
import { clamp, fmt, fmtN } from '../lib/utils.js';
import { area, bbox, isFullWall, wallTop, motorU0, motorThrustN, weakMotors, volumeL, returnFlowLh, intakeActive, rockVolumeCm3 } from '../lib/geometry.js';
import { useStore, sim } from '../state/runtime.js';
import { editModel, commit, deleteSel, duplicateSel, pruneOutside, fit2D, hint, restartObj, moveRockOrder } from '../state/engine.js';
import { NumRow, InfoRow, Row } from './fields.jsx';
import { useT, rich } from '../i18n.js';

// Bir alan için canlı (onLive) ve kalıcı (onCommit) ayarlayıcı üretir
const setter = fn => ({
  onLive: v => editModel(m => fn(m, v)),
  onCommit: v => { editModel(m => fn(m, v)); commit(); }
});

function Help() {
  const t = useT();
  return (
    <div className="help">
      <ol>{t('ins.help').map((line, i) => <li key={i}>{rich(line)}</li>)}</ol>
    </div>
  );
}

function MotorInspector({ i, p, model }) {
  const t = useT();
  const set = fn => setter((m, v) => fn(m.motors[i], v, m));
  return (
    <>
      <Row label={t('m.type')}>
        <select value={p.type} onChange={e => { const v = e.target.value; editModel(m => { m.motors[i].type = v; }); commit(); }}>
          <option value="wave">{t('m.wave')}</option>
          <option value="return">{t('m.return')}</option>
        </select>
      </Row>
      <label className="check">
        <input type="checkbox" checked={p.on} onChange={e => { const on = e.target.checked; editModel(m => { m.motors[i].on = on; }); commit(); }} /> {t('m.on')}
      </label>
      <NumRow label={t('m.flow')} unit={t('unit.lh')} value={p.q} step={50} min={0} dec={0} {...set((q, v) => { q.q = Math.max(0, v); })} />
      <input
        type="range" min={0} max={12000} step={100} value={p.q}
        onChange={e => { const v = +e.target.value; editModel(m => { m.motors[i].q = v; }); }}
        onPointerUp={() => commit()} onKeyUp={() => commit()}
      />
      <NumRow label={t('m.diam')} unit="mm" value={p.d} step={1} min={3} dec={0} {...set((q, v) => { q.d = clamp(v, 3, 300); })} />
      <NumRow label={t('m.dir')} unit="°" value={p.a} step={5} dec={0} {...set((q, v) => { q.a = ((v % 360) + 360) % 360; })} />
      <NumRow label={t('m.tilt')} unit={t('m.tiltUnit')} value={p.tilt} step={5} min={-90} max={90} dec={0} {...set((q, v) => { q.tilt = clamp(v, -90, 90); })} />
      <NumRow label={t('m.height')} unit={t('unit.fromFloor')} value={p.z} step={1} min={0.5} dec={1} {...set((q, v, m) => { q.z = clamp(v, 0.5, m.depth - 0.5); })} />
      <NumRow label="X" unit="cm" value={p.x} step={1} dec={1} {...set((q, v) => { q.x = v; })} />
      <NumRow label="Y" unit="cm" value={p.y} step={1} dec={1} {...set((q, v) => { q.y = v; })} />
      <InfoRow label={t('m.u0')}>{fmt(motorU0(p), 0)} cm/s</InfoRow>
      <InfoRow label={t('m.thrust')}>{fmt(motorThrustN(p), 2)} N</InfoRow>
      <InfoRow label={t('m.turn')}>{fmt(p.q / Math.max(volumeL(model), 1e-6), 1)} {t('m.turnUnit')}</InfoRow>
      <div className="note">
        {t(p.type === 'wave' ? 'm.noteWave' : 'm.noteReturn')}
      </div>
      {weakMotors(model).filter(w => w.i === i).map(w => (
        <div key="weak" className="note warn">{t('m.weak', { pct: Math.round(100 * w.ratio), ref: w.ref + 1 })}</div>
      ))}
      <div className="btns">
        <button className="btn" onClick={duplicateSel}>{t('btn.copy')}</button>
        <button className="btn danger" onClick={deleteSel}>{t('btn.delete')}</button>
      </div>
    </>
  );
}

function WallInspector({ i, w, model }) {
  const t = useT();
  const set = fn => setter((m, v) => fn(m.walls[i], v, m));
  return (
    <>
      <InfoRow label={t('w.length')}>{fmt(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 1)} cm</InfoRow>
      <label className="check">
        <input
          type="checkbox" checked={isFullWall(w)}
          onChange={e => {
            const full = e.target.checked;
            editModel(m => { const q = m.walls[i]; if (full) { q.z0 = 0; q.z1 = null; } else q.z1 = Math.max(q.z0 + 1, m.depth - 4); });
            commit();
          }}
        /> {t('w.full')}
      </label>
      <NumRow label={t('w.bottom')} unit={t('unit.fromFloor')} value={w.z0} step={0.5} min={0} dec={1}
        {...set((q, v, m) => { q.z0 = clamp(v, 0, wallTop(m, q) - 0.5); })} />
      <NumRow label={t('w.top')} unit={t('unit.fromFloor')} value={wallTop(model, w)} step={0.5} min={0} dec={1}
        {...set((q, v, m) => { const top = clamp(v, q.z0 + 0.5, m.depth); q.z1 = top >= m.depth - 1e-6 ? null : top; })} />
      <div className="note">{t('w.note')}</div>
      <div className="btns"><button className="btn danger" onClick={deleteSel}>{t('btn.delete')}</button></div>
    </>
  );
}

function RockInspector({ i, r, count }) {
  const t = useT();
  const set = fn => setter((m, v) => fn(m.rocks[i], v, m));
  const H = r.z1 - r.z0;
  return (
    <>
      <Row label={t('r.shape')}>
        <select value={r.shape} onChange={e => { const v = e.target.value; editModel(m => { m.rocks[i].shape = v; }); commit(); }}>
          <option value="dome">{t('r.dome')}</option>
          <option value="boulder">{t('r.boulder')}</option>
          <option value="block">{t('r.block')}</option>
        </select>
      </Row>
      <NumRow label={t('r.length')} unit="cm" value={2 * r.rx} step={1} min={1} dec={1} {...set((q, v) => { q.rx = clamp(v / 2, 0.5, 500); })} />
      <NumRow label={t('r.width')} unit="cm" value={2 * r.ry} step={1} min={1} dec={1} {...set((q, v) => { q.ry = clamp(v / 2, 0.5, 500); })} />
      <NumRow label={t('r.height')} unit="cm" value={H} step={1} min={0.5} dec={1}
        {...set((q, v, m) => { q.z1 = clamp(q.z0 + v, q.z0 + 0.5, m.depth); })} />
      <NumRow label={t('r.dir')} unit="°" value={r.a} step={5} dec={0} {...set((q, v) => { q.a = ((v % 360) + 360) % 360; })} />
      <label className="check">
        <input type="checkbox" checked={r.sit} onChange={e => { const v = e.target.checked; editModel(m => { m.rocks[i].sit = v; }); commit(); }} />
        {t('r.sit')}
      </label>
      <NumRow label={t('r.base')} unit={r.sit ? t('r.auto') : t('unit.fromFloor')} value={r.z0} step={1} min={0} dec={1} disabled={r.sit}
        {...set((q, v, m) => { const h = q.z1 - q.z0; q.z0 = clamp(v, 0, m.depth - 0.5); q.z1 = Math.min(m.depth, q.z0 + h); })} />
      <InfoRow label={t('r.top')}>{fmt(r.z1, 1)} {t('unit.fromFloor')}</InfoRow>
      <Row label={t('r.order')}>
        <span className="stack">
          <button className="btn sm" disabled={i === 0} title={t('r.downTip')} onClick={() => moveRockOrder(i, -1)}>{t('r.down')}</button>
          <span className="val">{i + 1} / {count}</span>
          <button className="btn sm" disabled={i >= count - 1} title={t('r.upTip')} onClick={() => moveRockOrder(i, 1)}>{t('r.up')}</button>
        </span>
      </Row>
      <NumRow label="X" unit="cm" value={r.x} step={1} dec={1} {...set((q, v) => { q.x = v; })} />
      <NumRow label="Y" unit="cm" value={r.y} step={1} dec={1} {...set((q, v) => { q.y = v; })} />
      <InfoRow label={t('r.volume')}>{fmt(rockVolumeCm3(r) / 1000, 1)} L</InfoRow>
      <div className="note">{t('r.note')}</div>
      <div className="btns">
        <button className="btn" onClick={duplicateSel}>{t('btn.copy')}</button>
        <button className="btn danger" onClick={deleteSel}>{t('btn.delete')}</button>
      </div>
    </>
  );
}

function TankInspector({ model }) {
  const t = useT();
  const bb = bbox(model.tank);
  const W = bb.maxx - bb.minx, H = bb.maxy - bb.miny;
  const [w, setW] = useState(fmtN(W)), [h, setH] = useState(fmtN(H));
  useEffect(() => { setW(fmtN(W)); setH(fmtN(H)); }, [W, H]);
  const makeRect = () => {
    const a = +w, b = +h;
    if (!(a >= 5 && b >= 5)) { hint('hint.minSize'); return; }
    editModel(m => { m.tank = [[0, 0], [a, 0], [a, b], [0, b]]; pruneOutside(m); });
    fit2D(); commit();
  };
  return (
    <>
      <InfoRow label={t('t.area')}>{fmt(area(model.tank) / 10000, 3)} m²</InfoRow>
      <InfoRow label={t('t.corners')}>{model.tank.length}</InfoRow>
      <Row label={t('t.size')}>
        <span>
          <input type="number" min={5} step={1} value={w} onChange={e => setW(e.target.value)} />
          {' × '}
          <input type="number" min={5} step={1} value={h} onChange={e => setH(e.target.value)} />
        </span>
      </Row>
      <div className="btns"><button className="btn" onClick={makeRect}>{t('t.makeRect')}</button></div>
      <div className="note">{t('t.note')}</div>
    </>
  );
}

function IntakeInspector({ model }) {
  const t = useT();
  return (
    <>
      <NumRow label={t('m.height')} unit={t('unit.fromFloor')} value={model.intake.z} step={1} min={0.5} dec={1}
        {...setter((m, v) => { m.intake.z = clamp(v, 0.5, m.depth - 0.5); })} />
      <InfoRow label={t('i.flow')}>{fmtN(returnFlowLh(model))} {t('unit.lh')}</InfoRow>
      <div className="note">
        {intakeActive(model) ? t('i.active') : rich(t('i.passive'))}
      </div>
    </>
  );
}

// Cisimler her karede hareket eder: denetçi kendini düzenli aralıklarla yeniler
function ObjInspector({ i }) {
  const t = useT();
  const [, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(n => n + 1), 150); return () => clearInterval(id); }, []);
  const o = sim.objs[i];
  if (!o) return null;
  const status = o.status === 'captured' ? <b style={{ color: 'var(--ok)' }}>{t('o.captured')}</b>
    : o.status === 'settled' ? <b style={{ color: '#8a5a2b' }}>{t('o.settled')}</b>
      : t(o.sp < 0.5 && o.t > 3 ? 'o.still' : 'o.moving');
  return (
    <>
      <InfoRow label={t('o.status')}>{status}</InfoRow>
      <InfoRow label={t('o.time')}>{fmt(o.t, 0)} {t('unit.s')}</InfoRow>
      <InfoRow label={t('o.dist')}>{fmt(o.dist, 0)} cm</InfoRow>
      <InfoRow label={t('o.speed')}>{fmt(o.sp, 1)} cm/s</InfoRow>
      <InfoRow label={t('m.height')}>{fmt(o.z, 1)} cm</InfoRow>
      <NumRow label={t('o.ws')} unit={t('o.wsUnit')} value={o.ws} step={0.1} min={0} dec={1}
        onLive={v => { o.ws = clamp(v, 0, 20); }} onCommit={v => { o.ws = clamp(v, 0, 20); }} />
      <div className="btns">
        <button className="btn" onClick={() => restartObj(i)}>{t('o.restart')}</button>
        <button className="btn danger" onClick={deleteSel}>{t('o.remove')}</button>
      </div>
    </>
  );
}

export default function Inspector() {
  const t = useT();
  const sel = useStore(s => s.ui.sel), model = useStore(s => s.model);
  useStore(s => s.objCount);

  let title = t('ins.start'), body = <Help />;
  if (sel?.kind === 'motor' && model.motors[sel.i]) {
    title = t('ins.motor', { n: sel.i + 1 }); body = <MotorInspector i={sel.i} p={model.motors[sel.i]} model={model} />;
  } else if (sel?.kind === 'wall' && model.walls[sel.i]) {
    title = t('ins.wall'); body = <WallInspector i={sel.i} w={model.walls[sel.i]} model={model} />;
  } else if (sel?.kind === 'rock' && model.rocks[sel.i]) {
    title = t('ins.rock', { n: sel.i + 1 }); body = <RockInspector i={sel.i} r={model.rocks[sel.i]} count={model.rocks.length} />;
  } else if (sel?.kind === 'tank') {
    title = t('ins.tank'); body = <TankInspector model={model} />;
  } else if (sel?.kind === 'intake') {
    title = t('ins.intake'); body = <IntakeInspector model={model} />;
  } else if (sel?.kind === 'obj' && sim.objs[sel.i]) {
    title = t('ins.obj', { n: sel.i + 1 }); body = <ObjInspector key={sel.i} i={sel.i} />;
  }

  return (
    <section className="card">
      <h2>{title}</h2>
      <div key={sel ? sel.kind + (sel.i ?? '') : 'none'}>{body}</div>
    </section>
  );
}
