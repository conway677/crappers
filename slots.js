// The slot machines across the room, for atmosphere. Three kinds of cabinet: mechanical reels with a lever,
// video slots with a big themed screen, and wheel toppers. Every game here is made up for this app.
// SLOTS.build(THREE, { retro, logo, text }) returns { group, tick(now), jackpot(), dispose() }.
// tick() moves the lights and reels; it returns 2 while something is spinning or celebrating (draw smoothly),
// 1 while only the lights are chasing (a few frames a second is plenty), 0 if nothing changed.
var SLOTS = (() => {
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // ---------- symbols ----------
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
  function star(g, x, y, r, n = 5, k = .45) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.closePath() }
  const SYM = {
    seven(g, x, y, s, F, c = '#e8132b') { g.font = `${s * 1.15}px ${F.logo}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = s * .14; g.strokeStyle = '#3a0508'; g.strokeText('7', x, y + s * .06); g.fillStyle = c; g.fillText('7', x, y + s * .06); g.lineWidth = s * .04; g.strokeStyle = '#ffd34d'; g.strokeText('7', x, y + s * .06) },
    bar(g, x, y, s, F, n = 1) { const h = s * .3, gap = s * .06, top = y - (n * h + (n - 1) * gap) / 2; for (let i = 0; i < n; i++) { rr(g, x - s * .5, top + i * (h + gap), s, h, h * .3); g.fillStyle = '#16121c'; g.fill(); g.lineWidth = s * .04; g.strokeStyle = '#ffd34d'; g.stroke(); g.fillStyle = '#fff'; g.font = `${h * .8}px ${F.logo}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BAR', x, top + i * (h + gap) + h * .55) } },
    cherry(g, x, y, s) { g.strokeStyle = '#2f8a2b'; g.lineWidth = s * .07; g.beginPath(); g.moveTo(x - s * .22, y + s * .1); g.quadraticCurveTo(x - s * .05, y - s * .3, x + s * .18, y - s * .42); g.moveTo(x + s * .2, y + s * .14); g.quadraticCurveTo(x + s * .14, y - s * .2, x + s * .18, y - s * .42); g.stroke(); g.fillStyle = '#3fae35'; g.beginPath(); g.ellipse(x + s * .3, y - s * .42, s * .16, s * .07, -.4, 0, 7); g.fill(); for (const [dx, dy] of [[-.22, .2], [.2, .24]]) { const r = s * .21, gr = g.createRadialGradient(x + dx * s - r * .35, y + dy * s - r * .4, r * .1, x + dx * s, y + dy * s, r); gr.addColorStop(0, '#ff8a8a'); gr.addColorStop(.35, '#e0102a'); gr.addColorStop(1, '#7a0010'); g.fillStyle = gr; g.beginPath(); g.arc(x + dx * s, y + dy * s, r, 0, 7); g.fill() } },
    bell(g, x, y, s) { const gr = g.createLinearGradient(x - s * .4, 0, x + s * .4, 0); gr.addColorStop(0, '#a86a00'); gr.addColorStop(.35, '#ffe27a'); gr.addColorStop(1, '#b37800'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - s * .42, y + s * .3); g.quadraticCurveTo(x - s * .34, y + s * .2, x - s * .3, y - s * .05); g.bezierCurveTo(x - s * .3, y - s * .48, x + s * .3, y - s * .48, x + s * .3, y - s * .05); g.quadraticCurveTo(x + s * .34, y + s * .2, x + s * .42, y + s * .3); g.closePath(); g.fill(); g.fillStyle = '#7a4c00'; g.beginPath(); g.arc(x, y + s * .36, s * .09, 0, 7); g.fill() },
    gem(g, x, y, s, F, c = '#29b8ff') { g.fillStyle = c; g.beginPath(); g.moveTo(x - s * .4, y - s * .12); g.lineTo(x - s * .22, y - s * .36); g.lineTo(x + s * .22, y - s * .36); g.lineTo(x + s * .4, y - s * .12); g.lineTo(x, y + s * .4); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(x - s * .22, y - s * .36); g.lineTo(x, y - s * .12); g.lineTo(x - s * .4, y - s * .12); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(x + s * .4, y - s * .12); g.lineTo(x, y + s * .4); g.lineTo(x, y - s * .12); g.closePath(); g.fill() },
    coin(g, x, y, s, F) { const r = s * .4, gr = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); gr.addColorStop(0, '#fff3a8'); gr.addColorStop(.5, '#ffc21a'); gr.addColorStop(1, '#a66b00'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = s * .04; g.strokeStyle = '#8a5600'; g.beginPath(); g.arc(x, y, r * .78, 0, 7); g.stroke(); g.fillStyle = '#8a5600'; g.font = `${r * 1.1}px ${F.logo}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', x, y + r * .08) },
    star(g, x, y, s) { star(g, x, y, s * .42); g.fillStyle = '#ffd34d'; g.fill(); g.lineWidth = s * .04; g.strokeStyle = '#b07a00'; g.stroke() },
    card(g, x, y, s, F, t, c) { g.font = `${s * .74}px ${F.logo}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = s * .1; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(t, x, y + s * .05); const gr = g.createLinearGradient(0, y - s * .35, 0, y + s * .35); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, c); gr.addColorStop(1, c); g.fillStyle = gr; g.fillText(t, x, y + s * .05) },
    flake(g, x, y, s) { g.strokeStyle = '#e8f7ff'; g.lineWidth = s * .07; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a), d = Math.sin(a); g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * s * .4, y + d * s * .4); g.moveTo(x + c * s * .24 - d * s * .1, y + d * s * .24 + c * s * .1); g.lineTo(x + c * s * .3, y + d * s * .3); g.lineTo(x + c * s * .24 + d * s * .1, y + d * s * .24 - c * s * .1); g.stroke() } },
    print(g, x, y, s) { g.fillStyle = '#d9f1ff'; g.beginPath(); g.ellipse(x, y + s * .12, s * .2, s * .28, 0, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x - s * .2 + i * s * .13, y - s * .26 - (i === 1 || i === 2 ? s * .05 : 0), s * .07, 0, 7); g.fill() } },
    tree(g, x, y, s) { g.fillStyle = '#1f7a52'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, y - s * .42 + i * s * .18); g.lineTo(x - s * (.2 + i * .08), y - s * .1 + i * s * .2); g.lineTo(x + s * (.2 + i * .08), y - s * .1 + i * s * .2); g.closePath(); g.fill() } g.fillStyle = '#5b3a1e'; g.fillRect(x - s * .05, y + s * .3, s * .1, s * .12); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - s * .42); g.lineTo(x - s * .08, y - s * .3); g.lineTo(x + s * .08, y - s * .3); g.fill() },
    house(g, x, y, s, F, kind = 0) { const wall = ['#e8c35a', '#a0703c', '#b8432f'][kind], roof = ['#c99a2e', '#6e4a24', '#5b2a22'][kind]; g.fillStyle = wall; g.fillRect(x - s * .3, y - s * .05, s * .6, s * .42); if (kind === 2) { g.strokeStyle = '#e8d6c8'; g.lineWidth = s * .02; for (let r = 0; r < 5; r++) { g.beginPath(); g.moveTo(x - s * .3, y - s * .05 + r * s * .084); g.lineTo(x + s * .3, y - s * .05 + r * s * .084); g.stroke() } } if (kind === 0) { g.strokeStyle = '#b8902a'; g.lineWidth = s * .015; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(x - s * .28 + i * s * .07, y - s * .05); g.lineTo(x - s * .3 + i * s * .07, y + s * .37); g.stroke() } } g.fillStyle = roof; g.beginPath(); g.moveTo(x - s * .4, y - s * .02); g.lineTo(x, y - s * .42); g.lineTo(x + s * .4, y - s * .02); g.closePath(); g.fill(); g.fillStyle = '#3a2412'; g.fillRect(x - s * .07, y + s * .14, s * .14, s * .23) },
    gust(g, x, y, s) { g.strokeStyle = '#eaf6ff'; g.lineWidth = s * .07; g.lineCap = 'round'; for (const [dy, l] of [[-.2, .7], [0, .9], [.2, .6]]) { g.beginPath(); g.moveTo(x - s * .4, y + dy * s); g.lineTo(x - s * .4 + l * s * .6, y + dy * s); g.arc(x - s * .4 + l * s * .6, y + dy * s - s * .08, s * .08, Math.PI / 2, -Math.PI * .9, true); g.stroke() } },
    flame(g, x, y, s) { const gr = g.createLinearGradient(0, y + s * .4, 0, y - s * .45); gr.addColorStop(0, '#ffe066'); gr.addColorStop(.5, '#ff7a1a'); gr.addColorStop(1, '#d11a1a'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - s * .45); g.bezierCurveTo(x + s * .1, y - s * .2, x + s * .38, y - s * .1, x + s * .3, y + s * .18); g.bezierCurveTo(x + s * .25, y + s * .42, x - s * .25, y + s * .42, x - s * .3, y + s * .18); g.bezierCurveTo(x - s * .34, y - s * .05, x - s * .12, y - s * .1, x, y - s * .45); g.fill() },
    bolt(g, x, y, s) { g.fillStyle = '#ffe94d'; g.beginPath(); g.moveTo(x + s * .12, y - s * .45); g.lineTo(x - s * .22, y + s * .05); g.lineTo(x - s * .02, y + s * .05); g.lineTo(x - s * .14, y + s * .45); g.lineTo(x + s * .24, y - s * .08); g.lineTo(x + s * .04, y - s * .08); g.closePath(); g.fill(); g.lineWidth = s * .03; g.strokeStyle = '#fff'; g.stroke() },
    pearl(g, x, y, s) { g.fillStyle = '#f3a6c8'; g.beginPath(); g.ellipse(x, y + s * .12, s * .38, s * .22, 0, 0, Math.PI); g.fill(); const gr = g.createRadialGradient(x - s * .08, y - s * .08, s * .02, x, y, s * .2); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#c9d6e8'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * .18, 0, 7); g.fill() },
    shell(g, x, y, s) { g.fillStyle = '#ff9e7a'; g.beginPath(); g.moveTo(x, y + s * .38); for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; g.lineTo(x + Math.cos(a) * s * .4, y + s * .02 + Math.sin(a) * s * .36) } g.closePath(); g.fill(); g.strokeStyle = '#c4573a'; g.lineWidth = s * .03; for (let i = 1; i < 8; i++) { const a = Math.PI + i * Math.PI / 8; g.beginPath(); g.moveTo(x, y + s * .38); g.lineTo(x + Math.cos(a) * s * .38, y + s * .02 + Math.sin(a) * s * .34); g.stroke() } },
    volcano(g, x, y, s) { g.fillStyle = '#5a2a1a'; g.beginPath(); g.moveTo(x - s * .42, y + s * .38); g.lineTo(x - s * .1, y - s * .2); g.lineTo(x + s * .1, y - s * .2); g.lineTo(x + s * .42, y + s * .38); g.closePath(); g.fill(); g.fillStyle = '#ff6a1a'; g.beginPath(); g.moveTo(x - s * .1, y - s * .2); g.lineTo(x - s * .02, y + s * .1); g.lineTo(x + s * .05, y - s * .05); g.lineTo(x + s * .1, y - s * .2); g.fill(); SYM.coin(g, x, y - s * .34, s * .4, this) },
    dragon(g, x, y, s) { g.fillStyle = '#ff3b2e'; g.beginPath(); g.moveTo(x - s * .4, y + s * .3); g.quadraticCurveTo(x - s * .1, y - s * .5, x + s * .38, y - s * .18); g.lineTo(x + s * .1, y - s * .08); g.lineTo(x + s * .3, y + s * .05); g.lineTo(x - s * .02, y + s * .08); g.quadraticCurveTo(x - s * .1, y + s * .3, x - s * .4, y + s * .3); g.fill(); g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(x + s * .16, y - s * .2, s * .04, 0, 7); g.fill() },
    clover(g, x, y, s) { g.fillStyle = '#2fbf4a'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(x + Math.cos(a) * s * .17, y + Math.sin(a) * s * .17 - s * .05, s * .16, 0, 7); g.fill() } g.strokeStyle = '#1e8a32'; g.lineWidth = s * .05; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * .05, y + s * .3, x + s * .18, y + s * .42); g.stroke() }
  };
  // ---------- the games ----------
  const CARDS = [['A', '#ff4d6d'], ['K', '#4db8ff'], ['Q', '#b06dff'], ['J', '#4dff88']];
  const GAMES = [
    { kind: 'reel', name: ['TRIPLE', 'LUCKY 7s'], c: ['#d4102a', '#4a0010', '#ffd34d'], syms: ['seven', 'bar', 'cherry', 'bar3', 'seven', 'bell', 'bar2', 'cherry', 'star', 'bar'] },
    { kind: 'video', theme: 'yeti', name: ['SASQUATCH', 'SUMMIT'], c: ['#1d6fd1', '#081a3d', '#bff0ff'], syms: ['yeti', 'print', 'flake', 'tree', 'A', 'K', 'Q', 'J', 'coin', 'flake'] },
    { kind: 'video', theme: 'houses', name: ['BLOWN', 'AWAY'], c: ['#3fae35', '#0d3a1a', '#ffe066'], syms: ['house2', 'house1', 'house0', 'gust', 'coin', 'A', 'K', 'Q', 'J', 'gust'] },
    { kind: 'wheel', name: ['BIG SPIN', 'BONUS'], c: ['#7a1fd1', '#1d0640', '#ffd34d'], syms: ['seven', 'bar', 'star', 'bar2', 'seven', 'cherry', 'bar3', 'star', 'bell', 'bar'] },
    { kind: 'reel', name: ['BLAZING', 'BARS'], c: ['#1d4fd1', '#060f3a', '#ff7a1a'], syms: ['bar', 'bar2', 'bar3', 'flame', 'seven', 'bar', 'bar2', 'flame', 'bar3', 'seven'] },
    { kind: 'video', theme: 'dragon', name: ["DRAGON'S", 'HOARD'], c: ['#c4161c', '#2a0306', '#ffcf3a'], syms: ['dragon', 'flame', 'gem', 'coin', 'A', 'K', 'Q', 'J', 'gem', 'coin'] },
    { kind: 'video', theme: 'volcano', name: ['CASH', 'VOLCANO'], c: ['#ff6a1a', '#2a0a2e', '#ffe066'], syms: ['volcano', 'coin', 'gem', 'flame', 'A', 'K', 'Q', 'J', 'coin', 'flame'] },
    { kind: 'reel', name: ['CHERRY', 'CHARM'], c: ['#e8338f', '#3a0624', '#fff2a8'], syms: ['cherry', 'seven', 'cherry', 'bar', 'clover', 'cherry', 'bar2', 'bell', 'cherry', 'star'] },
    { kind: 'video', theme: 'storm', name: ['THUNDER', 'CASH'], c: ['#7a3cff', '#0c0626', '#ffe94d'], syms: ['bolt', 'coin', 'gem', 'star', 'A', 'K', 'Q', 'J', 'bolt', 'coin'] },
    { kind: 'wheel', name: ['MEGA', 'WHEEL'], c: ['#0f9e8e', '#03231f', '#ffd34d'], syms: ['seven', 'bell', 'bar', 'clover', 'seven', 'bar2', 'cherry', 'star', 'bar3', 'bell'] },
    { kind: 'reel', name: ['GOLDEN', 'BELLS'], c: ['#d49a10', '#3a2400', '#fff6d0'], syms: ['bell', 'seven', 'bar', 'bell', 'cherry', 'bar2', 'bell', 'star', 'bar3', 'seven'] },
    { kind: 'video', theme: 'lagoon', name: ['PEARL', 'LAGOON'], c: ['#18c2c2', '#03243a', '#fff'], syms: ['pearl', 'shell', 'gem', 'coin', 'A', 'K', 'Q', 'J', 'shell', 'pearl'] }
  ];
  function drawSym(g, k, x, y, s, F) {
    const card = CARDS.find(c => c[0] === k); if (card) return SYM.card(g, x, y, s, F, card[0], card[1]);
    if (/^bar\d$/.test(k)) return SYM.bar(g, x, y, s, F, +k[3]); if (/^house\d$/.test(k)) return SYM.house(g, x, y, s, F, +k[5]);
    if (k === 'yeti') return yeti(g, x, y + s * .05, s * .9); (SYM[k] || SYM.star).call(F, g, x, y, s, F)
  }
  // our own snow beast: shaggy white fur, a blue face and a big grin
  function yeti(g, x, y, s) {
    g.fillStyle = '#f2fbff'; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = s * (.38 + (i % 2) * .05); g.beginPath(); g.arc(x + Math.cos(a) * r * .9, y + Math.sin(a) * r, s * .12, 0, 7); g.fill() } g.beginPath(); g.ellipse(x, y, s * .38, s * .42, 0, 0, 7); g.fill();
    g.fillStyle = '#5aa6e0'; g.beginPath(); g.ellipse(x, y + s * .04, s * .24, s * .26, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * .1, y - s * .04, s * .07, 0, 7); g.fill() } g.fillStyle = '#10223a'; for (const d of [-1, 1]) { g.beginPath(); g.arc(x + d * s * .1, y - s * .03, s * .035, 0, 7); g.fill() }
    g.fillStyle = '#2a0c18'; g.beginPath(); g.ellipse(x, y + s * .14, s * .14, s * .08, 0, 0, Math.PI); g.fill(); g.fillStyle = '#fff'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x + d * s * .1, y + s * .14); g.lineTo(x + d * s * .07, y + s * .2); g.lineTo(x + d * s * .04, y + s * .14); g.fill() }
  }
  // ---------- painting ----------
  function bulbs(g, x, y, w, h, n, on, col) { // a row of marquee bulbs round a rectangle; on: which half is lit
    const per = 2 * (w + h), step = per / n; for (let i = 0; i < n; i++) { let d = i * step, px, py; if (d < w) { px = x + d; py = y } else if ((d -= w) < h) { px = x + w; py = y + d } else if ((d -= h) < w) { px = x + w - d; py = y + h } else { d -= w; px = x; py = y + h - d }
      const lit = (i + on) % 2 === 0, r = Math.min(w, h) * .035 + 2; if (lit) { const gr = g.createRadialGradient(px, py, 0, px, py, r * 2.6); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, r * 2.6, 0, 7); g.fill() } else { g.fillStyle = 'rgba(80,60,40,.9)'; g.beginPath(); g.arc(px, py, r * .8, 0, 7); g.fill() } }
  }
  function logo(g, lines, x, y, w, size, F, col, glow) { // the game's name, chunky and outlined
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    lines.forEach((t, i) => { let z = size * (i ? 1.15 : .8); g.font = `${z}px ${F.logo}`; while (g.measureText(t).width > w && z > 8) { z -= 2; g.font = `${z}px ${F.logo}` } const yy = y + (i - (lines.length - 1) / 2) * size * 1.05;
      g.save(); g.shadowColor = glow; g.shadowBlur = size * .35; g.lineWidth = z * .2; g.strokeStyle = '#140818'; g.strokeText(t, x, yy); g.restore();
      const gr = g.createLinearGradient(0, yy - z / 2, 0, yy + z / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, col); gr.addColorStop(1, shade(col, -.35)); g.fillStyle = gr; g.fillText(t, x, yy); g.lineWidth = z * .035; g.strokeStyle = 'rgba(255,255,255,.7)'; g.strokeText(t, x, yy) });
  }
  function shade(c, k) { const n = parseInt(c.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join('') }
  function scene(g, G, w, h, F) { // the art behind a video game's reels
    const [a, b, hi] = G.c, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const R = (n, f) => { for (let i = 0; i < n; i++) f(i) };
    if (G.theme === 'yeti') { g.fillStyle = '#dff4ff'; for (const [x, p, q] of [[.15, .55, .35], [.5, .38, .45], [.85, .5, .35]]) { g.beginPath(); g.moveTo((x - q) * w, h * .92); g.lineTo(x * w, h * p); g.lineTo((x + q) * w, h * .92); g.fill() } g.fillStyle = '#9fd0ef'; g.fillRect(0, h * .88, w, h * .12); g.fillStyle = '#fff'; R(70, () => { g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(1, 3.5), 0, 7); g.fill() }); yeti(g, w * .5, h * .86, w * .5) }
    if (G.theme === 'houses') { g.fillStyle = '#7fd0ff'; g.fillRect(0, 0, w, h * .6); g.fillStyle = '#4caf3c'; g.beginPath(); g.ellipse(w * .3, h * .95, w * .7, h * .22, 0, 0, 7); g.fill(); g.fillStyle = '#2f8a2b'; g.beginPath(); g.ellipse(w * .85, h * 1, w * .6, h * .22, 0, 0, 7); g.fill(); R(3, i => SYM.house(g, w * (.2 + i * .3), h * .8, w * .26, F, i)); g.globalAlpha = .9; R(4, i => SYM.gust(g, w * (.15 + i * .24), h * (.12 + (i % 2) * .08), w * .22)); g.globalAlpha = 1; R(10, () => SYM.coin(g, rnd(0, w), rnd(h * .05, h * .5), w * .07, F)) }
    if (G.theme === 'dragon') { R(30, () => SYM.coin(g, rnd(0, w), rnd(h * .7, h), w * .09, F)); R(8, () => SYM.flame(g, rnd(0, w), rnd(h * .55, h * .8), w * .16)); SYM.dragon(g, w * .5, h * .78, w * .55) }
    if (G.theme === 'volcano') { g.fillStyle = '#ff9a3a'; g.globalAlpha = .4; g.fillRect(0, h * .5, w, h * .5); g.globalAlpha = 1; SYM.volcano.call(F, g, w * .5, h * .78, w * .7); R(14, () => SYM.coin(g, rnd(w * .2, w * .8), rnd(h * .05, h * .45), w * .07, F)) }
    if (G.theme === 'storm') { g.fillStyle = 'rgba(40,20,80,.8)'; R(9, i => { g.beginPath(); g.arc(w * i / 8, h * .06, w * .16, 0, 7); g.fill() }); R(5, () => SYM.bolt(g, rnd(0, w), rnd(h * .55, h * .9), w * .22)); R(12, () => SYM.coin(g, rnd(0, w), rnd(h * .7, h), w * .07, F)) }
    if (G.theme === 'lagoon') { g.fillStyle = 'rgba(255,255,255,.15)'; R(25, () => { g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 8), 0, 7); g.fill() }); g.fillStyle = '#e8d29a'; g.fillRect(0, h * .9, w, h * .1); R(4, i => SYM.shell(g, w * (.12 + i * .25), h * .9, w * .16)); SYM.pearl(g, w * .5, h * .82, w * .3) }
    g.fillStyle = hi; g.globalAlpha = .08; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
  }
  // ---------- build ----------
  // The whole row draws in about a dozen calls: every picture sits in one atlas texture, every reel strip in a
  // second, and the solid parts are merged by material. Lights and reels move by rewriting colours and UVs.
  function build(THREE, o) {
    const F = { logo: o.logo, text: o.text }, retro = o.retro, made = [], V3 = THREE.Vector3;
    const mat4 = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
    // --- atlas of pictures ---
    const items = []; const pic = (c) => { const it = { c }; items.push(it); return it };
    // --- quads on the atlas ---
    const Q = { pos: [], uv: [], col: [], idx: [] }; const quads = [];
    const quad = (m, it, col = [1, 1, 1]) => { const q = { n: Q.pos.length / 3, it, col }; for (const [u, v] of [[0, 1], [1, 1], [0, 0], [1, 0]]) { const p = new V3(u - .5, v - .5, 0).applyMatrix4(m); Q.pos.push(p.x, p.y, p.z); Q.uv.push(0, 0); Q.col.push(...col) } Q.idx.push(q.n, q.n + 2, q.n + 1, q.n + 2, q.n + 3, q.n + 1); quads.push(q); return q };
    // --- solid parts, merged by material ---
    const bins = {}; const solid = (key, geo, m, col) => { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); if (col) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)) } (bins[key] = bins[key] || []).push(g); const b = bins[key]; return { key, k: b.length - 1 } };
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 14), ball = new THREE.SphereGeometry(1, 10, 8); made.push(box, cyl, ball);
    const C = c => new THREE.Color(c).toArray();
    // --- reel strips (second atlas) ---
    const NS = 10, C0 = .5, SW = 2048, SH = 1280, [SC, sgx] = cv(SW, SH);
    const strips = { video: 0, drum: 0 };
    const live = [], Y0 = -4.6, Z = -32;
    // the button deck art is the same on every machine
    const deckPic = (() => { const [c, g] = cv(256, 64); g.fillStyle = '#120a10'; g.fillRect(0, 0, 256, 64); ['#ff3b3b', '#ffd34d', '#ffd34d', '#3bff7a', '#3bb8ff'].forEach((col, k) => { rr(g, 14 + k * 48, 20, 38, 26, 6); g.fillStyle = col; g.fill() }); return pic(c) })();
    const pointerPic = (() => { const [c, g] = cv(64, 64); g.fillStyle = '#e8e8f0'; g.beginPath(); g.moveTo(32, 60); g.lineTo(10, 6); g.lineTo(54, 6); g.fill(); return pic(c) })();
    const reelQ = { pos: [], uv: [], idx: [] }, reelParts = []; // video columns and drums, one mesh
    const glow = { pos: [], col: [], parts: [] }; // candles and LED strips, one mesh with vertex colours
    const addGlow = (geo, m, col) => { const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), p = g.attributes.position.array, part = { a: glow.pos.length / 3, n: p.length / 3, col: col.slice() }; glow.pos.push(...p); for (let i = 0; i < part.n; i++) glow.col.push(...col); glow.parts.push(part); g.dispose(); return part };
    const levers = [], wheels = [];
    GAMES.forEach((G, i) => {
      const X = (i - 5.5) * 4, [ca, cb, hi] = G.c, at = (x, y, z, ...r) => mat4(X + x, y, Z + z, ...r);
      const S = { G, kind: G.kind, reels: [], next: performance.now() + rnd(1500, 14000), win: 0, ph: Math.random() * 1000 | 0, X };
      const trimCol = C(retro ? ca : shade(ca, -.2));
      solid('lac', box, at(0, Y0 + 1.75, 0, 3.2, 3.5, 2.4)); solid('chrome', box, at(0, Y0 + .12, 0, 3.24, .24, 2.44));
      solid('lac', box, at(0, -1.02, .75, 3.2, .3, 1.0, .25)); quad(at(0, -1.02 + Math.cos(.25) * .151, .75 + Math.sin(.25) * .151, 3.2, 1.0, 1, .25 - Math.PI / 2), deckPic);
      for (const sx of [-1, 1]) solid('trim', box, at(sx * 1.62, .9, .05, .1, 3.6, 2.2), trimCol);
      const up = G.kind === 'video' ? 4.7 : 3.7, top = -.85 + up; solid('lac', box, at(0, -.85 + up / 2, -.15, 3.2, up, 2.1));
      if (G.kind === 'video') {
        const [c, g] = cv(256, 384); scene(g, G, 256, 384, F); logo(g, G.name, 128, 56, 230, 44, F, hi, ca);
        g.fillStyle = 'rgba(0,0,0,.45)'; rr(g, 14, 108, 228, 150, 10); g.fill(); g.lineWidth = 4; g.strokeStyle = hi; g.stroke();
        g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(14, 330, 228, 40); g.fillStyle = hi; g.font = `22px ${F.logo}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GRAND  $' + (10000 + i * 3571 | 0).toLocaleString(), 128, 350);
        S.screen = quad(at(0, -.75 + up / 2 + .05, .96, 2.86, 4.3), pic(c));
        solid('chrome', box, at(0, top - .05, .92, 3.0, .08, .1)); solid('chrome', box, at(0, -.62, .92, 3.0, .08, .1));
        // five columns, each a window onto a doubled strip so it never has to wrap
        const col0 = strips.video++ * 140; for (const [blur, x0] of [[0, col0], [1, col0 + 68]]) for (let j = 0; j < NS * 2; j++) { if (!blur) drawSym(sgx, G.syms[j % NS], x0 + 32, 32 + j * 64, 50, F) }
        { const [t, tg] = cv(64, 64 * NS * 2); tg.drawImage(SC, col0, 0, 64, 64 * NS * 2, 0, 0, 64, 64 * NS * 2); for (let r = -8; r <= 8; r++) { sgx.globalAlpha = .1; sgx.drawImage(t, col0 + 68, r * 4) } sgx.globalAlpha = 1 } /* motion blur: many faint copies make a smooth smear */
        const ry = -.75 + up / 2 + .05 + (384 / 2 - 183) / 384 * 4.3;
        for (let k = 0; k < 5; k++) { const n = reelQ.pos.length / 3; for (const [u, v] of [[0, 1], [1, 1], [0, 0], [1, 0]]) { reelQ.pos.push(X + (k - 2) * .5 + (u - .5) * .48, ry + (v - .5) * 1.62, Z + .97); reelQ.uv.push(0, 0) } reelQ.idx.push(n, n + 2, n + 1, n + 2, n + 3, n + 1);
          const r = { kind: 'v', n, x: [col0, col0 + 68], p: Math.floor(rnd(0, NS)), blur: false }; reelParts.push(r); S.reels.push(r) }
        S.leds = addGlow(box, at(-1.5, -.75 + up / 2, 1.0, .07, up - .3, .07), C(hi)); S.leds2 = addGlow(box, at(1.5, -.75 + up / 2, 1.0, .07, up - .3, .07), C(hi));
        const [tc, tg] = cv(320, 180); tg.fillStyle = cb; rr(tg, 10, 30, 300, 140, 70); tg.fill(); tg.lineWidth = 10; tg.strokeStyle = hi; tg.stroke(); logo(tg, G.name, 160, 100, 260, 56, F, hi, ca);
        quad(at(0, top + .95, .5, 3.4, 1.9), pic(tc)); solid('lac', box, at(0, top + .5, .2, 2.6, 1.0, .5));
      } else {
        const [c, g] = cv(256, 320), gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, ca); gr.addColorStop(1, cb); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
        g.globalAlpha = .18; for (let k = 0; k < 14; k++) { g.fillStyle = k % 2 ? '#fff' : hi; g.beginPath(); g.moveTo(128, 150); g.arc(128, 150, 400, k * Math.PI / 7, (k + .5) * Math.PI / 7); g.fill() } g.globalAlpha = 1;
        logo(g, G.name, 128, 52, 236, 40, F, hi, ca);
        rr(g, 22, 104, 212, 120, 10); g.lineWidth = 12; g.strokeStyle = '#e8e8f0'; g.stroke(); g.save(); g.globalCompositeOperation = 'destination-out'; rr(g, 26, 108, 204, 112, 6); g.fill(); g.restore();
        g.fillStyle = 'rgba(0,0,0,.5)'; rr(g, 20, 240, 216, 66, 8); g.fill(); [[G.syms[0], '1000'], [G.syms[1], '250'], ['cherry', '10']].forEach(([k, p], r) => { for (let q = 0; q < 3; q++) drawSym(g, k, 40 + q * 26, 254 + r * 20, 17, F); g.font = `15px ${F.logo}`; g.fillStyle = hi; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(p, 150, 255 + r * 20) });
        const H = up - .3; S.screen = quad(at(0, -.7 + H / 2, 1.2, 2.9, H), pic(c)); /* glass stands proud of the cabinet; the drums bulge out between */
        const wy = -.7 + H / 2 + (160 - 164) / 320 * H;
        // drums: a doubled strip (sharp row, blurred row) so scrolling never has to wrap
        const y0 = strips.drum++ * 200, x0 = 1024;
        { const [one, og] = cv(512, 98); og.fillStyle = '#fbf6ea'; og.fillRect(0, 0, 512, 98); G.syms.forEach((k, j) => { og.save(); og.translate((j + .5) * 51.2, 49); og.rotate(Math.PI / 2); drawSym(og, k, 0, 0, 42, F); og.restore() });
          sgx.drawImage(one, x0, y0); sgx.drawImage(one, x0 + 512, y0); sgx.save(); sgx.beginPath(); sgx.rect(x0, y0 + 100, 1024, 98); sgx.clip(); sgx.fillStyle = '#fbf6ea'; sgx.fillRect(x0, y0 + 100, 1024, 98); for (let r = -8; r <= 8; r++) { sgx.globalAlpha = .1; for (const d of [0, 512, 1024, -512]) sgx.drawImage(one, x0 + d + r * 3.5, y0 + 100) } sgx.restore() }
        const dg = new THREE.CylinderGeometry(.6, .6, .72, 40, 1, true).rotateZ(Math.PI / 2).toNonIndexed();
        for (let k = 0; k < 3; k++) { const g2 = dg.clone().applyMatrix4(mat4(X + (k - 1) * .74, wy, Z + .55)), n = reelQ.pos.length / 3, P = g2.attributes.position.array, U = g2.attributes.uv.array; reelQ.pos.push(...P); const base = Array.from(U); for (let q = 0; q < U.length; q++) reelQ.uv.push(0); for (let q = 0; q < P.length / 3; q++) reelQ.idx.push(n + q);
          const r = { kind: 'd', n, count: P.length / 3, base, y0, p: Math.floor(rnd(0, NS)), blur: false }; reelParts.push(r); S.reels.push(r); g2.dispose() }
        dg.dispose();
        if (G.kind === 'reel') {
          const sign = [0, 1].map(on => { const [tc, tg] = cv(320, 150); const g2 = tg.createLinearGradient(0, 0, 0, 150); g2.addColorStop(0, shade(ca, .15)); g2.addColorStop(1, cb); tg.fillStyle = g2; tg.fillRect(0, 0, 320, 150); logo(tg, G.name, 160, 75, 270, 50, F, hi, ca); bulbs(tg, 10, 10, 300, 130, 30, on, hi); return pic(tc) });
          solid('lac', box, at(0, top + .75, .1, 3.2, 1.5, 1.7)); S.sign = quad(at(0, top + .75, .955, 3.2, 1.5), sign[0]); S.bulbs = sign;
          S.candle = addGlow(cyl, at(0, top + 1.75, 0, .2, .5, .2), C(hi)); addGlow(cyl, at(0, top + 2.2, 0, .2, .4, .2), C(ca)); solid('chrome', cyl, at(0, top + 1.52, 0, .26, .06, .26));
          solid('chrome', cyl, at(1.72, .7, .3, .18, .5, .18, 0, 0, Math.PI / 2));
          const lg = [cyl.toNonIndexed().applyMatrix4(mat4(0, .65, 0, .06, 1.3, .06)), ball.toNonIndexed().applyMatrix4(mat4(.06, 1.32, 0, .17, .17, .17))]; lg.forEach((g2, q) => { const n = g2.attributes.position.count, a = new Float32Array(n * 3); for (let v = 0; v < n; v++) a.set(q ? [.88, .1, .16] : [.85, .85, .88], v * 3); g2.setAttribute('color', new THREE.BufferAttribute(a, 3)) });
          const lv = { geo: merge(lg), m: mat4(X + 1.86, .7, Z + .3, 1, 1, 1, 0, 0, -.08) }; lg.forEach(g2 => g2.dispose()); levers.push(lv); S.lever = lv;
        } else {
          const [wc, wg] = cv(320, 320), N = 12; for (let k = 0; k < N; k++) { wg.fillStyle = k % 2 ? ca : (k % 4 ? hi : '#fff'); wg.beginPath(); wg.moveTo(160, 160); wg.arc(160, 160, 150, k / N * Math.PI * 2, (k + 1) / N * Math.PI * 2); wg.fill(); wg.save(); wg.translate(160, 160); wg.rotate((k + .5) / N * Math.PI * 2); wg.font = `22px ${F.logo}`; wg.fillStyle = k % 2 ? '#fff' : '#1a0a20'; wg.textAlign = 'right'; wg.textBaseline = 'middle'; wg.fillText(k === 0 ? 'JACKPOT' : [, 25, 50, 100, 20, 250, 30, 500, 40, 75, 1000, 60][k], 140, 0); wg.restore() }
          wg.lineWidth = 6; wg.strokeStyle = '#e8e8f0'; wg.beginPath(); wg.arc(160, 160, 150, 0, 7); wg.stroke(); SYM.star(wg, 160, 160, 60);
          const wl = { it: pic(wc), pos: [X, top + 1.7, Z + .62] }; wheels.push(wl); S.wheel = wl; S.wa = rnd(0, 6);
          const ring = [0, 1].map(on => { const [rc, rg] = cv(256, 256); rg.fillStyle = cb; rg.beginPath(); rg.arc(128, 128, 126, 0, 7); rg.arc(128, 128, 104, 0, 7, true); rg.fill(); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = 128 + Math.cos(a) * 115, y = 128 + Math.sin(a) * 115, lit = (k + on) % 2 === 0; if (lit) { const gr = rg.createRadialGradient(x, y, 0, x, y, 12); gr.addColorStop(0, '#fff'); gr.addColorStop(.35, hi); gr.addColorStop(1, 'rgba(0,0,0,0)'); rg.fillStyle = gr; rg.beginPath(); rg.arc(x, y, 12, 0, 7); rg.fill() } else { rg.fillStyle = '#3a2a20'; rg.beginPath(); rg.arc(x, y, 4, 0, 7); rg.fill() } } return pic(rc) });
          S.sign = quad(at(0, top + 1.7, .6, 3.5, 3.5), ring[0]); S.bulbs = ring; solid('lac', box, at(0, top + .5, .2, 1.4, 1.2, .6));
          quad(at(0, top + 3.3, .66, .5, .5), pointerPic);
        }
      }
      live.push(S);
    });
    function merge(list) { // non-indexed geometries with the same attributes into one
      const g = new THREE.BufferGeometry(); for (const name of Object.keys(list[0].attributes)) { const sz = list[0].attributes[name].itemSize, tot = list.reduce((a, b) => a + b.attributes[name].array.length, 0), arr = new Float32Array(tot); let o = 0; for (const s of list) { arr.set(s.attributes[name].array, o); o += s.attributes[name].array.length } g.setAttribute(name, new THREE.BufferAttribute(arr, sz)) } return g;
    }
    // pack the pictures: tallest first, in shelves
    const AW = 2048; let ax = 0, ay = 0, rowH = 0; items.sort((a, b) => b.c.height - a.c.height);
    for (const it of items) { if (ax + it.c.width > AW) { ax = 0; ay += rowH + 6; rowH = 0 } it.x = ax; it.y = ay; ax += it.c.width + 6; rowH = Math.max(rowH, it.c.height) }
    const AH = 1 << Math.ceil(Math.log2(ay + rowH)), [A, ag] = cv(AW, AH); for (const it of items) { ag.drawImage(it.c, it.x, it.y); it.c = { width: it.c.width, height: it.c.height } } // keep only the sizes
    const T = (c, max) => { if (retro) { const [s, g] = cv(c.width / 3 | 0, c.height / 3 | 0); g.drawImage(c, 0, 0, s.width, s.height); c = s } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; if (retro) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false } else t.anisotropy = max; made.push(t); return t };
    const atlas = T(A, o.aniso || 4), stripT = T(SC, o.aniso || 4);
    const rect = it => [it.x / AW, (it.x + it.c.width) / AW, 1 - it.y / AH, 1 - (it.y + it.c.height) / AH];
    const setQuad = (q, it) => { q.it = it; const [u0, u1, v1, v0] = rect(it), a = q.n * 2; aUV.set([u0, v1, u1, v1, u0, v0, u1, v0], a) };
    // the atlas mesh
    const ag2 = new THREE.BufferGeometry(); ag2.setAttribute('position', new THREE.Float32BufferAttribute(Q.pos, 3)); const aUV = new Float32Array(Q.uv.length), aCol = new Float32Array(Q.col); ag2.setAttribute('uv', new THREE.BufferAttribute(aUV, 2)); ag2.setAttribute('color', new THREE.BufferAttribute(aCol, 3)); ag2.setIndex(Q.idx); quads.forEach(q => setQuad(q, q.it));
    const am = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true, alphaTest: .4, fog: false, toneMapped: false }); made.push(am, ag2);
    const group = new THREE.Group(); group.add(new THREE.Mesh(ag2, am));
    // wheels: discs on the atlas, turned as meshes
    const wm = new THREE.MeshBasicMaterial({ map: atlas, fog: false, toneMapped: false }); made.push(wm);
    for (const w of wheels) { const g = new THREE.CircleGeometry(1.45, 48), uv = g.attributes.uv, [u0, u1, v1, v0] = rect(w.it); for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0)); const m = new THREE.Mesh(g, wm); m.position.set(...w.pos); group.add(m); w.mesh = m; made.push(g) }
    // reels mesh
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(reelQ.pos, 3)); const rUV = new Float32Array(reelQ.uv.length); rg.setAttribute('uv', new THREE.BufferAttribute(rUV, 2)); rg.setIndex(reelQ.idx); rg.computeVertexNormals();
    const rm = new THREE.MeshBasicMaterial({ map: stripT, alphaTest: .05, fog: false, toneMapped: false }); made.push(rg, rm); group.add(new THREE.Mesh(rg, rm));
    const setReel = (r, p) => { r.p = p; const q = ((p % NS) + NS) % NS;
      if (r.kind === 'v') { const x0 = r.x[r.blur ? 1 : 0], u0 = x0 / SW, u1 = (x0 + 64) / SW, top = (NS - q) * 64, v1 = 1 - top / SH, v0 = 1 - (top + 192) / SH; rUV.set([u0, v1, u1, v1, u0, v0, u1, v0], r.n * 2) }
      else { const off = ((q + C0) / NS) % 1, y = r.y0 + (r.blur ? 100 : 0), v1 = 1 - y / SH, v0 = 1 - (y + 98) / SH; for (let k = 0; k < r.count; k++) { const bu = r.base[k * 2], bv = r.base[k * 2 + 1]; rUV[(r.n + k) * 2] = (1024 + (bu + off) * 512) / SW; rUV[(r.n + k) * 2 + 1] = v0 + bv * (v1 - v0) } } };
    reelParts.forEach(r => setReel(r, r.p));
    // solid parts
    const lac = new THREE.MeshStandardMaterial({ color: retro ? '#0c0814' : '#160d12', roughness: .35, metalness: .3 }), chrome = new THREE.MeshStandardMaterial({ color: '#d8d8e0', metalness: 1, roughness: .18 }),
      trim = retro ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .6, roughness: .3 }), lev = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .3 });
    made.push(lac, chrome, trim, lev); const MS = { lac, chrome, trim };
    for (const [k, list] of Object.entries(bins)) { const g = merge(list); list.forEach(x => x.dispose()); made.push(g); group.add(new THREE.Mesh(g, MS[k])) }
    for (const l of levers) { const m = new THREE.Mesh(l.geo, lev); m.applyMatrix4(l.m); l.mesh = m; group.add(m); made.push(l.geo) }
    // candles and LED strips
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow.pos, 3)); const gCol = new Float32Array(glow.col); gg.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
    const gm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }); made.push(gg, gm); group.add(new THREE.Mesh(gg, gm));
    const tint = (part, k) => { for (let i = 0; i < part.n; i++) gCol.set([part.col[0] * k, part.col[1] * k, part.col[2] * k], (part.a + i) * 3) };
    const bright = (q, k) => aCol.fill(k, q.n * 3, q.n * 3 + 12);
    // ---------- motion ----------
    const easeBack = u => { const c = 1.6; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2 };
    function spin(S, now, big) {
      const dur = rnd(1300, 2100); S.spinT = now; S.reels.forEach((r, k) => { r.v = rnd(.011, .015); r.p0 = r.p; r.stop = now + dur + k * (S.kind === 'video' ? 160 : 260); r.done = false; r.blur = true });
      if (S.lever) S.pull = now; S.big = big; S.next = Infinity;
    }
    let lastPhase = -1;
    function tick(now) {
      let fast = 0, uvA = false, uvR = false, colA = false, colG = false; const ph = Math.floor(now / 380);
      for (const S of live) {
        if (now > S.next) spin(S, now, false);
        if (S.spinT) { let all = true; for (const r of S.reels) { if (r.done) continue; all = false;
            if (now < r.stop) setReel(r, r.p0 + (now - S.spinT) * r.v);
            else { if (r.land === undefined) { r.from = r.p0 + (r.stop - S.spinT) * r.v; r.land = Math.ceil(r.from) + 1; r.blur = false } const u = Math.min(1, (now - r.stop) / 240); setReel(r, r.from + (r.land - r.from) * easeBack(u)); if (u >= 1) { setReel(r, r.land % NS); r.land = undefined; r.done = true } } }
          uvR = true; if (all) { S.spinT = 0; S.next = now + rnd(5000, 22000); if (S.big || Math.random() < .22) S.win = now + (S.big ? 6000 : 2400) } fast = 2 }
        if (S.pull) { const u = (now - S.pull) / 500; S.lever.mesh.rotation.x = u < 1 ? Math.sin(u * Math.PI) * .9 : 0; if (u >= 1) S.pull = 0 }
        const winning = now < S.win, wasWin = S.wasWin; S.wasWin = winning; if (winning) fast = 2;
        if (S.wheel && (S.spinT || winning)) { S.wa += .19 * (winning ? Math.max(0, (S.win - now) / 6000) : 1); S.wheel.mesh.rotation.z = S.wa }
        const bp = winning ? Math.floor(now / 110) : ph + S.ph;
        if (S.bulbs) { const it = S.bulbs[bp % 2]; if (S.sign.it !== it) { setQuad(S.sign, it); uvA = true } }
        if (S.candle && (winning || wasWin)) { tint(S.candle, winning && bp % 2 ? .25 : 1); colG = true }
        if (S.leds) { const k = winning ? (bp % 2 ? 1 : .2) : .55 + .45 * Math.sin(now / 600 + S.ph); tint(S.leds, k); tint(S.leds2, k); colG = true }
        if (winning || wasWin) { bright(S.screen, winning ? .8 + .2 * Math.sin(now / 70) : 1); colA = true }
      }
      if (uvA) ag2.attributes.uv.needsUpdate = true; if (colA) ag2.attributes.color.needsUpdate = true; if (uvR) rg.attributes.uv.needsUpdate = true; if (colG) gg.attributes.color.needsUpdate = true;
      const changed = ph !== lastPhase; lastPhase = ph; return fast || (changed ? 1 : 0);
    }
    function jackpot() { const free = live.filter(S => !S.spinT); if (free.length) spin(free[Math.random() * free.length | 0], performance.now(), true) }
    function dispose() { group.parent && group.parent.remove(group); made.forEach(m => m.dispose && m.dispose()) }
    return { group, tick, jackpot, dispose, textures: [atlas, stripT] };
  }
  return { build, GAMES };
})();
