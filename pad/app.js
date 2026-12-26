{
const $ = id => document.getElementById(id), h = (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ''), '');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clone = o => JSON.parse(JSON.stringify(o)), uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const NOTE_S = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], NOTE_F = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const kitOf = s => KITS.find(k => k.id === s.kit) || KITS[0];
const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };

// ---------- Zustand ----------
let S = newSong(KITS[0], true), cur = 2, sel = null, sheet = null, hist = [], clearing = false, quant = 1, metro = true, prevSong = null;
function valid(o) { return o && o.v === 1 && Array.isArray(o.pads) && o.pads.length === 64 && Array.isArray(o.parts) && o.parts.length === 4 && KITS.some(k => k.id === o.kit) && Array.isArray(o.arr); }
const draft = { save() { clearTimeout(draft.t); draft.t = setTimeout(draft.now, 400); }, now() { try { localStorage.setItem('pad-entwurf', JSON.stringify({ S, cur, quant, metro })); } catch {} }, load(d) { if (d && valid(d.S)) { S = d.S; cur = d.cur | 0; quant = d.quant ?? 1; metro = d.metro ?? true; } } };
const remember = () => { hist.push(JSON.stringify({ pads: S.pads, parts: S.parts, arr: S.arr })); if (hist.length > 50) hist.shift(); };
const noteName = pc => { const major = mod(pc_key() + (kitOf(S).scale === 'moll' ? 3 : 0), 12); return ([5, 10, 3, 8, 1].includes(major) ? NOTE_F : NOTE_S)[mod(pc, 12)]; };
const pc_key = () => S.key, keyName = () => noteName(S.key) + (kitOf(S).scale === 'moll' ? '-Moll' : '-Dur');

function label(p) {
  const [t, a, b, c] = p.s.split(':'), sh = p.p ? ` ${p.p > 0 ? '+' : '−'}${Math.abs(p.p)}` : '';
  if (t === 'd') return [DRUM[a]?.[0] || '?', sh];
  if (t === 'l') return [ROLES[+b], a === S.kit ? '' : KITS.find(k => k.id === a)?.name || ''];
  if (t === 'n') { const n = noteName(S.key + +b + p.p); return INST[a].voc || INST[a].mono ? [INST[a].voc ? INST[a].n : n, INST[a].voc ? n : ''] : [n, '']; }
  if (t === 'c') return [noteName(S.key + +b + p.p), c || 'dur'];
  if (t === 's') { const m = Buffers.samples.get(a); return [m ? m.name : 'Fehlt', (+c > 1 ? `${+b + 1}/${c}` : '') + sh]; }
  return ['Leer', ''];
}

// ---------- Audio und Transport ----------
let ctx, eng; const viz = [];
const T = { on: false, song: false, rec: false, at: 0, as: 0, next: 0, start: 0, ls: 0, live: new Set(), queued: null, pos: 0, count: 0, pass: -1 };
const sd = () => 15 / S.bpm, timeOf = s => T.at + (warp(s, S.swing) - T.as) * sd(), stepAt = t => unwarp(T.as + (t - T.at) / sd(), S.swing);
function audio() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); eng = new Engine(ctx, S);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => ctx && ctx.state !== 'running' && ctx.resume().catch(() => {}), true);
function start(countIn) {
  audio(); T.on = true; T.at = ctx.currentTime + .08 + (countIn ? 16 * sd() : 0); T.as = 0; T.next = T.start = T.ls = 0; T.queued = null; T.live = new Set(); T.pass = -1;
  if (countIn) for (let i = 0; i < 4; i++) { const t = T.at - (4 - i) * 4 * sd(); tick(t, i === 0); viz.push({ t, f: () => $('dPos').textContent = 4 - i }); }
  if (T.song) { T.pos = 0; setCur(S.arr[0] ?? 0); }
  clearInterval(T.iv); T.iv = setInterval(sched, 25); sched(); ui();
}
function stop() { T.on = T.rec = T.song = false; clearInterval(T.iv); T.live.clear(); T.queued = null; viz.length = 0; eng?.silence(ctx.currentTime); ui(); draft.save(); }
function tick(t, hi) { eng.play({ s: 'd:rim', p: hi ? 7 : 0, v: .7 }, t, 1); }
const partLen = () => S.parts[cur].bars * 16;
function sched() {
  while (T.on && timeOf(T.next) < ctx.currentTime + .14) { one(T.next); T.next++; }
}
function one(s) {
  let r = s - T.start;
  if (T.queued != null && r % 16 === 0) { setCur(T.queued); T.queued = null; T.start = T.ls = s; r = 0; }
  else if (r >= partLen()) {
    T.start = s; r = 0;
    if (T.song) { T.pos++; if (T.pos >= S.arr.length) { const t = timeOf(s); viz.push({ t, f: () => { stop(); toast('Song zu Ende'); } }); T.next = 1e9; return; } if (S.arr[T.pos] !== cur) { setCur(S.arr[T.pos]); T.ls = s; } viz.push({ t: timeOf(s), f: () => sheet === 'song' && showSheet('song') }); }
  }
  const P = S.parts[cur], t = Math.max(timeOf(s), ctx.currentTime);
  if (r % 16 === 0) { T.live = new Set(P.loops); viz.push({ t, f: paintPads }); }
  for (const i of T.live) { const p = S.pads[i]; if (p.s[0] === 'l') { eng.loopStep(p, s - T.ls, t, sd()); } }
  for (const e of P.ev) if (Math.floor(e.s) === r && !(e.nb > s)) { const et = Math.max(timeOf(s + e.s - r), ctx.currentTime); eng.play(S.pads[e.p], et, e.v, e.l * sd()); viz.push({ t: et, f: () => flash(e.p, 110) }); }
  if (metro && T.rec && r % 4 === 0) tick(t, r % 16 === 0);
}
function retime(f) { // Tempo/Swing ändern, ohne dass der Takt springt
  if (!T.on) return f(); const now = ctx.currentTime, s = stepAt(now); f(); T.at = now; T.as = warp(s, S.swing);
}
function setCur(p) { cur = p; ui(); }
function goPart(p) { if (T.on && !T.song) T.queued = p === cur ? null : p; else if (!T.on) setCur(p); else toast('Der Song läuft gerade ab'); ui(); draft.save(); }

// ---------- Pads ----------
const held = new Map(); // idx -> { h, ev, s }
function down(i) {
  audio(); const p = S.pads[i];
  if (clearing) { clearPad(i); return; }
  if (sheet === 'klang' && sel !== i) { sel = i; showSheet('klang'); }
  else if (sheet === 'klang') sel = i;
  if (p.s[0] === 'l') { if (sheet !== 'klang') toggleLoop(i); return; }
  const now = ctx.currentTime, hd = { h: eng.play(p, now, 1) };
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
  const hd = held.get(i); if (!hd) return; held.delete(i); hd.h.stop(ctx.currentTime);
  if (hd.ev) { hd.ev.l = Math.max(.5, Math.min(partLen(), stepAt(ctx.currentTime) - hd.s)); draft.save(); }
  setTimeout(() => held.has(i) || PadEls[i].classList.remove('lit'), 60);
}
function toggleLoop(i) {
  const L = S.parts[cur].loops, k = L.indexOf(i); k < 0 ? L.push(i) : L.splice(k, 1);
  $('dHit').textContent = ROLES[+S.pads[i].s.split(':')[2]] + (k < 0 ? ' an' : ' aus');
  if (!T.on) { if (k < 0) start(); } paintPads(); draft.save();
}
function clearPad(i) {
  const P = S.parts[cur], n = P.ev.filter(e => e.p === i).length, l = P.loops.includes(i); if (!n && !l) return toast('Auf diesem Pad ist nichts aufgenommen');
  remember(); P.ev = P.ev.filter(e => e.p !== i); P.loops = P.loops.filter(x => x !== i); paintPads(); draft.save(); toast(l ? 'Loop entfernt' : `${n} ${n === 1 ? 'Schlag' : 'Schläge'} gelöscht`);
}
function flash(i, ms) { const e = PadEls[i]; e.classList.add('lit'); clearTimeout(e.ft); e.ft = setTimeout(() => held.has(i) || e.classList.remove('lit'), ms); }

const PadEls = [];
{
  const g = $('grid'); const lab = (n, r, c, x = '') => { const d = document.createElement('div'); d.className = 'zl ' + x; d.textContent = n; d.style.gridArea = `${r}/${c}`; g.append(d); };
  ['Loops', 'Stimme', 'Akkorde', 'Bass'].forEach((n, i) => lab(n, i + 1, 1)); lab('Drums', '6', '1/10/2'); lab('Melodie', '6', '11/10/12', 'r');
  for (let i = 0; i < 64; i++) {
    const b = document.createElement('button'), r = i >> 3, c = i & 7; b.className = 'pad ' + zoneOf(i); b.dataset.i = i; b.style.gridArea = `${r + (r > 3 ? 2 : 1)}/${c + (c > 3 ? 3 : 2)}`;
    b.innerHTML = '<span></span><small></small><i class="bar"></i><i class="dot"></i>'; g.append(b); PadEls.push(b);
  }
  const ptr = new Map(), at = e => { const p = e.target.closest?.('.pad'); return p ? +p.dataset.i : -1; };
  g.addEventListener('pointerdown', e => { const i = at(e); if (i < 0 || e.button) return; e.preventDefault(); ptr.set(e.pointerId, i); down(i); });
  const end = e => { const i = ptr.get(e.pointerId); if (i == null) return; ptr.delete(e.pointerId); up(i); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  g.addEventListener('contextmenu', e => e.preventDefault());
  g.addEventListener('touchstart', e => e.cancelable && e.preventDefault(), { passive: false });
}
function paintLabels() { S.pads.forEach((p, i) => { const [a, b] = label(p), e = PadEls[i]; e.children[0].textContent = a; e.children[1].textContent = b.trim(); e.setAttribute('aria-label', `${a} ${b}`); e.classList.toggle('root', zoneOf(i) === 'mel' && p.s[0] === 'n' && mod(+p.s.split(':')[2] + p.p, 12) === 0); }); }
function paintPads() {
  const P = S.parts[cur], has = new Set(P.ev.map(e => e.p));
  PadEls.forEach((e, i) => { const want = P.loops.includes(i), live = T.live.has(i); e.classList.toggle('act', want && (live || !T.on)); e.classList.toggle('wait', T.on && want !== live); e.classList.toggle('has', has.has(i)); e.classList.toggle('sel', sheet === 'klang' && sel === i); if (S.pads[i].s[0] === 'l') e.setAttribute('aria-pressed', want); else e.removeAttribute('aria-pressed'); });
}

// Tastatur (nach Position, passt für QWERTZ und QWERTY)
const KEYS = {}; ['KeyZ KeyX KeyC KeyV KeyM Comma Period Slash', 'KeyA KeyS KeyD KeyF KeyJ KeyK KeyL Semicolon', 'KeyQ KeyW KeyE KeyR KeyU KeyI KeyO KeyP', 'Digit1 Digit2 Digit3 Digit4 Digit7 Digit8 Digit9 Digit0'].forEach((r, k) => r.split(' ').forEach((c, i) => KEYS[c] = (7 - k) * 8 + i));
addEventListener('keydown', e => {
  if (e.target.matches('input[type=text],select') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code in KEYS) { e.preventDefault(); if (!e.repeat) down(KEYS[e.code]); }
  else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) $('bPlay').click(); } else if (e.code === 'KeyB' && !e.repeat) $('bRec').click(); else if (e.code === 'Backspace') { e.preventDefault(); $('bUndo').click(); }
  else if (e.code === 'Escape' && sheet) showSheet(null);
  else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && e.target.classList.contains('pad') && !e.repeat) down(+e.target.dataset.i);
});
addEventListener('keyup', e => { if (e.code in KEYS) up(KEYS[e.code]); if (e.code === 'Enter' && e.target.classList?.contains('pad')) up(+e.target.dataset.i); if (e.code === 'Space' && !e.target.matches?.('input[type=text]')) e.preventDefault(); });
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
const TABS = { klang: ['Klänge', 'M4 18V8m5 12V4m5 13V9m5 9V6'], song: ['Song', 'M4 6h16M4 12h10M4 18h13'], eigen: ['Eigene', 'M12 4a3 3 0 0 1 3 3v4a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0m-7 7v3'], laden: ['Speichern', 'M12 4v10m-4-4 4 4 4-4M5 19h14'], hilfe: ['Hilfe', 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4m0 4v.01'] };
$('tabs').innerHTML = Object.entries(TABS).map(([k, [n, d]]) => `<button class="k" data-t="${k}" aria-pressed="false"><svg viewBox="0 0 24 24"><path class="ln" d="${d}"/></svg><span>${n}</span></button>`).join('');
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) showSheet(sheet === b.dataset.t ? null : b.dataset.t); };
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
  const lh = H * .5 / 8, on = P.loops.filter(i => S.pads[i].s[0] === 'l');
  for (const i of on) { const D = loopSteps(S.pads[i].s), y = (+S.pads[i].s.split(':')[2]) * lh; g2.fillStyle = '#ffa53c'; for (let s = 0; s < L; s++) for (const x of D.steps[s % D.len]) if (x.v > .4) { g2.globalAlpha = .35 + x.v * .5; g2.fillRect(X(s), y + 1, Math.max(2, X(x.l) - 1.5), Math.max(1.5, lh - 2)); } }
  g2.globalAlpha = 1; const top = H * .54, h2 = H - top; for (const e of P.ev) { const z = zoneOf(e.p); g2.fillStyle = ZC[z]; g2.fillRect(X(e.s), top + ((e.p >> 3) * 8 + (e.p & 7)) / 64 * (h2 - 4), Math.max(3, Math.min(X(e.l), W - X(e.s))), 3.5); }
  if (step != null) { g2.fillStyle = T.rec ? '#ff4d4d' : '#fff'; g2.fillRect(X(step), 0, 2, H); }
}
function frame() {
  if (ctx) {
    const now = ctx.currentTime; for (let i = 0; i < viz.length; i++) if (viz[i].t <= now) { const f = viz.splice(i--, 1)[0].f; f(); if (!T.on) break; }
    if (T.on) { const s = stepAt(now) - T.start, L = partLen(); if (stepAt(now) >= 0) { const x = mod(s, L); $('dPos').textContent = `${(x >> 4) + 1}.${((x >> 2) & 3) + 1}`; draw(x); for (const i of T.live) if (S.pads[i].s[0] === 'l') { const D = loopSteps(S.pads[i].s); PadEls[i].style.setProperty('--p', mod(stepAt(now) - T.ls, D.len) / D.len); } } dirty = true; }
  }
  if (dirty && !T.on) { draw(null); $('dPos').textContent = '1.1'; dirty = false; }
  requestAnimationFrame(frame);
}

// ---------- Klänge vorbereiten ----------
let prepRun = 0;
async function prepare() { // im Hintergrund, damit die Oberfläche flüssig bleibt
  const run = ++prepRun, jobs = Buffers.needs(S); let t = performance.now();
  for (let i = 0; i < jobs.length; i++) { jobs[i](); if (performance.now() - t > 30) { if (jobs.length > 12) $('dInfo').textContent = `Klänge werden vorbereitet, ${Math.round((i + 1) / jobs.length * 100)} %`; await new Promise(r => setTimeout(r)); if (run !== prepRun) return; t = performance.now(); } }
  info();
}
function useSong(o, keepId) { const on = T.on; if (on) stop(); prevSong = clone(S); S = clone(o); if (!keepId) S.id = ''; cur = o.arr.length > 1 ? Math.min(2, 3) : 0; if (eng) { eng.song = S; eng.fx(); } hist = []; sel = null; ui(); prepare(); draft.save(); }

// ---------- Menüs ----------
let cat = 'drum', whole = false, songs = null, samples = [], edit = null, pick = null;
const CATS = { drum: 'Drums', voc: 'Stimme', bass: 'Bass', syn: 'Instrumente', chord: 'Akkorde', loop: 'Loops', fx: 'Effekte', eigen: 'Eigene' };
const btn = (a, t, x = '') => `<button class="b ${x}" ${a}>${t}</button>`;
function options() {
  const p = sel == null ? null : S.pads[sel], [t, a, b, c] = p ? p.s.split(':') : [], n = t === 'n' ? b : t === 'c' ? b : 0, k = kitOf(S);
  const tone = ids => ids.map(i => [t === 'c' && !INST[i].mono ? `c:${i}:${b}:${c}` : `n:${i}:${n}`, INST[i].n]);
  if (cat === 'drum') return Object.keys(DRUM).filter(d => !FX_IDS.includes(d)).map(d => ['d:' + d, DRUM[d][0]]);
  if (cat === 'fx') return FX_IDS.map(d => ['d:' + d, DRUM[d][0]]);
  if (cat === 'voc') return tone(Object.keys(INST).filter(i => INST[i].voc || i === 'chor')); if (cat === 'bass') return tone(['sub', 'orgelbass', 'reese', 'acid']);
  if (cat === 'syn') return tone(['piano', 'epiano', 'orgel', 'glocke', 'pluck', 'lead', 'flaeche', 'streicher', 'stab', 'hoover', 'chor']);
  if (cat === 'chord') { const i = t === 'c' ? a : k.chordI, f = SCALES[k.scale].full, tri = f.map(r => { const m3 = f.includes(mod(r + 3, 12)), five = f.includes(mod(r + 7, 12)); return five ? [r, m3 && !f.includes(mod(r + 4, 12)) ? 'm' : ''] : null; }).filter(Boolean); return [...k.chords, ...tri, [0, 'sus2'], [7, 'sus4']].filter((x, j, l) => l.findIndex(y => y + '' === x + '') === j).map(([r, q]) => [`c:${i}:${r}:${q}`, noteName(S.key + r) + q]); }
  if (cat === 'loop') return KITS.flatMap(q => ROLES.map((r, j) => [`l:${q.id}:${j}`, r, q.name]));
  return samples.map(s => [`s:${s.id}:0:1`, s.name]);
}
function assign(s) {
  if (sel == null) return toast('Tippe zuerst auf ein Pad'); audio(); remember(); const p = S.pads[sel], [t, a] = s.split(':');
  if (whole && (t === 'n' || t === 'c')) S.pads.forEach((x, i) => { if (zoneOf(i) !== zoneOf(sel)) return; const q = x.s.split(':'); if (q[0] === 'n' || q[0] === 'c') { q[1] = a; x.s = q.join(':'); } });
  if (p.s[0] === 'l' && s[0] !== 'l') S.parts.forEach(q => q.loops = q.loops.filter(i => i !== sel)); if (!whole || !'nc'.includes(t) || !'nc'.includes(p.s[0])) p.s = s; if (t === 'l' || t === 's' || t === 'd') { p.p = 0; } delete p.r;
  if (t !== 'l') eng.play(p, ctx.currentTime, 1, .5); else { const L = loopSteps(s), t0 = ctx.currentTime + .05; for (let i = 0; !T.on && i < 32; i++) eng.loopStep(p, i, t0 + i * sd(), sd()); }
  prepare(); ui(); showSheet('klang');
}
const VIEW = {
  klang() {
    if (sel == null) return ['Klänge', '<p>Tippe auf das Pad, das du ändern willst. Danach wählst du hier einen neuen Klang aus.</p>'];
    const p = S.pads[sel], [a, b] = label(p), t = p.s[0], melodic = 'nc'.includes(t), ops = options();
    return [t === 'c' ? a + (b === 'dur' ? '' : b) : `${a} ${b}`.trim(), h`
      ${t === 'l' ? '' : `<div class="two"><div class="f">Tonhöhe<div class="step">${btn('data-a="p-" aria-label="Tiefer"', '−')}<output>${p.p > 0 ? '+' : ''}${p.p}</output>${btn('data-a="p+" aria-label="Höher"', '+')}</div></div><label class="f" for="fVol">Lautstärke<input type="range" id="fVol" min="0" max="1.5" step=".05" value="${p.v}"></label></div>`}
      <div class="row">${t === 's' ? btn(`data-a="rev" aria-pressed="${!!p.r}"`, 'Rückwärts') : ''}${melodic ? btn(`data-a="whole" aria-pressed="${whole}"`, 'Instrument für die ganze Zone') : ''}${btn('data-a="orig"', 'Original')}</div>
      <div class="chips" role="group" aria-label="Kategorie">${Object.entries(CATS).map(([k, n]) => btn(`data-c="${k}" aria-pressed="${k === cat}"`, n)).join('')}</div>
      ${ops.length ? `<div class="list">${ops.map(([s, n, sub]) => btn(`data-s="${esc(s)}" aria-pressed="${s === p.s}"`, esc(n) + (sub ? `<br><small>${sub}</small>` : ''))).join('')}</div>` : '<p>Noch keine eigenen Sounds. Unter „Eigene“ kannst du welche aufnehmen oder laden.</p>'}`];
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
      <canvas class="wave" id="wave" aria-label="Wellenform, Ränder ziehen zum Zuschneiden"></canvas><p>Zieh links und rechts am Bild, um Anfang und Ende zu setzen.</p>
      <label class="f" for="fSName">Name<input type="text" id="fSName" maxlength="24" value="${esc(edit.name)}" autocomplete="off"></label>
      <div class="row">${btn('data-a="hear"', 'Anhören', 'g')}${btn('data-a="keep"', 'Speichern', 'p g')}</div><div class="row">${btn('data-a="drop"', 'Verwerfen', 'd')}</div>`];
    return ['Eigene Sounds', h`
      <p>Nimm Stimmen, Sprachnachrichten oder Geräusche auf und spiel sie auf den Pads. Bis zu 8 Sekunden pro Sound.</p>
      <div class="row">${mic ? btn('data-a="mic" id="bMic"', rec ? 'Aufnahme stoppen' : 'Mikrofon aufnehmen', 'p g') : ''}${btn('data-a="file"', 'Datei laden', 'g')}</div>
      ${VIEW.noMic ? `<p>${VIEW.noMic}</p>` : ''}
      ${samples.map(s => `<div class="song"><button data-hear="${s.id}">${esc(s.name)}<small>${s.buf.duration.toFixed(1).replace('.', ',')} Sekunden</small></button>${btn(`data-pick="${s.id}" aria-pressed="${pick === s.id}"`, 'Auf Pad')}${btn(`data-chop="${s.id}"`, 'Zerteilen')}<button class="x" data-dels="${s.id}" aria-label="${esc(s.name)} löschen"><svg viewBox="0 0 24 24"><path class="ln" d="M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13"/></svg></button></div>`).join('')}
      ${samples.length ? '<p style="margin-top:12px">„Zerteilen“ schneidet den Sound in 8 Stücke und legt sie auf die Reihe „Stimme“.</p>' : ''}`];
  },
  laden() {
    return ['Speichern und laden', h`
      <label class="f" for="fName">Name<input type="text" id="fName" maxlength="40" value="${esc(S.name)}" autocomplete="off"></label>
      <div class="row">${btn('data-a="save"', 'Speichern', 'p g')}${S.id ? btn('data-a="savecopy"', 'Als Kopie', 'g') : ''}</div>
      <h3>Meine Songs</h3>
      ${songs == null ? '<p>Wird geladen.</p>' : songs.length ? songs.map(s => `<div class="song"><button data-load="${esc(s.id)}">${esc(s.name)}<small>${new Date(s.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}, ${new Date(s.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr${s.id === S.id ? ', geöffnet' : ''}</small></button><button class="x" data-del="${esc(s.id)}" aria-label="${esc(s.name)} löschen"><svg viewBox="0 0 24 24"><path class="ln" d="M5 7h14M9 7V4h6v3m-8 0 1 13h8l1-13"/></svg></button></div>`).join('') : `<p>Noch nichts gespeichert. Deine Songs landen ${Speicher.where()}.</p>`}
      ${prevSong ? `<div class="row" style="margin-top:12px">${btn('data-a="prev"', `Zurück zu „${esc(prevSong.name)}“`)}</div>` : ''}
      <h3>Klang-Sets</h3><p>Als fertiger Beispiel-Song zum Mitspielen oder leer zum Selberbauen.</p>
      ${KITS.map((k, i) => `<div class="song"><button data-demo="${i}">${k.name}<small>${k.art}, ${k.bpm} BPM</small></button>${btn(`data-demo="${i}"`, 'Song')}${btn(`data-new="${i}"`, 'Leer')}</div>`).join('')}
      <div style="margin-top:16px"><claude-share></claude-share></div>`];
  },
  hilfe: () => ['So geht’s', h`
    <ol class="steps"><li><b>Loops anschalten.</b> Die oberste Reihe sind fertige Spuren. Tippe eine an, sie steigt zum nächsten Takt ein. Noch mal tippen schaltet sie aus.</li>
    <li><b>Drüber spielen.</b> Unten links sind Drums, rechts Melodie. Darüber liegen Bass, Akkorde und Stimme. Alle Töne passen zur Tonart. Grün umrandet ist der Grundton.</li>
    <li><b>Aufnehmen.</b> Aufnahme drücken, vier Klicks abwarten, spielen. Das Muster läuft im Kreis, und jede Runde kommt eine Schicht dazu. „Zurück“ nimmt die letzte Runde weg.</li>
    <li><b>Teile bauen.</b> Intro, Aufbau, Drop und Ende haben je eigene Loops und Aufnahmen. Unter „Song“ reihst du sie aneinander.</li>
    <li><b>Live schrauben.</b> Regler hoch oder runter ziehen, doppelt tippen setzt zurück. Filter langsam zudrehen und beim Drop auf: das ist der Fred-again-Moment.</li>
    <li><b>Eigene Sounds.</b> Sprachnachricht laden, zerteilen, auf den Pads neu zusammensetzen.</li></ol>
    <h3>Mit Tastatur</h3><p>Drums auf <kbd>Y X C V</kbd> bis <kbd>1 2 3 4</kbd>, Melodie auf <kbd>M , . -</kbd> bis <kbd>7 8 9 0</kbd>. <kbd>Leertaste</kbd> Play, <kbd>B</kbd> Aufnahme, <kbd>Rücktaste</kbd> Zurück.</p>`],
};
function showSheet(id) {
  const same = id === sheet, top = same ? $('shB').scrollTop : 0; if (id !== 'eigen') pick = null; sheet = id; $('sheet').hidden = !id; $('app').classList.toggle('open', !!id);
  if (id) { const [t, b] = VIEW[id](); $('shT').textContent = t; $('shB').innerHTML = b; $('shB').scrollTop = top; if (id === 'eigen' && edit) wave(); if (id === 'laden' && !same) loadSongs(); }
  paintPads(); [...$('tabs').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.t === sheet));
}
async function loadSongs() { try { songs = await Speicher.songs(); } catch { songs ||= []; toast('Gespeicherte Songs sind gerade nicht erreichbar'); } if (sheet === 'laden' && !$('fName')?.matches(':focus')) { const n = $('fName').value; showSheet('laden'); $('fName').value = n; } }
async function save(copy) {
  S.name = $('fName').value.trim() || 'Ohne Namen'; if (copy || !S.id) S.id = uid(); info(); draft.now();
  try { const at = Date.now(), c = clone(S); c.parts.forEach(p => p.ev.forEach(e => delete e.nb)); await Speicher.saveSong({ id: S.id, name: S.name, at, json: JSON.stringify(c) }); toast(`Gespeichert ${Speicher.where()}`); await loadSongs(); if (sheet === 'laden') showSheet('laden'); } catch { toast('Speichern hat nicht geklappt. Dein Stand bleibt als Entwurf hier.'); }
}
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
let rec = null; const RATE = 32000;
const toB64 = f => { const u = new Uint8Array(f.length * 2), v = new DataView(u.buffer); f.forEach((x, i) => v.setInt16(i * 2, Math.max(-1, Math.min(1, x)) * 32767, true)); let s = ''; for (let i = 0; i < u.length; i += 8190) s += btoa(String.fromCharCode(...u.subarray(i, i + 8190))); return s; };
const fromB64 = s => { const b = atob(s), n = b.length >> 1, f = new Float32Array(n); for (let i = 0; i < n; i++) { let x = b.charCodeAt(i * 2) | b.charCodeAt(i * 2 + 1) << 8; if (x > 32767) x -= 65536; f[i] = x / 32767; } return f; };
function register(s) { const f = fromB64(s.data), b = new AudioBuffer({ length: Math.max(1, f.length), numberOfChannels: 1, sampleRate: s.rate }); b.copyToChannel(f, 0); b.name = s.name; s.buf = b; Buffers.samples.set(s.id, b); }
async function loadSamples() { try { const l = await Speicher.samples(); samples = l.filter(s => { try { register(s); return true; } catch { return false; } }); paintLabels(); if (sheet === 'eigen' && !edit) showSheet('eigen'); } catch {} }
async function take(blob, name) {
  try {
    audio(); const ab = await ctx.decodeAudioData(await blob.arrayBuffer()), full = Math.min(ab.duration, 60), n = Math.ceil(full * RATE), off = new OfflineAudioContext(1, n, RATE), s = off.createBufferSource(); s.buffer = ab; s.connect(off.destination); s.start(); const d = (await off.startRendering()).getChannelData(0);
    let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); if (pk < .002) return toast('Darin ist nichts zu hören'); for (let i = 0; i < d.length; i++) d[i] *= .92 / pk;
    let a = 0; while (a < d.length && Math.abs(d[a]) < .06) a++; a = Math.max(0, a - 300); edit = { d, name, a, b: Math.min(d.length, a + 8 * RATE) }; showSheet('eigen');
  } catch { toast('Diese Datei lässt sich nicht als Ton öffnen'); }
}
function wave() {
  const c = $('wave'), r = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight, g = c.getContext('2d'); c.width = W * r; c.height = H * r; g.scale(r, r); const { d } = edit, k = d.length / W;
  const paint = () => { g.clearRect(0, 0, W, H); for (let x = 0; x < W; x += 2) { let m = .01; for (let i = x * k | 0; i < (x + 2) * k; i += 8) m = Math.max(m, Math.abs(d[i] || 0)); g.fillStyle = x * k >= edit.a && x * k <= edit.b ? '#ff9a3d' : '#5b546c'; g.fillRect(x, H / 2 - m * H * .45, 1.5, m * H * .9); } g.fillStyle = '#fff'; for (const e of [edit.a, edit.b]) g.fillRect(Math.min(W - 4, Math.max(0, e / k - 2)), 0, 4, H); };
  let side = null; const mv = e => { const s = Math.max(0, Math.min(d.length, (e.clientX - c.getBoundingClientRect().left) * k)), min = RATE * .05; if (side === 'a') { edit.a = Math.min(s, edit.b - min) | 0; edit.b = Math.min(edit.b, edit.a + 8 * RATE); } else { edit.b = Math.max(s, edit.a + min) | 0; edit.a = Math.max(edit.a, edit.b - 8 * RATE); } edit.a = Math.max(0, edit.a); paint(); };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); const s = (e.clientX - c.getBoundingClientRect().left) * k; side = Math.abs(s - edit.a) < Math.abs(s - edit.b) ? 'a' : 'b'; mv(e); }; c.onpointermove = e => side && mv(e); c.onpointerup = c.onpointercancel = () => side = null; paint();
}
const slice = () => { const f = edit.d.slice(edit.a, edit.b), n = Math.min(200, f.length >> 1); for (let i = 0; i < n; i++) { f[i] *= i / n; f[f.length - 1 - i] *= i / n; } return f; };
async function mic() {
  if (rec) return rec.stop(); audio(); if (T.on) stop();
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
  whole: () => { whole = !whole; showSheet('klang'); }, rev: () => { remember(); const p = S.pads[sel]; p.r = !p.r; again(); }, orig: () => { remember(); S.pads[sel] = kitPads(kitOf(S))[sel]; again(); },
  playsong: () => { if (T.on) { const w = T.song; stop(); if (w) return showSheet('song'); } T.song = true; start(); showSheet('song'); }, wav: exportWav,
  empty: () => { remember(); S.parts[cur].ev = []; S.parts[cur].loops = []; ui(); toast('Teil geleert'); draft.save(); },
  mic, file: () => $('file').click(), hear: () => { audio(); const f = slice(), b = ctx.createBuffer(1, f.length, RATE), s = ctx.createBufferSource(); b.copyToChannel(f, 0); s.buffer = b; s.connect(ctx.destination); hearing?.stop(); hearing = s; s.start(); },
  drop: () => { edit = null; showSheet('eigen'); },
  keep: async () => { const s = { id: uid(), name: $('fSName').value.trim() || 'Sound', at: Date.now(), rate: RATE, data: toB64(slice()) }; register(s); samples.unshift(s); edit = null; pick = s.id; showSheet('eigen'); pick = s.id; toast('Tippe jetzt auf das Pad, auf das der Sound soll'); try { const { buf, ...o } = s; await Speicher.saveSample(o); } catch { toast('Der Sound ließ sich nicht dauerhaft speichern'); } },
  save: () => save(), savecopy: () => save(true), prev: () => { const p = prevSong; useSong(p, true); cur = 2; ui(); showSheet('laden'); },
};
let hearing = null;
function again() { audio(); const p = S.pads[sel]; if (p.s[0] !== 'l') eng.play(p, ctx.currentTime, 1, .4); ui(); prepare(); showSheet('klang'); draft.save(); }
$('shB').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.a) return ACT[d.a](); if (d.c) { cat = d.c; return showSheet('klang'); } if (d.s) return assign(d.s);
  if (d.add) { remember(); S.arr.push(+d.add); } if (d.rm) { remember(); S.arr.splice(+d.rm, 1); } if (d.bars) { remember(); const n = +d.bars; S.parts[cur].bars = n; S.parts[cur].ev = S.parts[cur].ev.filter(x => x.s < n * 16); }
  if (d.copy) { remember(); S.parts[+d.copy] = clone(S.parts[cur]); toast(`Nach ${PART_NAMES[+d.copy]} kopiert`); } if (d.add || d.rm || d.bars || d.copy) { ui(); draft.save(); return showSheet('song'); }
  if (d.demo || d.new) { const k = KITS[+(d.demo ?? d.new)]; useSong(newSong(k, !!d.demo)); showSheet('laden'); toast(d.demo ? `„${k.name}“ geladen, drück Play` : 'Leeres Set bereit'); }
  if (d.load) { const s = songs.find(x => x.id === d.load); let o; try { o = JSON.parse(s.json); } catch {} if (!valid(o)) return toast('Dieser Song lässt sich nicht öffnen'); o.id = s.id; useSong(o, true); showSheet('laden'); toast(`„${o.name}“ geladen`); }
  if (d.del) { if (!armed(b)) return; Speicher.delSong(d.del).then(() => { if (S.id === d.del) S.id = ''; return loadSongs(); }).catch(() => toast('Löschen hat nicht geklappt')); }
  if (d.hear) { audio(); eng.play({ s: `s:${d.hear}:0:1`, p: 0, v: 1 }, ctx.currentTime); } if (d.pick) { const v = pick === d.pick ? null : d.pick; showSheet('eigen'); pick = v; if (v) toast('Tippe jetzt auf das Pad, auf das der Sound soll'); showSheet('eigen'); }
  if (d.chop) { remember(); for (let i = 0; i < 8; i++) S.pads[8 + i] = { s: `s:${d.chop}:${i}:8`, p: 0, v: 1 }; ui(); draft.save(); toast('Die 8 Stücke liegen auf der Reihe „Stimme“'); }
  if (d.dels) { if (!armed(b)) return; samples = samples.filter(s => s.id !== d.dels); Buffers.samples.delete(d.dels); Speicher.delSample(d.dels).catch(() => {}); ui(); showSheet('eigen'); }
};
function armed(b) { if (b.dataset.ok) return true; b.dataset.ok = 1; b.style.color = '#c4201f'; toast('Noch mal tippen, um endgültig zu löschen'); setTimeout(() => { delete b.dataset.ok; b.style.color = ''; }, 3000); return false; }
$('shB').addEventListener('input', e => { if (e.target.id === 'fVol') { S.pads[sel].v = +e.target.value; draft.save(); } if (e.target.id === 'fSName') edit.name = e.target.value; if (e.target.id === 'fName') { S.name = e.target.value; info(); draft.save(); } });
$('shB').addEventListener('change', e => { if (e.target.id === 'fKey') { S.key = +e.target.value; ui(); prepare(); draft.save(); } if (e.target.id === 'fQ') { quant = +e.target.value; draft.save(); } if (e.target.id === 'fVol') { audio(); eng.play(S.pads[sel], ctx.currentTime, 1, .4); } });
// eigener Sound gewählt: nächstes Pad bekommt ihn
$('grid').addEventListener('pointerdown', e => { const b = e.target.closest('.pad'); if (!pick || !b) return; const i = +b.dataset.i; e.preventDefault(); e.stopPropagation(); audio(); remember(); S.parts.forEach(q => q.loops = q.loops.filter(x => x !== i)); S.pads[i] = { s: `s:${pick}:0:1`, p: 0, v: 1 }; eng.play(S.pads[i], ctx.currentTime); pick = null; ui(); showSheet('eigen'); draft.save(); toast('Liegt auf dem Pad'); }, true);

// ---------- Start ----------
function boot(d) { let l = null; try { l = JSON.parse(localStorage.getItem('pad-entwurf')); } catch {} draft.load(d?.S ? d : l); if (eng) eng.song = S; ui(); prepare(); requestAnimationFrame(frame); loadSamples(); Speicher.onCloud(() => { loadSamples(); if (sheet === 'laden') loadSongs(); }); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, cur, quant, metro })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
addEventListener('pagehide', draft.now);
window.PadStudio = { get S() { return S; }, T, get eng() { return eng; }, get ctx() { return ctx; } };
}
