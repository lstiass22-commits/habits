/* Vier Klang-Sets mit eigenen Loops und je einem fertigen Beispiel-Song.
   Tonal wird alles in Halbtönen über dem Grundton notiert, dadurch lässt sich die Tonart frei wechseln. */
const ROLES = ['Kick', 'Snare', 'Hats', 'Perc', 'Bass', 'Akkorde', 'Melodie', 'Stimme'];
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 6: [0, 4, 7, 9], sus2: [0, 2, 7], sus4: [0, 5, 7], 7: [0, 4, 7, 10] };
const SCALES = { moll: { pent: [0, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 8, 10] }, dur: { pent: [0, 2, 4, 7, 9], full: [0, 2, 4, 5, 7, 9, 11] } };

// Noten: [Schritt, Länge, Halbton] bzw. Akkorde: [Schritt, Länge, Akkordnummer]
const rep = (bars, f) => Array.from({ length: bars }, (_, b) => f(b).map(([s, ...r]) => [s + b * 16, ...r])).flat();
const T = (i, n, v = 1) => ({ i, n, v }), C = (i, c, v = 1) => ({ i, c, v });

const KITS = [
  {
    id: 'nachtbus', name: 'Nachtbus', art: 'UK Garage', bpm: 132, key: 5, scale: 'moll', swing: .55,
    chordI: 'epiano', melI: 'pluck', bassI: 'orgelbass',
    chords: [[0, 'm9'], [8, 'maj9'], [3, 'add9'], [10, '6'], [5, 'm9'], [7, 'm7'], [8, '6'], [3, 'maj9']],
    voc: [['v_ah', 0], ['v_ah', 7], ['v_oh', 3], ['v_hey', 10], ['v_yeah', 7], ['v_ah', 12], ['v_uh', 5], ['v_wow', 15]],
    bass: [0, 3, 5, 7, 8, 10, 12, 15],
    drums: ['kick_rund', 'kick_tief', 'rim', 'snare_fest', 'clap', 'snap', 'hat_zu', 'hat_offen', 'shaker', 'tamburin', 'conga_tief', 'conga_hoch', 'riser', 'einschlag', 'crash', 'sog'],
    fx: { hall: .4, echo: .35, pump: .35 },
    loops: [
      { len: 32, d: { kick_rund: 'x.........x.....x......x..x.....' } },
      { len: 32, d: { snare_fest: '....x..-....x..-....x..-.-..x...', clap: '....o.......o.......o.......o...' } },
      { len: 32, d: { hat_zu: 'o.xo-.xo-.xo-.xoo.xo-.xo-.xo-ox.', hat_offen: '..............-...............x.' } },
      { len: 32, d: { rim: '...o..o....o..-....o..o...-o..o.', shaker: '-.o--.o--.o--.o--.o--.o--.o--.o-' } },
      { len: 64, t: [T('orgelbass', [0, 8, 3, 10].flatMap((r, b) => [[0, 2, r], [3, 1, r], [6, 2, r + 12], [10, 2, r], [13, 1, r + 7], [15, 1, r + 10]].map(([s, l, n]) => [s + b * 16, l, n])))] },
      { len: 64, t: [C('epiano', rep(4, b => [[0, 3, b], [3, 2, b], [7, 2, b], [10, 4, b]])), C('flaeche', rep(4, b => [[0, 15, b]]), .45)] },
      { len: 32, t: [T('pluck', [[0, 1, 12], [3, 1, 15], [6, 1, 19], [8, 1, 22], [11, 1, 19], [14, 1, 15], [16, 1, 12], [19, 1, 15], [22, 1, 24], [24, 1, 22], [27, 1, 19], [30, 1, 17]], .8)] },
      { len: 32, t: [T('v_ah', [[2, 2, 7], [8, 2, 12], [18, 2, 7], [21, 1, 7]]), T('v_oh', [[5, 2, 10], [24, 3, 3]]), T('v_yeah', [[11, 4, 7], [28, 4, 12]], .8)] },
    ],
  },
  {
    id: 'kuechenlicht', name: 'Küchenlicht', art: 'Piano House', bpm: 124, key: 3, scale: 'dur', swing: .15,
    chordI: 'piano', melI: 'glocke', bassI: 'sub',
    chords: [[5, 'maj9'], [0, 'add9'], [7, '6'], [9, 'm7'], [2, 'm9'], [4, 'm7'], [5, 'add9'], [0, 'maj9']],
    voc: [['v_ah', 0], ['v_ah', 4], ['v_oh', 7], ['v_oh', 9], ['v_uh', 12], ['v_yeah', 7], ['v_hey', 4], ['v_wow', 14]],
    bass: [0, 2, 4, 5, 7, 9, 11, 12],
    drums: ['kick_rund', 'kick_hart', 'rim', 'snare_staub', 'clap', 'snap', 'hat_zu', 'hat_offen', 'shaker', 'tamburin', 'conga_tief', 'conga_hoch', 'riser', 'abwaerts', 'crash', 'knistern'],
    fx: { hall: .55, echo: .3, pump: .6 },
    loops: [
      { len: 16, d: { kick_rund: 'x...x...x...x...' } },
      { len: 32, d: { clap: '....x.......x.......x.......x..-', snap: '....o.......o.......o.......o...' } },
      { len: 16, d: { hat_offen: '..x...x...x...x.', hat_zu: 'o--oo--oo--oo-oo' } },
      { len: 32, d: { shaker: 'o-x-o-x-o-x-o-x-o-x-o-x-o-x-o-x-', conga_hoch: '...o......o..o.....o......o.o...', conga_tief: '......o........-......o........o' } },
      { len: 64, t: [T('sub', [5, 0, 7, 9].flatMap((r, b) => [[2, 2, r], [6, 2, r], [10, 2, r], [13, 1, r], [14, 2, r]].map(([s, l, n]) => [s + b * 16, l, n])))] },
      { len: 64, t: [C('piano', rep(4, b => [[0, 3, b], [3, 3, b], [6, 4, b], [10, 2, b], [12, 4, b]])), C('streicher', rep(4, b => [[0, 16, b]]), .5)] },
      { len: 64, t: [T('glocke', [[0, 2, 19], [6, 2, 16], [12, 2, 14], [16, 2, 16], [22, 2, 14], [28, 2, 12], [32, 2, 14], [38, 2, 16], [44, 2, 19], [48, 2, 21], [54, 2, 19], [60, 2, 16]], .75)] },
      { len: 64, t: [T('v_oh', [[0, 4, 7], [6, 3, 4], [32, 4, 7], [38, 3, 9]]), T('v_ah', [[12, 4, 9], [20, 3, 7], [26, 3, 4], [44, 3, 12], [52, 3, 9]]), T('v_uh', [[56, 5, 7]])] },
    ],
  },
  {
    id: 'tunnel', name: 'Tunnel', art: 'Drum and Bass', bpm: 172, key: 4, scale: 'moll', swing: .1,
    chordI: 'flaeche', melI: 'epiano', bassI: 'reese',
    chords: [[0, 'm9'], [8, 'maj7'], [3, 'add9'], [10, '6'], [5, 'm7'], [7, 'm7'], [8, 'maj9'], [0, 'madd9']],
    voc: [['v_uh', 0], ['v_uh', 7], ['v_ah', 3], ['v_ah', 10], ['v_oh', 12], ['v_oh', 7], ['v_wow', 5], ['v_hey', 12]],
    bass: [0, 2, 3, 5, 7, 8, 10, 12],
    drums: ['kick_trocken', 'kick_tief', 'rim', 'snare_knall', 'clap', 'snare_staub', 'hat_kurz', 'hat_offen', 'ride', 'tamburin', 'tom', 'holz', 'riser', 'einschlag', 'crash', 'subfall'],
    fx: { hall: .55, echo: .4, pump: .3 },
    loops: [
      { len: 32, d: { kick_trocken: 'x.........x.....x..x......x.....', kick_tief: 'o...............o...............' } },
      { len: 32, d: { snare_knall: '....x..-.-..x..-....x..-.-..x.-o' } },
      { len: 32, d: { hat_kurz: 'x-o-x-o-x-o-x-o-x-o-x-oox-o-x-oo', hat_offen: '......................o.........' } },
      { len: 32, d: { ride: 'o...o...o...o...o...o...o...o...', holz: '...-..o......o.....-..o..o......' } },
      { len: 128, t: [T('reese', [0, 8, 3, 10].flatMap((r, b) => [[0, 6, r], [10, 5, r], [19, 5, r + 7 > 14 ? r - 5 : r + 7], [26, 5, r]].map(([s, l, n]) => [s + b * 32, l, n])))] },
      { len: 128, t: [C('flaeche', [0, 1, 2, 3].map(c => [c * 32, 31, c])), C('epiano', [0, 1, 2, 3].flatMap(c => [[c * 32, 6, c], [c * 32 + 14, 4, c], [c * 32 + 22, 6, c]]), .7)] },
      { len: 64, t: [T('epiano', [[0, 2, 19], [6, 2, 22], [12, 2, 24], [20, 2, 22], [26, 2, 19], [32, 2, 15], [38, 2, 19], [44, 2, 17], [52, 2, 15], [58, 2, 12]], .7)] },
      { len: 128, t: [T('v_uh', [[4, 5, 7], [12, 5, 10], [68, 5, 7], [76, 5, 12]]), T('v_ah', [[24, 3, 12], [36, 3, 7], [44, 3, 3], [88, 3, 10], [100, 3, 7], [116, 3, 5]]), T('v_oh', [[52, 6, 0]])] },
    ],
  },
  {
    id: 'strobo', name: 'Strobo', art: 'Rave', bpm: 138, key: 9, scale: 'moll', swing: 0,
    chordI: 'stab', melI: 'hoover', bassI: 'acid',
    chords: [[0, 'm'], [8, ''], [10, ''], [3, ''], [5, 'm'], [7, 'm'], [0, 'm7'], [8, 'maj7']],
    voc: [['v_hey', 0], ['v_hey', 7], ['v_yeah', 3], ['v_yeah', 10], ['v_ah', 12], ['v_ah', 7], ['v_wow', 0], ['v_oh', 5]],
    bass: [0, 2, 3, 5, 7, 8, 10, 12],
    drums: ['kick_hart', 'kick_tief', 'rim', 'snare_knall', 'clap', 'cowbell', 'hat_zu', 'hat_offen', 'ride', 'tamburin', 'tom', 'laser', 'riser', 'einschlag', 'crash', 'subfall'],
    fx: { hall: .35, echo: .3, pump: .65 },
    loops: [
      { len: 16, d: { kick_hart: 'x...x...x...x...' } },
      { len: 32, d: { clap: '....x.......x.......x.......x..o', snare_knall: '..........................-.-ooo' } },
      { len: 16, d: { hat_offen: '..x...x...x...x.', hat_zu: 'o-.oo-.oo-.oo-.o' } },
      { len: 32, d: { ride: 'o.-.o.-.o.-.o.-.o.-.o.-.o.-.o.-.', cowbell: '...o..o...o.....' + '...o..o...o..o..', tom: '.............-................oo' } },
      { len: 64, t: [T('acid', [0, 0, 8, 10].flatMap((r, b) => [[2, r], [3, r], [6, r], [7, r + 12], [10, r], [11, r], [13, r + (b === 1 ? 3 : 0)], [14, r + 12], [15, r]].map(([s, n]) => [s + b * 16, 1, n])))] },
      { len: 64, t: [C('stab', [0, 0, 1, 2].flatMap((c, b) => [[0, 2, c], [3, 2, c], [6, 2, c], [11, 2, c], [14, 2, c]].map(([s, l, n]) => [s + b * 16, l, n])))] },
      { len: 64, t: [T('hoover', [[0, 6, 12], [8, 3, 15], [12, 3, 10], [16, 10, 12], [32, 6, 12], [40, 3, 15], [44, 3, 19], [48, 6, 17], [56, 6, 14]], .7)] },
      { len: 32, t: [T('v_hey', [[4, 3, 7], [12, 2, 7], [14, 2, 7], [20, 3, 7]]), T('v_yeah', [[26, 5, 10]])] },
    ],
  },
];

/* Aufbau des Rasters, von oben: Loops, Stimme, Akkorde, Bass, darunter links Drums, rechts Melodie */
const ZONES = [
  { id: 'loops', name: 'Loops' }, { id: 'voc', name: 'Stimme' }, { id: 'chord', name: 'Akkorde' },
  { id: 'bass', name: 'Bass' }, { id: 'drums', name: 'Drums' }, { id: 'mel', name: 'Melodie' },
];
const FREE = 64, SIZES = [4, 8, 16, 32, 64];
const onBoard = (song, i) => (song.size ?? 64) === 64 ? i < FREE : i >= FREE && i < FREE + song.size;
const emptyPad = () => ({ s: '', p: 0, v: 1 });
const zoneOf = i => { if (i >= FREE) return 'free'; const r = i >> 3, c = i & 7; return r < 4 ? ZONES[r].id : c < 4 ? 'drums' : 'mel'; };
function kitPads(kit) {
  const pent = SCALES[kit.scale].pent;
  return Array.from({ length: 64 }, (_, i) => {
    const r = i >> 3, c = i & 7, z = zoneOf(i);
    if (z === 'loops') return `l:${kit.id}:${c}`;
    if (z === 'voc') return `n:${kit.voc[c].join(':')}`;
    if (z === 'chord') return `c:${kit.chordI}:${kit.chords[c].join(':')}`;
    if (z === 'bass') return `n:${kit.bassI}:${kit.bass[c]}`;
    if (z === 'drums') return `d:${kit.drums[(7 - r) * 4 + c]}`;
    const k = (7 - r) * 4 + c - 4; return `n:${kit.melI}:${pent[k % 5] + 12 * (k / 5 | 0)}`;
  }).map(s => ({ s, p: 0, v: 1 })).concat(Array.from({ length: 32 }, emptyPad));
}
/* Lied-Fitzel: Ausschnitte aus den Loops. Kennung f:Set:Spuren:Anfang:Länge (in Sechzehnteln) */
const FCOL = { Beats: '#ff8a2b', Bass: '#6fa8ff', Akkorde: '#b79bff', Melodie: '#5fd3bd', Stimme: '#ff86a6', Mischung: '#ffd23c', Eigene: '#ff8a2b' };
const FITZEL = KITS.flatMap(k => {
  const x = k.id === 'tunnel' ? 2 : 1, two = k.loops[7].len > 32;
  return [
    ['Beats', 'Beat komplett', '0123', 0, 32, 'loop'], ['Beats', 'Beat ohne Kick', '123', 0, 32, 'loop'], ['Beats', 'Nur Kick', '0', 0, 32, 'loop'],
    ['Bass', 'Basslauf', '4', 0, 64 * x], ['Bass', 'Bass kurz', '4', 0, 16 * x],
    ['Akkorde', 'Akkorde lang', '5', 0, 64 * x], ['Akkorde', 'Akkorde Anfang', '5', 0, 32 * x], ['Akkorde', 'Akkorde Ende', '5', 32 * x, 32 * x],
    ['Melodie', 'Melodie', '6', 0, k.loops[6].len], ['Melodie', 'Melodie kurz', '6', 0, 16],
    ['Stimme', 'Stimme', '7', 0, 32 * x], ...(two ? [['Stimme', 'Stimme Antwort', '7', 32 * x, 32 * x]] : []), ['Stimme', 'Stimme kurz', '7', 0, 16 * x],
    ['Mischung', 'Akkorde und Stimme', '57', 0, 64 * x], ['Mischung', 'Ruhiger Teil', '4567', 0, 64 * x], ['Mischung', 'Ganzer Drop', '01234567', 0, 64 * x],
  ].map(([g, n, r, a, l, m = 'one']) => ({ g, n, m, kit: k, id: `f:${k.id}:${r}:${a}:${l}` }));
});
const FBY = new Map(FITZEL.map(f => [f.id, f]));
const PART_NAMES = ['Intro', 'Aufbau', 'Drop', 'Ende'];
function newSong(kit, demo) {
  const long = kit.id === 'tunnel' ? 8 : 4;
  // Pads der obersten Drum-Reihe: riser, einschlag, crash
  const R = 32, CR = 34;
  const parts = PART_NAMES.map(() => ({ bars: long, loops: [], ev: [] }));
  if (demo) {
    parts[0].loops = [5, 7]; parts[1].loops = [1, 2, 5, 6]; parts[2].loops = [0, 1, 2, 3, 4, 5, 7]; parts[3].loops = [2, 5, 6];
    const e = (p, s, l) => ({ p, s, l, v: .8 });
    parts[1].ev = [e(R, long * 16 - 32, 32)];
    parts[2].ev = [e(CR, 0, 4)];
    parts[3].ev = [e(CR, 0, 4)];
  }
  return {
    v: 1, size: 64, names: true, id: '', name: demo ? kit.name : 'Neuer Song', kit: kit.id, bpm: kit.bpm, key: kit.key, swing: kit.swing,
    fx: { filter: .5, drums: .8, musik: .8, ...kit.fx }, pads: kitPads(kit), parts, arr: demo ? [0, 1, 2, 2, 1, 2, 3] : [0],
  };
}
if (typeof module !== 'undefined') module.exports = { KITS, newSong, kitPads, QUAL };
