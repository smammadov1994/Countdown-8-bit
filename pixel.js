// Shared 8-bit scene engine. Each theme page calls PX({...}) with its palette and scenery.
window.PX = function (cfg) {
  var cv = document.getElementById('cv'), ctx = cv.getContext('2d'), W = 240, H = 135, txt = CD.text(), F = CD.font5x7, hs = CD.hash;
  function rs() { H = Math.max(90, Math.round(W * innerHeight / innerWidth)); cv.width = W; cv.height = H; }
  addEventListener('resize', rs); rs();
  CD.onSecond(function (t) { txt = t; document.getElementById('sr').setAttribute('aria-label', t); });
  function mod(a, n) { return ((a % n) + n) % n; }

  function glyphs(ox, oy, s, color) {
    ctx.fillStyle = color; var x = ox;
    for (var i = 0; i < txt.length; i++) {
      var g = F[txt[i]], gw = g[0].length;
      if (txt[i] === ':') x += s;
      for (var r = 0; r < 7; r++) for (var c = 0; c < gw; c++) if (g[r].charCodeAt(c) === 49) ctx.fillRect(x + c * s, oy + r * s, s, s);
      x += (gw + 1) * s; if (txt[i] === ':') x += s;
    }
  }

  // Top edge of a scenery layer at world column u.
  function top(L, u, k, q) {
    var base = H * L.base, a = L.amp * q;
    if (L.type === 'peaks') { var v = u * L.freq; return base - Math.abs(mod(v, 2) - 1) * a - Math.abs(mod(v * 2.7 + k, 2) - 1) * a * .45; }
    if (L.type === 'city') return base - 3 - Math.floor(hs(Math.floor(u / L.bw), k) * a);
    if (L.type === 'pines') { var f = mod(u, L.bw) / L.bw; return base - (1 - Math.abs(f * 2 - 1)) * a * (.45 + .55 * hs(Math.floor(u / L.bw), k)); }
    return base - Math.abs(Math.sin(u * L.freq + k * 2)) * a - Math.sin(u * L.freq * 2.7 + k) * a * .4;
  }

  function frame(t) {
    var T = CD.reduce ? 0 : Math.floor(t / 90) * .09, q = H / 135, par = (CD.mouse.x - .5) * 30, i, x, y;

    var n = cfg.sky.length, bh = Math.ceil(H * (cfg.horizon || .8) / n);
    ctx.fillStyle = cfg.sky[n - 1]; ctx.fillRect(0, 0, W, H);
    for (i = 0; i < n; i++) { ctx.fillStyle = cfg.sky[i]; ctx.fillRect(0, i * bh, W, bh); }

    var st = cfg.stars;
    if (st) for (i = 0; i < st.n; i++) {
      var tw = Math.sin(T * 2 + i * 1.7);
      if (tw > -.4) { ctx.fillStyle = st.colors[tw > .6 ? 0 : 1 + i % (st.colors.length - 1)]; ctx.fillRect(Math.floor(hs(i, 1) * W), Math.floor(hs(i, 2) * H * (st.maxY || .5)), 1, 1); }
    }

    var b = cfg.body;
    if (b) {
      var bx = Math.round(W * b.x - par * .1), by = Math.round(H * b.y), r = Math.round(H * b.r);
      for (y = -r; y <= r; y++) for (x = -r; x <= r; x++) {
        if (x * x + y * y > r * r) continue;
        if (b.cut) { var cx = x - b.cut[0] * r, cy = y - b.cut[1] * r; if (cx * cx + cy * cy < b.cut[2] * b.cut[2] * r * r) continue; }
        ctx.fillStyle = b.stripe && y > r * .15 && (y & 3) === 0 ? b.stripe : b.color; ctx.fillRect(bx + x, by + y, 1, 1);
      }
    }

    if (cfg.shoot) { // a shooting star now and then
      var cyc = Math.floor(T / 4.5), ph = (T - cyc * 4.5) / .7;
      if (ph < 1) {
        var sx = W * (.15 + hs(cyc, 1) * .6) + ph * 46, sy = H * (.06 + hs(cyc, 2) * .2) + ph * 20;
        for (i = 0; i < cfg.shoot.length; i++) { ctx.fillStyle = cfg.shoot[i]; ctx.fillRect(Math.round(sx - i * 2), Math.round(sy - i), i ? 2 : 1, 1); }
      }
    }

    var cl = cfg.clouds;
    if (cl) for (i = 0; i < cl.n; i++) {
      var cx2 = Math.floor(mod(hs(i, 7) * (W + 60) + T * cl.speed * (.5 + hs(i, 8)) - par * .3, W + 60)) - 30, cy2 = Math.floor(H * (.08 + hs(i, 9) * .36)), cs = 1 + (i % 2);
      ctx.fillStyle = cl.color; ctx.fillRect(cx2, cy2 + 2 * cs, 16 * cs, 3 * cs); ctx.fillRect(cx2 + 3 * cs, cy2, 9 * cs, 2 * cs); ctx.fillRect(cx2 + 6 * cs, cy2 - cs, 4 * cs, cs);
    }

    cfg.layers.forEach(function (L, k) {
      var sc = Math.floor(T * L.speed * 6 + par * L.speed);
      for (x = 0; x < W; x++) {
        var u = x + sc; y = Math.round(top(L, u, k, q));
        ctx.fillStyle = L.color; ctx.fillRect(x, y, 1, H - y);
        var over = H * L.base - y - L.amp * q * .85;
        if (L.cap && over > 0) { ctx.fillStyle = L.cap; ctx.fillRect(x, y, 1, Math.max(1, Math.round(over * .6))); }
        if (L.win) {
          var m = mod(u, L.bw);
          if (m > 0 && m < L.bw - 1 && (m & 1)) for (var yy = y + 2; yy < H - 1; yy += 3) {
            var h = hs(u, yy, k);
            if (h > .6) { ctx.fillStyle = h > .93 && L.win2 ? L.win2 : L.win; ctx.fillRect(x, yy, 1, 1); }
          }
        }
      }
    });

    if (cfg.lava) for (x = 0; x < W; x++) {
      var y0 = Math.round(H * cfg.lava.y + Math.sin(x * .2 + T * 2));
      for (y = y0; y < H; y++) { ctx.fillStyle = mod(x + y * 2 + Math.floor(T * 6), 7) < 2 ? cfg.lava.b : cfg.lava.a; ctx.fillRect(x, y, 1, 1); }
    }

    var p = cfg.particles;
    if (p === 'snow') for (i = 0; i < 70; i++) {
      ctx.fillStyle = i % 3 ? '#ffffff' : '#cfe6f2';
      ctx.fillRect(Math.floor(mod(hs(i, 1) * W + Math.sin(T + i) * 3 + par * .5, W)), Math.floor(mod(hs(i, 2) * H + T * (6 + hs(i, 3) * 10), H)), 1, 1);
    } else if (p === 'rain') for (i = 0; i < 80; i++) {
      y = mod(hs(i, 2) * H + T * (110 + hs(i, 3) * 60), H);
      ctx.fillStyle = cfg.rain; ctx.fillRect(Math.floor(mod(hs(i, 1) * W - y * .25 + par * .5, W)), Math.floor(y), 1, 3);
    } else if (p === 'embers') for (i = 0; i < 55; i++) {
      var up = mod(hs(i, 2) * H + T * (8 + hs(i, 3) * 16), H);
      ctx.fillStyle = up < H * .3 ? '#ffd23d' : up < H * .6 ? '#ff8a00' : '#b3260a';
      ctx.fillRect(Math.floor(mod(hs(i, 1) * W + Math.sin(T * 1.5 + i) * 4, W)), Math.floor(H - up), 1, 1);
    }

    var s = Math.max(1, Math.floor(W * .82 / 59)), ox = Math.round((W - 59 * s) / 2), oy = Math.round((H - 7 * s) / 2);
    glyphs(ox + 1, oy + 1, s, cfg.outline); glyphs(ox - 1, oy, s, cfg.outline); glyphs(ox, oy - 1, s, cfg.outline); glyphs(ox + 1, oy, s, cfg.outline); glyphs(ox, oy + 1, s, cfg.outline);
    glyphs(ox, oy, s, cfg.fill);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { set: function (c) { cfg = c; } };
};
