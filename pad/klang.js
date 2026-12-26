/* Klangerzeugung: alle Sounds werden hier berechnet, es gibt keine Audiodateien.
   Klang.drum(id)        -> { l, r }  fertiger Schlag
   Klang.note(inst,midi) -> { l, r, loop:[a,b]|null }  ein Ton eines Instruments */
const Klang = (() => {
  const SR = 44100, TAU = Math.PI * 2;
  const buf = s => new Float32Array(Math.ceil(s * SR));
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  let seed = 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741824 - 1; };

  // --- Bausteine ---
  const fill = (s, f) => { const b = buf(s); for (let i = 0; i < b.length; i++) b[i] = f(i / SR, i); return b; };
  const noise = (s, env) => fill(s, t => rnd() * env(t));
  const sweep = (s, f, env) => { let p = 0; return fill(s, t => { p += f(t) / SR; return Math.sin(TAU * p) * env(t); }); };
  const add = (...bs) => { const o = new Float32Array(Math.max(...bs.map(b => b.length))); for (const b of bs) for (let i = 0; i < b.length; i++) o[i] += b[i]; return o; };
  const mul = (b, g) => { for (let i = 0; i < b.length; i++) b[i] *= g; return b; };
  const drive = (b, d) => { const n = Math.tanh(d); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * d) / n; return b; };
  // Zustandsvariablen-Filter, cutoff darf sich bewegen
  function filt(x, fc, q, mode) {
    const o = new Float32Array(x.length), fn = typeof fc === 'function' ? fc : null;
    let g = 0, a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0; const k = 1 / q;
    const set = f => { g = Math.tan(Math.PI * Math.min(f, 19000) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
    if (!fn) set(fc);
    for (let i = 0; i < x.length; i++) {
      if (fn && i % 16 === 0) set(fn(i / SR));
      const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      o[i] = mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : x[i] - k * v1 - v2;
    }
    return o;
  }
  const lp = (x, f, q = .7) => filt(x, f, q, 'lp'), hp = (x, f, q = .7) => filt(x, f, q, 'hp'), bp = (x, f, q = 1) => filt(x, f, q, 'bp');
  // Sägezahn / Rechteck ohne Aliasing
  const blep = (t, d) => t < d ? (t /= d, t + t - t * t - 1) : t > 1 - d ? (t = (t - 1) / d, t * t + t + t + 1) : 0;
  function saw(s, f, det = 0, vib = null) {
    let p = (rnd() + 1) / 2; const f0 = f * 2 ** (det / 1200);
    return fill(s, t => { const d = (vib ? f0 * vib(t) : f0) / SR; p += d; if (p >= 1) p -= 1; return 2 * p - 1 - blep(p, d); });
  }
  function square(s, f, w = .5) {
    let p = 0; const d = f / SR;
    return fill(s, () => { p += d; if (p >= 1) p -= 1; const q = (p + 1 - w) % 1; return (p < w ? 1 : -1) + blep(p, d) - blep(q, d); });
  }
  const dec = r => t => Math.exp(-t / r);
  const ad = (a, r) => t => Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / r);
  const fade = (b, s = .02) => { const n = Math.min(b.length, s * SR | 0); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; };
  function norm(o, peak = .9) {
    let m = 1e-6; for (const c of [o.l, o.r]) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]));
    mul(o.l, peak / m); if (o.r !== o.l) mul(o.r, peak / m); return o;
  }
  const mono = b => ({ l: b, r: b });
  const metal = (s, base, env) => { const fs = [2, 3, 4.16, 5.43, 6.79, 8.21].map(m => square(s, base * m)); return fill(s, (t, i) => fs.reduce((a, f) => a + f[i], 0) / 6 * env(t)); };

  // --- Schlagzeug und Effekte ---
  const kick = (len, hi, lo, drop, d, dr, click) => fade(drive(add(
    sweep(len, t => lo + (hi - lo) * Math.exp(-t / drop), t => Math.min(1, t / .001) * Math.exp(-t / d)),
    mul(hp(noise(.012, dec(.003)), 1500), click)), dr));
  const snare = (f, tone, ns, hpf, body) => fade(drive(add(
    mul(sweep(.3, t => f * (1 + .6 * Math.exp(-t / .012)), dec(tone)), body),
    mul(sweep(.2, t => f * 1.72 * (1 + .3 * Math.exp(-t / .01)), dec(tone * .7)), body * .5),
    hp(noise(.45, t => .7 * Math.exp(-t / ns) + .4 * Math.exp(-t / .012)), hpf)), 1.6));
  const D = {
    kick_rund: () => kick(.42, 190, 48, .03, .15, 1.6, .25),
    kick_hart: () => kick(.4, 340, 52, .022, .13, 3.4, .6),
    kick_tief: () => kick(1.1, 170, 41, .045, .42, 1.9, .2),
    kick_trocken: () => kick(.24, 260, 62, .018, .075, 2.2, .7),
    snare_fest: () => snare(188, .075, .1, 1500, .9),
    snare_knall: () => snare(222, .06, .13, 1100, 1.1),
    snare_staub: () => lp(snare(165, .06, .07, 900, .8), 5200),
    clap: () => { const e = t => (t < .033 ? Math.exp(-(t % .011) / .004) : Math.exp(-(t - .033) / .085)); return fade(add(bp(noise(.45, e), 1250, 1.1), mul(hp(noise(.45, e), 2600), .35))); },
    snap: () => fade(add(bp(noise(.25, t => (t < .012 ? .4 : Math.exp(-(t - .012) / .03))), 2300, 2.4), mul(sweep(.1, () => 1750, dec(.012)), .4))),
    rim: () => fade(drive(add(sweep(.12, () => 1720, dec(.009)), mul(sweep(.12, () => 820, dec(.016)), .8), mul(hp(noise(.02, dec(.003)), 3000), .5)), 1.8)),
    hat_zu: () => fade(hp(add(metal(.12, 215, dec(.022)), mul(noise(.12, dec(.018)), .5)), 7200)),
    hat_kurz: () => fade(hp(add(metal(.07, 260, dec(.01)), mul(noise(.07, dec(.009)), .7)), 8200)),
    hat_offen: () => fade(hp(add(metal(.5, 215, dec(.13)), mul(noise(.5, dec(.11)), .5)), 6800), .05),
    ride: () => fade(add(hp(metal(1.2, 300, dec(.38)), 5200), mul(sweep(1.2, () => 3480, dec(.2)), .05)), .1),
    crash: () => fade(hp(add(metal(2.4, 175, dec(.6)), noise(2.4, ad(.002, .62))), 3600), .2),
    shaker: () => fade(bp(noise(.13, ad(.03, .026)), 6800, 1.1)),
    tamburin: () => fade(hp(add(metal(.3, 480, ad(.002, .06)), mul(noise(.3, t => Math.exp(-t / .05) * (.6 + .4 * Math.sin(TAU * 34 * t))), .6)), 6500)),
    conga_hoch: () => fade(add(sweep(.4, t => 340 * (1 + .12 * Math.exp(-t / .02)), dec(.09)), mul(bp(noise(.05, dec(.006)), 1800, 1), .6))),
    conga_tief: () => fade(add(sweep(.5, t => 215 * (1 + .14 * Math.exp(-t / .025)), dec(.13)), mul(bp(noise(.05, dec(.007)), 1200, 1), .5))),
    tom: () => fade(drive(add(sweep(.6, t => 98 * (1 + .7 * Math.exp(-t / .04)), dec(.17)), mul(noise(.05, dec(.006)), .2)), 1.6)),
    cowbell: () => { const a = square(.35, 562), b = square(.35, 845); return fade(bp(fill(.35, (t, i) => (a[i] + b[i]) * (.7 * Math.exp(-t / .015) + .4 * Math.exp(-t / .09))), 1500, .9)); },
    holz: () => fade(add(sweep(.12, () => 1180, dec(.018)), mul(sweep(.1, () => 2510, dec(.008)), .3))),
    riser: () => { const s = 3.636, n = noise(s, t => (t / s) ** 1.8); const sw = sweep(s, t => 180 * 2 ** (t / s * 3.3), t => .18 * (t / s) ** 1.5); return fade(add(bp(n, t => 350 * 2 ** (t / s * 4.3), 1.6), sw), .03); },
    abwaerts: () => { const s = 3; return fade(bp(noise(s, t => (1 - t / s) ** 1.6), t => 7000 * 2 ** (-t / s * 5), 1.4), .2); },
    einschlag: () => fade(add(drive(sweep(2.6, t => 34 + 90 * Math.exp(-t / .07), dec(.7)), 2), mul(lp(noise(2.6, dec(.4)), t => 200 + 4200 * Math.exp(-t / .25)), .8)), .2),
    subfall: () => fade(drive(sweep(1.8, t => 30 + 95 * Math.exp(-t / .5), ad(.005, .8)), 1.5), .2),
    sog: () => { const c = hp(add(metal(1.8, 175, dec(.5)), noise(1.8, dec(.5))), 3200); return fade(c.reverse(), .01); },
    laser: () => fade(sweep(.4, t => 200 + 3200 * Math.exp(-t / .05), dec(.12))),
    knistern: () => { const p = fill(3, () => (Math.abs(rnd()) > .9994 ? rnd() * 3 : 0)); return fade(add(bp(p, 3200, .8), mul(lp(noise(3, () => .05), 2600), .6)), .3); },
  };

  // --- Instrumente ---
  // Endlos-Schleife einblenden, Länge ist ein Vielfaches der Schwingung
  function loopify(o, f, a, b, xf) {
    const per = SR / f, A = a * SR | 0, B = A + Math.round(Math.round((b - a) * SR / per) * per), X = xf * SR | 0;
    for (const c of o.l === o.r ? [o.l] : [o.l, o.r]) for (let i = 0; i < X; i++) { const w = i / X, k = B - X + i; c[k] = c[k] * Math.sqrt(1 - w) + c[A - X + i] * Math.sqrt(w); }
    o.loop = [A / SR, B / SR]; return o;
  }
  const wide = (n, spread, mk) => { // mehrere verstimmte Stimmen im Stereobild
    const L = [], R = []; let len = 0;
    for (let i = 0; i < n; i++) { const p = n > 1 ? i / (n - 1) : .5, b = mk((p * 2 - 1) * spread, i); L.push([b, Math.cos((.15 + .7 * p) * Math.PI / 2)]); R.push([b, Math.sin((.15 + .7 * p) * Math.PI / 2)]); len = b.length; }
    const mix = a => { const o = new Float32Array(len); for (const [b, g] of a) for (let i = 0; i < len; i++) o[i] += b[i] * g; return o; };
    return { l: mix(L), r: mix(R) };
  };
  const both = (o, f) => ({ l: f(o.l), r: f(o.r) });
  const env = (o, e) => { for (const c of [o.l, o.r]) for (let i = 0; i < c.length; i++) c[i] *= e(i / SR); return o; };

  function piano(f) {
    const len = 3.2, mk = side => {
      const o = buf(len);
      for (let n = 1; n <= 16; n++) {
        const fn = n * f * Math.sqrt(1 + .00035 * n * n); if (fn > 9000) break;
        const amp = n ** -1.15 * Math.exp(-fn / 2600) * (.35 + Math.abs(Math.sin(Math.PI * n / 7.3)));
        const T = 1.9 * (220 / f) ** .35 / (1 + .28 * n);
        for (const det of [side * .5 - .35, side * .5 + .45]) {
          const w = TAU * fn * 2 ** (det / 1200) / SR, k = 2 * Math.cos(w), ph = rnd() * .6;
          let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = amp; const de = Math.exp(-1 / (T * SR));
          for (let i = 0; i < o.length; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; o[i] += y * e; e *= de; }
        }
      }
      const h = lp(noise(.08, dec(.012)), 900);
      for (let i = 0; i < h.length; i++) o[i] += h[i] * .9;
      for (let i = 0; i < 160; i++) o[i] *= i / 160;
      return fade(o, .4);
    };
    return { l: mk(-1), r: mk(1) };
  }
  const VOW = { a: [[800, 1], [1150, .63], [2800, .16], [3500, .05]], e: [[430, 1], [1650, .3], [2700, .12], [3300, .05]], i: [[340, 1], [1900, .22], [2750, .12], [3700, .04]], o: [[450, 1], [800, .42], [2830, .1], [3500, .04]], u: [[325, 1], [700, .28], [2530, .05], [3500, .02]] };
  function voice(f, path, len, { h = 0, a = .008, hold = .16, rel = .16, glide = 0, takes = 2, vib = .006 } = {}) {
    const e = t => Math.min(1, t / a) * (t < hold ? 1 : Math.exp(-(t - hold) / rel));
    const at = t => { const x = Math.min(.9999, t / Math.min(len, hold + rel)) * (path.length - 1), i = x | 0; return [path[i], path[Math.min(i + 1, path.length - 1)], x - i]; };
    return wide(takes, 7, (det, k) => {
      const vr = 5.2 + k * .5, src = saw(len, f, det, t => (1 + vib * Math.min(1, t / .25) * Math.sin(TAU * vr * t + k * 2)) * 2 ** (-glide * Math.exp(-t / .035) / 12));
      const air = noise(len, t => .05 + h * Math.exp(-t / .045));
      for (let i = 0; i < src.length; i++) src[i] += air[i];
      const s = lp(src, 3400, .6), out = new Float32Array(s.length);
      for (let q = 0; q < 4; q++) {
        const fc = t => { const [x, y, m] = at(t); return 1.1 * (VOW[x][q][0] * (1 - m) + VOW[y][q][0] * m); };
        const b = bp(s, fc, [7, 9, 14, 16][q]);
        for (let i = 0; i < b.length; i++) { const [x, y, m] = i % 64 ? [0, 0, 0] : at(i / SR); if (x) out.g = VOW[x][q][1] * (1 - m) + VOW[y][q][1] * m; out[i] += b[i] * out.g; }
      }
      for (let i = 0; i < out.length; i++) out[i] = (out[i] + s[i] * .035) * e(i / SR);
      return fade(out, .03);
    });
  }
  const I = {
    piano: f => piano(f),
    epiano: f => { const mk = s => fill(2.6, t => { const w = TAU * f * (1 + s * .0006) * t; return (Math.sin(w + 1.5 * Math.exp(-t / .35) * Math.sin(w)) + .22 * Math.exp(-t / .05) * Math.sin(w * 14)) * Math.exp(-t / .9) * Math.min(1, t / .003) * (1 + s * .16 * Math.sin(TAU * 4.6 * t)); }); return both({ l: mk(-1), r: mk(1) }, b => fade(b, .3)); },
    orgel: f => loopify(env(wide(2, 4, (d, k) => { const g = f * 2 ** (d / 1200); return fill(3, t => [[.5, .5], [1, 1], [1.5, .35], [2, .6], [3, .3], [4, .22]].reduce((a, [m, v]) => a + v * Math.sin(TAU * g * m * t + k), 0) + .5 * Math.exp(-t / .02) * Math.sin(TAU * g * 6 * t)); }), t => Math.min(1, t / .004)), f / 2, .8, 2.7, .3),
    pluck: f => both(wide(3, 11, d => saw(1, f, d)), b => { const o = lp(b, t => 260 + Math.min(9000, f * 14) * Math.exp(-t / .07), 1.4); for (let i = 0; i < o.length; i++) o[i] *= Math.exp(-i / SR / .2) * Math.min(1, i / 60); return fade(o, .05); }),
    glocke: f => { const mk = s => fill(2.8, t => { const w = TAU * f * (1 + s * .0008) * t; return Math.min(1, t / .002) * (Math.sin(w + 2.1 * Math.exp(-t / .3) * Math.sin(w * 3.501)) * Math.exp(-t / .75) + .35 * Math.sin(w * 2.002) * Math.exp(-t / .4)); }); return both({ l: mk(-1), r: mk(1) }, b => fade(b, .3)); },
    flaeche: f => loopify(both(wide(6, 13, d => saw(6, f, d)), b => { const o = lp(b, t => 520 + f * 1.4 + 380 * Math.sin(TAU * t / 4.7), .8); for (let i = 0; i < o.length; i++) o[i] *= Math.min(1, i / SR / .05); return o; }), f, 1.8, 5.6, .9),
    streicher: f => loopify(both(wide(5, 16, (d, k) => saw(5, f, d, t => 1 + .0035 * Math.min(1, t) * Math.sin(TAU * (4.8 + k * .3) * t + k))), b => { const o = hp(lp(b, 3600, .7), 180); for (let i = 0; i < o.length; i++) o[i] *= Math.min(1, i / SR / .035); return o; }), f, 1.5, 4.7, .7),
    stab: f => both(wide(5, 19, d => add(saw(.7, f, d), mul(saw(.7, f * 2, -d), .4))), b => { const o = lp(b, t => 500 + 6500 * Math.exp(-t / .11), 1.6); for (let i = 0; i < o.length; i++) o[i] *= Math.exp(-i / SR / .19) * Math.min(1, i / 60); return fade(drive(mul(o, .5), 1.4), .05); }),
    hoover: f => loopify(both(wide(6, 26, (d, k) => saw(4, f * (k % 3 === 0 ? .5 : 1), d, t => 2 ** ((-5 * Math.exp(-t / .05) + .12 * Math.sin(TAU * 5.5 * t + k)) / 12))), b => { const o = drive(mul(hp(lp(b, 4800, .8), 130), .45), 2); for (let i = 0; i < o.length; i++) o[i] *= Math.min(1, i / 200); return o; }), f / 2, 1, 3.7, .6),
    lead: f => loopify(both(wide(3, 8, d => add(saw(3, f, d, t => 1 + .005 * Math.min(1, t / .4) * Math.sin(TAU * 5.4 * t)), mul(square(3, f * 2 ** (d / 1200), .35), .4))), b => { const o = lp(b, t => 1400 + 3200 * Math.exp(-t / .25), 1.1); for (let i = 0; i < o.length; i++) o[i] *= Math.min(1, i / 200); return o; }), f, 1, 2.8, .5),
    sub: f => loopify(mono(drive(fill(2, t => (Math.sin(TAU * f * t) + .16 * Math.sin(TAU * 2 * f * t) + .07 * Math.sin(TAU * 3 * f * t)) * Math.min(1, t / .006)), 1.3)), f, .8, 1.8, .2),
    reese: f => loopify(both(wide(4, 17, d => saw(5, f, d)), b => { const s = fill(5, t => .75 * Math.sin(TAU * f * t)); return drive(mul(add(lp(b, t => 460 + 260 * Math.sin(TAU * t / 1.9), 1.2), s), .6), 1.8); }), f, 1, 4.8, .8),
    orgelbass: f => mono(fade(drive(fill(.7, t => Math.min(1, t / .002) * (Math.sin(TAU * f * t) * Math.exp(-t / .3) + .55 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / .16) + .4 * Math.sin(TAU * 3 * f * t) * Math.exp(-t / .09) + .22 * Math.sin(TAU * 5 * f * t) * Math.exp(-t / .04))), 1.7), .08)),
    acid: f => mono(fade(drive(fill(.55, (t => { const s = lp(saw(.55, f), u => 140 + 2600 * Math.exp(-u / .075), 7); return (u, i) => s[i] * Math.exp(-u / .22) * Math.min(1, u / .002); })()), 1.6), .04)),
    v_ah: f => voice(f, ['a', 'a'], .7),
    v_oh: f => voice(f, ['o', 'o'], .7, { a: .01 }),
    v_uh: f => voice(f, ['u', 'u'], .8, { a: .012, hold: .22 }),
    v_hey: f => voice(f, ['e', 'e', 'i'], .7, { h: .7, glide: 3, a: .012 }),
    v_yeah: f => voice(f, ['i', 'a', 'a'], .9, { glide: 4, hold: .28, rel: .18 }),
    v_wow: f => voice(f, ['u', 'a', 'u'], .9, { hold: .3, glide: 2 }),
    chor: f => loopify(voice(f, ['a', 'a'], 4, { a: .05, hold: 9, takes: 4, vib: .008 }), f, 1.2, 3.8, .7),
  };
  return {
    SR, drums: Object.keys(D),
    drum: id => { seed = 7; return norm(mono(D[id]())); },
    note: (id, midi) => { seed = 11 + midi; const o = I[id](hz(midi)), n = norm(o); return { l: n.l, r: n.r, loop: o.loop || null }; },
    inst: Object.keys(I),
  };
})();
if (typeof module !== 'undefined') module.exports = Klang;
