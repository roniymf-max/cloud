// Tadabbur QS. Ad-Duha: story timeline in seconds. The recitation is cut at the reciter's breaths
// into ayat blocks and laid out with short silences between them (never inside a word).
import {FPS} from '../../config';
import type {ClipKey, FaceKey, HoldKey, PathKey} from '../../components/Character';
import type {CamKey2, Ease} from '../../components/CameraRig2';

export const f = (sec: number) => Math.round(sec * FPS);
const PI = Math.PI;
type K3 = [number, number, number];

// ---------------------------------------------------------------------------
// Audio: [source from, source to, placed at]
// ---------------------------------------------------------------------------
export const BLOCKS: [number, number, number][] = [
  [0.0, 4.86, 6.0], // 1-2 (recited without a breath between them)
  [4.86, 9.72, 12.46], // 3
  [9.72, 15.84, 21.32], // 4
  [15.84, 21.42, 29.04], // 5
  [21.42, 28.14, 36.82], // 6
  [28.14, 37.0, 44.54], // 7
  [37.0, 45.14, 54.4], // 8
  [45.14, 50.46, 64.54], // 9
  [50.46, 57.04, 71.06], // 10
  [57.04, 64.31, 78.84], // 11
];
const at = (b: number, src: number) => BLOCKS[b][2] + (src - BLOCKS[b][0]);
export const VOICE_END = at(9, 63.6);
export const ENDCARD_FROM = 89.0;
export const DURATION = f(93.0);

// ---------------------------------------------------------------------------
// Ayat: Arabic (Uthmani-style, vocalised) and the Indonesian meaning, with display times
// ---------------------------------------------------------------------------
export type Ayah = {n: number; ar: string; id: string; from: number; to: number; hold?: boolean};
export const AYAT: Ayah[] = [
  {n: 1, ar: 'وَالضُّحَىٰ', id: 'Demi waktu Dhuha', from: 5.55, to: at(0, 1.26)},
  {n: 2, ar: 'وَاللَّيْلِ إِذَا سَجَىٰ', id: 'Dan demi malam apabila telah sunyi', from: at(0, 1.26), to: 12.25},
  {n: 3, ar: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ', id: 'Tuhanmu tidak meninggalkanmu, dan tidak membencimu.', from: 12.35, to: 21.1, hold: true},
  {n: 4, ar: 'وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ', id: 'Dan sungguh, yang kemudian itu lebih baik bagimu daripada yang permulaan.', from: 21.22, to: 28.85},
  {n: 5, ar: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ', id: 'Dan kelak Tuhanmu pasti memberikan karunia-Nya kepadamu, hingga engkau menjadi puas.', from: 28.95, to: 36.6},
  {n: 6, ar: 'أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ', id: 'Bukankah Dia mendapatimu sebagai seorang yatim, lalu Dia melindungimu?', from: 36.72, to: 44.35},
  {n: 7, ar: 'وَوَجَدَكَ ضَالًّا فَهَدَىٰ', id: 'Dan Dia mendapatimu sebagai seorang yang bingung, lalu Dia memberikan petunjuk.', from: 44.45, to: 54.2},
  {n: 8, ar: 'وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ', id: 'Dan Dia mendapatimu sebagai seorang yang kekurangan, lalu Dia memberikan kecukupan.', from: 54.3, to: 64.35},
  {n: 9, ar: 'فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ', id: 'Maka terhadap anak yatim, janganlah engkau berlaku sewenang-wenang.', from: 64.45, to: 70.85},
  {n: 10, ar: 'وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ', id: 'Dan terhadap orang yang meminta-minta, janganlah engkau menghardik(nya).', from: 70.95, to: 78.6},
  {n: 11, ar: 'وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ', id: 'Dan terhadap nikmat Tuhanmu, hendaklah engkau nyatakan (dengan bersyukur).', from: 78.72, to: 88.2},
];

// ---------------------------------------------------------------------------
// Sets (far apart on x; only the active one is drawn)
// ---------------------------------------------------------------------------
export const SET_X = {dawn: 0, roof: 2000, field: 4000, mem6: 6000, mem7: 6300, mem8: 6600, street: 8000} as const;
export type SetName = keyof typeof SET_X;
export const RX = SET_X.roof;
export const FX = SET_X.field;
export const M6 = SET_X.mem6;
export const M7 = SET_X.mem7;
export const M8 = SET_X.mem8;
export const SX = SET_X.street;

/** where Ilham sits on the roof (facing -z, the city and the east) */
export const SEAT = {x: RX, z: -2.9};

export type Look = 'black' | 'dawn' | 'night' | 'nightLit' | 'blueHour' | 'field' | 'dream' | 'dreamNight' | 'dreamWarm' | 'street' | 'dhuha';

export type RoofS = {day: number; beam: number; wind: number; sun: number};
export type Shot = {
  from: number; to: number; set: SetName; look: Look; keys: {s: number; pos: K3; look: K3; fov?: number; roll?: number; ease?: Ease}[];
  drift?: number;
  roof?: (s: number) => RoofS;
  /** dawn: sunrise progress 0..1 and the horizon line 0..1 */
  dawn?: (s: number) => {sun: number; line: number};
  /** memory sets: warmth/light 0..1 */
  mem?: (s: number) => number;
  /** a soft white flash / dream dissolve into this shot (seconds) */
  dissolve?: number;
};

const ramp = (s: number, a: number, b: number, v0 = 0, v1 = 1) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (s - a) / (b - a)));
const smooth = (s: number, a: number, b: number, v0 = 0, v1 = 1) => {
  const t = Math.min(1, Math.max(0, (s - a) / (b - a)));
  return v0 + (v1 - v0) * t * t * (3 - 2 * t);
};

const HE: K3 = [SEAT.x, 0.72, SEAT.z]; // his head when hugging the knees (approx.)

export const SHOTS: Shot[] = [
  // 1. black, a thin line of orange at the horizon, then the sun rises very slowly behind the mountains
  {from: 0, to: 7.26, set: 'dawn', look: 'dawn', dawn: (s) => ({line: smooth(s, 0.6, 3.0), sun: smooth(s, 2.4, 7.4, 0, 0.55)}), keys: [
    {s: 0, pos: [0, 6, 40], look: [0, 18, -600], fov: 30},
    {s: 7.26, pos: [0, 6.4, 34], look: [0, 22, -600], fov: 29, ease: 'linear'},
  ]},
  // 2. flashback: night, alone on a rooftop, the city below, no stars
  {from: 7.26, to: 9.9, set: 'roof', look: 'night', dissolve: 0.35, roof: () => ({day: 0, beam: 0, wind: 0, sun: 0}), keys: [
    {s: 7.26, pos: [RX + 0.7, 1.3, 1.2], look: [SEAT.x - 0.1, 0.8, SEAT.z - 2.0], fov: 34},
    {s: 9.9, pos: [RX + 0.5, 1.25, 0.6], look: [SEAT.x - 0.1, 0.8, SEAT.z - 2.0], fov: 34, ease: 'linear'},
  ]},
  {from: 9.9, to: 12.4, set: 'roof', look: 'night', roof: () => ({day: 0, beam: 0, wind: 0, sun: 0}), keys: [
    {s: 9.9, pos: [SEAT.x - 2.3, 0.75, SEAT.z - 0.6], look: [SEAT.x, 0.6, SEAT.z], fov: 32},
    {s: 12.4, pos: [SEAT.x - 2.05, 0.78, SEAT.z - 0.75], look: [SEAT.x, 0.62, SEAT.z], fov: 32, ease: 'linear'},
  ]},
  // 3. the key scene: slow push to his bowed face; a tear; then light falls on his shoulder (held)
  {from: 12.4, to: 21.3, set: 'roof', look: 'nightLit', roof: (s) => ({day: 0, beam: smooth(s, 14.0, 16.6), wind: 0, sun: 0}), keys: [
    {s: 12.4, pos: [SEAT.x - 1.3, 0.72, SEAT.z - 0.5], look: [SEAT.x - 0.03, 0.62, SEAT.z - 0.26], fov: 30},
    {s: 16.4, pos: [SEAT.x - 0.72, 0.66, SEAT.z - 0.4], look: [SEAT.x - 0.03, 0.6, SEAT.z - 0.28], fov: 30, ease: 'linear'},
    {s: 21.3, pos: [SEAT.x - 1.3, 1.1, SEAT.z - 0.95], look: [SEAT.x, 0.62, SEAT.z - 0.1], fov: 34, ease: 'inOut'},
  ]},
  // 4. he stands; the camera circles; the sky turns from dark to pale blue; leaves stir in the wind
  {from: 21.3, to: 29.0, set: 'roof', look: 'blueHour', roof: (s) => ({day: smooth(s, 21.6, 28.6, 0.0, 0.62), beam: ramp(s, 21.3, 24.5, 1, 0.25), wind: smooth(s, 22.5, 25.5), sun: smooth(s, 25, 29, 0, 0.2)}), keys: [
    {s: 21.3, pos: [SEAT.x - 1.6, 0.85, SEAT.z - 0.9], look: [SEAT.x, 0.75, SEAT.z], fov: 36},
    {s: 25.2, pos: [SEAT.x - 0.5, 1.35, SEAT.z + 2.2], look: [SEAT.x, 1.35, SEAT.z], fov: 36, ease: 'inOut'},
    {s: 29.0, pos: [SEAT.x + 1.8, 1.55, SEAT.z + 1.2], look: [SEAT.x, 1.5, SEAT.z - 0.4], fov: 38, ease: 'inOut'},
  ]},
  // 5. a footpath through the fields at sunrise; slow, sure steps; the first small smile
  {from: 29.0, to: 32.7, set: 'field', look: 'field', keys: [
    {s: 29.0, pos: [FX + 7.5, 2.1, 9.0], look: [FX, 1.0, -2.0], fov: 34},
    {s: 32.7, pos: [FX + 6.6, 2.0, 6.8], look: [FX, 1.0, -0.2], fov: 34, ease: 'linear'},
  ]},
  {from: 32.7, to: 36.8, set: 'field', look: 'field', keys: [
    {s: 32.7, pos: [FX + 0.5, 1.55, 3.4], look: [FX, 1.5, 0.6], fov: 32},
    {s: 36.8, pos: [FX + 0.45, 1.55, 5.5], look: [FX, 1.5, 2.8], fov: 32, ease: 'linear'},
  ]},
  // 6. memory: a small boy alone at dusk; his grandmother kneels and holds him
  {from: 36.8, to: 44.5, set: 'mem6', look: 'dream', dissolve: 0.9, mem: (s) => smooth(s, 39.8, 42.0), keys: [
    {s: 36.8, pos: [M6 + 1.25, 1.0, 3.3], look: [M6 - 0.15, 0.72, 0.25], fov: 34},
    {s: 44.5, pos: [M6 + 0.85, 0.92, 2.55], look: [M6 - 0.12, 0.7, 0.28], fov: 34, ease: 'linear'},
  ]},
  // 7. memory: lost in the fog at a crossroads; a warm light appears and he walks to it
  {from: 44.5, to: 49.9, set: 'mem7', look: 'dreamNight', dissolve: 0.7, mem: () => 0, keys: [
    {s: 44.5, pos: [M7 + 2.2, 1.5, 4.4], look: [M7, 1.3, 0], fov: 34},
    {s: 49.9, pos: [M7 + 1.6, 1.45, 3.4], look: [M7, 1.35, 0], fov: 34, ease: 'linear'},
  ]},
  {from: 49.9, to: 54.4, set: 'mem7', look: 'dreamNight', mem: (s) => smooth(s, 49.9, 51.6), keys: [
    {s: 49.9, pos: [M7 + 0.4, 1.6, 3.2], look: [M7, 1.4, -6], fov: 36},
    {s: 54.4, pos: [M7 + 0.3, 1.55, 1.2], look: [M7, 1.5, -8], fov: 36, ease: 'linear'},
  ]},
  // 8. memory: an empty plate at a low table; his mother sets down a bowl of warm rice
  {from: 54.4, to: 64.5, set: 'mem8', look: 'dreamWarm', dissolve: 0.7, mem: (s) => smooth(s, 58.4, 60.6), keys: [
    {s: 54.4, pos: [M8 - 0.75, 1.0, 2.3], look: [M8 + 0.05, 0.45, -0.15], fov: 34},
    {s: 57.0, pos: [M8 - 0.95, 1.05, 2.75], look: [M8 + 0.3, 0.55, -0.05], fov: 36, ease: 'inOut'},
    {s: 64.5, pos: [M8 - 0.8, 1.0, 2.45], look: [M8 + 0.25, 0.55, -0.05], fov: 36, ease: 'linear'},
  ]},
  // 9. today: he kneels to a little orphan girl and gives her a book
  {from: 64.5, to: 71.0, set: 'street', look: 'street', dissolve: 0.6, keys: [
    {s: 64.5, pos: [SX + 1.25, 0.95, 2.9], look: [SX - 0.1, 0.78, 0], fov: 32},
    {s: 71.0, pos: [SX + 1.0, 0.9, 2.3], look: [SX - 0.12, 0.76, 0], fov: 32, ease: 'linear'},
  ]},
  // 10. an old man asks at the roadside; he stops and gives with both hands
  {from: 71.0, to: 78.8, set: 'street', look: 'street', keys: [
    {s: 71.0, pos: [SX + 10.3, 1.45, -3.3], look: [SX + 7.9, 1.15, -6.5], fov: 34},
    {s: 78.8, pos: [SX + 9.9, 1.4, -3.75], look: [SX + 8.0, 1.2, -6.5], fov: 34, ease: 'linear'},
  ]},
  // 11. the roof again, now in the Dhuha sun: his hands raised in thanks; the camera rises over the city
  {from: 78.8, to: 83.6, set: 'roof', look: 'dhuha', dissolve: 0.5, roof: () => ({day: 1, beam: 0, wind: 0.7, sun: 1}), keys: [
    {s: 78.8, pos: [SEAT.x + 1.5, 1.25, SEAT.z - 3.2], look: [SEAT.x, 1.35, SEAT.z - 0.3], fov: 34},
    {s: 83.6, pos: [SEAT.x + 1.2, 1.3, SEAT.z - 2.7], look: [SEAT.x, 1.38, SEAT.z - 0.3], fov: 34, ease: 'linear'},
  ]},
  {from: 83.6, to: 93.0, set: 'roof', look: 'dhuha', roof: () => ({day: 1, beam: 0, wind: 0.7, sun: 1}), keys: [
    {s: 83.6, pos: [SEAT.x + 1.2, 2.0, SEAT.z + 2.4], look: [SEAT.x, 1.3, SEAT.z - 1], fov: 36},
    {s: 89.5, pos: [SEAT.x + 9, 14, SEAT.z + 16], look: [SEAT.x, 0, SEAT.z - 20], fov: 40, ease: 'inOut'},
  ]},
];

export const shotAt = (s: number) => SHOTS.find((sh) => s >= sh.from && s < sh.to) ?? SHOTS[SHOTS.length - 1];
export const camKeys = (shot: Shot): CamKey2[] =>
  shot.keys.map((k) => ({at: f(k.s), pos: k.pos, look: k.look, fov: k.fov, roll: k.roll, ease: k.ease}));
export const clipFor = (set: SetName): [number, number] => (set === 'dawn' ? [1, 6000] : set === 'roof' ? [0.02, 2000] : [0.02, 1500]);

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
export type Track = {clips: ClipKey[]; path: PathKey[]; holds?: HoldKey[]; face?: FaceKey[]; hide?: [number, number][]};
const C = (s: number, clip: string, fade = 8): ClipKey => ({at: f(s), clip, fade});
const Hk = (a: number, b: number, item: HoldKey['item'], hand: 'L' | 'R' = 'R'): HoldKey => ({from: f(a), to: f(b), item, hand});
const F = (s: number, smile = 0, sad = 0): FaceKey => ({at: f(s), smile, sad});
type PE = [number, number, number, number, boolean?, number?]; // s, x, z, rotY, jump, y
const path = (list: PE[]): PathKey[] => {
  const out: PathKey[] = [];
  list.forEach(([s, x, z, r, jump, y], i) => {
    if (jump && i > 0) {
      const p = out[out.length - 1];
      out.push({...p, at: f(s) - 1});
    }
    out.push({at: f(s), x, z, rotY: r, y: y ?? 0});
  });
  return out;
};
const OFF: PE = [0, -9000, 0, 0];

/** the field walk: toward the camera along the path (+z) */
const fieldWalk = (): PE[] => {
  const out: PE[] = [];
  for (let k = 0; k <= 16; k++) {
    const s = 29.0 + k * 0.5;
    out.push([s, FX, -3.0 + (s - 29.0) * 0.78, 0, k === 0]);
  }
  return out;
};

export const ILHAM: Track = {
  clips: [
    C(0, 'ground_hug'), C(12.4, 'ground_hug_bow', 12), C(18.6, 'ground_hug_up', 20), C(21.55, 'ground_stand', 10), C(26.0, 'stand_open', 18),
    C(29.0, 'walk', 1),
    C(44.5, 'look_around', 1), C(50.4, 'walk', 14),
    C(64.5, 'kneel_give', 1), C(67.6, 'kneel_pat', 16),
    C(71.0, 'walk', 1), C(72.6, 'idle', 10), C(73.1, 'give_bow', 10),
    C(78.8, 'dua', 1),
  ],
  path: path([
    [0, SEAT.x, SEAT.z, PI],
    [29.0, FX, -3.0, 0, true], ...fieldWalk(),
    [44.5, M7 - 0.2, 0.2, -0.4, true], [50.4, M7 - 0.2, 0.2, PI + 0.05], [50.6, M7 - 0.2, 0.0, PI + 0.05], [54.4, M7 - 0.05, -4.2, PI + 0.05],
    [64.5, SX + 0.38, 0.02, -PI / 2 - 0.12, true],
    [71.0, SX + 6.4, -4.7, 2.37, true], [72.6, SX + 7.72, -6.06, 2.45], [72.9, SX + 7.75, -6.1, 2.54],
    [78.8, SEAT.x, SEAT.z - 0.3, PI, true],
  ]),
  holds: [Hk(64.5, 66.55, 'cbook'), Hk(73.1, 74.55, 'money20')],
  face: [F(0, 0, 0.55), F(16.6, 0, 0.35), F(24, 0, 0.1), F(29, 0.05, 0), F(33.8, 0.05, 0), F(35.0, 0.45, 0), F(44.5, 0, 0.35), F(51.0, 0.2, 0), F(64.5, 0.4, 0), F(71, 0.35, 0), F(78.8, 0.25, 0)],
  hide: [[36.8, 44.5], [54.4, 64.5]],
};
export const KECIL: Track = {
  clips: [C(36.8, 'child_sad', 1), C(54.4, 'ground_hug', 1)],
  path: path([OFF, [36.8, M6 + 0.05, 0.12, -0.74, true], [54.4, M8 - 0.05, -0.38, 0.18, true], [64.5, -9000, 0, 0, true]]),
  face: [F(36.8, 0, 0.7), F(41.0, 0.1, 0.25), F(54.4, 0, 0.5), F(59.5, 0.45, 0)],
};
export const NENEK: Track = {
  clips: [C(36.8, 'walk', 1), C(39.4, 'kneel_hug', 14), C(43.4, 'kneel_hug_loop', 10)],
  path: path([OFF, [36.8, M6 - 2.2, 0.9, PI / 2, true], [39.3, M6 - 0.25, 0.44, 2.4], [39.4, M6 - 0.173, 0.363, 2.4], [44.5, -9000, 0, 0, true]]),
  face: [F(36.8, 0.2, 0.2), F(40.5, 0.45, 0)],
};
export const UMI: Track = {
  clips: [C(56.4, 'walk', 1), C(58.0, 'kneel_give', 12)],
  path: path([OFF, [56.4, M8 + 1.75, 0.5, -PI / 2 - 0.1, true], [57.95, M8 + 0.62, 0.22, -PI / 2 - 0.25], [64.5, -9000, 0, 0, true]]),
  holds: [Hk(56.4, 59.55, 'bowl')],
  face: [F(54.4, 0.35, 0)],
};
export const YATIM: Track = {
  clips: [C(64.5, 'child_sad', 1), C(67.0, 'idle', 20)],
  path: path([OFF, [64.5, SX - 0.42, -0.05, PI / 2 - 0.08, true], [71.0, -9000, 0, 0, true]]),
  holds: [Hk(66.6, 71.0, 'cbook', 'R')],
  face: [F(64.5, 0, 0.5), F(66.8, 0.25, 0.1), F(68.0, 0.55, 0)],
};
export const KAKEK: Track = {
  clips: [C(71.0, 'ask', 1), C(73.9, 'ask_receive', 12)],
  path: path([OFF, [71.0, SX + 8.3, -6.9, -0.6, true], [78.8, -9000, 0, 0, true]]),
  holds: [Hk(74.6, 78.8, 'money20')],
  face: [F(71.0, 0, 0.3), F(74.6, 0.5, 0)],
};

/** set an x belongs to */
export const setOfX = (x: number): SetName | null => {
  let best: SetName | null = null;
  let bd = 120;
  for (const k of Object.keys(SET_X) as SetName[]) {
    const d = Math.abs(x - SET_X[k]);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
};

/** a tear: from the eye down the cheek and a fall (seconds) */
export const TEAR = {from: 15.0, slide: 1.0, fall: 0.22};
