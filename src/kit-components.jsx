/* Controls: buttons, number fields and messages. Keyboard, focus and screen reader support included.
 * Components register on `window` at the bottom. */
const { useState, useEffect, useId, useRef } = React;

/* variant: 'primary' | 'outline' | 'text'. While loading it keeps its width and cannot be clicked. */
function Button({ variant = 'primary', loading = false, disabled = false, className = '', children, ...rest }) {
  return (
    <button type="button" className={`btn btn-${variant} ${loading ? 'is-loading' : ''} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      <span>{children}</span>
      {loading && <i className="spinner" aria-hidden="true"></i>}
    </button>
  );
}

/* − number + for quantities. Whole numbers only: 1,5 becomes 2, letters change nothing. */
function NumberStepper({ value, onChange, min = 0, max = 999, label }) {
  const [raw, setRaw] = useState(String(value));
  useEffect(() => { setRaw(String(value)); }, [value]);
  const set = n => { const next = Math.min(max, Math.max(min, n)); onChange(next); setRaw(String(next)); };
  const onType = v => { setRaw(v); const n = window.parseNumber(v); if (Number.isInteger(n)) onChange(Math.min(max, Math.max(min, n))); };
  const onLeave = () => { const n = window.parseNumber(raw); set(raw.trim() === '' ? min : Number.isNaN(n) ? value : Math.round(n)); };
  const onKey = e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); set(value + d); } };
  return (
    <div className="stepper">
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label={`Decrease ${label}`}><Sign /></button>
      <input type="text" inputMode="numeric" autoComplete="off" role="spinbutton" aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}
        value={raw} onChange={e => onType(e.target.value)} onBlur={onLeave} onKeyDown={onKey} onFocus={e => e.target.select()} />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label={`Increase ${label}`}><Sign plus /></button>
    </div>
  );
}
const Sign = ({ plus }) => <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d={plus ? 'M2 7h10M7 2v10' : 'M2 7h10'} /></svg>;

const Cross = () => <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>;

/* A number people type. A wrong entry stays visible with a message; the calculation keeps the last valid number.
 * tooMuch: message above `max` (default: the allowed range). */
function NumberField({ id, label, value, onChange, min = 0, max, whole, optional, unit = '', tooMuch, className = '' }) {
  const [raw, setRaw] = useState(optional && !value ? '' : String(value));
  const [error, setError] = useState('');
  const sent = useRef(value);
  useEffect(() => { if (Math.abs(value - sent.current) > 0.006) { sent.current = value; setRaw(optional && !value ? '' : String(value)); setError(''); } }, [value]);
  const check = v => {
    if (optional && v.trim() === '') return ['', 0];
    const n = window.parseNumber(v);
    if (Number.isNaN(n)) return [`Enter a number, for example ${whole ? 4 : 2.5}.`];
    if (whole && !Number.isInteger(n)) return ['Whole numbers only.'];
    if (n > max && tooMuch) return [tooMuch];
    return n < min || n > max ? [`Between ${min} and ${max}${unit && ` ${unit}`}.`] : ['', n];
  };
  return (
    <div className={`field number ${className} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="number-line">
        <input id={id} type="text" inputMode={whole ? 'numeric' : 'decimal'} autoComplete="off" value={raw} placeholder={optional ? '0' : undefined}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined}
          onChange={e => { setRaw(e.target.value); const [wrong, n] = check(e.target.value); if (!wrong) { sent.current = n; onChange(n); } if (!wrong || error) setError(wrong); }}
          onBlur={() => setError(check(raw)[0])} />
        {unit && <span aria-hidden="true">{unit}</span>}
      </div>
      {error && <p id={`${id}-err`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

/* Label, input and message. The input gets its id and ARIA attributes from here. */
function Field({ label, error, required = false, id: idProp, children, className = '' }) {
  const autoId = useId(), id = idProp || autoId;
  return (
    <div className={`field ${className} ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id, 'aria-required': required || undefined, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-err` : undefined })}
      {error && <p id={`${id}-err`} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

/* One option out of a group, as a card: picture, name with one line of explanation, and a large check mark. The whole card is clickable. */
const Choice = ({ group, name, text, picture, checked, onChoose }) => (
  <label className={`choice ${checked ? 'on' : ''}`}>
    <input type="radio" name={group} checked={checked} onChange={onChoose} />
    {picture}
    <span className="choice-text"><b>{name}</b> {text}</span>
    <i className="check" aria-hidden="true"><svg width="16" height="12" viewBox="0 0 16 12"><path d="M1.5 6.2L5.8 10.5L14.5 1.5" /></svg></i>
  </label>
);

/* Announces changes to screen readers. Always on the page, so they pick up every change. */
const LiveRegion = ({ message }) => <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">{message}</div>;

/* Range with two handles */
function DualRangeSlider({ min, max, step = 1, value: [lo, hi], onChange, labelMin, labelMax }) {
  const pct = v => (max > min ? ((v - min) / (max - min)) * 100 : 0);
  return (
    <div className="range">
      <i style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}></i>
      <input type="range" min={min} max={max} step={step} value={lo} onChange={e => onChange([Math.min(Number(e.target.value), hi), hi])} aria-label={labelMin} />
      <input type="range" min={min} max={max} step={step} value={hi} onChange={e => onChange([lo, Math.max(Number(e.target.value), lo)])} aria-label={labelMax} />
    </div>
  );
}

Object.assign(window, { Button, Choice, Cross, NumberStepper, NumberField, Field, LiveRegion, DualRangeSlider });
