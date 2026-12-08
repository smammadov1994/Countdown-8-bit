// Shared countdown helpers for every concept page.
(function () {
  // 9:00 AM on December 14, in the viewer's own time zone.
  var TARGET = new Date(2026, 11, 14, 9, 0, 0, 0);
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var CD = window.CD = {};
  CD.reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  CD.get = function () {
    var ms = Math.max(0, TARGET - Date.now()), s = Math.floor(ms / 1000);
    return { ms: ms, total: s, done: ms === 0, d: Math.min(99, Math.floor(s / 86400)), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  };
  CD.text = function () { var r = CD.get(); return pad(r.d) + ':' + pad(r.h) + ':' + pad(r.m) + ':' + pad(r.s); };

  var subs = [], last = CD.text();
  CD.onSecond = function (fn) { subs.push(fn); fn(CD.text(), CD.get()); };
  setInterval(function () {
    var t = CD.text();
    if (t !== last) { last = t; var g = CD.get(); subs.forEach(function (f) { f(t, g); }); }
  }, 100);

  // Fill an element with one span per character (.d digits, .sep colons) and keep it current.
  CD.mount = function (el, onChange) {
    el.setAttribute('role', 'timer');
    var sp = [], first = true;
    '00:00:00:00'.split('').forEach(function (ch) {
      var s = document.createElement('span');
      s.className = ch === ':' ? 'sep' : 'd'; s.textContent = ch;
      el.appendChild(s); sp.push(s);
    });
    CD.onSecond(function (t) {
      for (var i = 0; i < t.length; i++) {
        if (t[i] === ':') continue;
        if (first || sp[i].textContent !== t[i]) { sp[i].textContent = t[i]; if (onChange) onChange(sp[i], t[i], i, first); }
      }
      first = false; el.setAttribute('aria-label', t);
    });
    return sp;
  };

  CD.fs = function () { return Math.min(window.innerWidth * 0.13, window.innerHeight * 0.24); };

  CD.mouse = { x: 0.5, y: 0.5, px: window.innerWidth / 2, py: window.innerHeight / 2, on: false };
  window.addEventListener('pointermove', function (e) {
    var m = CD.mouse; m.px = e.clientX; m.py = e.clientY;
    m.x = e.clientX / window.innerWidth; m.y = e.clientY / window.innerHeight; m.on = true;
  });
  document.addEventListener('pointerleave', function () { CD.mouse.on = false; });

  // Full-window canvas with DPR handling and a render loop. draw(ctx, w, h, t, dt) works in CSS pixels.
  CD.canvas = function (c, draw, opts) {
    opts = opts || {};
    var ctx = c.getContext('2d'), w, h, k, last = performance.now(), api = { ctx: ctx };
    function rs() {
      k = Math.min(window.devicePixelRatio || 1, 2) * (opts.scale || 1);
      w = window.innerWidth; h = window.innerHeight;
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      ctx.setTransform(k, 0, 0, k, 0, 0);
      api.w = w; api.h = h;
      if (opts.resize) opts.resize(w, h);
    }
    window.addEventListener('resize', rs); rs();
    requestAnimationFrame(function loop(t) {
      var dt = Math.min(50, t - last); last = t;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      draw(ctx, w, h, t, dt);
      requestAnimationFrame(loop);
    });
    return api;
  };

  // Sample the pixels of the clock text. Returns a flat [x, y, x, y, ...] list relative to the text's center,
  // ordered left to right so that a change in one digit leaves the points of the others in place.
  var sc;
  CD.sample = function (text, font, fs, step, dwEm, swEm) {
    var dw = (dwEm || 0.64) * fs, sw = (swEm || 0.36) * fs;
    var cw = Math.ceil(8 * dw + 3 * sw), ch = Math.ceil(fs * 1.3);
    sc = sc || document.createElement('canvas'); sc.width = cw; sc.height = ch;
    var x = sc.getContext('2d', { willReadFrequently: true });
    x.font = font.replace('$', fs); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    var px = 0;
    for (var i = 0; i < text.length; i++) { var w = text[i] === ':' ? sw : dw; x.fillText(text[i], px + w / 2, ch / 2); px += w; }
    var d = x.getImageData(0, 0, cw, ch).data, pts = [];
    for (var xx = 0; xx < cw; xx += step) for (var yy = 0; yy < ch; yy += step)
      if (d[(yy * cw + xx) * 4 + 3] > 128) pts.push(xx - cw / 2, yy - ch / 2);
    return pts;
  };

  CD.font5x7 = {
    '0': ['01110','10001','10011','10101','11001','10001','01110'],
    '1': ['00100','01100','00100','00100','00100','00100','01110'],
    '2': ['01110','10001','00001','00010','00100','01000','11111'],
    '3': ['11111','00010','00100','00010','00001','10001','01110'],
    '4': ['00010','00110','01010','10010','11111','00010','00010'],
    '5': ['11111','10000','11110','00001','00001','10001','01110'],
    '6': ['00110','01000','10000','11110','10001','10001','01110'],
    '7': ['11111','00001','00010','00100','01000','01000','01000'],
    '8': ['01110','10001','10001','01110','10001','10001','01110'],
    '9': ['01110','10001','10001','01111','00001','00010','01100'],
    ':': ['0','0','1','0','1','0','0']
  };

  CD.hash = function (a, b, c) { var x = Math.sin(a * 127.1 + b * 311.7 + (c || 0) * 74.7) * 43758.5453; return x - Math.floor(x); };

  // Inside the gallery, pass navigation keys up to it.
  window.addEventListener('keydown', function (e) {
    if (window.parent !== window && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Escape'))
      window.parent.postMessage({ cdKey: e.key }, '*');
  });
})();
