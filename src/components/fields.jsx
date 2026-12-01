// Panel için küçük form bileşenleri
import { useState } from 'react';

export function Row({ label, children }) {
  return (
    <div className="row">
      <label>{label}</label>
      {children}
    </div>
  );
}

// Sayı girişi: yazarken onLive ile canlı önizleme, Enter / odak kaybı / ok tuşlarında onCommit ile kalıcı kayıt.
export function NumberInput({ value, onLive, onCommit, dec = 1, step = 1, min, max, disabled }) {
  const [text, setText] = useState(null); // null: düzenlenmiyor, değeri dışarıdan göster
  const shown = text ?? (Number.isFinite(value) ? String(+(+value).toFixed(dec)) : '');
  const commitNow = t => { const v = parseFloat(t); if (Number.isFinite(v)) onCommit(v); };
  return (
    <input
      type="number" step={step} min={min} max={max} value={shown} disabled={disabled}
      onFocus={() => setText(shown)}
      onChange={e => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onLive?.(v);
      }}
      onBlur={e => { commitNow(e.target.value); setText(null); }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      // Ok tuşları ve döndürme düğmeleri: değişikliği hemen kaydet
      onKeyUp={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') commitNow(e.currentTarget.value); }}
      onMouseUp={e => commitNow(e.currentTarget.value)}
    />
  );
}

export function NumRow({ label, unit, ...rest }) {
  return (
    <Row label={label}>
      <span><NumberInput {...rest} /><span className="unit">{unit || ''}</span></span>
    </Row>
  );
}

export function InfoRow({ label, children }) {
  return <Row label={label}><span className="val">{children}</span></Row>;
}

export function Check({ checked, onChange, children }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} /> {children}
    </label>
  );
}
