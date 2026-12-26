/* Audio-Engine: spielt Pads und Loops über einen beliebigen AudioContext,
   live genauso wie offline für den WAV-Export. */
const INST = { // w: tiefste Grundton-Lage, g: Pegel, rel: Ausklang (Dauertöne), one: läuft immer aus, h/e: Hall/Echo
  piano: { n: 'Filzklavier', w: 58, g: .5, one: 1, h: .5, e: .15 }, epiano: { n: 'E-Piano', w: 56, g: .36, one: 1, h: .45, e: .3 },
  orgel: { n: 'Orgel', w: 56, g: .3, rel: .05, h: .3, e: .1 }, pluck: { n: 'Pluck', w: 58, g: .5, one: 1, h: .5, e: .6 },
  glocke: { n: 'Glocke', w: 60, g: .28, one: 1, h: .7, e: .5 }, flaeche: { n: 'Fläche', w: 55, g: .42, rel: .3, h: .6, e: .1 },
  streicher: { n: 'Streicher', w: 56, g: .4, rel: .22, h: .6, e: .1 }, stab: { n: 'Rave-Stab', w: 56, g: .4, one: 1, h: .45, e: .4 },
  hoover: { n: 'Hoover', w: 52, g: .3, rel: .06, h: .4, e: .3 }, lead: { n: 'Lead', w: 58, g: .32, rel: .07, h: .4, e: .5 },
  sub: { n: 'Sub', w: 28, g: .5, rel: .04, h: 0, e: 0, mono: 1 }, reese: { n: 'Reese', w: 28, g: .33, rel: .05, h: 0, e: 0, mono: 1 },
  orgelbass: { n: 'Orgelbass', w: 29, g: .5, one: 1, h: .04, e: 0, mono: 1 }, acid: { n: 'Acid', w: 33, g: .4, one: 1, h: .08, e: .12, mono: 1 },
  v_ah: { n: 'Ah', w: 57, g: .6, one: 1, h: .55, e: .55, voc: 1 }, v_oh: { n: 'Oh', w: 57, g: .5, one: 1, h: .55, e: .55, voc: 1 },
  v_uh: { n: 'Uh', w: 57, g: .5, one: 1, h: .6, e: .55, voc: 1 }, v_hey: { n: 'Hey', w: 57, g: .55, one: 1, h: .4, e: .5, voc: 1 },
  v_yeah: { n: 'Yeah', w: 57, g: .55, one: 1, h: .45, e: .5, voc: 1 }, v_wow: { n: 'Wow', w: 57, g: .5, one: 1, h: .5, e: .5, voc: 1 },
  chor: { n: 'Chor', w: 57, g: .4, rel: .3, h: .7, e: .2 },
};
const DRUM = { // Name, Pegel, Hall
  kick_rund: ['Kick rund', .8, 0], kick_hart: ['Kick hart', .68, 0], kick_tief: ['Kick tief', .66, 0], kick_trocken: ['Kick trocken', .84, 0],
  snare_fest: ['Snare', .6, .18], snare_knall: ['Snare Knall', .62, .16], snare_staub: ['Snare Staub', .62, .2], clap: ['Clap', .62, .25], snap: ['Snap', .5, .3], rim: ['Rim', .4, .15],
  hat_zu: ['Hat zu', .34, 0], hat_kurz: ['Hat kurz', .34, 0], hat_offen: ['Hat offen', .3, .04], ride: ['Ride', .2, .05], crash: ['Crash', .36, .3],
  shaker: ['Shaker', .26, .04], tamburin: ['Tamb', .3, .08], conga_hoch: ['Conga hoch', .42, .15], conga_tief: ['Conga tief', .46, .12], tom: ['Tom', .6, .15], cowbell: ['Cowbell', .3, .1], holz: ['Holz', .4, .2],
  riser: ['Riser', .4, .3], abwaerts: ['Abwärts', .35, .3], einschlag: ['Impact', .75, .35], subfall: ['Sub-Fall', .7, 0], sog: ['Sog', .5, .3], laser: ['Laser', .35, .4], knistern: ['Knistern', .4, 0],
};
const FX_IDS = ['riser', 'abwaerts', 'einschlag', 'subfall', 'sog', 'laser', 'knistern'];
const mod = (a, b) => ((a % b) + b) % b;
const midiBase = (inst, key) => { const w = INST[inst].w; return w + mod(key - w, 12); };
function chordNotes(inst, key, root, qual) { // enge Lage, dazu der Grundton eine Oktave tiefer
  const lo = INST[inst].w - 1, pc = key + root, ns = QUAL[qual].map(q => lo + mod(pc + q - lo, 12)).sort((a, b) => a - b);
  return [...new Set([lo - 12 + mod(pc - lo, 12), ...ns])];
}

const Buffers = {
  map: new Map(), samples: new Map(),
  make(o) { const st = o.l !== o.r, b = new AudioBuffer({ length: o.l.length, numberOfChannels: st ? 2 : 1, sampleRate: Klang.SR }); b.copyToChannel(o.l, 0); if (st) b.copyToChannel(o.r, 1); return { b, loop: o.loop }; },
  drum(id) { const k = 'd' + id; if (!this.map.has(k)) this.map.set(k, this.make(Klang.drum(id))); return this.map.get(k); },
  note(i, m) { const r = Math.round(m / 4) * 4, k = i + r; if (!this.map.has(k)) this.map.set(k, this.make(Klang.note(i, r))); return { ...this.map.get(k), rate: 2 ** ((m - r) / 12) }; },
  // welche Klänge braucht ein Song? -> Liste zum Vorberechnen
  needs(song) {
    const out = new Map(), n = (i, m) => { const r = Math.round(m / 4) * 4; out.set(i + r, () => this.note(i, r)); }, d = id => out.set('d' + id, () => this.drum(id));
    const snd = (s, p = 0, key = song.key) => { const [t, a, b, c] = s.split(':'); if (t === 'd' && DRUM[a]) d(a); if (t === 'n') n(a, midiBase(a, key) + +b + p); if (t === 'c') chordNotes(a, key, +b, c).forEach(m => n(a, m + p)); if (t === 'l' || t === 'f') loopSteps(s).sounds.forEach(x => snd(x, 0, loopKey(song, a))); };
    song.pads.forEach(p => snd(p.s, p.p)); d('rim');
    return [...out].filter(([k]) => !this.map.has(k)).map(x => x[1]);
  },
};
const isLoop = p => p.s[0] === 'l' || (p.s[0] === 'f' && p.m === 'loop') || (p.s[0] === 's' && p.m === 'loop');
// Dur-Loops in Moll-Songs (und umgekehrt) in die parallele Tonart legen, damit alles zusammenpasst
function loopKey(song, kitId) { const sc = id => KITS.find(k => k.id === id)?.scale, a = sc(song.kit), b = sc(kitId); return a === b ? song.key : mod(song.key + (a === 'moll' ? 3 : -3), 12); }
const LoopCache = {};
function loopSteps(id) { // Loop -> Liste je Sechzehntel
  if (LoopCache[id]) return LoopCache[id];
  if (id[0] === 'f') { // Ausschnitt aus mehreren Spuren
    const [, kid, roles, from, len] = id.split(':'), Ls = [...roles].map(r => loopSteps(`l:${kid}:${r}`)), sounds = new Set();
    const steps = Array.from({ length: +len }, (_, i) => Ls.flatMap(L => L.steps[(i + +from) % L.len])); steps.flat().forEach(x => sounds.add(x.s));
    return LoopCache[id] = { len: +len, steps, sounds };
  }
  const [, kid, r] = id.split(':'), kit = KITS.find(k => k.id === kid), def = kit.loops[+r], steps = Array.from({ length: def.len }, () => []), sounds = new Set();
  const put = (s, x) => { steps[s].push(x); sounds.add(x.s); };
  for (const [d, pat] of Object.entries(def.d || {})) for (let s = 0; s < def.len; s++) { const v = { x: 1, o: .62, '-': .32 }[pat[s % pat.length]]; if (v) put(s, { s: 'd:' + d, v, l: 1 }); }
  for (const t of def.t || []) for (const [s, l, n] of t.n || t.c) put(s, { s: t.n ? `n:${t.i}:${n}` : `c:${t.i}:${kit.chords[n].join(':')}`, v: t.v, l });
  return LoopCache[id] = { len: def.len, steps, sounds };
}

class Engine {
  constructor(ctx, song) {
    this.ctx = ctx; this.song = song; this.groups = {}; this.strips = {};
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const f = (type, freq, q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = freq; n.Q.value = q; return n; };
    this.g = g;
    this.drums = g(); this.duck = g(); this.musik = g(); this.pre = g(.85);
    this.hp = f('highpass', 10); this.lp = f('lowpass', 20000);
    const comp = ctx.createDynamicsCompressor(), lim = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 2.5; comp.attack.value = .012; comp.release.value = .16; comp.knee.value = 10;
    lim.threshold.value = -3; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; lim.knee.value = 0;
    this.out = g(.92); const air = f('highshelf', 4500); air.gain.value = 2.5;
    this.drums.connect(this.pre); this.duck.connect(this.musik).connect(this.pre);
    this.pre.connect(this.hp).connect(this.lp).connect(air).connect(comp).connect(lim).connect(this.out).connect(ctx.destination);
    // Hall
    this.hallIn = g(); this.hallOut = g(); const con = ctx.createConvolver(), n = 2.6 * ctx.sampleRate | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate, a = Math.max(.06, .65 * Math.exp(-t / .5)); y += a * ((Math.random() * 2 - 1) - y); d[i] = y * Math.exp(-t / .55) * Math.min(1, t / .012); } }
    con.buffer = ir; this.hallIn.connect(f('highpass', 260)).connect(con).connect(this.hallOut).connect(this.duck);
    // Echo, punktierte Achtel, wandert links/rechts
    this.echoIn = g(); this.echoOut = g(); this.dl = ctx.createDelay(2); this.dr = ctx.createDelay(2); const fb = g(.42), tone = f('lowpass', 2800), low = f('highpass', 350), pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(); pl.pan.value = -.7; pr.pan.value = .7;
    this.echoIn.connect(low).connect(this.dl); this.dl.connect(pl).connect(this.echoOut); this.dl.connect(this.dr); this.dr.connect(pr).connect(this.echoOut); this.dr.connect(tone).connect(fb).connect(this.dl); this.echoOut.connect(this.duck);
    this.fx(true);
  }
  fx(now) {
    const { fx, bpm } = this.song, t = this.ctx.currentTime, set = (p, v) => now ? p.value = v : p.setTargetAtTime(v, t, .02);
    set(this.drums.gain, fx.drums ** 1.6 * 1.45); set(this.musik.gain, fx.musik ** 1.6 * 1.45); set(this.hallOut.gain, fx.hall * 1.5); set(this.echoOut.gain, fx.echo * .9);
    const x = Math.abs(fx.filter - .5) < .03 ? 0 : (fx.filter - .5) * 2;
    set(this.lp.frequency, x < 0 ? 20000 * (130 / 20000) ** -x : 20000); set(this.hp.frequency, x > 0 ? 10 * (4500 / 10) ** Math.sqrt(x) : 10);
    this.lp.Q.value = x < 0 ? 2 : .7; this.hp.Q.value = x > 0 ? 2 : .7;
    set(this.dl.delayTime, 45 / bpm); set(this.dr.delayTime, 45 / bpm);
  }
  strip(key, bus, level, h, e) {
    if (this.strips[key]) return this.strips[key];
    const s = this.g(level); s.connect(bus);
    if (h) { const n = this.g(h); s.connect(n).connect(this.hallIn); } if (e) { const n = this.g(e); s.connect(n).connect(this.echoIn); }
    return this.strips[key] = s;
  }
  choke(group, t) { const l = this.groups[group]; if (l) for (const h of l) if (h.t <= t) h.stop(t, .012); this.groups[group] = l ? l.filter(h => h.t > t) : []; }
  voice({ b, loop, rate = 1, off = 0, len }, dest, t, v, dur, rel, group) {
    const { ctx } = this, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; src.playbackRate.value = rate;
    if (loop) { src.loop = true; [src.loopStart, src.loopEnd] = loop; }
    g.gain.value = v; src.connect(g).connect(dest); src.start(t, off);
    const h = { t, stop: (at, r = rel) => { at = Math.max(at, t + .01); g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(0, at, r); src.stop(at + r * 7); }, kill: () => src.stop(0) };
    this.log?.push(h);
    if (len) { h.stop(t + len / rate - .015, .005); } else if (rel && dur != null) h.stop(t + Math.max(dur, .07));
    src.onended = () => g.disconnect();
    if (group) (this.groups[group] ||= []).push(h);
    return h;
  }
  /* Klang abspielen. dur in Sekunden, null = solange gedrückt. Gibt { stop(t) } zurück. */
  play(pad, t, vel = 1, dur = null, own = '') { // own: Loops und Finger schneiden sich nicht gegenseitig ab
    const { bpm, fx } = this.song, key = pad.k ?? this.song.key, [k, a, b, c] = pad.s.split(':'), v = vel * pad.v, hs = [];
    if (k === 'd' && DRUM[a]) {
      const [, lvl, hall] = DRUM[a], o = Buffers.drum(a), isFx = FX_IDS.includes(a);
      if (a.startsWith('hat')) this.choke('hat', t);
      let rate = 2 ** (pad.p / 12); if (a === 'riser') rate *= 3.636 / (480 / bpm);
      this.voice({ ...o, rate }, this.strip(a, isFx ? this.duck : this.drums, lvl, hall, isFx ? .2 : 0), t, v, null, .02, a.startsWith('hat') ? 'hat' : 'd' + a);
      if (a.startsWith('kick') && fx.pump > .02) { const d = this.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(1 - fx.pump * .92 * Math.min(1, v), t, .006); d.setTargetAtTime(1, t + .06, 15 / bpm * .75); }
    } else if (k === 'n' || k === 'c') {
      const I = INST[a]; if (!I) return { stop() {} };
      const ns = k === 'n' ? [midiBase(a, key) + +b] : chordNotes(a, key, +b, c), grp = k === 'c' ? own + 'c' + a : I.mono || I.voc ? own + 'm' + a : null, st = this.strip(a, this.duck, I.g, I.h, I.e);
      if (I.voc) for (const x in this.groups) if (x.startsWith(own + 'mv_')) this.choke(x, t);
      if (grp) this.choke(grp, t);
      ns.forEach((m, i) => hs.push(this.voice(Buffers.note(a, m + pad.p), st, t + i * (k === 'c' && I.one && a !== 'stab' ? .006 : 0), v * (ns.length > 1 ? .62 : 1), dur, I.one ? 0 : I.rel, grp)));
      if (I.one) hs.length = 0;
    } else if (k === 's') { // eigener Sound, optional Stück c -> s:id:nr:anzahl
      const smp = Buffers.samples.get(a); if (!smp) return { stop() {} };
      const n = +c || 1, i = +b || 0, d = smp.duration / n; this.choke('s' + a, t);
      hs.push(this.voice({ b: pad.r ? (smp.rev ||= revBuf(smp)) : smp, off: pad.r ? smp.duration - (i + 1) * d : i * d, len: d, rate: 2 ** (pad.p / 12) }, this.strip('eigen', this.duck, .8, .25, .25), t, v, null, .012, 's' + a));
      return { len: d / 2 ** (pad.p / 12), stop: at => hs.forEach(h => h.stop(at)) };
    } else if (k === 'f' || k === 'l') { // ganzer Lied-Fitzel auf einmal
      const L = loopSteps(pad.s), sd = 15 / bpm, own = 'p' + (this.nr = (this.nr || 0) % 48 + 1) + ':', log = this.log = [];
      for (let i = 0; i < L.len; i++) if (L.steps[i].length) this.loopStep(pad, i, t + warp(i, this.song.swing) * sd, sd, own);
      this.log = null; return { len: L.len * sd, stop: at => log.forEach(h => h.t > at ? h.kill() : h.stop(at, .02)) };
    }
    return { stop: at => hs.forEach(h => h.stop(at)) };
  }
  loopStep(pad, step, t, sd, own = pad.s) { const L = loopSteps(pad.s), k = loopKey(this.song, pad.s.split(':')[1]); for (const x of L.steps[step % L.len]) this.play({ s: x.s, p: pad.p && x.s[0] !== 'd' ? pad.p : 0, v: pad.v, k }, t, x.v, x.l * sd, own); }
  stopOwn(own, t) { for (const g in this.groups) if (g.startsWith(own)) { for (const h of this.groups[g]) h.t > t ? h.kill() : h.stop(t, .015); this.groups[g] = []; } }
  silence(t) { this.stopOwn('', t); }
  // einen Schritt eines laufenden Loop-Pads spielen; rel zählt ab dem Start des Loops
  liveStep(p, rel, t, sd) { if (p.s[0] !== 's') return this.loopStep(p, rel, t, sd); const smp = Buffers.samples.get(p.s.split(':')[1]); if (!smp) return; const n = Math.max(1, Math.round(smp.duration / (+p.s.split(':')[3] || 1) / 2 ** (p.p / 12) / sd)); if (mod(rel, n) === 0) this.play(p, t); }
}
function revBuf(b) { const r = new AudioBuffer({ length: b.length, numberOfChannels: 1, sampleRate: b.sampleRate }); r.copyToChannel(b.getChannelData(0).slice().reverse(), 0); return r; }

// Swing: jede zweite Sechzehntel kommt später. Rechnet zwischen "gerade" und "gespielt" um (in Schritten)
const swMid = sw => .5 + sw * .17;
const warp = (s, sw) => { const e = Math.floor(s / 2) * 2, x = (s - e) / 2, m = swMid(sw); return e + 2 * (x < .5 ? x * 2 * m : m + (x - .5) * 2 * (1 - m)); };
const unwarp = (s, sw) => { const e = Math.floor(s / 2) * 2, x = (s - e) / 2, m = swMid(sw); return e + 2 * (x < m ? x / m / 2 : .5 + (x - m) / (1 - m) / 2); };

/* Ganzen Song offline rendern */
async function renderSong(song) {
  const sd = 15 / song.bpm, total = song.arr.reduce((a, p) => a + song.parts[p].bars * 16, 0), len = total * sd + 3;
  const ctx = new OfflineAudioContext(2, Math.ceil(len * 44100), 44100), eng = new Engine(ctx, song);
  for (const f of Buffers.needs(song)) f();
  let s0 = 0, ls = 0, prev = -1;
  for (const pi of song.arr) {
    const part = song.parts[pi]; if (pi !== prev) ls = s0; prev = pi;
    for (let s = 0; s < part.bars * 16; s++) {
      const t = .02 + warp(s0 + s, song.swing) * sd;
      for (const l of part.loops) if (onBoard(song, l) && isLoop(song.pads[l])) eng.liveStep(song.pads[l], s0 + s - ls, t, sd);
      for (const e of part.ev) if (onBoard(song, e.p) && Math.floor(e.s) === s) eng.play(song.pads[e.p], .02 + warp(s0 + e.s, song.swing) * sd, e.v, e.l * sd);
    }
    s0 += part.bars * 16;
  }
  return ctx.startRendering();
}
function wavBlob(ab) {
  const n = ab.length, L = ab.getChannelData(0), R = ab.getChannelData(1), v = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, ab.sampleRate, true); v.setUint32(28, ab.sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Blob([v], { type: 'audio/wav' });
}
