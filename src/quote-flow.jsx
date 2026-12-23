/* Quote request and report download. By default both post to Netlify Forms (forms "quote" and "report"
 * in index.html). Set `quoteEndpoint` in config.json to POST the same data as JSON to your own server or CRM. */
const { useState } = React;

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

const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());

/* One form, two buttons: a quote needs a name and an email address, the report only an email address.
 * details/onDetails = what the visitor typed, kept by the app · context() = room, results and fixtures · onReport() makes the PDF */
function NextStep({ details, onDetails, context, onReport, onAnnounce }) {
  const [asked, setAsked] = useState(null);             // the button that was clicked: decides which fields are required
  const [quote, setQuote] = useState('idle'), [report, setReport] = useState('idle');      // idle | busy | done | error
  const { name, email, company, message, project, client } = details;
  const set = key => e => { onDetails({ ...details, [key]: e.target.value }); if (quote === 'done') setQuote('idle'); };
  const missing = kind => ({
    name: kind === 'quote' && !name.trim() ? 'Enter your name.' : '',
    email: kind && !isEmail(email) ? 'Enter an email address, for example jane@studio.com.' : '',
  });
  const errors = missing(asked);
  const ready = kind => {
    setAsked(kind);
    const wrong = missing(kind), first = wrong.name ? 'contact-name' : wrong.email ? 'contact-email' : null;
    if (first) document.getElementById(first).focus();
    return !first;
  };
  const contact = { name: name.trim(), email: email.trim(), company: company.trim() };

  const sendQuote = async e => {
    e.preventDefault();
    if (!ready('quote')) return;
    setQuote('busy'); onAnnounce('Sending your request.');
    try {
      const res = await window.submitQuote({ contact, message: message.trim(), ...context(), submittedAt: new Date().toISOString() });
      if (!res || res.ok === false) throw new Error('Submission rejected');
      setQuote('done'); setAsked(null); onAnnounce('Request sent. We will get back to you shortly.');
    } catch (err) { setQuote('error'); onAnnounce('Your request was not sent. Please try again.'); }
  };
  const download = async () => {
    if (!ready('report')) return;
    setReport('busy'); onAnnounce('Making your report.');
    try {
      await onReport();
      setReport('done'); setAsked(null); onAnnounce('Report downloaded.');
      submitReport({ contact: { email: contact.email, company: contact.company }, ...context() });
    } catch (err) { setReport('error'); onAnnounce('The report could not be made. Please try again.'); }
  };

  return (
    <form className="next-step" id="next-step" onSubmit={sendQuote} noValidate aria-labelledby="next-title">
      <h2 id="next-title">Get a quote or the report</h2>
      <p>Your room and fixtures are sent along, so you only fill in who you are.</p>
      <div className="form-pair">
        <Field label="Name" id="contact-name" error={errors.name}><input type="text" autoComplete="name" value={name} onChange={set('name')} /></Field>
        <Field label="Email" id="contact-email" required error={errors.email}><input type="email" autoComplete="email" inputMode="email" value={email} onChange={set('email')} /></Field>
      </div>
      <Field label="Company (optional)"><input type="text" autoComplete="organization" value={company} onChange={set('company')} /></Field>
      <div className="form-pair">
        <Field label="Project (optional)"><input type="text" value={project} onChange={set('project')} /></Field>
        <Field label="Client (optional)"><input type="text" value={client} onChange={set('client')} /></Field>
      </div>
      <Field label="Message (optional)"><textarea rows="2" value={message} onChange={set('message')} /></Field>
      <div className="form-buttons">
        {quote === 'done' ? <p className="sent"><b>Request sent.</b> We will get back to you shortly.</p>
          : <Button type="submit" loading={quote === 'busy'}>Request a quote</Button>}
        <Button variant="outline" loading={report === 'busy'} onClick={download}>Download report (PDF)</Button>
      </div>
      {quote === 'error' && <p className="field-error" role="alert">Your request was not sent. Please try again, or email <a href={`mailto:${window.CONFIG.email}`}>{window.CONFIG.email}</a>.</p>}
      {report === 'error' && <p className="field-error" role="alert">The report could not be made. Please try again.</p>}
      <p className="privacy">We receive these details with your calculation and may contact you about it. <a href={window.CONFIG.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy policy</a></p>
    </form>
  );
}

Object.assign(window, { NextStep });
