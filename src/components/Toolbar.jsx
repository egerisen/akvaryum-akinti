// Sol araç çubuğu
import { useStore } from '../state/runtime.js';
import { setTool } from '../state/engine.js';
import { useT } from '../i18n.js';

const TOOLS = [
  { id: 'select', icon: <path d="M5 3l13 8-6 1.6L9.5 19z" /> },
  'sep',
  { id: 'rect', icon: <rect x="4" y="6" width="16" height="12" rx="1" /> },
  { id: 'poly', icon: <path d="M12 3l8 6-3 10H7L4 9z" /> },
  { id: 'wall', icon: <path d="M5 19L19 5" strokeWidth="3.4" /> },
  { id: 'rock', icon: <><path d="M3 19l3.5-6 3 2 4.5-7 7 11z" /><path d="M9.5 15l2 4" /></> },
  'sep',
  { id: 'wave', icon: <><circle cx="9" cy="12" r="5" /><path d="M9 9.5v5M6.5 12h5M14 12h7M18 9l3 3-3 3" /></> },
  { id: 'return', icon: <><path d="M4 19v-8a4 4 0 0 1 4-4h8" /><path d="M14 4l4 3-4 3" /></> },
  { id: 'intake', icon: <><rect x="5" y="5" width="14" height="14" rx="2" /><path d="M9 9v6M12 9v6M15 9v6" /></> },
  'sep',
  { id: 'obj', icon: <><circle cx="17" cy="7" r="3" /><path d="M4 20c4-1 7-4 10-9" strokeDasharray="2 3" /></> }
];

export default function Toolbar() {
  const t = useT();
  const tool = useStore(s => s.ui.tool);
  return (
    <nav id="tools">
      {TOOLS.map((it, i) => it === 'sep'
        ? <span key={'s' + i} className="sep" />
        : (
          <button key={it.id} data-tip={t('tool.' + it.id)} aria-label={t('tool.' + it.id)} className={tool === it.id ? 'on' : ''} onClick={() => setTool(it.id)}>
            <svg viewBox="0 0 24 24">{it.icon}</svg>
          </button>
        ))}
    </nav>
  );
}
