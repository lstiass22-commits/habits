{
const $ = id => document.getElementById(id), h = (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ''), '');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clone = o => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const NOTE_S = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], NOTE_F = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const kitOf = s => KITS.find(k => k.id === s.kit) || KITS[0];
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

// ---------- Zustand ----------
let S = newSong(KITS[0], true), cur = 2, sel = null, sheet = null, hist = [], clearing = false, quant = 1, metro = true, known = false, at = 0;
function valid(o) { return o && o.v === 1 && Array.isArray(o.pads) && (o.pads.length === 64 || o.pads.length === 96) && Array.isArray(o.parts) && o.parts.length === 4 && KITS.some(k => k.id === o.kit) && Array.isArray(o.arr); }
// ---------- Launchpads: jedes speichert sich nach jeder Änderung von selbst ----------
let songs = null;
const lib = {
  state: '', chain: Promise.resolve(),
  touch() { if (!S.id) S.id = uid(); known = true; at = Date.now(); lib.dirty = true; clearTimeout(lib.t); lib.t = setTimeout(lib.flush, 1500); lib.show('Wird gespeichert'); },
  flush() { // nacheinander, nie zwei Schreibvorgänge für dasselbe Launchpad gleichzeitig
    clearTimeout(lib.t); if (!lib.dirty) return lib.chain; lib.dirty = false; const c = clone(S); c.parts.forEach(p => p.ev.forEach(e => delete e.nb));
    const o = { id: S.id, name: S.name.trim() || 'Ohne Namen', at, json: JSON.stringify(c) };
    const had = (songs || []).find(x => x.id === o.id); if (had && had.json === o.json && had.name === o.name) { lib.show(`Alles gespeichert ${Speicher.where()}`); return lib.chain; }
    songs = [o, ...(songs || []).filter(x => x.id !== o.id)];
    return lib.chain = lib.chain.then(() => lib.gone.has(o.id) || Speicher.saveSong(o)).then(() => { if (!lib.dirty) lib.show(`Alles gespeichert ${Speicher.where()}`); }, () => { lib.show('Speichern hat nicht geklappt, der Stand bleibt auf diesem Gerät'); if (!lib.warned) { lib.warned = true; toast('Speichern hat gerade nicht geklappt'); } });
  },
  gone: new Set(), show(t) { lib.state = t; const e = $('libState'); if (e) e.textContent = t; },
  async load() { let l; try { l = await Speicher.songs(); } catch { songs ||= []; toast('Deine Launchpads sind gerade nicht erreichbar'); return false; } const m = new Map(); for (const x of [...l, ...(songs || [])]) if (!lib.gone.has(x.id) && (!m.has(x.id) || m.get(x.id).at < x.at)) m.set(x.id, x); songs = [...m.values()].sort((x, y) => y.at - x.at); return true; },
  open(x) { let o; try { o = JSON.parse(x.json); } catch {} if (!valid(o)) { toast('Dieses Launchpad lässt sich nicht öffnen'); return false; } if (T.on) stop(); lib.flush(); o.id = x.id; o.name = x.name; useSong(o, true); at = x.at; known = true; draft.now(); return true; },
  create(size, kit = kitOf(S), demo = size === 64) { if (T.on) stop(); if (known) lib.flush(); const o = newSong(kit, demo), used = new Set((songs || []).map(x => x.name)); o.size = size; let n = (songs || []).length + 1; while (used.has('Launchpad ' + n)) n++; o.name = demo && kit !== kitOf(S) ? kit.name : 'Launchpad ' + n; useSong(o); draft.save(); lib.flush(); },
  async remove(id) { lib.gone.add(id); songs = (songs || []).filter(x => x.id !== id); if (S.id === id) { clearTimeout(lib.t); lib.dirty = false; if (!(songs[0] && lib.open(songs[0]))) { useSong(newSong(KITS[0], true)); known = false; at = 0; try { localStorage.removeItem('pad-entwurf'); } catch {} clearTimeout(draft.t); } } await lib.chain; await Speicher.delSong(id); },
};
function adopt(o) { while (o.pads.length < 96) o.pads.push(emptyPad()); o.size = SIZES.includes(o.size) ? o.size : 64; o.names ??= true; return o; }
const B = i => onBoard(S, i), free = () => S.size !== 64;
const draft = { save() { clearTimeout(draft.t); draft.t = setTimeout(draft.now, 400); lib.touch(); }, now() { try { localStorage.setItem('pad-entwurf', JSON.stringify({ S, cur, quant, metro, at })); } catch {} }, load(d) { if (d && valid(d.S)) { S = adopt(d.S); cur = d.cur | 0; quant = d.quant ?? 1; metro = d.metro ?? true; at = d.at || Date.now(); S.id ||= uid(); known = true; } } };
const remember = () => { hist.push(JSON.stringify({ pads: S.pads, parts: S.parts, arr: S.arr })); if (hist.length > 50) hist.shift(); };
const noteName = pc => { const major = mod(pc_key() + (kitOf(S).scale === 'moll' ? 3 : 0), 12); return ([5, 10, 3, 8, 1].includes(major) ? NOTE_F : NOTE_S)[mod(pc, 12)]; };
const pc_key = () => S.key, keyName = () => noteName(S.key) + (kitOf(S).scale === 'moll' ? '-Moll' : '-Dur');

function label(p) {
  const [t, a, b, c] = p.s.split(':'), sh = p.p ? ` ${p.p > 0 ? '+' : '−'}${Math.abs(p.p)}` : '';
  if (!t) return ['', ''];
  if (t === 'f') { const f = FBY.get(p.s); return [f ? f.n : 'Fitzel', f ? f.kit.name : '']; }
  if (t === 'd') return [DRUM[a]?.[0] || '?', sh];
  if (t === 'l') return [ROLES[+b], a === S.kit ? '' : KITS.find(k => k.id === a)?.name || ''];
  if (t === 'n') { const n = noteName(S.key + +b + p.p); return INST[a].voc || INST[a].mono ? [INST[a].voc ? INST[a].n : n, INST[a].voc ? n : ''] : [n, '']; }
  if (t === 'c') return [noteName(S.key + +b + p.p), c || 'dur'];
  if (t === 's') { const m = Buffers.samples.get(a); return [m ? m.name : 'Fehlt', (+c > 1 ? `${+b + 1}/${c}` : '') + sh]; }
  return ['Leer', ''];
}

// ---------- Audio und Transport ----------
let ctx, eng; const viz = [];
const T = { on: false, song: false, rec: false, at: 0, as: 0, next: 0, start: 0, ls: 0, live: new Set(), org: new Map(), queued: null, pos: 0, count: 0, pass: -1 };
const sd = () => 15 / S.bpm, timeOf = s => T.at + (warp(s, S.swing) - T.as) * sd(), stepAt = t => unwarp(T.as + (t - T.at) / sd(), S.swing);
function audio() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); eng = new Engine(ctx, S);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
// iPhone und iPad: Web-Audio folgt dem Stummschalter, normale Medien nicht. Eine leise Endlosdatei schaltet um.
const quiet = (() => {
  if (!/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return null;
  const n = 8000, v = new DataView(new ArrayBuffer(44 + n)), w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  const a = new Audio(URL.createObjectURL(new Blob([v], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); return a;
})();
let lastT = -1, lastMove = 0; const stuck = () => ctx && (ctx.state !== 'running' || performance.now() - lastMove > 700);
function rebuild() { if (T.on) stop(); busy.clear(); held.clear(); try { ctx.close(); } catch {} ctx = null; audio(); lastT = -1; lastMove = performance.now(); }
function wake() { // bei jeder echten Berührung: läuft der Ton noch?
  if (!ctx) return; if (quiet?.paused) quiet.play().catch(() => {});
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, wake, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) quiet?.pause(); else if (ctx) setTimeout(() => { if (stuck()) { paintStart(); $('power').hidden = false; } }, 900); });
const wait = ms => new Promise(r => setTimeout(r, ms));
function chime() { S.pads.length && [0, .09, .18].forEach((d, i) => eng.play({ s: `n:piano:${[0, 7, 12][i]}`, p: 0, v: .9 }, ctx.currentTime + .03 + d, 1)); }
async function power() { // aus einem Klick heraus aufrufen, nur dann gibt der Browser den Ton frei
  if (ctx && stuck()) rebuild(); else audio(); quiet?.play().catch(() => {}); chime();
  const t = ctx.currentTime; await wait(600); if (ctx.currentTime > t) return true;
  await ctx.resume().catch(() => {}); await wait(300); return ctx.currentTime > t;
}
function start(countIn) {
  audio(); T.on = true; T.at = ctx.currentTime + .03 + (countIn ? 16 * sd() : 0); T.as = 0; T.next = T.start = T.ls = 0; T.queued = null; T.live = new Set(); T.org.clear(); T.pass = -1;
  if (countIn) for (let i = 0; i < 4; i++) { const t = T.at - (4 - i) * 4 * sd(); tick(t, i === 0); viz.push({ t, f: () => $('dPos').textContent = 4 - i }); }
  if (T.song) { T.pos = 0; setCur(S.arr[0] ?? 0); }
  clearInterval(T.iv); T.iv = setInterval(sched, 25); sched(); ui();
}
function stop() { const wasRec = T.rec; T.on = T.rec = T.song = false; clearInterval(T.iv); T.live.clear(); T.org.clear(); T.queued = null; viz.length = 0; eng?.silence(ctx.currentTime); busy.clear(); ui(); if (wasRec) draft.save(); }
function tick(t, hi) { eng.play({ s: 'd:rim', p: hi ? 7 : 0, v: .7 }, t, 1); }
const partLen = () => S.parts[cur].bars * 16;
function sched() {
  while (T.on && timeOf(T.next) < ctx.currentTime + .14) { one(T.next); T.next++; }
}
function one(s) {
  let r = s - T.start;
  if (T.queued != null && r % 16 === 0) { setCur(T.queued); T.queued = null; T.start = T.ls = s; T.org.clear(); r = 0; }
  else if (r >= partLen()) {
    T.start = s; r = 0;
    if (T.song) { T.pos++; if (T.pos >= S.arr.length) { const t = timeOf(s); viz.push({ t, f: () => { stop(); toast('Song zu Ende'); } }); T.next = 1e9; return; } if (S.arr[T.pos] !== cur) { setCur(S.arr[T.pos]); T.ls = s; T.org.clear(); } viz.push({ t: timeOf(s), f: () => sheet === 'song' && showSheet('song') }); }
  }
  const P = S.parts[cur], t = Math.max(timeOf(s), ctx.currentTime);
  if (r % 16 === 0) { T.live = new Set(P.loops.filter(B)); viz.push({ t, f: paintPads }); }
  for (const i of T.live) { const p = S.pads[i]; if (isLoop(p)) eng.liveStep(p, s - (T.org.get(i) ?? T.ls), t, sd()); }
  for (const e of P.ev) if (B(e.p) && Math.floor(e.s) === r && !(e.nb > s)) { const et = Math.max(timeOf(s + e.s - r), ctx.currentTime); eng.play(S.pads[e.p], et, e.v, e.l * sd()); viz.push({ t: et, f: () => flash(e.p, 110) }); }
  if (metro && T.rec && r % 4 === 0) tick(t, r % 16 === 0);
}
function retime(f) { // Tempo/Swing ändern, ohne dass der Takt springt
  if (!T.on) return f(); const now = ctx.currentTime, s = stepAt(now); f(); T.at = now; T.as = warp(s, S.swing);
}
function setCur(p) { cur = p; ui(); }
function goPart(p) { if (T.on && !T.song) T.queued = p === cur ? null : p; else if (!T.on) setCur(p); else toast('Der Song läuft gerade ab'); ui(); draft.save(); }

// ---------- Pads ----------
const busy = new Map(); // idx -> { h, t, len } laufende Fitzel
const held = new Map(); // idx -> { h, ev, s }
function down(i) {
  audio(); const p = S.pads[i];
  if (clearing) { clearPad(i); return; }
  if (sheet === 'klang' && sel !== i) { sel = i; showSheet('klang'); }
  if (!p.s) { sel = i; cat = 'fitz'; showSheet('klang'); PadEls[i].classList.add('lit'); setTimeout(() => PadEls[i].classList.remove('lit'), 140); return; }
  last = i; const now = ctx.currentTime, long = 'lfs'.includes(p.s[0]);
  if (isLoop(p) && sheet !== 'klang') return toggleLoop(i);
  if (long) { const old = busy.get(i); if (old) { old.h.stop(now); busy.delete(i); if (sheet === 'klang' && p.s[0] !== 's') return paintPads(); } }
  const hd = { h: eng.play(p, now, 1), m: long ? p.m || 'one' : 'hold' };
  if (long && hd.h.len) { busy.set(i, { h: hd.h, t: now, len: hd.h.len }); PadEls[i].classList.add('act'); }
  if (T.rec && T.on) {
    const raw = stepAt(now - Math.min(.3, ctx.outputLatency || 0)); if (raw > T.start - 2) {
      const len = partLen(), q = quant ? Math.round(raw / quant) * quant : Math.max(raw, 0), pass = Math.floor((q - T.start) / len);
      if (T.pass !== T.start + pass) { remember(); T.pass = T.start + pass; }
      hd.ev = { p: i, s: mod(q - T.start, len), l: 1, v: 1, nb: q + 2 }; hd.s = raw; S.parts[cur].ev.push(hd.ev); PadEls[i].classList.add('has');
    }
  }
  held.set(i, hd); PadEls[i].classList.add('lit'); const [a, b] = label(p); $('dHit').textContent = a + (b ? ' ' + b : '');
}
function up(i) {
  const hd = held.get(i); if (!hd) return; held.delete(i); if (hd.m === 'hold') { hd.h.stop(ctx.currentTime); busy.delete(i); }
  if (hd.ev) { hd.ev.l = Math.max(.5, Math.min(partLen(), stepAt(ctx.currentTime) - hd.s)); draft.save(); }
  setTimeout(() => { if (!held.has(i)) PadEls[i].classList.remove('lit'); paintPads(); }, 60);
}
function toggleLoop(i) {
  const L = S.parts[cur].loops, k = L.indexOf(i); k < 0 ? L.push(i) : L.splice(k, 1);
  const p = S.pads[i], now = ctx.currentTime; $('dHit').textContent = label(p)[0] + (k < 0 ? ' an' : ' aus');
  if (!T.on) { if (k < 0) start(); }
  else if (k < 0) { // sofort einsteigen, im laufenden Takt
    T.live.add(i); const a = Math.max(0, Math.ceil(stepAt(now) - .15)); T.org.delete(i); if (p.s[0] === 's') T.org.set(i, a);
    for (let s = a; s < T.next; s++) eng.liveStep(p, s - (T.org.get(i) ?? T.ls), Math.max(now, timeOf(s)), sd());
  } else { T.live.delete(i); eng.stopOwn(p.s[0] === 's' ? 's' + p.s.split(':')[1] : p.s, now); }
  paintPads(); draft.save();
}
function clearPad(i) {
  const P = S.parts[cur], n = P.ev.filter(e => e.p === i).length, l = P.loops.includes(i); if (!n && !l) return toast('Auf diesem Pad ist nichts aufgenommen');
  remember(); P.ev = P.ev.filter(e => e.p !== i); P.loops = P.loops.filter(x => x !== i); paintPads(); draft.save(); toast(l ? 'Loop entfernt' : `${n} ${n === 1 ? 'Schlag' : 'Schläge'} gelöscht`);
}
let last = null;
function flash(i, ms) { const e = PadEls[i]; e.classList.add('lit'); clearTimeout(e.ft); e.ft = setTimeout(() => held.has(i) || e.classList.remove('lit'), ms); }

const PadEls = [];
/* Pads sind immer quadratisch. Die Größe hängt nur vom Bildschirm und der Pad-Anzahl ab, nie vom Menü. */
let cols = 4;
function fit() {
  const app = $('app'), cs = getComputedStyle(app), px = v => parseFloat(v) || 0, gap = px(cs.rowGap), wide = matchMedia('(min-width:900px)').matches;
  const iw = app.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight), ih = app.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom), kn = document.querySelector('.knobs').offsetHeight, di = document.querySelector('.display').offsetHeight;
  const W = wide ? iw - 104 - 280 - 2 * gap : iw, H = wide ? ih - kn - di - 2 * gap : Math.min(ih * .56, ih - kn - di - 44 - 96 - 4 * gap);
  const g = $('grid'), gs = getComputedStyle(g), p = px(gs.paddingLeft) * 2, pv = px(gs.paddingTop) * 2, d = px(gs.columnGap); let cell;
  if (!free()) { const lab = innerWidth < 600 ? 30 : 36; cell = Math.min((W - p - lab - 3 - 10 * d) / 8, (H - pv - 2 - 8 * d) / 8); }
  else {
    const at = (c, r) => Math.min((W - p - (c - 1) * d) / c, (H - pv - (r - 1) * d) / r), [c, r] = { 4: [2, 2], 8: [4, 2], 16: [4, 4], 32: [8, 4] }[S.size];
    const flip = c !== r && at(r, c) > at(c, r) * 1.2; cols = flip ? r : c; cell = flip ? at(r, c) : at(c, r); g.style.setProperty('--cols', cols);
  }
  cell = Math.max(24, Math.floor(cell)); g.style.setProperty('--cell', cell + 'px');
  app.style.setProperty('--gw', p + (free() ? cols * cell + (cols - 1) * d : 8 * cell + 39 + 10 * d) + 'px');
}
const roApp = new ResizeObserver(fit); roApp.observe($('app'));
{
  const g = $('grid'); const lab = (n, r, c, x = '') => { const d = document.createElement('div'); d.className = 'zl ' + x; d.textContent = n; d.style.gridArea = `${r}/${c}`; g.append(d); };
  ['Loops', 'Stimme', 'Akkorde', 'Bass'].forEach((n, i) => lab(n, i + 1, 1)); lab('Drums', '6', '1/10/2'); lab('Melodie', '6', '11/10/12', 'r');
  for (let i = 0; i < 96; i++) {
    const b = document.createElement('button'), r = i >> 3, c = i & 7; b.className = 'pad ' + zoneOf(i); b.dataset.i = i; if (i < 64) b.style.gridArea = `${r + (r > 3 ? 2 : 1)}/${c + (c > 3 ? 3 : 2)}`;
    b.innerHTML = '<span></span><small></small><i class="bar"></i><i class="dot"></i>'; g.append(b); PadEls.push(b);
  }
  const ptr = new Map(), at = e => { const p = e.target.closest?.('.pad'); return p ? +p.dataset.i : -1; };
  g.addEventListener('pointerdown', e => { const i = at(e); if (i < 0 || e.button) return; e.preventDefault(); ptr.set(e.pointerId, i); down(i); });
  const end = e => { const i = ptr.get(e.pointerId); if (i == null) return; ptr.delete(e.pointerId); up(i); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  g.addEventListener('contextmenu', e => e.preventDefault());
  g.addEventListener('touchstart', e => e.cancelable && e.preventDefault(), { passive: false });
}
function paintLabels() { const g = $('grid'); g.classList.toggle('free', free()); g.dataset.n = S.size; g.classList.toggle('nonames', !S.names); fit(); S.pads.forEach((p, i) => { const [a, b] = label(p), e = PadEls[i]; e.hidden = !B(i); if (i >= 64) { e.classList.toggle('full', !!p.s); e.style.setProperty('--c', p.s ? p.c || '#ff8a2b' : '#ddd0f5'); } e.children[0].textContent = a; e.children[1].textContent = b.trim(); e.setAttribute('aria-label', a ? `${a} ${b}` : `Leeres Pad ${i - 63}`); e.classList.toggle('root', zoneOf(i) === 'mel' && p.s[0] === 'n' && mod(+p.s.split(':')[2] + p.p, 12) === 0); }); }
function paintPads() {
  const P = S.parts[cur], has = new Set(P.ev.map(e => e.p));
  PadEls.forEach((e, i) => { const want = P.loops.includes(i), live = T.live.has(i); e.classList.toggle('act', want && (live || !T.on) || busy.has(i)); e.classList.toggle('wait', T.on && want !== live); e.classList.toggle('has', has.has(i)); e.classList.toggle('sel', sheet === 'klang' && sel === i); if (isLoop(S.pads[i])) e.setAttribute('aria-pressed', want); else e.removeAttribute('aria-pressed'); });
}

// Tastatur (nach Position, passt für QWERTZ und QWERTY)
const KEYS = {}; ['KeyZ KeyX KeyC KeyV KeyM Comma Period Slash', 'KeyA KeyS KeyD KeyF KeyJ KeyK KeyL Semicolon', 'KeyQ KeyW KeyE KeyR KeyU KeyI KeyO KeyP', 'Digit1 Digit2 Digit3 Digit4 Digit7 Digit8 Digit9 Digit0'].forEach((r, k) => r.split(' ').forEach((c, i) => KEYS[c] = (7 - k) * 8 + i));
const keyPad = c => { const k = KEYS[c]; if (k == null || !free()) return k; const w = cols, hh = S.size / cols, y = 7 - (k >> 3), x = k & 7; return y < hh && x < w ? 64 + (hh - 1 - y) * w + x : undefined; };
addEventListener('keydown', e => {
  if (!$('power').hidden) return;
  if (e.target.matches('input[type=text],select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code in KEYS) { e.preventDefault(); const k = keyPad(e.code); if (!e.repeat && k != null) down(k); }
  else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) $('bPlay').click(); } else if (e.code === 'KeyB' && !e.repeat) $('bRec').click(); else if (e.code === 'Backspace') { e.preventDefault(); $('bUndo').click(); }
  else if (e.code === 'Escape' && sheet) showSheet(null);
  else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target.classList.contains('pad') && !e.repeat) down(+e.target.dataset.i);
});
addEventListener('keyup', e => { if (e.code in KEYS) up(keyPad(e.code)); if (e.code === 'Enter' && e.target.classList?.contains('pad')) up(+e.target.dataset.i); if (e.code === 'Space' && !e.target.matches?.('input[type=text]')) e.preventDefault(); });
addEventListener('blur', () => [...held.keys()].forEach(up));

// ---------- Regler ----------
const pct = v => Math.round(v * 100) + ' %';
const KN = [
  ['Tempo', () => (S.bpm - 70) / 120, v => retime(() => S.bpm = Math.round(70 + v * 120)), () => S.bpm + ' BPM', () => kitOf(S).bpm / 120 - 70 / 120, 1 / 120],
  ['Swing', () => S.swing, v => retime(() => S.swing = v), () => pct(S.swing), () => kitOf(S).swing],
  ['Filter', () => S.fx.filter, v => S.fx.filter = v, () => { const x = S.fx.filter - .5; return Math.abs(x) < .03 ? 'Offen' : x < 0 ? 'Tief' : 'Hoch'; }, () => .5],
  ...[['Hall', 'hall'], ['Echo', 'echo'], ['Pump', 'pump']].map(([n, k]) => [n, () => S.fx[k], v => S.fx[k] = v, () => pct(S.fx[k]), () => kitOf(S).fx[k]]),
  ['Drums', () => S.fx.drums, v => S.fx.drums = v, () => pct(S.fx.drums), () => .8], ['Musik', () => S.fx.musik, v => S.fx.musik = v, () => pct(S.fx.musik), () => .8],
];
$('knobs').innerHTML = KN.map(([n], i) => `<div class="knob" data-k="${i}" role="slider" tabindex="0" aria-label="${n}" aria-valuemin="0" aria-valuemax="100"><i></i><span>${n}</span><b></b></div>`).join('');
const KE = [...$('knobs').children];
function paintKnob(i) { const [, get, , txt] = KN[i], e = KE[i], v = get(); e.style.setProperty('--v', v); e.lastChild.textContent = txt(); e.setAttribute('aria-valuenow', Math.round(v * 100)); e.setAttribute('aria-valuetext', txt()); }
function setKnob(i, v) { KN[i][2](Math.max(0, Math.min(1, v))); eng?.fx(); paintKnob(i); info(); $('dHit').textContent = KN[i][0] + ' ' + KN[i][3](); draft.save(); }
KE.forEach((e, i) => {
  let y, x, v, last = 0;
  e.addEventListener('pointerdown', ev => { ev.preventDefault(); e.focus({ preventScroll: true }); audio(); if (ev.timeStamp - last < 300) { setKnob(i, KN[i][4]()); last = 0; return; } last = ev.timeStamp; e.setPointerCapture(ev.pointerId); y = ev.clientY; x = ev.clientX; v = KN[i][1](); e.classList.add('turn'); });
  e.addEventListener('pointermove', ev => { if (y == null) return; setKnob(i, v + (y - ev.clientY + (ev.clientX - x) * .6) / 170); });
  const end = () => { y = null; e.classList.remove('turn'); }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
  e.addEventListener('wheel', ev => { ev.preventDefault(); setKnob(i, KN[i][1]() - Math.sign(ev.deltaY) * .02); }, { passive: false });
  e.addEventListener('keydown', ev => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); setKnob(i, KN[i][1]() + d * (KN[i][5] || .02)); } });
});

// ---------- Transport-Tasten ----------
$('bPlay').onclick = () => { if (T.on) stop(); else { T.song = false; start(); } };
$('bRec').onclick = () => { if (T.rec) { T.rec = false; ui(); toast('Aufnahme beendet, dein Muster läuft weiter'); return; } if (T.song) return toast('Erst den Song stoppen, dann aufnehmen'); T.rec = true; T.pass = -1; if (!T.on) start(true); ui(); };
$('bUndo').onclick = () => { const o = hist.pop(); if (!o) return toast('Nichts rückgängig zu machen'); Object.assign(S, JSON.parse(o)); T.pass = -1; ui(); if (sheet) showSheet(sheet); draft.save(); toast('Rückgängig gemacht'); };
$('bClear').onclick = () => { clearing = !clearing; ui(); if (clearing) toast('Tippe auf ein Pad, um dessen Aufnahme zu löschen'); };
$('bClick').onclick = () => { metro = !metro; ui(); toast(metro ? 'Klick beim Aufnehmen an' : 'Klick beim Aufnehmen aus'); draft.save(); };
$('parts').innerHTML = PART_NAMES.map((n, i) => `<button class="k" data-p="${i}"><span>${n}</span><small></small></button>`).join('');
$('parts').onclick = e => { const b = e.target.closest('[data-p]'); if (b) goPart(+b.dataset.p); };
const TABS = { laden: ['Launchpads', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'], pads: ['Anzahl', 'M9 4v16M15 4v16M4 9h16M4 15h16'], klang: ['Klänge', 'M4 18V8m5 12V4m5 13V9m5 9V6'], song: ['Song', 'M4 6h16M4 12h10M4 18h13'], eigen: ['Eigene', 'M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0m-7 7v3'], hilfe: ['Hilfe', 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4m0 4v.01'] };
$('tabs').innerHTML = Object.entries(TABS).map(([k, [n, d]]) => `<button class="k" data-t="${k}" aria-pressed="false"><svg viewBox="0 0 24 24"><path class="ln" d="${d}"/></svg><span>${n}</span></button>`).join('');
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t; if (t === 'klang' && sheet !== t && last != null && B(last)) sel = last; showSheet(sheet === t ? null : t); };
$('dOpen').onclick = () => showSheet(sheet === 'laden' ? null : 'laden');
$('shX').onclick = () => showSheet(null);

function info() { $('dName').textContent = S.name; $('dInfo').textContent = `${keyName()}, ${S.bpm} BPM, ${PART_NAMES[cur]}`; }
function ui() {
  info(); KN.forEach((_, i) => paintKnob(i)); paintLabels(); paintPads(); $('bPlay').setAttribute('aria-pressed', T.on); $('bPlay').lastElementChild.textContent = T.on ? 'Stopp' : 'Play'; $('bRec').setAttribute('aria-pressed', T.rec); $('bClear').setAttribute('aria-pressed', clearing); $('bClick').setAttribute('aria-pressed', metro); $('grid').classList.toggle('clearing', clearing);
  [...$('parts').children].forEach((b, i) => { b.classList.toggle('on', i === cur); b.classList.toggle('next', T.queued === i); b.setAttribute('aria-pressed', i === cur); b.lastChild.textContent = S.parts[i].bars + ' T'; });
  [...$('tabs').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.t === sheet)); dirty = true;
}

// ---------- Display ----------
const cv = $('cv'), g2 = cv.getContext('2d'), ZC = { loops: '#ffa53c', voc: '#ffc2d1', chord: '#d8c8ff', bass: '#b9d6ff', drums: '#fff', mel: '#9fe3d8' }; let dirty = true;
const roCv = new ResizeObserver(() => { const r = devicePixelRatio || 1; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; dirty = true; }); roCv.observe(cv);
function draw(step) {
  const r = devicePixelRatio || 1, W = cv.width / r, H = cv.height / r, P = S.parts[cur], L = P.bars * 16, X = s => s / L * W; if (!W) return;
  g2.setTransform(r, 0, 0, r, 0, 0); g2.clearRect(0, 0, W, H);
  for (let s = 0; s <= L; s += 4) { g2.fillStyle = s % 16 ? '#2a2119' : '#5c4326'; g2.fillRect(Math.min(W - 1, X(s)), 0, 1, H); }
  const lh = H * .5 / 8, on = P.loops.filter(i => B(i) && 'lf'.includes(S.pads[i].s[0]) && S.pads[i].s);
  for (const [k, i] of on.entries()) { const D = loopSteps(S.pads[i].s), y = (free() ? k % 8 : +S.pads[i].s.split(':')[2]) * lh; g2.fillStyle = '#ffa53c'; for (let s = 0; s < L; s++) for (const x of D.steps[s % D.len]) if (x.v > .4) { g2.globalAlpha = .35 + x.v * .5; g2.fillRect(X(s), y + 1, Math.max(2, X(x.l) - 1.5), Math.max(1.5, lh - 2)); } }
  g2.globalAlpha = 1; const top = H * .54, h2 = H - top; for (const e of P.ev.filter(e => B(e.p))) { const z = zoneOf(e.p); g2.fillStyle = z === 'free' ? S.pads[e.p].c || '#ff8a2b' : ZC[z]; g2.fillRect(X(e.s), top + (free() ? (e.p - 64) / S.size : e.p / 64) * (h2 - 4), Math.max(3, Math.min(X(e.l), W - X(e.s))), 3.5); }
  if (step != null) { g2.fillStyle = T.rec ? '#ff4d4d' : '#fff'; g2.fillRect(X(step), 0, 2, H); }
}
function frame() {
  if (ctx) {
    const now = ctx.currentTime; if (now !== lastT) { lastT = now; lastMove = performance.now(); } for (let i = 0; i < viz.length; i++) if (viz[i].t <= now) { const f = viz.splice(i--, 1)[0].f; f(); if (!T.on) break; }
    if (T.on) { const s = stepAt(now) - T.start, L = partLen(); if (stepAt(now) >= 0) { const x = mod(s, L); $('dPos').textContent = `${(x >> 4) + 1}.${((x >> 2) & 3) + 1}`; draw(x); for (const i of T.live) if ('lf'.includes(S.pads[i].s[0])) { const D = loopSteps(S.pads[i].s); PadEls[i].style.setProperty('--p', mod(stepAt(now) - T.ls, D.len) / D.len); } } dirty = true; }
  }
  if (ctx) for (const [i, b] of busy) { const x = (ctx.currentTime - b.t) / b.len; if (x >= 1) { busy.delete(i); paintPads(); } else PadEls[i].style.setProperty('--p', Math.max(0, x)); }
  if (dirty && !T.on) { draw(null); $('dPos').textContent = '1.1'; dirty = false; }
  requestAnimationFrame(frame);
}

// ---------- Klänge vorbereiten ----------
const RATE = 32000, SPAN = 20;
let prepRun = 0;
async function prepare() { // im Hintergrund, damit die Oberfläche flüssig bleibt
  const run = ++prepRun, jobs = Buffers.needs(S); let t = performance.now();
  for (let i = 0; i < jobs.length; i++) { jobs[i](); if (performance.now() - t > 30) { if (jobs.length > 12) $('dInfo').textContent = `Klänge werden vorbereitet, ${Math.round((i + 1) / jobs.length * 100)} %`; await new Promise(r => setTimeout(r)); if (run !== prepRun) return; t = performance.now(); } }
  info();
}
function useSong(o, keepId) { const on = T.on; if (on) stop(); S = adopt(clone(o)); busy.clear(); if (!keepId) S.id = ''; cur = o.arr.length > 1 ? Math.min(2, 3) : 0; if (eng) { eng.song = S; eng.fx(); } hist = []; sel = last = null; ui(); prepare(); }

// ---------- Menüs ----------
let cat = 'fitz', forPad = null, whole = false, samples = [], edit = null, pick = null;
const CATS = { fitz: 'Lied-Fitzel', drum: 'Drums', voc: 'Stimme', bass: 'Bass', syn: 'Instrumente', chord: 'Akkorde', loop: 'Loops', fx: 'Effekte', eigen: 'Eigene' };
const btn = (a, t, x = '') => `<button class="b ${x}" ${a}>${t}</button>`;
function options() {
  const p = sel == null ? null : S.pads[sel], [t, a, b, c] = p ? p.s.split(':') : [], n = t === 'n' ? b : t === 'c' ? b : 0, k = kitOf(S);
  const tone = ids => ids.map(i => [t === 'c' && !INST[i].mono ? `c:${i}:${b}:${c}` : `n:${i}:${n}`, INST[i].n]);
  if (cat === 'fitz') return FITZEL.map(f => [f.id, f.n, f.kit.name, f.g]);
  if (cat === 'drum') return Object.keys(DRUM).filter(d => !FX_IDS.includes(d)).map(d => ['d:' + d, DRUM[d][0]]);
  if (cat === 'fx') return FX_IDS.map(d => ['d:' + d, DRUM[d][0]]);
  if (cat === 'voc') return tone(Object.keys(INST).filter(i => INST[i].voc || i === 'chor')); if (cat === 'bass') return tone(['sub', 'orgelbass', 'reese', 'acid']);
  if (cat === 'syn') return tone(['piano', 'epiano', 'orgel', 'glocke', 'pluck', 'lead', 'flaeche', 'streicher', 'stab', 'hoover', 'chor']);
  if (cat === 'chord') { const i = t === 'c' ? a : k.chordI, f = SCALES[k.scale].full, tri = f.map(r => { const m3 = f.includes(mod(r + 3, 12)), five = f.includes(mod(r + 7, 12)); return five ? [r, m3 && !f.includes(mod(r + 4, 12)) ? 'm' : ''] : null; }).filter(Boolean); return [...k.chords, ...tri, [0, 'sus2'], [7, 'sus4']].filter((x, j, l) => l.findIndex(y => y + '' === x + '') === j).map(([r, q]) => [`c:${i}:${r}:${q}`, noteName(S.key + r) + q]); }
  if (cat === 'loop') return KITS.flatMap(q => ROLES.map((r, j) => [`l:${q.id}:${j}`, r, q.name]));
  return samples.map(s => [`s:${s.id}:0:1`, s.name]);
}
function assign(s) {
  if (sel == null) return toast('Tippe zuerst auf ein Pad'); audio(); remember(); const p = S.pads[sel], [t, a] = s.split(':'), was = p.s; const old = busy.get(sel); if (old) { old.h.stop(ctx.currentTime); busy.delete(sel); }
  if (whole && sel < 64 && (t === 'n' || t === 'c')) S.pads.forEach((x, i) => { if (zoneOf(i) !== zoneOf(sel)) return; const q = x.s.split(':'); if (q[0] === 'n' || q[0] === 'c') { q[1] = a; x.s = q.join(':'); } });
  if (isLoop(p)) S.parts.forEach(q => q.loops = q.loops.filter(i => i !== sel)); if (!whole || sel >= 64 || !'nc'.includes(t) || !'nc'.includes(p.s[0])) p.s = s; if (t === 'l' || t === 's' || t === 'd') { p.p = 0; } delete p.r;
  const f = FBY.get(s); p.m = f ? f.m : t === 's' ? 'one' : undefined; if (sel >= 64) p.c = f ? FCOL[f.g] : FCOL[{ d: 'Beats', n: INST[a]?.voc ? 'Stimme' : INST[a]?.mono ? 'Bass' : 'Melodie', c: 'Akkorde' }[t] || 'Eigene'];
  for (const j of Buffers.needs({ ...S, pads: [p] })) j();
  listen(sel); prepare(); ui(); showSheet('klang'); draft.save();
}
function listen(i) { // Pad im Menü vorspielen
  const p = S.pads[i], now = ctx.currentTime, h = eng.play(p, now, 1, .5); if (h.len) { const o = busy.get(i); o?.h.stop(now); busy.set(i, { h, t: now, len: h.len }); }
}
const MODES = { one: 'Einmal', hold: 'Halten', loop: 'Schleife' }, SW = ['#ff8a2b', '#ffd23c', '#ff86a6', '#b79bff', '#6fa8ff', '#5fd3bd', '#f4efff'], SWN = ['Orange', 'Gelb', 'Rosa', 'Violett', 'Blau', 'Türkis', 'Weiß'];
const sizeIcon = n => { const [w, hh] = { 4: [2, 2], 8: [4, 2], 16: [4, 4], 32: [8, 4], 64: [8, 8] }[n]; return `<i class="mini" style="--w:${w}">${Array.from({ length: n }, (_, i) => `<i${n === 64 ? ` style="background:${['#ff9a3d', '#ffc2d1', '#d8c8ff', '#b9d6ff'][i >> 3] || ((i & 7) < 4 ? '#ece6fb' : '#c5ece6')}"` : ''}></i>`).join('')}</i>`; };
const sizes = () => SIZES.map(n => `<button class="b size" data-size="${n}" aria-pressed="${S.size === n}">${sizeIcon(n)}<span>${n} Pads<small>${n === 64 ? 'fertig belegt' : 'leer, zum Belegen'}</small></span></button>`).join('');
const TRASH = '<svg viewBox="0 0 24 24"><path class="ln" d="M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13"/></svg>';
function preview(x) { // kleines Bild der Belegung
  let o = x.id === S.id ? S : null; try { o ||= JSON.parse(x.json); } catch {} if (!valid(o)) return ''; const n = SIZES.includes(o.size) ? o.size : 64; if (n === 64) return sizeIcon(64);
  const w = { 4: 2, 8: 4, 16: 4, 32: 8 }[n], col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#ff8a2b'; return `<i class="mini" style="--w:${w}">${o.pads.slice(64, 64 + n).map(p => `<i${p?.s ? ` style="background:${col(p.c)}"` : ''}></i>`).join('')}</i>`;
}
function lpList(del) {
  if (songs == null) return '<p>Wird geladen.</p>'; if (!songs.length) return '<p>Noch keins gespeichert. Sobald du etwas auf ein Pad legst, erscheint es hier.</p>';
  return `<div class="lp">${songs.map(x => `<div><button class="b size" data-load="${esc(x.id)}" aria-pressed="${x.id === S.id}">${preview(x)}<span>${esc(x.id === S.id ? S.name : x.name)}<small>${new Date(+x.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}, ${new Date(+x.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</small></span></button>${del ? `<button class="x" data-del="${esc(x.id)}" aria-label="${esc(x.name)} löschen">${TRASH}</button>` : ''}</div>`).join('')}</div>`;
}
function setSize(n) { if (n === S.size) return; if (T.on) stop(); busy.clear(); eng?.silence(ctx.currentTime); S.size = n; sel = null; T.song = false; ui(); draft.save(); }
const VIEW = {
  pads: () => ['Wie viele Pads?', h`<div class="sizes">${sizes()}</div>
    ${free() ? `<p>Tippe auf ein leeres Pad und wähle, was drauf soll: ein Lied-Fitzel, ein Ton oder ein Stück aus deinem eigenen Lied.</p>
    <div class="row">${btn('data-a="fill"', 'Mit Fitzeln füllen', 'g')}${btn('data-a="names"' + ` aria-pressed="${S.names}"`, 'Namen zeigen', 'g')}</div>
    <div class="row">${btn('data-a="wipe"', 'Alle Pads leeren', 'd')}</div>` : '<p>Dieses Feld ist fertig belegt. Für leere Pads nimm eine kleinere Zahl. Die Belegung bleibt beim Wechseln erhalten.</p>'}`],
  klang() {
    if (sel == null) return ['Klänge', '<p>Tippe auf das Pad, das du ändern willst. Danach wählst du hier einen neuen Klang aus.</p>'];
    const p = S.pads[sel], [a, b] = label(p), t = p.s[0], melodic = t && 'nc'.includes(t) && sel < 64, long = t && 'fs'.includes(t), ops = options();
    return [!t ? `Pad ${sel - 63} belegen` : t === 'c' ? a + (b === 'dur' ? '' : b) : `${a} ${b}`.trim(), h`
      ${!t || t === 'l' ? '' : `<div class="two"><div class="f">Tonhöhe<div class="step">${btn('data-a="p-" aria-label="Tiefer"', '−')}<output>${p.p > 0 ? '+' : ''}${p.p}</output>${btn('data-a="p+" aria-label="Höher"', '+')}</div></div><label class="f" for="fVol">Lautstärke<input type="range" id="fVol" min="0" max="1.5" step=".05" value="${p.v}"></label></div>`}
      ${long ? `<div class="f">Beim Drücken<div class="chips" style="margin:0">${Object.entries(MODES).map(([k, n]) => btn(`data-m="${k}" aria-pressed="${(p.m || 'one') === k}"`, n)).join('')}</div></div>` : ''}
      ${t && sel >= 64 ? `<div class="f">Farbe<div class="sw">${SW.map((c, i) => `<button data-col="${c}" aria-label="${SWN[i]}" aria-pressed="${p.c === c}" style="--c:${c}"></button>`).join('')}</div></div>` : ''}
      <div class="row">${t === 's' ? btn(`data-a="rev" aria-pressed="${!!p.r}"`, 'Rückwärts') : ''}${melodic ? btn(`data-a="whole" aria-pressed="${whole}"`, 'Instrument für die ganze Zone') : ''}${sel < 64 ? btn('data-a="orig"', 'Original') : t ? btn('data-a="orig"', 'Pad leeren', 'd') : ''}</div>
      <div class="row">${btn('data-a="cut"', 'Aus eigenem Lied schneiden', 'p g')}</div>
      <div class="chips" role="group" aria-label="Kategorie">${Object.entries(CATS).map(([k, n]) => btn(`data-c="${k}" aria-pressed="${k === cat}"`, n)).join('')}</div>
      ${cat === 'fitz' ? Object.keys(FCOL).slice(0, 6).map(g => `<h3>${g}</h3><div class="list two2">${ops.filter(o => o[3] === g).map(([s, n, sub]) => btn(`data-s="${s}" aria-pressed="${s === p.s}"`, `${n}<br><small>${sub}</small>`)).join('')}</div>`).join('') : ops.length ? `<div class="list">${ops.map(([s, n, sub]) => btn(`data-s="${esc(s)}" aria-pressed="${s === p.s}"`, esc(n) + (sub ? `<br><small>${sub}</small>` : ''))).join('')}</div>` : '<p>Noch keine eigenen Sounds. Unter „Eigene“ kannst du welche aufnehmen oder laden.</p>'}`];
  },
  song() {
    const secs = S.arr.reduce((a, p) => a + S.parts[p].bars * 16, 0) * sd(), others = PART_NAMES.map((n, i) => [n, i]).filter(x => x[1] !== cur);
    return ['Song bauen', h`
      <p>Jeder Teil hat eigene Loops und Aufnahmen. Tippe die Teile in der Reihenfolge an, in der sie laufen sollen.</p>
      <div class="arr">${S.arr.map((p, i) => `<button class="b ${T.song && T.pos === i ? 'on' : ''}" data-rm="${i}" aria-label="${PART_NAMES[p]} entfernen">${PART_NAMES[p]}</button>`).join('') || '<p>Noch leer.</p>'}</div>
      <div class="chips">${PART_NAMES.map((n, i) => btn(`data-add="${i}"`, '+ ' + n)).join('')}</div>
      <div class="row">${btn('data-a="playsong"' + (S.arr.length ? '' : ' disabled'), T.song ? 'Song stoppen' : 'Song abspielen', 'p g')}${btn('data-a="wav" id="bWav"' + (S.arr.length ? '' : ' disabled'), 'Als WAV sichern', 'g')}</div>
      <p>Länge ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')} Minuten</p>
      <h3>Teil ${PART_NAMES[cur]}</h3>
      <div class="f">Länge in Takten<div class="chips" style="margin:0">${[1, 2, 4, 8].map(n => btn(`data-bars="${n}" aria-pressed="${S.parts[cur].bars === n}"`, n)).join('')}</div></div>
      <div class="f">Inhalt kopieren nach<div class="chips" style="margin:0">${others.map(([n, i]) => btn(`data-copy="${i}"`, n)).join('')}</div></div>
      <div class="row">${btn('data-a="empty"', 'Teil leeren', 'd')}</div>
      <h3>Einstellungen</h3>
      <div class="two"><label class="f" for="fKey">Tonart<select id="fKey">${NOTE_S.map((_, i) => `<option value="${i}" ${i === S.key ? 'selected' : ''}>${(kitOf(S).scale === 'moll' ? [8, 10, 3, 5, 1] : [5, 10, 3, 8, 1]).includes(i) ? NOTE_F[i] : NOTE_S[i]}${kitOf(S).scale === 'moll' ? '-Moll' : '-Dur'}</option>`).join('')}</select></label>
      <label class="f" for="fQ">Timing-Hilfe<select id="fQ">${[[1, 'Sechzehntel'], [2, 'Achtel'], [4, 'Viertel'], [0, 'Aus']].map(([v, n]) => `<option value="${v}" ${v === quant ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`];
  },
  eigen() {
    const mic = !!navigator.mediaDevices?.getUserMedia && !!window.MediaRecorder && !VIEW.noMic;
    if (edit) return ['Sound zuschneiden', h`
      ${edit.d.length > SPAN * RATE ? '<p>Tippe im ganzen Lied auf die Stelle, die du willst.</p><canvas class="wave all" id="waveAll" aria-label="Ganzes Lied"></canvas>' : ''}
      <canvas class="wave" id="wave" aria-label="Ausschnitt, Ränder ziehen zum Zuschneiden"></canvas><p>Zieh links und rechts, um Anfang und Ende zu setzen. Nach dem Loslassen hörst du das Stück.</p>
      <div class="f">Länge in Sekunden<div class="chips" style="margin:0">${[.5, 1, 2, 4, 8, 16].map(n => btn(`data-len="${n}"`, String(n).replace('.', ','))).join('')}</div></div>
      <div class="f">Anfang fein verschieben<div class="chips" style="margin:0">${[-.1, -.02, .02, .1].map(n => btn(`data-nud="${n}"`, (n > 0 ? '+' : '−') + String(Math.abs(n)).replace('.', ',') + ' s')).join('')}</div></div>
      <label class="f" for="fSName">Name<input type="text" id="fSName" maxlength="24" value="${esc(edit.name)}" autocomplete="off"></label>
      <div class="row">${btn('data-a="hear"', 'Anhören', 'g')}${btn('data-a="keep"', 'Speichern', 'p g')}</div><div class="row">${btn('data-a="drop"', 'Verwerfen', 'd')}</div>`];
    return ['Eigene Sounds', h`
      <p>Nimm Stimmen, Sprachnachrichten oder Geräusche auf und spiel sie auf den Pads. Oder lade ein ganzes Lied und schneide dir ein Stück heraus, bis zu 16 Sekunden.</p>
      <div class="row">${mic ? btn('data-a="mic" id="bMic"', rec ? 'Aufnahme stoppen' : 'Mikrofon aufnehmen', 'p g') : ''}${btn('data-a="file"', 'Datei laden', 'g')}</div>
      ${VIEW.noMic ? `<p>${VIEW.noMic}</p>` : ''}
      ${samples.map(s => `<div class="song"><button data-hear="${s.id}">${esc(s.name)}<small>${s.buf.duration.toFixed(1).replace('.', ',')} Sekunden</small></button>${btn(`data-pick="${s.id}" aria-pressed="${pick === s.id}"`, 'Auf Pad')}${btn(`data-chop="${s.id}"`, 'Zerteilen')}<button class="x" data-dels="${s.id}" aria-label="${esc(s.name)} löschen"><svg viewBox="0 0 24 24"><path class="ln" d="M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13"/></svg></button></div>`).join('')}
      ${samples.length ? '<p style="margin-top:12px">„Zerteilen“ schneidet den Sound in Stücke und verteilt sie auf die Pads.</p>' : ''}`];
  },
  laden() {
    return ['Meine Launchpads', h`
      ${lpList(true)}
      <h3>Dieses Launchpad</h3>
      <label class="f" for="fName">Name<input type="text" id="fName" maxlength="40" value="${esc(S.name)}" autocomplete="off"></label>
      <p class="state" id="libState" role="status">${esc(lib.state || 'Jede Änderung wird von selbst gespeichert.')}</p>
      <div class="row">${btn('data-a="copy"', 'Kopie anlegen', 'g')}</div>
      <h3>Neues leeres Launchpad</h3><div class="chips">${SIZES.slice(0, 4).map(n => btn(`data-neu="${n}"`, n + ' Pads')).join('')}</div>
      <h3>Neu aus einem Beispiel-Song</h3>
      ${KITS.map((k, i) => `<div class="song"><button data-demo="${i}">${k.name}<small>${k.art}, ${k.bpm} BPM, 64 Pads</small></button>${btn(`data-demo="${i}"`, 'Anlegen')}</div>`).join('')}
      <div style="margin-top:16px"><claude-share></claude-share></div>`];
  },
  hilfe: () => ['So geht’s', h`
    <div class="row">${btn('data-a="test"', 'Ton testen', 'p')}</div><p>Kein Ton? Lautstärke hochdrehen und im Kontrollzentrum den Stummmodus ausschalten. Prüf auch, ob Bluetooth-Kopfhörer verbunden sind.</p>
    <ol class="steps"><li><b>Weniger Pads.</b> Unter „Anzahl“ wählst du 4, 8, 16 oder 32 leere Pads. Tippe auf ein leeres, um etwas draufzulegen. Die Punkte unten gelten für das volle Feld.</li><li><b>Loops anschalten.</b> Die oberste Reihe sind fertige Spuren. Tippe eine an, sie steigt sofort im Takt ein. Noch mal tippen schaltet sie aus.</li>
    <li><b>Drüber spielen.</b> Unten links sind Drums, rechts Melodie. Darüber liegen Bass, Akkorde und Stimme. Alle Töne passen zur Tonart. Grün umrandet ist der Grundton.</li>
    <li><b>Aufnehmen.</b> Aufnahme drücken, vier Klicks abwarten, spielen. Das Muster läuft im Kreis, und jede Runde kommt eine Schicht dazu. „Zurück“ nimmt die letzte Runde weg.</li>
    <li><b>Teile bauen.</b> Intro, Aufbau, Drop und Ende haben je eigene Loops und Aufnahmen. Unter „Song“ reihst du sie aneinander.</li>
    <li><b>Mehrere Launchpads.</b> Unter „Launchpads“ legst du für jeden Song ein eigenes an. Belegung, Tempo und Aufnahmen speichern sich von selbst.</li>
    <li><b>Live schrauben.</b> Regler hoch oder runter ziehen, doppelt tippen setzt zurück. Filter langsam zudrehen und beim Drop auf: das ist der Fred-again-Moment.</li>
    <li><b>Eigene Sounds.</b> Sprachnachricht laden, zerteilen, auf den Pads neu zusammensetzen.</li></ol>
    <h3>Mit Tastatur</h3><p>Drums auf <kbd>Y X C V</kbd> bis <kbd>1 2 3 4</kbd>, Melodie auf <kbd>M , . -</kbd> bis <kbd>7 8 9 0</kbd>. <kbd>Leertaste</kbd> Play, <kbd>B</kbd> Aufnahme, <kbd>Rücktaste</kbd> Zurück.</p>`],
};
function showSheet(id) {
  const same = id === sheet, top = same ? $('shB').scrollTop : 0; if (id !== 'eigen') pick = null; sheet = id; $('sheet').hidden = !id;
  if (id) { const [t, b] = VIEW[id](); $('shT').textContent = t; $('shB').innerHTML = b; $('shB').scrollTop = top; if (id === 'eigen' && edit) wave(); if (id === 'laden' && !same) loadSongs(); }
  paintPads(); [...$('tabs').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.t === sheet));
}
async function loadSongs() { await lib.load(); if (sheet === 'laden' && !$('fName')?.matches(':focus')) showSheet('laden'); }
async function exportWav() {
  const b = $('bWav'); b.disabled = true; b.textContent = 'Wird berechnet'; await new Promise(r => setTimeout(r, 40));
  try {
    const ab = await renderSong(clone(S)), data = wavBlob(ab), filename = (S.name.replace(/[^\wäöüÄÖÜß -]/g, '') || 'Song') + '.wav';
    if (window.claude?.use) { const d = await claude.use('downloads'); if (!d) throw Error('nodl'); await d.save({ filename, data }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    toast('WAV ist fertig');
  } catch (e) { toast(e.message === 'nodl' ? 'Herunterladen geht in dieser Ansicht nicht' : 'WAV wurde nicht gesichert'); }
  if (sheet === 'song') showSheet('song');
}

// ---------- Eigene Sounds ----------
let rec = null;
const toB64 = f => { const u = new Uint8Array(f.length * 2), v = new DataView(u.buffer); f.forEach((x, i) => v.setInt16(i * 2, Math.max(-1, Math.min(1, x)) * 32767, true)); let s = ''; for (let i = 0; i < u.length; i += 8190) s += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return s; };
const fromB64 = s => { const b = atob(s), n = b.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { let x = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; if (x > 32767) x -= 65536; f[i] = x / 32767; } return f; };
function register(s) { const f = fromB64(s.data), b = new AudioBuffer({ length: Math.max(1, f.length), numberOfChannels: 1, sampleRate: s.rate }); b.copyToChannel(f, 0); b.name = s.name; s.buf = b; Buffers.samples.set(s.id, b); }
async function loadSamples() { try { const l = await Speicher.samples(); samples = l.filter(s => { try { register(s); return true; } catch { return false; } }); paintLabels(); if (sheet === 'eigen' && !edit) showSheet('eigen'); } catch {} }
async function take(blob, name) {
  try {
    audio(); const ab = await ctx.decodeAudioData(await blob.arrayBuffer()), full = Math.min(ab.duration, 480), n = Math.ceil(full * RATE), off = new OfflineAudioContext(1, n, RATE), s = off.createBufferSource(); s.buffer = ab; s.connect(off.destination); s.start(); const d = (await off.startRendering()).getChannelData(0);
    let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); if (pk < .002) return toast('Darin ist nichts zu hören'); for (let i = 0; i < d.length; i++) d[i] *= .92 / pk;
    let a = 0; while (a < d.length && Math.abs(d[a]) < .06) a++; a = Math.max(0, a - 300); edit = { d, name, a, b: Math.min(d.length, a + (full > 20 ? 4 : 16) * RATE), v: 0 }; showSheet('eigen');
  } catch { toast('Diese Datei lässt sich nicht als Ton öffnen'); }
}
function wave() {
  const { d } = edit, total = d.length, span = Math.min(total, SPAN * RATE), r = devicePixelRatio || 1, prep = c => { const W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d'); c.width = W * r; c.height = H * r; g.scale(r, r); return { c, g, W, H }; };
  const D = prep($('wave')), O = $('waveAll') && prep($('waveAll')), clampV = v => Math.max(0, Math.min(total - span, v)) | 0;
  if (edit.a < edit.v || edit.b > edit.v + span) edit.v = clampV(edit.a - (span - (edit.b - edit.a)) / 2);
  const bars = ({ g, W, H }, from, n) => { const k = n / W, st = Math.max(1, k * 2 / 40 | 0); g.clearRect(0, 0, W, H); for (let x = 0; x < W; x += 2) { let m = .01; const s = from + x * k; for (let i = s | 0; i < s + 2 * k; i += st) m = Math.max(m, Math.abs(d[i] || 0)); g.fillStyle = s >= edit.a && s <= edit.b ? '#ff9a3d' : '#5b546c'; g.fillRect(x, H / 2 - m * H * .45, 1.5, m * H * .9); } };
  let ov; const paint = () => { bars(D, edit.v, span); D.g.fillStyle = '#fff'; for (const e of [edit.a, edit.b]) D.g.fillRect(Math.min(D.W - 4, Math.max(0, (e - edit.v) / span * D.W - 2)), 0, 4, D.H); if (O) { if (!ov) { const [a, b] = [edit.a, edit.b]; edit.a = edit.b = -1; bars(O, 0, total); [edit.a, edit.b] = [a, b]; ov = document.createElement('canvas'); ov.width = O.c.width; ov.height = O.c.height; ov.getContext('2d').drawImage(O.c, 0, 0); } O.g.clearRect(0, 0, O.W, O.H); O.g.drawImage(ov, 0, 0, O.W, O.H); O.g.fillStyle = '#ff9a3dcc'; O.g.fillRect(edit.a / total * O.W, 0, Math.max(3, (edit.b - edit.a) / total * O.W), O.H); } };
  const pos = (e, X, from, n) => from + Math.max(0, Math.min(1, (e.clientX - X.c.getBoundingClientRect().left) / X.W)) * n, min = RATE * .05, max = 16 * RATE;
  const drag = (X, on, mv) => { let act = false; X.c.onpointerdown = e => { X.c.setPointerCapture(e.pointerId); act = true; on?.(e); mv(e); paint(); }; X.c.onpointermove = e => { if (act) { mv(e); paint(); } }; X.c.onpointerup = () => { if (act) { act = false; ACT.hear(); } }; X.c.onpointercancel = () => act = false; };
  let side; drag(D, e => { const s = pos(e, D, edit.v, span); side = Math.abs(s - edit.a) < Math.abs(s - edit.b) ? 'a' : 'b'; }, e => { const s = pos(e, D, edit.v, span); if (side === 'a') { edit.a = Math.max(0, Math.min(s, edit.b - min)) | 0; edit.b = Math.min(edit.b, edit.a + max); } else { edit.b = Math.min(total, Math.max(s, edit.a + min)) | 0; edit.a = Math.max(edit.a, edit.b - max); } });
  if (O) drag(O, null, e => { const l = edit.b - edit.a; edit.a = Math.max(0, Math.min(total - l, pos(e, O, 0, total))) | 0; edit.b = edit.a + l; edit.v = clampV(edit.a - (span - l) / 2); });
  paint();
}
const slice = () => { const f = edit.d.slice(edit.a, edit.b), n = Math.min(200, f.length >> 1); for (let i = 0; i < n; i++) { f[i] *= i / n; f[f.length - 1 - i] *= i / n; } return f; };
async function mic() {
  if (rec) return rec.stop(); audio(); if (T.on) stop(); forPad = null;
  try {
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }), ch = []; rec = new MediaRecorder(st);
    rec.ondataavailable = e => ch.push(e.data); rec.onstop = () => { const type = rec.mimeType; rec = null; clearTimeout(mic.t); st.getTracks().forEach(t => t.stop()); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} $('dHit').textContent = 'Bereit'; take(new Blob(ch, { type }), 'Aufnahme ' + (samples.length + 1)); };
    rec.start(); mic.t = setTimeout(() => rec?.stop(), 8300); $('dHit').textContent = 'Mikro an'; if (sheet === 'eigen') showSheet('eigen');
  } catch { rec = null; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} VIEW.noMic = 'Das Mikrofon ist in dieser Ansicht nicht verfügbar. Nimm eine Sprachmemo auf, sichere sie in „Dateien“ und lade sie hier.'; if (sheet === 'eigen') showSheet('eigen'); }
}
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) take(f, f.name.replace(/\.[^.]+$/, '').slice(0, 24)); };

const ACT = {
  'p-': () => { remember(); const p = S.pads[sel]; p.p = Math.max(-24, p.p - 1); again(); }, 'p+': () => { remember(); const p = S.pads[sel]; p.p = Math.min(24, p.p + 1); again(); },
  fill: () => { remember(); const own = FITZEL.filter(f => f.kit.id === S.kit), want = ['Beat komplett', 'Basslauf', 'Akkorde lang', 'Stimme', 'Melodie', 'Akkorde Anfang', 'Akkorde Ende', 'Ruhiger Teil'], l = [...want.map(n => own.find(f => f.n === n)), ...own.filter(f => !want.includes(f.n)), ...FITZEL.filter(f => f.kit.id !== S.kit)]; let k = 0; for (let i = 64; i < 64 + S.size; i++) if (!S.pads[i].s) { const f = l[k++]; S.pads[i] = { s: f.id, p: 0, v: 1, m: f.m, c: FCOL[f.g] }; } ui(); prepare(); draft.save(); showSheet('pads'); toast('Drück einfach drauf'); },
  names: () => { S.names = !S.names; ui(); showSheet('pads'); draft.save(); },
  wipe: () => { remember(); if (T.on) stop(); for (let i = 64; i < 96; i++) S.pads[i] = emptyPad(); S.parts.forEach(p => { p.loops = p.loops.filter(i => i < 64); p.ev = p.ev.filter(e => e.p < 64); }); ui(); draft.save(); toast('Alles leer. „Zurück“ holt es wieder'); },
  cut: () => { if (sel == null) return toast('Tippe zuerst auf ein Pad'); forPad = sel; $('file').click(); },
  whole: () => { whole = !whole; showSheet('klang'); }, rev: () => { remember(); const p = S.pads[sel]; p.r = !p.r; again(); }, orig: () => { remember(); const i = sel; S.parts.forEach(q => { q.loops = q.loops.filter(x => x !== i); if (i >= 64) q.ev = q.ev.filter(e => e.p !== i); }); T.live.delete(i); busy.get(i)?.h.stop(ctx.currentTime); busy.delete(i); S.pads[i] = kitPads(kitOf(S))[i]; again(); },
  test: async () => { const ok = await power(); toast(ok ? 'Der Ton läuft. Hörst du nichts, ist das Gerät stumm oder zu leise.' : 'Der Browser blockiert den Ton noch. Lade die Seite neu.'); },
  playsong: () => { if (T.on) { const w = T.song; stop(); if (w) return showSheet('song'); } T.song = true; start(); showSheet('song'); }, wav: exportWav,
  empty: () => { remember(); S.parts[cur].ev = []; S.parts[cur].loops = []; ui(); toast('Teil geleert'); draft.save(); },
  mic, file: () => { forPad = null; $('file').click(); }, hear: () => { audio(); const f = slice(), b = ctx.createBuffer(1, f.length, RATE), s = ctx.createBufferSource(); b.copyToChannel(f, 0); s.buffer = b; s.connect(ctx.destination); hearing?.stop(); hearing = s; s.start(); },
  drop: () => { edit = null; forPad = null; showSheet('eigen'); },
  keep: async () => { const s = { id: uid(), name: edit.name.trim() || 'Sound', at: Date.now(), rate: RATE, data: toB64(slice()) }; register(s); samples.unshift(s); edit = null; if (forPad != null) { sel = forPad; forPad = null; cat = 'fitz'; assign(`s:${s.id}:0:1`); toast('Liegt auf dem Pad'); } else { pick = s.id; showSheet('eigen'); toast('Tippe jetzt auf das Pad, auf das der Sound soll'); } try { const { buf, ...o } = s; await Speicher.saveSample(o); } catch { toast('Der Sound ließ sich nicht dauerhaft speichern'); } },
copy: () => { if (T.on) stop(); lib.flush(); const n = S.name; S = clone(S); S.id = uid(); S.name = (n + ' Kopie').slice(0, 40); if (eng) eng.song = S; hist = []; draft.save(); lib.flush(); ui(); showSheet('laden'); toast('Kopie angelegt und geöffnet'); },
};
let hearing = null;
function again() { audio(); const p = S.pads[sel]; if (p.s) listen(sel); ui(); prepare(); showSheet('klang'); draft.save(); }
$('shB').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.a) return ACT[d.a](); if (d.c) { cat = d.c; return showSheet('klang'); } if (d.s) return assign(d.s);
  if (d.size) { setSize(+d.size); return showSheet('pads'); }
  if (d.m) { remember(); const i = sel, p = S.pads[i]; if (T.live.has(i)) { T.live.delete(i); eng.stopOwn(p.s[0] === 's' ? 's' + p.s.split(':')[1] : p.s, ctx.currentTime); } S.parts.forEach(q => q.loops = q.loops.filter(x => x !== i)); p.m = d.m; ui(); draft.save(); return showSheet('klang'); }
  if (d.col) { S.pads[sel].c = d.col; ui(); draft.save(); return showSheet('klang'); }
  if (d.len) { edit.b = Math.min(edit.d.length, edit.a + d.len * RATE) | 0; wave(); return ACT.hear(); }
  if (d.nud) { const n = Math.max(0, Math.min(edit.d.length - (edit.b - edit.a), edit.a + d.nud * RATE)) | 0; edit.b += n - edit.a; edit.a = n; wave(); return ACT.hear(); }
  if (d.add) { remember(); S.arr.push(+d.add); } if (d.rm) { remember(); S.arr.splice(+d.rm, 1); } if (d.bars) { remember(); const n = +d.bars; S.parts[cur].bars = n; S.parts[cur].ev = S.parts[cur].ev.filter(x => x.s < n * 16); }
  if (d.copy) { remember(); S.parts[+d.copy] = clone(S.parts[cur]); toast(`Nach ${PART_NAMES[+d.copy]} kopiert`); } if (d.add || d.rm || d.bars || d.copy) { ui(); draft.save(); return showSheet('song'); }
  if (d.demo) { const k = KITS[+d.demo]; lib.create(64, k, true); S.name = k.name; draft.save(); lib.flush(); ui(); showSheet('laden'); return toast(`„${k.name}“ angelegt, drück Play`); }
  if (d.neu) { lib.create(+d.neu); showSheet('laden'); return toast(`„${S.name}“ angelegt`); }
  if (d.load) { if (d.load === S.id) return; if (lib.open(songs.find(x => x.id === d.load))) { showSheet('laden'); toast(`„${S.name}“ geöffnet`); } return; }
  if (d.del) { if (!armed(b)) return; lib.remove(d.del).catch(() => toast('Löschen hat nicht geklappt')); return showSheet('laden'); }
  if (d.hear) { audio(); eng.play({ s: `s:${d.hear}:0:1`, p: 0, v: 1 }, ctx.currentTime); } if (d.pick) { const v = pick === d.pick ? null : d.pick; showSheet('eigen'); pick = v; if (v) toast('Tippe jetzt auf das Pad, auf das der Sound soll'); showSheet('eigen'); }
  if (d.chop) { remember(); const n = free() ? Math.min(8, S.size) : 8, at = free() ? 64 : 8; for (let i = 0; i < n; i++) S.pads[at + i] = { s: `s:${d.chop}:${i}:${n}`, p: 0, v: 1, m: 'one', c: FCOL.Eigene }; S.parts.forEach(q => q.loops = q.loops.filter(x => x < at || x >= at + n)); ui(); draft.save(); toast(free() ? `${n} Stücke liegen auf den ersten Pads` : 'Die 8 Stücke liegen auf der Reihe „Stimme“'); }
  if (d.dels) { const used = (songs || []).filter(x => x.json.includes(`s:${d.dels}:`)).length; if (!armed(b, used ? `Wird in ${used} ${used === 1 ? 'Launchpad' : 'Launchpads'} benutzt. Noch mal tippen zum Löschen` : undefined)) return; samples = samples.filter(s => s.id !== d.dels); Buffers.samples.delete(d.dels); Speicher.delSample(d.dels).catch(() => {}); ui(); showSheet('eigen'); }
};
function armed(b, msg = 'Noch mal tippen, um endgültig zu löschen') { if (b.dataset.ok) return true; b.dataset.ok = 1; b.style.color = '#c4201f'; toast(msg); setTimeout(() => { delete b.dataset.ok; b.style.color = ''; }, 3000); return false; }
$('shB').addEventListener('input', e => { if (e.target.id === 'fVol') { S.pads[sel].v = +e.target.value; draft.save(); } if (e.target.id === 'fSName') edit.name = e.target.value; if (e.target.id === 'fName') { S.name = e.target.value; info(); draft.save(); const t = document.querySelector('#shB .lp [aria-pressed=true] span'); if (t) t.firstChild.textContent = S.name; } });
$('shB').addEventListener('change', e => { if (e.target.id === 'fKey') { S.key = +e.target.value; ui(); prepare(); draft.save(); } if (e.target.id === 'fQ') { quant = +e.target.value; draft.save(); } if (e.target.id === 'fVol') { audio(); listen(sel); } });
// eigener Sound gewählt: nächstes Pad bekommt ihn
$('grid').addEventListener('pointerdown', e => { const b = e.target.closest('.pad'); if (!pick || !b) return; const i = +b.dataset.i; e.preventDefault(); e.stopPropagation(); audio(); remember(); S.parts.forEach(q => q.loops = q.loops.filter(x => x !== i)); S.pads[i] = { s: `s:${pick}:0:1`, p: 0, v: 1, m: 'one', c: FCOL.Eigene }; eng.play(S.pads[i], ctx.currentTime); pick = null; ui(); showSheet('eigen'); draft.save(); toast('Liegt auf dem Pad'); }, true);

// ---------- Start ----------
function paintStart() { // Startbildschirm: weiterspielen, wechseln oder neu
  const others = (songs || []).filter(x => x.id !== S.id); $('pwT').textContent = known || others.length ? 'Weiterspielen' : 'Wie viele Pads?';
  $('pwMsg').textContent = known || others.length ? 'Tippe auf ein Launchpad. Dann geht der Ton an und du hörst drei Klaviertöne.' : 'Tippe auf eine Größe. Dann geht der Ton an und du hörst drei Klaviertöne.';
  $('pwMine').innerHTML = (known ? `<button class="b p go" data-go="1">${preview({ id: S.id })}<span>${esc(S.name)}<small>Zuletzt gespielt</small></span></button>` : '') + (others.length ? `<div class="lp">${others.map(x => `<div><button class="b size" data-load="${esc(x.id)}">${preview(x)}<span>${esc(x.name)}</span></button></div>`).join('')}</div>` : '') + (known || others.length ? '<h3>Oder ein neues Launchpad</h3>' : '');
  $('pwSizes').innerHTML = SIZES.map(n => `<button class="b size" data-size="${n}">${sizeIcon(n)}<span>${n} Pads<small>${n === 64 ? 'fertig belegt' : 'leer, zum Belegen'}</small></span></button>`).join('');
}
let powered = false;
$('power').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = power();
  if (!powered || !d.go) { if (d.load) lib.open(songs.find(x => x.id === d.load)); if (d.size) { if (known) lib.create(+d.size); else { setSize(+d.size); } known = true; } }
  powered = true; $('power').hidden = true; if (!await p) { paintStart(); $('pwMsg').textContent = 'Der Browser hat den Ton noch blockiert. Tippe bitte noch einmal.'; $('power').hidden = false; }
};
async function syncStart() { // neuerer Stand von einem anderen Gerät?
  const mine = at, ok = await lib.load(), x = songs.find(o => o.id === S.id); if (x && x.at > at && at === mine && !lib.dirty && !T.on) lib.open(x);
  else if (ok && known && S.id && !x && !lib.gone.has(S.id)) { lib.dirty = true; lib.flush(); }
  if (!$('power').hidden) paintStart(); if (sheet === 'laden' && !$('fName')?.matches(':focus')) showSheet('laden');
}
function boot(d) { let l = null; try { l = JSON.parse(localStorage.getItem('pad-entwurf')); } catch {} draft.load(d?.S ? d : l); if (eng) eng.song = S; ui(); paintStart(); prepare(); syncStart(); requestAnimationFrame(frame); loadSamples(); Speicher.onCloud(() => { loadSamples(); syncStart(); }); }
const hot = window.claude?.hot; hot?.snapshot?.(() => (known ? { S, cur, quant, metro, at } : {})); hot?.ready ? hot.ready(boot) : boot(hot?.data);
addEventListener('pagehide', () => { if (known) draft.now(); lib.flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (known) draft.now(); lib.flush(); } });
window.PadStudio = { get S() { return S; }, T, get eng() { return eng; }, get ctx() { return ctx; } };
}
