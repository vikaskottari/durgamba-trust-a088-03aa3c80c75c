/* Durgamba Seva Trust donations.
   Everything shown comes from data.json, which this script only reads.
   To add a year, add a "donors2027": [...] list there; the pages pick it up. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const num = n => n.toLocaleString('en-IN');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sum = list => list.reduce((s, d) => s + d.amount, 0);
  const plural = (n, w) => num(n) + ' ' + w + (n === 1 ? '' : 's');
  const PAGES = ['overview', 'donors', 'years', 'top', 'returning'];
  const STEP = 30;
  const RANGES = [
    ['Below ₹250', 0, 249], ['₹250 to ₹499', 250, 499], ['₹500 to ₹999', 500, 999],
    ['₹1,000 to ₹1,999', 1000, 1999], ['₹2,000 to ₹4,999', 2000, 4999], ['₹5,000 and up', 5000, Infinity]
  ];
  // An amount that falls between two whole-rupee ranges belongs to the lower one.
  const rangeOf = a => { let r = 0; RANGES.forEach((x, i) => { if (a >= x[1]) r = i; }); return r; };

  // Years whose records are incomplete. Pages showing them carry the note, and
  // the next year is not compared with them.
  const PARTIAL = {
    2024: '2024 is a partial record. Only some donations of ₹1,000 and above were entered. All donations are entered from 2025.'
  };
  function partialNote(page, y) {
    const el = document.querySelector(`[data-partial="${page}"]`);
    el.textContent = years.filter(x => PARTIAL[x] && (y === 'all' || +y === x)).map(x => PARTIAL[x]).join(' ');
    el.hidden = !el.textContent;
  }

  let all = [], years = [], returning = [], byName = new Map();
  const state = { ov: 'all', top: 'all', dShown: STEP, rShown: STEP };

  const inYear = y => y === 'all' ? all : all.filter(d => d.year === +y);
  // 2024 books are written "book-receipt" (for example 4-77); later years hold the book alone.
  const bookOf = d => String(d.book).split('-')[0];
  const nameKey = n => String(n || '').toLowerCase().replace(/[^a-z0-9\s\u0C00-\u0C7F]/g, '').replace(/\s+/g, ' ').trim();
  const flat = s => String(s || '').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/g, '');
  const matcher = q => { const w = flat(q).split(/\s+/).filter(Boolean); return d => { const t = flat(d.name) + ' ' + flat(d.kannada); return w.every(x => t.includes(x)); }; };

  function load(data) {
    Object.keys(data).forEach(k => {
      const m = k.match(/^donors(\d{4})$/);
      if (!m || !data[k].length) return;
      years.push(+m[1]);
      data[k].forEach((d, i) => all.push({ name: d.name, kannada: d.kannada, amount: d.amount, book: d.book, sl: d.sl, year: +m[1], order: i }));
    });
    years.sort((a, b) => a - b);
    all.sort((a, b) => a.year - b.year || a.order - b.order);
    all.forEach((d, i) => {
      d.id = i;
      const k = nameKey(d.name);
      if (!k) return;
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(d);
    });
    returning = [...byName.values()].map(list => {
      const per = {};
      list.forEach(d => { per[d.year] = (per[d.year] || 0) + d.amount; });
      return { name: list[0].name, kannada: list[0].kannada, per, n: Object.keys(per).length, total: sum(list), id: list[0].id };
    }).filter(r => r.n > 1).sort((a, b) => b.total - a.total);
  }

  /* shared pieces */
  function chips(el, value, pick) {
    el.innerHTML = ['all', ...years].map(y => `<button type="button" data-y="${y}" aria-pressed="${String(y) === String(value)}">${y === 'all' ? 'All years' : y}</button>`).join('');
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      pick(b.dataset.y);
    };
  }
  // rows: [label, value, text, colour class]
  function bars(rows, max) {
    max = max || Math.max(...rows.map(r => r[1]), 1);
    return rows.map(r => `<div class="b"><span>${r[0]}</span><div class="b-t"><i class="${r[3] || ''}" style="width:calc((100% - 6.5em) * ${(r[1] / max).toFixed(4)})"></i><b>${r[2]}</b></div></div>`).join('');
  }
  const rangeRows = list => {
    const c = RANGES.map(() => 0);
    list.forEach(d => c[rangeOf(d.amount)]++);
    return RANGES.map((r, i) => [r[0], c[i], `${num(c[i])} <small>${list.length ? Math.round(c[i] / list.length * 100) : 0}%</small>`, 'r' + i]);
  };
  const facts = rows => rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}${r[2] ? `<small>${r[2]}</small>` : ''}</dd></div>`).join('');
  const names = d => `<span class="n">${esc(d.name)}</span>${d.kannada ? `<span class="k" lang="kn">${esc(d.kannada)}</span>` : ''}`;
  const where = d => `${d.year}, book ${esc(bookOf(d))}, no. ${esc(d.sl)}`;
  const row = (d, rank) => `<li><button type="button" class="row${rank ? ' rank' : ''}" data-id="${d.id}">${rank ? `<span class="p">${rank}</span>` : ''}<span>${names(d)}</span><span><span class="a">${rs(d.amount)}</span><span class="m">${d.year}</span><span class="m">Book ${esc(bookOf(d))}, no. ${esc(d.sl)}</span></span></button></li>`;

  /* overview */
  function overview() {
    partialNote('overview', state.ov);
    const list = inYear(state.ov), total = sum(list);
    const max = list.reduce((m, d) => !m || d.amount > m.amount ? d : m, null);
    const books = new Set(list.map(d => d.year + '/' + bookOf(d))).size;
    $('ov-label').textContent = state.ov === 'all' ? 'Collected in ' + years.join(', ').replace(/, (\d+)$/, ' and $1') : 'Collected in ' + state.ov;
    $('ov-total').textContent = rs(total);
    $('ov-sub').textContent = 'from ' + plural(list.length, 'donation');
    $('ov-facts').innerHTML = facts([
      ['Donations', num(list.length), state.ov === 'all' ? years.map(y => `${num(inYear(y).length)} in ${y}`).join(', ') : ''],
      ['Average donation', rs(total / (list.length || 1))],
      ['Highest donation', max ? rs(max.amount) : '₹0', max ? esc(max.name) : ''],
      ['Receipt books', num(books)]
    ]);
    $('ov-ranges').innerHTML = bars(rangeRows(list));
    $('ov-books').innerHTML = (state.ov === 'all' ? [...years].reverse() : [+state.ov]).map(y => {
      const m = new Map();
      inYear(y).forEach(d => { const b = bookOf(d); if (!m.has(b)) m.set(b, []); m.get(b).push(d); });
      return `<h3 class="books-y">${y}</h3><div class="books">` + [...m].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([b, ds]) =>
        `<div class="book${ds.length > 20 ? ' wide' : ''}"><p><b>Book ${esc(b)}</b><span>${rs(sum(ds))}</span></p><div class="cells" aria-hidden="true">${ds.map(d => `<i class="r${rangeOf(d.amount)}" data-id="${d.id}"></i>`).join('')}</div></div>`).join('') + '</div>';
    }).join('');
  }

  /* donors */
  function donors(keep) {
    if (!keep) state.dShown = STEP;
    partialNote('donors', $('d-year').value);
    const amt = $('d-amt').value, [col, dir] = $('d-sort').value.split('-'), s = dir === 'asc' ? 1 : -1;
    const okAmt = a => amt === 'all' || (amt === 'lt500' ? a < 500 : amt === '500-1000' ? a >= 500 && a <= 1000 : amt === '1001-5000' ? a > 1000 && a <= 5000 : a > 5000);
    const hit = matcher($('d-q').value);
    const list = inYear($('d-year').value).filter(d => okAmt(d.amount) && hit(d));
    list.sort((a, b) => (col === 'amount' ? s * (a.amount - b.amount) : col === 'name' ? s * a.name.trim().localeCompare(b.name.trim(), 'en', { sensitivity: 'base' }) : s * (a.id - b.id)) || a.id - b.id);
    $('d-info').textContent = list.length ? `${plural(list.length, 'donation')}, ${rs(sum(list))} in total` : '';
    $('d-list').innerHTML = list.length ? list.slice(0, state.dShown).map(d => row(d)).join('') : '<li class="empty">No donations match. Try a shorter name, or choose all years and all amounts.</li>';
    $('d-more').hidden = list.length <= state.dShown;
  }

  /* years */
  function yearsPage() {
    partialNote('years', 'all');
    const Y = years.map(y => {
      const list = inYear(y), a = list.map(d => d.amount).sort((p, q) => p - q), t = sum(list), at = p => a[Math.min(a.length - 1, Math.floor(a.length * p))];
      const mid = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
      return { y, list, t, n: list.length, avg: t / list.length, min: a[0], p25: at(.25), mid, p75: at(.75), p90: at(.9), max: a[a.length - 1], books: new Set(list.map(bookOf)).size };
    });
    const chart = (title, k, f) => `<div><h3>${title}</h3><div class="bars">${bars(Y.map(r => [r.y, r[k], f(r[k])]))}</div></div>`;
    $('y-bars').innerHTML = chart('Total collected', 't', rs) + chart('Number of donations', 'n', num) + chart('Average donation', 'avg', rs);
    const line = (label, k, f) => `<tr><th scope="row">${label}</th>${Y.map(r => `<td>${f(r[k])}</td>`).join('')}</tr>`;
    $('y-table').innerHTML = `<thead><tr><th scope="col"><span hidden>Figure</span></th>${Y.map(r => `<th scope="col">${r.y}</th>`).join('')}</tr></thead><tbody>` +
      line('Total collected', 't', rs) + line('Donations', 'n', num) + line('Receipt books', 'books', num) + line('Average donation', 'avg', rs) +
      line('Smallest', 'min', rs) + line('A quarter gave this or less', 'p25', rs) + line('Middle donation', 'mid', rs) + line('A quarter gave this or more', 'p75', rs) + line('One in ten gave this or more', 'p90', rs) + line('Largest', 'max', rs) + '</tbody>';
    const sg = (v, f) => (v < 0 ? '−' : '+') + f(Math.abs(v));
    const pairs = Y.slice(1).map((r, i) => [Y[i], r]).filter(([p, r]) => !PARTIAL[p.y] && !PARTIAL[r.y]);
    $('y-change-block').hidden = !pairs.length;
    const ch = (label, k, f) => `<tr><th scope="row">${label}</th>${pairs.map(([q, r]) => { const p = q[k], v = r[k] - p; return `<td>${sg(v / p * 100, x => x.toFixed(1) + '%')}<small>${sg(v, f)}</small></td>`; }).join('')}</tr>`;
    $('y-change').innerHTML = `<thead><tr><th scope="col"><span hidden>Figure</span></th>${pairs.map(([p, r]) => `<th scope="col">${p.y} to ${r.y}</th>`).join('')}</tr></thead><tbody>` + ch('Total collected', 't', rs) + ch('Donations', 'n', num) + ch('Average donation', 'avg', rs) + '</tbody>';
    const rr = Y.map(r => rangeRows(r.list)), m = Math.max(...rr.flat().map(r => r[1]));
    $('y-ranges').innerHTML = Y.map((r, i) => `<div><h3>${r.y}</h3><div class="bars">${bars(rr[i], m)}</div></div>`).join('');
  }

  /* top */
  function top() {
    partialNote('top', state.top);
    const list = [...inYear(state.top)].sort((a, b) => b.amount - a.amount || a.id - b.id);
    const big = list.filter(d => d.amount >= 5000), rest = list.slice(big.length, 20);
    const part = (h, ds, from) => ds.length ? `<h2 class="grp">${h}</h2><ol class="rows">${ds.map((d, i) => row(d, from + i)).join('')}</ol>` : '';
    $('t-list').innerHTML = part('Generous patrons, ₹5,000 and above', big, 1) + part(big.length ? 'Rest of the top 20' : 'Top 20', rest, big.length + 1);
  }

  /* returning */
  function returningPage(keep) {
    if (!keep) state.rShown = STEP;
    partialNote('returning', 'all');
    const t = returning.reduce((s, r) => s + r.total, 0), g = sum(all);
    $('r-facts').innerHTML = facts([
      ['Returning donors', num(returning.length)],
      ['Their total', rs(t), g ? (t / g * 100).toFixed(1) + '% of everything collected' : ''],
      ['Average per person', returning.length ? rs(t / returning.length) : '₹0', 'across all years'],
      ['Gave in 3 or more years', num(returning.filter(r => r.n >= 3).length)]
    ]);
    const n = +$('r-n').value, hit = matcher($('r-q').value), list = returning.filter(r => r.n >= n && hit(r));
    $('r-info').textContent = list.length ? plural(list.length, 'donor') : '';
    $('r-list').innerHTML = list.length ? list.slice(0, state.rShown).map(r => `<li><button type="button" class="row" data-id="${r.id}"><span>${names(r)}<span class="gave">${Object.keys(r.per).map(y => `<span>${y} <b>${rs(r.per[y])}</b></span>`).join('')}</span></span><span><span class="a">${rs(r.total)}</span><span class="m">${r.n} years</span></span></button></li>`).join('') : '<li class="empty">No returning donors match. Try a shorter name.</li>';
    $('r-more').hidden = list.length <= state.rShown;
  }

  /* details */
  function detail(d) {
    const others = (byName.get(nameKey(d.name)) || []).filter(x => x !== d);
    $('detail-in').innerHTML = `<p class="kn" lang="kn" id="dt-name">${esc(d.kannada || d.name)}</p>${d.kannada ? `<p class="en">${esc(d.name)}</p>` : ''}<p class="amt">${rs(d.amount)}</p>
      <dl><div><dt>Year</dt><dd>${d.year}</dd></div><div><dt>Book</dt><dd>${esc(bookOf(d))}</dd></div><div><dt>Receipt no.</dt><dd>${esc(d.sl)}</dd></div></dl>
      ${others.length ? `<h3>Other donations under this name</h3><dl>${others.map(x => `<div><dt>${where(x)}</dt><dd>${rs(x.amount)}</dd></div>`).join('')}</dl>` : ''}`;
    $('detail').showModal();
    $('detail').scrollTop = 0;
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-id]');
    if (el) { $('tip').hidden = true; detail(all[+el.dataset.id]); }
    if (e.target === $('detail')) $('detail').close();
  });
  if (matchMedia('(hover:hover)').matches) {
    $('ov-books').addEventListener('mouseover', e => {
      const el = e.target.closest('i[data-id]'), tip = $('tip');
      if (!el) { tip.hidden = true; return; }
      const d = all[+el.dataset.id], r = el.getBoundingClientRect();
      tip.innerHTML = `<b>${rs(d.amount)}</b>${esc(d.name)}`;
      tip.hidden = false;
      tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
      tip.style.top = (r.top - tip.offsetHeight - 6 < 64 ? r.bottom + 6 : r.top - tip.offsetHeight - 6) + 'px';
    });
    $('ov-books').addEventListener('mouseleave', () => { $('tip').hidden = true; });
    addEventListener('scroll', () => { $('tip').hidden = true; }, { passive: true });
  }

  /* Searching on a phone: tapping the box moves results to the top of the screen.
     It ends with Cancel, or when an empty box is left, never while a result is being tapped. */
  document.querySelectorAll('.q input').forEach(q => {
    const body = document.body, cancel = q.closest('.q').querySelector('.cancel');
    const small = () => matchMedia('(max-width:760px)').matches;
    const toTop = () => { if (body.classList.contains('searching')) scrollTo(0, 0); };
    q.addEventListener('focus', () => {
      if (!small()) return;
      const fresh = !body.classList.contains('searching');
      body.classList.add('searching', 'typing');
      if (fresh) { toTop(); setTimeout(toTop, 350); }
    });
    q.addEventListener('blur', () => {
      body.classList.remove('typing');
      setTimeout(() => { if (!q.value && document.activeElement !== q && !$('detail').open) body.classList.remove('searching'); }, 400);
    });
    q.addEventListener('input', toTop);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
    // Scrolling the results puts the keyboard away.
    q.closest('.page').querySelector('.rows').addEventListener('touchmove', () => { if (document.activeElement === q) q.blur(); }, { passive: true });
    cancel.addEventListener('click', () => {
      q.value = '';
      q.dispatchEvent(new Event('input'));
      q.blur();
      body.classList.remove('searching', 'typing');
      scrollTo(0, 0);
    });
  });

  /* moving between pages */
  function show() {
    const h = location.hash.slice(1);
    if (h === 'main') return;
    const p = PAGES.includes(h) ? h : 'overview';
    PAGES.forEach(x => { $('page-' + x).hidden = x !== p; });
    document.querySelectorAll('.nav a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.classList.toggle('home', p === 'overview');
    document.body.classList.remove('searching', 'typing');
    scrollTo(0, 0);
  }

  $('theme').addEventListener('click', () => {
    const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
    r.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', r.dataset.theme); } catch (e) {}
  });

  fetch('data.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
    load(data);
    const now = new Date().getFullYear(), latest = years.includes(now) ? now : years[years.length - 1];
    state.top = latest;
    chips($('ov-years'), 'all', y => { state.ov = y; overview(); });
    chips($('t-years'), latest, y => { state.top = y; top(); });
    $('ov-legend').innerHTML = RANGES.map((r, i) => `<span><i class="r${i}"></i>${r[0]}</span>`).join('');
    $('d-year').innerHTML = '<option value="all">All years</option>' + years.map(y => `<option${y === latest ? ' selected' : ''}>${y}</option>`).join('');
    $('r-n').innerHTML = years.slice(1).map((y, i) => `<option value="${i + 2}">${i + 2}${i + 2 < years.length ? ' or more' : ''}</option>`).join('');
    ['d-q', 'd-year', 'd-amt', 'd-sort'].forEach(id => $(id).addEventListener('input', () => donors()));
    ['r-q', 'r-n'].forEach(id => $(id).addEventListener('input', () => returningPage()));
    $('d-more').onclick = () => { state.dShown += STEP; donors(true); };
    $('r-more').onclick = () => { state.rShown += STEP; returningPage(true); };
    $('find').addEventListener('submit', e => {
      e.preventDefault();
      $('d-q').value = $('find-q').value; $('d-year').value = 'all'; $('d-amt').value = 'all';
      donors(); location.hash = 'donors';
    });
    overview(); donors(); yearsPage(); top(); returningPage();
    $('status').hidden = true;
    show();
    addEventListener('hashchange', show);
  }).catch(err => {
    console.error(err);
    $('status').textContent = 'The donation list could not be loaded. Check your internet connection and reload the page.';
  });
})();
