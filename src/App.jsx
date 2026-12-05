import { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import Toolbar from './components/Toolbar.jsx';
import Stage, { finishPoly } from './components/Stage.jsx';
import Inspector from './components/Inspector.jsx';
import AquariumCard from './components/cards/AquariumCard.jsx';
import ViewCard from './components/cards/ViewCard.jsx';
import SolverCard from './components/cards/SolverCard.jsx';
import ResultsCard from './components/cards/ResultsCard.jsx';
import DepositCard from './components/cards/DepositCard.jsx';
import StatusBar from './components/StatusBar.jsx';
import InfoModal from './components/InfoModal.jsx';
import { store, ix, cam, sim } from './state/runtime.js';
import {
  startApp, undo, redo, duplicateSel, deleteSel, setTool, setView, select, fit2D, resetCam
} from './state/engine.js';

const TOOL_KEYS = { v: 'select', r: 'rect', p: 'poly', w: 'wall', m: 'wave', d: 'return', f: 'intake', o: 'obj', k: 'rock' };

function useKeyboard() {
  useEffect(() => {
    const down = e => {
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName);
      if ((e.ctrlKey || e.metaKey) && !typing) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
        if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
        if (k === 'd') { e.preventDefault(); duplicateSel(); return; }
      }
      if (typing) return;
      const { ui } = store.get();
      if (e.key === ' ') { ix.spaceDown = true; e.preventDefault(); return; }
      if (e.key === 'Escape') {
        if (ix.polyPts.length) ix.polyPts = [];
        else if (ui.tool !== 'select') setTool('select');
        else select(null);
        return;
      }
      if (e.key === 'Enter' && ui.tool === 'poly') { finishPoly(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { deleteSel(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (TOOL_KEYS[k]) { setTool(TOOL_KEYS[k]); return; }
      if (k === '3') { setView(ui.view === '3d' ? '2d' : '3d'); return; }
      if (k === '0') { fit2D(); resetCam(); }
    };
    const up = e => { if (e.key === ' ') ix.spaceDown = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);
}

export default function App() {
  const [info, setInfo] = useState(false);
  useKeyboard();
  useEffect(() => { startApp(); }, []);

  return (
    <div className="app">
      <Header onInfo={() => setInfo(true)} />
      <Toolbar />
      <Stage />
      <aside id="panel">
        <Inspector />
        <AquariumCard />
        <ViewCard />
        <SolverCard />
        <ResultsCard />
        <DepositCard />
      </aside>
      <StatusBar />
      {info && <InfoModal onClose={() => setInfo(false)} />}
    </div>
  );
}

// Geliştirme sırasında konsoldan incelemek için
if (import.meta.env.DEV) window.__akinti = { store, cam, sim };
