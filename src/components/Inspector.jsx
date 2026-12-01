// Seçili öğenin ayarları (sağ panelin ilk kartı)
import { useEffect, useState } from 'react';
import { clamp, fmt, fmtN } from '../lib/utils.js';
import { area, bbox, isFullWall, wallTop, motorU0, volumeL, returnFlowLh, intakeActive, rockVolumeCm3 } from '../lib/geometry.js';
import { useStore, sim } from '../state/runtime.js';
import { editModel, commit, deleteSel, duplicateSel, pruneOutside, fit2D, hint, restartObj, moveRockOrder } from '../state/engine.js';
import { NumRow, InfoRow, Row } from './fields.jsx';

// Bir alan için canlı (onLive) ve kalıcı (onCommit) ayarlayıcı üretir
const setter = fn => ({
  onLive: v => editModel(m => fn(m, v)),
  onCommit: v => { editModel(m => fn(m, v)); commit(); }
});

function Help() {
  return (
    <div className="help">
      <ol>
        <li>Tankı çizin: soldan <b>dikdörtgen</b> veya <b>serbest şekil</b>. Köşeleri sonradan sürükleyebilirsiniz.</li>
        <li>Varsa bölmeleri (<b>duvar</b>) ve <b>kayaları</b> ekleyin; yüksekliklerini panelden girin.</li>
        <li><b>Akıntı motoru</b> ve <b>dönüş pompası</b> ekleyin; debi, çap, yükseklik ve açıları girin.</li>
        <li>Akış otomatik hesaplanır. Haritayı ve akım çizgilerini inceleyin, <b>3B</b> görünüme geçin.</li>
        <li>Dipteki kirin nereye gittiğini görmek için <b>Atık testi</b>ni çalıştırın.</li>
      </ol>
    </div>
  );
}

function MotorInspector({ i, p, model }) {
  const set = fn => setter((m, v) => fn(m.motors[i], v, m));
  return (
    <>
      <Row label="Tür">
        <select value={p.type} onChange={e => { const t = e.target.value; editModel(m => { m.motors[i].type = t; }); commit(); }}>
          <option value="wave">Akıntı motoru</option>
          <option value="return">Dönüş pompası çıkışı</option>
        </select>
      </Row>
      <label className="check">
        <input type="checkbox" checked={p.on} onChange={e => { const on = e.target.checked; editModel(m => { m.motors[i].on = on; }); commit(); }} /> Çalışıyor
      </label>
      <NumRow label="Debi" unit="L/saat" value={p.q} step={50} min={0} dec={0} {...set((q, v) => { q.q = Math.max(0, v); })} />
      <input
        type="range" min={0} max={12000} step={100} value={p.q}
        onChange={e => { const v = +e.target.value; editModel(m => { m.motors[i].q = v; }); }}
        onPointerUp={() => commit()} onKeyUp={() => commit()}
      />
      <NumRow label="Çıkış çapı" unit="mm" value={p.d} step={1} min={3} dec={0} {...set((q, v) => { q.d = clamp(v, 3, 300); })} />
      <NumRow label="Yön (yatay)" unit="°" value={p.a} step={5} dec={0} {...set((q, v) => { q.a = ((v % 360) + 360) % 360; })} />
      <NumRow label="Dikey açı" unit="° (+ yukarı)" value={p.tilt} step={5} min={-90} max={90} dec={0} {...set((q, v) => { q.tilt = clamp(v, -90, 90); })} />
      <NumRow label="Yükseklik" unit="cm (zeminden)" value={p.z} step={1} min={0.5} dec={1} {...set((q, v, m) => { q.z = clamp(v, 0.5, m.depth - 0.5); })} />
      <NumRow label="X" unit="cm" value={p.x} step={1} dec={1} {...set((q, v) => { q.x = v; })} />
      <NumRow label="Y" unit="cm" value={p.y} step={1} dec={1} {...set((q, v) => { q.y = v; })} />
      <InfoRow label="Çıkış hızı">{fmt(motorU0(p), 0)} cm/s</InfoRow>
      <InfoRow label="Bu motorun devri">{fmt(p.q / Math.max(volumeL(model), 1e-6), 1)} × tank/saat</InfoRow>
      <div className="note">
        {p.type === 'wave'
          ? 'Akıntı motoru suyu arkasından çekip önüne iter; tanka su eklemez. Üretici debisini ve çıkış (nozul/pervane) çapını girin.'
          : 'Dönüş pompası çıkışı sump\'tan gelen suyu basar; aynı miktar filtre girişinden çekilir.'}
      </div>
      <div className="btns">
        <button className="btn" onClick={duplicateSel}>Kopyala</button>
        <button className="btn danger" onClick={deleteSel}>Sil</button>
      </div>
    </>
  );
}

function WallInspector({ i, w, model }) {
  const set = fn => setter((m, v) => fn(m.walls[i], v, m));
  return (
    <>
      <InfoRow label="Uzunluk">{fmt(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 1)} cm</InfoRow>
      <label className="check">
        <input
          type="checkbox" checked={isFullWall(w)}
          onChange={e => {
            const full = e.target.checked;
            editModel(m => { const q = m.walls[i]; if (full) { q.z0 = 0; q.z1 = null; } else q.z1 = Math.max(q.z0 + 1, m.depth - 4); });
            commit();
          }}
        /> Tabandan yüzeye kadar (tam yükseklik)
      </label>
      <NumRow label="Alt kenar" unit="cm (zeminden)" value={w.z0} step={0.5} min={0} dec={1}
        {...set((q, v, m) => { q.z0 = clamp(v, 0, wallTop(m, q) - 0.5); })} />
      <NumRow label="Üst kenar" unit="cm (zeminden)" value={wallTop(model, w)} step={0.5} min={0} dec={1}
        {...set((q, v, m) => { const t = clamp(v, q.z0 + 0.5, m.depth); q.z1 = t >= m.depth - 1e-6 ? null : t; })} />
      <div className="note">Taşma eşiği için üst kenarı su seviyesinin altına alın; alttan geçişli bölme için alt kenarı yükseltin.</div>
      <div className="btns"><button className="btn danger" onClick={deleteSel}>Sil</button></div>
    </>
  );
}

function RockInspector({ i, r, count }) {
  const set = fn => setter((m, v) => fn(m.rocks[i], v, m));
  const H = r.z1 - r.z0;
  return (
    <>
      <Row label="Şekil">
        <select value={r.shape} onChange={e => { const v = e.target.value; editModel(m => { m.rocks[i].shape = v; }); commit(); }}>
          <option value="dome">Kaya yığını (düz tabanlı kubbe)</option>
          <option value="boulder">Yuvarlak kaya (üst üste dizmek için)</option>
          <option value="block">Dik kenarlı blok</option>
        </select>
      </Row>
      <NumRow label="Uzunluk" unit="cm" value={2 * r.rx} step={1} min={1} dec={1} {...set((q, v) => { q.rx = clamp(v / 2, 0.5, 500); })} />
      <NumRow label="Genişlik" unit="cm" value={2 * r.ry} step={1} min={1} dec={1} {...set((q, v) => { q.ry = clamp(v / 2, 0.5, 500); })} />
      <NumRow label="Kaya boyu (yükseklik)" unit="cm" value={H} step={1} min={0.5} dec={1}
        {...set((q, v, m) => { q.z1 = clamp(q.z0 + v, q.z0 + 0.5, m.depth); })} />
      <NumRow label="Yön" unit="°" value={r.a} step={5} dec={0} {...set((q, v) => { q.a = ((v % 360) + 360) % 360; })} />
      <label className="check">
        <input type="checkbox" checked={r.sit} onChange={e => { const v = e.target.checked; editModel(m => { m.rocks[i].sit = v; }); commit(); }} />
        Alttaki kayanın / zeminin üstüne otur
      </label>
      <NumRow label="Taban yüksekliği" unit={r.sit ? 'cm (otomatik)' : 'cm (zeminden)'} value={r.z0} step={1} min={0} dec={1} disabled={r.sit}
        {...set((q, v, m) => { const h = q.z1 - q.z0; q.z0 = clamp(v, 0, m.depth - 0.5); q.z1 = Math.min(m.depth, q.z0 + h); })} />
      <InfoRow label="Üst noktası">{fmt(r.z1, 1)} cm (zeminden)</InfoRow>
      <Row label="Yığın sırası">
        <span className="stack">
          <button className="btn sm" disabled={i === 0} title="Alttaki kayalarla yer değiştir" onClick={() => moveRockOrder(i, -1)}>▼ Alta</button>
          <span className="val">{i + 1} / {count}</span>
          <button className="btn sm" disabled={i >= count - 1} title="Üstteki kayalarla yer değiştir" onClick={() => moveRockOrder(i, 1)}>▲ Üste</button>
        </span>
      </Row>
      <NumRow label="X" unit="cm" value={r.x} step={1} dec={1} {...set((q, v) => { q.x = v; })} />
      <NumRow label="Y" unit="cm" value={r.y} step={1} dec={1} {...set((q, v) => { q.y = v; })} />
      <InfoRow label="Hacim">{fmt(rockVolumeCm3(r) / 1000, 1)} L</InfoRow>
      <div className="note">
        Üst üste dizmek için kayayı başka bir kayanın üstüne yerleştirin ya da sürükleyin: "otur" açıkken kendiliğinden onun üstüne
        çıkar (sonra eklenen kaya üstte durur; sırayı yukarıdaki düğmelerle değiştirin). "Otur" kapalıyken taban yüksekliğini
        elle girin; kaya bir ayağın / rafın üstünde durur ve altından su geçer.
        Uzun eksen tutamağı boyut ve yönü, kısa eksen tutamağı genişliği değiştirir.
      </div>
      <div className="btns">
        <button className="btn" onClick={duplicateSel}>Kopyala</button>
        <button className="btn danger" onClick={deleteSel}>Sil</button>
      </div>
    </>
  );
}

function TankInspector({ model }) {
  const bb = bbox(model.tank);
  const W = bb.maxx - bb.minx, H = bb.maxy - bb.miny;
  const [w, setW] = useState(fmtN(W)), [h, setH] = useState(fmtN(H));
  useEffect(() => { setW(fmtN(W)); setH(fmtN(H)); }, [W, H]);
  const makeRect = () => {
    const a = +w, b = +h;
    if (!(a >= 5 && b >= 5)) { hint('Ölçüler en az 5 cm olmalı.'); return; }
    editModel(m => { m.tank = [[0, 0], [a, 0], [a, b], [0, b]]; pruneOutside(m); });
    fit2D(); commit();
  };
  return (
    <>
      <InfoRow label="Taban alanı">{fmt(area(model.tank) / 10000, 3)} m²</InfoRow>
      <InfoRow label="Köşe sayısı">{model.tank.length}</InfoRow>
      <Row label="Uzunluk × genişlik">
        <span>
          <input type="number" min={5} step={1} value={w} onChange={e => setW(e.target.value)} />
          {' × '}
          <input type="number" min={5} step={1} value={h} onChange={e => setH(e.target.value)} />
        </span>
      </Row>
      <div className="btns"><button className="btn" onClick={makeRect}>Dikdörtgen yap</button></div>
      <div className="note">Köşeleri sürükleyin. Kenar ortasındaki noktayı sürükleyerek yeni köşe ekleyin; köşeye çift tıklayarak silin.</div>
    </>
  );
}

function IntakeInspector({ model }) {
  return (
    <>
      <NumRow label="Yükseklik" unit="cm (zeminden)" value={model.intake.z} step={1} min={0.5} dec={1}
        {...setter((m, v) => { m.intake.z = clamp(v, 0.5, m.depth - 0.5); })} />
      <InfoRow label="Çekilen debi">{fmtN(returnFlowLh(model))} L/saat</InfoRow>
      <div className="note">
        {intakeActive(model)
          ? 'Dönüş pompalarının bastığı kadar su buradan çekilir.'
          : <>Dönüş pompası olmadığı için pasif. Bir <b>dönüş pompası</b> ekleyin veya bir motorun türünü değiştirin.</>}
      </div>
    </>
  );
}

// Cisimler her karede hareket eder: denetçi kendini düzenli aralıklarla yeniler
function ObjInspector({ i }) {
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick(n => n + 1), 150); return () => clearInterval(t); }, []);
  const o = sim.objs[i];
  if (!o) return null;
  const status = o.status === 'captured' ? <b style={{ color: 'var(--ok)' }}>Filtreye ulaştı</b>
    : o.status === 'settled' ? <b style={{ color: '#8a5a2b' }}>Dibe çöktü</b>
      : o.sp < 0.5 && o.t > 3 ? 'Durgun bölgede' : 'Akıntıyla ilerliyor';
  return (
    <>
      <InfoRow label="Durum">{status}</InfoRow>
      <InfoRow label="Geçen süre">{fmt(o.t, 0)} sn</InfoRow>
      <InfoRow label="Kat edilen yol">{fmt(o.dist, 0)} cm</InfoRow>
      <InfoRow label="Anlık hız">{fmt(o.sp, 1)} cm/s</InfoRow>
      <InfoRow label="Yükseklik">{fmt(o.z, 1)} cm</InfoRow>
      <NumRow label="Çökme hızı" unit="cm/s (0 = askıda)" value={o.ws} step={0.1} min={0} dec={1}
        onLive={v => { o.ws = clamp(v, 0, 20); }} onCommit={v => { o.ws = clamp(v, 0, 20); }} />
      <div className="btns">
        <button className="btn" onClick={() => restartObj(i)}>Baştan başlat</button>
        <button className="btn danger" onClick={deleteSel}>Kaldır</button>
      </div>
    </>
  );
}

export default function Inspector() {
  const sel = useStore(s => s.ui.sel), model = useStore(s => s.model);
  useStore(s => s.objCount);

  let title = 'Başlarken', body = <Help />;
  if (sel?.kind === 'motor' && model.motors[sel.i]) {
    title = `Motor M${sel.i + 1}`; body = <MotorInspector i={sel.i} p={model.motors[sel.i]} model={model} />;
  } else if (sel?.kind === 'wall' && model.walls[sel.i]) {
    title = 'Bölme / duvar'; body = <WallInspector i={sel.i} w={model.walls[sel.i]} model={model} />;
  } else if (sel?.kind === 'rock' && model.rocks[sel.i]) {
    title = `Kaya K${sel.i + 1}`; body = <RockInspector i={sel.i} r={model.rocks[sel.i]} count={model.rocks.length} />;
  } else if (sel?.kind === 'tank') {
    title = 'Tank'; body = <TankInspector model={model} />;
  } else if (sel?.kind === 'intake') {
    title = 'Filtre / taşma girişi'; body = <IntakeInspector model={model} />;
  } else if (sel?.kind === 'obj' && sim.objs[sel.i]) {
    title = `Cisim C${sel.i + 1}`; body = <ObjInspector key={sel.i} i={sel.i} />;
  }

  return (
    <section className="card">
      <h2>{title}</h2>
      <div key={sel ? sel.kind + (sel.i ?? '') : 'none'}>{body}</div>
    </section>
  );
}
