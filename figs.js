/* Strichmännchen für die Kraftübungen: zwei Posen, dazwischen weich überblendet. */
(function () {
  var G = 88, R = Math.PI / 180;
  var TO = 24, HD = 11, HR = 5.5, UA = 14, FA = 13, TH = 19, SH = 19, FT = 6;
  var C_NEAR = '#e9f1f4', C_FAR = 'rgba(233,241,244,.4)', C_BODY = '#00f19f';

  function v(a) { return [Math.sin(a * R), Math.cos(a * R)]; }
  function pt(p, d, l) { return [p[0] + d[0] * l, p[1] + d[1] * l]; }
  function fx(n) { return Math.round(n * 10) / 10; }

  /* Zwei-Knochen-IK: root -> Gelenk -> Ziel; b = Beugerichtung (f vorn, b hinten, u oben, d unten) */
  function ik(root, L1, L2, tg, b) {
    var dx = tg[0] - root[0], dy = tg[1] - root[1], d = Math.sqrt(dx * dx + dy * dy) || 0.01;
    var dd = Math.min(L1 + L2 - 0.01, Math.max(Math.abs(L1 - L2) + 0.01, d));
    var base = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd))));
    var c0 = [root[0] + L1 * Math.cos(base - A), root[1] + L1 * Math.sin(base - A)];
    var c1 = [root[0] + L1 * Math.cos(base + A), root[1] + L1 * Math.sin(base + A)];
    var s1 = b === 'f' ? c1[0] > c0[0] : b === 'b' ? c1[0] < c0[0] : b === 'u' ? c1[1] < c0[1] : c1[1] > c0[1];
    return [s1 ? c1 : c0, [root[0] + dx * dd / d, root[1] + dy * dd / d]];
  }
  function limb(root, spec, L1, L2) {
    if (spec && spec.to) return ik(root, L1, L2, spec.to, spec.b || 'f');
    var j = pt(root, v(spec[0]), L1);
    return [j, pt(j, v(spec[1]), L2)];
  }

  function mix(a, b, p) {
    var o = {}, k;
    for (k in a) {
      var x = a[k], y = b[k];
      if (y === undefined) { o[k] = x; continue; }
      if (typeof x === 'number') o[k] = x + (y - x) * p;
      else if (x && x.to) o[k] = { to: [x.to[0] + (y.to[0] - x.to[0]) * p, x.to[1] + (y.to[1] - x.to[1]) * p], b: x.b };
      else if (x && x.length !== undefined && typeof x[0] === 'number') o[k] = x.map(function (q, i) { return q + (y[i] - q) * p; });
      else o[k] = x;
    }
    return o;
  }

  function line(pts, col, w) {
    return '<path d="M' + pts.map(function (q) { return fx(q[0]) + ' ' + fx(q[1]); }).join('L') + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function bell(q) { return '<circle cx="' + fx(q[0]) + '" cy="' + fx(q[1]) + '" r="4" fill="#22313a" stroke="' + C_BODY + '" stroke-width="1.6"/>'; }

  /* ---------- Seitenansicht ---------- */
  function side(P, def) {
    var t = P.t || 0, H;
    if (P.hip) H = P.hip; else {
      var w = limb([0, 0], P.l1, TH, SH);
      H = [P.fa[0] - w[1][0], P.fa[1] - w[1][1]];
    }
    var S = pt(H, [Math.sin(t * R), -Math.cos(t * R)], TO);
    var hd = P.hdir !== undefined ? P.hdir : t * 0.6;
    var hc = pt(S, [Math.sin(hd * R), -Math.cos(hd * R)], HD);
    var nk = pt(S, [Math.sin(hd * R), -Math.cos(hd * R)], HD - HR);
    var l1 = limb(H, P.l1, TH, SH), l2 = limb(H, P.l2 || P.l1, TH, SH);
    var a1 = limb(S, P.a1, UA, FA), a2 = limb(S, P.a2 || P.a1, UA, FA);
    var ft = P.ft === undefined ? 90 : P.ft, ft2 = P.ft2 === undefined ? ft : P.ft2;
    var f1 = pt(l1[1], v(ft), FT), f2 = pt(l2[1], v(ft2), FT);
    var o = '';
    o += line([S, a2[0], a2[1]], C_FAR, 3.6) + line([H, l2[0], l2[1], f2], C_FAR, 3.6);
    o += line([H, S, nk], C_BODY, 4.2);
    o += '<circle cx="' + fx(hc[0]) + '" cy="' + fx(hc[1]) + '" r="' + HR + '" fill="#10181c" stroke="' + C_NEAR + '" stroke-width="2.4"/>';
    o += line([H, l1[0], l1[1], f1], C_NEAR, 3.8) + line([S, a1[0], a1[1]], C_NEAR, 3.8);
    if (P.db) { o += bell(a1[1]); if (P.db === 'both') o += bell([a2[1][0] + 1.5, a2[1][1]]); }
    return o;
  }

  /* ---------- Vorderansicht ---------- */
  function front(P) {
    var cx = 70, o = '';
    function lg(sd, spec) { var hp = [cx + sd * 5, 0]; var a = v(spec[0]), b = v(spec[1]); var k = [hp[0] + sd * a[0] * TH, a[1] * TH]; var e = [k[0] + sd * b[0] * SH, k[1] + b[1] * SH]; return [k, e]; }
    var L = lg(-1, P.legL), Rr = lg(1, P.legR);
    var hy = (G - 1) - Math.max(L[1][1], Rr[1][1]);
    function lp(l, sd) { var hp = [cx + sd * 5, hy]; return [hp, [l[0][0], l[0][1] + hy], [l[1][0], l[1][1] + hy]]; }
    var ll = lp(L, -1), lr = lp(Rr, 1);
    var sy = hy - TO;
    function ar(sd) { var s0 = [cx + sd * 9, sy], a = v(P.arm[0]), b = v(P.arm[1]); var e = [s0[0] + sd * a[0] * UA, s0[1] + a[1] * UA]; var h = [e[0] + sd * b[0] * FA, e[1] + b[1] * FA]; return [s0, e, h]; }
    var al = ar(-1), arr = ar(1);
    o += line(al, C_NEAR, 3.8) + line(arr, C_NEAR, 3.8);
    o += line(ll, C_NEAR, 3.8) + line(lr, C_NEAR, 3.8);
    o += line([[cx - 9, sy], [cx + 9, sy]], C_BODY, 4.2) + line([[cx, sy], [cx, hy]], C_BODY, 4.2) + line([[cx - 5, hy], [cx + 5, hy]], C_BODY, 4.2);
    o += '<circle cx="' + cx + '" cy="' + fx(sy - HD) + '" r="' + HR + '" fill="#10181c" stroke="' + C_NEAR + '" stroke-width="2.4"/>';
    if (P.band === 'ankles') o += line([ll[2], lr[2]], '#ff9f1c', 1.8);
    if (P.band === 'hands') o += line([al[2], arr[2]], '#ff9f1c', 1.8);
    if (P.band === 'knees') o += line([ll[1], lr[1]], '#ff9f1c', 1.8);
    if (P.db) { o += bell(al[2]) + bell(arr[2]); }
    return o;
  }

  /* ---------- Übungen ---------- */
  var DEFS = {
    pushup: { s: 1, props: '', A: { fa: [24, 85], t: 63, hdir: 70, l1: [-63, -63], a1: { to: [82, 87], b: 'b' }, ft: 60 }, B: { fa: [24, 85], t: 84, hdir: 82, l1: [-84, -84], a1: { to: [82, 87], b: 'b' }, ft: 60 } },
    goblet: { s: 1, A: { fa: [62, 87], t: 0, l1: [0, 0], a1: [12, 150], db: 'one' }, B: { fa: [62, 87], t: 28, hdir: 12, l1: [78, -14], a1: [15, 140], db: 'one' } },
    row1: { s: 1, A: { fa: [60, 87], t: 70, hdir: 55, l1: [30, -5], a1: [3, 3], a2: [-28, -28], db: 'one' }, B: { fa: [60, 87], t: 70, hdir: 55, l1: [30, -5], a1: [-100, -8], a2: [-28, -28], db: 'one' } },
    ohp: { s: 1, A: { fa: [62, 87], t: 0, l1: [0, 0], a1: [15, 170], db: 'both' }, B: { fa: [62, 87], t: 0, l1: [0, 0], a1: [172, 176], db: 'both' } },
    curl: { s: 1, A: { fa: [62, 87], t: 0, l1: [0, 0], a1: [4, 4], db: 'both' }, B: { fa: [62, 87], t: 0, l1: [0, 0], a1: [4, 150], db: 'both' } },
    tri: { s: 1, A: { fa: [62, 87], t: 0, l1: [0, 0], a1: [172, -25], db: 'one' }, B: { fa: [62, 87], t: 0, l1: [0, 0], a1: [172, 172], db: 'one' } },
    bulg: { s: 1, props: '<path d="M32 69H54M35 69V88M51 69V88" stroke="rgba(255,255,255,.35)" stroke-width="2.4" fill="none" stroke-linecap="round"/>', A: { fa: [78, 87], t: 8, l1: [8, -4], l2: { to: [44, 66], b: 'd' }, a1: [0, 0], db: 'both', ft2: 80 }, B: { fa: [78, 87], t: 16, l1: [75, -15], l2: { to: [44, 66], b: 'd' }, a1: [0, 0], db: 'both', ft2: 80 } },
    rdl: { s: 1, A: { fa: [64, 87], t: 0, l1: [0, 0], l2: [0, 0], a1: [2, 2], db: 'both' }, B: { fa: [64, 87], t: 75, hdir: 52, l1: [10, -10], l2: [-75, -75], a1: [2, 2], db: 'both', ft2: 40 } },
    calf: { s: 1, A: { fa: [64, 87], t: 0, l1: [0, 0], l2: [0, -85], a1: [0, 0], ft: 90, ft2: 0 }, B: { fa: [64, 82.6], t: 0, l1: [0, 0], l2: [0, -85], a1: [0, 0], ft: 43, ft2: 0 } },
    bridge: { s: 1, A: { hip: [46, 82], t: -92, hdir: -100, l1: { to: [70, 87], b: 'u' }, l2: [140, 140], a1: [90, 90] }, B: { hip: [46, 70], t: -126, hdir: -108, l1: { to: [70, 87], b: 'u' }, l2: [126, 126], a1: [90, 90] } },
    chest: { s: 1, A: { hip: [62, 84], t: -90, hdir: -90, l1: { to: [92, 87], b: 'u' }, a1: [100, 180], db: 'both' }, B: { hip: [62, 84], t: -90, hdir: -90, l1: { to: [92, 87], b: 'u' }, a1: [180, 180], db: 'both' } },
    bentrow: { s: 1, A: { fa: [64, 87], t: 62, hdir: 45, l1: [28, -8], a1: [4, 4], db: 'both' }, B: { fa: [64, 87], t: 62, hdir: 45, l1: [28, -8], a1: [-100, -15], db: 'both' } },
    lunge: { s: 1, A: { fa: [84, 87], t: 0, l1: [0, 0], l2: { to: [82, 87], b: 'd' }, a1: [0, 0], db: 'both' }, B: { fa: [84, 87], t: 8, l1: [78, -5], l2: { to: [40, 84], b: 'd' }, a1: [0, 0], db: 'both', ft2: 30 } },
    wallsit: { s: 1, props: '<path d="M52 -6V88" stroke="rgba(255,255,255,.38)" stroke-width="3" stroke-linecap="round"/>', A: { fa: [58, 87], t: 0, l1: [0, 0], a1: [0, 0] }, B: { fa: [78, 87], t: 0, l1: [90, 0], a1: [20, 88] } },
    lateral: { f: 1, A: { arm: [8, 5], legL: [3, 2], legR: [3, 2], db: 1 }, B: { arm: [84, 78], legL: [3, 2], legR: [3, 2], db: 1 } },
    bandstep: { f: 1, A: { arm: [22, 16], legL: [3, 2], legR: [3, 2], band: 'ankles' }, B: { arm: [22, 16], legL: [4, 3], legR: [26, 24], band: 'ankles' } },
    pullapart: { f: 1, A: { arm: [32, -70], legL: [3, 2], legR: [3, 2], band: 'hands' }, B: { arm: [88, 88], legL: [3, 2], legR: [3, 2], band: 'hands' } }
  };

  var MATCH = [
    [/chanty/i, null],
    [/seitheb/i, 'lateral'],
    [/wall.?sit|wandsitz/i, 'wallsit'],
    [/trizeps/i, 'tri'],
    [/bizeps|curl/i, 'curl'],
    [/schulterdr|überkopf.?press/i, 'ohp'],
    [/liegest|push.?up/i, 'pushup'],
    [/brustpress|bankdr/i, 'chest'],
    [/pull.?apart/i, 'pullapart'],
    [/einarmig|hantelruder/i, 'row1'],
    [/vorgebeugt|rudern/i, 'bentrow'],
    [/bulgar/i, 'bulg'],
    [/ausfall|lunge/i, 'lunge'],
    [/kreuzheb|rdl/i, 'rdl'],
    [/glute|bridge|hüftheb/i, 'bridge'],
    [/wade/i, 'calf'],
    [/seitliche schritte|band.*schritt/i, 'bandstep'],
    [/goblet|kniebeuge|squat/i, 'goblet']
  ];
  function keyFor(name) {
    for (var i = 0; i < MATCH.length; i++) if (MATCH[i][0].test(name || '')) return MATCH[i][1];
    return null;
  }

  function ease(u) { return u * u * (3 - 2 * u); }
  function prog(ms, period) {
    var u = (ms % period) / period;
    if (u < 0.42) return ease(u / 0.42);
    if (u < 0.5) return 1;
    if (u < 0.92) return 1 - ease((u - 0.5) / 0.42);
    return 0;
  }
  function inner(key, p) {
    var d = DEFS[key];
    var P = mix(d.A, d.B, p);
    var body = d.f ? front(P) : side(P, d);
    return '<line x1="6" y1="' + G + '" x2="134" y2="' + G + '" stroke="rgba(255,255,255,.16)" stroke-width="1.5" stroke-linecap="round"/>' + (d.props || '') + body;
  }

  window.Figs = {
    key: keyFor,
    html: function (name) {
      var k = keyFor(name);
      if (!k) return '';
      return '<svg class="fig" viewBox="0 -8 140 104" data-fig="' + k + '" role="img" aria-label="Ablauf: ' + String(name).replace(/"/g, '') + '">' + inner(k, 0) + '</svg>';
    },
    tick: function (root, ms, still) {
      var els = root.querySelectorAll('svg.fig');
      for (var i = 0; i < els.length; i++) els[i].innerHTML = inner(els[i].getAttribute('data-fig'), still ? 0 : prog(ms + i * 260, 3400));
    },
    sheet: function (key, p) { return inner(key, p); },
    keys: function () { return Object.keys(DEFS); }
  };
})();
