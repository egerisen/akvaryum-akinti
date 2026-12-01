import { useStore } from '../state/runtime.js';

export default function StatusBar() {
  const hint = useStore(s => s.hint), cursor = useStore(s => s.cursor);
  return (
    <footer>
      <span className="hint">{hint}</span>
      <span className="cursor">{cursor}</span>
    </footer>
  );
}
