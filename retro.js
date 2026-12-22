// Retro (8-bit) mode, shared by both games: one switch, kept on this device. Cards and the discard tray stay photographic.
// Turning it on or off fires a 'retro' event that each game listens for to redraw its table, chips and dice.
var RETRO = (() => { // var, so the games can find it on window
  const K = 'three-point-craps-retro'; let on = false; try { on = localStorage.getItem(K) === '1' } catch (e) { }
  const apply = () => document.documentElement.classList.toggle('retro', on); apply();
  try { Promise.all([document.fonts.load('40px Pix'), document.fonts.load('40px PixC')]).then(() => { if (on) dispatchEvent(new Event('retro')) }) } catch (e) { } // once the pixel font is in, chips drawn before it get redrawn
  return { get on() { return on }, set(v) { on = !!v; try { localStorage.setItem(K, on ? '1' : '0') } catch (e) { } apply(); dispatchEvent(new Event('retro')) } };
})();
