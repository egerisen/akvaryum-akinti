import { useStore } from '../state/runtime.js';
import { useT } from '../i18n.js';

export default function StatusBar() {
  const t = useT();
  const hint = useStore(s => s.hint), cursor = useStore(s => s.cursor);
  return (
    <footer>
      <span className="hint">{hint ? t(hint.key, hint.p) : ''}</span>
      <span className="cursor">{cursor}</span>
    </footer>
  );
}
