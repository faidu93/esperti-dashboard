// ============================================================================
// js/11-concorrenti.js — Report Instagram delle pagine concorrenti (tab Competitor)
// Dipendenze: js/01-api.js (esc, BACKEND_BASE, toast), getPublishSecret (02).
// Il report lo prepara il backend lunedì e giovedì: /api/instagram?type=concorrenti
// ============================================================================
let concorrentiDati = null;

const concorrentiBox = () => document.getElementById('concorrentiBox');
const concorrentiNota = (testo) => `<div style="font-family:var(--font-mono);font-size:12px;color:var(--ink-mute);padding:16px 0;text-align:center;">${esc(testo)}</div>`;

// chiedi=false: all'apertura della scheda non fa mai comparire la richiesta della password.
async function concorrentiCarica(corpo, chiedi = false) {
  let secret = '';
  try { secret = sessionStorage.getItem('publish_secret') || localStorage.getItem('publish_secret') || ''; } catch (e) {}
  if (!secret && chiedi) secret = await getPublishSecret();
  if (!secret) return;
  const box = concorrentiBox();
  if (!concorrentiDati || (corpo && corpo.azione === 'aggiorna')) box.innerHTML = concorrentiNota('Caricamento…');
  try {
    const res = await fetch(`${BACKEND_BASE}/api/instagram?type=concorrenti`, corpo
      ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Publish-Secret': secret }, body: JSON.stringify(corpo) }
      : { headers: { 'X-Publish-Secret': secret } });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401) clearPublishSecret();
    if (!res.ok || j.error) throw new Error(j.error || `HTTP ${res.status}`);
    concorrentiDati = j;
  } catch (e) {
    toast('Errore report concorrenti: ' + e.message, 'error');
    if (!concorrentiDati) { box.innerHTML = concorrentiNota('Non riuscito: ' + e.message); return; }
  }
  concorrentiDisegna();
}

function concorrentiRiga(c) {
  const num = (n) => (typeof n === 'number' ? n.toLocaleString('it-IT') : 'n.d.');
  const link = /^https:\/\/www\.instagram\.com\//.test(c.link || '') ? c.link : '';
  const giorno = new Date(c.data).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  const numeri = [c.visualizzazioni !== null ? `${num(c.visualizzazioni)} visualizzazioni` : '', `${num(c.like)} like`, `${num(c.commenti)} commenti`].filter(Boolean).join(' · ');
  const voto = c.volte === null ? '' : `<strong style="font-family:var(--font-mono);font-size:12px;color:${c.bene ? 'var(--accent)' : 'var(--ink-mute)'};" title="Rispetto al contenuto tipico della pagina">×${esc(c.volte.toLocaleString('it-IT'))}</strong>`;
  return `<div class="queue-row">
    <div class="queue-main">
      <div class="queue-cap">${esc(c.testo || '(senza didascalia)')}</div>
      <div class="queue-meta">${esc(c.pagine.map((p) => '@' + p).join(' + '))} · ${esc(c.tipo)} · ${esc(giorno)}${c.nuovo ? ' · appena uscito' : ''}<br>${esc(numeri)}</div>
    </div>
    ${voto}
    ${link ? `<a class="cal-btn" href="${esc(link)}" target="_blank" rel="noopener">Apri</a>` : ''}
  </div>`;
}

function concorrentiDisegna() {
  const { pagine, report } = concorrentiDati;
  const chip = pagine.map((p) => `<span style="font-family:var(--font-mono);font-size:11px;border:1px solid var(--line);border-radius:14px;padding:4px 4px 4px 10px;">@${esc(p)} <button type="button" data-togli="${esc(p)}" aria-label="Togli ${esc(p)}" style="background:none;border:0;color:var(--ink-mute);cursor:pointer;">×</button></span>`).join('');
  let corpo = concorrentiNota('Nessun report ancora: premi «Aggiorna ora».');
  if (report) {
    const bene = report.contenuti.filter((c) => c.bene).sort((a, b) => b.volte - a.volte);
    const quando = new Date(report.creato).toLocaleString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const titolo = (t) => `<div style="font-weight:700;margin:18px 0 8px;">${esc(t)}</div>`;
    corpo = `<div class="panel-sub" style="margin-top:14px;">Ultimi ${esc(report.giorni)} giorni · aggiornato ${esc(quando)}</div>`
      + report.errori.map((e) => `<div class="queue-meta" style="color:var(--neg);">⚠ @${esc(e.nome)} non letta: ${esc(e.errore)}</div>`).join('')
      + titolo(`Andati bene (${bene.length})`)
      + (bene.map(concorrentiRiga).join('') || concorrentiNota('Nessuno sopra il solito in questi giorni.'))
      + `<details style="margin-top:14px;"><summary style="cursor:pointer;font-weight:700;">Tutti i contenuti (${report.contenuti.length})</summary><div style="margin-top:10px;">${report.contenuti.map(concorrentiRiga).join('')}</div></details>`;
  }
  concorrentiBox().innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:6px;">${chip}</div>
    <div class="intel-field" style="margin-top:10px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <input type="text" id="concorrentiNuova" placeholder="@nomepagina o link" style="max-width:260px;">
        <button type="button" class="cal-btn" data-aggiungi>+ Aggiungi pagina</button>
        <button type="button" class="cal-btn primary" data-aggiorna>Aggiorna ora</button>
      </div>
    </div>${corpo}`;
}

document.addEventListener('click', async (ev) => {
  if (ev.target.closest('.tab-btn[data-tab="intelligence"]')) return concorrentiCarica();
  const b = ev.target.closest('#concorrentiBox button');
  if (!b) return;
  b.disabled = true;
  if (b.dataset.togli) await concorrentiCarica({ azione: 'togli', nome: b.dataset.togli }, true);
  else if ('aggiungi' in b.dataset) await concorrentiCarica({ azione: 'aggiungi', nome: document.getElementById('concorrentiNuova').value }, true);
  else if ('aggiorna' in b.dataset) await concorrentiCarica({ azione: 'aggiorna' }, true);
  else if ('mostra' in b.dataset) await concorrentiCarica(null, true);
  b.disabled = false;
});
