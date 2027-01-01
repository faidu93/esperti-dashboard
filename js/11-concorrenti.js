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
    if (!concorrentiDati) {
      box.innerHTML = concorrentiNota('Non riuscito: ' + e.message) + '<button type="button" class="cal-btn" data-mostra>Riprova</button>';
      return;
    }
    // Aggiunta o rimozione fallita: la schermata resta com'è, col nome appena scritto.
    if (corpo && corpo.azione !== 'aggiorna') return;
  }
  concorrentiDisegna();
}

// Due viste (reel / post e caroselli): ognuna ha i suoi KPI e i suoi ordinamenti.
const CONCORRENTI_VISTE = {
  reel: { nome: 'Reel', vuoto: 'Nessun reel in questi giorni.', kpi: [['visualizzazioni', 'Views'], ['like', 'Like'], ['commenti', 'Commenti']] },
  post: { nome: 'Post e caroselli', vuoto: 'Nessun post o carosello in questi giorni.', kpi: [['like', 'Like'], ['commenti', 'Commenti']] },
};
let concorrentiVista = null; // scelta al primo report; poi resta quella toccata
let concorrentiOrdine = 'volte';

function concorrentiNumero(n) {
  if (typeof n !== 'number') return '–';
  const it = (v) => v.toLocaleString('it-IT', { maximumFractionDigits: 1 });
  if (n >= 999950) return `${it(n / 1e6)} mln`;
  if (n >= 1e4) return `${it(n / 1e3)}k`;
  return n.toLocaleString('it-IT');
}

// Argomento, dalle parole della didascalia: vince la prima regola che corrisponde (niente IA: sarebbe a consumo).
const CONCORRENTI_ARGOMENTI = [
  ['Consigli di giornata', /chi schierare|ranking (portieri|difensori|centrocampisti|attaccanti)|scommesse al fantacalcio|consigli (per reparto|per la)|probabili formazioni/],
  ['Storie e curiosità', /quella volta|ultimi \d\d anni|gli ex\b|nati il|a 19 anni|nessuno poteva prevedere|la scena/],
  ['Scambi e mercato', /scambi|cedere|mercato|parcheggiat|trasferiment|listone|arrivo di|\bvice\b/],
  ['Classifiche e bilanci', /(del|il|fine) 2026|top ?11|flop|delusion|bidoni|premi\b|classifica|dicembre di fuoco/],
  ['Analisi e tattica', /analiz|analisi|gol attesi|\bxg\b|heatmap|statistica|quando gioca|\bdato\b|blocco|difesa|assist|promess|\bpunta\b/],
];
let concorrentiArgomento = ''; // '' = tutti

function concorrentiTema(testo) {
  // NFKD riporta a lettere normali i grassetti «𝗥𝗔𝗡𝗞𝗜𝗡𝗚»; gli hashtag non contano.
  const t = String(testo || '').normalize('NFKD').replace(/#\S+/g, ' ').toLowerCase();
  return CONCORRENTI_ARGOMENTI.find(([, regola]) => regola.test(t))?.[0] || 'Altro';
}

function concorrentiRiga(c) {
  const link = /^https:\/\/www\.instagram\.com\//.test(c.link || '') ? c.link : '';
  const copertina = /^https:\/\//.test(c.copertina || '') ? c.copertina : '';
  const titolo = (c.testo || '').trim().split('\n')[0] || '(senza didascalia)';
  const giorno = new Date(c.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const icona = c.tipo === 'Reel' || c.tipo === 'Video' ? 'movie' : c.tipo === 'Carosello' ? 'filter_none' : 'image';
  const apri = (classe, dentro, extra = '') => (link
    ? `<a class="${classe}" href="${esc(link)}" target="_blank" rel="noopener"${extra}>${dentro}</a>`
    : `<span class="${classe}">${dentro}</span>`);
  // Il segnaposto sta sotto l'immagine: se il link di Instagram è scaduto, l'immagine si toglie e resta lui.
  const immagine = `<span class="material-symbols-rounded" aria-hidden="true">${icona}</span>${copertina
    ? `<img src="${esc(copertina)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}`;
  const kpi = CONCORRENTI_VISTE[concorrentiVista].kpi.map(([k, nome]) =>
    `<div class="conc-kpi${k === concorrentiOrdine ? ' scelto' : ''}"><dt>${nome}</dt><dd>${concorrentiNumero(c[k])}</dd></div>`).join('');
  const resa = typeof c.volte === 'number' ? `×${c.volte.toLocaleString('it-IT', { maximumFractionDigits: c.volte >= 10 ? 1 : 2 })}` : '–';
  return `<li class="conc-item${c.bene ? ' bene' : ''}">
    ${apri('conc-cover', immagine, ' tabindex="-1" aria-hidden="true"')}
    <div class="conc-testo">
      ${apri('conc-titolo', esc(titolo))}
      <div class="conc-tema">${esc(concorrentiTema(c.testo))}</div>
      <div class="conc-pagine">${esc((c.pagine || []).map((p) => '@' + p).join(' + '))}</div>
      <div class="conc-quando">${concorrentiVista === 'post' ? `${esc(c.tipo)}, ` : ''}${esc(giorno)}${c.nuovo ? ' <b>Nuovo</b>' : ''}</div>
    </div>
    <dl class="conc-numeri">${kpi}<div class="conc-kpi conc-resa${concorrentiOrdine === 'volte' ? ' scelto' : ''}"><dt>Resa</dt><dd>${resa}</dd></div></dl>
  </li>`;
}

function concorrentiElenco(contenuti) {
  const gruppi = { reel: contenuti.filter((c) => c.tipo === 'Reel'), post: contenuti.filter((c) => c.tipo !== 'Reel') };
  if (!concorrentiVista) concorrentiVista = gruppi.reel.length || !gruppi.post.length ? 'reel' : 'post';
  const vista = CONCORRENTI_VISTE[concorrentiVista];
  const ordini = [['volte', 'Resa'], ...vista.kpi, ['data', 'Più recenti']];
  if (!ordini.some(([k]) => k === concorrentiOrdine)) concorrentiOrdine = 'volte';
  const valore = (c) => {
    if (concorrentiOrdine === 'data') return Date.parse(c.data) || 0;
    return typeof c[concorrentiOrdine] === 'number' ? c[concorrentiOrdine] : -1;
  };
  const conteggi = new Map();
  for (const c of gruppi[concorrentiVista]) {
    const t = concorrentiTema(c.testo);
    conteggi.set(t, (conteggi.get(t) || 0) + 1);
  }
  if (!conteggi.has(concorrentiArgomento)) concorrentiArgomento = '';
  const righe = gruppi[concorrentiVista]
    .filter((c) => !concorrentiArgomento || concorrentiTema(c.testo) === concorrentiArgomento)
    .sort((a, b) => valore(b) - valore(a));
  const schede = Object.entries(CONCORRENTI_VISTE).map(([k, v]) =>
    `<button type="button" data-vista="${k}" aria-pressed="${k === concorrentiVista}">${v.nome} <span>${gruppi[k].length}</span></button>`).join('');
  const opzione = (k, nome, scelto) => `<option value="${esc(k)}"${k === scelto ? ' selected' : ''}>${esc(nome)}</option>`;
  const temi = [opzione('', 'Tutti gli argomenti', concorrentiArgomento),
    ...[...conteggi].sort((a, b) => b[1] - a[1]).map(([t, n]) => opzione(t, `${t} (${n})`, concorrentiArgomento))].join('');
  const ordine = ordini.map(([k, nome]) => opzione(k, `Ordina: ${nome.toLowerCase()}`, concorrentiOrdine)).join('');
  return `<div class="conc-barra">
      <div class="conc-schede" role="group" aria-label="Tipo di contenuto">${schede}</div>
      <div class="conc-menu">
        <select data-argomento aria-label="Argomento">${temi}</select>
        <select data-ordina aria-label="Ordina per">${ordine}</select>
      </div>
    </div>
    <p class="conc-legenda">Resa ×2 = il doppio del solito di quella pagina, nello stesso formato. <b>In verde da ×1,5.</b></p>
    ${righe.length ? `<ul class="conc-lista ${concorrentiVista}">${righe.map(concorrentiRiga).join('')}</ul>` : concorrentiNota(vista.vuoto)}`;
}

function concorrentiDisegna() {
  const { pagine, report } = concorrentiDati;
  const chip = pagine.map((p) => `<span class="conc-pagina">@${esc(p)}<button type="button" data-togli="${esc(p)}" aria-label="Togli ${esc(p)}">×</button></span>`).join('');
  const aperte = concorrentiBox().querySelector('details')?.open ? ' open' : '';
  let corpo = concorrentiNota('Nessun report ancora: premi «Aggiorna».');
  let quando = '';
  if (report) {
    quando = `Ultimi ${report.giorni} giorni · aggiornato il ${new Date(report.creato).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
    corpo = report.errori.map((e) => `<div class="conc-errore">⚠ @${esc(e.nome)} non letta: ${esc(e.errore)}</div>`).join('')
      + (report.contenuti.length ? concorrentiElenco(report.contenuti) : concorrentiNota('Nessun contenuto in questi giorni.'));
  }
  concorrentiBox().innerHTML = `<div class="conc-testa">
      <span>${esc(quando)}</span>
      <button type="button" data-aggiorna><span class="material-symbols-rounded" aria-hidden="true">refresh</span>Aggiorna</button>
    </div>${corpo}
    <details class="conc-seguite"${aperte}><summary>Pagine seguite (${pagine.length})</summary>
      <div class="conc-pagine-elenco">${chip}</div>
      <div class="conc-aggiungi">
        <input type="text" id="concorrentiNuova" placeholder="@nomepagina o link" aria-label="Nuova pagina da seguire">
        <button type="button" class="cal-btn" data-aggiungi>+ Aggiungi pagina</button>
      </div>
    </details>`;
}

// Copertine scadute o non raggiungibili: via l'immagine, resta il segnaposto (l'errore non risale, serve la cattura).
document.addEventListener('error', (ev) => {
  if (ev.target.matches?.('#concorrentiBox .conc-cover img')) ev.target.remove();
}, true);

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'concorrentiNuova') concorrentiBox().querySelector('[data-aggiungi]').click();
});

document.addEventListener('change', (ev) => {
  const menu = ev.target.closest('#concorrentiBox select');
  if (!menu) return;
  const quale = 'ordina' in menu.dataset ? 'ordina' : 'argomento';
  if (quale === 'ordina') concorrentiOrdine = menu.value; else concorrentiArgomento = menu.value;
  concorrentiDisegna();
  concorrentiBox().querySelector(`select[data-${quale}]`)?.focus({ preventScroll: true });
});

document.addEventListener('click', async (ev) => {
  if (ev.target.closest('.tab-btn[data-tab="intelligence"]')) return concorrentiCarica();
  const b = ev.target.closest('#concorrentiBox button');
  if (!b) return;
  if (b.dataset.vista) {
    concorrentiVista = b.dataset.vista;
    concorrentiDisegna();
    concorrentiBox().querySelector(`[data-vista="${concorrentiVista}"]`)?.focus({ preventScroll: true });
    return;
  }
  b.disabled = true;
  if (b.dataset.togli) await concorrentiCarica({ azione: 'togli', nome: b.dataset.togli }, true);
  else if ('aggiungi' in b.dataset) await concorrentiCarica({ azione: 'aggiungi', nome: document.getElementById('concorrentiNuova').value }, true);
  else if ('aggiorna' in b.dataset) await concorrentiCarica({ azione: 'aggiorna' }, true);
  else if ('mostra' in b.dataset) await concorrentiCarica(null, true);
  b.disabled = false;
});
