// ============================================================================
// js/12-numeri.js — Scheda «Numeri»: i KPI Instagram sulle ultime settimane
// («Tenuta del gancio», «Efficienza dei contenuti», copertura giornaliera e
// cinque riquadri).
// Una «settimana» sono 7 giorni completi; l'ultima finisce con l'ultimo giorno
// disponibile prima di oggi.
// Dipendenze: nessuna (usa solo i dati passati da init()).
// ============================================================================

const NUMERI_MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

// Data locale in formato AAAA-MM-GG
function numeriDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function numeriShift(day, days) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return numeriDay(d);
}

// «25–31 dicembre» oppure, a cavallo di due mesi, «29 dicembre – 4 gennaio»
function numeriRange(from, to, short) {
  const a = new Date(from + 'T12:00:00');
  const b = new Date(to + 'T12:00:00');
  const mese = d => short ? NUMERI_MESI[d.getMonth()].slice(0, 3) : NUMERI_MESI[d.getMonth()];
  if (a.getMonth() === b.getMonth()) return short ? `${a.getDate()}–${b.getDate()}` : `${a.getDate()}–${b.getDate()} ${mese(b)}`;
  return `${a.getDate()} ${mese(a)} – ${b.getDate()} ${mese(b)}`;
}

function numeriFmt(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function numeriMedian(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

// Efficienza: quante persone su 1.000 raggiunte salvano, condividono o commentano
// (i like restano fuori). Si prende il post tipico (mediana), con un decimale.
function numeriEfficacia(posts) {
  const v = posts.filter(p => p.media_reach > 0)
    .map(p => ((p.media_saved || 0) + (p.media_shares || 0) + (p.media_comments_count || 0)) / p.media_reach * 1000)
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return Math.round((v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) * 10) / 10;
}

function numeriDec(n) {
  return n.toFixed(1).replace('.', ',');
}

function numeriWeeks(daily, posts, today) {
  const last = daily.map(d => d.date).filter(d => d < today).sort().pop();
  if (!last) return null;
  return [3, 2, 1, 0].map(back => {
    const to = numeriShift(last, -7 * back);
    const from = numeriShift(to, -6);
    const days = daily.filter(d => d.date >= from && d.date <= to);
    const week = posts.filter(p => {
      const day = numeriDay(new Date(p.timestamp));
      return day >= from && day <= to;
    });
    const sum = (list, key) => list.reduce((s, x) => s + (x[key] || 0), 0);
    const complete = days.length >= 6; // con buchi più grandi il numero inganna
    return {
      from, to,
      posts: week.length,
      efficacia: numeriEfficacia(week),
      followers: complete ? sum(days, 'follower_count_1d') : null,
      reachDay: complete ? Math.round(sum(days, 'reach') / days.length) : null,
      reachPost: numeriMedian(week.map(p => p.media_reach).filter(v => v > 0)),
      shares: sum(week, 'media_shares'),
      saved: sum(week, 'media_saved'),
      comments: sum(week, 'media_comments_count'),
    };
  });
}

function numeriPill(cur, prev) {
  if (cur == null || prev == null) return '';
  const d = cur - prev;
  if (d === 0) return '<span class="kn-pill">uguale</span>';
  return `<span class="kn-pill ${d > 0 ? 'up' : 'down'}" aria-label="${d > 0 ? 'in più' : 'in meno'}: ${numeriFmt(Math.abs(d))}">${d > 0 ? '▲' : '▼'} ${numeriFmt(Math.abs(d))}</span>`;
}

// Quattro barre, una per settimana; l'altezza è relativa alla settimana migliore
function numeriBars(weeks, key, fmt = numeriFmt) {
  const values = weeks.map(w => w[key]);
  const max = Math.max(1, ...values.map(v => v || 0));
  return '<ol class="kn-bars">' + weeks.map((w, i) => {
    const v = values[i];
    const h = v ? Math.max(3, v / max * 100) : 0;
    return `<li class="${i === 3 ? 'now' : ''}"><div><b>${v == null ? '—' : fmt(v)}</b><i style="height:${h.toFixed(1)}%"></i></div><span>${numeriRange(w.from, w.to, true)}</span></li>`;
  }).join('') + '</ol>';
}

function numeriCard(weeks, key, title, sub, extra) {
  const cur = weeks[3][key];
  return `<article class="kn-card${extra ? ' ' + extra : ''}"><h2>${title}</h2><p class="kn-sub">${sub}</p>` +
    `<p class="kn-value">${cur == null ? '—' : numeriFmt(cur)}${numeriPill(cur, weeks[2][key])}</p>${numeriBars(weeks, key)}</article>`;
}

const numeriEff1 = p => ((p.media_saved || 0) + (p.media_shares || 0) + (p.media_comments_count || 0)) / p.media_reach * 1000;

// Fino a 8 settimane di efficienza, quante ne coprono i post caricati
function numeriEffWeeks(posts, last) {
  const oldest = posts.map(p => numeriDay(new Date(p.timestamp))).sort()[0];
  return [7, 6, 5, 4, 3, 2, 1, 0].map(back => {
    const to = numeriShift(last, -7 * back);
    const from = numeriShift(to, -6);
    const list = posts.filter(p => {
      const day = numeriDay(new Date(p.timestamp));
      return p.media_reach > 0 && day >= from && day <= to;
    });
    return { from, to, list, value: numeriEfficacia(list) };
  }).filter(w => oldest && w.to >= oldest);
}

// Il numero chiave, in cima: la settimana contro «il solito» (gli ultimi post
// caricati) e l'andamento delle settimane in un grafico a linea
function numeriEffCard(weeks, posts, effWeeks) {
  const cur = weeks[3].efficacia;
  const prev = weeks[2].efficacia;
  const solito = numeriEfficacia(posts);
  let pill = '';
  if (cur != null && solito != null) {
    const verso = cur > solito ? 'up' : cur < solito ? 'down' : '';
    const testo = verso === 'up' ? '▲ sopra il tuo solito' : verso === 'down' ? '▼ sotto il tuo solito' : 'come il tuo solito';
    pill = `<span class="kn-pill ${verso}">${testo}</span>`;
  }

  const points = effWeeks.map(w => {
    const d = new Date(w.to + 'T12:00:00');
    return {
      value: w.value,
      axis: `${d.getDate()} ${NUMERI_MESI[d.getMonth()].slice(0, 3)}`,
      label: `${numeriRange(w.from, w.to)}: ${w.value == null ? 'nessun post' : numeriDec(w.value)}`,
    };
  });

  return '<article class="kn-card kn-eff kn-resa"><div class="kn-eff-head"><h2>Efficienza dei contenuti</h2>' +
    '<p class="kn-sub">Su 1.000 persone raggiunte, quante salvano, condividono o commentano</p>' +
    `<p class="kn-value">${cur == null ? '—' : numeriDec(cur)}${pill}</p>` +
    `<p class="kn-sub">${prev == null ? '' : `la settimana prima ${numeriDec(prev)}`}</p></div>` +
    numeriLine(points, solito, numeriDec, 'Un punto a settimana (data dell’ultimo giorno)') +
    '<div class="kn-info kn-eff-info" aria-live="polite"><p class="kn-info-none">Tocca una settimana per vedere i post migliori</p></div></article>';
}

// Grafico a linea dei KPI in cima: un punto per voce, linea tratteggiata sul «solito»
function numeriLine(points, solito, fmt, note) {
  const top = Math.max(1, solito || 0, ...points.map(p => p.value || 0)) * 1.2;
  const n = points.length;
  const x = i => (i + .5) / n * 100;
  const y = v => 100 - v / top * 100;
  const pts = points.map((p, i) => (p.value == null ? null : [x(i), y(p.value)])).filter(Boolean);
  const line = pts.map(p => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
  const area = pts.length ? `${pts[0][0].toFixed(2)},100 ${line} ${pts[pts.length - 1][0].toFixed(2)},100` : '';
  const dots = points.map((p, i) => {
    const now = i === n - 1 ? ' now' : '';
    const dot = p.value == null ? '' : `<span class="kn-eff-dot" style="top:${y(p.value).toFixed(2)}%"><b>${fmt(p.value)}</b></span>`;
    return `<button type="button" class="kn-eff-col${now}" data-point="${i}" aria-label="${p.label}">${dot}</button>`;
  }).join('');
  const labels = points.map((p, i) => `<span class="${i === n - 1 ? 'now' : ''}">${p.axis}</span>`).join('');
  const media = solito == null ? '' : `<s style="top:${y(solito).toFixed(2)}%"></s>`;
  return '<div class="kn-eff-chart"><div class="kn-eff-plot">' +
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${area}"/><polyline points="${line}"/></svg>` +
    `${media}<div class="kn-eff-cols">${dots}</div></div><div class="kn-eff-axis">${labels}</div>` +
    `<p class="kn-sub">${note}${solito == null ? '' : `; la riga tratteggiata è il tuo solito, ${fmt(solito)}`}</p></div>`;
}

// Riga di un post con il suo valore, usata sotto il grafico e negli hook
function numeriEl(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function numeriPostLink(p, cls) {
  const link = /^https:\/\//.test(p.media_permalink || '');
  const row = numeriEl(link ? 'a' : 'div', cls);
  if (link) { row.href = p.media_permalink; row.target = '_blank'; row.rel = 'noopener'; }
  return row;
}

const numeriTitle = p => (p.media_caption || '').trim().split('\n')[0] || 'Post senza testo';

function numeriWireEff(grid, effWeeks) {
  const info = grid.querySelector('.kn-resa .kn-eff-info');
  const cols = [...grid.querySelectorAll('.kn-resa .kn-eff-col')];
  cols.forEach(btn => btn.addEventListener('click', () => {
    const w = effWeeks[Number(btn.dataset.point)];
    cols.forEach(b => b.classList.toggle('on', b === btn));
    const head = numeriEl('p', 'kn-info-day');
    head.append(numeriEl('strong', '', numeriRange(w.from, w.to)), w.value == null ? '' : ` · ${numeriDec(w.value)} su 1.000`);
    const rows = [...w.list].sort((a, b) => numeriEff1(b) - numeriEff1(a)).map(p => {
      const row = numeriPostLink(p, 'kn-info-post');
      row.append(numeriEl('span', '', numeriTitle(p)), numeriEl('b', '', numeriDec(numeriEff1(p))));
      return row;
    });
    info.replaceChildren(head, ...(rows.length ? rows : [numeriEl('p', 'kn-info-none', 'Nessun post quella settimana')]));
  }));
}

// Tenuta del gancio: la quota che non salta il reel nei primi 3 secondi
const numeriStay = p => Math.round(100 - p.media_skip_rate);
const numeriPerc = n => `${n}%`;

// I reel con il dato, dal più vecchio al più recente
function numeriReels(posts) {
  return posts.filter(p => p.media_type === 'REELS' && p.media_skip_rate != null)
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

// Il KPI: il reel tipico tra gli ultimi 3, contro «il solito» (tutti i reel caricati)
function numeriHookCard(reels) {
  if (!reels.length) return '';
  const stays = reels.map(numeriStay);
  const last = stays.slice(-3);
  const before = stays.slice(-6, -3);
  const cur = numeriMedian(last);
  const solito = numeriMedian(stays);
  const diff = cur - solito; // 2 punti in più o in meno sono rumore
  const verso = diff > 2 ? 'up' : diff < -2 ? 'down' : '';
  const testo = verso === 'up' ? '▲ sopra il tuo solito' : verso === 'down' ? '▼ sotto il tuo solito' : 'in linea col tuo solito';
  const points = reels.slice(-10).map(p => {
    const d = new Date(p.timestamp);
    const axis = `${d.getDate()} ${NUMERI_MESI[d.getMonth()].slice(0, 3)}`;
    return { value: numeriStay(p), axis, label: `Reel del ${axis}: ${numeriStay(p)}%` };
  });

  return '<article class="kn-card kn-eff kn-gancio"><div class="kn-eff-head"><h2>Tenuta del gancio</h2>' +
    '<p class="kn-sub">Quanti restano oltre i primi 3 secondi, sugli ultimi 3 reel (stima di Instagram)</p>' +
    `<p class="kn-value">${cur}%<span class="kn-pill ${verso}">${testo}</span></p>` +
    `<p class="kn-sub">${before.length === 3 ? `i 3 reel prima ${numeriMedian(before)}%` : ''}</p></div>` +
    numeriLine(points, solito, numeriPerc, 'Un punto per reel') +
    '<div class="kn-info kn-eff-info" aria-live="polite"><p class="kn-info-none">Tocca un punto per vedere il reel</p></div></article>';
}

function numeriWireHook(grid, reels) {
  const info = grid.querySelector('.kn-gancio .kn-eff-info');
  const cols = [...grid.querySelectorAll('.kn-gancio .kn-eff-col')];
  const shown = reels.slice(-10);
  cols.forEach(btn => btn.addEventListener('click', () => {
    const p = shown[Number(btn.dataset.point)];
    cols.forEach(b => b.classList.toggle('on', b === btn));
    const head = numeriEl('p', 'kn-info-day');
    head.append(numeriEl('strong', '', `${numeriStay(p)}%`),
      p.media_watch_ms > 0 ? ` · visto in media ${Math.round(p.media_watch_ms / 1000)} s` : '');
    const row = numeriPostLink(p, 'kn-info-post');
    row.append(numeriEl('span', '', numeriTitle(p)));
    info.replaceChildren(head, row);
  }));
}

function numeriDayName(day) {
  const d = new Date(day + 'T12:00:00');
  return `${d.getDate()} ${NUMERI_MESI[d.getMonth()]}`;
}

// Tocco (o mouse) su un giorno del grafico: persone raggiunte e post usciti quel giorno
let numeriPicked = null;
function numeriWireDays(grid, daily, posts) {
  const info = grid.querySelector('.kn-hero .kn-info');
  const days = [...grid.querySelectorAll('button.kn-day')];
  if (!info || !days.length) return;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const show = btn => {
    const day = btn.dataset.day;
    numeriPicked = day;
    days.forEach(b => { b.classList.toggle('on', b === btn); b.tabIndex = b === btn ? 0 : -1; });
    const reach = (daily.find(d => d.date === day) || {}).reach || 0;
    const head = el('p', 'kn-info-day');
    head.append(el('strong', '', numeriDayName(day)), ` · ${numeriFmt(reach)} persone raggiunte`);
    const out = posts.filter(p => numeriDay(new Date(p.timestamp)) === day);
    const rows = out.map(p => {
      const link = /^https:\/\//.test(p.media_permalink || '');
      const row = el(link ? 'a' : 'div', 'kn-info-post');
      if (link) { row.href = p.media_permalink; row.target = '_blank'; row.rel = 'noopener'; }
      row.append(el('span', '', (p.media_caption || '').trim().split('\n')[0] || 'Post senza testo'));
      if (p.media_reach > 0) row.append(el('b', '', `${numeriFmt(p.media_reach)} in totale`));
      return row;
    });
    info.replaceChildren(head, ...(rows.length ? rows : [el('p', 'kn-info-none', 'Nessun post uscito quel giorno')]));
  };
  days.forEach((btn, i) => {
    btn.addEventListener('click', () => show(btn));
    btn.addEventListener('keydown', e => {
      const next = days[i + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)];
      if (next && next !== btn) { e.preventDefault(); show(next); next.focus(); }
    });
  });
  // Le barre sono strette: si sceglie il giorno più vicino al dito (anche scorrendo) o al mouse
  const plot = grid.querySelector('.kn-plot');
  const nearest = e => {
    const dist = b => { const r = b.getBoundingClientRect(); return Math.abs(e.clientX - (r.left + r.right) / 2); };
    const btn = days.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    if (btn.dataset.day !== numeriPicked) show(btn);
  };
  plot.addEventListener('pointerdown', nearest);
  plot.addEventListener('pointermove', nearest);
  const before = days.find(b => b.dataset.day === numeriPicked);
  if (before) show(before);
  else {
    days[days.length - 1].tabIndex = 0;
    info.replaceChildren(el('p', 'kn-info-none', 'Tocca un giorno per vedere cosa è uscito'));
  }
}

// Grafico grande: le persone raggiunte ogni giorno, con la media di ogni settimana
function numeriHero(weeks, daily) {
  const reach = new Map(daily.map(d => [d.date, d.reach || 0]));
  const days = weeks.map(w => [0, 1, 2, 3, 4, 5, 6].map(n => numeriShift(w.from, n)));
  const max = Math.max(1, ...days.flat().map(d => reach.get(d) || 0));
  const unit = Math.pow(10, Math.floor(Math.log10(max / 3)));
  const step = [1, 2, 2.5, 3, 4, 5, 10].map(m => m * unit).find(s => s * 3 >= max);
  const top = step * 3;
  const pct = v => (v / top * 100).toFixed(2);

  const lines = [0, 1, 2, 3].map(n => `<u style="bottom:${pct(step * n)}%"><span>${numeriFmt(step * n)}</span></u>`).join('');
  const cols = weeks.map((w, i) => {
    const bars = days[i].map(day => {
      if (!reach.has(day)) return '<span class="kn-day"></span>';
      const v = reach.get(day);
      return `<button type="button" class="kn-day" tabindex="-1" data-day="${day}" aria-label="${numeriDayName(day)}: ${numeriFmt(v)} persone"><i style="height:${pct(v)}%"></i></button>`;
    }).join('');
    const avg = w.reachDay == null ? '' : `<s style="bottom:${pct(w.reachDay)}%"><b>${numeriFmt(w.reachDay)}</b></s>`;
    return `<div class="kn-week${i === 3 ? ' now' : ''}">${bars}${avg}</div>`;
  }).join('');
  const labels = weeks.map((w, i) => `<span class="${i === 3 ? 'now' : ''}">${numeriRange(w.from, w.to, true)}</span>`).join('');

  const cur = weeks[3].reachDay;
  return '<article class="kn-card kn-hero"><h2>Persone raggiunte al giorno</h2>' +
    '<p class="kn-sub">Ultime 4 settimane; la linea tratteggiata è la media della settimana</p>' +
    `<p class="kn-value">${cur == null ? '—' : numeriFmt(cur)}${numeriPill(cur, weeks[2].reachDay)}<small>di media</small></p>` +
    `<div class="kn-plot">${lines}<div class="kn-weeks">${cols}</div></div><div class="kn-axis">${labels}</div><div class="kn-info" aria-live="polite"></div></article>`;
}

function renderNumeri(daily, profile, posts, isMock) {
  const grid = document.getElementById('knGrid');
  const period = document.getElementById('knPeriod');
  if (!grid || !period) return;

  const weeks = isMock ? null : numeriWeeks(daily, posts, numeriDay(new Date()));
  if (!weeks) { // mai mostrare i dati di prova come numeri veri
    period.textContent = '';
    grid.innerHTML = '<p class="kn-empty">Numeri di Instagram non disponibili. Riprova con «Aggiorna».</p>';
    return;
  }

  const now = weeks[3];
  period.textContent = `${numeriRange(now.from, now.to)}, rispetto alla settimana prima`;
  const sui = now.posts === 1 ? 'sul post della settimana' : `sui ${now.posts} post della settimana`;
  const total = profile && profile.followers_count;
  const effWeeks = numeriEffWeeks(posts, weeks[3].to);
  const reels = numeriReels(posts);
  grid.innerHTML = [
    numeriHookCard(reels),
    numeriEffCard(weeks, posts, effWeeks),
    numeriHero(weeks, daily),
    numeriCard(weeks, 'followers', 'Nuovi follower', total ? `${numeriFmt(total)} in totale` : 'nella settimana', 'kn-follow'),
    numeriCard(weeks, 'reachPost', 'Persone raggiunte per post', 'il post tipico'),
    numeriCard(weeks, 'shares', 'Condivisioni', sui),
    numeriCard(weeks, 'saved', 'Salvataggi', sui),
    numeriCard(weeks, 'comments', 'Commenti', sui),
  ].join('');
  numeriWireDays(grid, daily, posts);
  numeriWireEff(grid, effWeeks);
  numeriWireHook(grid, reels);
}
