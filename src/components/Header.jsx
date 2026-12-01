import { useRef } from 'react';
import { EXAMPLE_LIST } from '../lib/model.js';
import { useStore } from '../state/runtime.js';
import { setView, undo, redo, loadExample, exportModel, importFile } from '../state/engine.js';

export default function Header({ onInfo }) {
  const v = useStore(s => s.ui.view);
  const canUndo = useStore(s => s.hist.i > 0);
  const canRedo = useStore(s => s.hist.i < s.hist.stack.length - 1);
  const fileRef = useRef(null);

  return (
    <header>
      <h1>Akvaryum Akıntı Simülatörü</h1>
      <div className="seg">
        <button className={v === '2d' ? 'on' : ''} onClick={() => setView('2d')}>2B Plan</button>
        <button className={v === '3d' ? 'on' : ''} onClick={() => setView('3d')}>3B</button>
      </div>
      <span className="spacer" />
      <button className="hbtn" title="Geri al (Ctrl+Z)" disabled={!canUndo} onClick={undo}>↶ Geri al</button>
      <button className="hbtn" title="Yinele (Ctrl+Y)" disabled={!canRedo} onClick={redo}>↷ Yinele</button>
      <select className="hbtn" title="Hazır düzen yükle" value="" onChange={e => loadExample(e.target.value)}>
        <option value="">Örnek yükle…</option>
        {EXAMPLE_LIST.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
      </select>
      <button className="hbtn" title="Düzeni dosyaya kaydet" onClick={exportModel}>Dışa aktar</button>
      <button className="hbtn" title="Kaydedilmiş düzeni aç" onClick={() => fileRef.current.click()}>İçe aktar</button>
      <input
        type="file" ref={fileRef} accept=".json,application/json" hidden
        onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); }}
      />
      <button className="hbtn" onClick={onInfo}>Model hakkında</button>
    </header>
  );
}
