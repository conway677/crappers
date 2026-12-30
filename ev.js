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
    const bet = new Float64Array(17), hands = new Int8Array(17);
    for (let i = 0; i < 17; i++) { const v = o.spread ? o.spread[i] : ''; bet[i] = v === 'min' || v === '' || v == null ? o.min : +v === 0 ? (o.wongOut ? 0 : o.min) : +v; hands[i] = o.hands && o.hands[i] === 2 ? 2 : 1 }
    const tags = new Float64Array(11); for (let v = 1; v <= 10; v++) tags[v] = sys.tags[v === 1 ? 0 : v === 10 ? 9 : v - 1];
    const est = o.est === 'auto' ? (R.decks > 2 ? 'half' : 'quarter') : o.est;
    return { decks: R.decks, h17: R.h17 ? 1 : 0, das: R.das ? 1 : 0, ls: R.ls ? 1 : 0, rsa: R.rsa ? 1 : 0, cut: +o.rps > 0 ? R.decks * 52 : Math.round(o.R.pen * 52), rps: +o.rps > 0 ? +o.rps : 0, bj: o.bj || 1.5, bet, hands, tags,
      est: est === 'quarter' ? 4 : est === 'half' ? 2 : 0, /* 0: exact decks left */ mode: o.mode === 'whole' ? 0 : o.mode === 'floor' ? 2 : o.mode === 'wfloor' ? 3 : 1, ins: S ? C.insIndex(S, R.decks) : 99, others: o.others || 0, seat: o.seat === false ? 0 : 1, peek10: o.peek10 === false ? 0 : 1, dbl: o.dbl | 0, first: o.first ? 1 : 0, tcs: o.tcs ? 1 : 0, hm: o.hm == null ? 1 : o.hm | 0, delay: Math.max(0, o.delay | 0), mid: o.mid ? 1 : 0, /* mid: deck estimate updated with the cards dealt this round before each decision (CVData's count recalculations) */ /* delay: after you wong out, sit out at least this many rounds (CVData's reentry delay); a shuffle lets you back in */ /* other players' cards in your playing count: 0 counted when dealt; 1 counted when that player's hand is played (CVData face up); 2 pitched: face down until they bust, show a blackjack, split or the round ends */ /* doubling: 0 any two cards, 1 hard 9-11, 2 hard 10-11 */
      act: table(S, R), basic: table(null, R), TCMIN, TCN,
      /* mistakes, as chances: a bet one row too low (eB) or too high (eH), an index play missed (basic played instead), insurance the wrong way, the count off by one for a round */
      eB: o.err ? +o.err.b || 0 : 0, eH: o.err ? +o.err.h || 0 : 0, eI: o.err ? +o.err.i || 0 : 0, eN: o.err ? +o.err.n || 0 : 0, eC: o.err ? +o.err.c || 0 : 0 }
  }

  /* ---------- the simulation itself: no objects, no allocation inside the loop ---------- */
  function core(J, rounds, seed) {
    let s0 = seed | 0 || 1, s1 = 0x9e3779b9, s2 = 0x243f6a88, s3 = 0xb7e15162; // xoshiro128**
    const rnd = () => { const r = Math.imul(rotl(Math.imul(s1, 5), 7), 9), t = s1 << 9; s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t; s3 = rotl(s3, 11); return r >>> 0 }, rotl = (x, k) => x << k | x >>> (32 - k);
    for (let i = 0; i < 20; i++) rnd();
    let ex = (Math.imul(seed | 0, 2654435761) >>> 0) || 1; const ern = () => { ex ^= ex << 13; ex ^= ex >>> 17; ex ^= ex << 5; return (ex >>> 0) / 4294967296 }; // mistakes draw from their own stream, so the cards stay the same
    const N = J.decks * 52, shoe = new Uint8Array(N); let pos = 0, rc = 0, disc = 0, cutHit = false;
    for (let i = 0; i < N; i++) { const r = i % 13; shoe[i] = r >= 9 ? 10 : r + 1 }
    const tg = J.tags, act = J.act, bas = J.basic, TCN = J.TCN, ZERO = -J.TCMIN * 2;
    let shoes = 0; const shuffle = () => { shoes++; for (let i = N - 1; i > 0; i--) { const j = rnd() % (i + 1), x = shoe[i]; shoe[i] = shoe[j]; shoe[j] = x } pos = 1; disc = 1; rc = 0; cutHit = false; rd = 0 }; let rd = 0; // rd: rounds since the shuffle (for a fixed number of rounds a deal) // one card burned, never seen
    const draw = () => { if (pos >= N) { shuffle() } const c = shoe[pos++]; if (pos >= J.cut) cutHit = true; return c };
    const divisor = (gone = disc) => { /* half-way rounds down, as estimating the discards (CVData) */ const r = (N - gone) / 52; if (J.est === 4) return Math.max(.25, Math.ceil(r * 4 - .5) / 4); if (J.est === 2) return Math.max(.5, Math.ceil(r * 2 - .5) / 2); return Math.max(1 / 52, r) };
    const cut = x => { if (J.mode === 0) return Math.trunc(Math.round(x * 1e6) / 1e6); if (J.mode === 3) return Math.floor(Math.round(x * 1e6) / 1e6); const y = Math.round(x * 2e6) / 1e6; return (J.mode === 2 ? Math.floor(y) : Math.trunc(y)) / 2 };
    const tcIdx = tc => { let k = Math.round(tc * 2) + ZERO; return k < 0 ? 0 : k >= TCN ? TCN - 1 : k };
    // hands: up to 8 for the player (2 spots x 4) plus others; parallel arrays
    const MH = 8 + 6 * 4, hT = new Int8Array(MH), hSoft = new Int8Array(MH), hN = new Int8Array(MH), hV1 = new Int8Array(MH), hPair = new Int8Array(MH), hSplit = new Int8Array(MH), hAces = new Int8Array(MH),
      hDone = new Int8Array(MH), hBet = new Float64Array(MH), hSur = new Int8Array(MH), hSpot = new Int8Array(MH), hMine = new Int8Array(MH), hHid = new Int8Array(MH);
    let hid = 0; const show = i => { hid -= hHid[i]; hHid[i] = 0 }, hide = (i, v) => { if (J.hm && !hMine[i]) { hHid[i] += tg[v]; hid += tg[v] } };
    let nh = 0;
    const add = (i, v) => { let t = hT[i] + v, s = hSoft[i]; if (v === 1 && !s && t + 10 <= 21) { t += 10; s = 1 } if (t > 21 && s) { t -= 10; s = 0 } hT[i] = t; hSoft[i] = s; if (hN[i] === 0) hV1[i] = v; hN[i]++; hPair[i] = hN[i] === 2 && hV1[i] === v ? 1 : 0; rc += tg[v] };
    const newHand = (spot, bet, mine) => { const i = nh++; hT[i] = 0; hSoft[i] = 0; hN[i] = 0; hV1[i] = 0; hPair[i] = 0; hSplit[i] = 0; hAces[i] = 0; hDone[i] = 0; hBet[i] = bet; hSur[i] = 0; hSpot[i] = spot; hMine[i] = mine; hHid[i] = 0; return i };
    const idOf = i => hPair[i] ? 27 + hV1[i] : hSoft[i] ? 18 + hT[i] - 12 : (hT[i] < 4 ? 0 : hT[i] - 4);
    let sumW = 0, sumW2 = 0, sumI = 0, played = 0, seen = 0, insT = 0;
    const tcHist = new Float64Array(TCN), tcWin = new Float64Array(TCN), tcBet = new Float64Array(TCN), tcW2 = new Float64Array(TCN), tcPl = new Float64Array(TCN);
    shuffle();
    let inT = 1, wait = 0;
    for (let r = 0; r < rounds; r++) {
      if (cutHit || (J.rps && rd >= J.rps)) { shuffle(); inT = 1; wait = 0 }
      rd++;
      const div = divisor(), tcB = cut(rc / div), sh = J.eC && ern() < J.eC ? (ern() < .5 ? -1 : 1) : 0, fl = Math.floor(tcB + sh); let row = fl < 0 ? (fl <= -4 ? 0 : 4 + fl) : 4 + Math.min(12, fl); // the spread's 17 rows: -4 and below, -3 … +12 and up
      if (J.eB || J.eH) { const u = ern(); if (u < J.eB) row = Math.max(0, row - 1); else if (u < J.eB + J.eH) row = Math.min(16, row + 1) } const bet = J.bet[row];
      let sit = bet <= 0;
      if (sit && inT) { inT = 0; wait = J.delay } // wonging out: the round you leave counts as the first one out
      if (!inT) { if (wait > 0) { sit = true; wait-- } else if (!sit) inT = 1 }
      const myN = sit ? 0 : J.hands[row];
      nh = 0; const used0 = pos;
      // seats: others at first base act before you (you see their hits), or you at first base act before them
      if (!J.first) for (let k = 0; k < J.others; k++) newHand(10 + k, 0, 0);
      if (sit && (!J.others || J.seat)) newHand(9, 0, 0); // sitting out: your seat is still dealt (as CVCX counts it) unless others are there and you chose an empty seat
      const me0 = J.first ? 0 : nh; for (let k = 0; k < myN; k++) newHand(k, bet, 1);
      if (J.first) for (let k = 0; k < J.others; k++) newHand(10 + k, 0, 0);
      // deal two rounds, dealer up card then hole (hole not seen yet)
      hid = 0; for (let i = 0; i < nh; i++) { const c = draw(); add(i, c); hide(i, c) } const up = draw(); rc += tg[up];
      for (let i = 0; i < nh; i++) { const c = draw(); add(i, c); hide(i, c) } const hole = draw();
      let W = 0, ins = 0;
      if (up === 1 && myN) { const t = (J.tcs ? tcB : cut((rc - hid) / (J.mid ? divisor(pos) : div))) + sh; let take = t >= J.ins; if (J.eN && ern() < J.eN) take = !take; if (take) { ins = bet * myN / 2; insT++ } }
      const late = !J.peek10 && up === 10 && hole === 1, dBJ = !late && ((up === 1 && hole === 10) || (up === 10 && hole === 1)); // no peek on a ten: the blackjack shows only after everyone plays
      if (dBJ) { rc += tg[hole]; W += ins * 2; for (let i = me0; i < nh; i++) if (!(hN[i] === 2 && hT[i] === 21)) W -= hBet[i] }
      else {
        W -= ins;
        // each hand in turn; a hand of one card (after a split) gets its second card when its turn comes
        for (let i = 0; i < nh; i++) {
          if (J.hm === 1) show(i); // CVData: a hand's cards are seen once its turn comes
          if (hN[i] === 2 && hT[i] === 21 && !hSplit[i]) { hDone[i] = 2; show(i); continue } // natural (turned up at once)
          for (; ;) {
            if (hN[i] === 1) { add(i, draw()); if (hAces[i] && !(J.rsa && hV1[i] === 1 && hN[i] === 2 && hPair[i])) { hDone[i] = 1; break } }
            if (hT[i] >= 21) { hDone[i] = 1; if (hT[i] > 21) show(i); break }
            let spot = 0; for (let j = 0; j < nh; j++) if (hSpot[j] === hSpot[i]) spot++;
            const two = hN[i] === 2, f = (two && (!hSplit[i] || J.das) && (!J.dbl || (!hSoft[i] && hT[i] <= 11 && hT[i] >= (J.dbl === 2 ? 10 : 9))) ? 1 : 0) | (two && !hSplit[i] && J.ls ? 2 : 0) | (two && hPair[i] && spot < 4 ? 4 : 0);
            if (hAces[i]) { if (f & 4) { /* resplit aces */ } else { hDone[i] = 1; break } }
            const tc = hMine[i] ? (J.tcs ? tcB : cut((rc - hid) / (J.mid ? divisor(pos) : div))) + sh : 0, /* tcs: decide with the count from the start of the round */ cell = (idOf(i) * 10 + (up - 1)) * TCN;
            let a = (hMine[i] ? act : bas)[(cell + (hMine[i] ? tcIdx(tc) : ZERO)) * 8 + f];
            if (hMine[i] && J.eI) { const b0 = bas[(cell + ZERO) * 8 + f]; if (a !== b0 && ern() < J.eI) a = b0 } // a missed index play: basic strategy instead
            if (a === 0) { hDone[i] = 1; break }
            if (a === 1) { add(i, draw()); continue }
            if (a === 2) { hBet[i] *= 2; const c = draw(); add(i, c); if (J.hm === 2) hide(i, c); hDone[i] = 1; break } // pitched: a double card goes face down
            if (a === 4) { hSur[i] = 1; hDone[i] = 1; break }
            // split: this hand keeps its first card, a new hand right after it takes the second
            show(i); const v = hV1[i], j = nh; for (let x = nh; x > i + 1; x--) { hT[x] = hT[x - 1]; hSoft[x] = hSoft[x - 1]; hN[x] = hN[x - 1]; hV1[x] = hV1[x - 1]; hPair[x] = hPair[x - 1]; hSplit[x] = hSplit[x - 1]; hAces[x] = hAces[x - 1]; hDone[x] = hDone[x - 1]; hBet[x] = hBet[x - 1]; hSur[x] = hSur[x - 1]; hSpot[x] = hSpot[x - 1]; hMine[x] = hMine[x - 1]; hHid[x] = hHid[x - 1] }
            nh = j + 1; const k = i + 1; hBet[k] = hBet[i]; hSpot[k] = hSpot[i]; hMine[k] = hMine[i]; hDone[k] = 0; hSur[k] = 0; hHid[k] = 0;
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
    return { seen, played, sumW, sumW2, sumI, insT, shoes, tcHist, tcWin, tcBet, tcW2, tcPl }
  }

  function merge(a, b) { if (!a) return b; const o = { shoes: (a.shoes || 0) + (b.shoes || 0), seen: a.seen + b.seen, played: a.played + b.played, sumW: a.sumW + b.sumW, sumW2: a.sumW2 + b.sumW2, sumI: a.sumI + b.sumI, insT: a.insT + b.insT, tcHist: a.tcHist.slice(), tcWin: a.tcWin.slice(), tcBet: a.tcBet.slice(), tcW2: a.tcW2.slice(), tcPl: a.tcPl.slice() }; for (let i = 0; i < o.tcHist.length; i++) for (const k of ['tcHist', 'tcWin', 'tcBet', 'tcW2', 'tcPl']) o[k][i] += b[k][i]; return o }
  // the numbers people use: per round observed (sitting out counts as a round at $0)
  let CEK = -2 / Math.log(.005); // CE's Kelly factor: 0.377, the same as a 0.5% risk of ruin
  const setCE = ror => { CEK = -2 / Math.log(Math.max(1e-6, Math.min(.5, ror))); return CEK };
  function stats(t, perHour, bank, shoeMin) {
    if (shoeMin > 0 && t.shoes) perHour = (t.seen / t.shoes) * 60 / shoeMin; // a timed shoe (shuffle to shuffle) and the rounds a shoe the sim counted
    const n = t.seen, ev = t.sumW / n, sd = Math.sqrt(Math.max(0, t.sumW2 / n - ev * ev)), se = sd / Math.sqrt(n), avgBet = t.sumI / n, avgPlayed = t.played ? t.sumI / t.played : 0, /* like CVCX: average over every round, sat-out rounds at $0 */ edge = t.sumI ? t.sumW / t.sumI : 0;
    const ce = bank ? ev - sd * sd / (2 * CEK * bank) : null, /* certainty equivalent (as CVCX): the sure win worth the same as this game to a player who bets this fraction of Kelly (CEK) on this bankroll */ di = sd ? 1000 * ev / sd : 0, n0 = ev > 0 ? (sd / ev) ** 2 : Infinity, ror = ev > 0 && bank ? Math.exp(-2 * ev * bank / (sd * sd)) : ev > 0 ? null : 1;
    return { rounds: n, played: t.played, ev, se, sd, avgBet, avgPlayed, n0Rounds: n0, edge, edgeSe: avgBet ? se / avgBet : 0, ce, ceHour: ce == null ? null : ce * perHour, perHour: ev * perHour, perHourSe: se * perHour, sdHour: sd * Math.sqrt(perHour), di, score: di > 0 ? di * di : 0, n0, n0Hours: n0 / perHour, ror, insT: t.insT, perShoe: t.shoes ? n / t.shoes : 0, rph: perHour }
  }

  /* ---------- new bets on a finished sim, without running it again (as CVCX does with its custom bets) ----------
     t: the sim's totals; bet0, hands0: what it bet at each spread row (0: -4 and below, 1-3: -3 to -1, 4: TC 0 … 16: +12 and up);
     bet, hands: the bets to try. Exact while the rows played and the hands stay the same. A new bet on a row the sim
     sat out can't be priced (unpriced); sitting out a row it played changes the shoe a little (approx). */
  const rowOf = i => { const f = Math.floor((i - 80) / 2); return f < 0 ? (f <= -4 ? 0 : 4 + f) : 4 + Math.min(12, f) };
  function reprice(t, bet0, hands0, bet, hands, perHour, bank, shoeMin) {
    const R = Array.from({ length: 17 }, () => ({ h: 0, p: 0, w: 0, w2: 0 }));
    for (let i = 0; i < t.tcHist.length; i++) { const r = R[rowOf(i)]; r.h += t.tcHist[i]; r.p += t.tcPl[i]; r.w += t.tcWin[i]; r.w2 += t.tcW2[i] }
    let sumW = 0, sumW2 = 0, sumI = 0, played = 0, unpriced = [], approx = false, handsChanged = false;
    for (let r = 0; r < 17; r++) { const x = R[r], b = +bet[r] || 0, b0 = +bet0[r] || 0, h = hands[r] === 2 ? 2 : 1, h0 = hands0[r] === 2 ? 2 : 1;
      if (b > 0 && !x.p && x.h) unpriced.push(r); if (b > 0 && x.p && h !== h0) handsChanged = true; if (!(b > 0) && x.p) approx = true;
      if (!(b > 0) || !x.p || !b0) continue; const k = b / b0; sumW += x.w * k; sumW2 += x.w2 * b * b; sumI += b * h0 * x.p; played += x.p }
    const st = stats({ seen: t.seen, played, sumW, sumW2, sumI, insT: t.insT, shoes: t.shoes }, perHour, bank, shoeMin);
    st.unpriced = unpriced; st.approx = approx; st.handsChanged = handsChanged; return st
  }

  /* ---------- a suggested spread for a bankroll (as CVCX's optimal bets) ----------
     Each row's bet a hand is in proportion to its win per unit over its spread of results (the Kelly shape), within the
     table minimum, the maximum bet and the widest spread you want, rounded to chips, then scaled until the risk of ruin
     reaches the target. Rows the sim sat out stay out, and each row keeps the sim's hands. */
  // the spread with the highest SCORE whose risk of ruin stays at or under o.ror. Rows you sit out stay at 0; counts that lose bet the table minimum.
  // Starts from the Kelly shape (bet ∝ edge ÷ variance) at the best scale, then moves one row at a time while SCORE goes up.
  // an easy-to-remember spread: the minimum below a count, then the same $ step for every true count above it, up to a cap
  function simple(t, bet0, hands0, o) {
    const R = Array.from({ length: 17 }, () => ({ p: 0 })); for (let i = 0; i < t.tcHist.length; i++) R[rowOf(i)].p += t.tcPl[i];
    const min = o.min, top = Math.max(min, Math.min(o.max || 1e9, min * (o.spread || 1e9))), chip = Math.max(1, o.chip || 1), ph = o.perHour || 100;
    const sat = R.map((r, i) => !r.p || !(+bet0[i] > 0)); // rows you sit out stay out
    const price = b => reprice(t, bet0, hands0, b, hands0, ph, o.bank), ok = s => s.ev > 0 && s.ror != null && s.ror <= o.ror;
    let best = null, safest = null;
    for (let k = 0; k <= 4; k++) for (let m = 1; m <= 40; m++) { const S = chip * m; if (S < min / 2 || S > top) continue;
      for (let cT = k; cT <= 12; cT++) { const cap = Math.min(top, Math.max(min, S * (cT - k + 1))); if (cT < 12 && S * (cT - k + 1) > top) break;
        const b = Array.from({ length: 17 }, (_, i) => { if (sat[i]) return +bet0[i] || 0; const tc = i - 4; if (i < 4 || tc < k) return min; return Math.max(min, Math.min(cap, S * (tc - k + 1))) });
        const s = price(b); if (s.ev > 0 && (!safest || s.ror < safest.s.ror)) safest = { b, s, k, S, cap, cT };
        if (ok(s) && (!best || s.score > best.s.score + 1e-9)) best = { b, s, k, S, cap, cT } } }
    const g = best || safest; if (!g) return { none: true };
    return { bet: g.b, s: g.s, short: !best, k: g.k, step: g.S, cap: g.cap, capTC: g.cT }
  }
  function suggest(t, bet0, hands0, o) {
    const R = Array.from({ length: 17 }, () => ({ p: 0, w: 0, w2: 0 }));
    for (let i = 0; i < t.tcHist.length; i++) { const r = R[rowOf(i)]; r.p += t.tcPl[i]; r.w += t.tcWin[i]; r.w2 += t.tcW2[i] }
    const x = R.map((r, i) => { const b0 = +bet0[i] || 0; if (!r.p || !b0) return null; const m = r.w / b0 / r.p, v = r.w2 / r.p; return m > 0 && v > 0 ? m / v : 0 });
    const min = o.min, top = Math.max(min, Math.min(o.max || 1e9, min * (o.spread || 1e9))), chip = Math.max(1, o.chip || 1), ph = o.perHour || 100;
    const rnd = b => Math.max(min, Math.min(top, Math.round(b / chip) * chip));
    const free = x.map(v => v !== null && v > 0); // rows worth more than the minimum
    const fix = b => { let run = 0; return b.map((v, i) => { if (x[i] === null) return +bet0[i] || 0; if (!free[i]) return min; v = rnd(v); if (i >= 4) { v = Math.max(v, run); run = v } return v }) };
    const price = b => reprice(t, bet0, hands0, b, hands0, ph, o.bank);
    const ok = s => s.ev > 0 && s.ror != null && s.ror <= o.ror;
    // 1) the Kelly shape at many scales: keep the best SCORE that fits the risk limit
    const vmax = Math.max(1e-12, ...x.filter(v => v > 0)); let best = null, bestS = null, safest = null;
    for (let j = 0; j <= 240; j++) { const k = (min / vmax) * Math.pow(top / min * 4, j / 240), b = fix(x.map(v => v > 0 ? k * v : min)), s = price(b);
      if (s.ev > 0 && (!safest || s.ror < safest.s.ror)) safest = { b, s };
      if (ok(s) && (!bestS || s.score > bestS.score + 1e-9 || (Math.abs(s.score - bestS.score) <= 1e-9 && s.ev > bestS.ev))) { best = b; bestS = s } }
    if (!best) return safest ? { bet: safest.b, s: safest.s, short: true, capped: false } : { bet: fix(x.map(() => min)), s: price(fix(x.map(() => min))), short: true, none: true, capped: false };
    // 2) one row at a time, up or down, while SCORE rises and the risk limit holds
    for (let pass = 0; pass < 40; pass++) { let moved = false;
      for (let i = 0; i < 17; i++) { if (!free[i]) continue;
        for (const f of [b => b + chip, b => b - chip, b => b * 1.25, b => b / 1.25, b => b * 1.06, b => b / 1.06]) {
          const c = best.slice(); c[i] = rnd(f(c[i])); if (c[i] === best[i]) continue;
          let run = 0, mono = true; for (let r = 4; r < 17; r++) if (x[r] !== null) { if (c[r] < run) { mono = false; break } run = c[r] } if (!mono) continue;
          const s = price(c); if (ok(s) && s.score > bestS.score * (1 + 1e-6)) { best = c; bestS = s; moved = true } } }
      if (!moved) break }
    return { bet: best, s: bestS, capped: best.some((v, i) => free[i] && v >= top) }
  }

  /* ---------- in the page: a worker made from this file's own code ---------- */
  function start(o, opts, onTick) { // returns { stop }; onTick(stats, done, totals). Runs on several workers at once
    const J = job(o), src = `const TCN=${J.TCN};const core=${core.toString()};onmessage=e=>{const{J,n,seed,ci}=e.data;const r=core(J,n,seed);r.ci=ci;postMessage(r)}`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const k = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1)), ws = [], want = opts.rounds || 50e6, chunk = 250000, t0 = performance.now();
    const parts = []; let total = null, stopped = false, sent = 0, out = 0, fin = false;
    const send = w => { if (stopped || sent >= want) return false; const n = Math.min(chunk, want - sent); sent += n; out++; w.postMessage({ J, n, ci: Math.ceil(sent / chunk), seed: opts.seed ? (opts.seed + Math.imul(Math.ceil(sent / chunk), 7919)) >>> 0 : (Math.random() * 4294967295) >>> 0 }); return true }; // a fixed seed gives every run the same cards, for comparisons
    const now = () => { if (!total) return null; const s = stats(total, opts.perHour, opts.bank, opts.shoeMin); s.ms = performance.now() - t0; s.workers = k; return s };
    const finish = () => { if (fin) return; fin = true; for (const w of ws) w.terminate(); URL.revokeObjectURL(url); onTick(now(), true, total, parts) }; // once, and at once: Stop doesn't wait for chunks in flight
    for (let i = 0; i < k; i++) { const w = new Worker(url); ws.push(w); w.onerror = () => { stopped = true; finish() }
      w.onmessage = e => { if (fin) return; out--; parts[e.data.ci] = { n: e.data.seen, w: e.data.sumW, w2: e.data.sumW2 }; total = merge(total, e.data); const s = now();
        if (opts.target && s.perHourSe <= opts.target && total.seen > 2e6) stopped = true;
        if (!send(w) && !out) finish(); else onTick(s, false, total) } }
    for (const w of ws) send(w);
    return { stop() { stopped = true; finish() } }
  }
  return { job, core, merge, stats, reprice, suggest, simple, start, table, rep, CODE, setCE }
})();
if (typeof module !== 'undefined') module.exports = EVSIM;
