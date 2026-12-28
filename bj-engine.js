// Blackjack rules only: no drawing, no sound. Also runs in Node for the checks in tools/bj_rules.js.
// A card is 0 to 51: rank is c % 13 (0 ace, 9 to 12 tens), suit is c / 13.
const BJ = (() => {
  const u32 = new Uint32Array(1);
  // Unbiased random number from 0 to n - 1. Values past the last whole multiple of n are thrown away.
  const secure = n => { const top = 4294967296 - 4294967296 % n; do crypto.getRandomValues(u32); while (u32[0] >= top); return u32[0] % n };
  const val = c => { const r = c % 13; return r > 8 ? 10 : r + 1 };
  const total = cs => { let t = 0, a = false; for (let i = 0; i < cs.length; i++) { const v = val(cs[i]); t += v; if (v === 1) a = true } return a && t < 12 ? { t: t + 10, soft: true } : { t, soft: false } };
  const T = cs => total(cs).t, natural = h => h.cards.length === 2 && !h.split && T(h.cards) === 21;
  const RULES = { decks: 6, h17: true, das: true, ls: true, rsa: false, pen: 4.5, vary: 0, bias: 0, errs: 0 }, MAX = 4; // MAX: hands per spot after splits
  const maxPen = d => d - .25;
  const ev = (g, o) => { if (g.ev) g.ev.push(o) };
  function mix(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), x = a[i]; a[i] = a[j]; a[j] = x } return a }
  function create(rules, bank, rnd) { const g = { rules: { ...RULES, ...rules }, bank, phase: 'bet', hands: [], dealer: [], cur: 0, ins: 0, ev: [] }; shuffle(g, rnd); return g }
  let RND = secure;
  function shuffle(g, rnd) { // a whole new shoe: every card back in, one burned
    if (rnd) RND = rnd; const n = g.rules.decks * 52, a = new Array(n); for (let i = 0; i < n; i++) a[i] = i % 52;
    const b = Math.max(-5, Math.min(5, Math.round(g.rules.bias || 0))), s = Math.sign(b) * SKEW[Math.abs(b)]; g.n = n; g.shoe = s ? skew(a, s) : mix(a, RND); g.disc = [g.shoe.pop()]; g.burn = 1; g.cut = false;
    const v = Math.round(g.rules.vary || 0); g.cutAt = Math.max(26, Math.min(n - 13, Math.round(g.rules.pen * 52) + (v ? RND(2 * v + 1) - v : 0))); ev(g, { t: 'shuffle' }) // vary: the cut card lands up to that many cards either side of pen
  }
  // Skewed shoe for practice (rules.bias, -5 to 5): every card gets a random key nudged by its count tag, and the highest keys come out first.
  // Below 0, high cards come early and the count runs negative for the rest of the shoe; above 0, the reverse. Still every card exactly once.
  const SKEW = [0, .02, .04, .07, .1, .14]; // the count jumps by about 4, 9, 16, 23 or 32 per 6 decks early on, then holds
  let W = c => { const r = c % 13; return r === 0 || r > 8 ? -1 : r < 6 ? 1 : 0 }; // Hi-Lo unless the table hands in the player's own count
  function skew(a, s) {
    let m = 0; for (let c = 0; c < 13; c++) m = Math.max(m, Math.abs(W(c))); m = m || 1;
    const k = a.map(c => RND(1 << 30) / (1 << 30) + s * W(c) / m); return a.map((_, i) => i).sort((x, y) => k[x] - k[y]).map(i => a[i])
  }
  function draw(g) {
    if (!g.shoe.length) { g.shoe = mix(g.disc, RND); g.disc = []; g.burn = 0; g.cut = true; ev(g, { t: 'reshuffle' }) } // only with a very deep cut card: the discards go back in so the round can finish
    const c = g.shoe.pop(); if (!g.cut && g.n - g.shoe.length >= (g.cutAt || g.rules.pen * 52)) { g.cut = true; ev(g, { t: 'cut' }) } return c
  }
  const give = (g, i) => { const c = draw(g); g.hands[i].cards.push(c); ev(g, { t: 'card', to: i, c }); return c };
  function deal(g, bets) { // bets: [{ spot, bet }]
    const sum = bets.reduce((a, b) => a + b.bet, 0); if (g.phase !== 'bet' || !bets.length || sum > g.bank) return false;
    if (g.cut) shuffle(g); g.bank -= sum; g.cur = 0; g.ins = 0; g.err = null; g.pick = undefined; g.dealer = []; g.up = false;
    g.hands = bets.map(b => ({ spot: b.spot, bet: b.bet, cards: [], split: false, aces: false, done: false, dbl: false, sur: false, res: '', pay: 0 })); g.start = g.bank + sum;
    const no = Math.max(0, Math.min(6, g.opp | 0)); g.oth = Array.from({ length: no }, () => []); // other players at the table (first base side): dealt first, play basic strategy before you
    for (let k = 0; k < 2; k++) { for (let j = 0; j < no; j++) { const c = draw(g); g.oth[j].push(c); ev(g, { t: 'ocard', o: j, c }) } for (let i = 0; i < g.hands.length; i++) give(g, i); const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c, down: k === 1 }) }
    if (val(g.dealer[0]) === 1) { g.phase = 'ins'; return true } if (val(g.dealer[0]) === 10) peek(g); else { others(g); next(g) } return true
  }
  function insure(g, yes) { // all hands or none, half of each bet
    if (g.phase !== 'ins') return false; const cost = insCost(g); if (yes && cost <= g.bank) { g.ins = cost; g.bank -= cost; ev(g, { t: 'ins' }) } peek(g); return true
  }
  const insCost = g => g.hands.reduce((a, h) => a + h.bet / 2, 0);
  function peek(g) { const bj = T(g.dealer) === 21; ev(g, { t: 'peek', bj }); if (bj) { flip(g); settle(g) } else { others(g); next(g) } }
  function others(g) { // each other player plays basic strategy without splitting: hits, doubles take one card
    for (let j = 0; j < (g.oth || []).length; j++) { const h = g.oth[j]; for (let n = 0; n < 9 && T(h) < 21; n++) { const a = basic(h, g.dealer[0], { hit: 1, stand: 1, double: h.length === 2 }, g.rules); if (a !== 'hit' && a !== 'double') break; const c = draw(g); h.push(c); ev(g, { t: 'ocard', o: j, c }); if (a === 'double') break } }
  }
  const flip = g => { if (!g.up) { g.up = true; ev(g, { t: 'hole', c: g.dealer[1] }) } };
  function can(g) {
    const n = {}; if (g.phase !== 'play') return n; const h = g.hands[g.cur], two = h.cards.length === 2, money = g.bank >= h.bet; let k = 0; for (const x of g.hands) if (x.spot === h.spot) k++;
    if (h.aces) { n.stand = true; n.split = two && money && k < MAX && g.rules.rsa && val(h.cards[1]) === 1; return n } // a split ace that drew another ace: resplit (RSA) or stand, nothing else
    n.hit = n.stand = true; n.double = two && money && (!h.split || g.rules.das); n.surrender = two && !h.split && g.rules.ls;
    n.split = two && money && k < MAX && !h.aces && val(h.cards[0]) === val(h.cards[1]); return n
  }
  function act(g, a) {
    if (!can(g)[a]) return false; const h = g.hands[g.cur];
    if (a === 'stand') h.done = true;
    else if (a === 'hit') give(g, g.cur);
    else if (a === 'double') { g.bank -= h.bet; h.bet *= 2; h.dbl = h.done = true; ev(g, { t: 'double', i: g.cur }); give(g, g.cur) }
    else if (a === 'surrender') { h.sur = h.done = true; ev(g, { t: 'surrender', i: g.cur }) }
    else { g.bank -= h.bet; const c = h.cards.pop(), aces = val(c) === 1; h.split = true; h.aces = aces; g.hands.splice(g.cur + 1, 0, { ...h, cards: [c] }); ev(g, { t: 'split', i: g.cur }) }
    next(g); return true
  }
  function next(g) { // move on to the next hand that needs a decision, or to the dealer
    for (; g.cur < g.hands.length; g.cur++) {
      const h = g.hands[g.cur]; if (h.cards.length === 1) { ev(g, { t: 'turn', i: g.cur }); const c = give(g, g.cur); if (h.aces) { let k = 0; for (const x of g.hands) if (x.spot === h.spot) k++; h.done = !(g.rules.rsa && val(c) === 1 && k < MAX) } }
      if (!h.done && T(h.cards) < 21) { g.phase = 'play'; ev(g, { t: 'turn', i: g.cur }); return } if (T(h.cards) > 21) ev(g, { t: 'bust', i: g.cur }); h.done = true
    }
    ev(g, { t: 'turn', i: -1 }); flip(g); if (g.hands.some(h => !h.sur && T(h.cards) < 22 && !natural(h))) {
      let n = -1; if (g.plan && g.plan.due) { const ok = sim(g, 'ok'); if (ok) { // a planned dealer mistake: misplay the hand, or slip at the payout
        const good = g.hands.map(h => res(h, ok.dc)), L = slips(g, good, ok.dc); for (const k of ['short', g.rules.h17 ? 'h17s' : 's17h']) { const x = sim(g, k); if (x && score(g, g.hands.map(h => res(h, x.dc))) < score(g, good)) L.push({ k, x, good }) }
        const e = choose(L); g.pick = e && !e.x ? e : null; if (e && e.x) { n = e.x.dc.length - g.dealer.length; g.err = { k: e.k, at: e.x.at, t: e.x.t, fix: good } } } }
      if (n >= 0) while (n--) { const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c }) }
      else for (; ;) { const d = total(g.dealer); if (d.t > 17 || d.t === 17 && !(d.soft && g.rules.h17)) break; const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c }) }
    }
    settle(g)
  }
  // Dealer mistakes (rules.errs). Only ones that cost the player, and none glaring. g.plan = { due, money } is set by the table before the deal;
  // money false (a no-bet deal) leaves out short payouts. The mistake is kept in g.err until the player calls a foul (foul) or the round is cleared.
  function sim(g, k) { // the dealer's hand played out from the cards still in the shoe, without taking them: correctly, or with one misplay
    const dc = [...g.dealer]; let j = g.shoe.length, did = false, at = 0, t0 = 0;
    for (; ;) { const { t, soft } = total(dc), s17 = t === 17 && soft, hit = t < 17 || s17 && g.rules.h17;
      if (!did && (k === 'short' && hit && t > 12 || k === 'h17s' && s17 && g.rules.h17)) { did = true; t0 = t; break } // stands too soon
      if (!did && k === 's17h' && s17 && !g.rules.h17) { did = true; at = dc.length; t0 = t; if (!j) return null; dc.push(g.shoe[--j]); continue } // hits a soft 17 it should stand on
      if (!hit) break; if (!j) return null; dc.push(g.shoe[--j])
    }
    return k === 'ok' || did ? { dc, at, t: t0 } : null
  }
  const RK = { win: 2, blackjack: 2.5, push: 1, surrender: .5, lose: 0, bust: 0 }, score = (g, R) => R.reduce((a, x, i) => a + (g.hands[i].bet || 1) * RK[x.r], 0);
  const chipUnder = w => [1000, 500, 100, 25, 5, 1].find(d => d <= w / 3); // a short payout is one chip light, a chip small enough not to stand out
  function slips(g, R, dc) {
    const L = [], m = g.plan.money, d = T(dc), dbj = dc.length === 2 && d === 21;
    g.hands.forEach((h, i) => { const r = R[i].r, t = T(h.cards);
      if (r === 'win') L.push({ k: d > 21 ? 'dbust' : 'beat', i }); if (r === 'push') L.push({ k: 'push', i });
      if ((r === 'win' || r === 'push') && h.cards.length > 2 && t > 16) L.push({ k: 'fbust', i }); // called a bust on a 17 to 21 of three or more cards
      if (m && h.bet > 0) { if (r === 'win' && h.dbl) L.push({ k: 'sdbl', i }); if (r === 'blackjack') L.push({ k: 'sbj', i }); if (r === 'win' && !h.dbl && chipUnder(h.bet)) L.push({ k: 'swin', i }) }
    }); if (m && g.ins && dbj) L.push({ k: 'sins' }); return L
  }
  function choose(L) { if (!L.length) return null; const K = [...new Set(L.map(x => x.k))], k = K[RND(K.length)], M = L.filter(x => x.k === k); return M[RND(M.length)] } // each kind of mistake equally likely
  function res(h, dc) {
    const d = T(dc), dbj = dc.length === 2 && d === 21, t = T(h.cards), n = natural(h);
    if (h.sur) return { r: 'surrender', p: h.bet / 2 }; if (t > 21) return { r: 'bust', p: 0 }; if (n && !dbj) return { r: 'blackjack', p: h.bet * 2.5 }; if (dbj && !n) return { r: 'lose', p: 0 };
    if (dbj) return { r: 'push', p: h.bet }; if (d > 21 || t > d) return { r: 'win', p: h.bet * 2 }; if (t === d) return { r: 'push', p: h.bet }; return { r: 'lose', p: 0 }
  }
  function settle(g) {
    const d = T(g.dealer), dbj = g.dealer.length === 2 && d === 21, R = g.hands.map(h => res(h, g.dealer)); let ip = g.ins ? (dbj ? g.ins * 3 : 0) : 0;
    if (g.err) g.err.owed = g.err.fix.reduce((a, x, i) => a + x.p - R[i].p, 0); // a misplayed dealer hand
    else if (g.plan && g.plan.due) { const e = g.pick !== undefined ? g.pick : choose(slips(g, R, g.dealer)); if (e) { // a slip at the payout
      const fix = R.map(x => ({ ...x })), h = g.hands[e.i], x = R[e.i]; let owed;
      if (e.k === 'sins') { owed = g.ins; ip -= owed } else if (e.k === 'sdbl') owed = h.bet / 2; else if (e.k === 'sbj') owed = h.bet * (RND(2) ? .5 : .3); else if (e.k === 'swin') owed = chipUnder(h.bet); else { owed = x.p; x.r = e.k === 'fbust' ? 'bust' : 'lose' }
      if (e.k !== 'sins') x.p -= owed; g.err = { k: e.k, i: e.i, owed, fix, ip: ip + owed } } }
    if (g.ins) { g.bank += ip; ev(g, { t: 'insres', pay: ip }) }
    g.hands.forEach((h, i) => { const { r, p } = R[i]; h.res = r; h.pay = p; g.bank += p; ev(g, { t: 'res', i, r, pay: p }) }); g.phase = 'done'; g.net = g.bank - g.start
  }
  function foul(g) { // the player calls a dealer mistake: it is put right, as a floor would have it. Returns the mistake, or null if there wasn't one
    const e = g.err; if (g.phase !== 'done' || !e || e.called) return null; e.called = true;
    if (e.k === 'short' || e.k === 'h17s') for (; ;) { const d = total(g.dealer); if (d.t > 17 || d.t === 17 && !(d.soft && g.rules.h17)) break; const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c }) } // the dealer finishes drawing
    if (e.k === 's17h') { const x = g.dealer.splice(e.at); for (const c of x) g.disc.push(c); ev(g, { t: 'undeal', n: x.length }) } // the card drawn by mistake is taken off
    g.bank += e.owed; if (e.k === 'sins') ev(g, { t: 'fixins', pay: e.owed });
    else e.fix.forEach((f, i) => { const h = g.hands[i]; if (f.r !== h.res || f.p !== h.pay) { ev(g, { t: 'fix', i, r: f.r, pay: f.p, was: h.res, d: f.p - h.pay }); h.res = f.r; h.pay = f.p } });
    g.net = g.bank - g.start; return e
  }
  function collect(g) { if (g.phase !== 'done') return false; for (const h of g.oth || []) for (const c of h) g.disc.push(c); g.oth = []; for (const h of g.hands) for (const c of h.cards) g.disc.push(c); for (const c of g.dealer) g.disc.push(c); g.hands = []; g.dealer = []; g.phase = 'bet'; g.ins = 0; return true }

  // Basic strategy for 2 or more decks (total-dependent). Used by the checks now and for grading plays later.
  const inn = (x, a, b) => x >= a && x <= b;
  function basic(cards, up, n, R) {
    if (!n.hit) return n.split ? 'split' : 'stand'; // split ace waiting on a resplit
    const u = val(up) === 1 ? 11 : val(up), { t, soft } = total(cards), v = val(cards[0]), pair = cards.length === 2 && val(cards[1]) === v, H = R.h17;
    if (n.surrender && !soft) { if (t === 17 && u === 11 && H) return 'surrender'; if (t === 16 && (pair ? H && u === 11 : u > 8)) return 'surrender'; if (t === 15 && (u === 10 || H && u === 11)) return 'surrender' }
    if (n.split && pair) { const D = R.das; if (v === 1 || v === 8 || v === 9 && u !== 7 && u < 10 || v === 7 && u < 8 || v === 6 && inn(u, D ? 2 : 3, 6) || v === 4 && D && inn(u, 5, 6) || (v === 2 || v === 3) && inn(u, D ? 2 : 4, 7)) return 'split' }
    if (soft) {
      const dbl = t === 19 ? H && u === 6 : t === 18 ? inn(u, H ? 2 : 3, 6) : t === 17 ? inn(u, 3, 6) : t > 14 && t < 17 ? inn(u, 4, 6) : t < 15 && t > 12 && inn(u, 5, 6);
      if (dbl && n.double) return 'double'; return t > 18 || t === 18 && u < 9 ? 'stand' : 'hit'
    }
    if (n.double && (t === 11 && (u < 11 || H || R.decks < 3) || t === 10 && u < 10 || t === 9 && (inn(u, 3, 6) || R.decks < 3 && u === 2))) return 'double';
    return t > 16 || t > 12 && u < 7 || t === 12 && inn(u, 4, 6) ? 'stand' : 'hit'
  }
  const weigh = f => { W = f }; return { create, shuffle, foul, weigh, deal, insure, insCost, act, can, collect, total, val, natural, basic, maxPen, RULES, secure }
})();
if (typeof module !== 'undefined') module.exports = BJ;
