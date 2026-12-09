/* Turm-Modell und Zeichnung als Axonometrie · Andreas Auer
   Gemeinsam genutzt von der Startseite und vom Labor. */
(function () {
  "use strict";
  var C30 = Math.cos(Math.PI / 6), S30 = 0.5, R2 = Math.SQRT2;

  function polyArea(n, r) { return 0.5 * n * r * r * Math.sin(2 * Math.PI / n); }

  function floors(P) {
    var out = [];
    // N Geschosse ergeben N + 1 Decken: Bodenplatte bis Dach
    for (var i = 0; i <= P.N; i++) {
      var f = i / P.N;
      var r = P.r * (1 + (P.t - 1) * f), a = P.tw * f, pts = [];
      for (var k = 0; k < P.n; k++) {
        var th = a + k * 2 * Math.PI / P.n;
        pts.push([r * Math.cos(th), r * Math.sin(th)]);
      }
      out.push({ z: i * P.h, r: r, pts: pts });
    }
    return out;
  }

  function fmt(x, d) { return x.toLocaleString("de-AT", { minimumFractionDigits: d, maximumFractionDigits: d }); }

  function setup(c) {
    var dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  function poly(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) { if (i) ctx.lineTo(pts[i][0], pts[i][1]); else ctx.moveTo(pts[i][0], pts[i][1]); }
    ctx.closePath();
  }

  /* Zeichnet den Turm. opts.progress (0..1) baut Geschosse von unten auf,
     opts.kote zeichnet Höhenkoten, opts.pad Rand in px. Der Maßstab hängt
     nur von den Parametern ab, nicht vom Blickwinkel: Drehen bleibt ruhig. */
  function draw(canvas, P, view, opts) {
    opts = opts || {};
    var s = setup(canvas), ctx = s.ctx;
    var F = floors(P), H = P.N * P.h;
    var rMax = Math.max(P.r, P.r * P.t), rG = rMax * 1.25;
    var halfW = rG * R2 * C30, top = H + rG * R2 * S30, bottom = rG * R2 * S30;
    var padX = opts.kote ? 90 : 24, padY = 28;
    var sc = Math.min((s.w - 2 * padX) / (2 * halfW), (s.h - 2 * padY) / (top + bottom));
    var ox = s.w / 2 - (opts.kote ? 24 : 0), oy = s.h - padY - bottom * sc;
    var c = Math.cos(view), sn = Math.sin(view);
    function P2(x, y, z) {
      var xr = x * c - y * sn, yr = x * sn + y * c;
      return [ox + (xr - yr) * C30 * sc, oy + ((xr + yr) * S30 - z) * sc];
    }
    var col = opts.colors || { ink: "#000", grey: "#8a8a8a", rule: "#cfcfcf", red: "#d7261e", paper: "#fff" };

    // Gelände als gestrichelte Ellipse
    var g = [];
    for (var j = 0; j < 72; j++) { var t = j * 2 * Math.PI / 72; g.push(P2(rG * Math.cos(t), rG * Math.sin(t), 0)); }
    ctx.setLineDash([2, 4]); ctx.strokeStyle = col.grey; ctx.lineWidth = 0.75;
    poly(ctx, g); ctx.stroke(); ctx.setLineDash([]);

    var prog = opts.progress == null ? 1 : opts.progress;
    var shown = Math.max(1, Math.min(F.length, Math.ceil(prog * F.length)));
    for (var i = 0; i < shown; i++) {
      var fl = F[i], pts = fl.pts.map(function (p) { return P2(p[0], p[1], fl.z); });
      var last = i === shown - 1;
      poly(ctx, pts);
      ctx.fillStyle = col.paper; ctx.fill();
      ctx.strokeStyle = last ? col.red : col.ink;
      ctx.lineWidth = last ? 1.4 : 0.75;
      ctx.stroke();
      if (i < shown - 1) {
        var nx = F[i + 1];
        ctx.strokeStyle = col.grey; ctx.lineWidth = 0.5;
        for (var k = 0; k < fl.pts.length; k++) {
          var a = P2(fl.pts[k][0], fl.pts[k][1], fl.z), b = P2(nx.pts[k][0], nx.pts[k][1], nx.z);
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
      }
    }

    if (opts.kote) {
      var zTop = F[shown - 1].z;
      var xK = ox + halfW * sc + 28;
      var font = '11px "Geist Mono", ui-monospace, Menlo, monospace';
      kote(ctx, xK, oy, "±0,00", col, font);
      kote(ctx, xK, oy - zTop * sc, "+" + fmt(zTop, 2), col, font, true);
      // Maßlinie zwischen den Koten
      ctx.strokeStyle = col.rule; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(xK, oy); ctx.lineTo(xK, oy - zTop * sc); ctx.stroke();
      // Bezugslinie vom obersten Geschoss zur Kote
      var topPts = F[shown - 1].pts.map(function (p) { return P2(p[0], p[1], zTop); });
      var right = topPts.reduce(function (m, p) { return p[0] > m[0] ? p : m; });
      ctx.setLineDash([1, 3]); ctx.strokeStyle = col.grey;
      ctx.beginPath(); ctx.moveTo(right[0] + 4, oy - zTop * sc); ctx.lineTo(xK - 6, oy - zTop * sc); ctx.stroke();
      ctx.setLineDash([]);
    }
    return { floors: F, shown: shown };
  }

  // Höhenkote: Dreieck mit Spitze auf der Bezugslinie, Wert daneben
  function kote(ctx, x, y, text, col, font, accent) {
    ctx.strokeStyle = col.ink; ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4.5, y - 7); ctx.lineTo(x + 4.5, y - 7); ctx.closePath();
    ctx.fillStyle = accent ? col.red : col.ink; ctx.fill();
    ctx.fillStyle = col.ink; ctx.font = font; ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x + 10, y - 1);
  }

  window.Tower = { floors: floors, polyArea: polyArea, draw: draw, fmt: fmt, setup: setup, poly: poly };
})();
