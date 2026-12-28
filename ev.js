// EV simulator: plays millions of rounds with the player's own count, index plays, true-count rounding, deck reading and bet spread,
// and reports win rate, standard deviation, SCORE, N0 and risk of ruin. Runs in a background worker so the table stays smooth.
// Every decision comes from CNT.play (the same code that grades the player at the table), precomputed into a lookup table:
// hand x dealer card x true count x what's allowed. Also runs in Node for tools/ev_check.js.
const EVSIM = (() => {
  const C = typeof CNT !== 'undefined' ? CNT : require('./count.js'), B = typeof BJ !== 'undefined' ? BJ : require('./bj-engine.js');
  const TCMIN = -40, TCN = 161; // true counts -40 to +40 in half counts
  const NID = 38; // hand ids: hard 4..21 (0..17), soft 12..21 (18..27), pairs A..T (28..37)
  const card = v => v === 1 ? 0 : v === 10 ? 9 : v - 1; // a card (0..51 rank) with this value
  function rep(id) { // cards that make this hand
    if (id >= 28) { const v = id - 27; return [card(v), card(v)] }
    if (id >= 18) { const t = id - 18 + 12; return t === 12 ? [0, 0] : [0, card(t - 11)] }
    const t = id + 4; if (t === 4) return [1, 1]; if (t === 21) return [9, 4, 5];
    for (let a = 2; a <= 10; a++) { const b = t - a; if (b > a && b <= 10) return [card(a), card(b)] }
    return [9, 9] // hard 20 as two tens
  }
  // Decision table. act[((id * 10 + up) * TCN + tc) * 8 + flags]; flags: 1 double allowed, 2 surrender allowed, 4 split allowed.
  // Codes: 0 stand, 1 hit, 2 double, 3 split, 4 surrender.
  const CODE = { stand: 0, hit: 1, double: 2, split: 3, surrender: 4 };
  function table(S, R) {
    const act = new Int8Array(NID * 10 * TCN * 8);
    for (let id = 0; id < NID; id++) { const cs = rep(id);
      for (let u = 1; u <= 10; u++) { const up = card(u), base = (id * 10 + (u - 1)) * TCN;
        for (let f = 0; f < 8; f++) { if ((f & 4) && id < 28) continue; const n = { hit: true, stand: true, double: !!(f & 1), surrender: !!(f & 2), split: !!(f & 4) };
          let last = null, lastA = 0;
          for (let k = 0; k < TCN; k++) { const tc = TCMIN + k / 2, p = C.play(S, cs, up, n, R, tc); const a = CODE[p.a] ?? 0; act[(base + k) * 8 + f] = a; if (!p.why.length && last === null) { lastA = a; last = k; for (let j = k + 1; j < TCN; j++) act[(base + j) * 8 + f] = a; break } }
        }
      }
    }
    return act
  }
  /* A job: everything the worker needs, plain numbers and typed arrays.
     o: { S (count system, null for basic strategy), R (rules: decks, h17, das, ls, rsa, pen), bj (3:2 = 1.5), spread (14 rows: amount, 'min', 0 or ''), hands (14 rows: 1 or 2),
          min, est ('auto', 'half', 'quarter', 'exact'), mode ('whole', 'trunc', 'floor'), others (other players, 0 to 6), wongOut (true: sit out where the spread says 0, false: bet min there) } */
  function job(o) {
    const S = o.S, R = { decks: o.R.decks, h17: !!o.R.h17, das: !!o.R.das, ls: !!o.R.ls, rsa: !!o.R.rsa }, sys = S || C.HILO;
    const bet = new Float64Array(14), hands = new Int8Array(14);
    for (let i = 0; i < 14; i++) { const v = o.spread ? o.spread[i] : ''; bet[i] = v === 'min' || v === '' || v == null ? o.min : +v === 0 ? (o.wongOut ? 0 : o.min) : +v; hands[i] = o.hands && o.hands[i] === 2 ? 2 : 1 }
    const tags = new Float64Array(11); for (let v = 1; v <= 10; v++) tags[v] = sys.tags[v === 1 ? 0 : v === 10 ? 9 : v - 1];
    const est = o.est === 'auto' ? (R.decks > 2 ? 'half' : 'quarter') : o.est;
    return { decks: R.decks, h17: R.h17 ? 1 : 0, das: R.das ? 1 : 0, ls: R.ls ? 1 : 0, rsa: R.rsa ? 1 : 0, cut: Math.round(o.R.pen * 52), bj: o.bj || 1.5, bet, hands, tags,
      est: est === 'quarter' ? 4 : est === 'half' ? 2 : 0, /* 0: exact decks left */ mode: o.mode === 'whole' ? 0 : o.mode === 'floor' ? 2 : o.mode === 'wfloor' ? 3 : 1, ins: S ? C.insIndex(S, R.decks) : 99, others: o.others || 0, seat: o.seat === false ? 0 : 1, peek10: o.peek10 === false ? 0 : 1,
      act: table(S, R), basic: table(null, R), TCMIN, TCN }
  }

  /* ---------- the simulation itself: no objects, no allocation inside the loop ---------- */
  function core(J, rounds, seed) {
    let s0 = seed | 0 || 1, s1 = 0x9e3779b9, s2 = 0x243f6a88, s3 = 0xb7e15162; // xoshiro128**
    const rnd = () => { const r = Math.imul(rotl(Math.imul(s1, 5), 7), 9), t = s1 << 9; s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t; s3 = rotl(s3, 11); return r >>> 0 }, rotl = (x, k) => x << k | x >>> (32 - k);
    for (let i = 0; i < 20; i++) rnd();
    const N = J.decks * 52, shoe = new Uint8Array(N); let pos = 0, rc = 0, disc = 0, cutHit = false;
    for (let i = 0; i < N; i++) { const r = i % 13; shoe[i] = r >= 9 ? 10 : r + 1 }
    const tg = J.tags, act = J.act, bas = J.basic, TCN = J.TCN, ZERO = -J.TCMIN * 2;
    const shuffle = () => { for (let i = N - 1; i > 0; i--) { const j = rnd() % (i + 1), x = shoe[i]; shoe[i] = shoe[j]; shoe[j] = x } pos = 1; disc = 1; rc = 0; cutHit = false }; // one card burned, never seen
    const draw = () => { if (pos >= N) { shuffle() } const c = shoe[pos++]; if (pos >= J.cut) cutHit = true; return c };
    const divisor = () => { const r = (N - disc) / 52; if (J.est === 4) return Math.max(.25, Math.round(r * 4) / 4); if (J.est === 2) return Math.max(.5, Math.round(r * 2) / 2); return Math.max(1 / 52, r) };
    const cut = x => { if (J.mode === 0) return Math.trunc(Math.round(x * 1e6) / 1e6); if (J.mode === 3) return Math.floor(Math.round(x * 1e6) / 1e6); const y = Math.round(x * 2e6) / 1e6; return (J.mode === 2 ? Math.floor(y) : Math.trunc(y)) / 2 };
    const tcIdx = tc => { let k = Math.round(tc * 2) + ZERO; return k < 0 ? 0 : k >= TCN ? TCN - 1 : k };
    // hands: up to 8 for the player (2 spots x 4) plus others; parallel arrays
    const MH = 8 + 6 * 4, hT = new Int8Array(MH), hSoft = new Int8Array(MH), hN = new Int8Array(MH), hV1 = new Int8Array(MH), hPair = new Int8Array(MH), hSplit = new Int8Array(MH), hAces = new Int8Array(MH),
      hDone = new Int8Array(MH), hBet = new Float64Array(MH), hSur = new Int8Array(MH), hSpot = new Int8Array(MH), hMine = new Int8Array(MH);
    let nh = 0;
    const add = (i, v) => { let t = hT[i] + v, s = hSoft[i]; if (v === 1 && !s && t + 10 <= 21) { t += 10; s = 1 } if (t > 21 && s) { t -= 10; s = 0 } hT[i] = t; hSoft[i] = s; if (hN[i] === 0) hV1[i] = v; hN[i]++; hPair[i] = hN[i] === 2 && hV1[i] === v ? 1 : 0; rc += tg[v] };
    const newHand = (spot, bet, mine) => { const i = nh++; hT[i] = 0; hSoft[i] = 0; hN[i] = 0; hV1[i] = 0; hPair[i] = 0; hSplit[i] = 0; hAces[i] = 0; hDone[i] = 0; hBet[i] = bet; hSur[i] = 0; hSpot[i] = spot; hMine[i] = mine; return i };
    const idOf = i => hPair[i] ? 27 + hV1[i] : hSoft[i] ? 18 + hT[i] - 12 : (hT[i] < 4 ? 0 : hT[i] - 4);
    let sumW = 0, sumW2 = 0, sumI = 0, played = 0, seen = 0, insT = 0;
    const tcHist = new Float64Array(TCN), tcWin = new Float64Array(TCN), tcBet = new Float64Array(TCN), tcW2 = new Float64Array(TCN), tcPl = new Float64Array(TCN);
    shuffle();
    for (let r = 0; r < rounds; r++) {
      if (cutHit) shuffle();
      const div = divisor(), tcB = cut(rc / div), row = tcB < 0 ? 0 : 1 + Math.min(12, Math.floor(tcB)), bet = J.bet[row], sit = bet <= 0, myN = sit ? 0 : J.hands[row];
      nh = 0; const used0 = pos;
      for (let k = 0; k < J.others; k++) newHand(10 + k, 0, 0); if (sit && (!J.others || J.seat)) newHand(9, 0, 0); // sitting out: your seat is still dealt (as CVCX counts it) unless others are there and you chose an empty seat
      const me0 = nh; for (let k = 0; k < myN; k++) newHand(k, bet, 1);
      // deal two rounds, dealer up card then hole (hole not seen yet)
      for (let i = 0; i < nh; i++) add(i, draw()); const up = draw(); rc += tg[up];
      for (let i = 0; i < nh; i++) add(i, draw()); const hole = draw();
      let W = 0, ins = 0;
      if (up === 1 && myN) { const t = cut(rc / div); if (t >= J.ins) { ins = bet * myN / 2; insT++ } }
      const late = !J.peek10 && up === 10 && hole === 1, dBJ = !late && ((up === 1 && hole === 10) || (up === 10 && hole === 1)); // no peek on a ten: the blackjack shows only after everyone plays
      if (dBJ) { rc += tg[hole]; W += ins * 2; for (let i = me0; i < nh; i++) if (!(hN[i] === 2 && hT[i] === 21)) W -= hBet[i] }
      else {
        W -= ins;
        // each hand in turn; a hand of one card (after a split) gets its second card when its turn comes
        for (let i = 0; i < nh; i++) {
          if (hN[i] === 2 && hT[i] === 21 && !hSplit[i]) { hDone[i] = 2; continue } // natural
          for (; ;) {
            if (hN[i] === 1) { add(i, draw()); if (hAces[i] && !(J.rsa && hV1[i] === 1 && hN[i] === 2 && hPair[i])) { hDone[i] = 1; break } }
            if (hT[i] >= 21) { hDone[i] = 1; break }
            let spot = 0; for (let j = 0; j < nh; j++) if (hSpot[j] === hSpot[i]) spot++;
            const two = hN[i] === 2, f = (two && (!hSplit[i] || J.das) ? 1 : 0) | (two && !hSplit[i] && J.ls ? 2 : 0) | (two && hPair[i] && spot < 4 ? 4 : 0);
            if (hAces[i]) { if (f & 4) { /* resplit aces */ } else { hDone[i] = 1; break } }
            const tc = hMine[i] ? cut(rc / div) : 0, a = (hMine[i] ? act : bas)[((idOf(i) * 10 + (up - 1)) * TCN + (hMine[i] ? tcIdx(tc) : ZERO)) * 8 + f];
            if (a === 0) { hDone[i] = 1; break }
            if (a === 1) { add(i, draw()); continue }
            if (a === 2) { hBet[i] *= 2; add(i, draw()); hDone[i] = 1; break }
            if (a === 4) { hSur[i] = 1; hDone[i] = 1; break }
            // split: this hand keeps its first card, a new hand right after it takes the second
            const v = hV1[i], j = nh; for (let x = nh; x > i + 1; x--) { hT[x] = hT[x - 1]; hSoft[x] = hSoft[x - 1]; hN[x] = hN[x - 1]; hV1[x] = hV1[x - 1]; hPair[x] = hPair[x - 1]; hSplit[x] = hSplit[x - 1]; hAces[x] = hAces[x - 1]; hDone[x] = hDone[x - 1]; hBet[x] = hBet[x - 1]; hSur[x] = hSur[x - 1]; hSpot[x] = hSpot[x - 1]; hMine[x] = hMine[x - 1] }
            nh = j + 1; const k = i + 1; hBet[k] = hBet[i]; hSpot[k] = hSpot[i]; hMine[k] = hMine[i]; hDone[k] = 0; hSur[k] = 0;
            for (const x of [i, k]) { hT[x] = v === 1 ? 11 : v; hSoft[x] = v === 1 ? 1 : 0; hN[x] = 1; hV1[x] = v; hPair[x] = 0; hSplit[x] = 1; hAces[x] = v === 1 ? 1 : 0 }
          }
        }
        rc += tg[hole]; let dT = up + hole, dS = (up === 1 || hole === 1) ? 1 : 0; if (dS) dT += 10;
        if (late) { for (let i = me0; i < nh; i++) { if (!hMine[i]) continue; if (!(hDone[i] === 2)) W -= hSur[i] ? hBet[i] / 2 : hBet[i] } } else {
        let live = false; for (let i = 0; i < nh; i++) if (!hSur[i] && hT[i] <= 21 && hDone[i] !== 2) { live = true; break }
        if (live) for (; ;) { if (dT > 17 || dT === 17 && !(dS && J.h17)) break; const c = draw(); rc += tg[c]; dT += c; if (c === 1 && !dS && dT + 10 <= 21) { dT += 10; dS = 1 } if (dT > 21 && dS) { dT -= 10; dS = 0 } }
        for (let i = me0; i < nh; i++) {
          if (!hMine[i]) continue; const b = hBet[i];
          if (hDone[i] === 2) W += b * J.bj; else if (hSur[i]) W -= b / 2; else if (hT[i] > 21) W -= b; else if (dT > 21 || hT[i] > dT) W += b; else if (hT[i] < dT) W -= b;
        }
      } }
      disc += pos - used0; if (pos < used0) disc = pos; // a reshuffle in the middle of a round
      seen++; if (myN) { played++; sumW += W; sumW2 += W * W; sumI += bet * myN; const k = tcIdx(tcB); tcHist[k]++; tcWin[k] += W; tcBet[k] += bet * myN; tcPl[k]++; tcW2[k] += (W / bet) * (W / bet) }
      else { const k = tcIdx(tcB); tcHist[k]++ }
    }
    return { seen, played, sumW, sumW2, sumI, insT, tcHist, tcWin, tcBet, tcW2, tcPl }
  }

  function merge(a, b) { if (!a) return b; const o = { seen: a.seen + b.seen, played: a.played + b.played, sumW: a.sumW + b.sumW, sumW2: a.sumW2 + b.sumW2, sumI: a.sumI + b.sumI, insT: a.insT + b.insT, tcHist: a.tcHist.slice(), tcWin: a.tcWin.slice(), tcBet: a.tcBet.slice(), tcW2: a.tcW2.slice(), tcPl: a.tcPl.slice() }; for (let i = 0; i < o.tcHist.length; i++) for (const k of ['tcHist', 'tcWin', 'tcBet', 'tcW2', 'tcPl']) o[k][i] += b[k][i]; return o }
  // the numbers people use: per round observed (sitting out counts as a round at $0)
  function stats(t, perHour, bank) {
    const n = t.seen, ev = t.sumW / n, sd = Math.sqrt(Math.max(0, t.sumW2 / n - ev * ev)), se = sd / Math.sqrt(n), avgBet = t.sumI / n, avgPlayed = t.played ? t.sumI / t.played : 0, /* like CVCX: average over every round, sat-out rounds at $0 */ edge = t.sumI ? t.sumW / t.sumI : 0;
    const di = sd ? 1000 * ev / sd : 0, n0 = ev > 0 ? (sd / ev) ** 2 : Infinity, ror = ev > 0 && bank ? Math.exp(-2 * ev * bank / (sd * sd)) : ev > 0 ? null : 1;
    return { rounds: n, played: t.played, ev, se, sd, avgBet, avgPlayed, n0Rounds: n0, edge, edgeSe: avgBet ? se / avgBet : 0, perHour: ev * perHour, perHourSe: se * perHour, sdHour: sd * Math.sqrt(perHour), di, score: di > 0 ? di * di : 0, n0, n0Hours: n0 / perHour, ror, insT: t.insT }
  }

  /* ---------- in the page: a worker made from this file's own code ---------- */
  function start(o, opts, onTick) { // returns { stop }; onTick(stats, done, totals). Runs on several workers at once
    const J = job(o), src = `const TCN=${J.TCN};const core=${core.toString()};onmessage=e=>{const{J,n,seed}=e.data;postMessage(core(J,n,seed))}`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const k = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)), ws = [], want = opts.rounds || 50e6, chunk = 250000, t0 = performance.now();
    let total = null, stopped = false, sent = 0, out = 0, fin = false;
    const send = w => { if (stopped || sent >= want) return false; const n = Math.min(chunk, want - sent); sent += n; out++; w.postMessage({ J, n, seed: (Math.random() * 4294967295) >>> 0 }); return true };
    const now = () => { if (!total) return null; const s = stats(total, opts.perHour, opts.bank); s.ms = performance.now() - t0; s.workers = k; return s };
    const finish = () => { if (fin) return; fin = true; for (const w of ws) w.terminate(); URL.revokeObjectURL(url); onTick(now(), true, total) }; // once, and at once: Stop doesn't wait for chunks in flight
    for (let i = 0; i < k; i++) { const w = new Worker(url); ws.push(w); w.onerror = () => { stopped = true; finish() }
      w.onmessage = e => { if (fin) return; out--; total = merge(total, e.data); const s = now();
        if (opts.target && s.perHourSe <= opts.target && total.seen > 2e6) stopped = true;
        if (!send(w) && !out) finish(); else onTick(s, false, total) } }
    for (const w of ws) send(w);
    return { stop() { stopped = true; finish() } }
  }
  return { job, core, merge, stats, start, table, rep, CODE }
})();
if (typeof module !== 'undefined') module.exports = EVSIM;
