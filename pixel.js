// Shared 8-bit scene engine. Each theme calls PX({...}) with its palette, scenery and mouse effect.
window.PX = function (cfg) {
  var cv = document.getElementById('cv'), ctx = cv.getContext('2d'), W = 240, H = 135, txt = CD.text(), F = CD.font5x7, hs = CD.hash;
  var fx = [], lastX = -99, lastY = -99, bodyX = null, bodyY = null, bird = { x: 120, y: 40, dir: 1 }, ribbon = [], serp = [];
  function rs() { H = Math.max(90, Math.round(W * innerHeight / innerWidth)); cv.width = W; cv.height = H; bodyX = null; }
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

  var BIRD = [['10001', '11011', '01110', '00100'], ['00000', '01110', '11111', '10101']];

  function frame(t) {
    var T = CD.reduce ? 0 : Math.floor(t / 90) * .09, q = H / 135, i, x, y;
    var m = CD.mouse, on = m.on, mx = m.px / innerWidth * W, my = m.py / innerHeight * H, fxm = cfg.mouse;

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
      // 'sun' effect: the sun glides to wherever the cursor is, and sets behind the hills.
      var tx = W * b.x, ty = H * b.y;
      if (fxm === 'sun' && on) { tx = mx; ty = my; }
      if (bodyX === null) { bodyX = tx; bodyY = ty; }
      bodyX += (tx - bodyX) * .07; bodyY += (ty - bodyY) * .07;
      var bx = Math.round(bodyX), by = Math.round(bodyY), r = Math.round(H * b.r);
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

    // 'aurora' effect: northern lights hang under the cursor, and it paints a ribbon of them that ripples, then fades.
    if (fxm === 'aurora') {
      var ac = cfg.aurora, LIFE = 4500;
      var col = function (x, baseY, age) {
        var base = Math.round(baseY + Math.sin(x * .15 + T * 2) * 2), hgt = Math.round((20 + 8 * Math.sin(x * .3 + T * 1.5)) * q);
        for (var j = 0; j < hgt; j++) {
          var yy2 = base - j, fj = j / hgt;
          if ((fj > .55 || age > .45) && ((x + yy2) & 1)) continue;
          if (age > .75 && ((x * 3 + yy2 * 5) & 3)) continue;
          ctx.fillStyle = ac[Math.min(ac.length - 1, Math.floor(fj * ac.length))]; ctx.fillRect(x, yy2, 1, 1);
        }
      };
      var cy0 = Math.min(my, H * .62), lastP = ribbon[ribbon.length - 1];
      if (on && !CD.reduce && (!lastP || Math.abs(mx - lastP.x) + Math.abs(cy0 - lastP.y) > 1)) ribbon.push({ x: mx, y: cy0, t: t });
      while (ribbon.length && (t - ribbon[0].t > LIFE || ribbon.length > 160)) ribbon.shift();
      for (i = 1; i < ribbon.length; i++) {
        var p0 = ribbon[i - 1], p1 = ribbon[i], xa = Math.round(p0.x), xb = Math.round(p1.x), stp = xb >= xa ? 1 : -1, span = Math.abs(xb - xa) || 1;
        if (p1.t - p0.t > 500) continue;
        for (x = xa; x !== xb + stp; x += stp) { var fr = Math.abs(x - xa) / span; col(x, p0.y + (p1.y - p0.y) * fr, (t - (p0.t + (p1.t - p0.t) * fr)) / LIFE); }
      }
      if (on) for (x = Math.round(mx) - 9; x <= Math.round(mx) + 9; x++) col(x, cy0 + Math.abs(x - mx) * .25, Math.abs(x - mx) > 6 ? .5 : 0);
    }

    var cl = cfg.clouds;
    if (cl) for (i = 0; i < cl.n; i++) {
      var cx2 = Math.floor(mod(hs(i, 7) * (W + 60) + T * cl.speed * (.5 + hs(i, 8)), W + 60)) - 30, cy2 = Math.floor(H * (.08 + hs(i, 9) * .36)), cs = 1 + (i % 2);
      ctx.fillStyle = cl.color; ctx.fillRect(cx2, cy2 + 2 * cs, 16 * cs, 3 * cs); ctx.fillRect(cx2 + 3 * cs, cy2, 9 * cs, 2 * cs); ctx.fillRect(cx2 + 6 * cs, cy2 - cs, 4 * cs, cs);
    }

    cfg.layers.forEach(function (L, k) {
      var sc = Math.floor(T * L.speed * 6);
      for (x = 0; x < W; x++) {
        var u = x + sc; y = Math.round(top(L, u, k, q));
        ctx.fillStyle = L.color; ctx.fillRect(x, y, 1, H - y);
        var over = H * L.base - y - L.amp * q * .85;
        if (L.cap && over > 0) { ctx.fillStyle = L.cap; ctx.fillRect(x, y, 1, Math.max(1, Math.round(over * .6))); }
        if (L.win) {
          var wm = mod(u, L.bw);
          if (wm > 0 && wm < L.bw - 1 && (wm & 1)) for (var yy = y + 2; yy < H - 1; yy += 3) {
            // 'windows' effect: the city wakes up around the cursor.
            var h = hs(u, yy, k), near = fxm === 'windows' && on && (x - mx) * (x - mx) + (yy - my) * (yy - my) < 520;
            if (h > .6 || near) { ctx.fillStyle = near ? cfg.lit : h > .93 && L.win2 ? L.win2 : L.win; ctx.fillRect(x, yy, 1, 1); }
          }
        }
      }
    });

    if (cfg.lava) for (x = 0; x < W; x++) {
      var y0 = Math.round(H * cfg.lava.y + Math.sin(x * .2 + T * 2));
      for (y = y0; y < H; y++) { ctx.fillStyle = mod(x + y * 2 + Math.floor(T * 6), 7) < 2 ? cfg.lava.b : cfg.lava.a; ctx.fillRect(x, y, 1, 1); }
    }

    var p = cfg.particles, px2, py2;
    if (p === 'snow') for (i = 0; i < 90; i++) {
      px2 = mod(hs(i, 1) * W + Math.sin(T + i) * 3, W); py2 = mod(hs(i, 2) * H + T * (6 + hs(i, 3) * 10), H);
      ctx.fillStyle = i % 3 ? '#ffffff' : '#cfe6f2'; ctx.fillRect(Math.floor(px2), Math.floor(py2), 1, 1);
    } else if (p === 'rain') for (i = 0; i < 80; i++) {
      y = mod(hs(i, 2) * H + T * (110 + hs(i, 3) * 60), H);
      ctx.fillStyle = cfg.rain; ctx.fillRect(Math.floor(mod(hs(i, 1) * W - y * .25, W)), Math.floor(y), 1, 3);
    } else if (p === 'embers') for (i = 0; i < 55; i++) {
      var up = mod(hs(i, 2) * H + T * (8 + hs(i, 3) * 16), H);
      ctx.fillStyle = up < H * .3 ? '#ffd23d' : up < H * .6 ? '#ff8a00' : '#b3260a';
      ctx.fillRect(Math.floor(mod(hs(i, 1) * W + Math.sin(T * 1.5 + i) * 4, W)), Math.floor(H - up), 1, 1);
    }

    // 'trail' effect: the cursor sheds particles (falling stardust, rising sparks).
    var tr = cfg.trail;
    if (tr) {
      if (on && !CD.reduce && Math.abs(mx - lastX) + Math.abs(my - lastY) > 1.5) {
        lastX = mx; lastY = my;
        for (i = 0; i < 2 && fx.length < 160; i++) {
          var life = tr.life[0] + Math.random() * (tr.life[1] - tr.life[0]);
          fx.push({ x: mx + (Math.random() - .5) * 3, y: my + (Math.random() - .5) * 3, vx: (Math.random() - .5) * .4, vy: tr.vy[0] + Math.random() * (tr.vy[1] - tr.vy[0]), life: life, max: life });
        }
      }
      for (i = fx.length - 1; i >= 0; i--) {
        var f = fx[i]; f.life--; if (f.life <= 0) { fx[i] = fx[fx.length - 1]; fx.pop(); continue; }
        f.vy += tr.g; f.x += f.vx; f.y += f.vy;
        ctx.fillStyle = tr.colors[Math.min(tr.colors.length - 1, Math.floor((1 - f.life / f.max) * tr.colors.length))];
        ctx.fillRect(Math.floor(f.x), Math.floor(f.y), 1, 1);
      }
    }

    // 'bird' effect: a small bird flies after the cursor, and circles on its own when the cursor is away.
    if (fxm === 'bird') {
      var gx = on ? mx : W * (.5 + .32 * Math.sin(t / 2600)), gy = on ? my - 4 : H * (.24 + .1 * Math.sin(t / 1700));
      var ddx = gx - bird.x, ddy = gy - bird.y;
      if (!CD.reduce) { bird.x += ddx * .05; bird.y += ddy * .05; }
      if (Math.abs(ddx) > 1) bird.dir = ddx > 0 ? 1 : -1;
      var spr = BIRD[Math.abs(ddx) + Math.abs(ddy) < 1.5 ? 1 : Math.floor(t / 140) % 2], ox2 = Math.round(bird.x) - 2, oy2 = Math.round(bird.y) - 2;
      ctx.fillStyle = cfg.bird;
      for (y = 0; y < 4; y++) for (x = 0; x < 5; x++) if (spr[y].charCodeAt(x) === 49) ctx.fillRect(ox2 + (bird.dir > 0 ? x : 4 - x), oy2 + y, 1, 1);
    }

    // 'serpent' effect: a lava serpent hunts the cursor, and roams when the cursor is away.
    if (fxm === 'serpent') {
      var SN = 26, sc2 = cfg.serpent;
      if (!serp.length) for (i = 0; i < SN; i++) serp.push({ x: W / 2 - i * 3, y: H * .7 });
      if (!CD.reduce) {
        var hx = on ? mx : W * (.5 + .38 * Math.sin(t / 2100)), hy = on ? my : H * (.45 + .28 * Math.sin(t / 1300));
        var hd = serp[0], vx = hx - hd.x, vy = hy - hd.y, vl = Math.sqrt(vx * vx + vy * vy) || 1, spd = Math.min(vl * .12, 2.6), wig = Math.sin(t / 130) * Math.min(1, vl / 6) * 1.6;
        hd.x += vx / vl * spd - vy / vl * wig; hd.y += vy / vl * spd + vx / vl * wig;
        for (i = 1; i < SN; i++) {
          var a0 = serp[i - 1], b0 = serp[i], ex = a0.x - b0.x, ey = a0.y - b0.y, el = Math.sqrt(ex * ex + ey * ey);
          if (el > 3) { b0.x = a0.x - ex / el * 3; b0.y = a0.y - ey / el * 3; }
        }
      }
      for (i = SN - 1; i >= 0; i--) {
        var sz = i === 0 ? 6 : i < SN * .3 ? 5 : i < SN * .55 ? 4 : i < SN * .8 ? 3 : 2;
        ctx.fillStyle = sc2[Math.min(sc2.length - 1, Math.floor(i / SN * sc2.length))];
        ctx.fillRect(Math.round(serp[i].x - sz / 2), Math.round(serp[i].y - sz / 2), sz, sz);
        if (i && i % 3 === 0 && sz > 1) { ctx.fillStyle = sc2[0]; ctx.fillRect(Math.round(serp[i].x), Math.round(serp[i].y - sz / 2 - 1), 1, 1); } // spines
      }
      ctx.fillStyle = cfg.outline; ctx.fillRect(Math.round(serp[0].x - 2), Math.round(serp[0].y - 1), 1, 2); ctx.fillRect(Math.round(serp[0].x + 1), Math.round(serp[0].y - 1), 1, 2); // eyes
    }

    var s = Math.max(1, Math.floor(W * .82 / 59)), ox = Math.round((W - 59 * s) / 2), oy = Math.round((H - 7 * s) / 2);
    glyphs(ox + 1, oy + 1, s, cfg.outline); glyphs(ox - 1, oy, s, cfg.outline); glyphs(ox, oy - 1, s, cfg.outline); glyphs(ox + 1, oy, s, cfg.outline); glyphs(ox, oy + 1, s, cfg.outline);
    glyphs(ox, oy, s, cfg.fill);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { set: function (c) { cfg = c; fx.length = 0; ribbon.length = 0; serp.length = 0; bodyX = null; } };
};
