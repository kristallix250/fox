(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const zustandEl = $('zustand');
function schatten(msg) { const f = $('schatten'); if (f && f.contentWindow) f.contentWindow.postMessage(msg, location.origin); }
function setzeZustand(z) { zustandEl.textContent = z; zustandEl.dataset.zustand = z; schatten({ state: z }); }
function setzeFarbe(hex, name) { schatten({ tint: hex || null }); $('farbe').textContent = hex ? '· Effektfarbe ' + (name || '') + ' ' + hex : ''; }
async function api(pfad, opt = {}) {
  const r = await fetch(pfad, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opt });
  let d = {}; try { d = await r.json(); } catch (e) { d = {}; }
  return { status: r.status, d };
}
function zeigeApp(an) { $('login').hidden = an; $('app').hidden = !an; if (an) setzeZustand('idle'); }
async function pruefeSitzung() { const { status } = await api('/api/status'); zeigeApp(status === 200); }
$('loginform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { status, d } = await api('/api/login', { method: 'POST', body: JSON.stringify({ code: $('code').value }) });
  $('code').value = '';
  $('loginfehler').textContent = status === 200 ? '' : (d.fehler || 'Anmeldung abgelehnt.');
  if (status === 200) zeigeApp(true);
});
$('abmelden').addEventListener('click', async () => { await api('/api/logout', { method: 'POST', body: '{}' }); zeigeApp(false); });
$('frageform').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('frage').value.trim(); if (!text) return;
  $('senden').disabled = true;
  setzeZustand('thinking');           // waehrend die Anfrage bearbeitet wird
  setzeFarbe(null);
  const start = performance.now();
  const { status, d } = await api('/api/frage', { method: 'POST', body: JSON.stringify({ auftrag: text }) });
  if (status === 401) { zeigeApp(false); $('senden').disabled = false; return; }
  const a = $('antwort');
  a.textContent = status === 200 ? d.antwort : (d.fehler || 'Fehler.');
  a.className = status === 200 ? (d.quelle || '') : 'fehler';
  if (status === 200 && d.effekt_farbe) setzeFarbe(d.effekt_farbe, d.effekt_name);
  setzeZustand('speaking');           // waehrend die Antwort gezeigt wird
  const dauer = Math.min(6000, Math.max(1500, (a.textContent.length || 0) * 35));
  clearTimeout(window.__foxZurueck);
  window.__foxZurueck = setTimeout(() => setzeZustand('idle'), dauer);
  $('senden').disabled = false;
  if (performance.now() - start > 0) $('frage').value = '';
});
$('schatten').addEventListener('load', () => setzeZustand(zustandEl.dataset.zustand || 'idle'));
pruefeSitzung();
})();
