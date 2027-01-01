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

// Colonne della lista: si ordina toccando l'intestazione (all'inizio i migliori in alto).
const CONCORRENTI_COLONNE = [['visualizzazioni', 'Views'], ['like', 'Like'], ['commenti', 'Comm.'], ['volte', 'Resa']];
let concorrentiOrdine = 'volte';

function concorrentiRiga(c) {
  const num = (n) => (typeof n === 'number' ? new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 }).format(n) : '–');
  const link = /^https:\/\/www\.instagram\.com\//.test(c.link || '') ? c.link : '';
  const giorno = new Date(c.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const titolo = esc((c.testo || '(senza didascalia)').split('\n')[0]);
  return `<tr${c.bene ? ' class="bene"' : ''}>
    <td>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${titolo}</a>` : `<span>${titolo}</span>`}
      <small>${esc(c.pagine.map((p) => '@' + p).join(' + '))} · ${esc(c.tipo)} · ${esc(giorno)}${c.nuovo ? ' · nuovo' : ''}</small></td>
    <td>${num(c.visualizzazioni)}</td><td>${num(c.like)}</td><td>${num(c.commenti)}</td>
    <td>${c.volte === null ? '–' : `×${esc(c.volte.toLocaleString('it-IT'))}`}</td>
  </tr>`;
}

function concorrentiTabella(contenuti) {
  const valore = (c) => (typeof c[concorrentiOrdine] === 'number' ? c[concorrentiOrdine] : -1);
  const righe = [...contenuti].sort((a, b) => valore(b) - valore(a));
  return `<table class="conc-tab"><thead><tr><th>Contenuto</th>${CONCORRENTI_COLONNE.map(([k, t]) =>
    `<th><button type="button" data-ordina="${k}">${t}${k === concorrentiOrdine ? ' ▼' : ''}</button></th>`).join('')}</tr></thead>
    <tbody>${righe.map(concorrentiRiga).join('')}</tbody></table>
    <div class="queue-meta" style="margin-top:8px;">Resa = quanto è andato rispetto al solito di quella pagina. In verde da ×1,5 in su.</div>`;
}

function concorrentiDisegna() {
  const { pagine, report } = concorrentiDati;
  const chip = pagine.map((p) => `<span style="font-family:var(--font-mono);font-size:11px;border:1px solid var(--line);border-radius:14px;padding:4px 4px 4px 10px;">@${esc(p)} <button type="button" data-togli="${esc(p)}" aria-label="Togli ${esc(p)}" style="background:none;border:0;color:var(--ink-mute);cursor:pointer;">×</button></span>`).join('');
  const aperte = concorrentiBox().querySelector('details')?.open ? ' open' : '';
  let corpo = concorrentiNota('Nessun report ancora: premi «Aggiorna ora».');
  let quando = '';
  if (report) {
    quando = `Ultimi ${report.giorni} giorni · ${report.contenuti.length} contenuti · aggiornato ${new Date(report.creato).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
    corpo = report.errori.map((e) => `<div class="queue-meta" style="color:var(--neg);">⚠ @${esc(e.nome)} non letta: ${esc(e.errore)}</div>`).join('')
      + (report.contenuti.length ? concorrentiTabella(report.contenuti) : concorrentiNota('Nessun contenuto in questi giorni.'));
  }
  concorrentiBox().innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
      <div class="queue-meta">${esc(quando)}</div>
      <button type="button" class="cal-btn" data-aggiorna>Aggiorna ora</button>
    </div>${corpo}
    <details style="margin-top:14px;"${aperte}><summary style="cursor:pointer;font-weight:700;">Pagine seguite (${pagine.length})</summary>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">${chip}</div>
      <div class="intel-field" style="margin-top:10px;"><div style="display:flex;gap:8px;flex-wrap:wrap;">
        <input type="text" id="concorrentiNuova" placeholder="@nomepagina o link" style="max-width:260px;">
        <button type="button" class="cal-btn" data-aggiungi>+ Aggiungi pagina</button>
      </div></div>
    </details>`;
}

document.addEventListener('click', async (ev) => {
  if (ev.target.closest('.tab-btn[data-tab="intelligence"]')) return concorrentiCarica();
  const b = ev.target.closest('#concorrentiBox button');
  if (!b) return;
  if (b.dataset.ordina) { concorrentiOrdine = b.dataset.ordina; return concorrentiDisegna(); }
  b.disabled = true;
  if (b.dataset.togli) await concorrentiCarica({ azione: 'togli', nome: b.dataset.togli }, true);
  else if ('aggiungi' in b.dataset) await concorrentiCarica({ azione: 'aggiungi', nome: document.getElementById('concorrentiNuova').value }, true);
  else if ('aggiorna' in b.dataset) await concorrentiCarica({ azione: 'aggiorna' }, true);
  else if ('mostra' in b.dataset) await concorrentiCarica(null, true);
  b.disabled = false;
});
