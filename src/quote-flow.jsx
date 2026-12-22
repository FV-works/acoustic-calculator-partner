/* Quote request and report download. By default both post to Netlify Forms (forms "quote" and "report"
 * in index.html). Set `quoteEndpoint` in config.json to POST the same data as JSON to your own server or CRM. */
const { useState: _useStateQ } = React;

/* The field names are the headings in the mail, in this order */
function formData(form, { contact: c, message, project, client, room, results, products }) {
  const pieces = products.reduce((n, p) => n + p.qty, 0), quote = form === 'quote';
  const lamps = products.map(p => `${p.qty}× ${[p.name, p.dimension, p.specs].filter(Boolean).join(' | ')}`).join('\n');
  const space = [`${room.type}, ${room.size}`, ...room.finishes].join('\n');
  const who = c.company || c.name || c.email;
  if (window.CONFIG.quoteLanguage === 'nl') return {
    subject: `${quote ? 'Offerteaanvraag' : 'Rapport gedownload'}: ${who}, ${pieces} ${pieces === 1 ? 'lamp' : 'lampen'}`,
    ...(quote && { name: c.name }), bedrijf: c.company || 'Niet ingevuld', email: c.email,
    ...(quote && { bericht: message || 'Geen bericht' }),
    project: [project, client && `Klant: ${client}`].filter(Boolean).join('\n') || 'Niet ingevuld',
    lampen: lamps || 'Nog geen lampen gekozen',
    ruimte: space,
    resultaat: [
      `Nagalmtijd zonder lampen: ${results.rtBefore} s`,
      `Nagalmtijd met lampen: ${results.rtAfter} s (${results.reductionPct}% korter)`,
      `Advies: ${results.goal}`,
      results.reached ? 'Advies gehaald' : 'Advies niet gehaald',
    ].join('\n'),
  };
  return {
    subject: `${quote ? 'Quote request' : 'Report downloaded'}: ${who}, ${pieces} ${pieces === 1 ? 'fixture' : 'fixtures'}`,
    ...(quote && { name: c.name }), company: c.company || 'Not given', email: c.email,
    ...(quote && { message: message || 'No message' }),
    project: [project, client && `Client: ${client}`].filter(Boolean).join('\n') || 'Not given',
    fixtures: lamps || 'No fixtures chosen yet',
    room: space,
    result: [
      `Reverberation time without fixtures: ${results.rtBefore} s`,
      `Reverberation time with fixtures: ${results.rtAfter} s (${results.reductionPct}% shorter)`,
      `Recommended: ${results.goal}`,
      results.reached ? 'Recommended level reached' : 'Recommended level not reached',
    ].join('\n'),
  };
}

async function submitForm(form, payload) {
  const data = formData(form, payload), own = window.CONFIG.quoteEndpoint;
  const res = await fetch(own || '/', own
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ form, ...data }) }
    : { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ 'form-name': form, ...data }).toString() });
  if (!res.ok) throw new Error('Form submission failed (' + res.status + ')');
  // Without quoteEndpoint only Netlify can receive this. Another web server may answer 200 and drop it.
  if (!own && !res.headers.get('x-nf-request-id')) throw new Error('No receiver: set quoteEndpoint in the configuration');
  return { ok: true };
}
const submitQuote = payload => submitForm('quote', payload);

/* Tell us who downloaded which result. The same report is reported once, and a failure never blocks the download:
 * it is tried again after a moment, and otherwise kept in this browser until the next visit. */
const reported = new Set();
const PENDING = `${window.CONFIG.storeKey || 'acoustic_calc_v1'}_reports`;
const readPending = () => { try { return JSON.parse(localStorage.getItem(PENDING)) || []; } catch { return []; } };
const writePending = list => { try { list.length ? localStorage.setItem(PENDING, JSON.stringify(list.slice(-5))) : localStorage.removeItem(PENDING); } catch {} };
async function sendPending() {
  const list = readPending();
  for (const p of list) {
    try { await submitForm('report', p); } catch (e) { return; }
    writePending(readPending().filter(x => JSON.stringify(x) !== JSON.stringify(p)));
  }
}
sendPending();
async function submitReport(payload) {
  const key = JSON.stringify(payload);
  if (reported.has(key)) return;
  reported.add(key);
  for (const wait of [0, 2000, 6000]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try { await submitForm('report', payload); return; } catch (e) { /* try again */ }
  }
  writePending([...readPending(), payload]);
}
window.submitQuote = window.submitQuote || submitQuote;

/* ── Email validation ── */
function isEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());
}

/* ── QuoteRequest ──
 * props:
 *   context  — () => ({ project, client, room, results, products })  (called at submit)
 *   onAnnounce(message) — optional, pushes a string to the app live region
 */
function QuoteRequest({ context, onAnnounce, contact = {} }) {
  const [name, setName]       = _useStateQ('');
  // Filled in once for the report, not asked again here
  const [ownEmail, setEmail]     = _useStateQ(null);
  const [ownCompany, setCompany] = _useStateQ(null);
  const email = ownEmail ?? contact.email ?? '', company = ownCompany ?? contact.company ?? '';
  const [message, setMessage] = _useStateQ('');
  const [touched, setTouched] = _useStateQ(false);
  const [status, setStatus]   = _useStateQ('idle');        // idle | submitting | success | error
  const [errMsg, setErrMsg]   = _useStateQ('');

  const nameErr  = touched && !name.trim() ? 'Please enter your name.' : '';
  const emailErr = touched && !isEmail(email) ? 'Please enter a valid email address.' : '';
  const canSubmit = name.trim() && isEmail(email) && status !== 'submitting';

  const announce = msg => { onAnnounce && onAnnounce(msg); };

  const handleSubmit = async e => {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !isEmail(email)) {
      announce('Please correct the highlighted fields.');
      return;
    }
    const ctx = typeof context === 'function' ? context() : (context || {});
    const payload = {
      contact: { name: name.trim(), email: email.trim(), company: company.trim() },
      message: message.trim(),
      ...ctx,
      submittedAt: new Date().toISOString(),
    };
    setStatus('submitting');
    setErrMsg('');
    announce('Sending your request…');
    try {
      const res = await window.submitQuote(payload);
      if (!res || res.ok === false) throw new Error('Submission rejected');
      setStatus('success');
      announce('Request sent. We will be in touch shortly.');
    } catch (err) {
      setStatus('error');
      setErrMsg(`Something went wrong sending your request. Please try again, or email ${window.CONFIG.email}.`);
      announce('Sending failed. Please try again.');
    }
  };

  if (status === 'success') {
    return (
      <div className="no-print quote-flow quote-success" role="status">
        <div className="quote-success-mark" aria-hidden="true">✓</div>
        <div>
          <div className="quote-success-title">Request sent</div>
          <div className="quote-success-text">
            Thanks{name.trim() ? `, ${name.trim().split(' ')[0]}` : ''}. Your room details and selected fixtures
            were included. We will get back to you shortly. Meanwhile you can download the report above.
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="no-print quote-flow" onSubmit={handleSubmit} noValidate aria-labelledby="quote-heading">
      <div className="t-section-label">Next step</div>
      <h2 id="quote-heading" style={{ fontSize:20, fontWeight:300, color:'var(--text)', marginBottom:4 }}>
        Request a quote
      </h2>
      <p style={{ fontSize:13, color:'var(--text-sec)', marginBottom:18, lineHeight:1.6 }}>
        Get a fixture proposal and pricing for this exact result. Your room and selection are sent along automatically.
      </p>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
        <Field label="Your name" required error={nameErr}>
          <input className="field-input" type="text" autoComplete="name"
            value={name} onChange={e => setName(e.target.value)}
            onBlur={() => setTouched(true)} placeholder="Jane Doe" />
        </Field>
        <Field label="Email" required error={emailErr}>
          <input className="field-input" type="email" autoComplete="email" inputMode="email"
            value={email} onChange={e => setEmail(e.target.value)}
            onBlur={() => setTouched(true)} placeholder="jane@studio.com" />
        </Field>
      </div>
      <Field label="Company / studio" hint="Optional, helps us tailor the proposal.">
        <input className="field-input" type="text" autoComplete="organization"
          value={company} onChange={e => setCompany(e.target.value)} placeholder="Optional" />
      </Field>
      <Field label="Anything we should know?" hint="Optional: timeline, budget range, specific spaces.">
        <textarea className="field-input" rows={3} style={{ resize:'vertical', minHeight:64 }}
          value={message} onChange={e => setMessage(e.target.value)} placeholder="Optional" />
      </Field>

      {status === 'error' && (
        <div className="kit-field-error" role="alert" style={{ marginBottom:12 }}>{errMsg}</div>
      )}

      <Button type="submit" variant="primary" size="lg" loading={status === 'submitting'} disabled={!canSubmit}>
        Send request
      </Button>
      <p style={{ fontSize:12, color:'var(--text-sec)', marginTop:10 }}>
        We use your details only to respond to this request. <a href={window.CONFIG.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy policy</a>
      </p>
    </form>
  );
}

Object.assign(window, { submitReport, submitQuote, QuoteRequest, isEmail });
