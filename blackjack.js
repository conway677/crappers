// Blackjack table: drawing, animation and controls. The rules live in bj-engine.js.
// Loaded the first time Blackjack is opened. Cards are plain page elements moved by the graphics chip, so nothing redraws while it sits idle.
const BJT = (() => {
  const $ = i => document.getElementById(i), P = PLAY.bj, KEY = 'three-point-bj-1', r2 = x => Math.round(x * 100) / 100;
  const money = x => '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const DEN = [1, 5, 10, 25, 100, 500], FELT = { black: ['#1b1d21', '#2b2e34'], green: ['#0c6a3e', '#12824d'], blue: ['#173f86', '#2155ac'], burgundy: ['#5c1220', '#7a1b2d'], purple: ['#2c2046', '#3f2f62'] };
  const FW = 400, FH = 603, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let G, ui = { chip: 25, bets: [25, 25], n: 1, speed: 1, felt: 'black', count: 'tap', bank: 5000, st: { r: 0, w: 0, p: 0, l: 0, bj: 0 } }, undo = [], busy = false, pend = null, skip = null, W = 0, H = 0, V = { d: [], h: [], cur: -1 };

  /* ---------- page ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
body.bj{overflow:hidden;background:#210d0a;height:100%}body:not(.bj) #bj{display:none}.bj #play,.bj #navbar,.bj #simtab,.bj #statstab{display:none}@media (display-mode:standalone){html,body.bj{height:100vh}}
#bj{height:100%;padding-top:env(safe-area-inset-top,0px);display:flex;flex-direction:column;background:#160b0d;color:#f7ecd6;position:relative;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#bjhud{display:flex;align-items:center;gap:8px;padding:3px 8px;background:linear-gradient(#34150f,#210d0a);border-bottom:1px solid #c9973f;font-size:12px;line-height:1.15;color:#d9c9a8;position:relative;z-index:6}#bjhud span{flex:1 1 auto;white-space:nowrap}#bjhud b{display:block;font-size:16px;color:#fff;font-variant-numeric:tabular-nums}#bjhud button{flex:none;font-size:14px;padding:0 10px;background:#0004}#bjhud #bjspd{width:44px;padding:0;background:#f8d24a;color:#2c1505;border-color:#f8d24a;font-weight:700}#bjhud [aria-expanded=true]{background:#f8d24a;color:#2c1505;border-color:#f8d24a}
#bjt{flex:1;min-height:0;position:relative;z-index:0;overflow:hidden}#bjl{position:absolute;inset:0;z-index:1;pointer-events:none}#bjl .bjs{pointer-events:auto}#bjfelt{position:absolute;inset:0;width:100%;height:100%;display:block}
#bjtray{position:absolute;padding:0;border:0;min-height:0;border-radius:0;background:none}#bjtray i,#bjbig i{display:block;width:100%;aspect-ratio:${FW}/${FH};background:url(tray.webp) 0 0/500% 500%;filter:drop-shadow(0 6px 6px #0008)}
#bjleft{position:absolute;font:700 17px/24px Barlow,sans-serif;color:#fff;pointer-events:none;white-space:nowrap}#bjleft[hidden]{display:none}#bjshoe{position:absolute;pointer-events:none}
.bjc{position:absolute;left:0;top:0;perspective:600px;will-change:transform;transition:transform var(--t,.3s) cubic-bezier(.22,.7,.3,1),opacity .2s;pointer-events:none}.bjc>div{width:100%;height:100%;position:relative;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;transition:transform .28s}.bjc canvas,.bjc u{position:absolute;inset:0;width:100%;height:100%;border-radius:7%/5%;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 1px 3px #0009}.bjc u{background:#fff url(back.webp) center/100% 100%;border:1.5px solid #fff;transform:rotateY(180deg)}.bjc.dn>div{transform:rotateY(180deg)}.dim{filter:brightness(.62)}
.bjs{position:absolute;left:0;top:0;border-radius:50%;padding:0;min-height:0;border:2px solid #f3ead680;background:#0002;display:grid;place-items:center;transition:transform .25s,border-color .2s;color:#f3ead6;font-size:13px}.bjs.on{border-color:#f8d24a;box-shadow:0 0 0 3px #f8d24a55}.bjs span{position:absolute;left:50%;transform:translateX(-50%);background-size:100%;border-radius:50%;box-shadow:0 2px 2px #0008}.bjs em{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);font:700 14px/18px Barlow,sans-serif;background:#000c;color:#fff;border-radius:9px;padding:0 8px;white-space:nowrap}
.bjb{position:absolute;left:0;top:0;font:700 15px/22px Barlow,sans-serif;background:#000c;color:#fff;border-radius:11px;padding:0 9px;white-space:nowrap;pointer-events:none;transition:background .2s}.bjb.on{background:#f8d24a;color:#2c1505}.bjb.win,.bjb.blackjack{background:#1f9d57}.bjb.lose,.bjb.bust{background:#b3202c}.bjb.push,.bjb.surrender{background:#5a6070}
.fly{position:absolute;left:0;top:0;border-radius:50%;background-size:100%;box-shadow:0 2px 3px #0009;pointer-events:none;z-index:5}
#bjsay{position:absolute;left:0;right:0;margin:0 auto;width:fit-content;max-width:88%;padding:7px 15px;border-radius:17px;text-align:center;font-weight:600;font-size:16px;line-height:1.2;background:#160805e0;color:#fff;pointer-events:none;opacity:0;transition:opacity .3s;z-index:7}#bjsay.on{opacity:1;transition-duration:.1s}
#bjctl{background:linear-gradient(#4a2012,#2c110a);border-top:1px solid #c9973f;padding:7px 12px max(8px,calc(env(safe-area-inset-bottom,0px) - 8px));position:relative;z-index:6}.bjr{display:grid;gap:6px;max-width:560px;margin:0 auto;height:48px;align-items:center}.bjr+.bjr{margin-top:6px}.bjr button{height:48px;padding:0 2px;font-size:16px;background:#0004}.bjr .go{background:#c01f2b;border-color:#ff8f8f;font-size:18px;color:#fff}.bjr .ye{background:#f8d24a;color:#2c1505;border-color:#f8d24a}.bjr.ch{display:flex;justify-content:space-between;max-width:430px}.bjr.ch button{width:44px;height:44px;min-height:0;border-radius:50%;border:0;background:center/100%;box-shadow:0 3px 0 #0008}.bjr.ch [aria-pressed=true]{outline:3px solid #f8d24a;outline-offset:1px;transform:translateY(-2px)}.bjr p{margin:0;text-align:center;font-weight:600}
#bj .sheet{z-index:8}#bjset h3{font:700 17px/1.2 Besley,Rockwell,serif;margin:16px 0 8px;color:#f8d24a}#bjset h3:first-child{margin-top:0}#bjset p{font-size:14px;margin:12px 0 0;color:#d9c9a8}#bjset select,#bjset input{background:#3b1810}#bjset .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bjset label{font-size:14px;font-weight:600}#bjset label select,#bjset label input{margin-top:4px}#bjset .wide{width:100%;margin-top:12px;background:none;color:inherit;border:2px solid #f6edd655}
#bjbig{position:absolute;inset:0;z-index:7;background:#0b0c0eee;border:0;border-radius:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;font-size:17px}#bjbig[hidden]{display:none}#bjbig b{font:700 30px/1.1 Besley,Rockwell,serif;color:#f8d24a}#bjbig small{font-size:16px;font-weight:500;color:#e9dfca;line-height:1.5}
</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="bj" role="tabpanel" aria-label="Blackjack"><div id="bjhud"><span>Rail<b id="bjbank"></b></span><span>Bet<b id="bjbet"></b></span><span>Session<b id="bjnet"></b></span><button id="bjspd" aria-label="Game speed"></button><button data-menu id="bjmenu" aria-haspopup="true" aria-expanded="false">Menu</button></div>
<div id="bjt"><canvas id="bjfelt" aria-hidden="true"></canvas><canvas id="bjshoe" aria-hidden="true"></canvas><button id="bjtray" aria-label="Discard tray. Tap to check the count."><i></i></button><div id="bjleft" hidden></div><div id="bjl"></div><p id="bjsay" aria-live="polite" style="margin:0 auto"></p><button id="bjbig" hidden aria-label="Close the tray"></button>
<div id="bjset" class="sheet" hidden><h3>Rules</h3><div class="g"><label>Shoe<select id="bs_decks"><option value="2">2 decks</option><option value="6">6 decks</option></select></label><label>Cut card<select id="bs_pen"></select></label><label>Dealer on soft 17<select id="bs_h17"><option value="1">Hits</option><option value="0">Stands</option></select></label><label>Double after split<select id="bs_das"><option value="1">On</option><option value="0">Off</option></select></label><label>Late surrender<select id="bs_ls"><option value="1">On</option><option value="0">Off</option></select></label><label>Buy-in<input id="bs_bank" type="number" inputmode="numeric" min="1"></label></div>
<h3>Table</h3><div class="g"><label>Decks remaining<select id="bs_count"><option value="tap">Tap the tray to check</option><option value="on">Always show</option></select></label><label>Felt<select id="bs_felt"><option value="black">Black</option><option value="green">Green</option><option value="blue">Blue</option><option value="burgundy">Burgundy</option><option value="purple">Purple</option></select></label><label>Sound effects<select id="bs_snd"><option value="1">On</option><option value="0">Off</option></select></label></div>
<h3>This session</h3><p id="bjst" style="margin:0"></p><button class="wide" id="bjshuf">Shuffle now</button><button class="wide" id="bjnew">Buy in again and start over</button><p>Changing the shoe or cut card starts a new shoe. Other rules change from the next round. Blackjack always pays 3 to 2. You can split up to four hands per spot, and split aces get one card each. Play money only.</p></div></div>
<div id="bjctl"><div class="bjr" id="bja"></div><div class="bjr" id="bjb"></div></div></div>`);

  /* ---------- art ---------- */
  const suitPath = (g, s, x, y, z) => { // 0 spade, 1 heart, 2 club, 3 diamond, centred on x, y
    g.save(); g.translate(x, y); g.scale(z, z); g.beginPath();
    if (s === 3) { g.moveTo(0, -.55); g.quadraticCurveTo(.16, -.22, .42, 0); g.quadraticCurveTo(.16, .22, 0, .55); g.quadraticCurveTo(-.16, .22, -.42, 0); g.quadraticCurveTo(-.16, -.22, 0, -.55) }
    else if (s === 1) { g.moveTo(0, .5); g.bezierCurveTo(-.15, .25, -.5, .08, -.5, -.2); g.bezierCurveTo(-.5, -.55, -.08, -.55, 0, -.22); g.bezierCurveTo(.08, -.55, .5, -.55, .5, -.2); g.bezierCurveTo(.5, .08, .15, .25, 0, .5) }
    else if (s === 0) { g.moveTo(0, -.52); g.bezierCurveTo(.12, -.28, .5, -.1, .5, .17); g.bezierCurveTo(.5, .45, .14, .42, .06, .2); g.quadraticCurveTo(.08, .42, .2, .5); g.lineTo(-.2, .5); g.quadraticCurveTo(-.08, .42, -.06, .2); g.bezierCurveTo(-.14, .42, -.5, .45, -.5, .17); g.bezierCurveTo(-.5, -.1, -.12, -.28, 0, -.52) }
    else { for (const [a, b] of [[0, -.26], [-.26, .1], [.26, .1]]) { g.moveTo(a + .23, b); g.arc(a, b, .23, 0, 7) } g.rect(-.08, -.15, .16, .3); g.moveTo(.04, .05); g.quadraticCurveTo(.06, .4, .2, .5); g.lineTo(-.2, .5); g.quadraticCurveTo(-.06, .4, -.04, .05) }
    g.fill(); g.restore()
  };
  const L = .27, R = .73, PIPS = [[], [[.5, .5]], [[.5, .2], [.5, .8]], [[.5, .2], [.5, .5], [.5, .8]], [[L, .2], [R, .2], [L, .8], [R, .8]], [[L, .2], [R, .2], [.5, .5], [L, .8], [R, .8]], [[L, .2], [R, .2], [L, .5], [R, .5], [L, .8], [R, .8]], [[L, .2], [R, .2], [.5, .35], [L, .5], [R, .5], [L, .8], [R, .8]], [[L, .2], [R, .2], [.5, .35], [L, .5], [R, .5], [.5, .65], [L, .8], [R, .8]], [[L, .2], [R, .2], [L, .4], [R, .4], [.5, .5], [L, .6], [R, .6], [L, .8], [R, .8]], [[L, .2], [R, .2], [.5, .3], [L, .4], [R, .4], [L, .6], [R, .6], [.5, .7], [L, .8], [R, .8]]];
  const faces = {}, NAME = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function face(c) { // drawn once per card, then copied
    if (faces[c]) return faces[c]; const w = 240, h = 336, e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d'), r = c % 13, s = c / 13 | 0, col = s & 1 ? '#c8102e' : '#15161a';
    g.fillStyle = '#fdfcf8'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, h, 17) : g.rect(0, 0, w, h); g.fill(); g.strokeStyle = '#0003'; g.lineWidth = 2; g.stroke(); g.fillStyle = col; g.textAlign = 'center';
    const idx = () => { g.font = '700 78px Barlow,Arial,sans-serif'; g.save(); if (r === 9) g.translate(36, 0), g.scale(.8, 1), g.translate(-36, 0); g.fillText(NAME[r], r === 9 ? 43 : 36, 70); g.restore(); suitPath(g, s, 35, 104, 44) };
    for (let k = 0; k < 2; k++) { g.save(); if (k) { g.translate(w, h); g.rotate(Math.PI) } idx(); g.restore() }
    if (r > 9) { const x = 70, y = 38, a = w - 2 * x, b = h - 2 * y; g.fillStyle = s & 1 ? '#f9e7d2' : '#e6e9f2'; g.fillRect(x, y, a, b); g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip(); g.fillStyle = s & 1 ? '#c8102e' : '#24408c'; g.beginPath(); g.moveTo(x, y + b); g.lineTo(x + a, y); g.lineTo(x + a, y + b); g.fill(); g.strokeStyle = '#e0a92e'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y + b); g.lineTo(x + a, y); g.stroke(); g.restore(); g.strokeStyle = '#e0a92e'; g.lineWidth = 4; g.strokeRect(x, y, a, b); g.font = '700 104px Besley,Rockwell,Georgia,serif'; for (let k = 0; k < 2; k++) { g.save(); if (k) { g.translate(w, h); g.rotate(Math.PI) } g.fillStyle = k ? '#fff' : col; g.fillText(NAME[r], w / 2 - 12, 138); g.restore() } }
    else if (r === 0) suitPath(g, s, w / 2, h / 2, 118); else for (const [px, py] of PIPS[r + 1]) { g.save(); g.translate(w * (.5 + (px - .5) * .62), h * py); if (py > .5) g.rotate(Math.PI); suitPath(g, s, 0, 0, 46); g.restore() }
    return faces[c] = e
  }
  const chipImg = {}, chipURL = v => chipImg[v] = chipImg[v] || `url(${P.chipTop(v).toDataURL()})`;
  let M = {}; // measurements for the current screen size
  function measure() {
    const r = $('bjt').getBoundingClientRect(); if (!r.width) return false; W = r.width; H = r.height; const mid = Math.min(W, 720), x0 = (W - mid) / 2, tw = Math.min(190, mid * .345, H * .222), sw = Math.min(104, mid * .18);
    M = { x0, mid, tray: { x: x0 + 2, y: 4, w: tw, h: tw * FH / FW }, shoe: { x: x0 + mid - sw - 6, y: 10, w: sw, h: sw * 1.12 }, cr: Math.min(36, H * .065) }; M.by = H - M.cr - 18; M.dx0 = M.tray.x + tw + 4; M.dx1 = M.shoe.x - 4; M.dw = Math.min(86, (M.dx1 - M.dx0) * .42, H * .125); M.print = Math.max(M.tray.y + M.tray.h, 10 + M.dw * 1.4 + 34) + 6; return true
  }
  function felt() {
    const d = Math.min(devicePixelRatio || 1, 3), c = $('bjfelt'); c.width = W * d; c.height = H * d; const g = c.getContext('2d'), [a, b] = FELT[ui.felt] || FELT.black; g.scale(d, d);
    const q = g.createRadialGradient(W / 2, H * .45, 20, W / 2, H * .45, Math.max(W, H) * .72); q.addColorStop(0, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, W, H);
    const n = document.createElement('canvas'); n.width = n.height = 128; const m = n.getContext('2d'), I = m.createImageData(128, 128); for (let i = 0; i < I.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; I.data[i] = I.data[i + 1] = I.data[i + 2] = v; I.data[i + 3] = Math.random() * 15 } m.putImageData(I, 0, 0); g.save(); g.scale(1 / d, 1 / d); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, W * d, H * d); g.restore();
    const y = M.print, arc = (t, yy, size, col, font) => { // lettering on a gentle curve, like a real layout
      g.font = `700 ${size}px ${font}`; g.fillStyle = col; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; const rad = M.mid * 1.5, tot = g.measureText(t).width; let x = -tot / 2; for (const ch of t) { const w = g.measureText(ch).width, A = (x + w / 2) / rad; g.save(); g.translate(W / 2 + Math.sin(A) * rad, yy - (1 - Math.cos(A)) * rad); g.rotate(-A); g.fillText(ch, 0, 0); g.restore(); x += w }
    }, s = Math.min(1.25, M.mid / 393);
    arc('BLACKJACK PAYS 3 TO 2', y + 26 * s, 21 * s, '#f0c24b', 'Besley,Rockwell,serif'); arc(G.rules.h17 ? 'Dealer hits soft 17' : 'Dealer stands on all 17s', y + 46 * s, 14 * s, '#f3ead6cc', 'Barlow,sans-serif');
    g.strokeStyle = '#f3ead655'; g.lineWidth = 1.2; for (const o of [0, 22 * s]) { g.beginPath(); for (let i = -30; i <= 30; i++) { const A = i / 30 * .31, x = W / 2 + Math.sin(A) * M.mid * 1.5, z = y + (56 * s) + o - (1 - Math.cos(A)) * M.mid * 1.5; i === -30 ? g.moveTo(x, z) : g.lineTo(x, z) } g.stroke() } arc('INSURANCE PAYS 2 TO 1', y + 72 * s, 13 * s, '#f3ead6cc', 'Barlow,sans-serif'); M.top = y + 84 * s;
    shoeArt(d)
  }
  function shoeArt(d) { // black shoe seen from the player's side, mouth toward the dealer
    const { x, y, w, h } = M.shoe, c = $('bjshoe'); c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(w * d / 100, h * d / 112); const p = (L, f, s) => { g.beginPath(); L.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); if (f) { g.fillStyle = f; g.fill() } if (s) { g.strokeStyle = s; g.lineWidth = 1; g.stroke() } }, gr = (x0, y0, x1, y1, ...C) => { const q = g.createLinearGradient(x0, y0, x1, y1); C.forEach((k, i) => q.addColorStop(i / (C.length - 1), k)); return q };
    g.shadowColor = '#000a'; g.shadowBlur = 7; g.shadowOffsetY = 4; p([[30, 4], [96, 4], [98, 80], [90, 106], [8, 106], [4, 88]], '#0c0c0e'); g.shadowColor = 'transparent';
    p([[30, 4], [96, 4], [94, 60], [20, 60]], gr(30, 4, 80, 64, '#4a4d55', '#1d1e23', '#101114'), '#6b6f78'); p([[20, 60], [94, 60], [90, 106], [8, 106]], gr(0, 60, 0, 106, '#2b2d33', '#0d0d10'), '#50535b'); p([[96, 4], [98, 80], [90, 106], [94, 60]], '#08080a');
    g.save(); p([[27, 66], [83, 66], [79, 100], [17, 100]], '#000'); g.clip(); if (back.complete && back.naturalWidth) { g.transform(1, 0, -.3, 1, 30, 0); g.drawImage(back, 20, 68, 58, 80) } else { g.fillStyle = '#33437a'; g.fillRect(0, 60, 100, 60) } g.restore(); p([[41, 92], [59, 92], [57, 100], [38, 100]], '#0d0d10'); p([[34, 9], [60, 9], [44, 54], [27, 54]], '#ffffff12')
  }
  const back = new Image(); back.onload = () => M.shoe && shoeArt(Math.min(devicePixelRatio || 1, 3)); back.src = 'back.webp';

  /* ---------- layout ---------- */
  const at = (el, x, y, extra = '') => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}` };
  const cols = () => V.h.length ? V.h : (ui.n === 2 ? [{ spot: 0, cards: [] }, { spot: 1, cards: [] }] : [{ spot: 0, cards: [] }]);
  function place() { // puts every card, total and bet where it belongs
    const k = V.d.length, cw = M.dw, room = M.dx1 - M.dx0, st = k < 2 ? 0 : Math.min(k === 2 ? cw * 1.06 : cw * .62, (room - cw) / (k - 1)), x0 = M.dx0 + (room - cw - st * Math.max(0, k - 1)) / 2; V.d.forEach((o, i) => { size(o.el, cw, i); at(o.el, x0 + st * i, 12) });
    const C = cols(), n = C.length, colW = M.mid / Math.max(n, 1), bottom = M.by - M.cr - 10, space = bottom - M.top - 24, pw = Math.min(92, (colW - 10) * (n > 2 ? .84 : .62), space / 1.75);
    C.forEach((h, i) => {
      const cx = M.x0 + colW * (i + .5), m = h.cards.length; if (m) { const wide = Math.max(0, colW - pw - 8), s = m < 2 ? 0 : Math.min(pw * .36, wide / (m - 1)), tight = s < pw * .3, dy = m < 2 ? 0 : tight ? Math.min(pw * .44, (space - pw * 1.4) / (m - 1)) : Math.min(8, (space - pw * 1.4) / (m - 1)), tall = pw * 1.4 + dy * (m - 1), y0 = bottom - tall, xx = cx - (pw + s * (m - 1)) / 2; h.cards.forEach((o, j) => { size(o.el, pw, 20 + j); at(o.el, xx + s * j, y0 + dy * j, h.dbl && j === 2 ? ' rotate(8deg)' : '') }); h.top = y0 } h.cx = cx
    }); spots(); badges()
  }
  const size = (el, w, z) => { if (el._w !== w) { el._w = w; el.style.width = w + 'px'; el.style.height = w * 1.4 + 'px' } el.style.zIndex = z };
  function pile(v) { const L = []; for (const d of [...DEN].reverse()) while (v >= d && L.length < 7) { L.push(d); v = r2(v - d) } return L }
  const lay = $('bjl'), sp = [], bd = [];
  function spots() {
    const C = cols(), r = Math.min(M.cr, M.mid / C.length / 2 - 4); while (sp.length < C.length) { const b = document.createElement('button'); b.className = 'bjs'; b.onclick = () => tapSpot(sp.indexOf(b)); lay.append(b); sp.push(b) }
    sp.forEach((b, i) => { const h = C[i]; b.hidden = !h; b.style.display = h ? '' : 'none'; if (!h) return; const bet = V.h.length ? h.bet : ui.bets[h.spot]; b.style.width = b.style.height = r * 2 + 'px'; at(b, M.x0 + M.mid / C.length * (i + .5) - r, M.by - r); b.classList.toggle('on', V.h.length > 0 && V.cur === i); b.setAttribute('aria-label', `Hand ${i + 1} bet ${money(bet || 0)}. Tap to add a chip.`); const key = bet + '|' + r + '|' + (h.gone || ''); if (b._k === key) return; b._k = key; const c = r * 1.42, L = h.gone ? [] : pile(bet); b.innerHTML = L.map((v, j) => `<span style="width:${c}px;height:${c}px;bottom:${r - c / 2 - 2 + j * 3.2 - L.length * 1.2}px;background-image:${chipURL(v)}"></span>`).join('') + (bet && !h.gone ? `<em>${money(bet)}</em>` : bet ? '' : 'Bet') })
  }
  const LBL = { win: 'Win', lose: 'Lose', push: 'Push', bust: 'Bust', blackjack: 'Blackjack', surrender: 'Surrender' };
  function badge(i, txt, cls, x, y) { let b = bd[i]; if (!b) { b = bd[i] = document.createElement('div'); lay.append(b) } b.style.display = txt ? '' : 'none'; if (!txt) return; b.className = 'bjb ' + cls; if (b.textContent !== txt) b.textContent = txt; b.style.zIndex = 60; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)` }
  const say1 = cs => { const { t, soft } = BJ.total(cs); return cs.length === 2 && t === 21 ? '21' : soft && t < 21 ? `${t - 10} / ${t}` : String(t) };
  function badges() {
    const up = V.d.filter(o => !o.down).map(o => o.c), d = up.length ? BJ.total(up).t : 0; badge(0, up.length ? (up.length === 2 && V.d.length === 2 && d === 21 ? 'Blackjack' : d > 21 ? `Bust, ${d}` : say1(up)) : '', '', (M.dx0 + M.dx1) / 2, 12 + M.dw * 1.4 + 6);
    for (let i = 0; i < Math.max(V.h.length, bd.length - 1); i++) { const h = V.h[i]; if (!h || !h.cards.length) { badge(i + 1, ''); continue } const cs = h.cards.map(o => o.c), small = V.h.length > 4; badge(i + 1, h.res ? LBL[h.res] + (h.pay && !small && h.res !== 'push' ? ' ' + money(h.res === 'surrender' ? h.pay : h.pay - h.bet) : '') : say1(cs), h.res || (V.cur === i ? 'on' : ''), h.cx, Math.max(M.top - 22, h.top - 28)) }
  }
  function card(c, down) { const e = document.createElement('div'); e.className = 'bjc' + (down ? ' dn' : ''); const i = document.createElement('div'), f = document.createElement('canvas'); f.width = 240; f.height = 336; if (c !== null) f.getContext('2d').drawImage(face(c), 0, 0); i.append(f, document.createElement('u')); e.append(i); return { c, el: e, down, f } }
  const sleep = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms / ui.speed));
  const until = ms => new Promise(r => { const t = setTimeout(done, ms / ui.speed); function done() { clearTimeout(t); skip = null; r() } skip = done });
  function fly(o) { size(o.el, M.dw, 70); o.el.style.transition = 'none'; at(o.el, M.shoe.x + M.shoe.w * .1, M.shoe.y + M.shoe.h * .55, ' rotate(-14deg)'); if (!o.down) o.el.classList.add('dn'); lay.append(o.el); o.el.getBoundingClientRect(); o.el.style.transition = ''; if (!o.down) setTimeout(() => o.el.classList.remove('dn'), 40 / ui.speed); P.slide() }
  function chips(x0, y0, x1, y1, v, late = 0) { pile(v).slice(0, 4).forEach((d, j) => { const e = document.createElement('div'), c = M.cr * 1.3; e.className = 'fly'; e.style.cssText += `width:${c}px;height:${c}px;background-image:${chipURL(d)}`; lay.append(e); const a = e.animate([{ transform: `translate(${x0 - c / 2}px,${y0 - c / 2 - j * 3}px)`, opacity: 1 }, { transform: `translate(${x1 - c / 2}px,${y1 - c / 2 - j * 3}px)`, opacity: 1 }], { duration: (calm ? 1 : 380) / ui.speed, delay: (late + j * 25) / ui.speed, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' }); a.onfinish = () => setTimeout(() => e.remove(), 120 / ui.speed) }) }

  /* ---------- tray ---------- */
  const steps = () => Math.min(24, Math.floor(G.disc.length / 13)), frame = (el, k) => { el.style.backgroundPosition = `${k % 5 * 25}% ${(k / 5 | 0) * 25}%` };
  const left = () => r2(G.rules.decks - steps() / 4), decks = x => `${x} ${x === 1 ? 'deck' : 'decks'}`;
  function tray() {
    const b = $('bjtray'), t = M.tray; b.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px`; frame(b.firstChild, steps()); const l = $('bjleft'); l.hidden = ui.count !== 'on'; l.style.cssText = `left:${t.x + t.w}px;top:${t.y + t.h - 24}px`; l.textContent = `${decks(left())} left`;
    const on = G.dealer.length + G.hands.reduce((a, h) => a + h.cards.length, 0); $('bjbig').innerHTML = `<i style="width:${Math.min(W * .62, H * .42)}px"></i><b>${decks(left())} remaining</b><small>${G.disc.length} cards in the tray<br>${on ? `${on} on the table<br>` : ''}${G.shoe.length} left in the shoe, exactly ${(G.shoe.length / 52).toFixed(2)} decks</small>`; frame($('bjbig').firstChild, steps())
  }
  const toggleBig = on => { tray(); $('bjbig').hidden = !on };
  $('bjtray').onclick = () => toggleBig(true); $('bjbig').onclick = () => toggleBig(false);

  /* ---------- controls ---------- */
  let sayT; const say = (t, ms = 1700) => { const e = $('bjsay'); e.textContent = t; e.style.top = M.top + 4 + 'px'; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms) };
  const live = () => ui.bets.slice(0, ui.n).map((bet, spot) => ({ spot, bet })).filter(b => b.bet > 0), sum = () => live().reduce((a, b) => a + b.bet, 0);
  const B = (id, t, cls = '', dis = false) => `<button data-a="${id}" class="${cls}"${dis ? ' disabled' : ''}>${t}</button>`;
  let sig = '';
  function controls() {
    let a, b, ca, gb, ga; const p = G.phase, n = BJ.can(G);
    if (p === 'ins') { const c = BJ.insCost(G); ga = '1fr'; ca = 'bjr'; a = `<p>Insurance? Half your bet${G.hands.length > 1 ? ' on both hands' : ''}, ${money(c)}.</p>`; gb = '1fr 1fr'; b = B('noins', 'No insurance', 'go', busy) + B('ins', 'Insure ' + money(c), 'ye', busy || c > G.bank) }
    else if (p === 'play' || busy && p === 'done') { ca = 'bjr'; ga = '1fr 1fr 1fr'; a = B('surrender', 'Surrender', '', busy || !n.surrender) + B('split', 'Split', '', busy || !n.split) + B('double', 'Double', '', busy || !n.double); gb = '1fr 1fr'; b = B('stand', 'Stand', '', busy || !n.stand) + B('hit', 'Hit', 'go', busy || !n.hit) }
    else { ca = 'bjr ch'; ga = ''; a = DEN.map(v => `<button data-v="${v}" aria-pressed="${v === ui.chip}" aria-label="$${v} chip" style="background-image:${chipURL(v).replace(/"/g, "'")}"></button>`).join(''); gb = '1fr 1fr 1.5fr 1fr 1.1fr'; b = B('undo', 'Undo', '', busy || !undo.length) + B('clear', 'Clear', '', busy || !sum()) + B('deal', 'Deal', 'go', busy || !sum()) + B('x2', 'Bet x2', '', busy || !sum()) + B('hands', ui.n === 2 ? 'One hand' : 'Two hands', '', busy) }
    const k = a + b; if (k !== sig) { sig = k; $('bja').className = ca; $('bja').style.gridTemplateColumns = ga; $('bja').innerHTML = a; $('bjb').style.gridTemplateColumns = gb; $('bjb').innerHTML = b }
    const act = G.phase === 'bet' ? sum() : r2(G.hands.reduce((x, h) => x + h.bet, 0) + G.ins), inPlay = G.phase === 'play' || G.phase === 'ins' ? act : 0, net = r2(V.bank + (V.out || 0) - ui.bank);
    $('bjbank').textContent = money(G.phase === 'bet' ? r2(G.bank - Math.min(sum(), G.bank)) : V.bank); $('bjbet').textContent = money(V.out && busy ? V.out : act); $('bjnet').textContent = Math.abs(net) < .005 ? 'Even' : (net > 0 ? 'Up ' : 'Down ') + money(net); $('bjspd').textContent = ui.speed + 'x'
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(dump())) } catch (e) { } }, dump = () => ({ G: { ...G, ev: [] }, ui, pend });
  const refresh = () => { place(); tray(); controls() };
  function bets(f) { undo.push([...ui.bets]); if (undo.length > 40) undo.shift(); f(); save(); spots(); controls() }
  function tapSpot(i) {
    if (skip) return skip(); if (busy || G.phase !== 'bet') return; if (sum() + ui.chip > G.bank) return say(`You have ${money(r2(G.bank - sum()))} left to bet.`); bets(() => ui.bets[i] = (ui.bets[i] || 0) + ui.chip); P.clink()
  }
  function setHands(n) { undo = []; ui.n = n; if (n === 2 && sum() > G.bank) ui.bets[1] = 0; save(); refresh(); P.clink() }

  /* ---------- playing a round ---------- */
  function view() { // builds the table from the game as it stands, without animation
    lay.querySelectorAll('.bjc,.fly').forEach(e => e.remove()); const mk = (c, down) => { const o = card(c, down); lay.append(o.el); return o }; V = { d: G.dealer.map((c, i) => mk(c, i === 1 && !G.up)), h: G.hands.map(h => ({ spot: h.spot, bet: h.bet, dbl: h.dbl, res: h.res, pay: h.pay, cards: h.cards.map(c => mk(c)) })), cur: G.phase === 'play' ? G.cur : -1, bank: G.bank, out: r2(G.hands.reduce((x, h) => x + h.bet, 0) + G.ins) }; if (G.phase === 'bet' || G.phase === 'done') V.out = 0
  }
  async function run() { // plays out what the rules engine just did
    busy = true; controls(); const E = G.ev; G.ev = []; let won = false, lost = false, net = 0; const mid = (M.dx0 + M.dx1) / 2, hy = 12 + M.dw;
    for (const e of E) switch (e.t) {
      case 'card': { const o = card(e.c); V.h[e.to].cards.push(o); fly(o); place(); await sleep(e.to === V.cur || V.d.length > 1 ? 300 : 230); break }
      case 'dealer': { const o = card(e.down ? null : e.c, e.down); o.c = e.c; V.d.push(o); fly(o); place(); await sleep(V.d.length > 2 ? 520 : 230); break }
      case 'hole': { const o = V.d[1]; o.f.getContext('2d').drawImage(face(e.c), 0, 0); o.down = false; o.el.classList.remove('dn'); P.slide(); await sleep(200); badges(); await sleep(380); break }
      case 'peek': if (G.hands.length && BJ.val(V.d[0].c) % 9 < 2) { V.d[1].el.animate([{}, { rotate: '-5deg', translate: '0 -3px' }, {}], { duration: 380 / ui.speed }); await sleep(380); if (!e.bj && BJ.val(V.d[0].c) === 1) say('Dealer doesn’t have blackjack') } break;
      case 'turn': V.cur = e.i; spots(); badges(); if (V.h.length > 1) V.h.forEach((h, i) => h.cards.forEach(o => o.el.classList.toggle('dim', e.i >= 0 && i !== e.i))); break;
      case 'split': { const h = V.h[e.i], c = h.cards.pop(); V.h.splice(e.i + 1, 0, { spot: h.spot, bet: h.bet, cards: [c] }); V.out += h.bet; V.bank = r2(V.bank - h.bet); P.clink(); place(); controls(); await sleep(320); break }
      case 'double': { const h = V.h[e.i]; V.out += h.bet; V.bank = r2(V.bank - h.bet); h.bet *= 2; h.dbl = true; P.clink(); spots(); controls(); await sleep(140); break }
      case 'ins': V.bank = r2(V.bank - G.ins); V.out += G.ins; P.clink(); controls(); break;
      case 'bust': V.h[e.i].res = 'bust'; badges(); await sleep(260); break;
      case 'surrender': V.h[e.i].res = 'surrender'; V.h[e.i].pay = V.h[e.i].bet / 2; badges(); await sleep(200); break;
      case 'insres': say(e.pay ? `Insurance pays ${money(e.pay * 2 / 3)}` : 'Insurance loses'); V.bank = r2(V.bank + e.pay); break;
      case 'res': { const h = V.h[e.i]; h.res = e.r; h.pay = e.pay; net += e.pay - h.bet; if (e.pay > h.bet) { won = true; chips(mid, hy, h.cx + M.cr * .9, M.by - 4, e.pay - h.bet, e.i * 60) } else if (!e.pay) { lost = true; h.gone = 1; chips(h.cx, M.by, mid, hy, h.bet, e.i * 60) } V.bank = r2(V.bank + e.pay); const s = ui.st; s[e.pay > h.bet ? 'w' : e.r === 'push' ? 'p' : 'l']++; if (e.r === 'blackjack') s.bj++; break }
      case 'reshuffle': say('Out of cards. Discards shuffled back in', 2600); tray(); await sleep(500); break;
      case 'shuffle': await shuffled(); break;
    }
    if (G.phase === 'done') { V.cur = -1; V.out = 0; spots(); badges(); V.h.forEach(h => h.cards.forEach(o => o.el.classList.remove('dim'))); ui.st.r++; if (won) P.stack(); else if (lost) P.rake(); controls(); save(); await until(won && net > 0 ? 1700 : 1500); await sweep() }
    busy = false; save(); refresh()
  }
  async function sweep() { // cards go to the tray, then the tray and counter update
    const t = M.tray, all = [...V.h.flatMap(h => h.cards), ...V.d]; badges(); bd.forEach(b => b && (b.style.display = 'none')); all.forEach((o, i) => setTimeout(() => { o.el.style.zIndex = 70 + i; o.el.classList.add('dn'); at(o.el, t.x + t.w * .3, t.y + t.h * .5, ' rotate(6deg) scale(.6)') }, i * 18 / ui.speed)); P.slide(); await sleep(330 + all.length * 18); all.forEach(o => o.el.remove());
    BJ.collect(G); V = { d: [], h: [], cur: -1, bank: G.bank, out: 0 }; if (pend) { applyRules(); } if (G.cut) { BJ.shuffle(G); G.ev = []; tray(); say('Cut card came out. New shoe', 2200); await shuffled(true) } while (sum() > G.bank && ui.bets.some((b, i) => b && i < ui.n)) { const i = ui.n === 2 && ui.bets[1] ? 1 : 0; ui.bets[i] = i ? 0 : Math.floor(G.bank); if (!i) break } undo = []; if (G.bank < 1) say('You’re out of chips. Buy in again from Menu, Settings.', 5000)
  }
  async function shuffled() { tray(); for (let i = 0; i < 4; i++) { P.slide(1.3); await sleep(130) } }
  function applyRules() { const r = pend; pend = null; const fresh = r.decks !== G.rules.decks || r.pen !== G.rules.pen; G.rules = r; if (fresh) { BJ.shuffle(G); G.ev = []; say('New shoe, ' + decks(r.decks)) } felt(); $('bjleft').hidden = ui.count !== 'on' }
  function go(a) {
    if (busy) return; const p = G.phase;
    if (p === 'bet') {
      if (a === 'undo' && undo.length) { ui.bets = undo.pop(); save(); spots(); controls(); P.clink() } else if (a === 'clear') bets(() => ui.bets = ui.bets.map((b, i) => i < ui.n ? 0 : b)); else if (a === 'x2') { if (sum() * 2 > G.bank) return say('Not enough on the rail to double that.'); bets(() => ui.bets = ui.bets.map((b, i) => i < ui.n ? b * 2 : b)); P.clink() } else if (a === 'hands') setHands(3 - ui.n);
      else if (a === 'deal') { const b = live(); if (!b.length) return say('Tap a circle to bet.'); if (sum() > G.bank) return say(`That’s more than the ${money(G.bank)} you have.`); G.ev = []; $('bjsay').classList.remove('on'); if (!BJ.deal(G, b)) return; V = { d: [], h: b.map(x => ({ ...x, cards: [] })), cur: -1, bank: r2(G.start - sum()), out: sum() }; save(); run() } return
    }
    G.ev = []; if (a === 'ins' || a === 'noins') { if (!BJ.insure(G, a === 'ins')) return } else if (!BJ.act(G, a)) return; save(); run()
  }
  $('bjctl').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.v) { ui.chip = +b.dataset.v; save(); controls(); P.clink() } else go(b.dataset.a) };
  $('bjt').addEventListener('click', e => { if (skip && !e.target.closest('#bjtray,#bjbig,#bjset')) skip() });
  document.addEventListener('keydown', e => { if (!document.body.classList.contains('bj') || e.metaKey || e.ctrlKey || /SELECT|INPUT/.test(e.target.tagName)) return; const a = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender', ' ': 'deal' }[e.key.toLowerCase()]; if (a) { e.preventDefault(); if (skip) skip(); else go(a) } });
  $('bjspd').onclick = () => { ui.speed = { 1: 1.5, 1.5: 2, 2: 3, 3: 1 }[ui.speed] || 1; document.documentElement.style.setProperty('--t', .3 / ui.speed + 's'); save(); controls() };

  /* ---------- settings ---------- */
  function pens() { const d = +$('bs_decks').value, L = []; for (let p = d > 2 ? 1 : .5; p <= BJ.maxPen(d); p += .25) L.push(`<option value="${p}">${p} of ${d} decks (${Math.round(p / d * 1000) / 10}%)</option>`); $('bs_pen').innerHTML = L.reverse().join('') }
  const want = () => pend || G.rules;
  function openSet() { const s = $('bjset'); $('tabs').hidden = true; toggleBig(false); if (!s.hidden) return void (s.hidden = true); const r = want(); $('bs_decks').value = r.decks; pens(); $('bs_pen').value = r.pen; for (const k of ['h17', 'das', 'ls']) $('bs_' + k).value = r[k] ? 1 : 0; $('bs_bank').value = ui.bank; $('bs_count').value = ui.count; $('bs_felt').value = ui.felt; $('bs_snd').value = P.sound ? 1 : 0; const t = ui.st; $('bjst').textContent = t.r ? `${t.r} rounds. ${t.w} hands won, ${t.p} pushed, ${t.l} lost, ${t.bj} blackjacks.` : 'No rounds yet.'; $('bjshuf').disabled = busy || G.phase !== 'bet'; s.hidden = false; s.scrollTop = 0 }
  function rule(k, v) { const r = { ...want(), [k]: v }; if (k === 'decks') { r.pen = v === 2 ? 1.5 : 4.5; $('bs_decks').value = v; pens(); $('bs_pen').value = r.pen } pend = r; if (!busy && G.phase === 'bet') { applyRules(); refresh() } else say('That changes after this round'); save() }
  $('bs_decks').onchange = e => rule('decks', +e.target.value); $('bs_pen').onchange = e => rule('pen', +e.target.value); for (const k of ['h17', 'das', 'ls']) $('bs_' + k).onchange = e => rule(k, e.target.value === '1');
  $('bs_count').onchange = e => { ui.count = e.target.value; save(); tray() }; $('bs_felt').onchange = e => { ui.felt = e.target.value; save(); felt() }; $('bs_snd').onchange = e => { P.sound = e.target.value === '1'; P.clink() };
  $('bjshuf').onclick = () => { if (busy || G.phase !== 'bet') return; BJ.shuffle(G); G.ev = []; $('bjset').hidden = true; say('New shoe'); shuffled(); save(); refresh() };
  $('bjnew').onclick = () => { if (busy) return say('Finish this round first'); const b = Math.round(+$('bs_bank').value); if (!(b >= 1)) return say('Enter a buy-in of $1 or more'); ui.bank = b; ui.st = { r: 0, w: 0, p: 0, l: 0, bj: 0 }; const r = want(); pend = null; G = BJ.create(r, b); G.ev = []; undo = []; if (sum() > b) ui.bets = [0, 0]; $('bjset').hidden = true; view(); save(); felt(); refresh() };
  new MutationObserver(() => $('bjmenu').setAttribute('aria-expanded', !$('tabs').hidden || !$('bjset').hidden)).observe($('bjset'), { attributes: true, attributeFilter: ['hidden'] }); new MutationObserver(() => $('bjmenu').setAttribute('aria-expanded', !$('tabs').hidden || !$('bjset').hidden)).observe($('tabs'), { attributes: true, attributeFilter: ['hidden'] });

  /* ---------- start ---------- */
  function load(d) {
    try { d = d || JSON.parse(localStorage.getItem(KEY)) } catch (e) { } const ok = d && d.G && Array.isArray(d.G.shoe) && d.G.rules; if (ok) { ui = { ...ui, ...d.ui }; G = d.G; G.ev = []; pend = d.pend || null } else { G = BJ.create({}, ui.bank); G.ev = [] } BJ.secure(2);
    if (G.phase === 'done') { BJ.collect(G); if (G.cut) { BJ.shuffle(G); G.ev = [] } } if (pend && G.phase === 'bet') { G.rules = pend; pend = null; BJ.shuffle(G); G.ev = [] } document.documentElement.style.setProperty('--t', .3 / ui.speed + 's')
  }
  const resize = () => { if (measure()) { felt(); refresh() } };
  function open() { if (!G) { load(window.BJ_SAVED); view() } resize() }
  let rt; new ResizeObserver(() => { if (G && document.body.classList.contains('bj') && !busy) { clearTimeout(rt); rt = setTimeout(resize, 30) } else if (G) measure() }).observe($('bjt'));
  (document.fonts ? Promise.all(['700 78px Barlow', '700 104px Besley', '600 16px Barlow'].map(f => document.fonts.load(f))) : Promise.resolve()).then(() => { for (const k in faces) delete faces[k]; if (G && document.body.classList.contains('bj') && !busy) { view(); resize() } }).catch(() => { });
  new Image().src = 'tray.webp';
  return { open, openSet, dump: () => G ? dump() : null, _: { get G() { return G }, get busy() { return busy }, set G(g) { G = g }, get ui() { return ui }, view, refresh, run, go } }
})();
