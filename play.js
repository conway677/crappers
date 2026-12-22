// The casino table (Play tab). Uses N, OP, r2, settle, onTable, fresh from the engine script in index.html.
// The result of a throw is drawn first with crypto random numbers; the physics only decides how the dice travel.
const HARD = { h4: 4, h6: 6, h8: 8, h10: 10 }, HPAY = { h4: 7, h10: 7, h6: 9, h8: 9 };
const ONE = { p2: [[2], 30], p3: [[3], 15], p11: [[11], 15], p12: [[12], 30], any7: [[7], 4], anyc: [[2, 3, 12], 7] };
const ATS = { small: [[2, 3, 4, 5, 6], 34], tall: [[8, 9, 10, 11, 12], 34], all: [[2, 3, 4, 5, 6, 8, 9, 10, 11, 12], 175] };
const maxBet = s => Math.min(25000, s.min * 500);
const capOf = (s, n) => maxOdds(s.lim || '5', n);
const freshPlay = (b, m) => Object.assign(fresh(b, m), { props: {}, dc: 0, dcp: {}, dpo: 0, dlo: {}, ats: {}, hit: [], lim: '5' });
const onPlay = s => { let t = onTable(s) + s.dc; for (const k in s.props) t += s.props[k]; for (const k in s.dcp) t += s.dcp[k]; for (const k in s.ats || {}) t += s.ats[k]; for (const k in s.dlo || {}) t += s.dlo[k]; return t + (s.dpo || 0) };

// What happens to each pile on this roll: lost, paid (pay is per dollar), handed back or moved to a number. Drives the chip animation.
function outcomes(p, a, b) {
  const t = a + b, co = !p.point, off = co && !p.cow, L = [], add = (key, amt, kind, pay = 0) => amt && L.push({ key, amt, kind, pay }), num = N.includes(t), hit = new Set([...(p.hit || []), t]);
  if (p.field) [2, 3, 4, 9, 10, 11, 12].includes(t) ? add('field', p.field, 'win', t === 2 ? 2 : t === 12 ? 3 : 1) : add('field', p.field, 'lose');
  for (const n in p.cp) if (t === 7) { add('cf' + n, p.cp[n].f, 'lose'); add('co' + n, p.cp[n].o, off ? 'back' : 'lose') } else if (t === +n) { add('cf' + n, p.cp[n].f, 'won', 1); add('co' + n, p.cp[n].o, off ? 'back' : 'won', off ? 0 : OP[n]) }
  if (p.come) num ? add('come', p.come, 'move') : t === 7 || t === 11 ? add('come', p.come, 'won', 1) : add('come', p.come, 'lose');
  for (const n in p.dcp) if (t === 7) add('dcp' + n, p.dcp[n], 'won', 1); else if (t === +n) add('dcp' + n, p.dcp[n], 'lose');
  for (const n in p.dlo || {}) if (t === 7) add('dlo' + n, p.dlo[n], 'won', 1 / OP[n]); else if (t === +n) add('dlo' + n, p.dlo[n], 'lose');
  if (p.dpo && !co) { if (t === 7) add('dpo', p.dpo, 'won', 1 / OP[p.point]); else if (t === p.point) add('dpo', p.dpo, 'lose') }
  if (p.dc && t !== 12) num ? add('dc', p.dc, 'move') : t < 4 ? add('dc', p.dc, 'won', 1) : add('dc', p.dc, 'lose');
  if (!co) for (const n in p.place) if (t === 7) add('pl' + n, p.place[n], 'lose'); else if (t === +n) add('pl' + n, p.place[n], 'win', PP[n]);
  for (const k in p.props) { if (HARD[k]) { if (t === HARD[k] && a === b) add(k, p.props[k], 'win', HPAY[k]); else if (t === 7 || t === HARD[k]) add(k, p.props[k], 'lose') } else ONE[k][0].includes(t) ? add(k, p.props[k], 'win', ONE[k][1]) : add(k, p.props[k], 'lose') }
  for (const k in p.ats) if (t === 7) add(k, p.ats[k], 'lose'); else if (ATS[k][0].every(n => hit.has(n))) add(k, p.ats[k], 'won', ATS[k][1]);
  if (co ? t === 7 || t === 11 : t === p.point) { add('pass', p.pass, 'win', 1); add('po', p.po, 'won', OP[p.point]) } else if (co ? t < 4 || t === 12 : t === 7) { add('pass', p.pass, 'lose'); add('po', p.po, 'lose') }
  if (co ? t < 4 : t === 7) add('dp', p.dp, 'win', 1); else if (co ? t === 7 || t === 11 : t === p.point) add('dp', p.dp, 'lose');
  return L;
}

// One roll on the casino table. Winning line, field and prop bets stay up, as they do in a casino.
function settlePlay(s, a, b) {
  const t = a + b, co = !s.point, pt = s.point, P = s.pass, D = s.dp, F = s.field; let net = 0;
  for (const k of Object.keys(s.props)) {
    const x = s.props[k]; let pay = null;
    if (HARD[k]) { if (t === HARD[k] && a === b) pay = HPAY[k]; else if (t === 7 || t === HARD[k]) pay = -1 }
    else pay = ONE[k][0].includes(t) ? ONE[k][1] : -1;
    if (pay > 0) { s.bank += x * pay; net += x * pay } else if (pay < 0) { net -= x; delete s.props[k] }
  }
  // lay odds behind the don't: a seven pays 1 to 2 on 4 and 10, 2 to 3 on 5 and 9, 5 to 6 on 6 and 8
  s.dlo = s.dlo || {}; const lay = (x, n) => { if (t === 7) { s.bank += x + x / OP[n]; net += x / OP[n] } else net -= x };
  for (const k of Object.keys(s.dlo)) if (t === 7 || t === +k) { lay(s.dlo[k], k); delete s.dlo[k] }
  if (s.dpo && !co && (t === 7 || t === pt)) { lay(s.dpo, pt); s.dpo = 0 }
  for (const k of Object.keys(s.dcp)) if (t === 7 || t === +k) { const x = s.dcp[k]; delete s.dcp[k]; if (t === 7) { s.bank += 2 * x; net += x } else net -= x }
  if (s.dc && t !== 12) { const x = s.dc; s.dc = 0; if (N.includes(t)) s.dcp[t] = x; else if (t < 4) { s.bank += 2 * x; net += x } else net -= x }
  s.hit = s.hit || []; s.ats = s.ats || {};
  if (t === 7) { for (const k in s.ats) net -= s.ats[k]; s.ats = {}; s.hit = [] }
  else { if (!s.hit.includes(t)) s.hit.push(t); for (const k of Object.keys(s.ats)) if (ATS[k][0].every(n => s.hit.includes(n))) { const x = s.ats[k], w = ATS[k][1]; s.bank += x * (w + 1); net += x * w; delete s.ats[k] } }
  net += settle(s, t).net;
  const put = (k, x) => { s[k] = x; s.bank -= x };
  if (P && (co ? t === 7 || t === 11 : t === pt)) put('pass', P);
  if (D && (co ? t < 4 : t === 7)) put('dp', D);
  if (F && [2, 3, 4, 9, 10, 11, 12].includes(t)) put('field', F);
  s.bank = r2(s.bank);
  return r2(net);
}

const PLAY = (() => {
  const $ = i => document.getElementById(i), fmt = x => '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 });
  let DEN = [], look2 = { chips: 'match', dice: 'ruby', floor: 'damask', sfx: 'mine', cam: 'follow', gfx: 'auto', amb: '0' };
  const WORD = { 4: 'four', 5: 'five', 6: 'six', 8: 'eight', 9: 'nine', 10: 'ten' };
  let s = freshPlay(2500, 10), chip = 10, hist = [], undo = [], mem = null, sound = true, voice = 'f1', speed = 1, call = 'Put a chip on the pass line, then throw', busy = false, vals = [4, 3];
  const KEY = 'three-point-craps-play-1', dump = () => ({ s, chip, hist, mem, sound, voice, speed, theme, look2, st, past, call, vals });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(dump())) } catch (e) { } };
  const d6 = () => { const a = new Uint8Array(1); do crypto.getRandomValues(a); while (a[0] > 251); return a[0] % 6 + 1 };
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* ---------- sound ---------- */
  let ac, talking = [];
  // 'ambient' lets the phone mix this with music or video from other apps instead of one cutting the other off
  const fresh2 = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch (e) { } return new (window.AudioContext || window.webkitAudioContext)() };
  let nap = 0; const ctx = () => { if (!ac || ac.state === 'closed') ac = fresh2(); if (ac.state !== 'running') ac.resume().catch(() => { }); clearTimeout(nap); nap = setTimeout(() => { if (ac.state === 'running') ac.suspend().catch(() => { }) }, 9000); return ac }; // lets the audio hardware sleep after 9 quiet seconds
  // Another app, a call or the lock screen can suspend sound. Wake it on every touch and whenever the app comes back; if it stays stuck, start a new one.
  let stuck = false; const wake = e => { if (!ac) return; if (stuck && e && e.type === 'pointerdown' && ac.state !== 'running') { const old = ac; talking = []; ac = fresh2(); ac.resume().catch(() => { }); old.close().catch(() => { }); stuck = false; return } if (ac.state !== 'running') { ctx(); setTimeout(() => { stuck = ac.state !== 'running' }, 250) } else stuck = false };
  document.addEventListener('pointerdown', wake, true); for (const n of ['focus', 'pageshow']) addEventListener(n, wake); document.addEventListener('visibilitychange', () => document.hidden ? ac && ac.suspend().catch(() => { }) : wake());
  const reel = {}; // decoded voice and win clips
  const getReel = v => reel[v] = reel[v] || fetch(v + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => new Promise((y, n) => ctx().decodeAudioData(b, y, n))).catch(() => { delete reel[v]; return null });
  const raw = {}, lines = new Map(); // voice files as downloaded, and the last 20 lines unpacked from them
  const getVoice = v => raw[v] = raw[v] || fetch(v + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => {
    const a = new Uint8Array(b), at = []; let i = a[0] === 73 && a[1] === 68 && a[2] === 51 ? 10 + (a[6] << 21 | a[7] << 14 | a[8] << 7 | a[9]) : 0; // skip the tag, then note where every MP3 frame starts
    while (i < a.length - 4 && a[i] === 255 && (a[i + 1] & 224) === 224) { at.push(i); i += (144000 * [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][a[i + 2] >> 4] / [44100, 48000, 32000][a[i + 2] >> 2 & 3] | 0) + (a[i + 2] >> 1 & 1) } at.push(i); return { a, at }
  }).catch(() => { delete raw[v]; return null });
  async function line(v, id) {
    const key = v + id; let c = lines.get(key); if (!c) { const f = await getVoice(v); if (!f) return null; const [s, len] = VOICE[v][id], d = 1152 / 44100, lead = 1105 / 44100, i0 = Math.max(1, Math.floor((s + lead) / d) - 3), i1 = Math.min(f.at.length - 1, Math.ceil((s + len + lead) / d) + 3); c = { buf: await new Promise((y, n) => ctx().decodeAudioData(f.a.slice(f.at[i0], f.at[i1]).buffer, y, n)), at: s + lead - (i0 - 1) * d, len } }
    lines.delete(key); lines.set(key, c); if (lines.size > 20) lines.delete(lines.keys().next().value); return c
  }
  const hush = () => { talking.forEach(x => { try { x.stop() } catch (e) { } }); talking = [] };
  /* ---------- stats ---------- */
  const freshStats = b => ({ eq: [b], tot: Array(13).fill(0), by: {}, theo: 0, hand: 0, hands: [], pts: 0, sev: 0, up: 0, dn: 0, sq: 0, run: 0, worst: 0, at: Date.now() });
  let st = freshStats(2500), past = [];
  const CAT = k => k === 'pass' ? 'Pass line' : k === 'po' ? 'Pass odds' : /^(come|cf)/.test(k) ? 'Come' : /^co\d/.test(k) ? 'Come odds' : /^(dpo|dlo)/.test(k) ? 'Lay odds' : k === 'dp' ? 'Don’t pass' : /^dc/.test(k) ? 'Don’t come' : /^pl/.test(k) ? 'Place' : k === 'field' ? 'Field' : HARD[k] ? 'Hardways' : ATS[k] ? 'All, tall, small' : 'One-roll props';
  const EDGE = k => k === 'pass' || /^(come|cf)/.test(k) ? .01414 : k === 'dp' || /^dc/.test(k) ? .014 : /^pl/.test(k) ? PE[k.slice(2)] : k === 'field' ? .0278 : /^h(4|10)$/.test(k) ? .1111 : HARD[k] ? .0909 : k === 'all' ? .0746 : ATS[k] ? .0776 : k === 'any7' ? .1667 : /^p(2|12)$/.test(k) ? .1389 : /^(p3|p11|anyc)$/.test(k) ? .1111 : 0;
  function track(list, net, t, pt) {
    for (const o of list) { if (o.kind === 'move' || o.kind === 'back') continue; const c = st.by[CAT(o.key)] = st.by[CAT(o.key)] || { a: 0, n: 0, c: 0 }; c.a += o.amt; c.c++; c.n = r2(c.n + (o.kind === 'lose' ? -o.amt : o.amt * o.pay)); st.theo += o.amt * EDGE(o.key) }
    st.tot[t]++; st.eq.push(r2(st.eq[st.eq.length - 1] + net)); st.up = Math.max(st.up, net); st.dn = Math.min(st.dn, net); st.sq += net * net; st.run = net < 0 ? st.run + 1 : net > 0 ? 0 : st.run; st.worst = Math.max(st.worst, st.run); st.hand++; if (pt && t === pt) st.pts++; if (pt && t === 7) { st.sev++; st.hands.push(st.hand); st.hand = 0 }
    if (document.body.dataset.tab === 'stats') stats()
  }
  function stats() {
    const E = st.eq, n = E.length - 1, b = E[0], now = E[n], net = now - b, sg = x => Math.abs(x) < .005 ? 'Even' : (x > 0 ? '+' : '−') + fmt(r2(x)); let pk = b, dd = 0; for (const v of E) { pk = Math.max(pk, v); dd = Math.max(dd, pk - v) } const hi = Math.max(...E), lo = Math.min(...E), box = (a, t) => `<div><b>${a}</b>${t}</div>`, H = st.hands;
    $('znet').textContent = sg(net); $('znet').className = net >= 0 ? 'g1' : 'r1'; $('zsub').textContent = n ? `after ${n} roll${n > 1 ? 's' : ''}, from a ${fmt(b)} buy-in` : 'Throw the dice and your session shows up here';
    const w = $('zc').clientWidth || 340, ht = 190, y = v => 14 + (1 - (v - lo) / (hi - lo || 1)) * (ht - 44), x = i => i / (n || 1) * w, sk = Math.ceil(E.length / 500), P = E.map((v, i) => i % sk && i < n ? '' : x(i).toFixed(1) + ',' + y(v).toFixed(1)).filter(Boolean).join(' ');
    $('zc').innerHTML = `<rect x="0" y="0" width="${w}" height="${y(b)}" fill="#1f7a4a" opacity=".16"/><rect x="0" y="${y(b)}" width="${w}" height="${ht - 24 - y(b)}" fill="#c01f2b" opacity=".16"/><line x1="0" x2="${w}" y1="${y(b)}" y2="${y(b)}" stroke="#f7ecd6" stroke-dasharray="4 5" opacity=".6"/><polyline points="${P}" fill="none" stroke="#f8d24a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${Math.min(w - 4, x(n))}" cy="${y(now)}" r="4.5" fill="#f8d24a"/><text x="0" y="${ht - 4}" fill="#f7ecd6" font-size="13">Low ${fmt(lo)}</text><text x="${w}" y="${ht - 4}" text-anchor="end" fill="#f7ecd6" font-size="13">High ${fmt(hi)}</text>`;
    const luck = net + st.theo; $('zm').innerHTML = box(sg(hi - b), 'best point') + box(sg(lo - b), 'lowest point') + box(fmt(r2(dd)), 'biggest drop from a peak') + box('±' + fmt(Math.round(n ? Math.sqrt(st.sq / n) : 0)), 'typical swing per roll') + box(sg(st.up), 'best roll') + box(sg(st.dn), 'worst roll') + box(fmt(r2(st.theo)), 'expected cost of your bets') + box(sg(luck), luck >= 0 ? 'luckier than average' : 'unluckier than average') + box(st.pts + ' / ' + (st.pts + st.sev), 'points made') + box(H.length ? (H.reduce((a, b) => a + b) / H.length).toFixed(1) : '–', 'rolls per hand, 8.5 is normal') + box(Math.max(st.hand, 0, ...H), 'longest hand, in rolls') + box(st.worst, 'losing rolls in a row, at worst');
    const ex = t => (6 - Math.abs(7 - t)) / 36, mx = Math.max(.2, ...st.tot.map(v => v / (n || 1))); $('zd').innerHTML = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(t => `<div><span>${n ? Math.round(st.tot[t] / n * 100) + '%' : ''}</span><i style="height:${st.tot[t] / (n || 1) / mx * 100}px" class="${t === 7 ? 'x' : ''}"></i><u style="bottom:${26 + ex(t) / mx * 100}px"></u><b>${t}</b></div>`).join('');
    const B = Object.entries(st.by).sort((a, b) => b[1].n - a[1].n), bm = Math.max(1, ...B.map(e => Math.abs(e[1].n))); $('zb').innerHTML = B.length ? B.map(([k, v]) => `<div><span>${k}<small>${fmt(r2(v.a))} in action</small></span><i><em class="${v.n < 0 ? 'x' : ''}" style="width:${Math.abs(v.n) / bm * 100}%"></em></i><b>${sg(v.n)}</b></div>`).join('') : '<p>No bets settled yet.</p>';
    $('zp').innerHTML = past.length ? past.map(p => `<div><span>${new Date(p.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}<small>${p.n} rolls, ${fmt(p.b)} buy-in</small></span><span><small>low ${fmt(p.lo)}</small><small>high ${fmt(p.hi)}</small></span><b>${sg(p.net)}</b></div>`).join('') : '<p>Finished sessions land here when you buy in again from Settings.</p>';
  }
  let turn = 0; const said = {};
  let before = null;
  const NEED = { // lines that mention a bet only play when that bet is up (p is the table before the roll)
    'co7~0': p => p.pass, 'co7~2': p => p.pass, 'co11~1': p => p.pass, 'r5~3': p => p.point && p.place[5], 'r9~1': p => p.field, 'so~3': p => p.dp || Object.keys(p.dcp).length
  }; for (const n of [4, 6, 8, 10]) NEED[`h${n}~1`] = p => p.props['h' + n]; for (const n of [4, 5, 6, 8, 9, 10]) NEED[`m${n}~1`] = p => p.pass;
  const vary = (v, id) => { // any take of this line that fits the bets, except the one used last
    let all = Object.keys(VOICE[v]).filter(k => k.split('~')[0] === id && (!NEED[k] || (before && NEED[k](before)))); if (all.length > 1) all = all.filter(k => k !== said[id]); return said[id] = pick(...all)
  };
  async function speak(...ids) {
    hush(); if (voice === 'mute' || !ids.length) return; const me = ++turn, v = voice; let L; try { L = await Promise.all(ids.map(id => vary(v, id)).filter(k => VOICE[v][k]).map(k => line(v, k))) } catch (e) { return } if (me !== turn || voice !== v) return;
    const c = ctx(); let at = c.currentTime + .03; for (const m of L) { if (!m) continue; const x = c.createBufferSource(), g = c.createGain(); x.buffer = m.buf; g.gain.value = 1.25; x.connect(g).connect(c.destination); x.start(at, m.at, m.len); talking.push(x); at += m.len + .12 }
  }
  const pick = (...a) => a[Math.random() * a.length | 0];
  function note(f, at, len, vol, type = 'triangle', to) { if (!sound) return; try { const c = ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02) } catch (e) { } }
  function cheer(len) { if (!sound) return; try { const c = ctx(), n = c.sampleRate * len | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; for (const [f, v] of [[700, .10], [1300, .09], [2400, .045]]) { const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + .05; s.buffer = b; p.type = 'bandpass'; p.frequency.setValueAtTime(f * .8, t); p.frequency.linearRampToValueAtTime(f * 1.2, t + len * .35); p.frequency.linearRampToValueAtTime(f * .8, t + len); p.Q.value = 1.6; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + len * .2); g.gain.linearRampToValueAtTime(.0001, t + len); s.connect(p).connect(g).connect(c.destination); s.start(t) } for (let i = 0; i < 60 * len; i++) tick(.1 + Math.random() * (len - .3), .05 + Math.random() * .1, 1100 + Math.random() * 900) } catch (e) { } }
  async function winFx(big) { // an angelic "ahh"
    confetti(big ? 150 : 45); if (!sound) return; if (big) for (const a of [.15, .45, .8]) real('stack', a, .26); if (big) cheer(2.4);
    const b = await getReel((retro() ? 'retro-' : '') + (big ? 'bigwin' : 'win')).catch(() => null); if (!b || !sound) return; const x = ac.createBufferSource(), g = ac.createGain(); x.buffer = b; g.gain.value = big ? .55 : .42; x.connect(g).connect(ac.destination); x.start()
  }
  const loseFx = () => { note(311, 0, .3, .12, 'triangle', 294); note(247, .24, .3, .12, 'triangle', 233); note(185, .48, .7, .14, 'triangle', 139) };
  function confetti(n) {
    if (still) return; const c = $('fx'), g = c.getContext('2d'), w = c.width = c.clientWidth, h = c.height = c.clientHeight, C = retro() ? ['#ffdd00', '#ff4444', '#44ddff', '#44cc44', '#ff44aa', '#ffffff'] : ['#f8d24a', '#d4202b', '#f5f0e0', '#2268b8', '#15803f']; const P = Array.from({ length: n }, () => ({ x: w / 2 + (Math.random() - .5) * w * .3, y: h * .62, a: (Math.random() - .5) * w * 1.5, b: -h * (.5 + Math.random() * .9), r: Math.random() * 6, s: 5 + Math.random() * 6, c: pick(...C), o: Math.random() < .35 })); const t0 = performance.now();
    const f = now => { const t = (now - t0) / 1000; g.clearRect(0, 0, w, h); if (t > 1.9) return; g.globalAlpha = Math.min(1, (1.9 - t) * 2); for (const p of P) { g.save(); g.translate(p.x + p.a * t, p.y + p.b * t + h * .85 * t * t); g.rotate(p.r + t * 7); g.fillStyle = p.c; if (p.o) { g.beginPath(); g.ellipse(0, 0, p.s, p.s * Math.abs(Math.cos(t * 6 + p.r)), 0, 0, 7); g.fill() } else g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66 * Math.cos(t * 8 + p.r)); g.restore() } requestAnimationFrame(f) }; requestAnimationFrame(f)
  }
  function react(a, b, pt, net, line, made) {
    const t = a + b, hard = a === b, ids = [], m = s.min;
    if (t === 7) ids.push(pt ? 'so' : 'co7'); else if (t === 11) ids.push(pt ? 'pt11' : 'co11'); else if (t < 4 || t === 12) ids.push('c' + t); else if (t === pt) ids.push('m' + t); else if (!pt) ids.push('p' + t); else ids.push([5, 9].includes(t) ? 'r' + t : (hard ? 'h' : 'e') + t);
    const lost = net < 0 && (t === 7 || line), top = made.includes('all') ? 'all' : made[0];
    if (top) ids.push(top); else if (net >= 10 * m) ids.push('big'); else if (net >= 4 * m) ids.push('w'); else if (lost && !(t === 7 && pt)) ids.push('l');
    speak(...ids); if (net > 0) winFx(net >= 10 * m); else if (lost) loseFx()
  }
  // Casino ambience (optional, off by default): a real slot-floor recording on one seamless 75 s loop at a steady low
  // level, nothing added on top. tools/casino_amb.py builds casino-amb.mp3.
  const AMB = { bed: [0, 74.717] }, AMBV = [0, .011, .042];
  let amb = null, ambNext = 0, ambForce = null;
  function ambTick() {
    const lvl = +look2.amb || 0, want = lvl && sound && !document.hidden && document.body.dataset.tab === 'play';
    if (!want) { if (amb) { const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, ac.currentTime, .25); setTimeout(() => { try { a.src.stop() } catch (e) { } }, 1500) } catch (e) { } } return }
    if (amb === 'loading') return;
    if (amb) { ctx(); amb.g.gain.setTargetAtTime(AMBV[lvl], ac.currentTime, .4); ambEvent(lvl); return } // ctx() each second keeps the sound from napping
    amb = 'loading'; getReel('casino-amb').then(b => {
      if (amb !== 'loading') return; if (!b) { amb = null; return } const c = ctx(), src = c.createBufferSource(), g = c.createGain();
      src.buffer = b; src.loop = true; src.loopStart = AMB.bed[0]; src.loopEnd = AMB.bed[1]; g.gain.value = 0; g.gain.setTargetAtTime(AMBV[+look2.amb || 1], c.currentTime, 1.2);
      src.connect(g).connect(c.destination); src.start(0, Math.random() * 74); amb = { src, g }; ambNext = performance.now() + 30000;
    }, () => { amb = null });
  }
  function ambEvent() { // now and then a machine you can see hits a jackpot (lights only)
    const now = performance.now(); if (now < ambNext) return; ambNext = now + 60000 + Math.random() * 120000;
    if ((ambForce || Math.random() < .5) && slotKit && slotKit.group.visible) slotKit.jackpot(); ambForce = null;
  }
  setInterval(ambTick, 1000);
  function tick(at, vol, f) {
    if (!sound) return;
    try {
      ctx();
      const n = ac.sampleRate * .05 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++)d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 6;
      const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 2.5; g.gain.value = Math.min(1, vol) * 1.6;
      src.connect(bp).connect(g).connect(ac.destination); src.start(ac.currentTime + at);
    } catch (e) { }
  }
  // Dice sounds are single hits cut from a recording of real dice. Each knock picks a different one at a slightly different pitch.
  const fx = {}, lastFx = {}; let fxBusy = null; const loadFx = () => fxBusy = fxBusy || Promise.all(['dice', 'chips'].map(n => fetch(n + '.wav').then(r => { if (!r.ok) throw 0; return r.arrayBuffer() }).then(b => new Promise((y, no) => ctx().decodeAudioData(b, y, no))).then(b => fx[n] = b))).catch(() => { fxBusy = null });
  function real(kind, at, vol, o = {}) {
    if (!sound || vol < .004) return; const set = CHIPFX[kind] ? 'chips' : 'dice'; if (!fx[set]) return void loadFx(); try { const L = (CHIPFX[kind] || DICEFX[kind]); let i = Math.random() * L.length | 0; if (i === lastFx[kind]) i = (i + 1) % L.length; lastFx[kind] = i; const c = ctx(), s = c.createBufferSource(), g = c.createGain(); s.buffer = fx[set]; s.playbackRate.value = (o.rate || 1) * (.95 + Math.random() * .1); g.gain.value = Math.min(.8, vol); let out = s; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = .4; out = s.connect(f) } out.connect(g).connect(c.destination); s.start(c.currentTime + at, L[i][0], L[i][1]) } catch (e) { }
  }
  function diceHit(at, v, kind) {
    const k = Math.min(1, v / 28); if (look2.sfx === 'old') return kind === 'dice' ? tick(at, k * .22, 2500) : tick(at, v / 60, 1500 + Math.random() * 900);
    if (kind === 'dice') real('clack', at, .06 + k * .3); else if (kind === 'wall') real('felt', at, .2 * k ** 1.2, { rate: .86, lp: 700 }); else real('felt', at, .34 * k ** 1.15, { lp: 2600 })
  }
  // Physics reports one knock several times over; keep the hardest of each cluster.
  const knocks = L => { const out = [], last = {}; for (const [t, v, kind, who] of [...L].sort((a, b) => a[0] - b[0])) { const id = kind === 'dice' ? kind : kind + who, p = last[id]; if (p && t - p[0] < (kind === 'dice' ? .05 : .065)) { if (v > p[1]) p[1] = v; continue } out.push(last[id] = [t, v, kind]) } return out };
  const tryDice = () => { const go = () => [[0, 16, 'dice'], [.11, 24, 'dice'], [.5, 26, 'felt'], [.57, 21, 'felt'], [.7, 15, 'felt'], [.78, 20, 'wall'], [.86, 18, 'dice'], [.93, 12, 'felt'], [1.03, 8, 'felt']].forEach(a => diceHit(...a)); fx.dice ? go() : loadFx().then(go) };
  let hiss = null; function drag(len) { // dice sliding over cloth: one soft brush of filtered noise
    if (!sound) return; try { const c = ctx(); if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = 850; f.Q.value = .7; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.035, t + len * .35); g.gain.linearRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random() * .5, len) } catch (e) { }
  }
  const clink = () => real('chip', 0, .42); // one chip set down

  /* ---------- canvas art ---------- */
  // Felt colorways. box: printed betting area, cell: centre bets, arcs: pattern on the bare cloth
  const THEMES = {
    green: { felt: '#0f7d49', box: 0, cell: ['#0d7041', '#0b6238'], line: '#f7f1e1', pass: '#fbf3df', dp: '#fbf3df', num: '#e0202e', edge: '#f9efd9', field: '#f9d560', come: '#e0202e', ring: '#f9d560', ats: '#8c1826', shade: '0,30,14', hard: ['#f7f1e1', '#a3121d'], horn: ['#f7f1e1', '#a3121d'], wall: ['#1f8052', '#0d4a2c', '#07301b', '#166a40'] },
    blue: { felt: '#1c4fa6', box: '#4c82c6', arcs: '#3f74bd', cell: ['#4c82c6', '#4277ba'], line: '#f6ebdc', pass: '#fbe6c4', dp: '#fbe6c4', num: '#f7cf9c', field: '#f5c68c', come: '#dc1c2c', ring: '#c5202c', ats: '#17408c', shade: '4,18,52', hard: ['#f3c27f', '#3a2410'], horn: ['#d3202c', '#ffffff'], wall: ['#3d3a39', '#201e1e', '#131212', '#312f2e'] },
    black: { felt: '#1d1f23', box: '#2c2f35', cell: ['#26292e', '#202328'], line: '#eceef0', pass: '#ffffff', dp: '#b4b8bf', num: '#f9bd38', field: '#f9bd38', come: '#ea2433', ring: '#f9bd38', ats: '#7c1521', shade: '0,0,0', hard: ['#f6b93a', '#3a2408'], horn: ['#d3202c', '#ffffff'], wall: ['#4a4d53', '#25272b', '#15161a', '#3a3d43'] },
    navy: { felt: '#24306a', box: 0, cell: ['#24306a', '#1f2a5e'], line: '#f3ead6', pass: '#ffffff', dp: '#f8d640', num: '#f8d640', field: '#f8d640', come: '#e02735', ring: '#f8d640', ats: '#7c1521', shade: '4,6,26', hard: ['#f6d344', '#2a1c08'], horn: ['#d3202c', '#ffffff'], wall: ['#3f524c', '#1f2c28', '#121b18', '#31433d'] },
    purple: { felt: '#33264f', box: 0, cell: ['#33264f', '#2c2146'], line: '#ffffff', pass: '#ffffff', dp: '#ffffff', num: '#f0d84a', field: '#f0d84a', come: '#f03c26', ring: '#f0d84a', ats: '#8a1a2b', shade: '12,4,28', hard: ['#ffffff', '#17131f'], horn: ['#d3202c', '#ffffff'], wall: ['#45474d', '#232529', '#141519', '#36383e'] },
    grey: { felt: '#77727f', box: '#45424c', bare: 1, maze: '#847f8c', cell: ['#45424c', '#3c3943'], line: '#e9e6ec', pass: '#f6f3f7', dp: '#e9e6ec', num: '#f0cb45', field: '#f0cb45', come: '#dd2735', ring: '#f0cb45', ats: '#7a1724', shade: '20,16,30', hard: ['#f3a63c', '#2a1604'], horn: ['#d3202c', '#ffffff'], wall: ['#46464c', '#232327', '#141417', '#37373c'] },
    ocean: { sea: 1, felt: '#14224f', box: 0, cell: ['rgba(8,16,46,.35)', 'rgba(8,16,46,.5)'], line: '#f1ecd0', pass: '#f4efd6', dp: '#f4efd6', num: '#eadf4a', field: '#f2383e', come: '#eadf4a', ring: '#f2383e', ats: '#6d1522', shade: '2,6,24', hard: ['#eadf4a', '#1b1a08'], horn: ['#d3202c', '#ffffff'], wall: ['#3a3d45', '#1d1f25', '#111216', '#2d3037'] }
  };
  THEMES.tide = { ...THEMES.ocean, flow: 1 };
  // Retro (8-bit) mode: one felt, chip set, dice and floor in the 16-colour palette, drawn at low resolution so every pixel shows
  THEMES.retro = { felt: '#0b0614', box: 0, cell: ['#0b0614', '#120a20'], line: '#b898d8', pass: '#ffffff', dp: '#ffffff', num: '#ffdd00', field: '#ffdd00', come: '#ff4444', ring: '#ffdd00', ats: '#ff44aa', shade: '6,2,14', hard: ['#ffffff', '#1a0a2e'], horn: ['#ff4444', '#ffffff'], wall: ['#2e1044', '#1a0a2e', '#0b0614', '#1a0a2e'] };
  const thm = () => window.RETRO && RETRO.on ? 'retro' : theme, retro = () => !!(window.RETRO && RETRO.on);
  let theme = 'green', TH = THEMES.green; const CREAM = '#f5f0e0', GOLD = '#f8d24a', SER0 = 'Besley,"Century Schoolbook",Rockwell,Georgia,serif', NUM0 = 'Philosopher,Optima,Candara,sans-serif'; let SER = SER0, NUM = NUM0; // retro swaps in the pixel font
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
  function cloth(g, w, h) {
    if (TH.sea) return g.clearRect(0, 0, w, h); // the water is painted by the shader, under the print
    g.fillStyle = TH.felt; g.fillRect(0, 0, w, h);
    if (TH.maze) { g.strokeStyle = TH.maze; g.lineWidth = 7; for (let x = 0; x < w; x += 150) for (let y = 0; y < h; y += 150) { const a = (x * 7 + y * 13) / 150 % 3; for (let q = 8; q < 70; q += 22) g.strokeRect(x + q, y + q * (a ? 1 : .5), 150 - q * 2, (a > 1 ? 90 : 150) - q * (a > 1 ? 1.1 : 2)) } }
    if (!TH.arcs) return; g.strokeStyle = TH.arcs; g.lineWidth = 11;
    for (let x = -60, i = 0; x < w + 200; x += 118, i++) for (let y = -60 + (i % 2) * 90; y < h + 200; y += 180) for (const q of [128, 74]) { g.beginPath(); g.arc(x + (q < 100 ? 40 : 0), y, q, 0, 7); g.stroke() }
  }
  // woven fibres, wear and edge shading laid over the printed layout
  function weave(g, w, h) {
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, q = 120 + Math.random() * 260, a = g.createRadialGradient(x, y, 0, x, y, q), c = Math.random() < .5 ? '255,255,220' : TH.shade; a.addColorStop(0, `rgba(${c},.06)`); a.addColorStop(1, `rgba(${c},0)`); g.fillStyle = a; g.fillRect(0, 0, w, h) }
    for (let i = 0; i < w * h / 38; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? TH.shade : '255,255,255'},${.03 + Math.random() * .08})`; const v = Math.random() < .5; g.fillRect(Math.random() * w, Math.random() * h, v ? 1 : 2 + Math.random() * 5, v ? 2 + Math.random() * 5 : 1) }
    for (const s of [1, -1]) { const a = g.createLinearGradient(s > 0 ? 0 : w, 0, s > 0 ? 90 : w - 90, 0); a.addColorStop(0, `rgba(${TH.shade},.38)`); a.addColorStop(1, `rgba(${TH.shade},0)`); g.fillStyle = a; g.fillRect(0, 0, w, h) }
  }
  function fuzz(w, h) { const [c, g] = cv(w, h); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 9; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.3)'; const v = i & 1; g.fillRect(Math.random() * w, Math.random() * h, v ? 1 : 3, v ? 3 : 1) } return c }
  function txt(g, t, x, y, size, col, o = {}) {
    t = String(t); g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); g.font = `700 ${size}px ${o.num ? NUM : SER}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const m = g.measureText(t); g.translate((m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 || 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 || 0);
    if (o.sh) { g.fillStyle = 'rgba(18,10,4,.8)'; g.fillText(t, o.sh, o.sh) } if (o.edge) { g.lineJoin = 'round'; g.lineWidth = o.ew || 8; g.strokeStyle = o.edge; g.strokeText(t, 0, 0) } g.fillStyle = col; g.fillText(t, 0, 0); g.restore();
  }
  const wide = (g, t, size, num) => { g.font = `700 ${size}px ${num ? NUM : SER}`; return g.measureText(t).width };
  function arcText(g, t, x, y, rad, size, col) { // small caps bent over a circle
    g.font = `700 ${size}px ${SER}`; const ws = [...t].map(c => g.measureText(c).width + 1.5), tot = ws.reduce((a, b) => a + b); let a = -tot / 2 / rad;
    [...t].forEach((c, i) => { a += ws[i] / 2 / rad; g.save(); g.translate(x + Math.sin(a) * rad, y - Math.cos(a) * rad); g.rotate(a); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(c, 0, 0); g.restore(); a += ws[i] / 2 / rad })
  }
  const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function die2(g, n, x, y, z, [body, pip] = TH.horn) {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + z * .06, y + z * .06, z, z); g.fillStyle = body; g.fillRect(x, y, z, z); g.fillStyle = pip;
    for (const p of PIP[n]) { g.beginPath(); g.arc(x + z * (.24 + .26 * (p % 3)), y + z * (.24 + .26 * (p / 3 | 0)), z * .095, 0, 7); g.fill() }
  }
  const X0 = 94, X1 = 988, XD = 214, YR = [20, 286, 494, 716, 826, 960], CW = (X1 - XD) / 6, BX = i => XD + CW * i, MID = i => BX(i) + CW / 2;
  const glowOf = c => { if (typeof c !== 'string' || c[0] !== '#' || c.length < 7) return 'rgba(255,255,255,.32)'; const n = parseInt(c.slice(1, 7), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},.32)` }; // the glow at about a third
  function neon(g, blur = 14) { // retro: each line and letter on the felt glows in its own colour, like neon tubing
    for (const k of ['fillText', 'strokeText', 'stroke']) { const f = g[k].bind(g); g[k] = (...a) => { const col = k === 'fillText' ? g.fillStyle : g.strokeStyle; g.save(); g.shadowColor = glowOf(col); g.shadowBlur = blur; f(...a); g.restore() } } }
  const feltK = () => Math.min(2.8, ((R && R.capabilities.maxTextureSize) || 4096) / 1080); // felt print scale: sharper where the GPU allows
  function layout() {
    const K = feltK(), [c, g] = cv(1000 * K, 1080 * K); cloth(g, c.width, c.height); g.scale(K, K); if (retro()) neon(g); g.strokeStyle = TH.line; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round';
    const L = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke() }, cx = (X0 + X1) / 2, my = i => (YR[i] + YR[i + 1]) / 2;
    const outer = () => { g.beginPath(); g.moveTo(12, YR[0]); g.lineTo(12, 860); g.arcTo(12, YR[5], 112, YR[5], 100); g.lineTo(X1, YR[5]); g.lineTo(X1, YR[0]); g.closePath() }, inside = () => { g.beginPath(); g.moveTo(X0, YR[0]); g.lineTo(X0, YR[4] - 46); g.arcTo(X0, YR[4], X0 + 46, YR[4], 46); g.lineTo(X1, YR[4]); g.lineTo(X1, YR[0]); g.closePath() };
    if (TH.box) { TH.bare ? inside() : outer(); g.fillStyle = TH.box; g.fill() }
    outer(); g.stroke(); inside(); g.stroke(); for (const i of [1, 2, 3]) L([X0, YR[i]], [X1, YR[i]]); for (let i = 0; i < 6; i++) L([BX(i), YR[0]], [BX(i), YR[1]]); g.lineWidth = 3; L([XD, 230], [X1, 230]); g.lineWidth = 5;
    txt(g, 'PASS LINE', cx, my(4), 82, TH.pass, { sh: 5 }); txt(g, 'PASS LINE', (12 + X0) / 2, (YR[0] + YR[4]) / 2, 52, TH.pass, { rot: -Math.PI / 2, sh: 4 });
    { const t = 'DON’T PASS BAR', w = wide(g, t, 48), d = 48, tot = w + 26 + d * 2 + 8, a = cx - tot / 2; txt(g, t, a + w / 2, my(3), 48, TH.dp, { sh: 3 }); die2(g, 6, a + w + 26, my(3) - d / 2, d); die2(g, 6, a + w + 34 + d, my(3) - d / 2, d) }
    txt(g, retro() ? '3·4·9·10·11' : '3 · 4 · 9 · 10 · 11', cx, 558, 72, TH.field, { num: 1, sh: 4 }); txt(g, 'FIELD', cx, 654, 78, TH.field, { sh: 5 });
    for (const [n, x, p] of [[2, 184, 'PAYS DOUBLE'], [12, X0 + X1 - 184, 'PAYS TRIPLE']]) { g.strokeStyle = TH.ring; g.lineWidth = 5; g.beginPath(); g.arc(x, 618, 56, 0, 7); g.stroke(); txt(g, n, x, 618, 72, TH.ring, { num: 1, sh: 3 }); arcText(g, p, x, 618, 68, 23, TH.line) } g.strokeStyle = TH.line;
    txt(g, 'COME', cx, my(1), 164, TH.come, { sh: 6, edge: TH.edge, ew: 9 });
    const dx = (X0 + XD) / 2; txt(g, 'DON’T', dx, 52, 29, TH.line); txt(g, 'COME', dx, 86, 29, TH.line); txt(g, 'BAR', dx, 120, 29, TH.line); die2(g, 6, dx - 36, 146, 33); die2(g, 6, dx + 3, 146, 33);
    N.forEach((n, i) => { const w = n === 6 || n === 9; txt(g, { 6: 'SIX', 9: 'NINE' }[n] || n, MID(i), 125, n === 6 ? 74 : n === 9 ? 60 : 122, TH.num, { num: 1, sh: 4, edge: TH.edge, ew: 7, rot: w ? -.55 : 0 }) });
    g.setTransform(1, 0, 0, 1, 0, 0); weave(g, c.width, c.height); const a = g.createLinearGradient(0, c.height, 0, c.height - 110); a.addColorStop(0, `rgba(${TH.shade},.38)`); a.addColorStop(1, `rgba(${TH.shade},0)`); g.fillStyle = a; g.fillRect(0, 0, c.width, c.height); return c;
  }
  const CELL = [['h4', 0, 0, 2, 2, '7 to 1'], ['h6', 1, 0, 3, 3, '9 to 1'], ['h8', 2, 0, 4, 4, '9 to 1'], ['h10', 3, 0, 5, 5, '7 to 1'], ['p2', 0, 1, 1, 1, '30 to 1'], ['p3', 1, 1, 1, 2, '15 to 1'], ['p11', 2, 1, 5, 6, '15 to 1'], ['p12', 3, 1, 6, 6, '30 to 1']];
  function middle() {
    const K = feltK(), [c, g] = cv(1000 * K, 540 * K); cloth(g, c.width, c.height); g.scale(K, K); if (retro()) neon(g); g.strokeStyle = TH.line; g.lineWidth = 5;
    for (const [, x, y, a, b, p] of CELL) { const X = 20 + x * 240, Y = 14 + y * 136, D = y ? TH.horn : TH.hard; g.fillStyle = TH.cell[y]; g.fillRect(X, Y, 240, 136); g.strokeRect(X, Y, 240, 136); die2(g, a, X + 62, Y + 22, 54, D); die2(g, b, X + 124, Y + 22, 54, D); txt(g, p, X + 120, Y + 107, 36, TH.line, { num: 1 }) }
    [['SEVEN', '4 to 1', 20], ['ANY CRAPS', '7 to 1', 500]].forEach(([t, p, x]) => { g.fillStyle = TH.cell[0]; g.fillRect(x, 286, 480, 120); g.strokeRect(x, 286, 480, 120); txt(g, t, x + 240, 328, 50, TH.come, { sh: 3, edge: TH.edge, ew: 6 }); txt(g, p, x + 240, 380, 36, TH.line, { num: 1 }) });
    for (const [t, p, x, w, ns] of [['SMALL', '34 to 1', 20, 360, ATS.small[0]], ['ALL', '175 to 1', 380, 240, []], ['TALL', '34 to 1', 620, 360, ATS.tall[0]]]) { const m = x + w / 2; g.fillStyle = TH.ats; g.fillRect(x, 406, w, 124); g.strokeRect(x, 406, w, 124); ns.forEach((n, i) => txt(g, n, m - 124 + i * 62, 440, 46, GOLD, { num: 1 })); if (ns.length) { const a = wide(g, t, 34), b = wide(g, p, 32, 1), q = m - (a + b + 16) / 2; txt(g, t, q + a / 2, 500, 34, '#fff'); txt(g, p, q + a + 16 + b / 2, 500, 32, '#fff', { num: 1 }) } else { txt(g, t, m, 444, 48, GOLD); txt(g, p, m - 12, 500, 31, '#fff', { num: 1 }) } }
    g.setTransform(1, 0, 0, 1, 0, 0); weave(g, c.width, c.height); return c;
  }
  function rubber() { const [c, g] = cv(128, 128); for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) { const X = x * 64, Y = y * 64; [[0, 0, 64, 0], [64, 0, 64, 64], [64, 64, 0, 64], [0, 64, 0, 0]].forEach(([a, b, d, e], i) => { g.fillStyle = TH.wall[i]; g.beginPath(); g.moveTo(X + 32, Y + 32); g.lineTo(X + a, Y + b); g.lineTo(X + d, Y + e); g.fill() }) } return c }
  const SEA = { uT: { value: 12 }, uSea: { value: 0 }, A: { value: null }, B: { value: null }, mixAB: { value: 1 }, clock: 12, strip: 0, rt: null };
  const GLSL = `uniform float uT;
    float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }
    vec3 water(vec2 w){
      vec2 p=w*.34+vec2(.55*sin(uT*.21),.4*sin(uT*.16+1.3)); float t=uT*.07;
      vec2 q=vec2(fb(p+vec2(0.,t)),fb(p+vec2(5.2,1.3)-t*.7)), r=p+1.9*q+.12*vec2(sin(uT*.5+p.y*3.),cos(uT*.42+p.x*3.));
      float f=fb(r*1.25), g=fb(r*1.9+3.1), m=fb(r*4.4-1.7), pool=smoothstep(.46,.72,fb(r*.9+9.));
      float v=pow(1.-abs(2.*g-.94),26.)*(.35+.9*pool), c=pow(1.-abs(2.*m-.94),34.)*pool*.8;
      vec3 k=mix(vec3(.002,.007,.034),vec3(.007,.022,.088),smoothstep(.25,.7,f)); k+=vec3(.003,.030,.074)*pool*smoothstep(.4,.7,f);
      return k+vec3(.012,.115,.26)*v+vec3(.016,.125,.25)*c; }`;
  const STRIPS = 8, SW = 640, SH = 1728;
  function seaInit() {
    SEA.rt = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(SW, SH, { depthBuffer: false, stencilBuffer: false })); SEA.scene = new THREE.Scene(); SEA.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    SEA.scene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uT: SEA.uT }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; varying vec2 v;\n' + GLSL + '\nvoid main(){ gl_FragColor = vec4(sqrt(water((v - .5) * vec2(10., 27.))), 1.); }' })), { frustumCulled: false }));
    for (let k = 0; k < STRIPS * 2; k++) seaStep(.02); seaStep(0)
  }
  function seaStep(dt) { // one strip of the next picture; when it is complete, fade toward it
    SEA.clock += dt; if (!SEA.strip) SEA.uT.value = SEA.clock; const t = SEA.rt[2], h = SH / STRIPS; t.scissorTest = true; t.scissor.set(0, SEA.strip * h, SW, h); R.setRenderTarget(t); R.render(SEA.scene, SEA.cam); R.setRenderTarget(null);
    if (++SEA.strip === STRIPS) { SEA.strip = 0; SEA.rt.unshift(SEA.rt.pop()); SEA.A.value = SEA.rt[1].texture; SEA.B.value = SEA.rt[0].texture } SEA.mixAB.value = SEA.strip / STRIPS
  }
  const LITE = { felt: { value: null }, floor: { value: null } };
  function baked(m, lite, span, sea) { // span: world width and depth the light map covers
    m.onBeforeCompile = p => {
      p.uniforms.lite = lite; if (sea) for (const k of ['uSea', 'A', 'B', 'mixAB']) p.uniforms[k === 'A' || k === 'B' ? 'sea' + k : k] = SEA[k];
      p.vertexShader = 'varying vec2 vSea;\n' + p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSea = (modelMatrix * vec4(position, 1.)).xz;');
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D lite; varying vec2 vSea;' + (sea ? 'uniform sampler2D seaA, seaB; uniform float uSea, mixAB;' : '')).replace('#include <map_fragment>', 'vec4 ink = mapTexelToLinear(texture2D(map, vUv));' + (sea ? ' if (uSea > .5) { vec2 w = vSea / vec2(10., 27.) + .5; vec3 k = mix(texture2D(seaA, w).rgb, texture2D(seaB, w).rgb, mixAB); diffuseColor.rgb = mix(k * k, ink.rgb, ink.a); } else' : '') + ` diffuseColor.rgb *= ink.rgb; diffuseColor.rgb *= 2. * texture2D(lite, vec2(vSea.x / ${span[0]}. + .5, .5 - vSea.y / ${span[1]}.)).rgb;`)
    }; m.customProgramCacheKey = () => span + '|' + !!sea; return m
  }
  function bake(sun) { // photograph the light and the fixed shadows on each surface from just above it, then switch live shadows off
    const gone = [...dice, cane, chips, fly, marks, rack, puck], was = gone.map(o => o.visible); gone.forEach(o => o.visible = false); const tm = R.toneMapping, oe = R.outputEncoding; R.toneMapping = THREE.NoToneMapping; R.outputEncoding = THREE.LinearEncoding;
    const shoot = (list, y, w, d, pw, ph) => { const t = new THREE.WebGLRenderTarget(pw, ph), c = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, .001, .12), keep = list.map(m => m.material), grey = new THREE.MeshPhongMaterial({ color: new THREE.Color(.5, .5, .5), specular: '#000', dithering: true, fog: false }); c.position.set(0, y + .05, 0); c.up.set(0, 0, -1); c.lookAt(0, y, 0); list.forEach(m => m.material = grey); R.setRenderTarget(t); R.render(S, c); R.setRenderTarget(null); list.forEach((m, i) => m.material = keep[i]); return t.texture };
    LITE.felt.value = shoot(felt, 0, 10, 27, 512, 1382); LITE.floor.value = shoot([floorMesh], -4.6, 90, 90, 1024, 1024); R.toneMapping = tm; R.outputEncoding = oe; gone.forEach((o, i) => o.visible = was[i]);
    sun.castShadow = false; R.shadowMap.enabled = false; S.traverse(m => { if (m.isMesh) { m.receiveShadow = false; for (const x of [].concat(m.material)) x.needsUpdate = true } })
  }
  // Moving things cast a flattened copy of themselves, as the lamp would project it onto the cloth
  const LAMP = [-5, 34, 7], casts = []; function caster(geo, of) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .4, depthWrite: false, fog: false, toneMapped: false })); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 0; S.add(m); casts.push([m, of]) }
  let flat; function cast() { if (!flat) { const [x, y, z] = LAMP, g = .014, k = y - g; flat = new THREE.Matrix4().set(k, -x, 0, x * g, 0, k - y, 0, y * g, 0, -z, k, z * g, 0, -1, 0, g + k) } for (const [m, o] of casts) { m.visible = o.visible; if (!o.visible) continue; o.updateMatrixWorld(true); m.matrix.multiplyMatrices(flat, o.matrixWorld); m.matrixWorldNeedsUpdate = true } }
  // Steady camera: keep the finished table as a picture and redraw only what moves on top of it
  let plate = null, plateOk = false, noPlate = false; const solid = [];
  function layered() {
    const k = R.getPixelRatio(), el = R.domElement, w = el.width, hh = el.height, moving = new Set([...dice, cane, chips, fly, marks, rack, puck, ...casts.map(c => c[0])]), all = S.children.filter(o => !o.isLight && o.visible), dyn = all.filter(o => moving.has(o)), fixed = all.filter(o => !moving.has(o)), bg = S.background;
    if (!plate) { plate = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), t: { value: null }, depth: new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }) }; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: plate.t }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb, 1.); }' })); q.frustumCulled = false; plate.scene.add(q) }
    if (!plateOk || plate.w !== w || plate.h !== hh) { dyn.forEach(o => o.visible = false); R.render(S, cam); dyn.forEach(o => o.visible = true); if (plate.w !== w || plate.h !== hh) { if (plate.t.value) plate.t.value.dispose(); const t = plate.t.value = new THREE.DataTexture(new Uint8Array(w * hh * 3), w, hh, THREE.RGBFormat); t.unpackAlignment = 1; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; plate.w = w; plate.h = hh } const gl = R.getContext(), first = !plate.seen; if (first) while (gl.getError()); R.copyFramebufferToTexture(new THREE.Vector2(0, 0), plate.t.value); if (first && gl.getError()) { noPlate = true; return R.render(S, cam) } plate.seen = plateOk = true }
    R.autoClear = false; R.clear(); R.render(plate.scene, plate.cam); R.clearDepth(); S.background = null;
    all.forEach(o => o.visible = solid.includes(o)); S.overrideMaterial = plate.depth; R.render(S, cam); S.overrideMaterial = null; fixed.forEach(o => o.visible = false); dyn.forEach(o => o.visible = true); R.render(S, cam); fixed.forEach(o => o.visible = true); S.background = bg; R.autoClear = true
  }
  // Moving water: about 30 frames a second, only while the table is on screen and nothing else is drawing
  let tideAt = 0, touched = 0; document.addEventListener('pointerdown', () => touched = performance.now(), true);
  function tide(now) {
    const on = TH.flow && ready && SEA.rt && !still && !busy && !document.hidden && document.body.dataset.tab === 'play' && now - touched < 30000; setTimeout(() => requestAnimationFrame(tide), on ? 70 : 400);
    const dt = now - tideAt; tideAt = now; if (!on) return; seaStep(Math.min(.12, dt / 1000) * .294); if (!fly.children.length) draw()
  }
  function dress() { // print the cloth in the chosen colorway
    TH = THEMES[thm()] || THEMES.green; SER = retro() ? 'PixC,monospace' : SER0; NUM = retro() ? 'PixC,monospace' : NUM0; SEA.uSea.value = TH.sea ? 1 : 0; if (TH.sea && R && !SEA.rt) seaInit(); if (!felt.length) return; const set = (m, t) => { if (m.map) m.map.dispose(); m.map = t; m.needsUpdate = true }, L = tex(layout());
    set(felt[0].material, L); felt[1].material.map = L; felt[1].material.needsUpdate = true; set(felt[2].material, tex(middle())); set(wall.material, tex(rubber(), 1.5, 1.5))
  }
  // Chip sets: [value, body, ink, edge-spot colour]. 'match' picks bodies that stand out on each felt.
  const BASE = { 1: ['#ece8dc', '#3c6fb5'], 5: ['#c01f2b'], 10: ['#2268b8'], 25: ['#15803f'], 100: ['#17171c'], 500: ['#6d2f96'] };
  const ONFELT = {
    green: { 25: ['#0a3a22', '#ffd94a'], 10: ['#1d58c8'] }, blue: { 1: ['#fffaf0', '#c01f2b'], 10: ['#ea7f17'], 25: ['#0c5a2c'], 100: ['#121216', '#ffd94a'] }, black: { 10: ['#2f86e0'], 25: ['#1d9a4f'], 100: ['#646a76', '#ffd94a'], 500: ['#9a4fd0'] },
    navy: { 10: ['#f2a51a', '#24306a'], 25: ['#1d9a4f'], 100: ['#0a0a0d', '#ffd94a'], 500: ['#b455d6'] }, ocean: { 10: ['#ea7f17'], 25: ['#1d9a4f'], 100: ['#0a0a0d', '#ffd94a'], 500: ['#b455d6'] }, purple: { 10: ['#35a3e6'], 25: ['#1d9a4f'], 100: ['#0c0b10', '#ffd94a'], 500: ['#e3579d'] }, grey: { 1: ['#ffffff', '#c01f2b'], 10: ['#1f6fd0'], 100: ['#101013', '#ffd94a'], 500: ['#7a1fb0'] }
  };
  const SETS = {
    heritage: { cut: 'triple', 1: ['#efe4c8', '#8a5a2b'], 5: ['#a8372b'], 10: ['#d09a2c', '#4a2c10'], 25: ['#4c7a58'], 100: ['#2d2c31', '#d9b25f'], 500: ['#7b3a5e'] },
    neon: { cut: 'block', 1: ['#f5f7fa', '#ff2e7e'], 5: ['#ff2740', '#fff'], 10: ['#ff9a14', '#27104a'], 25: ['#0fc873', '#08301f'], 100: ['#131318', '#22e0ff'], 500: ['#a92cff', '#ffe14a'] },
    retro: { cut: 'block', 1: ['#ffffff', '#2288cc'], 5: ['#ff4444', '#ffffff'], 10: ['#2288cc', '#ffffff'], 25: ['#44cc44', '#1a0a2e'], 100: ['#1a0a2e', '#ffdd00'], 500: ['#8860b0', '#ffdd00'] },
    royale: { cut: 'royal', 1: ['#f7f0dc', '#b98a2c'], 5: ['#8f0f22', '#e3b552'], 10: ['#0e5f80', '#e3b552'], 25: ['#0d5c36', '#e3b552'], 100: ['#141216', '#e3b552'], 500: ['#4b1f78', '#e3b552'] }
  };
  let CUT = 'classic'; const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), gap = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])), blend = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
  const spots = () => { const L = []; if (CUT === 'triple') { for (let k = 0; k < 4; k++) for (const j of [-1, 0, 1]) L.push([k * Math.PI / 2 + j * .2, .062]) } else { const [n, w] = { classic: [8, .135], block: [6, .27], royal: [12, .075] }[CUT]; for (let k = 0; k < n; k++) L.push([k * 2 * Math.PI / n, w]) } return L };
  function restyle() {
    const set = retro() ? SETS.retro : SETS[look2.chips], cloth = TH.box || TH.felt; CUT = set ? set.cut : 'classic';
    DEN = [1, 5, 10, 25, 100, 500].map(v => { let [c, sp] = (set || { ...BASE, ...(look2.chips === 'match' ? ONFELT[theme === 'tide' ? 'ocean' : theme] : {}) })[v]; if (set && gap(c, cloth) < 62) { const a = blend(c, '#ffffff', .3), b = blend(c, '#000000', .55); c = gap(a, cloth) > gap(b, cloth) ? a : b } return [v, c, '#fff', sp || '#f4ecdb'] });
    for (const o of [tops, sides, edges]) for (const k in o) { o[k].map.dispose(); o[k].dispose(); delete o[k] }
    for (const b of $('pchips').children) b.style.backgroundImage = `url(${chipTop(+b.dataset.v, b.dataset.v).toDataURL()})`
  }
  function chipTop(den, label) { // retro: the chip as 24 by 24 pixel art, its value written in the pixel font over it
    if (!retro()) return chipTop0(den, label); const c = pixelate(chipTop0(den, ''), 32), g = c.getContext('2d'), t = String(label);
    g.fillStyle = g.strokeStyle = '#1a0a2e'; g.lineWidth = t.length < 3 ? 5 : 3; g.lineJoin = 'miter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${t.length < 3 ? 118 : t.length < 4 ? 80 : 62}px PixC,monospace`; /* 3 and 4 digits: a size smaller and a thinner outline, so they don't crowd the inlay */ g.strokeText(t, 96, 102); g.fillText(t, 96, 102); return c }
  function pixelate(c, n) { const [a, g] = cv(n, n); g.drawImage(c, 0, 0, n, n); const [b, h] = cv(c.width, c.height); h.imageSmoothingEnabled = false; h.drawImage(a, 0, 0, c.width, c.height); return b }
  function chipTop0(den, label) {
    const [, col, , alt] = DEN.find(d => d[0] === den), [c, g] = cv(192, 192), ring = (q, w, k) => { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke() }; g.translate(96, 96); g.fillStyle = col; g.beginPath(); g.arc(0, 0, 96, 0, 7); g.fill();
    g.fillStyle = alt; for (const [a, w] of spots()) { g.beginPath(); g.arc(0, 0, 97, a - w, a + w); g.arc(0, 0, 73, a + w * .9, a - w * .9, true); g.fill() }
    if (CUT === 'royal') { ring(70, 5, '#e3b552'); ring(93, 3, '#e3b552') } else { ring(72, 2, 'rgba(0,0,0,.35)'); ring(74, 1.5, 'rgba(255,255,255,.35)') } ring(95, 2.5, 'rgba(255,255,255,.5)');
    g.fillStyle = CUT === 'royal' ? '#fffaf0' : '#f9f4e6'; g.beginPath(); g.arc(0, 0, 64, 0, 7); g.fill(); ring(58, CUT === 'block' ? 7 : 4, gap(col, '#f9f4e6') < 90 ? alt : col);
    g.fillStyle = '#17120e'; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = String(label); g.font = `700 ${t.length < 3 ? 80 : t.length < 4 ? 60 : 46}px Barlow,Arial,sans-serif`; const m = g.measureText(t); g.fillText(t, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 || 5);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.05)`; g.fillRect(Math.random() * 192 - 96, Math.random() * 192 - 96, 2, 2) } return c;
  }
  // Carpets: original patterns in the spirit of Strip casino floors, drawn to tile
  const FLOORS = {
    retro: ['#1a0a2e', (g, A) => { for (const [x, y] of [[0, 0], [256, 256]]) A(x, y, () => { g.fillStyle = '#2e1044'; g.fillRect(-128, -128, 256, 256); g.fillStyle = '#3c2060'; for (const [i, j] of [[-96, -96], [32, 32]]) g.fillRect(i, j, 64, 64) }) }],
    damask: ['#2b0b13', (g, A) => { for (const [x, y] of [[0, 0], [256, 256]]) A(x, y, () => rose(g, 178, '#5c1526', '#a87a34', 8)); for (const [x, y] of [[256, 0], [0, 256]]) A(x, y, () => rose(g, 84, '#1d2746', '#8a642c', 6)) }, .34],
    navy: ['#030a24', (g, A) => { for (const [x, y] of [[0, 0], [256, 0], [128, 128], [384, 128], [0, 256], [256, 256], [128, 384], [384, 384]]) A(x, y, () => { g.strokeStyle = '#10265c'; g.lineWidth = 3; for (const q of [1, .72]) { g.beginPath(); g.moveTo(0, -128 * q); g.bezierCurveTo(20 * q, -70 * q, 128 * q, -70 * q, 128 * q, 0); g.bezierCurveTo(128 * q, 70 * q, 20 * q, 70 * q, 0, 128 * q); g.bezierCurveTo(-20 * q, 70 * q, -128 * q, 70 * q, -128 * q, 0); g.bezierCurveTo(-128 * q, -70 * q, -20 * q, -70 * q, 0, -128 * q); g.stroke() } rose(g, 46, '#0a1b48', '#16326f', 6) }) }],
    onyx: ['#040405', (g, A) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) A(x * 128 + (y % 2) * 64, y * 64, () => { for (const [q, c, w] of [[60, '#1c1c20', 4], [42, '#5c0c16', 3], [22, '#18181c', 4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, -q); g.lineTo(q, 0); g.lineTo(0, q); g.lineTo(-q, 0); g.closePath(); g.stroke() } star(g, 4, 9, 3, '#741220') }) }],
    plum: ['#0e0220', (g, A) => { const leaf = (q, a) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(q * .5, -q * .4, q * .9, -q * .2, q, 0); g.bezierCurveTo(q * .8, q * .12, q * .4, q * .2, 0, 0); g.fillStyle = '#210d38'; g.fill(); g.strokeStyle = '#3c2358'; g.lineWidth = 3; g.stroke(); g.restore() }; for (const [x, y, m] of [[0, 0, 1], [256, 256, -1]]) A(x, y, () => { for (let k = 0; k < 8; k++) leaf(k % 2 ? 104 : 168, k * Math.PI / 4 + m * .12); g.strokeStyle = '#2a1642'; g.lineWidth = 4; for (const q of [30, 186]) { g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke() } star(g, 8, 20, 9, '#4e3270') }) }]
  };
  function rose(g, R0, c1, c2, n) { for (let k = 0; k < n; k++) { g.save(); g.rotate(k * 2 * Math.PI / n); g.beginPath(); g.moveTo(0, -R0 * .22); g.bezierCurveTo(R0 * .34, -R0 * .45, R0 * .24, -R0 * .85, 0, -R0); g.bezierCurveTo(-R0 * .24, -R0 * .85, -R0 * .34, -R0 * .45, 0, -R0 * .22); g.fillStyle = c1; g.fill(); g.strokeStyle = c2; g.lineWidth = Math.max(2, R0 * .03); g.stroke(); g.beginPath(); g.moveTo(0, -R0 * .3); g.lineTo(0, -R0 * .8); g.stroke(); g.restore() } g.beginPath(); g.arc(0, 0, R0 * .16, 0, 7); g.fillStyle = c2; g.fill() }
  function bloom(g, q, c, seed) { for (const [k, n, a] of [[1, 9, 1], [.72, 8, .8], [.44, 6, .6]]) { for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 2 * Math.PI / n + seed + k); g.beginPath(); g.ellipse(q * k * .56, 0, q * k * .46, q * k * .27, 0, 0, 7); g.fillStyle = blend(c, '#6b1020', 1 - a); g.fill(); g.strokeStyle = blend(c, '#4a0c18', .6); g.lineWidth = 2; g.stroke(); g.restore() } } g.beginPath(); g.arc(0, 0, q * .15, 0, 7); g.fillStyle = '#f4d36a'; g.fill() }
  function star(g, n, R1, R2, c) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i & 1 ? R2 : R1; g.lineTo(Math.cos(a) * q, Math.sin(a) * q) } g.closePath(); g.fillStyle = c; g.fill() }
  function floorCanvas(name) {
    const [c, g] = cv(512, 512), [bg, fn] = FLOORS[name] || FLOORS.damask; g.fillStyle = bg; g.fillRect(0, 0, 512, 512); fn(g, (x, y, f) => { for (const a of [-512, 0, 512]) for (const b of [-512, 0, 512]) { if (Math.abs(x + a - 256) > 520 || Math.abs(y + b - 256) > 520) continue; g.save(); g.translate(x + a, y + b); f(); g.restore() } });
    if (FLOORS[name] && FLOORS[name][2]) { g.fillStyle = `rgba(${FLOORS[name][3] || '14,6,14'},${FLOORS[name][2]})`; g.fillRect(0, 0, 512, 512) } // dimmed to sit quietly under the table
    for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(${Math.random() < .6 ? '0,0,0' : '255,225,190'},${name === 'damask' ? .07 : .04})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 1) } return c
  }
  const carpet = () => { if (!floorM) return; if (floorM.map) floorM.map.dispose(); floorM.map = tex(floorCanvas(retro() ? 'retro' : look2.floor), 15, 15); floorM.needsUpdate = true };
  // Dice: [body, inside, glow, pips, frosted]
  const DICE = { retro: ['#ff2a55', '#b0103a', '#ff1a4a', '#ffffff'], ruby: ['#a3080d', '#6a0206', '#2a0002'], black: ['#141417', '#0a0a0c', '#000000', '#ffffff', 0, 1], sapphire: ['#1747c9', '#0c2a86', '#071a4a'], emerald: ['#0b8f4a', '#066133', '#03331b'], amber: ['#f08a00', '#9a4a00', '#4a2000'], violet: ['#7427b8', '#4a1580', '#250a42'], smoke: ['#26262c', '#101014', '#08080a'], ivory: ['#f4ead2', '#d8c9a4', '#2a2418', '#1b1512', 1], frost: ['#d9403a', '#a82a28', '#3a0c0c', '#ffffff', 1] };
  function paintDice() { if (!dieM) return; const [a, b, e, p, f, solid] = (retro() ? DICE.retro : DICE[look2.dice]) || DICE.ruby, o = dieM.outer, n = dieM.inner; o.color.set(a).convertSRGBToLinear(); n.color.set(b).convertSRGBToLinear(); o.emissive.set(e).convertSRGBToLinear(); o.roughness = f ? .6 : .05; o.clearcoat = f ? .1 : solid ? .35 : look2.dice === 'ruby' ? .55 : 1; o.envMapIntensity = n.envMapIntensity = solid ? .16 : look2.dice === 'ruby' ? .28 : .42; o.opacity = solid || look2.dice === 'ivory' ? 1 : f ? .94 : look2.dice === 'smoke' ? .9 : look2.dice === 'ruby' ? .88 : .84; dieM.dot.color.set(p || '#fffdf8').convertSRGBToLinear(); dieM.dot.emissive.set(p ? '#000' : '#55504a'); if (p === '#ffffff') dieM.dot.emissive.set('#55504a'); const r8 = retro(); if (r8) { o.emissive.set('#ff1a4a').convertSRGBToLinear(); o.emissiveIntensity = .32; o.opacity = .92; dieM.dot.emissive.set('#ffffff') } else o.emissiveIntensity = 1;
    for (const D of dice) { const u = D.userData; if (u.pm) u.pm.geometry = r8 ? u.sq : u.rd; if (u.halo) u.halo.visible = r8 } /* retro: square pips and a neon halo */ for (const m of [o, n, dieM.dot]) m.needsUpdate = true }

  /* ---------- scene ---------- */
  let R, S, cam, ray, wall, floorM, floorMesh, dieM, felt = [], dice = [], chips, fly, marks, placard, puck, rack, cane, fit, pend = null, flying = 0, alive = false, tw = [], ready = false;
  const H = 13.5, Z0 = 2.7, DS = .84, HOME = [[-.46, 12.8], [.46, 12.8]];
  const tex = (c, rx, ry) => { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = R ? R.capabilities.getMaxAnisotropy() : 8; if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry) } return t };
  const DIR = () => [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)], FV = [3, 4, 1, 6, 2, 5];
  const UP = v => new THREE.Quaternion().setFromUnitVectors(DIR()[FV.indexOf(v)], new THREE.Vector3(0, 1, 0));
  function rr(x, z, r) { const p = new THREE.Shape(); p.moveTo(-x + r, -z); p.lineTo(x - r, -z); p.absarc(x - r, -z + r, r, -Math.PI / 2, 0); p.lineTo(x, z - r); p.absarc(x - r, z - r, r, 0, Math.PI / 2); p.lineTo(-x + r, z); p.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); p.lineTo(-x, -z + r); p.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5); return p }
  function ring(x, z, r, w, y, h, mat, bevel) {
    const o = rr(x + w, z + w, r + w); o.holes.push(rr(x, z, r)); const g = new THREE.ExtrudeGeometry(o, { depth: h, curveSegments: 14, bevelEnabled: !!bevel, bevelSize: bevel || 0, bevelThickness: bevel || 0, bevelSegments: 5 });
    const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.castShadow = m.receiveShadow = true; S.add(m); return m
  }
  function build() {
    const el = $('cv'); R = new THREE.WebGLRenderer({ canvas: el, antialias: (devicePixelRatio || 1) < 2.5, powerPreference: 'high-performance' }); /* on 3x phone screens the pixels are fine enough that 4x multisampling only costs frame rate */ R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.LinearToneMapping; R.toneMappingExposure = .74; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    S = new THREE.Scene(); S.background = new THREE.Color('#160b0d'); S.fog = new THREE.Fog('#160b0d', 45, 95); cam = new THREE.PerspectiveCamera(38, 1, .1, 200); ray = new THREE.Raycaster();
    // soft box lights reflected in the dice, chips and lacquer
    const es = new THREE.Scene(), em = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }), panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), em(c, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m) };
    es.add(new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), new THREE.MeshBasicMaterial({ color: '#150c08', side: THREE.BackSide }))); for (const x of [-9, 0, 9]) panel(5, 14, x, 11, 0, '#ffe9c4', 2.1); panel(18, 4, 0, 4, -18, '#ffb45c', 1); panel(10, 5, -18, 3, 2, '#ff6f5c', .6); panel(10, 5, 18, 3, 2, '#7fb4ff', .6); panel(16, 5, 0, 6, 18, '#fff0d8', .8);
    const pg = new THREE.PMREMGenerator(R); S.environment = pg.fromScene(es, .03).texture; pg.dispose();
    S.add(new THREE.HemisphereLight('#fff1d8', '#4a2c22', .5));
    const sp = new THREE.SpotLight('#ffedcc', 1.35, 90, .6, .75, 0); sp.position.set(-5, 34, 7); sp.target.position.set(0, 0, 0); sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.camera.near = 10; sp.shadow.camera.far = 60; sp.shadow.bias = -.0006; S.add(sp, sp.target);
    // felt
    const mk = (c, w, h, z, flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), baked(new THREE.MeshBasicMaterial(), LITE.felt, [10, 27], true)); m.rotation.set(-Math.PI / 2, 0, flip ? Math.PI : 0); m.position.z = z; m.receiveShadow = true; S.add(m); felt.push(m) };
    mk(0, 10, 10.8, Z0 + 5.4); mk(0, 10, 10.8, -Z0 - 5.4, true); mk(0, 10, Z0 * 2, 0);
    // rubber diamond wall, lacquered mahogany rail with chip grooves, brass trim, padded leather
    wall = ring(5, H, 1.2, .3, 0, 1.5, new THREE.MeshPhongMaterial({ specular: '#161616', shininess: 12 })); dress();
    const [wc, wg] = cv(1024, 1024); wg.fillStyle = '#5a2310'; wg.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 1500; i++) { wg.strokeStyle = Math.random() < .55 ? `rgba(28,8,2,${.1 + Math.random() * .25})` : `rgba(186,92,40,${.05 + Math.random() * .13})`; wg.lineWidth = .6 + Math.random() * 2.4; const x = Math.random() * 1024, w = 18 * Math.random(); wg.beginPath(); wg.moveTo(x, 0); wg.bezierCurveTo(x + w, 340, x - w, 680, x, 1024); wg.stroke() }
    const lac = k => new THREE.MeshStandardMaterial({ map: tex(wc, k, k), roughness: .3 }), brass = new THREE.MeshStandardMaterial({ color: '#c9973f', metalness: 1, roughness: .24 }), slot = new THREE.MeshStandardMaterial({ color: '#170703', roughness: .9, envMapIntensity: .2 });
    ring(5.25, H + .25, 1.4, 1.0, 1.45, .16, lac(.11), .05); for (const g of [.14, .56]) ring(5.25 + g, H + .25 + g, 1.4 + g, .32, 1.655, .012, slot); ring(6.22, H + 1.22, 2.3, .07, 1.5, .2, brass);
    const [hc, hg] = cv(256, 256); hg.fillStyle = '#808080'; hg.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { hg.strokeStyle = Math.random() < .5 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.28)'; hg.beginPath(); hg.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, Math.random() * 6, Math.random() * 6 + 2); hg.stroke() } const ht = tex(hc, .7, .7); ht.encoding = THREE.LinearEncoding;
    ring(6.5, H + 1.5, 2.5, .62, 1.15, .4, new THREE.MeshPhongMaterial({ color: '#2f130d', specular: '#1c1512', shininess: 14, bumpMap: ht, bumpScale: .03 }), .2); ring(6.1, H + 1.1, 2, .7, -4.6, 5.6, new THREE.MeshPhongMaterial({ map: tex(wc, .09, .09), specular: '#1a100a', shininess: 20 })); S.children.forEach(o => { if (o.geometry && o.geometry.type === 'ExtrudeGeometry') solid.push(o) });
    // casino carpet: a dark damask, woven and softly lit
    floorM = baked(new THREE.MeshBasicMaterial(), LITE.floor, [90, 90]); const fl = floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorM); fl.rotation.x = -Math.PI / 2; fl.position.y = -4.6; fl.receiveShadow = true; S.add(fl); carpet();
    buildSlots();
    const [bc, bg] = cv(64, 64), rg = bg.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(255,226,160,1)'); rg.addColorStop(.6, 'rgba(255,190,90,.5)'); rg.addColorStop(1, 'rgba(255,170,60,0)'); bg.fillStyle = rg; bg.fillRect(0, 0, 64, 64); const bm = new THREE.SpriteMaterial({ map: tex(bc), transparent: true, depthWrite: false, fog: false, opacity: .85 });
    { const v = []; for (let i = 0; i < 46; i++) v.push((i - 23) * 2.3, 6 + (i % 3) * 3.4 + Math.random(), -42); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); S.add(new THREE.Points(g, new THREE.PointsMaterial({ map: bm.map, size: 1.4, transparent: true, depthWrite: false, fog: false, opacity: .85 }))) }
    // dice: clear red acetate, sharp edges, flush white pips you can see through the body
    const acet = (o, x) => new THREE.MeshPhysicalMaterial(Object.assign({ color: '#dc0808', transparent: true, opacity: o, roughness: .06, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .42 }, x)), inner = acet(.8, { side: THREE.BackSide, color: '#8d0712', depthWrite: false }), outer = acet(.86, { emissive: '#4c0309' }), dot = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: .35, side: THREE.DoubleSide, emissive: '#55504a' });
    dieM = { inner, outer, dot }; paintDice();
    for (let i = 0; i < 2; i++) { // crisp edges with a fine polished bevel
      const g = new THREE.BoxGeometry(DS, DS, DS, 8, 8, 8), p = g.attributes.position, nn = g.attributes.normal, h = DS / 2, r = .042, grid = [-h, -h + r * .35, -h + r, -h / 2, 0, h / 2, h - r, h - r * .35, h], G1 = c => grid[Math.round((c + h) / DS * 8)], v = new THREE.Vector3(), q = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.set(G1(v.x), G1(v.y), G1(v.z)); q.copy(v).clampScalar(-h + r, h - r); v.sub(q).normalize(); nn.setXYZ(k, v.x, v.y, v.z); p.setXYZ(k, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r) }
      const D = new THREE.Group(), a = new THREE.Mesh(g, inner), b = new THREE.Mesh(g, outer); b.castShadow = true; a.renderOrder = 1; b.renderOrder = 3; D.add(a, b);
      const pv = [], pn = [], a0 = new THREE.Vector3(), zq = new THREE.Quaternion(); DIR().forEach((d, f) => { zq.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); for (const n of PIP[FV[f]]) { const cx = (n % 3 - 1) * .225, cy = ((n / 3 | 0) - 1) * .225; for (let k = 0; k < 22; k++) for (const [u, v] of [[0, 0], [Math.cos(k * .2856), Math.sin(k * .2856)], [Math.cos((k + 1) * .2856), Math.sin((k + 1) * .2856)]]) { a0.set(cx + u * .083, cy + v * .083, h + .002).applyQuaternion(zq); pv.push(a0.x, a0.y, a0.z); pn.push(d.x, d.y, d.z) } } });
      const pg2 = new THREE.BufferGeometry(); pg2.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3)); pg2.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); const pm = new THREE.Mesh(pg2, dot); pm.renderOrder = 2; D.add(pm); S.add(D); dice.push(D)
      { const sv = [], sn = []; DIR().forEach((d, f) => { zq.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); for (const n of PIP[FV[f]]) { const cx = (n % 3 - 1) * .225, cy = ((n / 3 | 0) - 1) * .225, e = .072; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { a0.set(cx + u * e, cy + v * e, h + .002).applyQuaternion(zq); sv.push(a0.x, a0.y, a0.z); sn.push(d.x, d.y, d.z) } } }); // square pips for retro
        const sq = new THREE.BufferGeometry(); sq.setAttribute('position', new THREE.Float32BufferAttribute(sv, 3)); sq.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
        const [hc, hg] = cv(128, 128), gr = hg.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(255,40,90,.3)'); gr.addColorStop(.45, 'rgba(255,30,80,.1)'); gr.addColorStop(1, 'rgba(255,30,80,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, 128, 128);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.set(DS * 2.6, DS * 2.6, 1); halo.renderOrder = 4; halo.visible = false; D.add(halo);
        D.userData = { pm, rd: pg2, sq, halo } }
    }
    chips = new THREE.Group(); rack = new THREE.Group(); fly = new THREE.Group(); marks = new THREE.Group(); S.add(chips, rack, fly, marks);
    // digital limit sign: a glass monitor with a lit green edge, on an arm built into the rail
    { const G = new THREE.Group(), black = new THREE.MeshPhysicalMaterial({ color: '#060607', roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }), slab = (w, hh, q, d, m, z) => { const a = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w, hh, q), { depth: d, bevelEnabled: false, curveSegments: 10 }), m); a.position.z = z; G.add(a); return a };
      slab(2.16, 1.5, .16, .16, black, -.2).castShadow = true; slab(2.2, 1.54, .19, .05, new THREE.MeshBasicMaterial({ color: new THREE.Color('#2fe39a').convertSRGBToLinear(), toneMapped: false }), -.06); slab(2.155, 1.495, .155, .02, new THREE.MeshBasicMaterial({ color: '#010102' }), -.01);
      placard = new THREE.Mesh(new THREE.PlaneGeometry(3.96, 2.66), new THREE.MeshBasicMaterial({ toneMapped: false })); placard.position.z = .016; G.add(placard); G.scale.setScalar(.93); G.position.set(6.45, 4.8, -3.35); G.rotation.set(-.6, -.16, 0, 'YXZ'); S.add(G);
      const V = (x, y, z) => new THREE.Vector3(x, y, z), arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(5.75, 1.35, -3.9), V(5.75, 2.1, -3.9), V(5.8, 2.8, -3.88), V(6.2, 3.6, -3.78), V(6.43, 4.3, -3.62), V(6.45, 4.85, -3.5)]), 60, .15, 18), black); arm.castShadow = true; S.add(arm) } // rises straight out of the wood rail
    const pt = on => { const [c, g] = cv(128, 128); g.fillStyle = on ? '#fff' : '#15151a'; g.beginPath(); g.arc(64, 64, 64, 0, 7); g.fill(); g.strokeStyle = on ? '#15151a' : '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.fillStyle = on ? '#15151a' : '#fff'; g.font = '700 48px Barlow,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(on ? 'ON' : 'OFF', 64, 68); return new THREE.MeshStandardMaterial({ map: tex(c), roughness: .4 }) };
    const side = c => new THREE.MeshStandardMaterial({ color: c, roughness: .4 }); puck = new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .16, 36), [side('#fff'), pt(true), side('#fff')]); puck.castShadow = true; puck.userData = { on: puck.material, off: [side('#15151a'), pt(false), side('#15151a')] }; S.add(puck);
    // the stickman's cane: one piece of rattan, a long tapered shaft flowing into a hooked end
    const P3 = (x, y, z) => new THREE.Vector3(x, y, z), path = [P3(1, .09, .4), P3(1.04, .09, .12), P3(.99, .09, -.2), P3(.8, .09, -.44), P3(.48, .09, -.54), P3(0, .09, -.55), P3(-.6, .1, -.55), P3(-1.2, .18, -.55), P3(-2, .52, -.55), P3(-3, 1.1, -.55)]; for (let k = 1; k < 8; k++) path.push(P3(-3 - k * 1.8, 1.1 + k * 1.08, -.55));
    const cu = new THREE.CatmullRomCurve3(path, false, 'centripetal'), SEG = 260, cg = new THREE.TubeGeometry(cu, SEG, 1, 12), cp = cg.attributes.position, cr = cg.attributes.normal, len = cu.getLength();
    for (let i = 0; i <= SEG; i++) { const c = cu.getPointAt(i / SEG), d = i / SEG * len, node = d > 4.4 ? Math.max(0, 1 - Math.abs(((d - 4.4) % 1.9) - .95) / .09) : 0, w = (.058 + .05 * Math.min(1, d / 14)) * (1 + .14 * node) * Math.min(1, .55 + d * 4); for (let k = 0; k <= 12; k++) { const j = i * 13 + k; cp.setXYZ(j, c.x + cr.getX(j) * w, c.y + cr.getY(j) * w, c.z + cr.getZ(j) * w) } }
    const [cc, kg] = cv(2048, 32); const kgr = kg.createLinearGradient(0, 0, 2048, 0); kgr.addColorStop(0, '#8a5320'); kgr.addColorStop(.25, '#c98f46'); kgr.addColorStop(1, '#dcae68'); kg.fillStyle = kgr; kg.fillRect(0, 0, 2048, 32); for (let i = 0; i < 900; i++) { kg.fillStyle = `rgba(70,32,6,${Math.random() * .2})`; kg.fillRect(Math.random() * 2048, Math.random() * 32, 20 + Math.random() * 90, 1) } for (let d = 5.35; d < len; d += 1.9) { kg.fillStyle = 'rgba(60,26,6,.75)'; kg.fillRect(d / len * 2048 - 3, 0, 6, 32) }
    cane = new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ map: tex(cc), roughness: .35, clearcoat: .7, clearcoatRoughness: .2 })); cane.castShadow = true; cane.visible = false; S.add(cane);
    dice.forEach(d => caster(d.children[1].geometry, d)); caster(cane.geometry, cane); bake(sp);
    ready = true; requestAnimationFrame(tide); setTimeout(twinkle, 1000); try { document.fonts.load("40px 'Alfa Slab One'").then(() => { if (!retro()) { buildSlots(); draw() } }) } catch (e) { } homeDice(); size(); refresh(); cane.visible = true; R.compile(S, cam); cane.visible = false;
  }
  // How you set the dice before a throw. Only for show: throwDice draws the roll without looking at it
  let posed = null;  const faceUp = q => { let b = 0, m = -2; DIR().forEach((d, i) => { const y = d.applyQuaternion(q).y; if (y > m) { m = y; b = i } }); return FV[b] };
  function setDice(faces, quick) { // ease from wherever the dice are to their spots, showing these numbers
    posed = faces; const from = dice.map(d => [d.position.clone(), d.quaternion.clone()]); homeDice(); if (still) return draw(); const to = dice.map(d => [d.position.clone(), d.quaternion.clone()]), t0 = performance.now(), T = quick ? 170 : 240, me = setDice.n = (setDice.n || 0) + 1;
    const put = k => dice.forEach((d, i) => { d.position.lerpVectors(from[i][0], to[i][0], k); d.position.y += Math.sin(k * Math.PI) * (from[i][1].angleTo(to[i][1]) > .3 ? .45 : 0); d.quaternion.copy(from[i][1]).slerp(to[i][1], k) }); put(0);
    const step = now => { if (busy || me !== setDice.n) return; const u = Math.min(1, Math.max(0, (now - t0) / T)); put(1 - (1 - u) ** 3); draw(); if (u < 1) requestAnimationFrame(step); else if (look2.sfx === 'old') tick(0, .1, 2300); else real('shake', 0, .12) }; requestAnimationFrame(step)
  }
  function homeDice() { dice.forEach((d, i) => { d.position.set(HOME[i][0], DS / 2, HOME[i][1]); d.quaternion.copy(UP((posed || vals)[i])); d.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i ? -.2 : .25)) }) }
  // Full screen sharpness while the table is still; fewer pixels while things move, fewer again if the phone can't keep up
  let quick = 3, moving = false; try { quick = +localStorage.getItem('craps-q3') || 3 } catch (e) { }
  const ratio = () => (() => { const top = devicePixelRatio || 1; return look2.gfx === 'sharp' ? Math.min(top, 3) : look2.gfx === 'smooth' ? Math.min(top, moving ? 1.25 : 2) : Math.min(top, moving ? quick : 3) })();
  function motion(on) { if (moving === on || !ready) return; moving = on; const k = ratio(); if (Math.abs(R.getPixelRatio() - k) > .01) { R.setPixelRatio(k); draw() } }
  function pace(L) { if (look2.gfx !== 'auto' || L.length < 30 || quick <= 1.5) return; const late = L.slice(4).filter(d => d > 21).length / (L.length - 4); if (late > .3) { quick -= late > .6 ? .5 : .25; try { localStorage.setItem('craps-q3', quick) } catch (e) { } } }
  const slots = []; let slotKit = null, slotFast = 0; // the machines across the room (slots.js): from straight above you'd only see their lids
  function buildSlots() {
    if (slotKit) slotKit.dispose(); if (!window.SLOTS) return;
    slotKit = SLOTS.build(THREE, { aniso: R.capabilities.getMaxAnisotropy(), retro: retro(), logo: retro() ? 'PixC,monospace' : "'Alfa Slab One',Georgia,serif", text: retro() ? 'PixC,monospace' : 'Barlow,Arial,sans-serif' });
    S.add(slotKit.group); slots.length = 0; slots.push(slotKit.group); slotKit.group.visible = look2.cam !== 'whole'; slotKit.textures.forEach(t => R.initTexture(t)); try { R.compile(S, cam) } catch (e) { } // upload now, not mid-throw
  }
  // Keep the machines' lights chasing while they're on screen: a few frames a second, smooth while a reel spins.
  // It stops two minutes after your last touch, and whenever the dice are moving (the game draws every frame then anyway).
  const slotBox = new THREE.Box3(new THREE.Vector3(-26, -4.6, -33.2), new THREE.Vector3(26, 7, -30)), frus = new THREE.Frustum(), pv = new THREE.Matrix4();
  const slotsShow = () => { if (!slotKit || !slotKit.group.visible) return false; cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(pv); return frus.intersectsBox(slotBox) };
  function twinkle() {
    const now = performance.now(), on = ready && !busy && !still && !document.hidden && document.body.dataset.tab === 'play' && now - touched < 120000 && slotsShow();
    if (on) draw(); setTimeout(twinkle, on ? (slotFast === 2 ? 45 : 380) : 600);
  }
  function size() {
    if (!ready) return; const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!w || !h) return; const all = look2.cam === 'whole'; R.setPixelRatio(ratio()); const up = all ? $('stage').offsetTop : 0, H2 = h + up; $('play').classList.toggle('whole', all); slots.forEach(o => o.visible = !all); $('cv').style.cssText = all ? `top:${-up}px;height:${H2}px` : ''; R.setSize(w, H2, false); cam.clearViewOffset(); cam.aspect = w / h; cam.fov = all ? 44 : 38; cam.updateProjectionMatrix();
    // 'whole' holds one steady view of both ends; 'follow' frames your half and chases the dice
    const pts = (all ? [[8.5, 5.6, -4], [-5.4, 1.5, -14], [5.4, 1.5, -14], [-5.35, 0, 12.9], [5.35, 0, 12.9], [0, 1.7, 14.15]] : [[-5.1, 0, -2.75], [5.1, 0, -2.75], [-5.2, 0, 13], [5.2, 0, 13], [0, 1.7, 14.15]]).map(p => new THREE.Vector3(...p)), c = cam.clone(), felt4 = (all ? [[-5, -13.5], [5, -13.5], [5, 13.5], [-5, 13.5]] : [[-5, -2.7], [5, -2.7], [5, 13.5], [-5, 13.5]]).map(p => new THREE.Vector3(p[0], 0, p[1]));
    // try several camera tilts and keep the one that makes the felt largest on this screen
    let best, top = 0; for (const tilt of all ? [.45, .55, .65, .75, .85, .95] : [.16, .22, .3, .4, .5]) { const dir = new THREE.Vector3(0, 1, tilt).normalize(); let hit = null; for (let d = 14; d < 120 && !hit; d += .5) for (let z = all ? -5 : 3.5; z < (all ? 9 : 8); z += .35) { const t = new THREE.Vector3(all ? .75 : 0, 0, z); c.position.copy(t).addScaledVector(dir, d); c.lookAt(t); c.updateMatrixWorld(); if (pts.every(p => { const q = p.clone().project(c); return Math.abs(q.x) < 1 && Math.abs(q.y) < .985 })) { hit = { p: c.position.clone(), t }; break } }
      if (hit) { const q = felt4.map(p => p.clone().project(c)), area = Math.abs(q.reduce((a, p, i) => { const n = q[(i + 1) % 4]; return a + p.x * n.y - n.x * p.y }, 0)); if (area > top) { top = area; best = hit } } }
    if (up) cam.setViewOffset(w, h, 0, -up, w, H2); fit = best || fit; if (!busy) { cam.position.copy(fit.p); look.copy(fit.t); cam.lookAt(look) } draw()
  }
  let look; const draw = () => { if (!ready) return; cast(); if (slotKit && slotKit.group.visible) slotFast = slotKit.tick(performance.now()); if ((busy || fly.children.length) && look2.cam === 'whole' && !noPlate) layered(); else { plateOk = false; R.render(S, cam) } };

  /* ---------- chips ---------- */
  const tops = {}, sides = {};
  function stack(total, x, z, small, into = chips) {
    let left = Math.round(total), list = []; for (const [d] of [...DEN].reverse()) while (left >= d && list.length < 9) { list.push(d); left -= d } if (!list.length) list = [1];
    const r = small ? .36 : .45, h = .13, e = .028, g = new THREE.Group(), lab = total >= 10000 ? Math.round(total / 1000) + 'k' : Math.round(total), gk = small ? 's' : 'b', G = shape[gk] = shape[gk] || [new THREE.LatheGeometry([[r - e, 0], [r - e * .3, e * .3], [r, e], [r, h - e], [r - e * .3, h - e * .3], [r - e, h]].map(p => new THREE.Vector2(...p)), 36), new THREE.CircleGeometry(r - e, 36)];
    list.forEach((d, i) => {
      sides[d] = sides[d] || (() => { const [c, q] = cv(512, 32), [, col, , alt] = DEN.find(e => e[0] === d); q.fillStyle = col; q.fillRect(0, 0, 512, 32); q.fillStyle = alt; for (const [a, w] of spots()) { const u = ((a / 6.2832 + 1) % 1) * 512, v = w / 3.1416 * 512; for (const s of [0, 512]) q.fillRect(u - v / 2 + s - (u > 480 ? 512 : 0), 0, v, 32) } q.fillStyle = 'rgba(0,0,0,.3)'; q.fillRect(0, 0, 512, 3); q.fillRect(0, 29, 512, 3); for (let k = 0; k < 700; k++) { q.fillStyle = `rgba(${k & 1 ? '0,0,0' : '255,255,255'},.08)`; q.fillRect(Math.random() * 512, Math.random() * 32, 3, 1) } return new THREE.MeshStandardMaterial({ map: tex(c), roughness: .55, envMapIntensity: .7 }) })();
      const last = i === list.length - 1, key = d + '|' + (last ? lab : d), tm = tops[key] = tops[key] || new THREE.MeshStandardMaterial({ map: tex(chipTop(d, last ? lab : d)), roughness: .48, envMapIntensity: .7 });
      const a = new THREE.Mesh(G[0], sides[d]), b = new THREE.Mesh(G[1], tm), o = last ? 0 : .018; a.position.set(Math.sin(i * 2.4) * o, i * h, Math.cos(i * 2.4) * o); a.rotation.y = i * 1.3; b.rotation.x = -Math.PI / 2; b.position.set(a.position.x, i * h + h + .001, a.position.z); a.castShadow = b.castShadow = true; a.receiveShadow = b.receiveShadow = true; g.add(a, b)
    });
    if (!shape.halo) { const [c, q] = cv(128, 128), a = q.createRadialGradient(64, 64, 30, 64, 64, 64); a.addColorStop(0, 'rgba(0,0,0,.62)'); a.addColorStop(.62, 'rgba(0,0,0,.4)'); a.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = a; q.fillRect(0, 0, 128, 128); shape.halo = [new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false })] }
    const ha = new THREE.Mesh(...shape.halo); ha.scale.setScalar(r); ha.rotation.x = -Math.PI / 2; ha.position.y = .008; g.add(ha);
    g.position.set(x, 0, z); g.userData.h = list.length * h; into.add(g); return g
  }
  const shape = {};
  const at = (cx, cy) => [(cx - 500) / 100, Z0 + cy / 100];
  // where each bet's chips sit: x, z, small
  function where(k) {
    if (SPOT[k]) return k === 'dpo' ? [...at(...SPOT.dpo), 1] : at(...SPOT[k]); const m = /^(pl|cf|co|dcp|dlo)(\d+)$/.exec(k), mid = (x, y) => [(x - 500) / 100, -Z0 + y / 100, 1];
    if (m) { const x = MID(N.indexOf(+m[2])); return m[1] === 'pl' ? at(x, 257) : m[1] === 'cf' ? [...at(x - 32, 62), 1] : m[1] === 'dlo' ? [...at(x + 18, 176), 1] : m[1] === 'co' ? [...at(x - 18, 116), 1] : [...at(x + 34, 122), 1] }
    const c = CELL.find(c => c[0] === k); if (c) return mid(224 + c[1] * 240, 108 + c[2] * 136); return mid(...{ any7: [452, 346], anyc: [940, 346], small: [350, 496], all: [590, 496], tall: [950, 496] }[k])
  }
  const piles = s => { const L = []; for (const k in SPOT) L.push([k, s[k]]); for (const n of N) { L.push(['pl' + n, s.place[n]]); if (s.cp[n]) L.push(['cf' + n, s.cp[n].f], ['co' + n, s.cp[n].o]); L.push(['dcp' + n, s.dcp[n]], ['dlo' + n, s.dlo[n]]) } for (const k in s.props) L.push([k, s.props[k]]); for (const k in s.ats) L.push([k, s.ats[k]]); return L.filter(p => p[1]) };
  const SPOT = { pass: [890, 893], po: [890, 1014], dp: [932, 771], dpo: [860, 771], come: [912, 390], field: [740, 656], dc: [154, 234] };
  const lamp = {}; let signed = '';
  function sign(lim) { // what the monitor shows
    const id = s.min + lim; if (signed === id) return; signed = id; const W = 1056, Q = 710, [c, g] = cv(W, Q), F = 'Arial,Helvetica,sans-serif', t = (v, x, y, z, col, w, wt = 400, al = 'center') => { g.font = `${wt} ${z}px ${F}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(v, x, y, w) };
    const bg = g.createLinearGradient(0, 0, W, Q); bg.addColorStop(0, '#10131f'); bg.addColorStop(.5, '#1a2033'); bg.addColorStop(1, '#0d101b'); g.fillStyle = bg; g.fillRect(0, 0, W, Q);
    t('CRAPS ' + (s.lim === '345' ? '3-4-5X ODDS' : '5X ODDS'), W / 2, 74, 88, '#ffffff', 980);
    g.fillStyle = '#63b41f'; g.fillRect(660, 150, 366, 250); t(fmt(s.min), 843, 218, 122, '#ffffff', 340, 700); t('MIN', 843, 338, 104, '#ffffff', 340); t(fmt(maxBet(s)), 843, 466, 108, '#ffffff', 366, 700); t('MAX', 843, 570, 104, '#ffffff', 340);
    // house mark: a pair of tumbling dice over the table's name
    const O = '#ff6a2b'; [[268, 238, -.32, [0, 4, 8]], [392, 268, .3, [0, 2, 4, 6, 8]]].forEach(([x, y, a, p]) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); const z = 52, q = 17; g.moveTo(-z + q, -z); g.arcTo(z, -z, z, z, q); g.arcTo(z, z, -z, z, q); g.arcTo(-z, z, -z, -z, q); g.arcTo(-z, -z, z, -z, q); g.closePath(); g.fillStyle = O; g.fill(); g.fillStyle = '#171c2d'; for (const i of p) { g.beginPath(); g.arc((i % 3 - 1) * 28, ((i / 3 | 0) - 1) * 28, 10.5, 0, 7); g.fill() } g.restore() });
    g.font = `italic 700 92px ${SER}`; g.textAlign = 'center'; g.fillStyle = O; g.fillText('Three Point', 330, 410, 590); t('C R A P S   R O O M', 330, 476, 38, O, 560, 700);
    ['MAXIMUM APPLIES TO EACH BET. ODDS ARE IN ADDITION', 'TO THE MAXIMUM. FIELD PAYS DOUBLE ON 2, TRIPLE ON 12.', 'PLAY MONEY ONLY.'].forEach((v, i) => t(v, i < 2 ? 330 : 330, 556 + i * 42, 30, '#ffffff', 600));
    g.fillStyle = 'rgba(255,255,255,.035)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * .55, 0); g.lineTo(W * .2, Q); g.lineTo(0, Q); g.fill();
    if (placard.material.map) placard.material.map.dispose(); placard.material.map = tex(c); placard.material.needsUpdate = true
  }
  // The dealer sweeps losing chips away, pays winners beside the bet, and the winnings come to your rail.
  let plan = null;
  function prepChips() {
    const L = pend; if (!L || plan || !ready) return; const now = chips, D = [-4.3, -1], mv = [], t = hist[0]; chips = new THREE.Group(); for (const [k, amt] of piles(s)) { const [x, z, sm] = where(k); stack(amt, x, z, sm).userData.key = k } fly.visible = false;
    for (const o of L) {
      const [x, z, sm] = where(o.key); if (o.kind === 'lose') mv.push([stack(o.amt, x, z, sm, fly), 'lose', x, z]);
      else if (o.kind === 'move') { const k = (o.key === 'come' ? 'cf' : 'dcp') + t, c = chips.children.find(g => g.userData.key === k), [a, b] = where(k); if (c) { c.visible = false; mv.push([stack(o.amt, x, z, sm, fly), 'move', x, z, a, b, c]) } }
      else { if (o.kind !== 'win') mv.push([stack(o.amt, x, z, sm, fly), 'home', x, z]); if (o.pay) mv.push([stack(r2(o.amt * o.pay), D[0], D[1], sm, fly), 'pay', x + (x < -3.6 ? .8 : -.8) * (sm ? .8 : 1), z]) }
    }
    const next = chips; chips = now; for (const g of [next, fly]) g.traverse(m => { if (m.material && m.material.map) R.initTexture(m.material.map) }); plan = { L, mv, next }
  }
  function settleChips(sp) {
    if (!plan) prepChips(); pend = null; if (!plan) return refresh(); const { L, mv, next } = plan, D = [-4.3, -1]; plan = null; S.remove(chips); chips = next; S.add(chips); fly.visible = true; scene3(true); if (!L.length) return; const me = ++flying, ease = (u, a, b) => { const x = Math.max(0, Math.min(1, (u - a) / (b - a))); return x * x * (3 - 2 * x) };
    const won = L.some(o => o.pay), lost = L.some(o => o.kind === 'lose'); if (lost) real('stack', .02, .16, { rate: .94 }); if (won) { real('stack', .32 / sp, .32); real('chip', .95 / sp, .3) }
    $('pbank').className = ''; void $('pbank').offsetWidth; $('pbank').className = won ? 'up' : lost ? 'down' : ''; const t0 = performance.now();
    const go = now => {
      if (me !== flying) return; const u = Math.max(0, (now - t0) / 1150 * sp);
      for (const [g, kind, x, z, a, b, c] of mv) {
        const p = g.position; if (kind === 'lose') { const e = ease(u, 0, .42); p.set(x + (D[0] - x) * e, .02 + Math.sin(e * Math.PI) * .25, z + (D[1] - z) * e); g.visible = e < .99 }
        else if (kind === 'move') { const e = ease(u, .05, .45); p.set(x + (a - x) * e, Math.sin(e * Math.PI) * .5, z + (b - z) * e); if (e >= 1) { g.visible = false; c.visible = true } }
        else { const e = kind === 'pay' ? ease(u, .12, .48) : 1, f = ease(u, .68, 1), sx = kind === 'pay' ? D[0] + (x - D[0]) * e : x, sz = kind === 'pay' ? D[1] + (z - D[1]) * e : z; g.visible = u > .1 || kind === 'home'; p.set(sx + (-.5 - sx) * f, (e < 1 ? Math.sin(e * Math.PI) * .6 : 0) + Math.sin(f * Math.PI) * 1.5 + f * 1.7, sz + (H + .7 - sz) * f) }
      }
      if (!busy) draw(); if (u < 1) return requestAnimationFrame(go); land()
    }; requestAnimationFrame(go)
  }
  function land() { flying++; while (fly.children.length) fly.remove(fly.children[0]); for (const c of chips.children) c.visible = true; draw(); if (!busy) motion(false) }
  function refresh() { hud(); scene3() }
  // messages float over the top of the felt, then fade so the layout is clear again
  let told = '', toastT; function toast(t, hold) { hold = hold || t.startsWith('You’re out of chips'); if (t === told && !hold) return; told = t; const c = $('call'); c.textContent = t; c.classList.add('on'); clearTimeout(toastT); if (!hold) toastT = setTimeout(() => c.classList.remove('on'), Math.max(2000, 900 + t.length * 45)) }
  function hud() {
    const t = r2(onPlay(s)), eq = r2(s.bank + t - s.start);
    $('pbank').textContent = fmt(s.bank); $('ptable').textContent = fmt(t); $('hud').classList.toggle('long', Math.max(s.bank, t, Math.abs(eq)) >= 1e5); $('pnet').textContent = Math.abs(eq) < .005 ? 'Even' : (eq > 0 ? '+' : '−') + fmt(eq); toast(call);
    $('ph').innerHTML = hist.slice(0, 8).map(n => `<i class="${n === 7 ? 'x' : ''}">${n}</i>`).join('');
    for (const b of $('pchips').children) b.setAttribute('aria-pressed', +b.dataset.v === chip);
    $('pundo').disabled = busy || !undo.length; $('pclear').disabled = busy || !t; $('podds').disabled = busy || !openBets().length; $('prebet').disabled = busy || !mem; $('pthrow').disabled = busy; $('pspd').textContent = speed + 'x'; $('pcam').setAttribute('aria-pressed', look2.cam === 'whole'); $('pcam').disabled = busy;
    if (!openBets().length) $('oddsbox').hidden = true; if (!$('oddsbox').hidden) oddsUI(); save()
  }
  function scene3(keep) {
    const lim = s.lim === '345' ? '3x 4x 5x odds' : '5x odds'; if (!ready) return; sign(lim); if (pend) return draw(); // the dealer hasn't settled this roll yet
    if (!keep) while (chips.children.length) chips.remove(chips.children[0]); if (!keep) for (const [k, amt] of piles(s)) { const [x, z, sm] = where(k); stack(amt, x, z, sm).userData.key = k }
    while (marks.children.length) marks.remove(marks.children[0]); for (const n of s.hit) { const i = ATS.small[0].indexOf(n), j = ATS.tall[0].indexOf(n); lamp[n] = lamp[n] || (() => { const [c, g] = cv(96, 96); g.fillStyle = '#ffd84f'; g.beginPath(); g.arc(48, 48, 47, 0, 7); g.fill(); txt(g, n, 48, 52, n > 9 ? 62 : 74, '#5d0e17', { num: 1 }); return new THREE.Mesh(new THREE.CircleGeometry(.25, 28), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true })) })(); lamp[n].rotation.x = -Math.PI / 2; lamp[n].position.set(((i < 0 ? 676 + j * 62 : 76 + i * 62) - 500) / 100, .015, -Z0 + 4.4); marks.add(lamp[n]) }
    const i = N.indexOf(s.point), p = i < 0 ? at(154, 234) : at(MID(i) + 36, 50); puck.material = i < 0 ? puck.userData.off : puck.userData.on; puck.position.set(p[0], .08, p[1]); puck.rotation.y = Math.PI / 2;
    // your chips, standing on edge in the rail
    while (rack.children.length) { const m = rack.children[0]; m.geometry.dispose(); rack.remove(m) }
    let left = s.bank, x = -4.3; for (const [d, c] of [...DEN].reverse()) { if (d === 500 && s.bank < 6000) continue; let q = Math.min(26, d === 1 ? left : Math.floor(left * (d > 25 ? .8 : 1) / d) | 0); left -= q * d; if (q < 1) continue; const w = Math.min(q * .11, 4.2 - x); if (w < .1) break; const m = new THREE.Mesh(new THREE.CylinderGeometry(.21, .21, w, 24), [edge(d, w), new THREE.MeshStandardMaterial({ color: c }), new THREE.MeshStandardMaterial({ color: c })]); m.rotation.z = Math.PI / 2; m.position.set(x + w / 2, 1.7, H + .42); m.castShadow = true; rack.add(m); x += w + .12 }
    draw()
  }
  const edges = {}; function edge(d, w) { const n = Math.max(1, Math.round(w / .11)), k = d + '|' + n; return edges[k] = edges[k] || (() => { const [c, g] = cv(128, 32), [, col, , alt] = DEN.find(e => e[0] === d); g.fillStyle = col; g.fillRect(0, 0, 128, 32); g.fillStyle = alt; for (let i = 0; i < 4; i++)g.fillRect(i * 32, 0, 11, 32); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 28, 128, 4); return new THREE.MeshStandardMaterial({ map: tex(c, 2, n), roughness: .5 }) })() }

  /* ---------- betting ---------- */
  const NAME = { pass: 'the pass line', dp: 'don’t pass', come: 'come', dc: 'don’t come', field: 'the field', h4: 'hard four', h6: 'hard six', h8: 'hard eight', h10: 'hard ten', p2: 'two', p3: 'three', p11: 'yo-leven', p12: 'twelve', any7: 'any seven', anyc: 'any craps', small: 'the small', tall: 'the tall', all: 'the all' };
  const snap = () => { undo.push(JSON.stringify(s)); if (undo.length > 60) undo.shift() }, say = t => { call = t; told = ''; refresh() };
  // every bet that can take odds: [kind, number, flat bet, odds now]. 'dp' and 'dcp' lay odds instead of taking them.
  const openBets = () => { const a = []; if (s.point && s.pass) a.push(['pass', s.point, s.pass, s.po]); if (s.point && s.dp) a.push(['dp', s.point, s.dp, s.dpo]); for (const n in s.cp) a.push(['cp', +n, s.cp[n].f, s.cp[n].o]); for (const n in s.dcp) a.push(['dcp', +n, s.dcp[n], s.dlo[n] || 0]); return a };
  const isLay = k => k[0] === 'd', oddsFor = (k, n, f, x) => isLay(k) ? Math.ceil(f * x * OP[n] - 1e-9) : f * x; // x is what it wins, in multiples of the flat bet
  const putOdds = (k, n, v) => { if (k === 'pass') s.po = v; else if (k === 'dp') s.dpo = v; else if (k === 'cp') s.cp[n].o = v; else if (v) s.dlo[n] = v; else delete s.dlo[n] };
  function zone(x, z) {
    if (Math.abs(x) > 5 || z > H || z < -Z0) return null;
    if (z < Z0) { const cx = x * 100 + 500, cy = (z + Z0) * 100; if (cy > 410) return { k: cx < 380 ? 'small' : cx < 620 ? 'all' : 'tall', a: 1 }; if (cy > 286) return { k: cx < 500 ? 'any7' : 'anyc', p: 1 }; const c = CELL.find(c => c[1] === Math.max(0, Math.min(3, Math.floor((cx - 20) / 240))) && c[2] === (cy < 150 ? 0 : 1)); return c && { k: c[0], p: 1 } }
    const cx = x * 100 + 500, cy = (z - Z0) * 100;
    if (cy > 960) return { k: 'po' }; if (cx < 94 || cy > 826) return { k: 'pass' }; if (cy > 716) return { k: 'dp' }; if (cy > 496) return { k: 'field' }; if (cy > 286) return { k: 'come' }; if (cx < XD) return { k: 'dc' };
    const n = N[Math.max(0, Math.min(5, Math.floor((cx - XD) / CW)))]; return cy < 200 && s.dcp[n] && !(s.cp[n] && cx < MID(N.indexOf(n))) ? { k: 'dlo', n } : cy < 140 && s.cp[n] ? { k: 'co', n } : { k: 'place', n }
  }
  function setOdds(kind, n, amt) {
    const b = openBets().find(b => b[0] === kind && b[1] === +n); if (!b) return false; const [, , f, now] = b; amt = Math.min(amt, oddsFor(kind, n, f, capOf(s, n)), now + Math.floor(s.bank)); if (amt === now) return false;
    snap(); s.bank = r2(s.bank - (amt - now)); putOdds(kind, n, amt); clink(); return amt
  }
  function bet(zn) {
    if (busy || !zn) return; let { k, n } = zn; const v = chip;
    if (k === 'pass' && s.point) { if (!s.pass) return say('The point is ' + s.point + '. Use the come until the next come-out'); k = 'po' }
    if (k === 'dp' && s.point && s.dp) k = 'dpo'; const ok = { po: 'pass', co: 'cp', dpo: 'dp', dlo: 'dcp' }[k];
    if (ok) {
      if (k === 'po' && !(s.point && s.pass)) return say('Odds go here once your pass line bet has a point');
      n = n || s.point; const [, , f, o] = openBets().find(b => b[0] === ok && b[1] === n), top = oddsFor(ok, n, f, capOf(s, n)); if (o >= top) return say(isLay(ok) ? 'That’s the most you can lay, ' + fmt(o) : 'That’s the full ' + capOf(s, n) + 'x odds, ' + fmt(o));
      if (s.bank < 1) return say('Nothing left in your rail'); const a = setOdds(ok, n, o + v); return say(isLay(ok) ? fmt(a) + ' laid against the ' + n + ' to win ' + fmt(r2(a / OP[n])) : fmt(a) + ' in odds on the ' + n + ', ' + +(a / f).toFixed(1) + 'x')
    }
    if (v > s.bank) return say('You only have ' + fmt(s.bank) + ' in the rail');
    if (zn.a && s.hit.length) return say('All, tall and small open again after the next seven'); if (k === 'dp' && s.point) return say('Don’t pass is closed until the next come-out'); if ((k === 'come' || k === 'dc') && !s.point) return say('Come bets open once there’s a point');
    const there = k === 'place' ? s.place[n] || 0 : zn.a ? s.ats[k] || 0 : zn.p ? s.props[k] || 0 : s[k]; if (there + v > maxBet(s)) return say('The table maximum is ' + fmt(maxBet(s)) + ' a bet');
    snap(); s.bank = r2(s.bank - v); let tot; if (k === 'place') tot = s.place[n] = (s.place[n] || 0) + v; else if (zn.a) tot = s.ats[k] = (s.ats[k] || 0) + v; else if (zn.p) tot = s.props[k] = (s.props[k] || 0) + v; else tot = s[k] += v;
    clink(); say(fmt(tot) + ' on ' + (n ? 'the ' + n : NAME[k]) + (!zn.p && !zn.a && tot < s.min ? ', ' + fmt(s.min) + ' minimum' : k === 'place' && !s.point ? ', off until there’s a point' : ''))
  }
  const locked = k => (k === 'pass' && s.point) || /^cf/.test(k) || (ATS[k] && s.hit.length);
  function lift(k) { // take one pile off the felt, return its amount
    const m = /^(pl|co|dcp|dlo)(\d+)$/.exec(k); let x = 0; if (m) { const n = m[2]; if (m[1] === 'co') { x = s.cp[n].o; s.cp[n].o = 0 } else { const o = { pl: s.place, dcp: s.dcp, dlo: s.dlo }[m[1]]; x = o[n] || 0; delete o[n]; if (m[1] === 'dcp') { x += s.dlo[n] || 0; delete s.dlo[n] } } } else if (ATS[k]) { x = s.ats[k] || 0; delete s.ats[k] } else if (k in s.props) { x = s.props[k]; delete s.props[k] } else { x = s[k] || 0; if (k in SPOT) s[k] = 0 }
    if (k === 'pass') { x += s.po; s.po = 0 } if (k === 'dp') { x += s.dpo; s.dpo = 0 } s.bank = r2(s.bank + x); return x
  }
  function takeKey(k) { if (busy) return; if (locked(k)) return say('That bet is locked in until it wins or loses'); const was = JSON.stringify(s), x = lift(k); if (!x) return refresh(); undo.push(was); clink(); say(fmt(x) + ' back in your rail') }
  const take = z => { if (z) takeKey(z.k === 'place' ? 'pl' + z.n : z.k === 'co' || z.k === 'dlo' ? z.k + z.n : z.k === 'pass' && s.point && s.po ? 'po' : z.k === 'dp' && s.dpo ? 'dpo' : z.k) };
  function moveBet(k, z) { // dropped on another spot
    const was = JSON.stringify(s), n0 = undo.length, x = lift(k), old = chip, b0 = s.bank; chip = x; bet(z); chip = old; undo.length = n0; if (s.bank === b0) { s = JSON.parse(was); refresh() } else { undo.push(was); refresh() }
  }
  const under2 = p => { let best = null, bd = 9; for (const [k] of piles(s)) { const [x, z, sm] = where(k), d = Math.hypot(p.x - x, p.z - z); if (d < (sm ? .5 : .62) && d < bd) { bd = d; best = k } } return best };
  const short = () => { for (const k of s.point ? ['come', 'dc', 'field'] : ['pass', 'dp', 'come', 'dc', 'field']) if (s[k] && s[k] < s.min) return NAME[k]; for (const n in s.place) if (s.place[n] < s.min) return 'the ' + n };
  function oddsUI() {
    $('oddsbox').innerHTML = openBets().map(([k, n, f, o]) => `<div><span><b>${{ pass: 'Point', dp: 'Don’t', cp: 'Come', dcp: 'D. come' }[k]} ${n}</b>${fmt(f)} bet</span>${[0, 1, 2, 3, 4, 5].map(x => { const v = oddsFor(k, n, f, x); return `<button data-k="${k}" data-n="${n}" data-x="${x}" aria-pressed="${o === v}" ${x > capOf(s, n) || v - o > s.bank ? 'disabled' : ''}>${x ? x + 'x' : 'Off'}<small>${x ? fmt(v) : ''}</small></button>` }).join('')}</div>`).join('') + (openBets().some(b => isLay(b[0])) ? '<p>On a don’t bet, you lay more to win less. 1x wins the amount of your flat bet.</p>' : '')
  }

  /* ---------- the throw ---------- */
  function physics(vx, vz, x0, z0) {
    const w = new CANNON.World(); w.gravity.set(0, -46, 0); w.solver.iterations = 14; w.allowSleep = false;
    const mf = new CANNON.Material(), mw = new CANNON.Material(), md = new CANNON.Material(); w.addContactMaterial(new CANNON.ContactMaterial(md, mf, { friction: .42, restitution: .34 })); w.addContactMaterial(new CANNON.ContactMaterial(md, mw, { friction: .2, restitution: .42 })); w.addContactMaterial(new CANNON.ContactMaterial(md, md, { friction: .1, restitution: .4 }));
    const pl = (nx, ny, nz, px, py, pz, m) => { const b = new CANNON.Body({ mass: 0, material: m }); b.addShape(new CANNON.Plane()); b.quaternion.setFromVectors(new CANNON.Vec3(0, 0, 1), new CANNON.Vec3(nx, ny, nz)); b.position.set(px, py, pz); w.addBody(b) };
    pl(0, 1, 0, 0, 0, 0, mf); pl(1, 0, 0, -5, 0, 0, mw); pl(-1, 0, 0, 5, 0, 0, mw); pl(0, 0, 1, 0, 0, -H, mw); pl(0, .0001, -1, 0, 0, H, mw);
    const q = Math.SQRT1_2, off = 1.2 * (1 - q); for (const a of [-1, 1]) for (const b of [-1, 1]) pl(-a * q, 0, -b * q, a * (5 - off), 0, b * (H - off), mw);
    const rnd = k => (Math.random() * 2 - 1) * k, hits = []; let step = 0;
    const bs = [0, 1].map(i => { const b = new CANNON.Body({ mass: 1, material: md, linearDamping: .05, angularDamping: .08 }); b.addShape(new CANNON.Box(new CANNON.Vec3(DS / 2, DS / 2, DS / 2))); b.position.set(Math.max(-4.2, Math.min(4.2, x0 + (i ? .55 : -.55))), 1.7 + rnd(.15), z0 + rnd(.2)); b.quaternion.setFromEuler(rnd(3), rnd(3), rnd(3)); b.velocity.set(vx + rnd(1.6), 6 + rnd(1), vz + rnd(2)); b.angularVelocity.set(-14 + rnd(12), rnd(14), rnd(14)); b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.5) hits.push([step / 120, v, e.body.material === mf ? 'felt' : e.body.material === mw ? 'wall' : 'dice', i]) }); w.addBody(b); return b });
    const fr = []; let calm = 0; for (; step < 720 && calm < 14; step++) { w.step(1 / 120); fr.push(bs.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w])); calm = bs.every(b => b.velocity.norm() < .12 && b.angularVelocity.norm() < .25) ? calm + 1 : 0 }
    const up = bs.map(b => { let m = -2, f = 0; DIR().forEach((d, i) => { const y = d.applyQuaternion(new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)).y; if (y > m) { m = y; f = i } }); return [f, m, b.position.y] });
    return { fr, hits, up, ok: calm >= 14 && up.every(u => u[1] > .995 && Math.abs(u[2] - DS / 2) < .05) && bs.every(b => Math.abs(b.position.x) < 4.9 && Math.abs(b.position.z) < H) }
  }
  const LINE = (a, b, pt) => {
    const t = a + b, w = WORD[t]; if (t === 7) return pt ? 'Seven out, line away' : 'Seven, front line winner'; if (t === 11) return pt ? 'Yo-leven' : 'Yo-leven, front line winner';
    if (t === 2) return 'Aces, craps two'; if (t === 3) return 'Ace-deuce, craps three'; if (t === 12) return 'Boxcars, craps twelve'; const h = a === b ? 'the hard way' : 'easy';
    return t === pt ? `${w[0].toUpperCase() + w.slice(1)}, point made, pay the line` : !pt ? `${w[0].toUpperCase() + w.slice(1)} ${[4, 6, 8, 10].includes(t) ? h + ', ' : 'is '}${[4, 6, 8, 10].includes(t) ? 'mark the point' : 'the point'}` : `${w[0].toUpperCase() + w.slice(1)}${[4, 6, 8, 10].includes(t) ? ' ' + h : ', no decision on the line'}`
  };
  function canThrow() {
    if (busy) return false; const u = short(); if (!onPlay(s)) { say(s.bank < s.min ? 'You’re out of chips. Open Settings to buy in again' : 'Put a bet down before you throw'); return false } if (u) { say('Your bet on ' + u + ' is under the ' + fmt(s.min) + ' minimum'); return false } return true
  }
  function finish(a, b) {
    const pt = s.point, l0 = s.pass + s.dp + s.come + s.dc; pend = outcomes(s, a, b); before = JSON.parse(JSON.stringify(s)); mem = { pass: s.pass, dp: s.dp, come: s.come, dc: s.dc, field: s.field, place: { ...s.place }, props: { ...s.props }, ats: { ...s.ats }, laid: s.dpo > 0 || Object.keys(s.dlo).length > 0 || (mem?.laid && (s.dp > 0 || s.dc > 0 || Object.keys(s.dcp).length > 0)) }; const net = settlePlay(s, a, b); track(pend, net, a + b, pt); const line = s.pass + s.dp + s.come + s.dc < l0 && (a + b < 4 || a + b === 12); hist.unshift(a + b); hist.length = Math.min(hist.length, 40); undo = []; call = LINE(a, b, pt) + (net ? (net > 0 ? '. You win ' : '. You lose ') + fmt(net) : '');
    $('tot').innerHTML = (look2.cam === 'whole' ? [a, b].map(n => `<svg viewBox="0 0 30 30"><rect width="30" height="30" rx="4" fill="#a3080d"/>${PIP[n].map(p => `<circle cx="${7 + 8 * (p % 3)}" cy="${7 + 8 * (p / 3 | 0)}" r="2.7" fill="#fff"/>`).join('')}</svg>`).join('') : '') + (a + b); $('tot').className = 'show'; react(a, b, pt, net, line, pend.filter(o => ATS[o.key] && o.kind === 'won').map(o => o.key))
  }
  function throwDice(vx = (Math.random() * 2 - 1) * 4, vz = -(32 + Math.random() * 8), x0 = 0, z0 = 11.4) {
    if (!canThrow()) { if (ready) { homeDice(); draw() } return } if (ready) land(); busy = true; hush(); turn++; $('oddsbox').hidden = $('menu').hidden = true; const sp = speed;
    const a = d6(), b = d6(); vals = [a, b]; posed = null;
    if (!ready || still) { if (ready) homeDice(); finish(a, b); pend = null; busy = false; setTimeout(() => $('tot').className = '', 1200); return refresh() }
    let r; for (let i = 0; i < 12; i++) { r = physics(vx * (1 - i * .06), vz + i * .7, x0, z0); if (r.ok) break }
    const fix = r.up.map((u, i) => new THREE.Quaternion().setFromUnitVectors(DIR()[FV.indexOf(vals[i])], DIR()[u[0]])); for (const [t, v, k] of knocks(r.hits)) diceHit(t / sp, v, k);
    call = 'Dice are out'; refresh(); motion(true); const t0 = performance.now(), end = r.fr.length - 1, q = new THREE.Quaternion(), want = new THREE.Vector3(), wl = new THREE.Vector3(), mid = new THREE.Vector3(); let done = 0, pv = t0, pf = t0; const late = [], q2 = new THREE.Quaternion();
    const go = now => {
      const dt = Math.min(.05, (now - pv) / 1000) * sp; pv = now; if (now - t0 > 60) late.push(now - pf); pf = now; const at = Math.min(end, Math.max(0, (now - t0) / 1000 * 120 * sp)), i = at | 0, fr = at - i, nx = r.fr[Math.min(end, i + 1)];
      r.fr[i].forEach((f, k) => { const g = nx[k]; dice[k].position.set(f[0] + (g[0] - f[0]) * fr, f[1] + (g[1] - f[1]) * fr, f[2] + (g[2] - f[2]) * fr); q.set(f[3], f[4], f[5], f[6]).slerp(q2.set(g[3], g[4], g[5], g[6]), fr); dice[k].quaternion.copy(q).multiply(fix[k]) }); mid.copy(dice[0].position).add(dice[1].position).multiplyScalar(.5); mid.y = 0;
      const gap = dice[0].position.distanceTo(dice[1].position), near = i > end * .45, k = 1 - Math.exp(-dt * (near ? 4.2 : 3)), far = Math.max(6.4, gap * 1.7 / Math.min(1, cam.aspect));
      if (near) { want.set(mid.x * .8, far, mid.z + far * .62); wl.copy(mid) } else { want.set(mid.x * .25, 7.2, Math.max(mid.z + 12, 6)); wl.set(mid.x * .5, 0, mid.z - 4) } if (look2.cam !== 'whole') { cam.position.lerp(want, k); look.lerp(wl, k); cam.lookAt(look) } draw();
      if (i === end && !done) { done = now; finish(a, b); refresh(); $('pthrow').disabled = true }
      if (done && now > done) prepChips(); if (!done || now - done < 1250 / sp) return requestAnimationFrame(go); back(now, sp, late)
    }; requestAnimationFrame(go)
  }
  // The stickman hooks the far die, draws it to the near one, then brings both back to you, lifting over chips.
  function back(t0, sp, late0 = []) {
    $('tot').className = ''; const p0 = cam.position.clone(), l0 = look.clone(), V = THREE.Vector3, d0 = dice.map(d => [d.position.clone(), d.quaternion.clone()]);
    const far = d0[0][0].z < d0[1][0].z ? 0 : 1, nr = 1 - far, side = d0[far][0].x < d0[nr][0].x ? -1 : 1, X = (v, a, b) => Math.max(a, Math.min(b, v)), slot = i => (i === far ? side : -side) * .46;
    homeDice(); if ((side < 0) !== (far === 0)) { const a = dice[0].position.clone(); dice[0].position.copy(dice[1].position); dice[1].position.copy(a) } const d1 = dice.map(d => [d.position.clone(), d.quaternion.clone()]);
    const A = new V(X(d0[far][0].x, -1.6, 3.6), 0, X(d0[far][0].z, -H + .72, H)), B = new V(X(d0[nr][0].x + side * .46, -1.2, 3.5), 0, X(d0[nr][0].z, -H + .72, 12.4)), E = new V((HOME[0][0] + HOME[1][0]) / 2, 0, HOME[0][1]), C = new V(), T = new V();
    const sm = (u, a, b) => { const x = X((u - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }; let scraped = 0, paid = 0; const D = 1850 / sp;
    // the path runs through the near die without stopping; share is how far along it that die sits
    const joined = A.distanceTo(B) > .1, path = new THREE.CatmullRomCurve3(joined ? [A, B, E] : [B, E], false, 'centripetal'), runs = path.getLengths(200), total = runs[200], share = joined ? runs[100] / total : 0, M = 60;
    // the farther a die sits from where the hook can get to, the longer it takes to gather it in
    const reach = (i, P) => Math.min(.42, .16 + .075 * Math.hypot(d0[i][0].x - P.x - slot(i), d0[i][0].z - P.z)); let tB = .14; while (tB < .88 && sm(tB, .14, .88) < share) tB += .005; tB = Math.max(tB, reach(nr, B) + .02);
    // clearance over chips, worked out ahead and smoothed so the dice ride over them in one easy arc
    let rise = Array.from({ length: M + 1 }, (_, i) => { path.getPointAt(i / M, C); let m = 0; for (const g of chips.children) if (Math.hypot((C.x - g.position.x) / 1.5, (C.z - g.position.z) / 1.3) < 1) m = Math.max(m, g.userData.h + .1); return m }); rise = rise.map((_, i) => Math.max(...rise.slice(Math.max(0, i - 4), i + 5))); for (let k = 0; k < 2; k++) rise = rise.map((_, i) => { const w = rise.slice(Math.max(0, i - 3), i + 4); return w.reduce((a, b) => a + b) / w.length });
    const go = now => {
      const u = X((now - t0) / D, 0, 1), inn = sm(u, 0, .17), e = sm(u, .14, .88), out = sm(u, .88, 1), cm = sm(u, .2, .86); path.getPointAt(e, C);
      const q = e * M, a = Math.min(M - 1, q | 0), lift = (rise[a] + (rise[a + 1] - rise[a]) * (q - a)) * Math.min(1, (1 - e) * 8);
      for (let i = 0; i < 2; i++) { const d = dice[i]; T.set(C.x + slot(i), DS / 2 + lift, C.z); d.position.lerpVectors(d0[i][0], T, i === far ? sm(u, .02, .02 + reach(far, A)) : joined ? sm(u, tB - reach(nr, B), tB + .03) : sm(u, .02, .02 + reach(nr, B))); if (out > 0) d.position.copy(d1[i][0]); d.quaternion.slerpQuaternions(d0[i][1], d1[i][1], sm(u, .2, .75)) }
      const away = 1 - inn + out; cane.visible = true; cane.position.set(C.x - away * 9, lift + away * 4.2, C.z - away * .5); cane.rotation.y = X((C.z - 1) * -.008, -.09, .09);
      if (u > .17 && !scraped) { scraped = 1; drag(1.25 / sp) } if (u > .62 && !paid) { paid = 1; settleChips(sp) }
      cam.position.lerpVectors(p0, fit.p, cm); look.lerpVectors(l0, fit.t, cm); cam.lookAt(look); draw();
      if (u < 1) return requestAnimationFrame(go);
      cane.visible = false; busy = false; homeDice(); pace(late0); if (!fly.children.length) motion(false); if (!onPlay(s) && s.bank < s.min) { call = 'You’re out of chips. Open Settings to buy in again' } else if (!s.point && !onPlay(s) && sp === 1) speak(hist[0] === 7 ? 'out' : 'bets'); hud()
    }; requestAnimationFrame(go)
  }

  /* ---------- hands ---------- */
  function hands() {
    const el = $('cv'); let g = null; const pt = (e, y = 0) => { const r = el.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -(e.clientY - r.top) / r.height * 2 + 1 }, cam); const o = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), o) };
    el.addEventListener('pointerdown', e => {
      if (busy || !ready) return; const p = pt(e); if (!p) return; try { el.setPointerCapture(e.pointerId) } catch (x) { } g = { id: e.pointerId, x: e.clientX, y: e.clientY, tr: [[e.clientX, e.clientY, e.timeStamp]], z: zone(p.x, p.z), grab: Math.abs(p.x) < 1.2 && Math.abs(p.z - 12.8) < .95, key: under2(p), die: Math.abs(p.x - HOME[1][0]) < Math.abs(p.x - HOME[0][0]) ? 1 : 0 }; if (g.grab) setDice.n = (setDice.n || 0) + 1; if (g.grab) g.key = null;
      g.hold = setTimeout(() => { if (g && !g.grab) { g.key ? takeKey(g.key) : take(g.z); g.held = 1 } }, 520)
    });
    el.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return; g.tr.push([e.clientX, e.clientY, e.timeStamp]); const d = Math.hypot(e.clientX - g.x, e.clientY - g.y); if (d > 12) clearTimeout(g.hold);
      if (g.key && !g.held && d > 10 && !locked(g.key)) { // carry the chips with your finger
        if (!g.drag) { g.drag = chips.children.find(c => c.userData.key === g.key); toast('Let go off the felt to take it back, or drop it on another bet', true); clink() } const r = el.getBoundingClientRect(), y = Math.min(e.clientY, r.bottom - 4), p = pt({ clientX: e.clientX, clientY: y }, .7); if (p && g.drag) { g.drag.position.set(p.x, .7, p.z); if (!g.raf) g.raf = requestAnimationFrame(() => { if (g) g.raf = 0; draw() }) } return
      }
      if (g.grab && d > 5) { const p = pt(e, 1.6); if (p) { const n = g.tr.length; dice.forEach((m, i) => { m.position.set(Math.max(-4, Math.min(4, p.x)) + (i ? .5 : -.5), 1.6 + Math.sin(n * .9 + i) * .08, Math.max(-1, Math.min(12.8, p.z)) + Math.cos(n + i * 2) * .07); m.rotateX(.16 + i * .05); m.rotateZ(.1) }); if (n % 9 === 0) look2.sfx === 'old' ? tick(0, .12, 2300) : real('shake', 0, .1 + Math.random() * .08); if (!g.raf) g.raf = requestAnimationFrame(() => { if (g) { g.raf = 0; draw() } }) } }
    });
    const up = e => {
      if (!g || e.pointerId !== g.id) return; const q = g; g = null; clearTimeout(q.hold); if (q.held) return;
      if (q.drag) { const r = el.getBoundingClientRect(), p = pt(e), out = e.clientY > r.bottom || e.clientY < r.top || !p || Math.abs(p.x) > 5 || p.z > H - .05 || p.z < -Z0; if (e.type !== 'pointerup') return refresh(); if (out) return takeKey(q.key); const z = zone(p.x, p.z), k = z && (z.k === 'place' ? 'pl' + z.n : z.k); return !z || k === q.key || z.k === 'co' || z.k === 'dlo' ? refresh() : moveBet(q.key, z) }
      const l = [e.clientX, e.clientY, e.timeStamp], f = q.tr.find(t => l[2] - t[2] < 130) || q.tr[0], dt = Math.max(16, l[2] - f[2]), vy = (f[1] - l[1]) / dt, vx = (l[0] - f[0]) / dt, d = Math.hypot(l[0] - q.x, l[1] - q.y);
      if (e.type === 'pointerup' && vy > .22 && q.y - l[1] > 30) { const p = q.grab ? dice[0].position : null, z = -(27 + Math.min(2.6, vy) * 7); return throwDice(Math.max(-8, Math.min(8, vx / vy * -z * .45)), z, p ? p.x + .5 : 0, p ? Math.max(5, Math.min(12, p.z)) : 11.4) }
      if (q.grab) { // tap a die to turn it to its next number; pick them up and put them down to set whatever lands on top
        const was = posed || vals; if (e.type !== 'pointerup') return setDice(was); const f = d < 12 ? was.map((v, i) => i === q.die ? v % 6 + 1 : v) : dice.map(m => faceUp(m.quaternion)); setDice(f, d < 12); return say('Dice set to ' + f.join(' and ') + '. Flick up to throw') } if (e.type === 'pointerup' && d < 12) bet(q.z)
    }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }

  function ui() {
    $('pchips').innerHTML = [1, 5, 10, 25, 100, 500].map(v => `<button data-v="${v}" aria-label="$${v} chip"></button>`).join('');
    $('pchips').onclick = e => { const b = e.target.closest('button'); if (b) { chip = +b.dataset.v; refresh() } };
    $('pthrow').onclick = () => throwDice(); $('pundo').onclick = () => { if (busy || !undo.length) return; s = JSON.parse(undo.pop()); clink(); say('Last move taken back') };
    $('pclear').onclick = () => { if (busy) return; snap(); let x = s.po + s.field + s.come + s.dc + s.dpo; s.dpo = 0; for (const n in s.dlo) x += s.dlo[n]; s.dlo = {}; s.po = s.field = s.come = s.dc = 0; if (!s.point) { x += s.pass + s.dp; s.pass = s.dp = 0 } for (const n in s.place) x += s.place[n]; for (const n in s.props) x += s.props[n]; s.place = {}; s.props = {}; if (!s.hit.length) { for (const n in s.ats) x += s.ats[n]; s.ats = {} } for (const n in s.cp) { x += s.cp[n].o; s.cp[n].o = 0 } s.bank = r2(s.bank + x); if (!x) undo.pop(); say(x ? fmt(x) + ' back in your rail' : 'Those bets are locked until they win or lose') };
    // Rebet: put back every bet that was up before the last roll, and fill the odds on the point and come numbers
    $('prebet').onclick = () => {
      if (busy || !mem) return; const was = JSON.stringify(s), b0 = s.bank; let miss = 0; const put = (o, k, a) => { if (!a || o[k]) return; a = Math.min(a, maxBet(s)); if (a > s.bank) return void miss++; s.bank = r2(s.bank - a); o[k] = a }, M = { place: {}, props: {}, ats: {}, ...mem };
      if (!s.point) { put(s, 'pass', M.pass); put(s, 'dp', M.dp) } else { put(s, 'come', M.come); put(s, 'dc', M.dc) }
      const b1 = s.bank; for (const [k, n, f, o] of openBets()) { if (isLay(k) && !M.laid) continue; const want = oddsFor(k, n, f, capOf(s, n)) - o, a = Math.min(want, Math.floor(s.bank)); if (a < want) miss++; if (a > 0) { s.bank = r2(s.bank - a); putOdds(k, n, o + a) } } const odds = r2(b1 - s.bank);
      for (const n in M.place) put(s.place, n, M.place[n]); put(s, 'field', M.field); for (const k in M.props) put(s.props, k, M.props[k]); if (!s.hit.length) for (const k in M.ats) put(s.ats, k, M.ats[k]);
      const x = r2(b0 - s.bank); if (x) { undo.push(was); clink() } say(x ? `Rebet ${fmt(x)}${odds === x ? ' in odds' : odds ? `, including ${fmt(odds)} in odds` : ''}${miss ? '. Not enough chips for the rest' : ''}` : miss ? 'Not enough chips to rebet' : 'Everything from the last roll is already up')
    };
    $('pcam').onclick = () => { if (busy) return; look2.cam = look2.cam === 'whole' ? 'follow' : 'whole'; size(); refresh() };
    $('podds').onclick = () => { $('menu').hidden = true; $('oddsbox').hidden = !$('oddsbox').hidden; if (!$('oddsbox').hidden) oddsUI() };
    $('oddsbox').onclick = e => { const b = e.target.closest('button'); if (!b || busy) return; const n = +b.dataset.n, x = +b.dataset.x, k = b.dataset.k, q = openBets().find(a => a[0] === k && a[1] === n); if (!q) return; const v = oddsFor(k, n, q[2], x); setOdds(k, n, v); say(!x ? 'Odds off the ' + n : isLay(k) ? fmt(v) + ' laid against the ' + n + ' to win ' + fmt(r2(v / OP[n])) : fmt(v) + ' in odds on the ' + n + ', ' + x + 'x') };
    const openSet = () => { if (busy) return; $('oddsbox').hidden = true; $('menu').hidden = !$('menu').hidden; $('pb').value = s.start; $('pm').value = s.min; $('pcow').value = s.cow ? 1 : 0; $('plim').value = s.lim; $('pfelt').value = theme; for (const k in look2) if ($('l' + k)) $('l' + k).value = look2[k]; $('pvoice').value = voice; $('psnd').value = sound ? 1 : 0; $('pamb').value = look2.amb || '0'; $('pspeed').value = speed }; $('t4').onclick = () => { $('tabs').hidden = true; $('t1').click(); openSet() };
    $('pspd').onclick = () => { speed = speed % 3 + 1; $('pspeed').value = speed; refresh() }; $('pspeed').onchange = e => { speed = +e.target.value; refresh() };
    $('pvoice').onchange = e => { voice = e.target.value; refresh(); voice === 'mute' ? hush() : speak('co7') }; $('psnd').onchange = e => { sound = e.target.value === '1'; refresh(); clink(); ambTick() }; $('pamb').onchange = e => { look2.amb = e.target.value; save(); ambTick() };
    $('pcow').onchange = e => { s.cow = e.target.value === '1'; undo = []; say(s.cow ? 'Come odds now work on the come-out' : 'Come odds are off on the come-out') };
    $('pretro').value = retro() ? '1' : '0'; $('pretro').onchange = e => RETRO.set(e.target.value === '1'); addEventListener('retro', () => { $('pretro').value = retro() ? '1' : '0' }); $('pfelt').onchange = e => { theme = e.target.value; TH = THEMES[thm()]; if (ready) dress(); restyle(); refresh() };
    for (const k in look2) if ($('l' + k)) $('l' + k).onchange = e => { look2[k] = e.target.value; if (k === 'chips') restyle(); if (ready && k === 'dice') paintDice(); if (ready && k === 'floor') carpet(); if (k === 'sfx') tryDice(); refresh() };
    $('plim').onchange = e => { s.lim = e.target.value; undo = []; say('Odds limit is now ' + (s.lim === '345' ? '3x, 4x or 5x by point' : '5x on every point')) };
    $('pm').onchange = e => { s.min = +e.target.value; undo = []; say('Table limits are now ' + fmt(s.min) + ' to ' + fmt(maxBet(s))) };
    document.addEventListener('pointerdown', () => { try { ctx() } catch (e) { } if (voice !== 'mute') getVoice(voice); getReel('win'); getReel('bigwin'); if (retro()) { getReel('retro-win'); getReel('retro-bigwin') } loadFx(); if (!s.rolls && !onPlay(s) && document.body.classList.contains('playing')) speak('hi') }, { once: true, capture: true });
    $('pnew').onclick = () => { if (busy) return; const b = Math.round(+$('pb').value), m = +$('pm').value; if (!(b >= m)) return say('Buy in for at least one minimum bet'); const { cow, lim } = s; s = freshPlay(b, m); Object.assign(s, { cow, lim }); if (st.eq.length > 1) { const E = st.eq; past.unshift({ d: st.at, n: E.length - 1, b: E[0], net: r2(E[E.length - 1] - E[0]), hi: Math.max(...E), lo: Math.min(...E) }); past.length = Math.min(past.length, 30) } st = freshStats(b); speak('hi'); undo = []; hist = []; mem = null; $('menu').hidden = true; say('Welcome to the table. ' + fmt(m) + ' minimum, 5x odds') };
  }
  function load(d) {
    let o = d && d.s ? d : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)) } catch (e) { } if (o && o.s && o.s.props){ ({ s, chip, hist, mem, sound, call, vals } = o); voice = VOICE[o.voice] || o.voice === 'mute' ? o.voice : /^[mb]/.test(o.voice) ? 'm2' : 'f1'; theme = THEMES[o.theme] ? o.theme : 'green'; speed = o.speed || 1; look2 = { ...look2, ...o.look2, gfx: 'auto' }; delete look2.thud; delete look2.clack; if (!FLOORS[look2.floor]) look2.floor = 'damask'; past = o.past || []; st = o.st || freshStats(s.start); if (!o.st) st.eq.push(r2(s.bank + onPlay(s))); s.ats = s.ats || {}; s.hit = s.hit || []; s.lim = s.lim || '5'; s.dpo = s.dpo || 0; s.dlo = s.dlo || {} }
    if (ready) { homeDice(); dress(); carpet(); paintDice() } restyle(); refresh()
  }
  ui(); restyle();
  const boot = async () => {
    if (!window.THREE || !window.CANNON) { $('wait').textContent = 'The 3D table couldn’t load. Check your connection and reload, or use the Simulation tab.'; return }
    try { await Promise.race([Promise.all([document.fonts.load('700 80px Besley'), document.fonts.load('700 80px Philosopher'), document.fonts.load('700 40px Barlow')]), new Promise(r => setTimeout(r, 2500))]) } catch (e) { }
    try { look = new THREE.Vector3(); TH = THEMES[thm()]; build(); restyle(); refresh(); hands(); $('wait').hidden = true } catch (e) { ready = false; console.error(e); $('wait').textContent = 'This device can’t draw the 3D table. The Simulation tab still works.' }
  };
  const ro3 = new ResizeObserver(size); ro3.observe($('stage'));
  // What the blackjack table borrows: chips, sounds and the one sound switch
  const bj = { chipTop: (v, felt) => { // felt given: the chip colours matched to that felt, as craps does with matching chips
    if (!felt) return chipTop(v, v); const was = [DEN, CUT]; DEN = [1, 5, 10, 25, 100, 500, 1000].map(d => { const [c, sp] = (retro() ? { ...SETS.retro, 1000: ['#ffdd00', '#884400'] } : { ...BASE, 1000: ['#e8b422', '#6a1c14'], ...(ONFELT[felt === 'tide' ? 'ocean' : felt] || {}) })[d]; return [d, c, '#fff', sp || '#f4ecdb'] }); CUT = retro() ? 'block' : 'classic'; try { return chipTop(v, v) } finally { [DEN, CUT] = was } }, GLSL, clink, stack: () => { real('stack', .25, .3); real('chip', .7, .28) }, rake: () => real('stack', .02, .15, { rate: .94 }), slide: (k = 1) => drag(.11 * k), jingle: async big => { if (!sound) return; ctx(); const b = await getReel(big ? 'retro-bigwin' : 'retro-win').catch(() => null); if (!b || !sound) return; const x = ac.createBufferSource(), g = ac.createGain(); x.buffer = b; g.gain.value = big ? .5 : .4; x.connect(g).connect(ac.destination); x.start() }, /* retro mode's win tune, for blackjack */ get sound() { return sound }, set sound(v) { sound = v; save() } };
  addEventListener('retro', () => { if (!ready) return; TH = THEMES[thm()]; dress(); restyle(); carpet(); paintDice(); buildSlots(); size(); draw() });
  return { bj, dump, load, boot, refresh, stats, _: { ambForce: v => { ambForce = v; ambNext = 0 }, get slotKit() { return slotKit }, get S() { return S }, get cam() { return cam }, draw: () => draw(), slots, physics, knocks, line, getVoice, get ac() { return ac }, get s() { return s }, get busy() { return busy }, fit: () => [fit.p, fit.t], getReel, get R() { return R }, motion, pay: (a, b, sp) => { vals = [a, b]; finish(a, b); hud(); settleChips(sp) }, scr: (x, z) => { const v = new THREE.Vector3(x, 0, z).project(cam), r = $('cv').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height] } } };
})();
