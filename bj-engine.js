// Blackjack rules only: no drawing, no sound. Also runs in Node for the checks in tools/bj_rules.js.
// A card is 0 to 51: rank is c % 13 (0 ace, 9 to 12 tens), suit is c / 13.
const BJ = (() => {
  const u32 = new Uint32Array(1);
  // Unbiased random number from 0 to n - 1. Values past the last whole multiple of n are thrown away.
  const secure = n => { const top = 4294967296 - 4294967296 % n; do crypto.getRandomValues(u32); while (u32[0] >= top); return u32[0] % n };
  const val = c => { const r = c % 13; return r > 8 ? 10 : r + 1 };
  const total = cs => { let t = 0, a = false; for (let i = 0; i < cs.length; i++) { const v = val(cs[i]); t += v; if (v === 1) a = true } return a && t < 12 ? { t: t + 10, soft: true } : { t, soft: false } };
  const T = cs => total(cs).t, natural = h => h.cards.length === 2 && !h.split && T(h.cards) === 21;
  const RULES = { decks: 6, h17: true, das: true, ls: true, rsa: false, pen: 4.5 }, MAX = 4; // MAX: hands per spot after splits
  const maxPen = d => d - .25;
  const ev = (g, o) => { if (g.ev) g.ev.push(o) };
  function mix(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1), x = a[i]; a[i] = a[j]; a[j] = x } return a }
  function create(rules, bank, rnd) { const g = { rules: { ...RULES, ...rules }, bank, phase: 'bet', hands: [], dealer: [], cur: 0, ins: 0, ev: [] }; shuffle(g, rnd); return g }
  let RND = secure;
  function shuffle(g, rnd) { // a whole new shoe: every card back in, one burned
    if (rnd) RND = rnd; const n = g.rules.decks * 52, a = new Array(n); for (let i = 0; i < n; i++) a[i] = i % 52;
    g.n = n; g.shoe = mix(a, RND); g.disc = [g.shoe.pop()]; g.burn = 1; g.cut = false; ev(g, { t: 'shuffle' })
  }
  function draw(g) {
    if (!g.shoe.length) { g.shoe = mix(g.disc, RND); g.disc = []; g.burn = 0; g.cut = true; ev(g, { t: 'reshuffle' }) } // only with a very deep cut card: the discards go back in so the round can finish
    const c = g.shoe.pop(); if (!g.cut && g.n - g.shoe.length >= g.rules.pen * 52) { g.cut = true; ev(g, { t: 'cut' }) } return c
  }
  const give = (g, i) => { const c = draw(g); g.hands[i].cards.push(c); ev(g, { t: 'card', to: i, c }); return c };
  function deal(g, bets) { // bets: [{ spot, bet }]
    const sum = bets.reduce((a, b) => a + b.bet, 0); if (g.phase !== 'bet' || !bets.length || sum > g.bank) return false;
    if (g.cut) shuffle(g); g.bank -= sum; g.cur = 0; g.ins = 0; g.dealer = []; g.up = false;
    g.hands = bets.map(b => ({ spot: b.spot, bet: b.bet, cards: [], split: false, aces: false, done: false, dbl: false, sur: false, res: '', pay: 0 })); g.start = g.bank + sum;
    for (let k = 0; k < 2; k++) { for (let i = 0; i < g.hands.length; i++) give(g, i); const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c, down: k === 1 }) }
    if (val(g.dealer[0]) === 1) { g.phase = 'ins'; return true } if (val(g.dealer[0]) === 10) peek(g); else next(g); return true
  }
  function insure(g, yes) { // all hands or none, half of each bet
    if (g.phase !== 'ins') return false; const cost = insCost(g); if (yes && cost <= g.bank) { g.ins = cost; g.bank -= cost; ev(g, { t: 'ins' }) } peek(g); return true
  }
  const insCost = g => g.hands.reduce((a, h) => a + h.bet / 2, 0);
  function peek(g) { const bj = T(g.dealer) === 21; ev(g, { t: 'peek', bj }); if (bj) { flip(g); settle(g) } else next(g) }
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
    ev(g, { t: 'turn', i: -1 }); flip(g); if (g.hands.some(h => !h.sur && T(h.cards) < 22 && !natural(h))) for (; ;) { const d = total(g.dealer); if (d.t > 17 || d.t === 17 && !(d.soft && g.rules.h17)) break; const c = draw(g); g.dealer.push(c); ev(g, { t: 'dealer', c }) }
    settle(g)
  }
  function settle(g) {
    const d = T(g.dealer), dbj = g.dealer.length === 2 && d === 21; if (g.ins) { const p = dbj ? g.ins * 3 : 0; g.bank += p; ev(g, { t: 'insres', pay: p }) }
    g.hands.forEach((h, i) => {
      const t = T(h.cards), n = natural(h); let r, p;
      if (h.sur) { r = 'surrender'; p = h.bet / 2 } else if (t > 21) { r = 'bust'; p = 0 } else if (n && !dbj) { r = 'blackjack'; p = h.bet * 2.5 } else if (dbj && !n) { r = 'lose'; p = 0 }
      else if (dbj) { r = 'push'; p = h.bet } else if (d > 21 || t > d) { r = 'win'; p = h.bet * 2 } else if (t === d) { r = 'push'; p = h.bet } else { r = 'lose'; p = 0 }
      h.res = r; h.pay = p; g.bank += p; ev(g, { t: 'res', i, r, pay: p })
    }); g.phase = 'done'; g.net = g.bank - g.start
  }
  function collect(g) { if (g.phase !== 'done') return false; for (const h of g.hands) for (const c of h.cards) g.disc.push(c); for (const c of g.dealer) g.disc.push(c); g.hands = []; g.dealer = []; g.phase = 'bet'; g.ins = 0; return true }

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
  return { create, shuffle, deal, insure, insCost, act, can, collect, total, val, natural, basic, maxPen, RULES, secure }
})();
if (typeof module !== 'undefined') module.exports = BJ;
