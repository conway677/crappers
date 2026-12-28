// Card counting: tags, true count, strategy charts with index plays, bet spread, quiz timing and drill questions. No drawing.
// Ships with Hi-Lo and plain basic strategy only. A private count (tags and indices) is pasted in by the player and kept on the
// device in localStorage. Never put one in this file, the tests or the public repo. Also runs in Node for tools/count_check.js.
const CNT = (() => {
  const B = typeof BJ !== 'undefined' ? BJ : require('./bj-engine.js');
  const HILO = { name: 'Hi-Lo', tags: [-1, 1, 1, 1, 1, 1, 0, 0, 0, -1], ins: { 2: 3, 6: 3 } }; // tags: ace, 2 to 9, ten
  const tag = (S, c) => S.tags[Math.min(9, c % 13)];
  const rc = (S, cards) => { let t = 0; for (const c of cards) t += tag(S, c); return t };

  /* ---------- true count ----------
     Decks left are read the way the player reads them, off the tray: the cards not in it, to the nearest quarter or half deck.
     Within a card of the mark half-way between two halves, both are fair: the first (more decks left) is shown, and either is accepted.
     The true count is cut: whole goes toward zero in whole counts (+4.7 is +4, -4.7 is -4); trunc goes toward zero in half
     counts (+2.7 is +2.5, -2.7 is -2.5); floor goes down in half counts (-2.7 is -3). */
  function divisors(decks, disc, est) { // decks left from the cards not in the tray, to the nearest quarter or half; within a card of a half-way mark both
    if (est === 'auto') est = decks > 2 ? 'half' : 'quarter'; const r = Math.max(0, decks * 52 - disc) / 52;
    if (est !== 'half') return [Math.max(.25, Math.round(r * 4) / 4)];
    const h = r * 2, f = h - Math.floor(h), lo = Math.max(.5, Math.floor(h) / 2), hi = Math.max(.5, Math.ceil(h) / 2);
    return Math.abs(f - .5) <= 1 / 26 && lo !== hi ? [hi, lo] : [Math.max(.5, Math.round(h) / 2)]
  }

  const half = (x, mode) => { if (mode === 'whole') return Math.trunc(Math.round(x * 1e6) / 1e6) || 0; const y = Math.round(x * 2 * 1e6) / 1e6; return (mode === 'floor' ? Math.floor(y) : Math.trunc(y)) / 2 || 0 };
  const tcs = (r, divs, mode) => [...new Set(divs.map(d => half(r / d, mode)))];
  // The true counts a decision is graded against, with some grace: any deck reading within one tray step (13 cards) of the real one,
  // and when the count cuts to 0, the side the running count is on too (RC -2 at TC 0 also counts as just below 0).
  function grades(rc, decks, disc, est, mode) {
    const out = new Set(), step = mode === 'whole' ? 1 : .5;
    for (const k of [0, -13, 13]) for (const t of tcs(rc, divisors(decks, Math.max(0, Math.min(decks * 52 - 13, disc + k)), est), mode)) { out.add(t); if (t === 0 && rc) out.add(Math.sign(rc) * step) }
    return [...out]
  }

  /* ---------- charts ----------
     A chart has one table per decision. Rows are keyed by hand, columns run dealer 2 to 10, then ace.
     A cell is Y (always), N (never) or an index { n, lt }: do it at TC >= n, or with lt, at TC < n.
     Tables and what Y means: hard and soft = hit, hardDouble and softDouble = double, split and splitDAS = split,
     surrender and surrenderPair = surrender. Hard and soft numbers mean "hit below n" (stand at n or more). */
  const TABLES = { hard: 'hit', soft: 'hit', hardDouble: 'double', softDouble: 'double', split: 'split', splitDAS: 'split', surrender: 'surrender', surrenderPair: 'surrender' };
  const YES = { hard: 'H', soft: 'H', hardDouble: 'D', softDouble: 'D', split: 'P', splitDAS: 'P', surrender: 'R', surrenderPair: 'R' };
  const NO = { hard: 'S', soft: 'S' };
  function cell(tb, s) {
    s = String(s).trim().replace('≥', '>=');
    if (s === YES[tb] || s === 'Y') return 'Y'; if (s === (NO[tb] || '-') || s === 'N' || s === '-') return 'N';
    const m = /^(<|>=)?\s*([+-]?\d+(\.\d+)?)$/.exec(s); if (!m) throw new Error(`"${s}" isn't a cell ${tb} understands`);
    const n = +m[2]; return { n, lt: m[1] === '<' || !m[1] && (tb === 'hard' || tb === 'soft') }
  }
  const rowKey = k => { k = String(k).toUpperCase().replace(/[\s,]/g, ''); return k === '1010' ? 'TT' : k }; // rows: 17, A7, AA, TT, 88
  function parse(text) { // the pasted count: returns { name, tags, ins, H17, S17 } or throws a plain message
    let o; try { o = typeof text === 'string' ? JSON.parse(text.trim().replace(/[“”]/g, '"')) : text } catch (e) { throw new Error('That isn’t a count file. Paste the whole thing, from { to }.') }
    if (o && o.system) o = o.system; // a backup holds the count under "system"
    const tags = o.tags; if (!Array.isArray(tags) || tags.length !== 10 || tags.some(t => typeof t !== 'number')) throw new Error('Tags need 10 numbers: ace, 2 to 9, then ten.');
    if (tags.reduce((a, b, i) => a + b * (i === 9 ? 4 : 1), 0) !== 0) throw new Error('Those tags don’t add up to zero over a deck. Check them.');
    const S = { name: String(o.count || o.name || 'My count').slice(0, 24), tags, ins: { 2: +((o.ins || {})[2] ?? 3), 6: +((o.ins || {})[6] ?? 3) } };
    for (const R of ['H17', 'S17']) {
      if (!o[R]) continue; const C = S[R] = {};
      for (const tb in o[R]) {
        if (!TABLES[tb]) throw new Error(`${R}: unknown table "${tb}".`); C[tb] = {};
        for (const k in o[R][tb]) { const cs = String(o[R][tb][k]).trim().split(/\s+/); if (cs.length !== 10) throw new Error(`${R} ${tb} ${k}: needs 10 cells, dealer 2 to ace, found ${cs.length}.`); C[tb][rowKey(k)] = cs.map(x => cell(tb, x)) }
      }
    }
    if (!S.H17 && !S.S17) throw new Error('No H17 or S17 chart found.'); return S
  }
  const indexCount = S => { let n = 0; for (const R of ['H17', 'S17']) for (const tb in S[R] || {}) for (const k in S[R][tb]) for (const c of S[R][tb][k]) if (typeof c === 'object') n++; return n };

  // which row a hand uses in each table
  const pairKey = v => v === 1 ? 'AA' : v === 10 ? 'TT' : `${v}${v}`, softKey = t => 'A' + (t - 11), col = up => { const v = B.val(up); return v === 1 ? 9 : v - 2 };
  const test = (c, tc) => c === 'Y' || c !== 'N' && (c.lt ? tc < c.n : tc >= c.n);
  /* The play for one hand at one true count. n: what the rules allow now (BJ.can). Returns { a, why: [index cells looked at] }.
     Order: surrender, split, double, then hit or stand. Without a chart for these rules it is plain basic strategy. */
  function play(S, cards, up, n, R, tc) {
    const C = S && S[R.h17 ? 'H17' : 'S17']; if (!C) return { a: B.basic(cards, up, n, R), why: [], basic: true };
    if (!n.hit) return { a: n.split ? 'split' : 'stand', why: [] }; // a split ace that drew an ace: resplit if allowed
    const why = [], j = col(up), { t, soft } = B.total(cards), v = B.val(cards[0]), pair = cards.length === 2 && B.val(cards[1]) === v;
    const look = (tb, k) => { const row = C[tb] && C[tb][k]; if (!row) return null; const c = row[j]; if (typeof c === 'object') why.push({ tb, k, j, c }); return test(c, tc) };
    if (n.surrender && (pair && (v === 7 || v === 8) && C.surrenderPair ? look('surrenderPair', pairKey(v)) : !soft && look('surrender', String(t)))) return { a: 'surrender', why };
    if (n.split && pair && look(R.das ? 'splitDAS' : 'split', pairKey(v))) return { a: 'split', why };
    if (n.double && (soft ? look('softDouble', softKey(t)) : look('hardDouble', String(t)))) return { a: 'double', why };
    if (soft) { if (t >= 19) return { a: 'stand', why }; const h = look('soft', softKey(t)); return { a: h === null ? t < 18 ? 'hit' : 'stand' : h ? 'hit' : 'stand', why } }
    if (t >= 18) return { a: 'stand', why }; if (t <= 11) return { a: 'hit', why };
    const h = look('hard', String(t)); return { a: h === null ? B.basic(cards, up, { hit: true, stand: true }, R) : h ? 'hit' : 'stand', why }
  }
  const insIndex = (S, decks) => (S || HILO).ins[decks > 2 ? 6 : 2];

  // words for an index cell: "stand at TC +0 or more", "surrender below TC +2"
  const sgn = x => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x);
  const VERB = { hard: 'stand', soft: 'stand', hardDouble: 'double', softDouble: 'double', split: 'split', splitDAS: 'split', surrender: 'surrender', surrenderPair: 'surrender' };
  const HS = tb => tb === 'hard' || tb === 'soft', more = w => HS(w.tb) ? w.lt : !w.lt; // hit/stand cells are stored as "hit below n", but said as "stand at n or more"
  const words = w => more({ tb: w.tb, lt: w.c.lt }) ? `${VERB[w.tb]} at TC ${sgn(w.c.n)} or more` : `${VERB[w.tb]} below TC ${sgn(w.c.n)}`;
  const drillOp = d => more(d) ? '≥' : '<';

  /* ---------- bet spread ----------
     Rows (17): -4 and below, -3, -2, -1, then TC 0 to 12 (12 means 12 and up). A half count uses the row below it (+2.5 bets
     the +2 row, -0.5 the -1 row). Saved 14-row spreads (below 0, 0 to 12) are widened with rows14to17.
     A row holds an amount a hand, 'min' (the table minimum) or blank. 0 means sit out (wong out). Blank rows aren't graded.
     Each row also says how many hands to play there: 1 or 2. */
  const ROWS = 17, spreadRow = tc => { const f = Math.floor(tc); return f < 0 ? (f <= -4 ? 0 : 4 + f) : 4 + Math.min(12, f) };
  const rowName = i => i === 0 ? '−4 and below' : i === 16 ? '+12 and up' : 'TC ' + (i < 4 ? '−' + (4 - i) : i === 4 ? '0' : '+' + (i - 4));
  const rows14to17 = (a, fill) => !Array.isArray(a) ? a : a.length === 14 ? [a[0], a[0], a[0], a[0], ...a.slice(1)] : a.length < 17 ? [...a, ...Array(17 - a.length).fill(fill)] : a;
  const spreadBet = (sp, tc, min) => { const v = sp && sp[spreadRow(tc)]; if (v === 'min') return min ?? null; return v === '' || v == null || isNaN(v) ? null : +v };
  const spreadHands = (hs, tc) => hs && hs[spreadRow(tc)] === 2 ? 2 : 1;

  /* ---------- count checks in test-out mode ----------
     6 decks: 6 to 10 a shoe with at least 5 hands between. 2 decks: 4 to 8 with at least 3 between.
     The number and the rounds are picked when the shoe starts, from the rounds the cut card is likely to allow.
     If the shoe can't fit the minimum with the gaps (two hands, shallow cut), the gap rule wins. */
  const QUIZ = { 6: [6, 10, 5], 2: [4, 8, 3] };
  function quizPlan(decks, roundsEst, rnd) { // picks the rounds up front, spread at random with the gaps kept
    const [lo, hi, gap] = QUIZ[decks > 2 ? 6 : 2], use = Math.max(1, Math.floor(roundsEst)), fit = Math.max(1, Math.floor((use - 1) / gap) + 1);
    const target = Math.min(fit, lo + rnd(hi - lo + 1)), slack = Math.max(0, use - 1 - (target - 1) * gap);
    const e = Array.from({ length: target }, () => rnd(slack + 1)).sort((a, b) => a - b);
    return { r: 0, asked: 0, last: -99, target, gap, at: e.map((x, i) => 1 + i * gap + x), right: 0, miss: [] }
  }
  function quizNow(q, roundsLeft, rnd) { // after round q.r has finished; catches up if the shoe is running short
    if (q.asked >= q.target || q.r - q.last < q.gap) return false; const need = q.target - q.asked;
    return need >= Math.floor(Math.max(0, roundsLeft) / q.gap) + 1 || q.r >= (q.at ? q.at[q.asked] : 0)
  }

  /* ---------- drills ---------- */
  const DCOL = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
  // drill segments: which tables each one covers
  const SEG = { hs: ['hard', 'soft'], hd: ['hardDouble'], sd: ['softDouble'], sp: ['split', 'splitDAS'], sr: ['surrender', 'surrenderPair'], ins: ['ins'] };
  const SEGNAME = { hs: 'Hit / stand', hd: 'Hard doubles', sd: 'Soft doubles', sp: 'Splits', sr: 'Surrenders', ins: 'Insurance' };
  function drillItems(S, which, segs) { // every index cell for H17, S17 or both, plus insurance; segs: only these segments (all if left out)
    const on = new Set((segs && segs.length ? segs : Object.keys(SEG)).flatMap(g => SEG[g] || [])), L = [];
    for (const R of which === 'both' ? ['H17', 'S17'] : [which]) {
      const C = S && S[R]; if (!C) continue;
      for (const tb in C) if (on.has(tb)) for (const k in C[tb]) C[tb][k].forEach((c, j) => { if (typeof c === 'object') L.push({ R, tb, k, j, n: c.n, lt: !!c.lt }) })
    }
    if (S && (S.H17 || S.S17) && on.has('ins')) for (const d of [2, 6]) L.push({ R: which === 'both' ? 'H17' : which, tb: 'ins', k: d, j: 9, n: S.ins[d], lt: false });
    return L
  }
  function cellItem(S, m) { // the drill question for one remembered cell { R, tb, k, j }, if the count still has an index there
    if (!S) return null; if (m.tb === 'ins') return { R: m.R || 'H17', tb: 'ins', k: +m.k, j: 9, n: S.ins[m.k > 2 ? 6 : 2], lt: false };
    const c = S[m.R] && S[m.R][m.tb] && S[m.R][m.tb][m.k] && S[m.R][m.tb][m.k][m.j]; return c && typeof c === 'object' ? { R: m.R, tb: m.tb, k: m.k, j: m.j, n: c.n, lt: !!c.lt } : null
  }
  const NAMES = { hard: 'Hard hit/stand', soft: 'Soft hit/stand', hardDouble: 'Hard double', softDouble: 'Soft double', split: 'Split, no DAS', splitDAS: 'Split, DAS', surrender: 'Surrender', surrenderPair: 'Surrender, pair', ins: 'Insurance' };
  const drillVerb = d => d.tb === 'ins' ? 'Insure' : { hard: 'Stand', soft: 'Stand' }[d.tb] || VERB[d.tb][0].toUpperCase() + VERB[d.tb].slice(1);
  function drillHand(d, rnd) { // two player cards and the dealer's up card that land on this cell
    const card = v => { const r = v === 1 ? 0 : v === 10 ? 9 + rnd(4) : v - 1; return r + 13 * rnd(4) }, k = String(d.k), up = card(d.j === 9 ? 1 : d.j + 2);
    if (d.tb === 'ins') { const a = 2 + rnd(9), b = 2 + rnd(9); return { cards: [card(a), card(b)], up } }
    if (/^A\d$/.test(k)) return { cards: [card(1), card(+k[1])], up };
    if (/^split|surrenderPair/.test(d.tb)) { const v = k[0] === 'A' ? 1 : k[0] === 'T' ? 10 : +k[0]; return { cards: [card(v), card(v)], up } }
    const t = +k, ok = []; for (let a = 2; a <= 10; a++) { const b = t - a; if (b >= 2 && b <= 10 && b !== a && a < b) ok.push([a, b]) } const [a, b] = ok[rnd(ok.length)] || [2, t - 2];
    return { cards: rnd(2) ? [card(a), card(b)] : [card(b), card(a)], up }
  }

  return { HILO, tag, rc, divisors, half, tcs, grades, parse, indexCount, play, insIndex, words, sgn, ROWS, spreadRow, rowName, rows14to17, spreadBet, spreadHands, QUIZ, quizPlan, quizNow, SEG, SEGNAME, drillItems, cellItem, drillHand, drillVerb, drillOp, NAMES, DCOL, TABLES };
})();
if (typeof module !== 'undefined') module.exports = CNT;
