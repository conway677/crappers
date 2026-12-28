// Blackjack table: drawing, animation and controls. The rules live in bj-engine.js.
// Loaded the first time Blackjack is opened. Cards are plain page elements moved by the graphics chip, so nothing redraws while it sits idle.
const BJT = (() => {
  const $ = i => document.getElementById(i), P = PLAY.bj, KEY = 'three-point-bj-1', r2 = x => Math.round(x * 100) / 100;
  const money = x => '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: x % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const DEN = [1, 5, 25, 100, 500, 1000], FELT = { black: ['#1b1d21', '#2b2e34'], green: ['#053a24', '#0a5634'], blue: ['#163f88', '#2359b4'], purple: ['#271c3e', '#3f2f62'], ocean: ['#0b1534', '#14224f'], tide: ['#0b1534', '#14224f'], burgundy: ['#5c1220', '#7a1b2d'], navy: ['#1b2457', '#24306a'], retro: ['#07040d', '#0e0819'] };
  const ST = () => ({ r: 0, w: 0, p: 0, l: 0, bj: 0, dbl: 0, dw: 0, spl: 0, sur: 0, bust: 0 }), maxBet = m => Math.min(25000, m * 200); // table maximum: 200 times the minimum, as craps ties its maximum to the minimum
  const FW = 400, FH = 603, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let G, ui = { chip: 25, bets: [25, 25], paid: [0, 0], n: 1, speed: 1, felt: 'black', count: 'tap', totals: 'on', min: 10, bank: 5000, st: ST() }, undo = [], busy = false, pend = null, skip = null, W = 0, H = 0, V = { d: [], h: [], cur: -1 }, lifted = -1;

  /* ---------- page ---------- */
  document.head.insertAdjacentHTML('beforeend', `<style>
body.bj{overflow:hidden;background:#210d0a;height:100%}body:not(.bj) #bj{display:none}.bj #play,.bj #navbar,.bj #simtab,.bj #statstab{display:none}@media (display-mode:standalone){html,body.bj{height:100vh}}
#bj{height:100%;padding-top:env(safe-area-inset-top,0px);display:flex;flex-direction:column;background:#160b0d;color:#f7ecd6;position:relative;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#bjhud{display:flex;align-items:center;gap:8px;padding:3px 8px;background:linear-gradient(#34150f,#210d0a);border-bottom:1px solid #c9973f;font-size:12px;line-height:1.15;color:#d9c9a8;position:relative;z-index:6}#bjhud span{flex:1 1 auto;white-space:nowrap}#bjhud b{display:block;font-size:16px;color:#fff;font-variant-numeric:tabular-nums}#bjhud button{flex:none;font-size:14px;padding:0 10px;background:#0004}#bjhud [aria-expanded=true]{background:#f8d24a;color:#2c1505;border-color:#f8d24a}
#bjt{flex:1;min-height:0;position:relative;z-index:0;overflow:hidden}#bjl{position:absolute;inset:0;z-index:1;pointer-events:none}#bjl .bjs{pointer-events:auto}#bjfelt{position:absolute;inset:0;width:100%;height:100%;display:block}
#bjsea{position:absolute;inset:0;width:100%;height:100%;display:block}#bjsea[hidden]{display:none}
#bjsign{position:absolute;cursor:pointer;background:linear-gradient(#17181c,#050506);border:1px solid #3a3d44;border-radius:7px;box-shadow:0 0 0 1px #000,0 0 7px #2fd07a66,inset 0 0 0 1px #2fd07a55,0 5px 9px #0009;padding:5px 7px 6px;font:600 11px/1.3 Barlow,sans-serif;color:#d6dbe2;text-align:center;letter-spacing:.04em}#bjsign div{display:flex;justify-content:space-between;align-items:baseline;gap:4px}#bjsign i{font-style:normal;font-size:10px;color:#8f969f}#bjsign b{font-size:15px;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:0}#bjsign hr{border:0;border-top:1px solid #ffffff26;margin:4px 0 3px}#bjsign span{display:block;white-space:nowrap}#bjsign .no{color:#ff9b9b}
#bjtray{position:absolute;padding:0;border:0;min-height:0;border-radius:0;background:none}canvas.tr{display:block;width:100%;aspect-ratio:${FW}/${FH};filter:drop-shadow(0 6px 6px #0008)}
#bjleft{position:absolute;font:700 17px/24px Barlow,sans-serif;color:#fff;pointer-events:none;white-space:nowrap}#bjleft[hidden]{display:none}#bjshoe{position:absolute;pointer-events:none}
.bjc{position:absolute;left:0;top:0;perspective:600px;will-change:transform;transition:transform var(--t,.3s) cubic-bezier(.22,.7,.3,1),opacity .2s;pointer-events:none}.bjc>div{width:100%;height:100%;position:relative;transform-style:preserve-3d;-webkit-transform-style:preserve-3d;transition:transform .28s}.bjc canvas,.bjc u{position:absolute;inset:0;width:100%;height:100%;border-radius:7%/5%;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 1px 3px #0009}.bjc u{background:#fff url(back.webp) center/100% 100%;border:1.5px solid #fff;transform:rotateY(180deg)}.bjc.dn>div{transform:rotateY(180deg)}.dim{filter:brightness(.62)}
.bjs{position:absolute;left:0;top:0;border-radius:50%;padding:0;min-height:0;touch-action:none;border:2px solid #f3ead680;background:#0002;display:grid;place-items:center;transition:transform .25s,border-color .2s;color:#f3ead6;font-size:13px}.printed .bjs{border-color:#f6ebdc;background:#4c82c6}.bjs.on,.bjs.tgt{border-color:#f8d24a;box-shadow:0 0 0 3px #f8d24a55}.bjs em.pay{background:#14703f}.bjs span{position:absolute;left:50%;transform:translateX(-50%);background-size:100%;border-radius:50%;box-shadow:0 2px 2px #0008}.bjs em{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);font:700 14px/18px Barlow,sans-serif;background:#000c;color:#fff;border-radius:9px;padding:0 8px;white-space:nowrap}
.bjb{position:absolute;left:0;top:0;font:700 15px/22px Barlow,sans-serif;background:#000c;color:#fff;border-radius:11px;padding:0 9px;white-space:nowrap;pointer-events:none;transition:background .2s}.bjb.on{background:#f8d24a;color:#2c1505}.bjb.win,.bjb.blackjack{background:#1f9d57}.bjb.lose,.bjb.bust{background:#b3202c}.bjb.push,.bjb.surrender{background:#5a6070}
.drag{position:fixed;left:0;top:0;pointer-events:none;z-index:20;will-change:transform}.drag span{position:absolute;left:0;border-radius:50%;background-size:100%;box-shadow:0 3px 4px #0009}
.fly{position:absolute;left:0;top:0;border-radius:50%;background-size:100%;box-shadow:0 2px 3px #0009;pointer-events:none;z-index:5}
#bjsay{position:absolute;left:0;right:0;margin:0 auto;width:fit-content;max-width:88%;padding:7px 15px;border-radius:17px;text-align:center;font-weight:600;font-size:16px;line-height:1.2;background:#160805e0;color:#fff;pointer-events:none;opacity:0;transition:opacity .3s;z-index:7}#bjsay.on{opacity:1;transition-duration:.1s}
#bjctl{background:linear-gradient(#4a2012,#2c110a);border-top:1px solid #c9973f;padding:7px 12px max(8px,calc(env(safe-area-inset-bottom,0px) - 8px));position:relative;z-index:6}.bjr{display:grid;gap:6px;max-width:560px;margin:0 auto;height:48px;align-items:center}.bjr+.bjr{margin-top:6px}.bjr button{height:48px;padding:0 2px;font-size:16px;background:#0004}.bjr .go{background:#c01f2b;border-color:#ff8f8f;font-size:18px;color:#fff}.bjr .ye{background:#f8d24a;color:#2c1505;border-color:#f8d24a}.bjr.ch{display:flex;justify-content:space-between;max-width:430px}.bjr.ch button{width:44px;height:44px;min-height:0;border-radius:50%;border:0;background:center/100%;box-shadow:0 3px 0 #0008;touch-action:none}.bjr .soon{opacity:.35}.bjr.ch [aria-pressed=true]{outline:3px solid #f8d24a;outline-offset:1px;transform:translateY(-2px)}.bjr p{margin:0;text-align:center;font-weight:600}
#bj .sheet{z-index:8}#bj .sheet h3{font:700 17px/1.2 Besley,Rockwell,serif;margin:16px 0 8px;color:#f8d24a}#bj .sheet h3:first-child{margin-top:0}#bj .sheet p{font-size:14px;margin:12px 0 0;color:#d9c9a8}#bj .sheet select,#bj .sheet input{background:#3b1810}#bj .sheet .g{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bj .sheet label{font-size:14px;font-weight:600}#bj .sheet label select,#bj .sheet label input{margin-top:4px}#bj .sheet .wide{width:100%;margin-top:12px;background:none;color:inherit;border:2px solid #f6edd655}
#bjtools{position:absolute;z-index:3;display:flex;gap:6px}#bjtools button{flex:1 1 0;height:44px;min-height:0;padding:0;background:#000b;border-color:#f6edd666;font-weight:700;font-size:15px;display:grid;place-items:center;color:#f7ecd6}#bjtools [aria-pressed=true],#bjtools [aria-expanded=true]{background:#f8d24a;color:#2c1505;border-color:#f8d24a}#bjshufb svg{width:22px;height:22px}
#bjask{position:fixed;inset:0;z-index:30;background:#000a;display:grid;place-items:center;padding:20px}#bjask[hidden]{display:none}#bjask>div{background:#2a120c;border:1px solid #c9973f;border-radius:16px;padding:18px;max-width:320px;width:100%;text-align:center;box-shadow:0 10px 30px #000c}#bjask b{font:700 20px/1.2 Besley,Rockwell,serif;color:#f8d24a}#bjask p{margin:8px 0 16px;color:#e9dfca;font-size:15px}#bjask div div{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bjask button{height:48px;font-size:17px;background:#0004}#bjask .go{background:#c01f2b;border-color:#ff8f8f;color:#fff}
#bjmar .t,#bjrev .t{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}#bjmar .t div,#bjrev .t div{background:#0003;border:1px solid #f6edd622;border-radius:10px;padding:8px 10px;font-size:13px;color:#d9c9a8}#bjmar .t b,#bjrev .t b{display:block;font:700 21px/1.15 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#bjrev table.ms{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;font-variant-numeric:tabular-nums}#bjrev table.ms td,#bjrev table.ms th{padding:6px 3px;text-align:right;border-bottom:1px solid #f6edd61a}#bjrev table.ms th{color:#d9c9a8;font-weight:600}#bjrev table.ms td:first-child,#bjrev table.ms th:first-child,#bjrev table.ms td:nth-child(2),#bjrev table.ms th:nth-child(2){text-align:left}#bjrev .g1{color:#7ee0a0}#bjrev .r1{color:#ff8f8f}#bjmar .go{background:#f8d24a;color:#2a100b;border-color:#f8d24a;font-weight:700}#bjdist{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:90;width:min(86%,340px);background:#f6edd6;color:#2a100b;border-radius:16px;padding:14px 14px 12px;box-shadow:0 14px 34px #000c;font-size:16px;line-height:1.35}#bjdist[hidden]{display:none}#bjdist b{display:block;font-size:13px;color:#7a1420;margin-bottom:4px;text-transform:uppercase;letter-spacing:.04em}#bjdist div{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;margin-top:12px}#bjdist button{min-height:48px;border-radius:10px;border:2px solid #2a100b33;background:#fff;color:#2a100b;font-size:15px;font-weight:600}#bjclk{position:absolute;left:12%;right:12%;bottom:6px;height:6px;border-radius:3px;background:#0006;z-index:60;overflow:hidden}#bjclk[hidden]{display:none}#bjclk i{display:block;height:100%;background:#f8d24a;transform-origin:left}#bjclk.late i{background:#ff6b6b}#bjcas .go{background:#f8d24a;color:#2a100b;border-color:#f8d24a;font-weight:700}#bjev .t{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}#bjev .t div{background:#0003;border:1px solid #f6edd622;border-radius:10px;padding:8px 10px;font-size:13px;color:#d9c9a8}#bjev .t b{display:block;font:700 21px/1.15 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#bjev .t b small{font-size:13px;font-weight:600;color:#d9c9a8}#bjev .t .hero{grid-column:span 2}#bjev .t .hero b{font-size:30px}#bjev .g1{color:#7ee0a0!important}#bjev .r1{color:#ff8f8f!important}#bjev .bar{height:8px!important;min-height:0!important;padding:0!important;border:0!important;border-radius:4px;background:#0005;margin-top:12px;overflow:hidden}#bjev .bar i{min-height:0!important}#bjev .bar i{display:block;height:100%;background:#f8d24a;width:0}#bjev .run{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bjev .run .go{background:#f8d24a;color:#2a100b;border-color:#f8d24a;font-weight:700}#bjev table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;font-variant-numeric:tabular-nums}#bjev td,#bjev th{padding:5px 4px;text-align:right;border-bottom:1px solid #f6edd61a}#bjev th{color:#d9c9a8;font-weight:600}#bjev td:first-child,#bjev th:first-child{text-align:left}#bjev .runs li{display:grid;grid-template-columns:1fr auto;gap:2px 8px;font-size:13px;margin:0 0 10px;color:#f3ead6}#bjev .runs li b{font:700 16px Barlow,sans-serif}#bjev .runs li i{grid-column:span 2;font-style:normal;color:#d9c9a8;font-size:12px}#bjev .runs{list-style:none;padding:0;margin:8px 0 0}#bjev details summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600;color:#f8d24a}#bjstats .t{display:grid;grid-template-columns:1fr 1fr;gap:8px}#bjstats .t div{background:#0003;border:1px solid #f6edd622;border-radius:10px;padding:8px 10px;font-size:13px;color:#d9c9a8}#bjstats .t b{display:block;font:700 22px/1.15 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#bjstats h3{font:700 17px/1.2 Besley,Rockwell,serif;margin:0 0 10px;color:#f8d24a}#bjstats .big{font:700 34px/1 Besley,Rockwell,serif;margin:2px 0 12px}#bjstats .big.g1{color:#7ee0a0}#bjstats .big.r1{color:#ff8f8f}#bjstats .wide{width:100%;margin-top:14px;background:none;color:inherit;border:2px solid #f6edd655}#bjstats p{font-size:14px;color:#d9c9a8;margin:12px 0 0}
#bjbig{position:absolute;inset:0;z-index:7;background:#0b0c0eee;border:0;border-radius:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;font-size:17px}#bjbig[hidden]{display:none}#bjbig b{font:700 30px/1.1 Besley,Rockwell,serif;color:#f8d24a}#bjbig small{font-size:16px;font-weight:500;color:#e9dfca;line-height:1.5}
#bjhud #bjrail{flex:1 1 auto;background:none;border:0;padding:0;margin:0;text-align:left;color:inherit;font:inherit;height:44px;min-height:0;display:flex;align-items:center;width:auto}#bjhud #bjrail b{text-decoration:underline dotted #f8d24aaa;text-underline-offset:3px}#bjhud #bjrail[aria-expanded=true]{background:none;color:inherit}#bjhud #bjrail[aria-expanded=true] b{color:#f8d24a}
#bjsign[aria-expanded=true]{outline:2px solid #f8d24a;outline-offset:2px}
#bjpill{position:absolute;z-index:3;pointer-events:none;background:#000d;border:1px solid #f8d24a88;border-radius:10px;padding:3px 9px;font:700 15px/1.3 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}#bjpill[hidden]{display:none}#bjpill b{display:block}#bjpill b+b{color:#f8d24a}#bjpill small{display:block;font-size:11px;font-weight:600;color:#d9c9a8}
#bj.drill #bjl,#bj.drill #bjtray,#bj.drill #bjleft,#bj.drill #bjsign,#bj.drill #bjpill,#bj.drill #bjtools{visibility:hidden}#bjc[hidden]{display:none}
#bjdrill{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px;text-align:center;color:#fff;pointer-events:none}#bjdrill[hidden]{display:none}#bjdrill.q{justify-content:flex-start;padding-top:16%}
#bjdrill .box{background:#160805f0;border:1px solid #c9973f;border-radius:16px;padding:16px 20px;min-width:250px;max-width:88%;box-shadow:0 8px 24px #000a}#bjdrill b{font:700 21px/1.25 Besley,Rockwell,serif;color:#f8d24a}#bjdrill small{font-size:14px;color:#f3ead6;background:#000a;border-radius:10px;padding:3px 10px}#bjdrill p{margin:6px 0 0;font-size:17px;color:#f3ead6;background:#000a;border-radius:10px;padding:4px 12px}#bjdrill .box p{background:none;padding:0}#bjdrill .bad{color:#ff9b9b}#bjdrill .good{color:#7ee0a0}#bjdrill strong{color:#fff;font-size:20px}
#bjdrill u{display:inline-block;min-width:84px;padding:2px 12px;border-bottom:3px solid #f8d24a;text-decoration:none;font:700 30px/1.25 Barlow,sans-serif;color:#fff;background:#0008;border-radius:8px 8px 0 0;font-variant-numeric:tabular-nums}#bjdrill .q1{display:flex;align-items:center;gap:10px;background:#000a;border-radius:12px;padding:6px 12px}
#bjdrill .dcard{display:block;border-radius:6%;box-shadow:0 4px 8px #0009}#bjdrill .row{display:flex;gap:6px;justify-content:center}#bjdrill .vs{font-size:14px;color:#e9dfca}
#bj .sheet textarea{display:block;width:100%;box-sizing:border-box;background:#3b1810;color:#f7ecd6;border:2px solid #f6edd655;border-radius:10px;padding:8px;font:13px/1.3 ui-monospace,Menlo,monospace;margin-top:10px}#bj .sheet .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bj .sheet .two .wide{margin-top:10px}#bj .sheet .g .wide{margin-top:0;align-self:end;height:44px}
#bjspread .seg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}#bjspread .seg button{height:44px;background:#0004;text-align:center}#bjspread .seg [aria-pressed=true]{background:#f8d24a;color:#2c1505}#bjspread .sprd{display:grid;gap:6px}#bjspread .srow{display:grid;grid-template-columns:1fr 54px 86px 86px;gap:6px;align-items:center}#bjspread .srow span{font-size:15px;font-weight:600;white-space:nowrap}#bjspread .srow input{width:100%;margin:0;text-align:right;padding:0 8px;min-width:0}#bjspread .srow input:disabled{opacity:1;border-color:#f8d24a66}#bjspread .srow button{height:44px;padding:0;text-align:center;background:#0004;font-size:14px}#bjspread .srow [aria-pressed=true]{background:#f8d24a;color:#2c1505;border-color:#f8d24a}#bjspread .shd span{font-size:12px;color:#d9c9a8;white-space:normal;line-height:1.1}
#bjpick{position:absolute;left:0;right:0;bottom:0;z-index:7;background:#1a0b08;border-top:2px solid #c9973f;padding:10px 12px;max-height:100%;overflow:auto}#bjpick[hidden]{display:none}#bjpick .pg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:560px;margin:0 auto}#bjpick button{height:54px;padding:2px 4px;background:#0005;text-align:center;line-height:1.15;font-size:15px;font-weight:700}#bjpick button small{display:block;font-size:13px;color:#e9dfca;font-weight:600}#bjpick p{margin:0 0 8px;text-align:center;font-size:14px;color:#d9c9a8}#bjpick .wide{display:block;width:100%;max-width:560px;margin:8px auto 0;height:44px;background:none;border:2px solid #f6edd655;font-size:15px;color:#f7ecd6;text-align:center}
#bj .sheet .segs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:10px}#bj .sheet .segs button{height:44px;padding:0 4px;text-align:center;background:#0004;font-size:14px}#bj .sheet .segs [aria-pressed=true]{background:#f8d24a;color:#2c1505;border-color:#f8d24a}#bj .sheet .full{grid-column:1/-1}#bj .sheet input[type=range]{padding:0;border:0;background:none;height:44px;accent-color:#f8d24a;margin-top:0}#bj .sheet label b{color:#fff;font-weight:700}
#bjcharts .seg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:4px}#bjcharts .seg button{height:44px;background:#0004;text-align:center}#bjcharts .seg [aria-pressed=true]{background:#f8d24a;color:#2c1505}#bjcharts h4{margin:18px 0 6px;font:700 17px/1.2 Barlow,sans-serif;color:#fff}#bjcharts .lg{display:flex;flex-wrap:wrap;gap:3px 12px;font-size:12px;color:#f3ead6;margin:0 0 6px}#bjcharts .lg span{white-space:nowrap}#bjcharts .lg i{display:inline-block;width:11px;height:11px;border-radius:50%;vertical-align:-1px;margin-right:4px}#bjcharts .cg{display:grid;grid-template-columns:28px repeat(10,1fr);gap:3px;background:#03614f;padding:8px 6px 7px;border-radius:10px;max-width:460px}#bjcharts .cg div{height:26px;border-radius:5px;display:grid;place-items:center;font:600 12px/1 Barlow,sans-serif;color:#fff;font-variant-numeric:tabular-nums}#bjcharts .cg .hd{height:15px;font-size:11px;color:#e9f5ef}#bjcharts .cg .rk{place-items:center end;padding-right:3px;font-size:11px;color:#e9f5ef}#bjcharts .cY{background:#17ee62}#bjcharts .cN{background:#ff2c2c}#bjcharts .cI{background:#5ccab5}#bjcharts .cL{background:#0e2f29}#bjcharts .ins{font-size:15px;color:#f3ead6;margin:16px 0 0}
#bjrev input[type=range]{touch-action:none}#bjmiss{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}ol.top{margin:0;padding-left:0;list-style:none}#bj .sheet li.tap{cursor:pointer}#bj .sheet li.tap i{color:#f8d24a}#bjboard .bdc{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}#bjboard .dcard{border-radius:6px;box-shadow:0 2px 6px #0008}#bjboard .dcard.back{background:#fff url(back.webp) center/100% 100%;border:1.5px solid #fff}#bjboard .bdtray{display:block;width:44%;max-width:180px;padding:0;border:0;background:none;min-height:0}#bjboard .dim{font-size:12px;color:#d9c9a8}#bjcharts .cg .df{outline:2px solid #f8d24a;outline-offset:-2px}#bjcharts .note{font-size:12px;color:#f3ead6}#bjcharts .cw{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none;overscroll-behavior-x:contain;gap:0}#bjcharts .cw::-webkit-scrollbar{display:none}#bjcharts .cp{flex:0 0 100%;scroll-snap-align:start;scroll-snap-stop:always;box-sizing:border-box;padding-right:2px}#bjcharts .ct{margin-top:6px;color:#f8d24a}#bjmiss li,#bjrev ol.top li{display:grid;grid-template-columns:40px 1fr;gap:2px 8px;font-size:14px;line-height:1.3;margin:0 0 10px;color:#f3ead6}#bjmiss li b,#bjrev ol.top li b{grid-row:span 2;font:700 18px/1.3 Barlow,sans-serif;color:#ff9b9b}#bjmiss li i,#bjrev ol.top li i{font-style:normal;font-size:12px;color:#d9c9a8}#bjmiss h3{font:700 17px/1.2 Besley,Rockwell,serif;margin:0 0 6px;color:#f8d24a}#bjmiss p{font-size:14px;color:#d9c9a8;margin:6px 0 12px}#bjmiss .two,#bjrev .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}#bjmiss .wide,#bjrev .wide{width:100%;margin-top:10px;background:none;color:inherit;border:2px solid #f6edd655;height:48px}
#bjrev .big{font:700 30px/1.1 Besley,Rockwell,serif;margin:2px 0 6px}#bjrev .g1{color:#7ee0a0}#bjrev .r1{color:#ff8f8f}#bjrev h4{margin:16px 0 6px;color:#f8d24a;font-size:15px}#bjrev ol{margin:0;padding-left:22px}#bjrev li{font-size:14px;line-height:1.35;margin:0 0 8px;color:#f3ead6}#bjrev li i{display:block;font-style:normal;font-size:12px;color:#d9c9a8}
</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="bj" role="tabpanel" aria-label="Blackjack"><div id="bjhud"><button id="bjrail" aria-label="Rail. Tap to change your buy-in" aria-expanded="false"><span>Rail<b id="bjbank"></b></span></button><span>Bet<b id="bjbet"></b></span><span>Session<b id="bjnet"></b></span><button data-menu id="bjmenu" aria-haspopup="true" aria-expanded="false">Menu</button></div>
<div id="bjt"><canvas id="bjsea" aria-hidden="true" hidden></canvas><canvas id="bjfelt" aria-hidden="true"></canvas><div id="bjsign" role="button" tabindex="0" aria-expanded="false" aria-label="Table limits and rules. Tap to change them."></div><div id="bjtools"><button id="bjcnt" aria-pressed="false" aria-label="Show the running and true count">RC</button><button id="bjshufb" aria-label="Shuffle the shoe now" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h3.5c2 0 3.3 1 4.4 2.6l2.2 3.3c1.1 1.6 2.4 2.6 4.4 2.6H21M3 17h3.5c1.4 0 2.4-.5 3.3-1.4M14.2 8.4c.9-.9 1.9-1.4 3.3-1.4H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg></button></div><button id="bjtray" aria-label="Discard tray. Tap to check the count."><canvas class="tr"></canvas></button><div id="bjleft" hidden></div><div id="bjpill" hidden></div><div id="bjl"></div><div id="bjdrill" hidden aria-live="polite"></div><p id="bjsay" aria-live="polite" style="margin:0 auto"></p><div id="bjdist" hidden role="dialog" aria-live="assertive"></div><div id="bjclk" hidden><i></i></div><button id="bjbig" hidden aria-label="Close the tray"></button><div id="bjpick" hidden></div>
<div id="bjrules" class="sheet" hidden><h3>Table rules</h3><div class="g"><label>Shoe<select id="bs_decks"><option value="2">2 decks</option><option value="6">6 decks</option><option value="8">8 decks</option></select></label><label>Table minimum<select id="bs_min"><option value="5">$5</option><option value="10">$10</option><option value="15">$15</option><option value="25">$25</option><option value="50">$50</option><option value="100">$100</option></select></label><label class="full">Cut card: <b id="bs_penv"></b><input id="bs_pen" type="range" step="0.25" aria-describedby="bs_penv"></label><label class="full">Cut card varies: <b id="bs_varyv"></b><input id="bs_vary" type="range" min="0" max="52" step="1" aria-describedby="bs_varyv"></label><label class="full">Shoe: <b id="bs_biasv"></b><input id="bs_bias" type="range" min="-5" max="5" step="1" aria-describedby="bs_biasv"></label><label class="full">Dealer mistakes: <b id="bs_errv"></b><input id="bs_err" type="range" min="0" max="10" step="1" aria-describedby="bs_errv"></label><label>Dealer on soft 17<select id="bs_h17"><option value="1">Hits</option><option value="0">Stands</option></select></label><label>Double after split<select id="bs_das"><option value="1">On</option><option value="0">Off</option></select></label><label>Late surrender<select id="bs_ls"><option value="1">On</option><option value="0">Off</option></select></label><label>Resplit aces<select id="bs_rsa"><option value="0">No RSA</option><option value="1">RSA</option></select></label></div><p>A skewed shoe sends high cards (negative) or low cards (positive) out early, so the rest of the shoe sits at a strong count. Dealer mistakes only ever cost you: tap Foul before the next hand to have one fixed. Changing the shoe, cut card or skew starts a new shoe. Other rules change from the next round. The maximum is 200 times the minimum. Blackjack pays 3 to 2. Split to four hands a spot; split aces get one card each unless RSA is on and another ace comes.</p></div>
<div id="bjbuy" class="sheet" hidden><h3>Buy-in</h3><div class="g"><label>Buy in for<input id="bs_bank" type="number" inputmode="numeric" min="1"></label><button class="wide" id="bjnew">Buy in again and start over</button></div><p>Starts a new shoe and resets this session and its stats. Play money only.</p></div>
<div id="bjset" class="sheet" hidden><h3>Table</h3><div class="g"><label>Decks remaining<select id="bs_count"><option value="tap">Tap the tray to check</option><option value="on">Always show</option></select></label><label>Retro mode (8-bit)<select id="bs_retro"><option value="0">Off</option><option value="1">On</option></select></label><label>Felt and chips<select id="bs_felt"><option value="black">Black</option><option value="green">Classic green</option><option value="blue">Vegas blue</option><option value="purple">Royal purple</option><option value="ocean">Ocean</option><option value="tide">Ocean, moving water</option><option value="burgundy">Burgundy</option><option value="navy">Navy and gold</option></select></label><label>Hand totals<select id="bs_tot"><option value="on">Shown</option><option value="off">Hidden</option></select></label><label>Sound effects<select id="bs_snd"><option value="1">On</option><option value="0">Off</option></select></label><label>Deal speed<select id="bs_spd"><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option></select></label></div>
<h3>Counting</h3><div class="g"><label>Count<select id="bs_sys"></select></label><label>True count divisor<select id="bs_est"><option value="auto">Half on 6 and 8 decks, quarter on 2</option><option value="half">Half deck</option><option value="quarter">Quarter deck</option></select></label><label>True count<select id="bs_rnd"><option value="whole">Whole, truncate</option><option value="trunc">Half, truncate</option><option value="floor">Half, floor</option></select></label><label>Wong-outs<select id="bs_wong"><option value="0">Not graded</option><option value="1">Graded</option></select></label><button class="wide" id="bs_spread">Bet spread</button></div><button class="wide" id="bs_charts">Look up my deviation charts</button><button class="wide" id="bs_ev">EV sim: win rate for a game</button><p id="bs_sysinfo"></p><textarea id="bs_paste" rows="3" placeholder="Paste your count or a backup here" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><div class="two"><button class="wide" id="bs_clip">Paste from clipboard</button><button class="wide" id="bs_load">Load pasted text</button></div><button class="wide" id="bs_backup">Copy a backup of my count and spread</button>
<h3>Deviation drill</h3><div class="g"><label>Charts<select id="bs_drr"><option value="H17">H17</option><option value="S17">S17</option><option value="both">H17 and S17</option></select></label><button class="wide" id="bs_drgo">Start the drill</button></div><div class="segs" id="bs_segs"></div><p id="bs_drn"></p><div class="two"><button class="wide" id="bs_drmiss">Drill my most missed</button><button class="wide" id="bs_mist">Mistake history</button></div>
<h3>Deck estimation</h3><div class="g"><label>Shoe<select id="bs_ded"><option value="2">2 decks</option><option value="6">6 decks</option><option value="8">8 decks</option></select></label><label>Estimate to the<select id="bs_dee"><option value="half">Half deck</option><option value="quarter">Quarter deck</option></select></label><label>Rounds<select id="bs_den"><option value="10">10</option><option value="20">20</option><option value="30">30</option></select></label><button class="wide" id="bs_dego">Start</button></div>
<button class="wide" id="bjshuf">Shuffle now</button><p>Your count, its indices and your spread stay on this device only. Copy a backup now and then and keep it in Notes. Test-out mode is in the Menu. Table rules: tap the limit sign. Buy-in: tap Rail.</p></div>
<div id="bjspread" class="sheet" hidden></div><div id="bjrev" class="sheet" hidden></div><div id="bjcharts" class="sheet" hidden></div><div id="bjmiss" class="sheet" hidden></div><div id="bjboard" class="sheet" hidden></div><div id="bjev" class="sheet" hidden></div><div id="bjmar" class="sheet" hidden></div><div id="bjcas" class="sheet" hidden></div>
<div id="bjstats" class="sheet" hidden></div>
<div id="bjask" hidden role="dialog" aria-modal="true" aria-labelledby="bjaskt"><div><b id="bjaskt">Shuffle now?</b><p>Every card goes back in the shoe and the count starts over.</p><div><button id="bjno">Cancel</button><button id="bjyes" class="go">Shuffle</button></div></div></div></div>
<div id="bjctl"><div class="bjr" id="bja"></div><div class="bjr" id="bjb"></div><div class="bjr" id="bjc" hidden></div></div></div>`);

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
  const chipImg = {}, fk = () => window.RETRO && RETRO.on ? 'retro' : ui.felt, chipURL = v => { const k = fk() + v; return chipImg[k] = chipImg[k] || `url(${P.chipTop(v, fk()).toDataURL()})` }; // fk: the felt in use, retro mode's own when it's on
  let M = {}; // measurements for the current screen size
  function measure() {
    const r = $('bjt').getBoundingClientRect(); if (!r.width) return false; W = r.width; H = r.height; const mid = Math.min(W, 720), x0 = (W - mid) / 2, tw = Math.min(190, mid * .345, H * .222), sw = Math.min(112, mid * .27);
    M = { x0, mid, tray: { x: x0 + 2, y: 4, w: tw, h: tw * FH / FW }, shoe: { x: x0 + mid - sw - 6, y: 8, w: sw, h: sw * .9 }, cr: Math.min(36, H * .065) }; M.by = H - M.cr - 18; M.dx0 = M.tray.x + tw + 4; M.dx1 = M.shoe.x - 4; M.dw = Math.min(86, (M.dx1 - M.dx0) * .42, H * .125); M.print = Math.max(M.tray.y + M.tray.h, 10 + M.dw * 1.4 + 34) + 6; return true
  }
  // Print colours per felt. blue follows the craps Vegas blue layout: lighter blue betting boxes, overlapping circles on the bare cloth, peach lettering, red pinstripes
  const INK = { gold: '#f0c24b', text: '#f3ead6cc', line: '#f3ead655' }, INKS = { retro: { gold: '#ffdd00', text: '#ddc8f0', line: '#b898d8' }, navy: { gold: '#f8d640', text: '#f3ead6dd', line: '#f8d64088' } }, PRINT = { blue: { cloth: '#1c4fa6', arcs: '#2659ad', box: '#4c82c6', edge: '#f6ebdc', red: '#dc1c2c', gold: '#f7cf9c', text: '#fbe6c4', line: '#f6ebdccc' } };
  const glowOf = c => { if (typeof c !== 'string' || c[0] !== '#' || c.length < 7) return 'rgba(255,255,255,.32)'; const n = parseInt(c.slice(1, 7), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},.32)` }; // the glow at about a third
  function neon(g, blur = 9) { // retro: the felt's lines and letters glow in their own colour, like neon tubing
    for (const k of ['fillText', 'strokeText', 'stroke']) { const f = g[k].bind(g); g[k] = (...a) => { const col = k === 'fillText' ? g.fillStyle : g.strokeStyle; g.save(); g.shadowColor = glowOf(col); g.shadowBlur = blur; f(...a); g.restore() } } return true }
  function felt() {
    const d = Math.min(devicePixelRatio || 1, 3), c = $('bjfelt'); c.width = W * d; c.height = H * d; const g = c.getContext('2d'), _n = fk() === 'retro' && neon(g), [a, b] = FELT[fk()] || FELT.black, wet = sea(), P2 = PRINT[fk()], ink = P2 || INKS[fk()] || INK; g.scale(d, d);
    const rad = M.mid * 1.5, curve = (yy, A0 = .31) => { g.beginPath(); for (let i = -30; i <= 30; i++) { const A = i / 30 * A0, x = W / 2 + Math.sin(A) * rad, z = yy - (1 - Math.cos(A)) * rad; i === -30 ? g.moveTo(x, z) : g.lineTo(x, z) } }, s = Math.min(1.25, M.mid / 393), y = M.print;
    const band = (y0, y1, A0) => { curve(y0, A0); for (let i = 30; i >= -30; i--) { const A = i / 30 * A0; g.lineTo(W / 2 + Math.sin(A) * rad, y1 - (1 - Math.cos(A)) * rad) } g.closePath() }; // curved strip between two arcs
    if (P2) { // flat cloth with the craps pattern, the lamp light laid over it afterwards
      g.fillStyle = P2.cloth; g.fillRect(0, 0, W, H); const k = Math.max(.45, W / 800); g.strokeStyle = P2.arcs; g.lineWidth = 6 * k;
      for (let x = -60 * k, i = 0; x < W + 200 * k; x += 118 * k, i++) for (let yy = (-60 + (i % 2) * 90) * k; yy < H + 200 * k; yy += 180 * k) for (const q of [128, 74]) { g.beginPath(); g.arc(x + (q < 100 ? 40 * k : 0), yy, q * k, 0, 7); g.stroke() }
      const bt = M.by - M.cr - 14, bb = Math.min(H - 4, M.by + M.cr + 16), fill = (y0, y1, A0) => { band(y0, y1, A0); g.fillStyle = P2.box; g.fill(); g.lineWidth = 2.2; g.strokeStyle = P2.edge; curve(y0, A0); g.stroke(); curve(y1, A0); g.stroke(); g.lineWidth = 1.3; g.strokeStyle = P2.red; curve(y0 + 4, A0); g.stroke(); curve(y1 - 4, A0); g.stroke() };
      fill(y + 56 * s, y + 78 * s, .31); fill(bt, bb, .5) // insurance strip, and the betting strip the circles sit in
    }
    const q = g.createRadialGradient(W / 2, H * .45, 20, W / 2, H * .45, Math.max(W, H) * .72); if (wet || P2) { q.addColorStop(0, '#0000'); q.addColorStop(1, P2 ? '#0006' : '#0007') } else { q.addColorStop(0, b); q.addColorStop(1, a) } g.fillStyle = q; g.fillRect(0, 0, W, H);
    if (!wet && fk() !== 'retro') { const n = document.createElement('canvas'); /* no felt grain in retro: it read as static */ n.width = n.height = 128; const m = n.getContext('2d'), I = m.createImageData(128, 128); for (let i = 0; i < I.data.length; i += 4) { const v = Math.random() < .5 ? 0 : 255; I.data[i] = I.data[i + 1] = I.data[i + 2] = v; I.data[i + 3] = Math.random() * 15 } m.putImageData(I, 0, 0); g.save(); g.scale(1 / d, 1 / d); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, W * d, H * d); g.restore() }
    const arc = (t, yy, size, col, font) => { // lettering on a gentle curve, like a real layout
      g.font = fk() === 'retro' ? `${size * 1.15}px PixC,monospace` : `700 ${size}px ${font}`; g.fillStyle = col; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; const tot = g.measureText(t).width; let x = -tot / 2; for (const ch of t) { const w = g.measureText(ch).width, A = (x + w / 2) / rad; g.save(); g.translate(W / 2 + Math.sin(A) * rad, yy - (1 - Math.cos(A)) * rad); g.rotate(-A); g.fillText(ch, 0, 0); g.restore(); x += w }
    };
    arc('BLACKJACK PAYS 3 TO 2', y + 26 * s, 21 * s, ink.gold, 'Besley,Rockwell,serif'); arc(G.rules.h17 ? 'Dealer hits soft 17' : 'Dealer stands on all 17s', y + 46 * s, 14 * s, ink.text, 'Barlow,sans-serif');
    if (!P2) { g.strokeStyle = ink.line; g.lineWidth = 1.2; for (const o of [0, 22 * s]) { curve(y + 56 * s + o); g.stroke() } } arc('INSURANCE PAYS 2 TO 1', y + 72 * s, 13 * s, ink.text, 'Barlow,sans-serif'); M.top = y + 84 * s;
    $('bj').classList.toggle('printed', !!P2); sign(); seaSize()
  }
  function sign() { // the limit sign where a shoe would sit: minimum, maximum and the main rules
    const { x, y, w } = M.shoe, r = G.rules, e = $('bjsign'), no = (on, t) => on ? t : `<em class="no" style="font-style:normal">NO ${t}</em>`; e.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
    e.innerHTML = `<div><i>MIN</i><b>${money(ui.min)}</b></div><div><i>MAX</i><b>${money(maxBet(ui.min))}</b></div><hr><span>${r.decks} DECKS · ${r.h17 ? 'H17' : 'S17'}</span><span>${no(r.das, 'DAS')} · ${no(r.ls, 'LS')}</span><span>${no(r.rsa, 'RSA')}</span>`; $('bjtools').style.cssText = `left:${x}px;top:${(y + e.offsetHeight + 6).toFixed(1)}px;width:${w}px`;
    e.setAttribute('aria-label', `Table limits ${money(ui.min)} to ${money(maxBet(ui.min))}. ${r.decks} decks, dealer ${r.h17 ? 'hits' : 'stands on'} soft 17, double after split ${r.das ? 'allowed' : 'not allowed'}, late surrender ${r.ls ? 'allowed' : 'not allowed'}, ${r.rsa ? 'resplit aces allowed' : 'no resplitting aces'}.`)
  }

  /* ---------- ocean felt: the craps table's water, on its own small canvas ----------
     Battery: like craps, each tick draws only one eighth of the next water picture into a texture, and the screen fades
     from the last finished picture to the newest with a cheap blend. Ticks run about 14 times a second, only while
     Blackjack is on screen, nothing is being dealt, and the table was touched in the last 30 seconds. */
  const SEA = { gl: null, ok: null, clock: 12, at: 0, on: false, strip: 0, rt: [], w: 0, h: 0 }, STRIPS = 8, SPEED = .147; let touched = performance.now();
  const sea = () => (fk() === 'ocean' || fk() === 'tide') && seaGL();
  function seaGL() {
    if (SEA.ok !== null) return SEA.ok; SEA.ok = false; try {
      const c = $('bjsea'), gl = c.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return false;
      const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(o); return o };
      const prog = fs => { const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw gl.getProgramInfoLog(pr); return pr };
      SEA.water = prog('precision highp float; varying vec2 v; uniform vec2 uR;\n' + P.GLSL + '\nvoid main(){ vec2 w = (v - .5) * vec2(10., -10. * uR.y / uR.x); gl_FragColor = vec4(sqrt(water(w)), 1.); }');
      SEA.blend = prog('precision mediump float; varying vec2 v; uniform sampler2D A, B; uniform float k; void main(){ gl_FragColor = vec4(mix(texture2D(A, v).rgb, texture2D(B, v).rgb, k), 1.); }');
      SEA.u = { t: gl.getUniformLocation(SEA.water, 'uT'), r: gl.getUniformLocation(SEA.water, 'uR'), a: gl.getUniformLocation(SEA.blend, 'A'), b: gl.getUniformLocation(SEA.blend, 'B'), k: gl.getUniformLocation(SEA.blend, 'k') };
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      SEA.gl = gl; SEA.ok = true
    } catch (e) { SEA.ok = false } return SEA.ok
  }
  function seaTargets(w, h) { // three pictures: two finished ones to fade between, one being drawn
    const gl = SEA.gl; for (const o of SEA.rt) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f) } SEA.rt = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f } }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); SEA.w = w; SEA.h = h; SEA.strip = 0
  }
  function seaStrip() { // one eighth of the next picture
    const gl = SEA.gl, o = SEA.rt[2], h = Math.ceil(SEA.h / STRIPS); if (!SEA.strip) SEA.t = SEA.clock; gl.useProgram(SEA.water); gl.uniform1f(SEA.u.t, SEA.t); gl.uniform2f(SEA.u.r, SEA.w, SEA.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, SEA.w, SEA.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, SEA.strip * h, SEA.w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (++SEA.strip === STRIPS) { SEA.strip = 0; SEA.rt.unshift(SEA.rt.pop()) }
  }
  function seaShow() { const gl = SEA.gl, c = $('bjsea'); gl.useProgram(SEA.blend); gl.viewport(0, 0, c.width, c.height); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SEA.rt[1].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, SEA.rt[0].t); gl.uniform1i(SEA.u.a, 0); gl.uniform1i(SEA.u.b, 1); gl.uniform1f(SEA.u.k, SEA.strip / STRIPS); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  function seaSize() { // the water is soft, so it is drawn at well under the screen's sharpness and stretched
    const c = $('bjsea'), on = sea(); c.hidden = !on; if (!on) return; const k = Math.min(devicePixelRatio || 1, 2) * .4, w = Math.round(W * k), h = Math.round(H * k);
    if (c.width !== w || c.height !== h || SEA.w !== w) { c.width = w; c.height = h; seaTargets(w, h); for (let i = 0; i < STRIPS * 3; i++) { if (i === STRIPS * 2) SEA.clock += .3 * SPEED; seaStrip() } } seaShow(); seaGo()
  }
  const seaLive = now => ui.felt === 'tide' && SEA.ok && !busy && !document.hidden && document.body.classList.contains('bj') && now - touched < 30000;
  function seaGo() { if (SEA.on || !seaLive(performance.now())) return; SEA.on = true; SEA.at = performance.now(); setTimeout(seaTick, 70) }
  function seaTick() {
    const now = performance.now(); if (!seaLive(now)) { SEA.on = false; return } setTimeout(seaTick, 70); requestAnimationFrame(() => { const dt = Math.min(.15, (now - SEA.at) / 1000); SEA.at = now; SEA.clock += dt * SPEED; seaStrip(); seaShow() })
  }
  document.addEventListener('pointerdown', () => { touched = performance.now(); if (G) seaGo() }, true); document.addEventListener('visibilitychange', () => G && seaGo());
  /* ---------- layout ---------- */
  const at = (el, x, y, extra = '') => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)${extra}` };
  const cols = () => V.h.length ? V.h : (ui.n === 2 ? [{ spot: 0, cards: [] }, { spot: 1, cards: [] }] : [{ spot: 0, cards: [] }]);
  function place() { // puts every card, total and bet where it belongs
    const k = V.d.length, cw = M.dw, room = M.dx1 - M.dx0, st = k < 2 ? 0 : Math.min(k === 2 ? cw * 1.06 : cw * .62, (room - cw) / (k - 1)), x0 = M.dx0 + (room - cw - st * Math.max(0, k - 1)) / 2; V.d.forEach((o, i) => { size(o.el, cw, i); at(o.el, x0 + st * i, 12) });
    const C = cols(), n = C.length, colW = M.mid / Math.max(n, 1), bottom = M.by - M.cr - 10, space = bottom - M.top - 24, pw = Math.min(92, (colW - 10) * (n > 2 ? .84 : .62), space / 1.75);
    C.forEach((h, i) => {
      const cx = M.x0 + colW * (i + .5), m = h.cards.length; if (m) { const wide = Math.max(0, colW - pw - 8), s = m < 2 ? 0 : Math.min(pw * .36, wide / (m - 1)), tight = s < pw * .3, dy = m < 2 ? 0 : tight ? Math.min(pw * .44, (space - pw * 1.4) / (m - 1)) : Math.min(8, (space - pw * 1.4) / (m - 1)), tall = pw * 1.4 + dy * (m - 1), y0 = bottom - tall, xx = cx - (pw + s * (m - 1)) / 2; h.cards.forEach((o, j) => { size(o.el, pw, 20 + j); at(o.el, xx + s * j, y0 + dy * j, h.dbl && j === 2 ? ' rotate(8deg)' : '') }); h.top = y0 } h.cx = cx
    }); placeOthers(); spots(); badges()
  }
  function placeOthers() { // other players' hands: small fans in the band above yours, first base on the right
    const L = V.o || [], n = L.length; if (!n) return; const rows = n > 3 ? 2 : 1, per = Math.ceil(n / rows), band = Math.max(60, (M.top || M.print + 60) - M.print + 20), cw = Math.min(44, M.mid / per * .42, band / rows / 1.4 - 4), sw = M.mid / per;
    L.forEach((h, j) => { const r = Math.floor(j / per), i = per - 1 - (j % per), m = h.length, st = m < 2 ? 0 : Math.min(cw * .42, (sw - cw - 8) / (m - 1)), x = M.x0 + sw * (i + .5) - (cw + st * (m - 1)) / 2 + (rows > 1 && r ? sw / 2 * (per > (n - per) ? 1 : 0) : 0), y = M.print - 8 + r * (cw * 1.4 + 6); h.forEach((o, k) => { size(o.el, cw, 10 + k); at(o.el, x + st * k, y) }) })
  }
  const size = (el, w, z) => { if (el._w !== w) { el._w = w; el.style.width = w + 'px'; el.style.height = w * 1.4 + 'px' } el.style.zIndex = z };
  function pile(v) { const L = []; for (const d of [...DEN].reverse()) while (v >= d && L.length < 7) { L.push(d); v = r2(v - d) } return L }
  const lay = $('bjl'), sp = [], bd = [];
  function spots() {
    const C = cols(), r = Math.min(M.cr, M.mid / C.length / 2 - 4); while (sp.length < C.length) { const b = document.createElement('button'); b.className = 'bjs'; b.onclick = () => { if (!eat) tapSpot(sp.indexOf(b)) }; b.onpointerdown = e => grab(e, sp.indexOf(b)); lay.append(b); sp.push(b) }
    sp.forEach((b, i) => { const h = C[i]; b.hidden = !h; b.style.display = h ? '' : 'none'; if (!h) return; const bet = V.h.length ? h.bet : lifted === i ? 0 : ui.bets[h.spot]; b.style.width = b.style.height = r * 2 + 'px'; at(b, M.x0 + M.mid / C.length * (i + .5) - r, M.by - r); b.classList.toggle('on', V.h.length > 0 && V.cur === i); b.setAttribute('aria-label', `Hand ${i + 1} bet ${money(bet || 0)}. Tap to add a chip.`); const stake = h.gone ? 0 : h.res === 'surrender' ? r2(bet / 2) : bet, won = V.h.length ? h.won || 0 : ui.paid && ui.paid[h.spot] || 0, wide = V.h.length ? h.wide : won > 0, key = [stake, won, wide, r, ui.felt].join('|'); if (b._k === key) return; b._k = key;
      // the bet, and beside it what the dealer paid, so a payout can be checked by eye
      const cw = M.mid / C.length, c = wide ? Math.min(r * 1.42, (cw - 3) / 2.05) : r * 1.42, off = wide ? c * .53 : 0, fs = wide && cw < 110 ? 'font-size:11px;padding:0 4px;' : '', pl = (v, dx) => { const L = pile(v); return L.map((d, j) => `<span style="width:${c}px;height:${c}px;margin-left:${dx.toFixed(1)}px;bottom:${r - c / 2 - 2 + j * 3.2 - L.length * 1.2}px;background-image:${chipURL(d)}"></span>`).join('') };
      b.innerHTML = pl(stake, -off) + (won ? pl(won, off) : '') + (stake ? `<em style="${fs}margin-left:${(-off).toFixed(1)}px">${money(stake)}</em>` : bet || h.gone || won ? '' : 'Bet') + (won ? `<em class="pay" style="${fs}margin-left:${off.toFixed(1)}px">+${money(won)}</em>` : '') })
  }
  const LBL = { win: 'Win', lose: 'Lose', push: 'Push', bust: 'Bust', blackjack: 'Blackjack', surrender: 'Surrender' };
  function badge(i, txt, cls, x, y) { let b = bd[i]; if (!b) { b = bd[i] = document.createElement('div'); lay.append(b) } b.style.display = txt ? '' : 'none'; if (!txt) return; b.className = 'bjb ' + cls; if (b.textContent !== txt) b.textContent = txt; b.style.zIndex = 60; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)` }
  const say1 = cs => { const { t, soft } = BJ.total(cs); return cs.length === 2 && t === 21 ? '21' : soft && t < 21 ? `${t - 10} / ${t}` : String(t) };
  function badges() {
    const up = V.d.filter(o => !o.down).map(o => o.c), d = up.length ? BJ.total(up).t : 0, quiet = ui.totals === 'off'; badge(0, up.length && !quiet ? (up.length === 2 && V.d.length === 2 && d === 21 ? 'Blackjack' : d > 21 ? `Bust, ${d}` : say1(up)) : '', '', (M.dx0 + M.dx1) / 2, 12 + M.dw * 1.4 + 6);
    pill(); for (let i = 0; i < Math.max(V.h.length, bd.length - 1); i++) { const h = V.h[i]; if (!h || !h.cards.length) { badge(i + 1, ''); continue } const cs = h.cards.map(o => o.c); badge(i + 1, h.res ? LBL[h.res] : quiet ? '' : say1(cs), h.res || (V.cur === i ? 'on' : ''), h.cx, Math.max(M.top - 22, h.top - 28)) }
  }
  function card(c, down) { const e = document.createElement('div'); e.className = 'bjc' + (down ? ' dn' : ''); const i = document.createElement('div'), f = document.createElement('canvas'); f.width = 240; f.height = 336; if (c !== null) f.getContext('2d').drawImage(face(c), 0, 0); i.append(f, document.createElement('u')); e.append(i); return { c, el: e, down, f } }
  const sleep = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms / ui.speed));
  const until = ms => new Promise(r => { const t = setTimeout(done, ms / ui.speed); function done() { clearTimeout(t); skip = null; r() } skip = done });
  function fly(o) { size(o.el, M.dw, 70); o.el.style.transition = 'none'; at(o.el, M.x0 + M.mid - M.dw * .3, -M.dw * 1.5, ' rotate(-14deg)'); if (!o.down) o.el.classList.add('dn'); lay.append(o.el); o.el.getBoundingClientRect(); o.el.style.transition = ''; if (!o.down) setTimeout(() => o.el.classList.remove('dn'), 40 / ui.speed); P.slide() }
  function chips(x0, y0, x1, y1, v, late = 0, done) { const L = pile(v).slice(0, 4); if (!L.length && done) done(); L.forEach((d, j) => { const e = document.createElement('div'), c = M.cr * 1.3; e.className = 'fly'; e.style.cssText += `width:${c}px;height:${c}px;background-image:${chipURL(d)}`; lay.append(e); setTimeout(() => e.remove(), (late + j * 25 + 380) / ui.speed + 1500); /* never left behind */ const a = e.animate([{ transform: `translate(${x0 - c / 2}px,${y0 - c / 2 - j * 3}px)`, opacity: 1 }, { transform: `translate(${x1 - c / 2}px,${y1 - c / 2 - j * 3}px)`, opacity: 1 }], { duration: (calm ? 1 : 380) / ui.speed, delay: (late + j * 25) / ui.speed, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' }); a.onfinish = () => { if (j === L.length - 1 && done) done(); setTimeout(() => e.remove(), 120 / ui.speed) } }) }

  /* ---------- tray ---------- */
  let burning = 0; const played = () => Math.max(0, G.disc.length - burning), /* the tray holds the burn card too, once it has been dropped in */ steps = () => Math.min(G.rules.decks * 4, Math.floor(G.disc.length / 13));
  // The tray, card by card, from the 24 tray photos (one every 13 cards): the empty tray, then the stack from the next photo up,
  // lowered 0.82 px (at 400 px wide) for each card short of it and cut at the tray floor. Past 6 decks the last photo's stack is raised
  // and a copy fills in underneath. The burn card isn't drawn, so a new shoe starts with an empty tray.
  const TI = new Image(); TI.src = 'tray3.webp';
  function trayPaint(cv, n) {
    if (!cv) return; if (!TI.naturalWidth) return void TI.addEventListener('load', () => trayPaint(cv, n), { once: true });
    if (cv.width !== FW) { cv.width = FW; cv.height = FH } const g = cv.getContext('2d'); g.clearRect(0, 0, FW, FH); g.drawImage(TI, 0, 0, FW, FH, 0, 0, FW, FH); if (n <= 0) return;
    const P = [[0, 536], [90, 536], [312, 554], [316, 539], [320, 514], [328, 475], [336, 419], [340, 395], [FW, 395]]; // 4 px above the stack's own bottom outline in the photos (front edge, then the card's right edge running back)
    const C = x => { for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, b] = P[i - 1], [c, d] = P[i]; return b + (d - b) * (x - a) / (c - a) } return P[P.length - 1][1] };
    const piece = (k, sh, cut, low) => { g.save(); g.beginPath(); g.moveTo(0, low ? FH : 0); for (const [x] of P) g.lineTo(x, cut(x)); g.lineTo(FW, low ? FH : 0); g.closePath(); g.clip(); g.drawImage(TI, k % 5 * FW, (k / 5 | 0) * FH, FW, FH, 0, sh, FW, FH); g.restore() };
    // two pieces of one photo split just above the stack's bottom outline: the bottom piece stays, so the stack's bottom edge is always the photo's own;
    // the top piece moves. Down drops cards out of the middle, up repeats edges (past 6 decks the split sits 60 px higher, on clean edges)
    // up to 6 decks: the photo at or above n with the extra cards taken out of its edges (taking out never repeats anything);
    // past 6 decks: the 6-deck photo with edges repeated, split 60 px higher on clean edges
    if (n <= 312) { const k = Math.ceil(n / 13), s = (13 * k - n) * .8238; piece(k, s, C, false); piece(k, 0, C, true) }
    else { const s = (n - 312) * .8238, cut = x => C(x) - 60 - s; piece(24, -s, cut, false); piece(24, 0, cut, true) }
  }

  const left = () => { const st = G.rules.decks > 2 ? .5 : .25, r = Math.max(0, G.rules.decks * 52 - G.disc.length) / 52; return Math.max(st, Math.round(r / st) * st) }, decks = x => `${x} ${x === 1 ? 'deck' : 'decks'}`;
  function tray() {
    const b = $('bjtray'), t = M.tray; b.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px`; trayPaint(b.firstChild, played()); const l = $('bjleft'); l.hidden = ui.count !== 'on'; l.style.cssText = `left:${t.x + t.w}px;top:${t.y + t.h - 24}px`; l.textContent = `${decks(left())} left`;
    const on = G.dealer.length + G.hands.reduce((a, h) => a + h.cards.length, 0); $('bjbig').innerHTML = `<canvas class="tr" style="width:${Math.min(W * .62, H * .42)}px"></canvas><b>${decks(left())} remaining</b><small>${played()} card${played() === 1 ? '' : 's'} in the tray${G.burn && played() ? ', the burn card included' : ''}<br>${on ? `${on} on the table<br>` : ''}${G.shoe.length} left in the shoe, exactly ${(G.shoe.length / 52).toFixed(2)} decks</small>`; trayPaint($('bjbig').firstChild, played()); pill()
  }
  const toggleBig = on => { tray(); $('bjbig').hidden = !on };
  $('bjtray').onclick = () => toggleBig(true); $('bjbig').onclick = () => toggleBig(false);

  /* ---------- controls ---------- */
  let sayT; const say = (t, ms = 1700) => { const e = $('bjsay'); e.textContent = t; e.style.top = M.top + 4 + 'px'; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), ms) };
  const live = () => ui.bets.slice(0, ui.n).map((bet, spot) => ({ spot, bet })).filter(b => b.bet > 0), sum = () => live().reduce((a, b) => a + b.bet, 0);
  const B = (id, t, cls = '', dis = false) => `<button data-a="${id}" class="${cls}"${dis ? ' disabled' : ''}>${t}</button>`;
  let sig = '';
  function controls() {
    if (D) return drillCtl(); $('bjc').hidden = true; let a, b, ca, gb, ga; const p = G.phase, n = BJ.can(G);
    if (p === 'ins') { const c = BJ.insCost(G); ga = '1fr'; ca = 'bjr'; a = `<p>Insurance? Half your bet${G.hands.length > 1 ? ' on both hands' : ''}, ${money(c)}.</p>`; gb = '1fr 1fr'; b = B('noins', 'No insurance', 'go', busy) + B('ins', 'Insure ' + money(c), 'ye', busy || c > G.bank) }
    else if (p === 'done' && !busy) { ca = 'bjr ch'; ga = ''; a = DEN.map(v => `<button data-v="${v}" aria-pressed="${v === ui.chip}" aria-label="$${v} chip" style="background-image:${chipURL(v).replace(/"/g, "'")}"></button>`).join(''); gb = '1fr 1.6fr'; b = B('foul', 'Foul', G.fc ? '' : 'ye', G.fc) + B('next', 'Next hand', 'go') }
    else if (p === 'play' || busy && p === 'done') { ca = 'bjr'; ga = '1fr 1fr 1fr'; a = B('surrender', 'Surrender', '', busy || !n.surrender) + B('split', 'Split', '', busy || !n.split) + B('double', 'Double', '', busy || !n.double); gb = '1fr 1fr'; b = B('stand', 'Stand', '', busy || !n.stand) + B('hit', 'Hit', 'go', busy || !n.hit) }
    else { ca = 'bjr ch'; ga = ''; a = DEN.map(v => `<button data-v="${v}" aria-pressed="${v === ui.chip}" aria-label="$${v} chip" style="background-image:${chipURL(v).replace(/"/g, "'")}"></button>`).join(''); gb = '1fr 1fr 1.5fr 1fr 1.1fr'; b = B('undo', 'Undo', '', busy || !undo.length) + B('clear', 'Clear', '', busy || !sum()) + B('deal', sum() ? 'Deal' : 'No-bet deal', 'go', busy) + B('spread', 'Spread', pickOn() ? 'ye' : '', busy) + B('hands', ui.n === 2 ? 'One hand' : 'Two hands', '', busy) }
    const k = a + b; if (k !== sig) { sig = k; $('bja').className = ca; $('bja').style.gridTemplateColumns = ga; $('bja').innerHTML = a; $('bjb').style.gridTemplateColumns = gb; $('bjb').innerHTML = b }
    hud()
  }
  function hud() {
    const act = G.phase === 'bet' ? sum() : r2(G.hands.reduce((x, h) => x + h.bet, 0) + G.ins), inPlay = G.phase === 'play' || G.phase === 'ins' ? act : 0, net = r2(V.bank + (V.out || 0) - ui.bank + (ui.carry || 0));
    $('bjbank').textContent = money(G.phase === 'bet' ? r2(G.bank - Math.min(sum(), G.bank)) : V.bank); $('bjbet').textContent = money(V.out && busy ? V.out : act); $('bjnet').textContent = Math.abs(net) < .005 ? 'Even' : (net > 0 ? 'Up ' : 'Down ') + money(net); $('bjshufb').disabled = busy || G.phase === 'play' || G.phase === 'ins'
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(dump())) } catch (e) { } }, dump = () => ({ G: { ...G, ev: [] }, ui, pend });
  const refresh = () => { place(); tray(); controls() };
  function bets(f) { collectPaid(); undo.push({ b: [...ui.bets], n: ui.n }); if (undo.length > 40) undo.shift(); f(); save(); spots(); controls() }
  function collectPaid() { // the winnings left beside each bet go back to the player
    const p = ui.paid; if (!p || !(p[0] > 0 || p[1] > 0)) return; const C = cols(), n = C.length, r = Math.min(M.cr, M.mid / n / 2 - 4), c = Math.min(r * 1.42, (M.mid / n - 3) / 2.05);
    C.forEach((h, i) => { const v = p[h.spot]; if (v > 0) { const cx = M.x0 + M.mid / n * (i + .5); chips(cx + c * .53, M.by, cx, H + 40, v) } }); ui.paid = [0, 0]; sp.forEach(b => b._k = ''); save()
  }
  function tapSpot(i) {
    if (skip) return skip(); if (!busy && G.phase === 'done') return void advance().then(() => addChip(i, ui.chip)); if (busy || G.phase !== 'bet') return; addChip(i, ui.chip)
  }
  function addChip(i, v) { // i: spot number; checks the rail and the table maximum
    if (sum() + v > G.bank) return say(`You have ${money(r2(G.bank - sum()))} left to bet.`); if ((ui.bets[i] || 0) + v > maxBet(ui.min)) return say(`The table maximum is ${money(maxBet(ui.min))} a hand.`); bets(() => ui.bets[i] = (ui.bets[i] || 0) + v); P.clink()
  }

  /* ---------- carrying chips: from the rack onto a circle, between circles, or off the felt to take a bet down ---------- */
  let dr = null, eat = 0;
  const spotAt = (x, y) => { const C = cols(), n = C.length, r = Math.min(M.cr, M.mid / n / 2 - 4), t = $('bjt').getBoundingClientRect(); x -= t.left; y -= t.top; if (y > t.height + 4) return -1; let best = -1, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(x - (M.x0 + M.mid / n * (i + .5)), y - M.by); if (d < Math.max(r * 1.9, 46) && d < bd) { bd = d; best = i } } return best };
  function grab(e, from, v) { // from: circle index, or -1 for a chip from the rack worth v
    if (dr) unstick(); if (busy || G.phase !== 'bet' || e.button > 0) return; if (from >= 0) { v = ui.bets[from] || 0; if (!v) return } dr = { id: e.pointerId, x: e.clientX, y: e.clientY, from, v, el: null }
  }
  document.addEventListener('pointermove', e => {
    if (!dr || e.pointerId !== dr.id) return; if (!dr.el) { if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 9) return; if (busy || G.phase !== 'bet') return void (dr = null);
      const c = M.cr * 1.42, L = pile(dr.v), el = dr.el = document.createElement('div'); el.className = 'drag'; el.style.width = el.style.height = c + 'px'; el.innerHTML = L.map((d, j) => `<span style="width:${c}px;height:${c}px;bottom:${j * 3.2}px;background-image:${chipURL(d)}"></span>`).join(''); $('bj').append(el); dr.c = c;
      if (dr.from >= 0) { lifted = dr.from; spots() } else if (ui.chip !== dr.v) { ui.chip = dr.v; controls() } P.clink() }
    e.preventDefault(); dr.el.style.transform = `translate3d(${(e.clientX - dr.c / 2).toFixed(1)}px,${(e.clientY - dr.c * 1.1).toFixed(1)}px,0)`; const t = spotAt(e.clientX, e.clientY); sp.forEach((b, i) => b.classList.toggle('tgt', i === t))
  }, { passive: false });
  // sliders follow the finger at once (iOS otherwise waits for a press and hold on the thumb), anywhere along the track
  document.addEventListener('pointerdown', e => {
    const r = e.target.closest && e.target.closest('input[type=range]'); if (!r || e.pointerType === 'mouse' || r.disabled) return; e.preventDefault(); try { r.setPointerCapture(e.pointerId) } catch (x) { }
    const set = x => { const b = r.getBoundingClientRect(), lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max, st = +r.step || 1, f = Math.min(1, Math.max(0, (x - b.left - 12) / Math.max(1, b.width - 24))), v = Math.round((lo + Math.round(f * (hi - lo) / st) * st) * 1e6) / 1e6; if (+r.value !== v) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })) } };
    const mv = ev => set(ev.clientX), up = () => { r.removeEventListener('pointermove', mv); r.removeEventListener('pointerup', up); r.removeEventListener('pointercancel', up); r.dispatchEvent(new Event('change', { bubbles: true })) };
    set(e.clientX); r.addEventListener('pointermove', mv); r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up)
  }, true);
  function unstick() { const q = dr; dr = null; if (q && q.el) q.el.remove(); document.querySelectorAll('#bj .drag').forEach(x => x.remove()); sp.forEach(b => b.classList.remove('tgt')); lifted = -1; spots() } // a drag whose finger-up was lost: drop it and show the bets again
  function drop(e) {
    if (!dr || e.pointerId !== dr.id) return; const q = dr; dr = null; if (!q.el) return; eat = 1; setTimeout(() => eat = 0); /* swallow only the click that ends this drag */ q.el.remove(); sp.forEach(b => b.classList.remove('tgt')); lifted = -1; const t = e.type === 'pointerup' && !busy && G.phase === 'bet' ? spotAt(e.clientX, e.clientY) : -2;
    if (t === -2) return spots(); // cancelled: everything stays where it was
    if (q.from < 0) { if (t >= 0) addChip(t, q.v); else spots(); return }
    if (t === q.from) return spots(); if (t >= 0) { if ((ui.bets[t] || 0) + q.v > maxBet(ui.min)) { spots(); return say(`The table maximum is ${money(maxBet(ui.min))} a hand.`) } bets(() => { ui.bets[t] = (ui.bets[t] || 0) + q.v; ui.bets[q.from] = 0 }) } else bets(() => ui.bets[q.from] = 0); P.clink()
  }
  document.addEventListener('pointerup', drop, true); document.addEventListener('pointercancel', drop, true); window.addEventListener('blur', () => dr && unstick()); document.addEventListener('visibilitychange', () => document.hidden && dr && unstick());
  $('bjctl').addEventListener('pointerdown', e => { const b = e.target.closest('[data-v]'); if (b) grab(e, -1, +b.dataset.v) });
  function setHands(n) { collectPaid(); undo = []; ui.n = n; if (n === 2 && sum() > G.bank) ui.bets[1] = 0; save(); refresh(); P.clink() }

  /* ---------- playing a round ---------- */
  function view() { // builds the table from the game as it stands, without animation
    lay.querySelectorAll('.bjc,.fly').forEach(e => e.remove()); const mk = (c, down) => { const o = card(c, down); lay.append(o.el); return o }; V = { d: G.dealer.map((c, i) => mk(c, i === 1 && !G.up)), h: G.hands.map(h => ({ spot: h.spot, bet: h.bet, dbl: h.dbl, res: h.res, pay: h.pay, cards: h.cards.map(c => mk(c)) })), cur: G.phase === 'play' ? G.cur : -1, bank: G.bank, out: r2(G.hands.reduce((x, h) => x + h.bet, 0) + G.ins), o: (G.oth || []).map(h => h.map(c => mk(c))) }; if (G.phase === 'bet' || G.phase === 'done') V.out = 0;
    if (G.phase === 'done') { V.ended = true; V.h.forEach(h => { const w = r2(h.pay - h.bet); if (w > 0) { h.wide = 1; h.pw = h.won = w } else if (!h.pay && h.res !== 'surrender') h.gone = 1 }) } // a round held for a foul call, after a reload
  }
  async function run() { // plays out what the rules engine just did
    busy = true; controls(); const E = G.ev; G.ev = []; let won = false, lost = false, net = 0; const mid = (M.dx0 + M.dx1) / 2, hy = 12 + M.dw;
    for (const e of E) switch (e.t) {
      case 'card': { const o = card(e.c); V.h[e.to].cards.push(o); fly(o); place(); await sleep(e.to === V.cur || V.d.length > 1 ? 300 : 230); break }
      case 'ocard': { const o = card(e.c); (V.o[e.o] || (V.o[e.o] = [])).push(o); fly(o); place(); await sleep(V.d.length > 1 ? 330 : 200); break }
      case 'dealer': { const o = card(e.down ? null : e.c, e.down); o.c = e.c; V.d.push(o); fly(o); place(); await sleep(V.d.length > 2 ? 520 : 230); break }
      case 'hole': { const o = V.d[1]; o.f.getContext('2d').drawImage(face(e.c), 0, 0); o.down = false; o.el.classList.remove('dn'); P.slide(); await sleep(200); badges(); await sleep(380); break }
      case 'peek': if (G.hands.length && BJ.val(V.d[0].c) % 9 < 2) { V.d[1].el.animate([{}, { rotate: '-5deg', translate: '0 -3px' }, {}], { duration: 380 / ui.speed }); await sleep(380); if (!e.bj && BJ.val(V.d[0].c) === 1) say('Dealer doesn’t have blackjack') } break;
      case 'turn': V.cur = e.i; spots(); badges(); if (V.h.length > 1) V.h.forEach((h, i) => h.cards.forEach(o => o.el.classList.toggle('dim', e.i >= 0 && i !== e.i))); break;
      case 'split': { const h = V.h[e.i], c = h.cards.pop(); V.h.splice(e.i + 1, 0, { spot: h.spot, bet: h.bet, cards: [c] }); ui.st.spl++; V.out += h.bet; V.bank = r2(V.bank - h.bet); P.clink(); place(); controls(); await sleep(320); break }
      case 'double': { const h = V.h[e.i]; V.out += h.bet; V.bank = r2(V.bank - h.bet); h.bet *= 2; h.dbl = true; P.clink(); spots(); controls(); await sleep(140); break }
      case 'ins': V.bank = r2(V.bank - G.ins); V.out += G.ins; P.clink(); controls(); break;
      case 'bust': V.h[e.i].res = 'bust'; badges(); await sleep(260); break;
      case 'surrender': { const h = V.h[e.i]; h.res = 'surrender'; h.pay = h.bet / 2; badges(); chips(h.cx, M.by, mid, hy, h.bet / 2); spots(); await sleep(200); break }
      case 'insres': say(e.pay ? `Insurance wins: pays ${money(e.pay - G.ins)} at 2 to 1, plus your ${money(G.ins)} back` : 'Insurance loses', G.plan ? 6000 : 2200); V.bank = r2(V.bank + e.pay); break;
      case 'res': { // winnings are stacked beside the bet and stay there until the cards are cleared
        const h = V.h[e.i], r = Math.min(M.cr, M.mid / V.h.length / 2 - 4); h.res = e.r; h.pay = e.pay; net += e.pay - h.bet;
        if (e.pay > h.bet) { won = true; h.wide = 1; h.pw = r2(e.pay - h.bet); spots(); chips(mid, hy, h.cx + Math.min(r * 1.42, (M.mid / V.h.length - 3) / 2.05) * .53, M.by - 4, e.pay - h.bet, e.i * 60, () => { h.won = r2(e.pay - h.bet); spots() }) } else if (!e.pay) { lost = true; h.gone = 1; chips(h.cx, M.by, mid, hy, h.bet, e.i * 60); spots() }
        V.bank = r2(V.bank + e.pay); const s = ui.st; s[e.r === 'win' || e.r === 'blackjack' ? 'w' : e.r === 'push' ? 'p' : 'l']++; if (e.r === 'blackjack') s.bj++; if (e.r === 'bust') s.bust++; if (e.r === 'surrender') s.sur++; if (h.dbl) { s.dbl++; if (e.r === 'win') s.dw++ } break }
      case 'undeal': { const x = V.d.splice(V.d.length - e.n), t = M.tray; x.forEach(o => { o.el.classList.add('dn'); at(o.el, t.x + t.w * .3, t.y + t.h * .5, ' rotate(6deg) scale(.6)') }); P.slide(); place(); await sleep(380); x.forEach(o => o.el.remove()); tray(); break }
      case 'fixins': V.bank = r2(V.bank + e.pay); chips(mid, hy, (M.x0 + M.x0 + M.mid) / 2, M.by - M.cr * 2.4, e.pay); P.clink(); await sleep(300); break;
      case 'fix': { // a called foul: the hand's result and payout put right
        const h = V.h[e.i], s = ui.st, cat = r => r === 'win' || r === 'blackjack' ? 'w' : r === 'push' ? 'p' : 'l'; s[cat(e.was)]--; s[cat(e.r)]++; if (e.was === 'bust') s.bust--; h.res = e.r; h.pay = e.pay; V.bank = r2(V.bank + e.d);
        const back = h.gone && e.pay >= h.bet, win = r2(Math.max(0, e.pay - h.bet)), wide = M.mid / V.h.length; if (back) h.gone = 0; badges();
        chips(mid, hy, h.cx + (win ? Math.min(Math.min(M.cr, wide / 2 - 4) * 1.42, (wide - 3) / 2.05) * .53 : 0), M.by - 4, e.d, 0, () => { if (win) { h.wide = 1; h.pw = h.won = win } spots() }); P.clink(); await sleep(420); break }
      case 'reshuffle': say('Out of cards. Discards shuffled back in', 2600); tray(); await sleep(500); break;
      case 'shuffle': await shuffled(); break;
    }
    if (cs.cas.on && (G.phase === 'play' || G.phase === 'ins') && !V.qd) { V.qd = 1; const p = [0, .1, .22][cs.cas.check] || 0; if (p && BJ.secure(1000) < p * 1000) { busy = false; await midQuiz(); busy = true } }
    if (G.phase === 'done' && !V.ended) { V.ended = true; if (G.err) { ui.due = false; LG().errs = (LG().errs || 0) + 1 } V.cur = -1; V.out = 0; spots(); badges(); V.h.forEach(h => h.cards.forEach(o => o.el.classList.remove('dim'))); ui.st.r++; if (won) P.stack(); else if (lost) P.rake(); controls(); save(); if (!G.plan) { await until(won && net > 0 ? 1700 : 1500); await sweep() } } // with dealer mistakes on, the cards stay until Next, so they can be checked
    busy = false; save(); refresh(); seaGo(); clockGo()
  }
  async function sweep() { // cards go to the tray, then the tray and counter update
    const t = M.tray, all = [...(V.o || []).flat(), ...V.h.flatMap(h => h.cards), ...V.d]; ui.paid = [0, 0]; V.h.forEach(h => { if (h.pw) ui.paid[h.spot] = r2(ui.paid[h.spot] + h.pw) }); spots(); badges(); bd.forEach(b => b && (b.style.display = 'none')); all.forEach((o, i) => setTimeout(() => { o.el.style.zIndex = 70 + i; o.el.classList.add('dn'); at(o.el, t.x + t.w * .3, t.y + t.h * .5, ' rotate(6deg) scale(.6)') }, i * 18 / ui.speed)); P.slide(); await sleep(330 + all.length * 18); all.forEach(o => o.el.remove());
    BJ.collect(G); V = { d: [], h: [], o: [], cur: -1, bank: G.bank, out: 0 }; LG().r++; tray(); let re = false; if (cs.cas.on && cs.cas.dist && BJ.secure(1000) < [0, 60, 140][cs.cas.dist]) { await distract(); if (BJ.secure(2)) { await quiz(); } } else if ((cs.test || ui.mar) && quizDue()) re = await quiz(); if (pend) { applyRules(); } if (G.cut || re) { const mm = endShoe(); BJ.shuffle(G); G.ev = []; felt(); tray(); say(mm || (re ? 'New shoe' : 'Cut card came out. New shoe'), mm ? 3200 : 2200); await shuffled(true); if (marRep) { const r = marRep; marRep = null; marShow(r) } } while (sum() > G.bank && ui.bets.some((b, i) => b && i < ui.n)) { const i = ui.n === 2 && ui.bets[1] ? 1 : 0; ui.bets[i] = i ? 0 : Math.floor(G.bank); if (!i) break } undo = []; if (G.bank < 1) say('You’re out of chips. Buy in again from Menu, Settings.', 5000)
  }
  async function shuffled() { // the shuffle sound, then the dealer burns the top card: face down off the shoe, into the tray
    burning = G.burn ? 1 : 0; tray(); for (let i = 0; i < 3; i++) { P.slide(1.3); await sleep(90) } if (!burning) return;
    const o = card(null, true), t = M.tray; size(o.el, M.dw, 70); o.el.style.zIndex = 70; fly(o); await sleep(30);
    at(o.el, M.x0 + M.mid * .5 - M.dw * .5, M.dw * .35, ' rotate(-4deg)'); await sleep(Math.max(200, 260 / ui.speed));
    o.el.classList.add('dn'); at(o.el, t.x + t.w * .3, t.y + t.h * .5, ' rotate(6deg) scale(.6)'); P.slide(); await sleep(Math.max(300, 300 / ui.speed));
    o.el.remove(); burning = 0; tray()
  }
  function applyRules() { const r = pend; pend = null; const fresh = r.decks !== G.rules.decks || r.pen !== G.rules.pen || (r.bias || 0) !== (G.rules.bias || 0); G.rules = r; if (fresh) { endShoe(); BJ.shuffle(G); G.ev = []; say('New shoe, ' + decks(r.decks) + (r.bias ? `, skewed ${r.bias < 0 ? 'negative' : 'positive'}` : '')); shuffled() } felt(); $('bjleft').hidden = ui.count !== 'on' }
  // a round held for checking (dealer mistakes on): Foul fixes a mistake; Next, Deal, Shuffle or a bet ends the round, noting a mistake that was missed
  async function advance() { if (busy || G.phase !== 'done') return; busy = true; controls(); const e = G.err, miss = e && !e.called, txt = miss ? slip(e) : ''; if (miss) note('err', `Missed: ${txt}.`, { key: 'err ' + e.k, label: 'Missed dealer mistake: ' + SLIP[e.k] }); await sweep(); busy = false; save(); refresh(); seaGo(); if (miss && !ui.mar) say(`You missed a dealer mistake: ${txt}.`, 5000) }
  function foul() {
    if (busy || G.phase !== 'done' || G.fc) return; G.fc = true; G.ev = []; const txt = G.err && !G.err.called ? slip(G.err) : '', e = BJ.foul(G); save();
    if (!e) { note('err', 'Called a foul when the dealer was right.', { key: 'err none', label: 'Called a foul that wasn’t one' }); say('No foul. The dealer got that round right.', 2600); return controls() }
    LG().caught = (LG().caught || 0) + 1; say(`Foul: ${txt}. ${e.owed > 0 ? `Dealer makes it right, ${money(e.owed)}` : 'Fixed'}.`, 4000); run()
  }
  const SLIP = { dbust: 'took the bet after busting', beat: 'took a winning bet', push: 'took the bet on a push', fbust: 'called a bust that wasn’t', sdbl: 'paid a double on the first bet only', sbj: 'short on a blackjack', swin: 'short on a win', sins: 'short on insurance', short: 'stood under 17', h17s: 'stood on soft 17 (H17 table)', s17h: 'hit soft 17 (S17 table)' };
  function slip(e) { // what the dealer did, in a line
    const h = e.i !== undefined && G.hands[e.i], on = G.hands.length > 1 && h ? ` on hand ${e.i + 1}` : '', f = h && e.fix[e.i], lost = h && h.bet ? 'took your bet' : 'called it a loss', t = h && BJ.total(h.cards).t;
    return { dbust: () => `dealer busted but ${lost}${on}`, beat: () => `your ${t} beat the dealer’s ${BJ.total(G.dealer).t} but the dealer ${lost}${on}`, push: () => `a push${on}, but the dealer ${lost}`, fbust: () => `dealer called a bust on your ${t}${on}`,
      sdbl: () => `double${on} paid ${money(h.pay - h.bet)}, not ${money(f.p - h.bet)}`, sbj: () => `blackjack${on} paid ${money(h.pay - h.bet)}, not ${money(f.p - h.bet)}`, swin: () => `win${on} paid ${money(h.pay - h.bet)}, not ${money(f.p - h.bet)}`, sins: () => `insurance paid ${money(e.ip - G.ins - e.owed)}, not ${money(e.ip - G.ins)}`,
      short: () => `dealer stood on ${e.t}; the dealer draws to 17`, h17s: () => 'dealer stood on soft 17 at an H17 table', s17h: () => 'dealer hit soft 17 at an S17 table' }[e.k]()
  }
  const menuOpen = () => !$('tabs').hidden || !$('bjask').hidden || SHEETS.some(i => !$(i).hidden) || (!$('bjdrill').hidden && !(D && D.kind === 'quiz')); // no dealing or playing behind the menu or a settings sheet
  function go(a) {
    if (busy) return; clockStop(); if (menuOpen()) return void say('Close the menu to keep playing', 1400); const p = G.phase; if (p === 'done') { if (a === 'foul') foul(); else if (a === 'next' || a === 'deal') advance(); return }
    if (p === 'bet') {
      if (a === 'undo' && undo.length) { collectPaid(); const u = undo.pop(); ui.bets = u.b; if (u.n !== ui.n) { ui.n = u.n; refresh() } save(); spots(); controls(); P.clink() } else if (a === 'clear') bets(() => ui.bets = ui.bets.map((b, i) => i < ui.n ? 0 : b)); else if (a === 'hands') setHands(3 - ui.n); else if (a === 'spread') togglePick();
      else if (a === 'deal') { let b = live(); const none = !b.length; if (none) b = Array.from({ length: ui.n }, (_, spot) => ({ spot, bet: 0 })); const lo = none ? 0 : b.find(x => x.bet < ui.min); if (lo) return say(`${ui.n === 2 ? (lo.spot ? 'Right' : 'Left') + ' hand is' : 'That’s'} under the ${money(ui.min)} minimum.`); const hi = b.find(x => x.bet > maxBet(ui.min)); if (hi) return say(`The table maximum is ${money(maxBet(ui.min))} a hand.`); if (sum() > G.bank) return say(`That’s more than the ${money(G.bank)} you have.`); checkBets(b, none); closePick(); collectPaid(); G.ev = []; const E = none ? 0 : G.rules.errs || 0; if (E && !ui.due) ui.due = BJ.secure(1e6) < ERRP[E] * 1e6; G.plan = E ? { due: !!ui.due, money: !none } : null; G.fc = false; /* a mistake not yet placed carries over to the next round it fits */ $('bjsay').classList.remove('on'); G.opp = cs.cas.on ? cs.cas.opp : 0; if (!BJ.deal(G, b)) return; V = { d: [], h: b.map(x => ({ ...x, cards: [] })), o: [], cur: -1, bank: r2(G.start - sum()), out: sum() }; save(); run() } return
    }
    if (p === 'ins' && (a === 'ins' || a === 'noins')) checkIns(a === 'ins'); else if (p === 'play' && BJ.can(G)[a]) checkPlay(a);
    G.ev = []; if (a === 'ins' || a === 'noins') { if (!BJ.insure(G, a === 'ins')) return } else if (!BJ.act(G, a)) return; save(); run()
  }
  $('bjctl').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || b.dataset.v && eat) return; if (b.dataset.k) return key(b.dataset.k); if (b.dataset.v) { ui.chip = +b.dataset.v; save(); controls(); P.clink() } else go(b.dataset.a) };
  $('bjt').addEventListener('click', e => { if (skip && !e.target.closest('#bjtray,#bjbig,#bjset,#bjtools,#bjpick')) skip() });
  document.addEventListener('keydown', e => { if (!document.body.classList.contains('bj') || !$('bjask').hidden || e.metaKey || e.ctrlKey || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return; if (D) { const k = { Backspace: 'del', Enter: D.stage === 'ask' ? 'check' : D.stage === 'done' ? 'again' : D.kind === 'quiz' ? 'keep' : 'next', '-': 'neg' }[e.key] || (/^[0-9.]$/.test(e.key) ? e.key : ''); if (k) { e.preventDefault(); key(k) } return } const a = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender', ' ': 'deal', f: 'foul', n: 'next' }[e.key.toLowerCase()]; if (a) { e.preventDefault(); if (skip) skip(); else go(a) } });

  /* ---------- settings ---------- */
  function pens() { const d = +$('bs_decks').value, e = $('bs_pen'); e.min = d > 2 ? 1 : .5; e.max = BJ.maxPen(d) }
  function varyShow() { const v = +$('bs_vary').value; $('bs_varyv').textContent = v ? `up to ${v} cards either way, at random each shoe` : 'no, always at the same spot' }
  function penShow() { const d = +$('bs_decks').value, p = +$('bs_pen').value; $('bs_penv').textContent = `${p} of ${d} decks (${Math.round(p / d * 1000) / 10}%)` }
  const want = () => pend || G.rules;
  const ERRP = [0, 1 / 100, 1 / 60, 1 / 40, 1 / 25, 1 / 15, 1 / 10, 1 / 7, 1 / 5, 1 / 3, 1 / 2]; // chance a round has a dealer mistake, by slider step
  function biasShow() { const b = +$('bs_bias').value; $('bs_biasv').textContent = !b ? 'normal, fully random' : `${b < 0 ? 'negative' : 'positive'} skew, ${Math.abs(b)} of 5 (${b < 0 ? 'high' : 'low'} cards early)` }
  function errShow() { const e = +$('bs_err').value; $('bs_errv').textContent = !e ? 'none' : `about 1 in ${Math.round(1 / ERRP[e])} rounds` }
  const SHEETS = ['bjset', 'bjstats', 'bjrules', 'bjbuy', 'bjspread', 'bjrev', 'bjcharts', 'bjmiss', 'bjboard', 'bjev', 'bjmar', 'bjcas'];
  function sheet(id, fill) { const s = $(id); if (D && D.kind !== 'quiz') endD(); if (!s.hidden) return void (s.hidden = true); for (const i of SHEETS) $(i).hidden = true; $('tabs').hidden = true; toggleBig(false); closePick(); fill(); s.hidden = false; s.scrollTop = 0 }
  const openSet = () => sheet('bjset', () => { $('bs_count').value = ui.count; $('bs_felt').value = ui.felt; $('bs_retro').value = fk() === 'retro' ? '1' : '0'; $('bs_tot').value = ui.totals; $('bs_snd').value = P.sound ? 1 : 0; $('bs_spd').value = ui.speed; $('bs_est').value = cs.est; $('bs_wong').value = cs.wong ? 1 : 0; $('bs_rnd').value = cs.rnd; $('bs_drr').value = cs.dr.R; $('bs_ded').value = cs.dr.d; $('bs_dee').value = cs.dr.e; $('bs_den').value = cs.dr.n; sysInfo(); segsDraw(); $('bjshuf').disabled = busy || G.phase === 'play' || G.phase === 'ins' });
  const openRules = () => sheet('bjrules', () => { const r = want(); $('bs_decks').value = r.decks; pens(); $('bs_pen').value = r.pen; penShow(); $('bs_vary').value = r.vary || 0; varyShow(); $('bs_bias').value = r.bias || 0; biasShow(); $('bs_err').value = r.errs || 0; errShow(); for (const k of ['h17', 'das', 'ls', 'rsa']) $('bs_' + k).value = r[k] ? 1 : 0; $('bs_min').value = ui.min });
  const openBuy = () => sheet('bjbuy', () => { $('bs_bank').value = ui.bank });
  $('bjsign').onclick = openRules; $('bjsign').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openRules() } }; $('bjrail').onclick = openBuy;
  function openStats() { // blackjack's own stats: wins, losses and pushes for now; counting stats come later
    const e = $('bjstats'); if (D && D.kind !== 'quiz') endD(); $('tabs').hidden = true; toggleBig(false); for (const i of SHEETS) if (i !== 'bjstats') $(i).hidden = true; if (!e.hidden) return void (e.hidden = true); const t = { ...ST(), ...ui.st }, hands = t.w + t.l + t.p, pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', net = r2(V.bank + (V.out || 0) - ui.bank + (ui.carry || 0));
    const tile = (v, l) => `<div><b>${v}</b>${l}</div>`;
    e.innerHTML = `<h3>Blackjack this session</h3><div class="big ${net > .005 ? 'g1' : net < -.005 ? 'r1' : ''}">${Math.abs(net) < .005 ? 'Even' : (net > 0 ? 'Up ' : 'Down ') + money(net)}</div><div class="t">${tile(t.r, 'rounds')}${tile(hands, 'hands played')}${tile(t.w, `won, ${pc(t.w, hands)}`)}${tile(t.l, `lost, ${pc(t.l, hands)}`)}${tile(t.p, `pushed, ${pc(t.p, hands)}`)}${tile(pc(t.w, t.w + t.l), 'won, not counting pushes')}${tile(t.bj, 'blackjacks')}${tile(`${t.dw} of ${t.dbl}`, 'doubles won')}${tile(t.spl, 'splits')}${tile(t.sur, 'surrenders')}${tile(t.bust, 'busts')}${tile(money(G.phase === 'bet' ? G.bank : V.bank), `on the rail, bought in for ${money(ui.bank)}`)}</div><button class="wide" id="bjstreset">Reset these stats</button><p>Buying in again keeps them. Only this button resets them, and the session result with them.</p>`;
    $('bjstreset').onclick = () => { ui.st = ST(); ui.carry = r2(ui.bank - G.bank); save(); e.hidden = true; openStats() }; e.hidden = false; e.scrollTop = 0
  }
  function closeSheets() { if (D && D.kind !== 'quiz') { endD(); return true } let k = false; if (pickOn()) { closePick(); k = true } for (const i of [...SHEETS, 'bjask']) if (!$(i).hidden) { $(i).hidden = true; k = true } return k }
  /* ---------- shuffle now, with a check so a stray tap doesn't cost a shoe ---------- */
  async function askShuffle() { const a = $('bjask'); if (!a.hidden) return void (a.hidden = true); if (!busy && G.phase === 'done') await advance(); if (busy || G.phase !== 'bet') return say('You can shuffle once this round is over'); for (const i of SHEETS) $(i).hidden = true; $('tabs').hidden = true; toggleBig(false); a.hidden = false; $('bjno').focus() }
  function shuffleNow() { $('bjask').hidden = true; if (busy || G.phase !== 'bet') return; endShoe(); BJ.shuffle(G); G.ev = []; say('New shoe'); shuffled(); save(); refresh() }
  $('bjshufb').onclick = askShuffle; $('bjno').onclick = () => $('bjask').hidden = true; $('bjyes').onclick = shuffleNow; $('bjask').onclick = e => { if (e.target.id === 'bjask') $('bjask').hidden = true };
  new MutationObserver(() => $('bjshufb').setAttribute('aria-expanded', !$('bjask').hidden)).observe($('bjask'), { attributes: true, attributeFilter: ['hidden'] });
  function rule(k, v) { if (ui.mar && /^(decks|pen|vary|bias)$/.test(k)) { say('The marathon sets the shoe. End it from Menu, Marathon, to change it.', 3200); return openRules(), openRules() } const r = { ...want(), [k]: v }; if (k === 'decks') { r.pen = v === 2 ? 1.5 : v === 8 ? 6.5 : 4.5; $('bs_decks').value = v; pens(); $('bs_pen').value = r.pen; penShow() } pend = r; if (!busy && G.phase === 'bet') { applyRules(); refresh() } else say(k === 'bias' ? 'The skewed shoe starts after this round' : 'That changes after this round'); save() }
  $('bs_decks').onchange = e => rule('decks', +e.target.value); $('bs_pen').oninput = penShow; $('bs_vary').oninput = varyShow; $('bs_vary').onchange = e => rule('vary', +e.target.value); $('bs_pen').onchange = e => rule('pen', +e.target.value); $('bs_bias').oninput = biasShow; $('bs_bias').onchange = e => rule('bias', +e.target.value); $('bs_err').oninput = errShow; $('bs_err').onchange = e => rule('errs', +e.target.value); for (const k of ['h17', 'das', 'ls', 'rsa']) $('bs_' + k).onchange = e => rule(k, e.target.value === '1');
  $('bs_min').onchange = e => { ui.min = +e.target.value; undo = []; save(); sign(); say(`Table limits are now ${money(ui.min)} to ${money(maxBet(ui.min))}`) }; $('bs_tot').onchange = e => { ui.totals = e.target.value; save(); badges() };
  $('bs_count').onchange = e => { ui.count = e.target.value; save(); tray() }; $('bs_retro').onchange = e => RETRO.set(e.target.value === '1'); addEventListener('retro', () => { $('bs_retro').value = RETRO.on ? '1' : '0'; for (const k in chipImg) if (k.startsWith('retro')) delete chipImg[k]; if (M.mid) { felt(); controls(); spots() } }); $('bs_felt').onchange = e => { ui.felt = e.target.value; save(); felt(); sig = ''; sp.forEach(b => b._k = ''); controls(); spots() }; $('bs_snd').onchange = e => { P.sound = e.target.value === '1'; P.clink() };
  $('bs_spd').onchange = e => { ui.speed = +e.target.value; document.documentElement.style.setProperty('--t', .3 / ui.speed + 's'); save() };
  $('bjshuf').onclick = askShuffle;
  $('bjnew').onclick = () => { if (busy) return say('Finish this round first'); const b = Math.round(+$('bs_bank').value); if (!(b >= 1)) return say('Enter a buy-in of $1 or more'); ui.carry = r2((ui.carry || 0) + G.bank - ui.bank); ui.bank = b; ui.paid = [0, 0]; /* stats and the session result carry over; Reset in Stats clears them */ const r = want(); pend = null; endShoe(); G = BJ.create(r, b); G.ev = []; undo = []; if (sum() > b) ui.bets = [0, 0]; $('bjbuy').hidden = true; view(); shuffled(); save(); felt(); refresh() };
  { const m = new MutationObserver(() => { $('bjmenu').setAttribute('aria-expanded', !$('tabs').hidden || SHEETS.some(i => !$(i).hidden)); $('bjrail').setAttribute('aria-expanded', !$('bjbuy').hidden); $('bjsign').setAttribute('aria-expanded', !$('bjrules').hidden) }); for (const i of [...SHEETS, 'tabs']) m.observe($(i), { attributes: true, attributeFilter: ['hidden'] }) }

  /* ---------- counting: running and true count, a quiet check of every bet and play, test-out mode ----------
     The count itself (tags, indices, insurance) is pasted in Settings and kept on this device under its own key.
     Nothing private is ever in this file. Without one the table counts Hi-Lo and checks against basic strategy. */
  const CK = 'three-point-count-1', blank = () => Array(14).fill(''), ones = () => Array(14).fill(1), sg = CNT.sgn, ALLSEG = Object.keys(CNT.SEG);
  let cs = { v: 3, sys: null, src: null, use: 'mine', est: 'auto', rnd: 'whole', test: false, pill: false, spread: { 2: blank(), 6: blank() }, hands: { 2: ones(), 6: ones() }, mist: {}, dr: { R: 'H17', d: 6, e: 'half', n: 20, seg: ALLSEG } };
  try { const o = JSON.parse(localStorage.getItem(CK)); if (o && (o.v || 2) < 3) { o.v = 3; o.est = 'auto' } /* v3: deck reading defaults to auto */ if (o) { cs = { ...cs, ...o, spread: { ...cs.spread, ...(o.spread || {}) }, hands: { ...cs.hands, ...(o.hands || {}) }, mist: o.mist || {}, dr: { ...cs.dr, ...(o.dr || {}) } }; if (!o.v) { if (cs.rnd === 'trunc') cs.rnd = 'whole'; cs.v = 2; try { localStorage.setItem(CK, JSON.stringify(cs)) } catch (e) { } } } } catch (e) { } // v2: the true count now truncates to whole counts
  const csave = () => { try { localStorage.setItem(CK, JSON.stringify(cs)) } catch (e) { } };
  if (cs.wong === undefined) { cs.wong = false; for (const k of Object.keys(cs.mist)) { const r = /^bet (\d+)$/.exec(k); if (r && (cs.spread[2][+r[1]] === 0 || cs.spread[6][+r[1]] === 0)) delete cs.mist[k] } csave() } // wong-outs aren't graded unless asked; old wong-out misses go
  const sys = () => cs.use === 'mine' && cs.sys ? cs.sys : CNT.HILO;
  const discRC = () => CNT.rc(sys(), G.disc.slice(G.burn ?? 1)); // the burn card was never seen
  function visRC() { const S = sys(); let t = discRC(); for (const o of V.d) if (!o.down) t += CNT.tag(S, o.c); for (const h of V.h) for (const o of h.cards) t += CNT.tag(S, o.c); for (const h of V.o || []) for (const o of h) t += CNT.tag(S, o.c); return t }
  function cnow() { const rc = visRC(), d = CNT.divisors(G.rules.decks, G.disc.length, cs.est); return { rc, d, tc: CNT.tcs(rc, d, cs.rnd), ok: CNT.grades(rc, G.rules.decks, G.disc.length, cs.est, cs.rnd) } }
  const ctx = c => `RC ${sg(c.rc)}, TC ${c.tc.map(sg).join(' or ')} (${c.d.map(decks).join(' or ')} left)`;
  function pill() { // the count, shown on the felt under the tray when the RC button is on
    const e = $('bjpill'); e.hidden = !cs.pill || !!D || !G || !!ui.mar; if (e.hidden) return; const c = cnow(), t = M.tray;
    e.style.cssText = `left:${t.x + 4}px;top:${t.y + t.h + 2}px`; e.innerHTML = `<b>RC ${sg(c.rc)}</b><b>TC ${sg(c.tc[0])}</b><small>÷ ${c.d[0]}</small>`
  }
  $('bjcnt').onclick = () => { if (ui.mar) return say('The count display is off during a marathon', 2200); cs.pill = !cs.pill; csave(); $('bjcnt').setAttribute('aria-pressed', cs.pill); pill() };

  // one log per shoe: rounds, mistakes, and the count questions; kept with the table so a reload doesn't lose it
  const newLog = () => ({ r: 0, d: G.rules.decks, m: [], bets: 0, plays: 0, q: CNT.quizPlan(G.rules.decks, Math.max(4, (G.rules.pen * 52 - 1) / ((ui.n + (cs.cas && cs.cas.on ? cs.cas.opp : 0)) * 2.7 + 2.6)), BJ.secure) });
  const LG = () => ui.log || (ui.log = newLog()), note = (k, t, m) => { const b = snap(); LG().m.push({ r: LG().r + 1, k, t, b }); if ((cs.test || ui.mar) && m) tally(m, t, b) };
  // the board when a mistake was made: bets, cards in view, the tray, and the count, to look back at later
  const snap = () => ({ oth: (V.o || []).map(h => h.map(o => o.c)), bets: ui.bets.slice(0, ui.n), hands: G.hands.map(h => ({ c: [...h.cards], b: h.bet })), cur: G.phase === 'play' ? G.cur : -1, d: V.d.filter(o => !o.down).map(o => o.c), hole: V.d.some(o => o.down), ins: G.ins || 0, insPay: G.ins && G.phase === 'done' && G.dealer.length === 2 && BJ.total(G.dealer).t === 21 ? G.ins * 3 : 0, disc: G.disc.length, burn: G.burn ?? 1, shoe: G.shoe.length, decks: G.rules.decks, rc: visRC(), R: G.rules.h17 ? 'H17' : 'S17' });
  function tally(m, t, b) { // test-out mistakes, kept across shoes: how often each spot went wrong and the last time it did
    const o = cs.mist[m.key] || (cs.mist[m.key] = { l: m.label, n: 0, cell: m.cell || null }); o.n++; o.l = m.label; o.d = t; o.t = Date.now(); if (b) o.b = b;
    const K = Object.keys(cs.mist); if (K.length > 250) K.sort((a, b) => cs.mist[a].n - cs.mist[b].n || cs.mist[a].t - cs.mist[b].t).slice(0, K.length - 250).forEach(k => delete cs.mist[k]); csave()
  }
  const RNAME = () => G.rules.h17 ? 'H17' : 'S17', DC = CNT.DCOL, spreadOf = d => ({ sp: cs.spread[d > 2 ? 6 : 2], hs: cs.hands[d > 2 ? 6 : 2] });
  const rowName = i => i === 0 ? 'Below 0' : i === 13 ? '+12 and up' : 'TC ' + sg(i - 1);
  const cellHand = (tb, k) => /^split|surrenderPair/.test(tb) ? `${k[0]},${k[1]}` : tb === 'soft' || tb === 'softDouble' ? 'Soft ' + k : 'Hard ' + k;
  const cn = c => NAME[c % 13], handName = cc => { const { t, soft } = BJ.total(cc); return `${soft ? 'Soft ' : ''}${t} (${cc.map(cn).join(' ')})` }, upName = c => BJ.val(c) === 1 ? 'A' : String(BJ.val(c));
  function checkBets(b, none) { // b: the hands about to be dealt; none: a no-bet practice deal. A row says the bet a hand and one or two hands
    const { sp, hs } = spreadOf(G.rules.decks), c = cnow(), want = c.ok.map(t => ({ a: CNT.spreadBet(sp, t, ui.min), h: CNT.spreadHands(hs, t), row: CNT.spreadRow(t) })); LG().bets++; if (want.some(w => w.a === null)) return;
    const ok = w => none ? w.a === 0 : w.a > 0 ? b.length === w.h && b.every(x => x.bet === w.a) : !cs.wong && b.every(x => x.bet === ui.min); if (want.some(ok)) return; // not grading wong-outs: sitting out or the minimum both pass where the spread says 0
    const w = want[0], should = w.a ? 'bet ' + (w.h === 2 ? `two hands of ${money(w.a)}` : money(w.a) + (b.length > 1 ? ' on one hand' : '')) : 'sit out (wong out)';
    const did = none ? 'Dealt with no bet' : b.length > 1 ? `Bet two hands, ${b.map(x => money(x.bet)).join(' and ')}` : `Bet ${money(b[0].bet)}${ui.n === 2 ? ' on one hand' : ''}`;
    note('bet', `${ctx(c)}. ${did}; should ${should}.`, { key: 'bet ' + w.row, label: `Bet at ${rowName(w.row).replace('Below 0', 'TC below 0')}` })
  }
  function checkPlay(a) {
    const h = G.hands[G.cur], n = BJ.can(G), c = cnow(), res = c.ok.map(t => CNT.play(sys(), h.cards, G.dealer[0], n, G.rules, t)); LG().plays++; if (res.some(x => x.a === a)) return;
    const p = res[0], why = p.basic ? 'Basic strategy.' : p.why.length ? 'Index: ' + [...new Set(p.why.map(CNT.words))].join('; ') + '.' : 'No index on this hand; basic play.';
    // the index cell this mistake belongs to: the table of the right play, else the table of the play chosen
    const grp = x => x === 'surrender' ? /^surrender/ : x === 'split' ? /^split/ : x === 'double' ? /Double$/ : /^(hard|soft)$/, w = p.why.find(q => grp(p.a).test(q.tb)) || p.why.find(q => grp(a).test(q.tb)), R = RNAME(), up = upName(G.dealer[0]);
    const { t, soft } = BJ.total(h.cards), pair = h.cards.length === 2 && BJ.val(h.cards[0]) === BJ.val(h.cards[1]), hn = pair ? `${cn(h.cards[0]).replace(/[JQK]/, '10')},${cn(h.cards[1]).replace(/[JQK]/, '10')}` : (soft ? 'Soft ' : 'Hard ') + t;
    const m = w ? { key: `${R} ${w.tb} ${w.k} ${w.j}`, label: `${cellHand(w.tb, w.k)} vs ${DC[w.j]} · ${CNT.NAMES[w.tb]} (${R})`, cell: { R, tb: w.tb, k: w.k, j: w.j } } : { key: `basic ${hn} ${up}`, label: `${hn} vs ${up} · basic strategy` };
    note('play', `${handName(h.cards)} vs ${up}. ${ctx(c)}. You chose ${a}; should ${p.a}. ${why}`, m)
  }
  function checkIns(yes) { const c = cnow(), k = CNT.insIndex(sys(), G.rules.decks), d = G.rules.decks > 2 ? 6 : 2; if (c.ok.map(t => t >= k).includes(yes)) return; note('ins', `${ctx(c)}. You ${yes ? 'took' : 'declined'} insurance; should ${yes ? 'decline' : 'insure'}. Insure at TC ${sg(k)} or more.`, { key: `ins ${d} ${yes ? 1 : 0}`, label: `Insurance, ${d} decks: ${yes ? 'took it below the index' : 'turned it down at the index or above'}`, cell: { R: RNAME(), tb: 'ins', k: d, j: 9 } }) }
  function quizDue() {
    const L = LG(), q = L.q; q.r = L.r; const used = G.n - G.shoe.length, avg = L.r ? Math.max(2, (used - 1) / L.r) : ui.n * 2.7 + 2.6;
    return CNT.quizNow(q, G.cut ? 0 : (G.rules.pen * 52 - used) / avg, BJ.secure)
  }
  const quiz = () => new Promise(done => { const q = LG().q; q.asked++; q.last = LG().r; startD({ kind: 'quiz', rc: discRC(), done }) });
  let revM = [];
  $('bjrev').addEventListener('click', e => { const li = e.target.closest('[data-mi]'), o = li && revM[+li.dataset.mi]; if (o && o.b) board(o.b, o.t, () => { $('bjboard').hidden = true; $('bjrev').hidden = false }) });
  function board(b, t, back) { // the board as it was at a mistake
    for (const i of SHEETS) $(i).hidden = true; const e = $('bjboard'), w = Math.min(64, (W - 60) / 5), on = b.hands.reduce((a, h) => a + h.c.length, 0) + b.d.length + (b.hole ? 1 : 0);
    e.innerHTML = `<h3>The board</h3><p>${esc(t || '')}</p><h4>Dealer${b.d.length ? '' : ': no cards out yet'}</h4><div class="bdc" id="bdd"></div>${(b.oth || []).some(h => h.length) ? `<h4>Other players</h4>${b.oth.map((h, i) => `<div class="bdc" data-o="${i}"></div>`).join('')}` : ''}${b.hands.length ? b.hands.map((h, i) => `<h4>${b.hands.length > 1 ? `Hand ${i + 1}` : 'Your hand'} · bet ${money(h.b)}${i === b.cur ? ' · this hand' : ''}</h4><div class="bdc" data-h="${i}"></div>`).join('') : `<h4>Bets: ${b.bets.map(money).join(' and ')}</h4><p>Before the deal: no cards out.</p>`}
      ${b.ins ? `<h4>Insurance: ${money(b.ins)}${b.insPay ? `, won: paid ${money(b.insPay)} (your ${money(b.ins)} back plus ${money(b.insPay - b.ins)} at 2 to 1)` : ''}</h4>` : ''}<h4>Discard tray</h4><button class="bdtray" id="bdtray" aria-label="Discard tray, tap for the numbers"><canvas class="tr"></canvas></button><p id="bdinfo" hidden>${b.disc} card${b.disc === 1 ? '' : 's'} in the tray (${Math.floor(b.disc / 52)} decks and ${b.disc % 52} cards, the burn card included) out of ${b.decks} decks.${on ? ` ${on} on the table.` : ''} ${b.shoe} left in the shoe, exactly ${(b.shoe / 52).toFixed(2)} decks. Running count then: ${sg(b.rc)}. ${b.R} table.</p><p class="dim">Tap the tray for decks and cards left.</p><button class="wide" id="bdback">Back</button>`;
    const dd = $('bdd'); b.d.forEach(c => dd.append(cardEl(c, w))); if (b.hole) { const h = document.createElement('i'); h.className = 'dcard back'; h.style.cssText = `width:${w}px;aspect-ratio:240/336;display:block`; dd.append(h) }
    e.querySelectorAll('[data-h]').forEach(x => b.hands[+x.dataset.h].c.forEach(c => x.append(cardEl(c, w)))); e.querySelectorAll('[data-o]').forEach(x => b.oth[+x.dataset.o].forEach(c => x.append(cardEl(c, w * .7))));
    trayPaint(e.querySelector('#bdtray canvas'), b.disc); $('bdtray').onclick = () => { $('bdinfo').hidden = !$('bdinfo').hidden }; $('bdback').onclick = () => { e.hidden = true; back() }; e.hidden = false; e.scrollTop = 0
  }
  function endShoe() { const L = ui.log; ui.log = null; if (ui.mar) return marShoe(L); if (cs.test && L && L.r) review(L) }
  function review(L) {
    const e = $('bjrev'), q = L.q, m = L.m, sp = cs.spread[L.d > 2 ? 6 : 2], list = (k, t) => { const x = m.filter(o => o.k === k); return x.length ? `<h4>${t} (${x.length})</h4><ol>${x.map(o => `<li data-mi="${m.indexOf(o)}"${o.b ? ' class="tap"' : ''}><i>Round ${o.r}${o.b ? ' · tap to see the board' : ''}</i>${o.t}</li>`).join('')}</ol>` : '' }; revM = m;
    e.innerHTML = `<h3>Shoe review</h3><div class="big ${m.length || q.miss.length ? 'r1' : 'g1'}">${m.length ? `${m.length} mistake${m.length > 1 ? 's' : ''}` : 'No betting or playing mistakes'}</div><p>${L.r} round${L.r > 1 ? 's' : ''} · ${L.bets} bets and ${L.plays} plays checked against ${sys().name} · count checks: ${q.asked ? `${q.right} of ${q.asked} right` : 'none this shoe'}${L.slow ? ` · ${L.slow} slow decision${L.slow > 1 ? 's' : ''}` : ''}</p>`
      + (q.miss.length ? `<h4>Running count misses (${q.miss.length})</h4><ol>${q.miss.map(o => `<li><i>Round ${o.r}</i>You said ${sg(o.said)}; it was ${sg(o.was)}.</li>`).join('')}</ol>` : '')
      + list('bet', 'Bets') + list('ins', 'Insurance') + list('play', 'Plays') + list('err', 'Dealer mistakes') + (L.errs || m.some(o => o.k === 'err') ? `<p>Dealer mistakes caught: ${L.caught || 0} of ${L.errs || 0}.</p>` : '') + (sp.every(v => v === '') ? '<p>Bets weren’t checked: no spread set for this shoe size. Tap Spread to enter one.</p>' : '')
      + (topMiss().length ? `<h4>Your most frequent mistakes, all shoes</h4>${missList(5)}<div class="two"><button class="wide" id="rv_drill">Drill my most missed</button><button class="wide" id="rv_all">All mistakes</button></div>` : '') + '<p>Tap Menu to close.</p>';
    for (const i of SHEETS) $(i).hidden = true; closePick(); e.hidden = false; e.scrollTop = 0; const d1 = $('rv_drill'); if (d1) { d1.onclick = () => { if (idle()) devStart('miss') }; $('rv_all').onclick = openMiss }
  }
  function testout() { cs.test = !cs.test; csave(); $('tabs').hidden = true; tlabel(); say(cs.test ? 'Test-out on: count checks during the shoe and a review when it ends' : 'Test-out off', 3000) }
  const tlabel = () => { const b = document.getElementById('t6'); if (b) b.innerHTML = `Test-out mode<small>${cs.test ? 'On' : 'Off'}</small>` };

  /* ---------- the count in Settings: load, back up, spread ---------- */
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function sysInfo() {
    const S = cs.sys; $('bs_sys').innerHTML = `<option value="hilo">Hi-Lo, basic strategy</option>` + (S ? `<option value="mine">${esc(S.name)}</option>` : ''); $('bs_sys').value = S && cs.use === 'mine' ? 'mine' : 'hilo';
    $('bs_sysinfo').textContent = S ? `${S.name} is on this device: ${CNT.indexCount(S)} index plays${S.H17 && S.S17 ? ' (H17 and S17)' : ''}, insurance at TC ${sg(S.ins[2])} with 2 decks and ${sg(S.ins[6])} with 6.` : 'No count loaded yet, so the table counts Hi-Lo and checks plays against basic strategy. Paste your count below once. It stays on this device.'
  }
  function loadSys(text) {
    let o; try { o = JSON.parse(String(text).trim().replace(/[“”]/g, '"')) } catch (e) { return say('That isn’t a count or a backup. Paste the whole thing, from { to }.', 4000) }
    try {
      if (o.backup) { if (o.spread) cs.spread = { 2: blank(), 6: blank(), ...o.spread }; if (o.hands) cs.hands = { 2: ones(), 6: ones(), ...o.hands }; if (o.est) cs.est = o.est; if (o.rnd) cs.rnd = !o.v && o.rnd === 'trunc' ? 'whole' : o.rnd } let S = null;
      if (!o.backup || o.system) { S = CNT.parse(o); cs.sys = S; cs.src = o.system || o; cs.use = 'mine' }
      csave(); sysInfo(); $('bs_est').value = cs.est; $('bs_rnd').value = cs.rnd; $('bs_paste').value = ''; pill(); say(S ? `${S.name} loaded: ${CNT.indexCount(S)} index plays${o.backup ? ', plus your spread' : ''}` : 'Spread restored', 3000)
    } catch (err) { say(err.message, 4500) }
  }
  $('bs_sys').onchange = e => { cs.use = e.target.value; csave(); pill() }; $('bs_est').onchange = e => { cs.est = e.target.value; csave(); pill() }; $('bs_rnd').onchange = e => { cs.rnd = e.target.value; csave(); pill() };
  $('bs_clip').onclick = async () => { let t = ''; try { t = await navigator.clipboard.readText() } catch (e) { } if (t && t.trim()[0] === '{') return loadSys(t); $('bs_paste').focus(); say('Press and hold in the box, tap Paste, then Load.', 3500) };
  $('bs_load').onclick = () => $('bs_paste').value.trim() ? loadSys($('bs_paste').value) : say('Paste your count in the box first.');
  $('bs_paste').addEventListener('paste', () => setTimeout(() => { const t = $('bs_paste').value.trim(); if (t[0] === '{' && t.endsWith('}')) loadSys(t) }, 50));
  $('bs_backup').onclick = async () => {
    const t = JSON.stringify({ backup: 1, v: 2, system: cs.src || null, spread: cs.spread, hands: cs.hands, est: cs.est, rnd: cs.rnd }); try { await navigator.clipboard.writeText(t); return say('Backup copied. Keep it in Notes; paste it here to restore.', 3500) } catch (e) { }
    const x = $('bs_paste'); x.value = t; x.focus(); x.select(); say('Copy the text in the box and keep it in Notes.', 3500)
  };
  $('bs_spread').onclick = () => openSpread();
  const openSpread = () => sheet('bjspread', () => spreadDraw(G.rules.decks > 2 ? 6 : 2));
  function spreadDraw(d) {
    const e = $('bjspread'), sp = cs.spread[d], hs = cs.hands[d], top = e.scrollTop;
    e.innerHTML = `<h3>Bet spread</h3><div class="seg">${[2, 6].map(x => `<button data-d="${x}" aria-pressed="${x === d}">${x} decks</button>`).join('')}</div><div class="sprd"><div class="srow shd"><span>True count</span><span>Table min</span><span>Bet a hand</span><span>Hands</span></div>${sp.map((v, i) => `<div class="srow"><span>${rowName(i)}</span><button data-m="${i}" aria-pressed="${v === 'min'}" aria-label="${rowName(i)}: bet the table minimum">Min</button><input data-i="${i}" type="number" inputmode="numeric" min="0" step="1" value="${v === 'min' ? '' : v}" placeholder="${v === 'min' ? money(ui.min) : '–'}"${v === 'min' ? ' disabled' : ''} aria-label="${rowName(i)}: bet a hand"><button data-h="${i}" aria-pressed="${hs[i] === 2}">${hs[i] === 2 ? '2 hands' : '1 hand'}</button></div>`).join('')}</div><p>Bet a hand: the amount on each spot. Min bets whatever the table minimum is (${money(ui.min)} now), so it follows the limit sign. 2 hands: play two spots at that count, the same bet on each. 0 means sit out (wong out); you can still deal with no bet to watch the shoe. Leave a row blank to skip checking it. A half count bets the row below it: +2.5 bets the +2 row. The Spread button at the table puts any row's bet out for you; bets are checked against this in the background and shown in the test-out review.</p>`;
    e.scrollTop = top; e.querySelectorAll('[data-d]').forEach(b => b.onclick = () => spreadDraw(+b.dataset.d));
    e.querySelectorAll('input').forEach(x => x.oninput = () => { sp[+x.dataset.i] = x.value === '' ? '' : Math.max(0, Math.round(+x.value)); csave() });
    e.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const i = +b.dataset.m; sp[i] = sp[i] === 'min' ? '' : 'min'; csave(); spreadDraw(d) });
    e.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const i = +b.dataset.h; hs[i] = hs[i] === 2 ? 1 : 2; csave(); b.setAttribute('aria-pressed', hs[i] === 2); b.textContent = hs[i] === 2 ? '2 hands' : '1 hand' })
  }

  /* ---------- the Spread button at the table: tap a row and its bet goes out; you still press Deal ---------- */
  const pickOn = () => !$('bjpick').hidden, closePick = () => { if (!pickOn()) return; $('bjpick').hidden = true; sig = ''; if (G) controls() };
  function togglePick() {
    if (pickOn()) return closePick(); const d = G.rules.decks, { sp, hs } = spreadOf(d), rows = sp.map((v, i) => ({ v, i, h: hs[i] === 2 ? 2 : 1 })).filter(o => o.v !== '');
    if (!rows.length) { say(`No spread set for ${d} decks yet. Enter one here.`, 2600); return openSpread() }
    const what = o => o.v === 'min' ? `${o.h === 2 ? '2 × ' : ''}Min ${money(ui.min)}` : +o.v === 0 ? 'Sit out' : `${o.h === 2 ? '2 × ' : ''}${money(+o.v)}`;
    for (const i of SHEETS) $(i).hidden = true; $('tabs').hidden = true; toggleBig(false);
    const e = $('bjpick'); e.innerHTML = `<p>Tap a count to put its bet out. Then press Deal.</p><div class="pg">${rows.map(o => `<button data-pk="${o.i}">${rowName(o.i).replace('TC ', '')}<small>${what(o)}</small></button>`).join('')}</div><button class="wide" id="bjpedit">Edit the spread</button>`;
    e.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => pickRow(+b.dataset.pk)); $('bjpedit').onclick = () => { closePick(); openSpread() }; e.hidden = false; sig = ''; controls()
  }
  function pickRow(i) {
    if (busy || G.phase !== 'bet') return closePick(); const { sp, hs } = spreadOf(G.rules.decks), v = sp[i], h = hs[i] === 2 ? 2 : 1, a = v === 'min' ? ui.min : +v;
    if (a > maxBet(ui.min)) return say(`The table maximum is ${money(maxBet(ui.min))} a hand.`); if (a * h > G.bank) return say(`That needs ${money(a * h)}; you have ${money(G.bank)}.`);
    closePick(); bets(() => { if (a) { ui.n = h; ui.bets = [a, h === 2 ? a : ui.bets[1]] } else ui.bets = [0, 0] }); refresh(); P.clink(); say(a ? `${rowName(i)}: ${h === 2 ? 'two hands of ' : ''}${money(a)}` : `${rowName(i)}: sitting out`, 1300)
  }

  /* ---------- deviation charts to look up, laid out like the chart app: one grid per decision ---------- */
  const CORDER = ['hard', 'soft', 'hardDouble', 'softDouble', 'split', 'splitDAS', 'surrender', 'surrenderPair'];
  const CTITLE = { hard: 'Hard hit/stand', soft: 'Soft hit/stand', hardDouble: 'Hard double down', softDouble: 'Soft double down', split: 'Split (no DAS)', splitDAS: 'Split (DAS)', surrender: 'Surrender (non-pair)', surrenderPair: 'Surrender (pair)' };
  const CLEG = { // what each colour means: Y always, I index in the usual direction, L index the other way, N never
    hard: ['Hit', 'Hit < Value', 'Hit ≥ Value', 'Stand'], soft: ['Hit', 'Hit < Value', 'Hit ≥ Value', 'Stand'], hardDouble: ['Double', 'Double ≥ Value', 'Double < Value', 'No double'], softDouble: ['Double', 'Double ≥ Value', 'Double < Value', 'No double'],
    split: ['Split', 'Split ≥ Value', 'Split < Value', 'No split'], splitDAS: ['Split', 'Split ≥ Value', 'Split < Value', 'No split'], surrender: ['Surrender', 'Surrender ≥ Value', 'Surrender < Value', 'No surrender'], surrenderPair: ['Surrender', 'Surrender ≥ Value', 'Surrender < Value', 'No surrender']
  };
  const rowSort = (tb, k) => /^split|surrenderPair/.test(tb) ? (k[0] === 'A' ? -100 : k[0] === 'T' ? -50 : -+k[0]) : /^A\d$/.test(k) ? -+k[1] : -+k;
  let chartR = 'H17', swX = null;
  const openCharts = () => sheet('bjcharts', () => chartsDraw(G.rules.h17 ? 'H17' : 'S17'));
  function chartsDraw(R) { // both charts side by side in a strip that scrolls sideways, H17 then S17; the buttons scroll it too
    chartR = R; const e = $('bjcharts'), S = cs.sys, top = e.scrollTop, same = (a, b) => JSON.stringify(a) === JSON.stringify(b),
      sur = tb => /^surrender/.test(tb), col = (tb, c) => c === 'Y' ? (sur(tb) ? 'cN' : 'cY') : c === 'N' ? (sur(tb) ? 'cY' : 'cN') : (/^(hard|soft)$/.test(tb) ? c.lt : !c.lt) ? 'cI' : 'cL';
    const dot = (tb, cls, t) => `<span><i class="${cls}" style="background:${{ cY: '#17ee62', cN: '#ff2c2c', cI: '#5ccab5', cL: '#0e2f29;box-shadow:0 0 0 1px #5ccab588' }[cls]}"></i>${t}</span>`;
    const panel = R => { const C = S[R], other = R === 'H17' ? 'S17' : 'H17', O = S[other], df = (tb, k, j, c) => O && !same(c, O[tb] && O[tb][k] && O[tb][k][j]) ? ' df' : ''; if (!C) return `<div class="cp" data-p="${R}"><p>Your count has no ${R} chart.</p></div>`;
      let h = `<div class="cp" data-p="${R}"><h4 class="ct">${R === 'H17' ? 'Dealer hits soft 17' : 'Dealer stands on soft 17'}</h4>${O ? `<p class="note">Gold outline: different from ${other}.</p>` : ''}`;
      for (const tb of CORDER) {
        const T = C[tb]; if (!T || !Object.keys(T).length) continue; const L = CLEG[tb], keys = Object.keys(T).sort((a, b) => rowSort(tb, a) - rowSort(tb, b));
        const has = keys.some(k => T[k].some(c => typeof c === 'object' && col(tb, c) === 'cL')), legend = (sur(tb) ? [['cN', L[0]], ['cI', L[1]], ['cL', L[2]], ['cY', L[3]]] : [['cY', L[0]], ['cI', L[1]], ['cL', L[2]], ['cN', L[3]]]).filter(([c]) => c !== 'cL' || has);
        h += `<h4>${R} ${CTITLE[tb]}</h4><div class="lg">${legend.map(([c, t]) => dot(tb, c, t)).join('')}</div><div class="cg"><div></div>${DC.map(x => `<div class="hd">${x === '10' ? 'T' : x}</div>`).join('')}`;
        for (const k of keys) h += `<div class="rk">${/^split|surrenderPair/.test(tb) ? `${k[0]},${k[1]}` : k}</div>` + T[k].map((c, j) => `<div class="${col(tb, c)}${df(tb, k, j, c)}">${typeof c === 'object' ? c.n : ''}</div>`).join('');
        h += '</div>'
      } return h + '</div>' };
    let h = `<h3>Deviation charts</h3><div class="seg">${['H17', 'S17'].map(x => `<button data-r="${x}" aria-pressed="${x === R}"${S && !S[x] ? ' disabled' : ''}>${x}</button>`).join('')}</div>`;
    if (!S) h += '<p>No count loaded yet. Paste your count in Settings, Counting, and its charts show here.</p>';
    else h += `<p class="ins">${S.name} · Insurance at TC ${sg(S.ins[2])} or more with 2 decks, ${sg(S.ins[6])} or more with 6 or 8.${S.H17 && S.S17 ? ' Swipe sideways to slide between H17 and S17.' : ''}</p><div class="cw" id="bjcw">${panel('H17')}${panel('S17')}</div><p>Values are true counts. The split chart that applies follows the table’s DAS rule.</p>`;
    e.innerHTML = h; e.scrollTop = top; const w = $('bjcw'); if (!w) return;
    const go = (r, smooth) => w.scrollTo({ left: r === 'S17' ? w.clientWidth : 0, behavior: smooth ? 'smooth' : 'auto' }), mark = r => { chartR = r; e.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r)) };
    go(R, false); e.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { go(b.dataset.r, true); mark(b.dataset.r) });
    let st; w.addEventListener('scroll', () => { clearTimeout(st); st = setTimeout(() => mark(w.scrollLeft > w.clientWidth / 2 ? 'S17' : 'H17'), 60) }, { passive: true })
  }

  /* ---------- most frequent mistakes, from test-out mode across all shoes ---------- */
  const topMiss = () => Object.entries(cs.mist).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t);
  const missList = k => `<ol class="top">${topMiss().slice(0, k).map(([key, o]) => `<li data-mk="${esc(key)}"${o.b ? ' class="tap"' : ''}><b>×${o.n}</b><span>${esc(o.l)}</span><i>Last: ${esc(o.d || '')}${o.b ? ' · Tap to see the board' : ''}</i></li>`).join('')}</ol>`;
  const dtop = () => Object.entries(cs.dmist || {}).sort((a, b) => b[1].n - a[1].n || b[1].t - a[1].t);
  const missItems = () => { // index plays missed at the table (test-out) and in drills, most missed first, counted together
    const sc = new Map(), add = (o, n) => { const it = o.cell && CNT.cellItem(cs.sys, o.cell); if (!it) return; const id = [it.R, it.tb, it.k, it.j].join(' '), x = sc.get(id); if (x) x.n += n; else sc.set(id, { it, n }) };
    for (const [, o] of topMiss()) add(o, o.n); for (const [, o] of dtop()) add(o, o.n); return [...sc.values()].sort((a, b) => b.n - a.n).map(x => x.it)
  };
  function dtally(it) { // a wrong answer in the deviation drill, kept across sessions
    const key = [it.R, it.tb, it.k, it.j].join(' '), M = cs.dmist || (cs.dmist = {}), o = M[key] || (M[key] = { cell: { R: it.R, tb: it.tb, k: it.k, j: it.j }, n: 0 });
    o.n++; o.t = Date.now(); o.l = it.tb === 'ins' ? `Insurance (${it.R})` : `${it.R} ${CNT.NAMES[it.tb]}: ${it.k} vs ${DC[it.j] === '10' ? 'T' : DC[it.j]}`; csave()
  }
  const openMiss = () => sheet('bjmiss', missDraw);
  let missTab = null; const MTAB = { play: 'Playing', bet: 'Betting', rc: 'Counting' }, mkind = k => k.startsWith('bet ') ? 'bet' : k === 'rc' || k.startsWith('rc ') ? 'rc' : 'play';
  function missDraw() {
    const e = $('bjmiss'), T = topMiss(), by = { play: [], bet: [], rc: [] }; for (const x of T) by[mkind(x[0])].push(x);
    const sum = L => L.reduce((a, [, o]) => a + o.n, 0), tot = sum(T), k = missItems().length; if (!missTab || (!by[missTab].length && tot)) missTab = ['play', 'bet', 'rc'].find(t => by[t].length) || 'play';
    const L = by[missTab], list = L.length ? `<ol class="top">${L.slice(0, 40).map(([key, o]) => `<li data-mk="${esc(key)}"${o.b ? ' class="tap"' : ''}><b>×${o.n}</b><span>${esc(o.l)}</span><i>Last: ${esc(o.d || '')}${o.b ? ' · Tap to see the board' : ''}</i></li>`).join('')}</ol>` : `<p>No ${MTAB[missTab].toLowerCase()} mistakes yet.</p>`;
    e.innerHTML = `<h3>Most frequent mistakes</h3><div class="segs" role="tablist">${Object.keys(MTAB).map(t => `<button role="tab" data-mt="${t}" aria-pressed="${t === missTab}" aria-selected="${t === missTab}">${MTAB[t]} (${sum(by[t])})</button>`).join('')}</div><p>${tot ? `${tot} mistake${tot > 1 ? 's' : ''} in test-out and marathon, across every shoe, most frequent first.` : 'Nothing yet. Mistakes made in test-out and marathon are kept here across shoes, most frequent first.'}${missTab === 'bet' ? (cs.wong ? ' Wong-outs are graded: Settings, Counting.' : ' Wong-outs aren’t graded: where your spread says 0, sitting out or the minimum both count as right. Turn it on in Settings, Counting.') : ''}</p>${list}${missTab === 'play' && dtop().length ? `<h4>Missed in drills</h4><ol class="top">${dtop().slice(0, 20).map(([, o]) => `<li><b>×${o.n}</b><span>${esc(o.l)}</span></li>`).join('')}</ol>` : ''}<div class="two"><button class="wide" id="bjmdrill"${k ? '' : ' disabled'}>Drill these (${k} index play${k === 1 ? '' : 's'})</button><button class="wide" id="bjmclr"${L.length ? '' : ' disabled'}>Clear ${MTAB[missTab].toLowerCase()}</button></div><p>The drill takes every index play you’ve missed, at the table and in drills, most missed first.</p>`;
    e.querySelectorAll('[data-mt]').forEach(b => b.onclick = () => { missTab = b.dataset.mt; missDraw() });
    e.querySelectorAll('[data-mk]').forEach(li => li.onclick = () => { const o = cs.mist[li.dataset.mk]; if (o && o.b) board(o.b, o.d, openMiss) });
    $('bjmdrill').onclick = () => { if (idle()) devStart('miss') };
    $('bjmclr').onclick = function () { if (this.dataset.sure) { for (const [key] of L) delete cs.mist[key]; if (missTab === 'play') cs.dmist = {}; csave(); missDraw(); say(MTAB[missTab] + ' mistakes cleared') } else { this.dataset.sure = 1; this.textContent = 'Tap again to clear' } }
  }
  $('bs_wong').onchange = e => { cs.wong = e.target.value === '1'; csave() }; $('bs_charts').onclick = openCharts; $('bs_ev').onclick = () => openEV(); $('bs_mist').onclick = openMiss; $('bs_drmiss').onclick = () => { if (idle()) devStart('miss') };
  function segsDraw() {
    const on = new Set(cs.dr.seg && cs.dr.seg.length ? cs.dr.seg : ALLSEG), n = CNT.drillItems(cs.sys, $('bs_drr').value, [...on]).length;
    $('bs_segs').innerHTML = ALLSEG.map(g => `<button data-g="${g}" aria-pressed="${on.has(g)}">${CNT.SEGNAME[g]}</button>`).join('');
    $('bs_drn').textContent = cs.sys ? `${n} question${n === 1 ? '' : 's'} from the parts picked above. Tap a part to add or drop it.` : 'Load your count first; the drill uses your index plays.';
    $('bs_segs').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { const g = b.dataset.g; if (on.has(g)) { if (on.size === 1) return say('Keep at least one part'); on.delete(g) } else on.add(g); cs.dr.seg = ALLSEG.filter(x => on.has(x)); csave(); segsDraw() })
  }
  $('bs_drr').onchange = () => { cs.dr.R = $('bs_drr').value; csave(); segsDraw() };

  /* ---------- drills and count questions: the felt shows the question, the bottom rows become a keypad ---------- */
  let D = null; const mixed = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = BJ.secure(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a };
  const relayout = () => requestAnimationFrame(() => { if (measure()) { felt(); refresh() } });
  function startD(o) { D = { ans: '', stage: 'ask', i: -1, ...o }; $('bj').classList.toggle('drill', o.kind !== 'quiz'); for (const i of SHEETS) $(i).hidden = true; $('tabs').hidden = true; toggleBig(false); $('bjsay').classList.remove('on'); sig = ''; if (o.kind === 'quiz') { drawD(); controls() } else nextD(); relayout() }
  function endD() { D = null; $('bj').classList.remove('drill'); const e = $('bjdrill'); e.hidden = true; e.innerHTML = ''; sig = ''; relayout() }
  function devStart(src) { // src: 'miss' (index plays missed in test-out mode) or { which: H17, S17 or both, segs }
    if (!cs.sys) return say('Load your count in Settings first. The drill uses your index plays.', 3500); const L = src === 'miss' ? missItems() : CNT.drillItems(cs.sys, src.which, src.segs);
    if (!L.length) return say(src === 'miss' ? 'No missed index plays yet. They come from test-out mode.' : `Nothing to drill: your count has no ${src.which} index plays in those parts.`, 3500); startD({ kind: 'dev', src, q: mixed(L), pass: 1, miss: [], miss1: 0, total: L.length })
  }
  const deckStart = () => startD({ kind: 'deck', d: +cs.dr.d, e: cs.dr.e, n: +cs.dr.n, k: 0, good: 0 });
  function nextD() {
    D.ans = ''; D.stage = 'ask';
    if (D.kind === 'dev') {
      if (++D.i >= D.q.length) { if (D.pass === 1) D.miss1 = D.miss.length; if (!D.miss.length) D.stage = 'done'; else { D.q = mixed(D.miss); D.miss = []; D.i = 0; D.pass++; say(`Again: the ${D.q.length} you missed`, 2000) } }
      if (D.stage !== 'done') { D.cur = D.q[D.i]; D.hand = CNT.drillHand(D.cur, BJ.secure); D.ok = [D.cur.n] }
    } else if (++D.i >= D.n) D.stage = 'done'; else { const top = D.d * 4 - 1; let k; do k = 1 + BJ.secure(top); while (k === D.k); D.k = k; D.c = k * 13 + BJ.secure(13); D.ok = CNT.divisors(D.d, D.c, D.e === 'half' ? 'half' : 'quarter') } // anywhere within the quarter deck: read it as you would at the table
    sig = ''; drawD(); controls()
  }
  const cardEl = (c, w) => { const e = document.createElement('canvas'); e.width = 240; e.height = 336; e.getContext('2d').drawImage(face(c), 0, 0); e.className = 'dcard'; e.style.width = w + 'px'; return e };
  const shown = () => D.ans === '' ? '&nbsp;' : D.ans.replace('-', '−');
  function drawD() {
    const e = $('bjdrill'); e.hidden = false; e.className = D.kind === 'quiz' ? 'q' : ''; const box = `<u>${shown()}</u>`;
    if (D.kind === 'quiz') { e.innerHTML = `<div class="box">${D.stage === 'ask' ? `<b>What is the running count?</b><div>${box}</div>` : `<b class="bad">Wrong</b><p>The running count is <strong>${sg(D.rc)}</strong>. You said ${sg(+D.ans)}.</p>`}</div>`; return }
    if (D.stage === 'done') { e.innerHTML = D.kind === 'dev' ? `<div class="box"><b class="good">All ${D.total} right${D.src === 'miss' ? ', your most missed' : ''}</b><p>${D.miss1 ? `You missed ${D.miss1} on the first pass and redid them until each was right.` : 'Every one right on the first pass.'}</p></div>` : `<div class="box"><b>${D.good} of ${D.n} right</b><p>${D.d}-deck shoe, ${D.e === 'half' ? 'half' : 'quarter'}-deck estimates.</p></div>`; return }
    const fb = D.stage === 'right' ? '<p class="good">Right</p>' : D.stage === 'wrong' ? `<p class="bad">${D.kind === 'dev' ? `Not quite: ${CNT.drillVerb(D.cur)} at TC ${CNT.drillOp(D.cur)} ${sg(D.cur.n)}` : `Not quite: ${D.ok.join(' or ')} ${D.ok[0] === 1 && D.ok.length < 2 ? 'deck' : 'decks'} left`}</p>` : '';
    if (D.kind === 'deck') { const w = Math.min(W * .5, H * .34); e.innerHTML = `<small>${D.i + 1} of ${D.n} · ${D.d}-deck shoe · ${D.e === 'half' ? 'half' : 'quarter'} decks</small><canvas class="tr" style="width:${w}px"></canvas><div class="q1"><b>Decks left?</b>${box}</div>${fb}`; trayPaint(e.querySelector('canvas'), D.c); return }
    const it = D.cur, w = Math.min(84, W * .2, H * .14);
    e.innerHTML = `<small>${D.pass > 1 ? 'Redo · ' : ''}${D.i + 1} of ${D.q.length} · ${it.R} · ${CNT.NAMES[it.tb]}${it.tb === 'ins' ? `, ${it.k} decks` : ''}</small><div class="row dh"></div><span class="vs">vs</span><div class="row ph"></div><div class="q1"><b>${CNT.drillVerb(it)}: TC ${CNT.drillOp(it) === '<' ? '&lt;' : '≥'}</b>${box}</div>${fb}`;
    e.querySelector('.dh').append(cardEl(D.hand.up, w)); for (const c of D.hand.cards) e.querySelector('.ph').append(cardEl(c, w))
  }
  function drillCtl() {
    const st = D.stage, K = (k, t, cls = '') => `<button data-k="${k}" class="${cls}"${st !== 'ask' && /^[\d.]|del|neg|clr|check/.test(k) ? ' disabled' : ''}>${t}</button>`, six = 'repeat(6,1fr)';
    const a = [1, 2, 3, 4, 5, 6].map(k => K(k, k)).join(''), b = [7, 8, 9, 0].map(k => K(k, k)).join('') + K('.', '.') + K('del', '⌫', '');
    const [gc, c] = st === 'done' ? ['1fr', K('again', 'Again', 'go')] : st === 'wrong' ? D.kind === 'quiz' ? D.mid ? ['1fr', K('keep', 'Keep playing', 'go')] : ['1fr 1fr', K('keep', 'Keep playing', 'go') + K('reshuf', 'Reshuffle, start over')] : ['1fr', K('next', 'Next', 'go')] : ['1fr 2fr 1fr', K('neg', '+/−') + K('check', 'Check', 'go') + K('clr', 'Clear')];
    const k = a + b + c; if (k !== sig) { sig = k; const A = $('bja'), Bb = $('bjb'), C = $('bjc'); A.className = Bb.className = C.className = 'bjr kp'; A.style.gridTemplateColumns = Bb.style.gridTemplateColumns = six; C.style.gridTemplateColumns = gc; A.innerHTML = a; Bb.innerHTML = b; C.innerHTML = c; C.hidden = false } hud()
  }
  function key(k) {
    if (!D) return; if (k === 'next') return nextD(); if (k === 'again') return D.kind === 'dev' ? devStart(D.src) : deckStart();
    if (k === 'keep' || k === 'reshuf') { const f = D.done; endD(); f(k === 'reshuf'); return }
    if (D.stage !== 'ask') return; if (k === 'check') return checkD();
    if (k === 'clr') D.ans = ''; else if (k === 'del') D.ans = D.ans.slice(0, -1); else if (k === 'neg') D.ans = D.ans[0] === '-' ? D.ans.slice(1) : '-' + D.ans;
    else if (k === '.') { if (!D.ans.includes('.')) D.ans += /\d$/.test(D.ans) ? '.' : '0.' } else if (D.ans.replace(/\D/g, '').length < 4) D.ans += k; drawD()
  }
  function checkD() {
    if (!/\d/.test(D.ans)) return; const x = +D.ans;
    if (D.kind === 'quiz' && ui.mar) { const q = LG().q; if (x === D.rc) q.right++; else { q.miss.push({ r: LG().r, said: x, was: D.rc }); tally({ key: 'rc', label: 'Running count questions' }, `You said ${sg(x)}; it was ${sg(D.rc)}.`) } const f = D.done; endD(); say('Noted', 900); return f(false) } // marathon: no right or wrong until the end
    if (D.kind === 'quiz') { const q = LG().q; if (x === D.rc) { q.right++; const f = D.done; endD(); say(`Right, ${sg(x)}`, 1300); f(false) } else { q.miss.push({ r: LG().r, said: x, was: D.rc }); if (cs.test) tally({ key: 'rc', label: 'Running count questions' }, `You said ${sg(x)}; it was ${sg(D.rc)}.`); D.stage = 'wrong'; drawD(); controls() } return }
    const ok = D.ok.some(v => Math.abs(v - x) < 1e-9); D.stage = ok ? 'right' : 'wrong'; if (ok) D.good = (D.good || 0) + 1; else if (D.kind === 'dev') { D.miss.push(D.cur); dtally(D.cur) } drawD(); controls();
    if (ok) { const me = D; setTimeout(() => { if (D === me && me.stage === 'right') nextD() }, 650) }
  }
  const idle = () => { if (busy || G.phase !== 'bet') { say('Finish this round first'); return false } return true };
  $('bs_drgo').onclick = () => { cs.dr.R = $('bs_drr').value; csave(); if (idle()) devStart({ which: cs.dr.R, segs: cs.dr.seg }) };
  $('bs_dego').onclick = () => { cs.dr.d = +$('bs_ded').value; cs.dr.e = $('bs_dee').value; cs.dr.n = +$('bs_den').value; csave(); if (idle()) deckStart() };

  /* ---------- start ---------- */
  function load(d) {
    try { d = d || JSON.parse(localStorage.getItem(KEY)) } catch (e) { } const ok = d && d.G && Array.isArray(d.G.shoe) && d.G.rules; if (ok) { ui = { ...ui, ...d.ui, st: { ...ST(), ...(d.ui && d.ui.st) } }; G = d.G; G.rules = { ...BJ.RULES, ...G.rules }; G.ev = []; pend = d.pend || null; if (!DEN.includes(ui.chip)) ui.chip = 25; if (!(ui.speed >= 1)) ui.speed = 1; if (ui.speed > 1.5) ui.speed = 1.5; if (!Array.isArray(ui.paid)) ui.paid = [0, 0] } else { G = BJ.create({}, ui.bank); G.ev = [] } BJ.secure(2);
    BJ.weigh(c => CNT.tag(sys(), c)); if (G.phase === 'done' && !G.plan) { BJ.collect(G); if (G.cut) { BJ.shuffle(G); G.ev = []; ui.log = null } } if (pend && G.phase === 'bet') { G.rules = pend; pend = null; BJ.shuffle(G); G.ev = []; ui.log = null } document.documentElement.style.setProperty('--t', .3 / ui.speed + 's')
  }
  const resize = () => { if (measure()) { felt(); refresh() } };
  function open() { if (!G) { load(window.BJ_SAVED); view() } tlabel(); marLabel(); casLabel(); $('bjcnt').setAttribute('aria-pressed', cs.pill); resize() }
  let rt; new ResizeObserver(() => { if (G && document.body.classList.contains('bj') && !busy) { clearTimeout(rt); rt = setTimeout(resize, 30) } else if (G) measure() }).observe($('bjt'));
  (document.fonts ? Promise.all(['700 78px Barlow', '700 104px Besley', '600 16px Barlow'].map(f => document.fonts.load(f))) : Promise.resolve()).then(() => { for (const k in faces) delete faces[k]; if (G && document.body.classList.contains('bj') && !busy) { view(); resize() } }).catch(() => { });
  



  /* ---------- casino mode: other players dealt from the shoe, count checks in the middle of a round, interruptions, a decision clock ---------- */
  cs.cas = { on: false, opp: 3, check: 1, dist: 1, clock: 0, ...(cs.cas || {}) };
  const midQuiz = () => new Promise(done => { const q = LG().q; q.asked++; startD({ kind: 'quiz', rc: visRC(), mid: true, done }) });
  const DIST = [
    ['Cocktail server', 'Can I get you something to drink?', ['Water, thanks', 'Coffee', 'I’m good']],
    ['Pit boss', 'How are we doing tonight? Do you have a players card?', ['Not yet', 'Here you go']],
    ['Player next to you', 'Would you hit a 12 against a 3?', ['Hit', 'Stand']],
    ['Player next to you', 'Is this table always this cold?', ['Seems like it', 'It comes and goes']],
    ['Dealer', 'Where are you from?', ['Texas', 'Just visiting']],
    ['Pit boss', 'Want me to rate you? What’s your average bet?', ['About the minimum', 'Don’t worry about it']],
    ['Player next to you', 'What’s the minimum here, ten?', ['Yes', 'Check the sign']],
    ['Dealer', 'Want me to color you up?', ['Not yet', 'Sure']],
    ['Phone', 'A text: “Dinner at 9?”', ['Reply later', 'Thumbs up']],
    ['Cocktail server', 'Last call for a while, anything?', ['No thanks', 'Water']],
  ];
  const distract = () => new Promise(done => { const [who, what, a] = DIST[BJ.secure(DIST.length)], e = $('bjdist'); e.innerHTML = `<b>${who}</b>${what}<div>${a.map(t => `<button>${t}</button>`).join('')}</div>`; e.hidden = false; P.clink && 0; e.querySelectorAll('button').forEach(b => b.onclick = () => { e.hidden = true; done() }) });
  let clk = null; const clockStop = () => { if (clk) { clearTimeout(clk.t); clk = null } const e = $('bjclk'); e.hidden = true; e.classList.remove('late') };
  function clockGo() { // the dealer waits only so long: a bar runs out over the seconds set, then a nudge; a slow decision is noted, never played for you
    clockStop(); if (!cs.cas.on || !cs.cas.clock || D || !(G.phase === 'play' || G.phase === 'ins')) return; const ms = cs.cas.clock * 1000, e = $('bjclk'), i = e.firstChild; e.hidden = false;
    i.style.transition = 'none'; i.style.transform = 'scaleX(1)'; i.getBoundingClientRect(); i.style.transition = `transform ${ms}ms linear`; i.style.transform = 'scaleX(0)';
    clk = { t: setTimeout(() => { e.classList.add('late'); LG().slow = (LG().slow || 0) + 1; say(['Dealer: “Your call?”', 'Dealer: “Sir?”', 'Dealer: “What would you like?”'][BJ.secure(3)], 1800) }, ms) }
  }
  const casLabel = () => { const b = document.getElementById('t9'); if (b) b.innerHTML = `Casino mode<small>${cs.cas.on ? 'On' : 'Off'}</small>` };
  const openCas = () => sheet('bjcas', casDraw);
  function casDraw() {
    const e = $('bjcas'), c = cs.cas, opt = (v, L) => L.map(([k, t]) => `<option value="${k}"${+k === +v ? ' selected' : ''}>${t}</option>`).join('');
    e.innerHTML = `<h3>Casino mode</h3><button class="wide ${c.on ? '' : 'go'}" id="cs_on">${c.on ? 'Turn casino mode off' : 'Turn casino mode on'}</button><div class="g" style="margin-top:12px"><label>Other players<select id="cs_opp">${opt(c.opp, [1, 2, 3, 4, 5, 6].map(n => [n, n + '']))}</select></label><label>Count checks mid-round<select id="cs_check">${opt(c.check, [[0, 'Off'], [1, 'Sometimes'], [2, 'Often']])}</select></label><label>Interruptions<select id="cs_dist">${opt(c.dist, [[0, 'Off'], [1, 'Some'], [2, 'Lots']])}</select></label><label>Decision clock<select id="cs_clock">${opt(c.clock, [[0, 'Off'], [8, '8 seconds'], [5, '5 seconds'], [3, '3 seconds']])}</select></label></div>
<p>Other players sit at first base, get their cards from the same shoe and play basic strategy before you, so there are more cards to count and fewer rounds a shoe. Count checks can come right after the deal, with cards on the table: count what you can see. Interruptions come between rounds, and a count question sometimes follows. The decision clock runs while it’s your turn; running out only nudges you and is noted. Works with test-out and marathon: their grading applies.</p>`;
    $('cs_on').onclick = () => { c.on = !c.on; csave(); casLabel(); clockStop(); casDraw(); say(c.on ? 'Casino mode on from the next deal' : 'Casino mode off', 2200) };
    for (const k of ['opp', 'check', 'dist', 'clock']) $('cs_' + k).onchange = x => { c[k] = +x.target.value; csave() }
  }
  /* ---------- marathon: a set of double-deck and six-deck shoes back to back; count checks as in test-out, nothing marked right or wrong until the end ---------- */
  cs.mar = { dd: 2, six: 2, pdd: 1.5, psix: 4.5, ord: 'dd', ...(cs.mar || {}) }; let marRep = null;
  const marPlan = () => { const m = cs.mar, a = Array(m.dd).fill({ d: 2, pen: m.pdd }), b = Array(m.six).fill({ d: 6, pen: m.psix }); let L = m.ord === 'six' ? [...b, ...a] : [...a, ...b]; if (m.ord === 'mix') for (let i = L.length - 1; i > 0; i--) { const j = BJ.secure(i + 1), x = L[i]; L[i] = L[j]; L[j] = x } return L };
  const shoeName = d => d === 2 ? 'double deck' : d + ' decks';
  const marLabel = () => { const b = document.getElementById('t8'); if (b) b.innerHTML = `Marathon<small>${ui.mar ? `${ui.mar.i + 1} of ${ui.mar.plan.length}` : 'Off'}</small>` };
  const openMar = () => sheet('bjmar', marDraw);
  function marDraw() {
    const e = $('bjmar'), m = cs.mar, A = ui.mar, n = A ? A.plan.length : m.dd + m.six, opt = (v, L) => L.map(([k, t]) => `<option value="${k}"${+k === +v ? ' selected' : ''}>${t}</option>`).join(''), N = [...Array(11).keys()].map(i => [i, i + '']);
    if (A) { const done = A.shoes.reduce((a, x) => a + x.r, 0) + (ui.log ? ui.log.r : 0), sh = A.plan[A.i];
      e.innerHTML = `<h3>Marathon</h3><div class="t"><div><b>${A.i + 1} of ${A.plan.length}</b>shoe, ${shoeName(sh.d)}</div><div><b>${done}</b>rounds so far</div><div><b>${Math.round((Date.now() - A.t0) / 60000)} min</b>at the table</div><div><b>${A.plan.slice(A.i + 1).map(x => x.d === 2 ? 'DD' : '6D').join(' ') || '–'}</b>still to come</div></div><button class="wide" id="mr_end">End now and see the report</button><p>Nothing is marked right or wrong until the last shoe ends. The count display is off. Tap Menu to go back to the table.</p>`;
      $('mr_end').onclick = function () { if (busy || G.phase !== 'bet') return say('Finish this round first'); if (!this.dataset.sure) { this.dataset.sure = 1; this.textContent = 'Tap again to end the marathon'; return } marEnd(true) } }
    else {
      e.innerHTML = `<h3>Marathon</h3><div class="g"><label>Double-deck shoes<select id="mr_dd">${opt(m.dd, N)}</select></label><label>Six-deck shoes<select id="mr_six">${opt(m.six, N)}</select></label><label>Double deck: dealt<select id="mr_pdd">${opt(m.pdd, [[1, '1 deck'], [1.25, '1¼ decks'], [1.5, '1½ decks'], [1.75, '1¾ decks']])}</select></label><label>Six deck: dealt<select id="mr_psix">${opt(m.psix, [[4, '4 decks'], [4.5, '4½ decks'], [5, '5 decks'], [5.5, '5½ decks']])}</select></label><label class="full">Order<select id="mr_ord">${[['dd', 'Double decks first'], ['six', 'Six decks first'], ['mix', 'Shuffled']].map(([k, t]) => `<option value="${k}"${k === m.ord ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div><button class="wide go" id="mr_go"${n ? '' : ' disabled'}>Start ${n} shoe${n === 1 ? '' : 's'}</button>${ui.marLast ? '<button class="wide" id="mr_last">Last marathon report</button>' : ''}<p>Shoes run back to back with the table’s other rules. Count checks come at random points in each shoe, as in test-out, and bets, plays and insurance are checked as you go, but nothing tells you whether you were right until the last shoe ends: then one report covers the whole session. The count display is off. Mistakes also go into Most frequent mistakes.</p>`;
      for (const [id, k] of [['mr_dd', 'dd'], ['mr_six', 'six'], ['mr_pdd', 'pdd'], ['mr_psix', 'psix']]) $(id).onchange = x => { m[k] = +x.target.value; csave(); marDraw() };
      $('mr_ord').onchange = x => { m.ord = x.target.value; csave() }; $('mr_go').onclick = marStart; const l = $('mr_last'); if (l) l.onclick = () => marShow(ui.marLast) }
  }
  function marStart() {
    if (busy || G.phase !== 'bet') return say('Finish this round first'); const plan = marPlan(); if (!plan.length) return;
    ui.mar = { plan, i: 0, shoes: [], rules0: { ...want() }, t0: Date.now() }; ui.log = null; pend = null; G.rules = { ...G.rules, decks: plan[0].d, pen: plan[0].pen, bias: 0 }; BJ.shuffle(G); G.ev = [];
    for (const i of SHEETS) $(i).hidden = true; felt(); tray(); pill(); marLabel(); save(); refresh(); say(`Marathon: shoe 1 of ${plan.length}, ${shoeName(plan[0].d)}`, 3000); shuffled()
  }
  function marShoe(L) { // a shoe ended in a marathon: keep its log, set up the next shoe (the caller shuffles), or finish
    const A = ui.mar; if (L && L.r) A.shoes.push({ ...L, d: G.rules.decks }); A.i++;
    if (A.i < A.plan.length) { const x = A.plan[A.i]; G.rules = { ...G.rules, decks: x.d, pen: x.pen, bias: 0 }; marLabel(); save(); return `Shoe ${A.i + 1} of ${A.plan.length}, ${shoeName(x.d)}` }
    G.rules = { ...A.rules0 }; marRep = marReport(A); ui.marLast = marRep; ui.mar = null; marLabel(); save(); return 'Marathon done'
  }
  function marEnd() { const L = ui.log; ui.log = null; const A = ui.mar; if (L && L.r) A.shoes.push({ ...L, d: G.rules.decks }); A.early = true; G.rules = { ...A.rules0 }; const r = marReport(A); ui.marLast = r; ui.mar = null; BJ.shuffle(G); G.ev = []; felt(); tray(); marLabel(); save(); refresh(); shuffled(); marShow(r) }
  const marReport = A => ({ when: Date.now(), min: Math.round((Date.now() - A.t0) / 60000), planned: A.plan.length, early: !!A.early, name: sys().name, shoes: A.shoes.map(L => ({ d: L.d, r: L.r, bets: L.bets, plays: L.plays, q: { asked: L.q.asked, right: L.q.right, miss: L.q.miss }, m: L.m, errs: L.errs || 0, caught: L.caught || 0, slow: L.slow || 0 })) });
  function marShow(R) {
    const e = $('bjrev'), S = R.shoes, all = [], pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
    S.forEach((x, i) => { for (const o of x.m) all.push({ ...o, s: i + 1 }); for (const o of x.q.miss) all.push({ k: 'rc', r: o.r, s: i + 1, t: `You said ${sg(o.said)}; it was ${sg(o.was)}.` }) });
    const rounds = S.reduce((a, x) => a + x.r, 0), asked = S.reduce((a, x) => a + x.q.asked, 0), right = S.reduce((a, x) => a + x.q.right, 0), n = all.length, cnt = (x, k) => x.m.filter(o => o.k === k).length;
    const half = h => { const L = h ? S.slice(Math.ceil(S.length / 2)) : S.slice(0, Math.ceil(S.length / 2)), r = L.reduce((a, x) => a + x.r, 0), mm = L.reduce((a, x) => a + x.m.length, 0), qa = L.reduce((a, x) => a + x.q.asked, 0), qr = L.reduce((a, x) => a + x.q.right, 0); return { r, per: r ? mm / r * 100 : 0, c: pc(qr, qa) } };
    const h1 = half(0), h2 = half(1); revM = all;
    const list = (k, t) => { const x = all.filter(o => o.k === k); return x.length ? `<h4>${t} (${x.length})</h4><ol>${x.map(o => `<li data-mi="${all.indexOf(o)}"${o.b ? ' class="tap"' : ''}><i>Shoe ${o.s}, round ${o.r}${o.b ? ' · tap to see the board' : ''}</i>${o.t}</li>`).join('')}</ol>` : '' };
    e.innerHTML = `<h3>Marathon report</h3><div class="big ${n ? 'r1' : 'g1'}">${n ? `${n} mistake${n > 1 ? 's' : ''}` : 'Clean marathon'}</div><p>${S.length} of ${R.planned} shoe${R.planned > 1 ? 's' : ''}${R.early ? ', ended early' : ''} · ${rounds} rounds · ${R.min} min · checked against ${esc(R.name)}</p>
<div class="t"><div><b>${pc(right, asked)}</b>count checks right, ${right} of ${asked}</div><div><b>${rounds ? (all.filter(o => o.k !== 'rc').length / rounds * 100).toFixed(1) : '–'}</b>bet and play mistakes per 100 rounds</div>${S.length > 1 ? `<div><b>${h1.c} → ${h2.c}</b>count right, first half to second</div><div><b>${h1.per.toFixed(1)} → ${h2.per.toFixed(1)}</b>mistakes per 100 rounds, first half to second</div>` : ''}</div>
<table class="ms"><tr><th>#</th><th>Shoe</th><th>Rounds</th><th>Count</th><th>Bets</th><th>Plays</th><th>Ins</th></tr>${S.map((x, i) => `<tr><td>${i + 1}</td><td>${x.d === 2 ? 'DD' : x.d + 'D'}</td><td>${x.r}</td><td class="${x.q.miss.length ? 'r1' : x.q.asked ? 'g1' : ''}">${x.q.asked ? `${x.q.right}/${x.q.asked}` : '–'}</td><td class="${cnt(x, 'bet') ? 'r1' : ''}">${cnt(x, 'bet')}</td><td class="${cnt(x, 'play') ? 'r1' : ''}">${cnt(x, 'play')}</td><td class="${cnt(x, 'ins') ? 'r1' : ''}">${cnt(x, 'ins')}</td></tr>`).join('')}</table>
${list('rc', 'Running count misses')}${list('bet', 'Bets')}${list('ins', 'Insurance')}${list('play', 'Plays')}${list('err', 'Dealer mistakes')}${topMiss().length ? `<div class="two"><button class="wide" id="rv_drill">Drill my most missed</button><button class="wide" id="rv_all">All mistakes</button></div>` : ''}<p>Tap Menu to close. The last report stays in Menu, Marathon.</p>`;
    for (const i of SHEETS) $(i).hidden = true; closePick(); e.hidden = false; e.scrollTop = 0; const d1 = $('rv_drill'); if (d1) { d1.onclick = () => { if (idle()) devStart('miss') }; $('rv_all').onclick = openMiss }
  }
  /* ---------- EV sim: a game's win rate on the phone, with your own count, indices, spread and deck reading ----------
     Reported the way CVCX does: average bet over every round (sat-out rounds at $0), win and SD per round and per hour, DI, SCORE, N0 in rounds, RoR. */
  const RPH = [0, 200, 140, 110, 90, 75, 65, 60], EVK = 'three-point-ev-1';
  let ev = { decks: 6, h17: 1, das: 1, ls: 1, rsa: 0, bj: 1.5, cut: 78, players: 3, rph: 100, bank: 10000, wong: 0, size: 50e6, runs: [], tcOpen: 1 }, evRun = null, evLast = null;
  try { const o = JSON.parse(localStorage.getItem(EVK)); if (o) { ev = { ...ev, ...o }; if (o.players == null && o.others != null) ev.players = Math.min(7, o.others + 1); if (o.cut == null && o.pen != null) ev.cut = Math.round((ev.decks - o.pen) * 52); delete ev.others; delete ev.pen } } catch (e) { }
  const evSave = () => { try { localStorage.setItem(EVK, JSON.stringify(ev)) } catch (e) { } };
  const evPen = () => ev.decks - ev.cut / 52, cutMax = () => ev.decks * 26, cutMin = () => 8;
  const evTable = () => { const r = want(); Object.assign(ev, { decks: r.decks, h17: r.h17 ? 1 : 0, das: r.das ? 1 : 0, ls: r.ls ? 1 : 0, rsa: r.rsa ? 1 : 0, cut: Math.round((r.decks - r.pen) * 52) }) };
  const evSp = () => { const d = ev.decks > 2 ? 6 : 2, sp = cs.spread[d], v = sp.filter(x => x !== '').map(x => x === 'min' ? ui.min : +x).filter(x => x > 0); return { d, sp, hs: cs.hands[d], set: v.length > 0, lo: v.length ? Math.min(...v) : ui.min, hi: v.length ? Math.max(...v) : ui.min, wong: sp.some(x => x === 0) } };
  const evSys = () => ev.sys !== 'hilo' && cs.sys ? cs.sys : null;
  const evName = () => { const S = evSys(); return S ? esc(S.name) : 'Hi-Lo, basic strategy' };
  const EST = { auto: 'half deck on 6 and 8, quarter on 2', half: 'half deck', quarter: 'quarter deck' }, RND = { whole: 'whole, truncated', trunc: 'half, truncated', floor: 'half, floored' };
  const pct = (x, d = 2) => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d) + '%';
  const usd = x => (x < 0 ? '−' : '') + (Math.abs(x) < 20 ? '$' + Math.abs(x).toFixed(2) : money(Math.round(Math.abs(x))));
  const penTxt = () => `${+evPen().toFixed(2)} of ${ev.decks} dealt, ${Math.round(evPen() / ev.decks * 100)}%`;
  const evDesc = () => `${ev.decks}D ${ev.h17 ? 'H17' : 'S17'}${ev.das ? ' DAS' : ''}${ev.ls ? ' LS' : ''}${ev.rsa ? ' RSA' : ''}${ev.bj === 1.2 ? ' 6:5' : ''}${(ev.pk ?? 1) ? '' : ' no peek on 10'}, ${ev.cut} cards cut (${+evPen().toFixed(2)}/${ev.decks}), ${ev.players} player${ev.players > 1 ? 's' : ''}`;
  const openEV = () => sheet('bjev', () => { if (!ev.init) { evTable(); ev.init = 1; evSave() } evDraw() }); // your last settings stay; the table's rules only on first use or when asked
  const evInfo = () => { const sp = evSp(); return `${evName()}${evSys() ? ': its tags, every index on its charts and its insurance index' : ''} · divisor ${EST[cs.est] || cs.est} · true count ${RND[cs.rnd] || cs.rnd}. ${sp.set ? `Your ${sp.d}-deck spread, ${money(sp.lo)} to ${money(sp.hi)}, table minimum ${money(ui.min)}${sp.wong ? '' : '; it has no 0 rows, so wonging out changes nothing'}.` : `No ${sp.d}-deck spread is set, so this flat-bets the ${money(ui.min)} minimum.`} Change these in Settings.` };
  function evDraw() {
    const e = $('bjev'), top = e.scrollTop, dis = evRun ? ' disabled' : '';
    const sel = (id, l, v, opts) => `<label>${l}<select id="${id}"${dis}>${opts.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    e.innerHTML = `<h3>EV sim</h3><div class="g">${sel('ev_sys', 'Count', cs.sys && ev.sys !== 'hilo' ? 'mine' : 'hilo', [...(cs.sys ? [['mine', esc(cs.sys.name) + ', your indices']] : []), ['hilo', 'Hi-Lo, basic strategy']]).replace('<label>', '<label class="full">')}</div>${cs.sys ? '' : '<p><b>No count loaded here, so this runs Hi-Lo.</b> Paste your count in Settings, Counting, and it shows up in this list.</p>'}<div class="run"><button class="wide go" id="ev_go">${evRun ? 'Stop' : 'Run the sim'}</button><button class="wide" id="ev_save"${evLast && evLast.s && !evRun ? '' : ' disabled'}>Keep this result</button></div><div class="bar"><i id="ev_bar"></i></div><div id="ev_out"></div><h3>Game</h3><div class="g">${sel('ev_decks', 'Shoe', ev.decks, [[2, '2 decks'], [6, '6 decks'], [8, '8 decks']])}${sel('ev_h17', 'Dealer on soft 17', ev.h17, [[1, 'Hits'], [0, 'Stands']])}${sel('ev_das', 'Double after split', ev.das, [[1, 'On'], [0, 'Off']])}${sel('ev_ls', 'Late surrender', ev.ls, [[1, 'On'], [0, 'Off']])}${sel('ev_rsa', 'Resplit aces', ev.rsa, [[0, 'No'], [1, 'Yes']])}${sel('ev_bj', 'Blackjack pays', ev.bj, [[1.5, '3 to 2'], [1.2, '6 to 5']])}${sel('ev_pk', 'Dealer peeks on a ten', ev.pk ?? 1, [[1, 'Yes'], [0, 'No: lose doubles and splits to a blackjack']])}
<label>Cards behind the cut<input id="ev_cut" type="number" inputmode="numeric" min="${cutMin()}" max="${cutMax()}" value="${ev.cut}"${dis}><small id="ev_pen" style="display:block;font-weight:500;color:#d9c9a8;margin-top:4px">${penTxt()}</small></label>${sel('ev_pl', 'Players, you included', ev.players, [1, 2, 3, 4, 5, 6, 7].map(n => [n, n === 1 ? '1, heads up' : n + '']))}
<label>Rounds an hour<input id="ev_rph" type="number" inputmode="numeric" min="10" max="400" value="${ev.rph}"${dis}></label><label>Bankroll<input id="ev_bank" type="number" inputmode="numeric" min="0" value="${ev.bank}"${dis}></label>${sel('ev_wong', 'Spread says 0', ev.wong, [[1, 'Sit out'], [0, 'Bet the min']])}${sel('ev_seat', 'Sitting out', ev.seat ?? 1, [[1, 'Seat still dealt (CVCX)'], [0, 'Seat empty']])}${sel('ev_size', 'Rounds to run', ev.size, [[10e6, '10 million'], [50e6, '50 million'], [200e6, '200 million'], [500e6, '500 million']])}</div>
<p id="ev_info">${evInfo()}</p>
<div class="two"><button class="wide" id="ev_tbl"${dis}>Use this table’s rules</button><button class="wide" id="ev_sp"${dis}>Edit the spread</button></div>
${ev.runs.length ? `<h3>Kept results</h3><ol class="runs">${ev.runs.map((r, i) => `<li data-ri="${i}"><span>${esc(r.d)}</span><b class="${r.h >= 0 ? 'g1' : 'r1'}">${usd(r.h)}/hr</b><i>± ${usd(r.hs)} · edge ${pct(r.e)} · SCORE ${Math.round(r.sc)} · N0 ${isFinite(r.n0) ? Math.round(r.n0).toLocaleString() + ' hr' : '–'} · ${r.c}</i></li>`).join('')}</ol><button class="wide" id="ev_clr">Clear kept results</button>` : ''}
<p>Every round is dealt from a shuffled shoe to the cut card: your bet from your spread at the true count you’d see, your index plays and insurance, dealer peek, splits to 4 hands, the other players playing basic strategy and using up cards. Figures follow CVCX: average bet and win per round count every round, sat-out rounds at $0. The ± is one standard error; it shrinks the longer it runs.</p>`;
    e.scrollTop = top; requestAnimationFrame(() => { e.scrollTop = top });
    // changes update only what depends on them, so the sheet never jumps
    const info = () => { const x = $('ev_info'); if (x) x.innerHTML = evInfo() }, penShow = () => { const x = $('ev_pen'); if (x) x.textContent = penTxt() };
    const num = (id, k, lo, hi, after) => { const x = $(id); if (!x) return; const take = fix => { const v = Math.round(+x.value); if (x.value !== '' && v >= lo() && v <= hi()) { ev[k] = v; evSave(); if (after) after() } else if (fix) x.value = ev[k] }; x.oninput = () => take(false); x.onchange = () => take(true) };
    const pick = (id, k, after) => { const x = $(id); if (x) x.onchange = () => { ev[k] = Number(x.value); evSave(); if (after) after() } };
    { const x = $('ev_sys'); if (x) x.onchange = () => { ev.sys = x.value; evSave(); info() } }
    pick('ev_decks', 'decks', () => { ev.cut = ev.decks > 2 ? Math.round(ev.decks * 52 * .25) : 26; const c = $('ev_cut'); c.value = ev.cut; c.max = cutMax(); evSave(); penShow(); info() });
    for (const k of ['h17', 'das', 'ls', 'rsa', 'bj', 'wong', 'size', 'seat', 'pk']) pick('ev_' + k, k);
    pick('ev_pl', 'players', () => { ev.rph = RPH[ev.players]; $('ev_rph').value = ev.rph; evSave() });
    num('ev_cut', 'cut', cutMin, cutMax, penShow); num('ev_rph', 'rph', () => 10, () => 400); num('ev_bank', 'bank', () => 0, () => 1e9);
    $('ev_tbl').onclick = () => { evTable(); evSave(); evDraw() }; $('ev_sp').onclick = () => sheet('bjspread', () => spreadDraw(ev.decks > 2 ? 6 : 2));
    $('ev_go').onclick = () => evRun ? evRun.stop() : evGo(); $('ev_save').onclick = evKeep; const c = $('ev_clr'); if (c) c.onclick = () => { ev.runs = []; evSave(); evDraw() };
    if (evLast && evLast.s) evShow(evLast.s, evLast.t, !evRun)
  }
  function evGo() {
    if (typeof Worker === 'undefined' || typeof EVSIM === 'undefined') return say('This browser can’t run the sim.', 3000);
    const sp = evSp(), o = { S: evSys(), R: { decks: ev.decks, h17: ev.h17, das: ev.das, ls: ev.ls, rsa: ev.rsa, pen: evPen() }, bj: ev.bj, spread: sp.sp, hands: sp.hs, min: ui.min, est: cs.est, mode: cs.rnd, others: ev.players - 1, wongOut: !!ev.wong, seat: (ev.seat ?? 1) === 1, peek10: (ev.pk ?? 1) === 1 };
    evLast = { s: null, t: null, c: `${evDesc()} · ${sp.set ? money(sp.lo) + '–' + money(sp.hi) : 'flat ' + money(ui.min)} · ${evSys() ? 'your count' : 'Hi-Lo'}` };
    evRun = EVSIM.start(o, { rounds: ev.size, perHour: ev.rph, bank: ev.bank }, (s, done, t) => { if (s) { evLast.s = s; evLast.t = t } if (done) { evRun = null; if (!$('bjev').hidden) evDraw(); else if (s) say(`EV sim done: ${usd(s.perHour)} an hour`, 3000); return } if (!$('bjev').hidden) evShow(s, t, false) });
    evDraw()
  }
  function evRows(t) { // CVCX's count table: <= -4 to >= 14, frequency over all rounds, win/loss per dollar bet, SD per unit bet a hand
    const rows = []; for (let k = -4; k <= 14; k++) { let h = 0, w = 0, b = 0, w2 = 0, n = 0; for (let i = 0; i < t.tcHist.length; i++) { const c = Math.floor((i - 80) / 2); if (k === -4 ? c <= -4 : k === 14 ? c >= 14 : c === k) { h += t.tcHist[i]; w += t.tcWin[i]; b += t.tcBet[i]; w2 += t.tcW2[i]; n += t.tcPl[i] } }
      const sdu = n ? Math.sqrt(Math.max(0, w2 / n - (w / n / (b / n)) ** 2)) : 0;
      rows.push(`<tr><td>${k === -4 ? '≤ −4' : k === 14 ? '≥ 14' : k}</td><td>${(h / t.seen * 100).toFixed(2)}%</td><td class="${b ? w > 0 ? 'g1' : 'r1' : ''}">${b ? (w / b * 100).toFixed(2) + '%' : '–'}</td><td>${n ? sdu.toFixed(3) : '–'}</td></tr>`) } return rows.join('')
  }
  function evShow(s, t, done) {
    const out = $('ev_out'), bar = $('ev_bar'); if (!out || !s) return; bar.style.width = (done ? 100 : Math.min(100, s.rounds / ev.size * 100)) + '%';
    const g = x => x > 0 ? 'g1' : x < 0 ? 'r1' : '', rate = s.rounds / (s.ms / 1000);
    if (!$('ev_tiles')) { out.innerHTML = `<div id="ev_tiles"></div><p id="ev_prog"></p><details id="ev_tcd"${ev.tcOpen ? ' open' : ''}><summary>By true count (as in CVCX)</summary><table><thead><tr><th>Count</th><th>Freq</th><th>Win/loss</th><th>SD</th></tr></thead><tbody id="ev_tcb"></tbody></table><p>Win/loss is per dollar bet at that count; SD is per unit bet on a hand, so two-hand rows run near 1.9, as in CVCX. Rows where you sit out show –.</p></details>`; $('ev_tcd').ontoggle = () => { ev.tcOpen = $('ev_tcd').open ? 1 : 0; evSave() } }
    $('ev_tiles').innerHTML = `<div class="t"><div class="hero"><b class="${g(s.perHour)}">${usd(s.perHour)}<small> an hour ± ${usd(s.perHourSe)}</small></b>win rate</div><div><b class="${g(s.edge)}">${pct(s.edge, 3)}</b>EV, on money bet ± ${(s.edgeSe * 100).toFixed(3)}%</div><div><b>${usd(s.avgBet)}</b>average bet, every round${s.played < s.rounds ? ` (${usd(s.avgPlayed)} when playing)` : ''}</div><div><b>${usd(s.ev)}</b>win a round</div><div><b>${usd(s.sd)}</b>SD a round</div><div><b>${usd(s.sdHour)}</b>SD an hour</div><div><b>${s.ror == null ? '–' : s.ror >= .9995 ? '100%' : (s.ror * 100).toFixed(2) + '%'}</b>risk of ruin, ${money(ev.bank)} bank</div><div><b>${s.di > 0 ? s.di.toFixed(2) : '–'}</b>DI</div><div><b>${s.score > 0 ? s.score.toFixed(1) : '–'}</b>SCORE</div><div><b>${isFinite(s.n0) ? Math.round(s.n0).toLocaleString() : '–'}</b>N0 rounds${isFinite(s.n0Hours) ? `, ${Math.round(s.n0Hours).toLocaleString()} hours` : ''}</div><div><b>${(s.played / s.rounds * 100).toFixed(1)}%</b>of rounds played</div></div>`;
    $('ev_prog').textContent = `${(s.rounds / 1e6).toFixed(1)}M rounds${done ? '' : ' so far'} · ${(rate / 1e6).toFixed(1)}M a second on ${s.workers} core${s.workers > 1 ? 's' : ''} · ${(s.ms / 1000).toFixed(0)} s`;
    if (t && t.tcBet) $('ev_tcb').innerHTML = evRows(t)
  }
  function evKeep() { const L = evLast; if (!L || !L.s) return; const s = L.s; ev.runs.unshift({ d: L.c, h: s.perHour, hs: s.perHourSe, e: s.edge, sc: s.score, n0: s.n0Hours, c: (s.rounds / 1e6).toFixed(0) + 'M rounds, ' + ev.rph + '/hr' }); ev.runs = ev.runs.slice(0, 12); evSave(); evDraw(); say('Kept', 1500) }
  return { open, openSet, openStats, openEV, openMar, openCas, closeSheets, testout, dump: () => G ? dump() : null, _: { get G() { return G }, get busy() { return busy }, set G(g) { G = g }, get ui() { return ui }, view, refresh, run, go, trayPaint, visRC, snap, board } }
})();
