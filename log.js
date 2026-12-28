/* Play log: casino sessions, trips, casinos and heat, EV vs results, bankroll. Everything stays in this browser's storage. */
(function () {
  const KEY = 'three-point-log-1';
  const CM = ['None', 'Flat bet', 'Preferential shuffle', 'Half shoe', 'Asked for ID', 'Backoff', 'Trespass, temporary', 'Trespass, indefinite'];
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const usd = (n, sign) => { if (!isFinite(n)) return '–'; const a = Math.abs(n), t = '$' + (a >= 100 ? Math.round(a).toLocaleString() : a.toFixed(2)); return n < 0 ? '−' + t : sign && n > 0 ? '+' + t : t };
  const pct = n => isFinite(n) ? (n * 100).toFixed(n < .1 ? 2 : 1) + '%' : '–';
  const hrs = m => (m / 60).toFixed(m < 600 ? 1 : 0);
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) };
  const fd = d => { if (!d) return ''; const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) };
  let L = load(), tab = 's', edit = null, q = '', delArm = false, ctx = null, root = null;
  function load() { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && Array.isArray(o.s)) return { v: 1, b: [], ...o } } catch (e) { } return { v: 1, s: [], b: [] } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(L)) } catch (e) { say('Couldn’t save: this browser’s storage is full or off') } }
  const say = (t, ms) => ctx && ctx.say ? ctx.say(t, ms) : 0;
  /* rounds, as in the old sheet: shoes played (minutes ÷ minutes a shoe) × cards dealt a shoe ÷ cards a round,
     where a round uses about 2.7 cards for each hand at the table plus the dealer's. */
  const hands = s => s.oth != null || s.yh != null ? (s.oth || 0) + (s.yh || 0) : s.hands || 0;
  const rps = s => hands(s) > 0 && s.decks > 0 ? Math.max(0, s.decks - (s.behind || 0)) * 52 / ((hands(s) + 1) * 2.7) : s.rps || 0;
  const D = s => { const r = s.shoe > 0 && rps(s) > 0 ? s.min / s.shoe * rps(s) : 0, ev = r * (s.evr || 0), w = (s.win || 0); return { r, ev, w, net: w - (s.cost || 0), n0c: s.n0r > 0 ? r / s.n0r : 0, v: r * (s.sd || 0) ** 2 } };
  const sorted = () => L.s.slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id);
  function tot(list) { const t = { n: list.length, min: 0, r: 0, ev: 0, w: 0, cost: 0, n0c: 0, v: 0 }; for (const s of list) { const d = D(s); t.min += s.min || 0; t.r += d.r; t.ev += d.ev; t.w += d.w; t.cost += s.cost || 0; t.n0c += d.n0c; t.v += d.v } t.sdv = Math.sqrt(t.v); t.z = t.sdv ? (t.w - t.ev) / t.sdv : NaN; return t }
  const tile = (v, l, cls = '', hero) => `<div${hero ? ' class="hero"' : ''}><b class="${cls}">${v}</b>${l}</div>`;
  function tiles(t) {
    if (!t.n) return '';
    return `<div class="t">${tile(`${usd(t.w, 1)} <small>vs EV ${usd(t.ev, 1)}</small>`, 'result' + (t.cost ? `, ${usd(t.w - t.cost, 1)} after ${usd(t.cost)} costs` : ''), t.w >= 0 ? 'g1' : 'r1', 1)}${tile(isFinite(t.z) ? (t.z >= 0 ? '+' : '−') + Math.abs(t.z).toFixed(2) + ' SD' : '–', 'result vs EV')}${tile(pct(t.n0c), 'of an N0 played')}${tile(hrs(t.min), 'hours played')}${tile(Math.round(t.r).toLocaleString(), 'rounds')}${tile(t.min ? usd(t.ev / t.min * 60) : '–', 'EV an hour')}${tile(t.min ? usd(t.w / t.min * 60, 1) : '–', 'result an hour', t.w >= 0 ? 'g1' : 'r1')}</div>`;
  }
  const lists = () => { const u = k => [...new Set(L.s.map(s => s[k]).filter(Boolean))].sort(); return `<datalist id="lg_trips">${u('trip').map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="lg_cas">${u('casino').map(x => `<option value="${esc(x)}">`).join('')}</datalist><datalist id="lg_st">${u('state').map(x => `<option value="${esc(x)}">`).join('')}</datalist>` };
  const runs = () => (ctx && ctx.runs ? ctx.runs() : []).filter(r => r.evr != null);

  function draw(el, c) { if (el) root = el; if (c) ctx = c; const e = root, top = e.scrollTop;
    const T = [['s', 'Sessions'], ['t', 'Trips'], ['c', 'Casinos'], ['g', 'Chart'], ['b', 'Bankroll']];
    let h = `<h3>Play log</h3>${window.BJ_BLANK ? '<button class="wide" id="lg_blank">Blank the screen</button>' : ''}<div class="segs">${T.map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>`;
    if (tab === 's') h += edit ? form() : sessions();
    if (tab === 't') h += trips();
    if (tab === 'c') h += casinos();
    if (tab === 'g') h += chart();
    if (tab === 'b') h += bank();
    if (!edit) h += `<h3>Backup</h3><p>The log stays on this phone, in this app only. Copy a backup now and then and keep it in Notes.</p><div class="two"><button class="wide" id="lg_copy">Copy log backup</button><button class="wide" id="lg_csv">Download sessions (CSV)</button></div><textarea id="lg_paste" rows="3" placeholder="Paste a log backup here to restore it"></textarea><button class="wide" id="lg_rest">Restore this backup</button>`;
    e.innerHTML = h + lists(); e.scrollTop = top; wire(e);
  }

  function sessions() {
    const s = sorted().reverse(), t = tot(s);
    return `${tiles(t)}<button class="wide go" id="lg_add">Add a session</button>${s.length ? `<ol class="lg">${s.map(x => { const d = D(x); return `<li class="tap" data-id="${x.id}"><span>${esc(fd(x.date))} · ${esc(x.casino || 'Casino?')}</span><b class="${d.w >= 0 ? 'g1' : 'r1'}">${usd(d.w, 1)}</b><i>${x.min || 0} min · ${Math.round(d.r)} rounds · EV ${usd(d.ev, 1)} · ${pct(d.n0c)} of N0${x.cm && x.cm !== 'None' ? ' · ' + esc(x.cm) : ''}${x.trip ? ' · ' + esc(x.trip) : ''}</i></li>` }).join('')}</ol>` : '<p>No sessions yet. After you play, add one: the casino, how long you played, your stopwatch time for a shoe, about how many hands were dealt each round, the result, and the EV sim result for that game.</p>'}`;
  }

  function form() {
    const s = edit, R = runs(), n = (id, l, v, x = '') => `<label>${l}<input id="${id}" type="text" inputmode="decimal" value="${v ?? ''}"${x}></label>`;
    return `<h3>${s.id ? 'Edit session' : 'New session'}</h3><div class="g">
<label>Date<input id="lf_date" type="date" value="${esc(s.date)}"></label><label>Trip<input id="lf_trip" list="lg_trips" value="${esc(s.trip)}" placeholder="Optional"></label>
<label class="full">Casino<input id="lf_cas" list="lg_cas" value="${esc(s.casino)}"></label>
<label>State or city<input id="lf_st" list="lg_st" value="${esc(s.state)}"></label><label>Heat<select id="lf_cm">${CM.map(c => `<option${c === (s.cm || 'None') ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
<label class="full">Game, from the EV sim<select id="lf_run"><option value="">${R.length ? 'Pick a kept result to fill these in' : 'No kept results with these numbers yet'}</option>${R.map((r, i) => `<option value="${i}">${esc(r.d)} · ${usd(r.h)}/hr</option>`).join('')}</select></label>
${n('lf_min', 'Minutes played', s.min)}<label>Decks<select id="lf_dk">${[1, 2, 3, 4, 5, 6, 7, 8].map(d => `<option${d === (s.decks || 6) ? ' selected' : ''}>${d}</option>`).join('')}</select></label>
<div class="full ms"><span>Average time a shoe, shuffle to shuffle</span><label>Minutes<input id="lf_sm" type="text" inputmode="numeric" value="${s.shoe ? Math.floor(s.shoe) : ''}"></label><label>Seconds<input id="lf_ss" type="text" inputmode="numeric" value="${s.shoe ? Math.round((s.shoe % 1) * 60) : ''}"></label></div>
${n('lf_bh', 'Decks behind the cut', s.behind ?? '')}${n('lf_oth', 'Other players', s.oth ?? '', ' placeholder="Average"')}
${n('lf_yh', 'Your hands a round', s.yh ?? (s.oth == null && s.hands ? s.hands : ''))}<p class="full hint" id="lf_hh"></p>
<p class="full hint">Your hands a round comes from the EV sim result you pick: your spread’s hands at each count, weighted by how often each count comes up, with rounds you sit out as 0. Other players: about how many were at the table, on average.</p>${n('lf_evr', 'EV a round ($)', s.evr)}
${n('lf_sd', 'SD a round ($)', s.sd)}${n('lf_n0', 'N0 (rounds)', s.n0r)}
<label>Won or lost<select id="lf_wl"><option value="1"${(s.win || 0) >= 0 ? ' selected' : ''}>Won</option><option value="-1"${(s.win || 0) < 0 ? ' selected' : ''}>Lost</option></select></label>${n('lf_win', 'Amount ($)', s.win != null ? Math.abs(s.win) : '')}
${n('lf_cost', 'Costs ($)', s.cost || '', ' placeholder="Optional"')}</div>
<label class="full nt">Notes<textarea id="lf_note" rows="3">${esc(s.note)}</textarea></label>
<p id="lf_prev"></p>${R.length ? '' : '<p>To fill the game in: open the EV sim, set the game and your spread, run it, and tap Keep this result. It shows up in this list.</p>'}
<div class="two"><button class="wide go" id="lf_ok">Save</button><button class="wide" id="lf_no">Cancel</button></div>${s.id ? `<button class="wide" id="lf_del">${delArm ? 'Tap again to delete' : 'Delete this session'}</button>` : ''}`;
  }
  const fnum = id => { const v = parseFloat(String($(id).value).replace(/[$,\s]/g, '')); return isFinite(v) ? v : null };
  function fread() { const s = edit; s.date = $('lf_date').value || today(); s.trip = $('lf_trip').value.trim(); s.casino = $('lf_cas').value.trim(); s.state = $('lf_st').value.trim(); s.cm = $('lf_cm').value;
    s.min = fnum('lf_min') || 0; s.shoe = (fnum('lf_sm') || 0) + Math.min(59, fnum('lf_ss') || 0) / 60; s.decks = +$('lf_dk').value; s.behind = fnum('lf_bh') ?? 0; s.oth = fnum('lf_oth') ?? 0; s.yh = fnum('lf_yh') ?? 0; delete s.hands; delete s.rps; s.evr = fnum('lf_evr') ?? 0; s.sd = fnum('lf_sd') || 0; s.n0r = fnum('lf_n0') || 0; s.win = (fnum('lf_win') || 0) * +$('lf_wl').value; s.cost = fnum('lf_cost') || 0; s.note = $('lf_note').value }
  function fprev() { fread(); const d = D(edit), p = $('lf_prev'); const hh = $('lf_hh'); if (hh) hh.textContent = `Hands at the table: ${hands(edit).toFixed(2)} a round, not counting the dealer.`; if (p) p.textContent = edit.min && edit.shoe && hands(edit) ? `About ${rps(edit).toFixed(1)} rounds a shoe, ${Math.round(d.r)} rounds · EV ${usd(d.ev, 1)} · ${pct(d.n0c)} of an N0 · result ${usd(d.w, 1)}` : 'Fill in minutes played, the time a shoe, decks behind the cut and the hands at the table to see the rounds and EV.' }

  function groups(key) { const m = new Map(); for (const s of sorted()) { const k = s[key] || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(s) } return m }
  function trips() {
    const m = [...groups('trip')].sort((a, b) => b[1][b[1].length - 1].date.localeCompare(a[1][a[1].length - 1].date));
    if (!L.s.length) return '<p>Trips come from the Trip box on each session.</p>';
    return `<ol class="lg">${m.map(([k, list]) => { const t = tot(list), a = list[0].date, z = list[list.length - 1].date; return `<li><span>${esc(k || 'No trip')}</span><b class="${t.w >= 0 ? 'g1' : 'r1'}">${usd(t.w, 1)}</b><i>${esc(fd(a))}${z !== a ? ' – ' + esc(fd(z)) : ''} · ${t.n} session${t.n > 1 ? 's' : ''} · ${hrs(t.min)} hr · ${Math.round(t.r).toLocaleString()} rounds · EV ${usd(t.ev, 1)} (${t.min ? usd(t.ev / t.min * 60) : '–'}/hr) · ${pct(t.n0c)} of N0${t.cost ? ' · costs ' + usd(t.cost) : ''}</i></li>` }).join('')}</ol>`;
  }
  function casinos() { return `<label class="full srch">Find a casino or state<input id="lg_q" type="search" value="${esc(q)}" placeholder="Casino or state" autocomplete="off"></label><div id="lg_cl">${casList()}</div>` }
  function casList() {
    const k = q.trim().toLowerCase(), m = [...groups('casino')].filter(([c, l]) => !k || c.toLowerCase().includes(k) || l.some(s => (s.state || '').toLowerCase().includes(k))).sort((a, b) => a[0].localeCompare(b[0]));
    if (!L.s.length) return '<p>Each casino you log shows up here with its results, hours and the heat you got.</p>';
    if (!m.length) return '<p>No casino matches that.</p>';
    return `<ol class="lg">${m.map(([c, list]) => { const t = tot(list), last = list[list.length - 1], worst = list.reduce((w, s) => CM.indexOf(s.cm) > CM.indexOf(w.cm) ? s : w, list[0]), st = [...new Set(list.map(s => s.state).filter(Boolean))].join(', ');
      return `<li><span>${esc(c || 'Casino?')}${st ? ` <small>${esc(st)}</small>` : ''}</span><b class="${t.w >= 0 ? 'g1' : 'r1'}">${usd(t.w, 1)}</b><i>${t.n} session${t.n > 1 ? 's' : ''} · ${hrs(t.min)} hr · EV ${usd(t.ev, 1)} · last played ${esc(fd(last.date))}${last.cm && last.cm !== 'None' ? ': ' + esc(last.cm) : ''}${worst.cm && worst.cm !== 'None' && worst !== last ? ` · worst: ${esc(worst.cm)} (${esc(fd(worst.date))})` : ''}</i></li>` }).join('')}</ol>`;
  }

  // EV vs result, cumulative by rounds played, with ±1 and ±2 SD bands around EV
  let P = [];
  function chart() {
    let r = 0, ev = 0, w = 0, v = 0; P = [{ r: 0, ev: 0, w: 0, sd: 0, s: null }];
    for (const s of sorted()) { const d = D(s); if (!d.r) continue; r += d.r; ev += d.ev; w += d.w; v += d.v; P.push({ r, ev, w, sd: Math.sqrt(v), s }) }
    if (P.length < 2) return '<p>The chart needs at least one session with rounds (minutes played, the time a shoe, decks behind the cut and hands at the table filled in).</p>';
    const W = 340, H = 220, l = 46, rt = 52, tp = 10, bt = 24, X = P[P.length - 1].r || 1;
    let lo = 0, hi = 0; for (const p of P) { lo = Math.min(lo, p.w, p.ev - 2 * p.sd); hi = Math.max(hi, p.w, p.ev + 2 * p.sd) } const pad = (hi - lo) * .06 || 1; lo -= pad; hi += pad;
    const x = n => l + n / X * (W - l - rt), y = n => tp + (hi - n) / (hi - lo) * (H - tp - bt), path = f => P.map((p, i) => (i ? 'L' : 'M') + x(p.r).toFixed(1) + ' ' + y(f(p)).toFixed(1)).join('');
    const band = k => path(p => p.ev + k * p.sd) + P.slice().reverse().map(p => 'L' + x(p.r).toFixed(1) + ' ' + y(p.ev - k * p.sd).toFixed(1)).join('') + 'Z';
    const step = (() => { const raw = (hi - lo) / 4, m = 10 ** Math.floor(Math.log10(raw)), f = raw / m; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * m })();
    let grid = ''; for (let g = Math.ceil(lo / step) * step; g <= hi; g += step) grid += `<line x1="${l}" x2="${W - rt}" y1="${y(g).toFixed(1)}" y2="${y(g).toFixed(1)}" class="${Math.abs(g) < step / 2 ? 'zero' : 'gl'}"/><text x="${l - 6}" y="${(y(g) + 4).toFixed(1)}" class="ax" text-anchor="end">${g < 0 ? '−' : ''}$${Math.abs(g) >= 1000 ? (Math.abs(g) / 1000).toFixed(Math.abs(g) % 1000 ? 1 : 0) + 'k' : Math.abs(g)}</text>`;
    const e = P[P.length - 1], ly = [y(e.ev), y(e.w)]; if (Math.abs(ly[0] - ly[1]) < 14) { const m = (ly[0] + ly[1]) / 2, s = ly[0] < ly[1] ? -1 : 1; ly[0] = m + s * 7; ly[1] = m - s * 7 }
    return `${tiles(tot(L.s))}<div class="lgc"><svg id="lg_svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your result against EV, by rounds played, with 1 and 2 SD bands">${grid}<path d="${band(2)}" class="b2"/><path d="${band(1)}" class="b1"/><path d="${path(p => p.ev)}" class="ev"/><path d="${path(p => p.w)}" class="aw"/><text x="${W - rt + 4}" y="${(ly[0] + 4).toFixed(1)}" class="lb">EV</text><text x="${W - rt + 4}" y="${(ly[1] + 4).toFixed(1)}" class="lb">Result</text><text x="${l}" y="${H - 6}" class="ax">0</text><text x="${W - rt}" y="${H - 6}" class="ax" text-anchor="end">${Math.round(X).toLocaleString()} rounds</text><line id="lg_x" y1="${tp}" y2="${H - bt}" class="xh" x1="-9" x2="-9"/><circle id="lg_d1" r="4" class="ev d" cx="-9" cy="-9"/><circle id="lg_d2" r="4" class="aw d" cx="-9" cy="-9"/></svg></div>
<p class="key"><span class="ke"></span>EV, dashed · <span class="ka"></span>Your result · shaded: EV ± 1 and ± 2 SD</p><p id="lg_rd">Touch the chart to see a session.</p>`;
  }
  function scrub(ev) { const s = $('lg_svg'); if (!s || P.length < 2) return; const b = s.getBoundingClientRect(), W = 340, l = 46, rt = 52, X = P[P.length - 1].r || 1, px = (ev.clientX - b.left) / b.width * W, n = Math.max(0, Math.min(X, (px - l) / (W - l - rt) * X));
    let i = 1; for (let k = 1; k < P.length; k++) if (Math.abs(P[k].r - n) < Math.abs(P[i].r - n)) i = k; const p = P[i];
    const pt = (path, j) => { const d = s.querySelector(path).getAttribute('d').split(/[ML]/).filter(Boolean)[j].trim().split(' ').map(Number); return d };
    const a = pt('path.ev', i), w = pt('path.aw', i); $('lg_x').setAttribute('x1', a[0]); $('lg_x').setAttribute('x2', a[0]); $('lg_d1').setAttribute('cx', a[0]); $('lg_d1').setAttribute('cy', a[1]); $('lg_d2').setAttribute('cx', w[0]); $('lg_d2').setAttribute('cy', w[1]);
    const z = p.sd ? (p.w - p.ev) / p.sd : 0; $('lg_rd').innerHTML = `<b>${esc(fd(p.s.date))} · ${esc(p.s.casino || '')}</b><br>After ${Math.round(p.r).toLocaleString()} rounds: result ${usd(p.w, 1)}, EV ${usd(p.ev, 1)}, ${z >= 0 ? '+' : '−'}${Math.abs(z).toFixed(2)} SD`;
  }

  function bank() {
    const b = L.b.slice().sort((a, c) => (c.date || '').localeCompare(a.date || '') || c.id - a.id), cur = b[0];
    return `${cur ? `<div class="t">${tile(usd((cur.cash || 0) + (cur.chips || 0)), 'bankroll, ' + esc(fd(cur.date)), '', 1)}${tile(usd(cur.cash || 0), 'cash')}${tile(usd(cur.chips || 0), 'chips')}</div>` : ''}
<h3>Add a checkpoint</h3><div class="g"><label>Date<input id="lb_date" type="date" value="${today()}"></label><label>Cash on hand ($)<input id="lb_cash" type="text" inputmode="decimal"></label><label>Chips ($)<input id="lb_chips" type="text" inputmode="decimal" placeholder="Optional"></label><button class="wide go" id="lb_add">Add</button></div>
${b.length ? `<ol class="lg">${b.map((x, i) => { const t = (x.cash || 0) + (x.chips || 0), p = b[i + 1], ch = p ? t - (p.cash || 0) - (p.chips || 0) : null; return `<li><span>${esc(fd(x.date))}</span><b>${usd(t)}</b><i>cash ${usd(x.cash || 0)}${x.chips ? ' · chips ' + usd(x.chips) : ''}${ch != null ? ` · <em class="${ch >= 0 ? 'g1' : 'r1'}">${usd(ch, 1)}</em> since the last one` : ''}</i><button type="button" class="rm" data-bid="${x.id}">${delArm === x.id ? 'Sure?' : 'Remove'}</button></li>` }).join('')}</ol>` : '<p>Log your cash on hand (and chips) now and then to see your bankroll over time.</p>'}`;
  }

  function csv() { const cols = ['Date', 'Trip', 'Casino', 'State', 'Heat', 'Minutes played', 'Minutes a shoe', 'Decks', 'Decks behind the cut', 'Other players', 'Your hands a round', 'Hands at the table', 'Rounds a shoe', 'EV a round', 'SD a round', 'N0', 'Result', 'Costs', 'Rounds', 'Session EV', 'N0 played', 'Notes'], q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    return [cols.join(','), ...sorted().map(s => { const d = D(s); return [s.date, s.trip, s.casino, s.state, s.cm, s.min, s.shoe ? +s.shoe.toFixed(3) : '', s.decks, s.behind, s.oth ?? '', s.yh ?? '', hands(s).toFixed(2), rps(s).toFixed(2), s.evr, s.sd, s.n0r, s.win, s.cost, d.r.toFixed(1), d.ev.toFixed(2), d.n0c.toFixed(4), s.note].map(v => q(v ?? '')).join(',') })].join('\n') }

  function wire(e) {
    e.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; edit = null; delArm = false; draw() });
    const on = (id, f, ev = 'onclick') => { const x = $(id); if (x) x[ev] = f };
    on('lg_blank', () => window.BJ_BLANK && window.BJ_BLANK());
    on('lg_add', () => { const last = sorted().pop(); edit = { date: today(), trip: last ? last.trip : '', state: last ? last.state : '', cm: 'None' }; delArm = false; draw(); e.scrollTop = 0 });
    e.querySelectorAll('li.tap[data-id]').forEach(li => li.onclick = () => { const s = L.s.find(x => x.id === +li.dataset.id); if (s) { edit = { ...s }; delArm = false; draw(); e.scrollTop = 0 } });
    if (edit) {
      e.querySelectorAll('#bjlog .g input, #bjlog .g select').forEach(x => x.addEventListener('input', fprev)); fprev();
      on('lf_run', () => { const r = runs()[+$('lf_run').value]; if (!r) return; const set = (id, v) => { if (v != null && isFinite(v)) $(id).value = +(+v).toFixed(id === 'lf_n0' ? 0 : 2) }; set('lf_evr', r.evr); set('lf_sd', r.sd); set('lf_n0', r.n0r); const dk = r.dk || (r.set && r.set.decks), ct = r.cut ?? (r.set && r.set.cut); if (dk) $('lf_dk').value = dk; if (ct != null && $('lf_bh').value === '') $('lf_bh').value = +(ct / 52).toFixed(2); if (r.yh != null) set('lf_yh', r.yh); if ($('lf_oth').value === '' && r.pl) $('lf_oth').value = r.pl - 1; fprev(); say(r.yh != null ? 'Filled in from the EV sim: EV, SD, N0, decks, the cut and your hands a round.' : 'Filled in from the EV sim. Keep that result again to get your hands a round too.', 3000) }, 'onchange');
      on('lf_ok', () => { fread(); if (!edit.casino) return say('Add the casino first'); const s = { ...edit }; if (!s.id) { s.id = Date.now(); L.s.push(s) } else L.s = L.s.map(x => x.id === s.id ? s : x); save(); edit = null; draw(); say('Saved', 1200) });
      on('lf_no', () => { edit = null; delArm = false; draw() });
      on('lf_del', () => { if (!delArm) { delArm = true; draw(); return } L.s = L.s.filter(x => x.id !== edit.id); save(); edit = null; delArm = false; draw(); say('Deleted', 1200) });
    }
    on('lg_q', () => { q = $('lg_q').value; $('lg_cl').innerHTML = casList() }, 'oninput');
    const sv = $('lg_svg'); if (sv) { sv.onpointerdown = scrub; sv.onpointermove = ev => { if (ev.buttons || ev.pointerType !== 'mouse') scrub(ev) }; sv.onmousemove = scrub }
    on('lb_add', () => { const c = fnum('lb_cash'); if (c == null) return say('Put in your cash on hand'); L.b.push({ id: Date.now(), date: $('lb_date').value || today(), cash: c, chips: fnum('lb_chips') || 0 }); save(); draw(); say('Added', 1200) });
    e.querySelectorAll('[data-bid]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const id = +b.dataset.bid; if (delArm !== id) { delArm = id; draw(); return } L.b = L.b.filter(x => x.id !== id); delArm = false; save(); draw() });
    on('lg_copy', async () => { const t = JSON.stringify({ playlog: 1, ...L }); try { await navigator.clipboard.writeText(t); say('Log backup copied. Paste it into Notes.', 2500) } catch (x) { $('lg_paste').value = t; $('lg_paste').select(); say('Copy the text in the box', 2500) } });
    on('lg_csv', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })); a.download = 'Play log ' + today() + '.csv'; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000) });
    on('lg_rest', () => { let o; try { o = JSON.parse($('lg_paste').value.trim().replace(/[“”]/g, '"')) } catch (x) { return say('That isn’t a log backup. Paste the whole thing, from { to }.', 3000) } if (!o || !o.playlog || !Array.isArray(o.s)) return say('That isn’t a log backup', 2500); L = { v: 1, s: o.s, b: Array.isArray(o.b) ? o.b : [] }; save(); draw(); say(`Restored ${L.s.length} session${L.s.length === 1 ? '' : 's'}`, 2500) });
  }

  const css = document.createElement('style'); css.textContent = `#bjlog .segs{grid-template-columns:repeat(3,1fr)}#bjlog .t{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}#bjlog .t div{background:#0003;border:1px solid #f6edd622;border-radius:10px;padding:8px 10px;font-size:13px;color:#d9c9a8}#bjlog .t b{display:block;font:700 21px/1.15 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#bjlog .t b small{font-size:13px;font-weight:600;color:#d9c9a8}#bjlog .t .hero{grid-column:span 2}#bjlog .t .hero b{font-size:28px}#bjlog .g1{color:#7ee0a0!important}#bjlog .r1{color:#ff8f8f!important}#bjlog button.wide.go{background:#f8d24a;color:#2a100b;border-color:#f8d24a;font-weight:700}#bjlog .lg li.tap i{color:#d9c9a8}#bjlog .lg{list-style:none;padding:0;margin:12px 0 0}#bjlog .lg li{display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:14px;padding:10px 0;border-bottom:1px solid #f6edd61a;color:#f3ead6;min-height:44px;box-sizing:border-box}#bjlog .lg li b{font:700 16px Barlow,sans-serif;font-variant-numeric:tabular-nums}#bjlog .lg li i{grid-column:1/-1;font-style:normal;color:#d9c9a8;font-size:12.5px;line-height:1.35}#bjlog .lg li i em{font-style:normal}#bjlog .lg li small{color:#d9c9a8;font-weight:400}#bjlog .lg .rm{grid-column:1/-1;justify-self:start;height:44px;padding:0 14px;margin-top:4px;background:#0003;border:2px solid #f6edd644;border-radius:10px;color:inherit;font-size:14px}#bjlog label.full input,#bjlog label input,#bjlog label select{width:100%;box-sizing:border-box;min-height:44px}#bjlog .nt{display:block;margin-top:10px}#bjlog #lg_blank{margin:0 0 10px}#bjlog .ms{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}#bjlog .ms span{grid-column:1/-1;font-size:13px;color:#d9c9a8}#bjlog .hint{grid-column:1/-1;margin:0;font-size:12.5px;color:#d9c9a8}#bjlog .srch{display:block;margin-top:12px}#bjlog .lgc{margin-top:12px;background:#0003;border-radius:12px;padding:6px 2px}#bjlog svg{display:block;width:100%;height:auto;touch-action:pan-y}#bjlog svg .gl{stroke:#f6edd61a;stroke-width:1}#bjlog svg .zero{stroke:#f6edd655;stroke-width:1}#bjlog svg .ax{fill:#d9c9a8;font:11px Barlow,sans-serif}#bjlog svg .lb{fill:#f3ead6;font:600 12px Barlow,sans-serif}#bjlog svg .b2{fill:#d28e05;opacity:.12}#bjlog svg .b1{fill:#d28e05;opacity:.18}#bjlog svg path.ev{fill:none;stroke:#d28e05;stroke-width:2;stroke-dasharray:6 4}#bjlog svg path.aw{fill:none;stroke:#338ced;stroke-width:2;stroke-linejoin:round}#bjlog svg .xh{stroke:#f6edd688;stroke-width:1}#bjlog svg circle.d{stroke:#2a100b;stroke-width:2}#bjlog svg circle.ev{fill:#d28e05}#bjlog svg circle.aw{fill:#338ced}#bjlog .key span{display:inline-block;width:18px;height:0;border-top:2px dashed #d28e05;vertical-align:middle;margin-right:5px}#bjlog .key .ka{border-top:2px solid #338ced}#bjlog #lg_rd{min-height:40px}`;
  document.head.append(css);
  window.PLOG = { draw, _data: () => L };
})();
