import { useRef } from 'react';
import { EXAMPLE_LIST } from '../lib/model.js';
import { useStore } from '../state/runtime.js';
import { setView, undo, redo, loadExample, exportModel, importFile, setLang } from '../state/engine.js';
import { useT, LANGS } from '../i18n.js';

export default function Header({ onInfo }) {
  const t = useT();
  const v = useStore(s => s.ui.view), lang = useStore(s => s.ui.lang);
  const canUndo = useStore(s => s.hist.i > 0);
  const canRedo = useStore(s => s.hist.i < s.hist.stack.length - 1);
  const fileRef = useRef(null);

  return (
    <header>
      <h1>{t('app.title')}</h1>
      <div className="seg">
        <button className={v === '2d' ? 'on' : ''} onClick={() => setView('2d')}>{t('hdr.plan')}</button>
        <button className={v === '3d' ? 'on' : ''} onClick={() => setView('3d')}>{t('hdr.3d')}</button>
      </div>
      <span className="spacer" />
      <button className="hbtn" title={t('hdr.undoTip')} disabled={!canUndo} onClick={undo}>{t('hdr.undo')}</button>
      <button className="hbtn" title={t('hdr.redoTip')} disabled={!canRedo} onClick={redo}>{t('hdr.redo')}</button>
      <select className="hbtn" title={t('hdr.exampleTip')} value="" onChange={e => loadExample(e.target.value)}>
        <option value="">{t('hdr.example')}</option>
        {EXAMPLE_LIST.map(k => <option key={k} value={k}>{t('ex.' + k)}</option>)}
      </select>
      <button className="hbtn" title={t('hdr.exportTip')} onClick={exportModel}>{t('hdr.export')}</button>
      <button className="hbtn" title={t('hdr.importTip')} onClick={() => fileRef.current.click()}>{t('hdr.import')}</button>
      <input
        type="file" ref={fileRef} accept=".json,application/json" hidden
        onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); }}
      />
      <button className="hbtn" onClick={onInfo}>{t('hdr.about')}</button>
      <div className="seg lang" role="group" aria-label={t('lang.label')}>
        {LANGS.map(l => (
          <button key={l} className={lang === l ? 'on' : ''} lang={l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
        ))}
      </div>
    </header>
  );
}
