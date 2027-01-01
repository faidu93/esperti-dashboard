// ============================================================================
// js/12-numeri.js — Scheda «Numeri»: sei KPI Instagram sulle ultime 4 settimane
// (grafico grande della copertura giornaliera + cinque riquadri).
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
function numeriBars(weeks, key) {
  const values = weeks.map(w => w[key]);
  const max = Math.max(1, ...values.map(v => v || 0));
  return '<ol class="kn-bars">' + weeks.map((w, i) => {
    const v = values[i];
    const h = v ? Math.max(3, v / max * 100) : 0;
    return `<li class="${i === 3 ? 'now' : ''}"><div><b>${v == null ? '—' : numeriFmt(v)}</b><i style="height:${h.toFixed(1)}%"></i></div><span>${numeriRange(w.from, w.to, true)}</span></li>`;
  }).join('') + '</ol>';
}

function numeriCard(weeks, key, title, sub, extra) {
  const cur = weeks[3][key];
  return `<article class="kn-card${extra ? ' ' + extra : ''}"><h2>${title}</h2><p class="kn-sub">${sub}</p>` +
    `<p class="kn-value">${cur == null ? '—' : numeriFmt(cur)}${numeriPill(cur, weeks[2][key])}</p>${numeriBars(weeks, key)}</article>`;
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
      if (!reach.has(day)) return '<i></i>';
      const v = reach.get(day);
      const d = new Date(day + 'T12:00:00');
      return `<i style="height:${pct(v)}%" title="${d.getDate()} ${NUMERI_MESI[d.getMonth()]}: ${numeriFmt(v)} persone"></i>`;
    }).join('');
    const avg = w.reachDay == null ? '' : `<s style="bottom:${pct(w.reachDay)}%"><b>${numeriFmt(w.reachDay)}</b></s>`;
    return `<div class="kn-week${i === 3 ? ' now' : ''}">${bars}${avg}</div>`;
  }).join('');
  const labels = weeks.map((w, i) => `<span class="${i === 3 ? 'now' : ''}">${numeriRange(w.from, w.to, true)}</span>`).join('');

  const cur = weeks[3].reachDay;
  return '<article class="kn-card kn-hero"><h2>Persone raggiunte al giorno</h2>' +
    '<p class="kn-sub">Ultime 4 settimane; la linea tratteggiata è la media della settimana</p>' +
    `<p class="kn-value">${cur == null ? '—' : numeriFmt(cur)}${numeriPill(cur, weeks[2].reachDay)}<small>di media</small></p>` +
    `<div class="kn-plot">${lines}<div class="kn-weeks">${cols}</div></div><div class="kn-axis">${labels}</div></article>`;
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
  grid.innerHTML = [
    numeriHero(weeks, daily),
    numeriCard(weeks, 'followers', 'Nuovi follower', total ? `${numeriFmt(total)} in totale` : 'nella settimana', 'kn-follow'),
    numeriCard(weeks, 'reachPost', 'Persone raggiunte per post', 'il post tipico'),
    numeriCard(weeks, 'shares', 'Condivisioni', sui),
    numeriCard(weeks, 'saved', 'Salvataggi', sui),
    numeriCard(weeks, 'comments', 'Commenti', sui),
  ].join('');
}
