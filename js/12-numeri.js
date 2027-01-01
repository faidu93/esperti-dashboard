// ============================================================================
// js/12-numeri.js — Scheda «Numeri»: sei KPI Instagram sulle ultime 4 settimane.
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

function numeriTile(weeks, key, title, sub) {
  const values = weeks.map(w => w[key]);
  const cur = values[3];
  const prev = values[2];
  let delta = '';
  if (cur != null && prev != null) {
    const d = cur - prev;
    delta = d === 0
      ? '<span class="kn-delta">uguale</span>'
      : `<span class="kn-delta ${d > 0 ? 'up' : 'down'}" aria-label="${d > 0 ? 'in più' : 'in meno'}: ${numeriFmt(Math.abs(d))}">${d > 0 ? '▲' : '▼'} ${numeriFmt(Math.abs(d))}</span>`;
  }
  const max = Math.max(1, ...values.map(v => v || 0));
  const bars = weeks.map((w, i) => {
    const v = values[i];
    const h = v ? Math.max(3, Math.round(v / max * 64)) : 0;
    return `<li class="${i === 3 ? 'now' : ''}"><b>${v == null ? '—' : numeriFmt(v)}</b><i style="height:${h}px"></i><span>${numeriRange(w.from, w.to, true)}</span></li>`;
  }).join('');
  return `<article class="kn-tile"><h2>${title}</h2><p class="kn-sub">${sub}</p>` +
    `<p class="kn-value">${cur == null ? '—' : numeriFmt(cur)}${delta}</p><ol class="kn-bars">${bars}</ol></article>`;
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
    numeriTile(weeks, 'followers', 'Nuovi follower', total ? `${numeriFmt(total)} in totale` : 'nella settimana'),
    numeriTile(weeks, 'reachDay', 'Persone raggiunte al giorno', 'media della settimana'),
    numeriTile(weeks, 'reachPost', 'Persone raggiunte per post', 'il post tipico'),
    numeriTile(weeks, 'shares', 'Condivisioni', sui),
    numeriTile(weeks, 'saved', 'Salvataggi', sui),
    numeriTile(weeks, 'comments', 'Commenti', sui),
  ].join('');
}
