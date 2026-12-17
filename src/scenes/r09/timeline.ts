// Renungan #09 "Kembalian yang Terlupa": story timeline in seconds of the narration.
// Narration timings come from the recording (local Whisper + silencedetect).
import {FPS} from '../../config';
import type {ClipKey, FaceKey, HoldKey, PathKey} from '../../components/Character';
import type {CamKey} from '../../components/CameraRig';

export const f = (sec: number) => Math.round(sec * FPS);

export const AUDIO_END = 75.6;
export const OUTRO = 4.0;
/** brand end card (Diyaul Islah logo) starts here */
export const ENDCARD_FROM = AUDIO_END + 1.1;
export const DURATION = f(AUDIO_END + OUTRO);

const PI = Math.PI;
/** rotY for a character facing along (dx, dz). Characters face +Z at rotY = 0. */
export const face = (dx: number, dz: number) => Math.atan2(dx, dz);

// ---------------------------------------------------------------------------
// Layout (meters). Warung floor y=0, open front at z=0.9, street beyond.
// ---------------------------------------------------------------------------
export const DANI_SPOT = {x: -0.45, z: -0.25};
export const STOOL = {x: -0.92, z: -0.52};
export const COUNTER_FRONT = {x: -0.15, z: 1.08}; // customer stands here, facing -Z
export const DRAWER = {x: -0.5, y: 0.52, z: 0.175, w: 0.32, h: 0.1, depth: 0.4, travel: 0.26};
export const COUNTER_TOP_Y = 0.952;
export const MONEY_ON_COUNTER = {x: -0.15, z: 0.34};
export const BAG_ON_COUNTER = {x: 0.05, z: 0.42};

// ---------------------------------------------------------------------------
// Environment state
// ---------------------------------------------------------------------------
export type Tod = 'day' | 'sore' | 'maghrib';
export const todAt = (s: number): Tod => (s < 43.0 ? 'day' : s < 48.65 ? 'sore' : 'maghrib');
export const rainAt = (s: number) => {
  if (s < 42.8) return 0;
  if (s < 44.0) return (s - 42.8) / 1.2;
  if (s < 63.0) return 1;
  if (s < 68.0) return 1 - (s - 63.0) / 5.0;
  return 0;
};
/** wall clock (hours) shown on the back wall */
export const clockAt = (s: number) => (s < 43 ? 7 + 10 / 60 + s / 3600 : s < 48.65 ? 16 + 40 / 60 : 17 + 55 / 60);

/** drawer opening 0..1 */
export const drawerAt = (s: number) => {
  const pulses: [number, number][] = [
    [8.2, 10.15], // morning earnings
    [39.5, 42.7], // money + note go in
    [54.6, 55.7], // money comes out
  ];
  for (const [a, b] of pulses) {
    if (s >= a - 0.3 && s <= b + 0.3) {
      if (s < a) return (s - (a - 0.3)) / 0.3;
      if (s > b) return 1 - (s - b) / 0.3;
      return 1;
    }
  }
  return 0;
};

// Where the forgotten 20rb note is.
export type MoneyState = 'hidden' | 'counter' | 'drawer';
export const moneyAt = (s: number): MoneyState => {
  if (s < 16.35) return 'hidden'; // still in Dani's hand / not given yet
  if (s < 37.95) return 'counter';
  if (s < 40.1) return 'hidden'; // in Dani's hand
  if (s < 55.0) return 'drawer';
  return 'hidden'; // in hands
};
export const noteInDrawerAt = (s: number) => s >= 40.7 && s < 55.0;
export const bagOnCounterAt = (s: number) => s < 16.6;

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
type Track = {clips: ClipKey[]; path: PathKey[]; face?: FaceKey[]; holds?: HoldKey[]; speech?: [number, number][]; visible?: [number, number][]};

const C = (s: number, clip: string, fade = 8): ClipKey => ({at: f(s), clip, fade});
const Pk = (s: number, x: number, z: number, rotY: number): PathKey => ({at: f(s), x, z, rotY});
const Fk = (s: number, smile = 0, sad = 0, open = 0): FaceKey => ({at: f(s), smile, sad, open});
const Hk = (a: number, b: number, item: HoldKey['item'], hand: 'L' | 'R' = 'R'): HoldKey => ({from: f(a), to: f(b), item, hand});

const D = DANI_SPOT;
export const DANI: Track = {
  clips: [
    C(0, 'arrange'),
    C(7.1, 'drawer', 10),
    C(10.5, 'arrange', 12),
    C(12.6, 'idle', 12),
    C(14.0, 'receive', 8),
    C(15.0, 'give', 8),
    C(16.5, 'idle', 10),
    C(17.6, 'arrange', 12),
    C(22.6, 'look_down', 10),
    C(24.7, 'look_around', 8),
    C(28.0, 'think', 12),
    C(31.3, 'resolve', 12),
    C(37.2, 'pay', 10),
    C(38.4, 'drawer', 10),
    C(41.8, 'idle', 12),
    C(45.0, 'give', 8),
    C(46.1, 'idle', 10),
    C(47.2, 'walk', 6),
    C(47.75, 'sit', 6),
    C(52.5, 'stand_up', 4),
    C(53.4, 'walk', 6),
    C(53.95, 'drawer_take', 6),
    C(55.3, 'give', 8),
    C(56.7, 'idle', 12),
    C(62.2, 'nod', 8),
    C(63.6, 'idle', 8),
    C(64.2, 'wave', 10),
    C(67.2, 'idle', 15),
  ],
  path: [
    Pk(0, D.x, D.z, 0),
    Pk(47.2, D.x, D.z, 0),
    Pk(47.5, (D.x + STOOL.x) / 2, (D.z + STOOL.z) / 2, face(STOOL.x - D.x, STOOL.z - D.z)),
    Pk(47.8, STOOL.x, STOOL.z, 0),
    Pk(53.4, STOOL.x, STOOL.z, 0),
    Pk(53.65, (D.x + STOOL.x) / 2, (D.z + STOOL.z) / 2, face(D.x - STOOL.x, D.z - STOOL.z) * 0.5),
    Pk(53.95, D.x, D.z, 0),
  ],
  face: [
    Fk(0, 0.45), Fk(12.6, 0.3), Fk(14.2, 0.55), Fk(17.0, 0.3),
    Fk(22.7, 0, 0, 0.18), Fk(24.0, 0, 0.25, 0.1), Fk(25.2, 0, 0.35),
    Fk(28.2, 0.28, 0.05), Fk(30.6, 0.2, 0.1),
    Fk(31.5, 0, 0.6), Fk(33.6, 0, 0.35), Fk(34.6, 0.15, 0), Fk(36.0, 0.2, 0),
    Fk(41.8, 0.1), Fk(45.0, 0.5), Fk(47.0, 0.15), Fk(49.5, 0, 0.1),
    Fk(52.6, 0.1), Fk(55.4, 0.35), Fk(58.0, 0.5), Fk(60.0, 0.9), Fk(63.5, 0.8), Fk(68, 0.6),
  ],
  holds: [
    Hk(6.4, 8.95, 'change'),
    Hk(14.55, 15.1, 'money50', 'R'),
    Hk(15.1, 16.35, 'change'),
    Hk(37.95, 40.1, 'money20'),
    Hk(40.1, 40.7, 'note'),
    Hk(55.0, 56.4, 'money20'),
    Hk(44.9, 45.85, 'plastic'),
  ],
};

const B0 = COUNTER_FRONT;
export const BAPAK: Track = {
  clips: [
    C(11.4, 'walk', 1),
    C(13.35, 'idle', 8),
    C(13.7, 'pay', 8),
    C(14.8, 'idle', 10),
    C(15.9, 'receive', 8),
    C(16.8, 'idle', 6),
    C(17.4, 'walk_fast', 6),
    C(48.6, 'walk_fast', 1),
    C(50.9, 'worried', 10),
    C(55.75, 'receive', 8),
    C(56.6, 'stunned', 8),
    C(58.6, 'thank', 10),
    C(62.7, 'nod', 8),
    C(63.6, 'walk', 10),
  ],
  path: [
    Pk(11.4, 3.0, 2.05, face(-2.9, -1.0)),
    Pk(13.05, 0.25, 1.18, face(-2.9, -1.0)),
    Pk(13.45, B0.x, B0.z, -PI),
    Pk(17.4, B0.x, B0.z, -PI),
    Pk(17.85, B0.x - 0.3, B0.z + 0.2, -PI / 2 - 0.25),
    Pk(20.6, -4.0, 1.75, -PI / 2),
    // returns at maghrib from the left
    Pk(48.6, -3.9, 1.8, PI / 2),
    Pk(50.5, B0.x - 0.25, B0.z + 0.15, PI / 2 + 0.35),
    Pk(50.95, B0.x, B0.z, PI),
    Pk(63.6, B0.x, B0.z, PI),
    Pk(64.1, B0.x + 0.35, B0.z + 0.25, PI / 2 + 0.3),
    Pk(68.6, 4.2, 1.85, PI / 2),
  ],
  face: [
    Fk(11.4, 0.1), Fk(13.8, 0.3), Fk(16.0, 0.15), Fk(17.4, 0, 0.15),
    Fk(48.6, 0, 1.0), Fk(51.0, 0, 1.0), Fk(55.8, 0, 0.6), Fk(56.5, 0, 0.25, 0.3),
    Fk(57.6, 0.2, 0.1, 0.1), Fk(58.1, 1.0, 0), Fk(63.6, 0.8), Fk(66, 0.6),
  ],
  holds: [
    Hk(13.0, 14.55, 'money50'),
    Hk(16.6, 20.8, 'bag', 'L'),
    Hk(56.4, 58.6, 'money20'),
    Hk(58.6, 70, 'money20', 'L'),
  ],
  speech: [[f(59.64), f(62.64)]],
  visible: [[f(11.3), f(20.9)], [f(48.5), f(70)]],
};

export const IBU: Track = {
  clips: [C(0, 'arrange'), C(2.6, 'walk', 10), C(5.6, 'arrange', 10), C(33.2, 'idle', 10), C(36.2, 'arrange', 12)],
  path: [
    Pk(0, 0.55, -1.25, PI),
    Pk(2.6, 0.55, -1.25, PI),
    Pk(3.0, 0.75, -1.2, face(0.6, -0.1)),
    Pk(4.4, 1.25, -1.55, face(0.1, -1)),
    Pk(5.4, 1.25, -2.35, PI),
    Pk(33.0, 1.25, -2.35, PI),
    Pk(33.6, 1.25, -2.35, 0.25),
    Pk(35.9, 1.25, -2.35, 0.25),
    Pk(36.4, 1.25, -2.35, PI),
  ],
  face: [Fk(0, 0.4), Fk(33.3, 0.7), Fk(36.5, 0.4)],
  visible: [[0, f(43.0)]],
};

const P0 = COUNTER_FRONT;
export const PEMBELI: Track = {
  clips: [C(43.0, 'idle', 1), C(45.3, 'receive', 8), C(46.0, 'nod', 8), C(46.9, 'walk', 10)],
  path: [
    Pk(43.0, P0.x + 0.05, P0.z, -PI),
    Pk(46.9, P0.x + 0.05, P0.z, -PI),
    Pk(47.3, P0.x - 0.25, P0.z + 0.25, -PI / 2 - 0.3),
    Pk(49.6, -3.8, 1.8, -PI / 2),
  ],
  face: [Fk(43, 0.3), Fk(45.6, 0.8), Fk(47.5, 0.5)],
  holds: [Hk(45.85, 50, 'plastic', 'R')],
  visible: [[f(43.0), f(49.7)]],
};

// ---------------------------------------------------------------------------
// Camera shots. Each shot holds its own keys (seconds, absolute).
// ---------------------------------------------------------------------------
type Shot = {from: number; to: number; keys: {s: number; pos: [number, number, number]; look: [number, number, number]; fov?: number}[]; shake?: number};

export const SHOTS: Shot[] = [
  // 1. establishing: street to warung
  {from: 0, to: 6.4, shake: 1, keys: [
    {s: 0, pos: [0.7, 1.2, 7.4], look: [-0.15, 1.75, 0], fov: 42},
    {s: 3.8, pos: [0.6, 1.22, 7.1], look: [-0.18, 1.72, 0], fov: 42},
    {s: 6.4, pos: [0.25, 1.45, 4.1], look: [-0.3, 1.12, 0], fov: 36},
  ]},
  // 2. earnings into the drawer, from behind the counter
  {from: 6.4, to: 11.7, keys: [
    {s: 6.4, pos: [0.75, 1.55, 0.6], look: [-0.5, 1.0, -0.2], fov: 46},
    {s: 11.7, pos: [0.62, 1.5, 0.5], look: [-0.5, 1.02, -0.2], fov: 44},
  ]},
  // 3. bapak arrives and pays
  {from: 11.7, to: 17.6, shake: 1, keys: [
    {s: 11.7, pos: [2.1, 1.55, 3.5], look: [0.4, 1.1, 0.8], fov: 36},
    {s: 13.6, pos: [1.75, 1.5, 3.15], look: [-0.25, 1.12, 0.6], fov: 36},
    {s: 17.6, pos: [1.55, 1.48, 2.95], look: [-0.3, 1.1, 0.55], fov: 35},
  ]},
  // 4a. he hurries off to the left
  {from: 17.6, to: 20.3, shake: 1, keys: [
    {s: 17.6, pos: [-0.2, 1.5, 3.7], look: [-0.4, 1.1, 1.0], fov: 38},
    {s: 20.3, pos: [-0.7, 1.5, 3.7], look: [-2.8, 1.1, 1.6], fov: 38},
  ]},
  // 4b. the note left on the counter
  {from: 20.3, to: 22.5, keys: [
    {s: 20.3, pos: [0.25, 1.25, 1.12], look: [MONEY_ON_COUNTER.x, COUNTER_TOP_Y, MONEY_ON_COUNTER.z], fov: 30},
    {s: 22.5, pos: [0.12, 1.17, 0.92], look: [MONEY_ON_COUNTER.x, COUNTER_TOP_Y, MONEY_ON_COUNTER.z], fov: 28},
  ]},
  // 5. Dani looks at the money
  {from: 22.5, to: 24.6, keys: [
    {s: 22.5, pos: [-0.05, 1.08, 1.25], look: [D.x, 1.18, D.z], fov: 30},
    {s: 24.6, pos: [-0.1, 1.08, 1.12], look: [D.x, 1.17, D.z], fov: 28},
  ]},
  // 6. nobody sees; ibu in the kitchen
  {from: 24.6, to: 27.9, keys: [
    {s: 24.6, pos: [-1.3, 1.45, 0.75], look: [0.9, 1.1, -1.7], fov: 38},
    {s: 27.9, pos: [-1.2, 1.42, 0.62], look: [0.9, 1.1, -1.7], fov: 37},
  ]},
  // 7. "ini rezeki, kan?"
  {from: 27.9, to: 31.1, keys: [
    {s: 27.9, pos: [-0.3, 1.22, 1.6], look: [D.x, 1.12, D.z], fov: 32},
    {s: 31.1, pos: [-0.36, 1.2, 1.3], look: [D.x, 1.13, D.z], fov: 30},
  ]},
  // 8a. he remembers
  {from: 31.1, to: 33.5, keys: [
    {s: 31.1, pos: [0.45, 1.3, 1.35], look: [D.x, 1.15, D.z], fov: 32},
    {s: 33.5, pos: [0.15, 1.3, 1.4], look: [D.x, 1.15, D.z], fov: 31},
  ]},
  // 8b. mother's advice: ibu turns in the kitchen doorway light
  {from: 33.5, to: 35.2, keys: [
    {s: 33.5, pos: [0.95, 1.45, -0.55], look: [1.25, 1.2, -2.35], fov: 30},
    {s: 35.2, pos: [1.0, 1.43, -0.75], look: [1.25, 1.2, -2.35], fov: 29},
  ]},
  // 8c. resolve and nod
  {from: 35.2, to: 37.1, keys: [
    {s: 35.2, pos: [-0.2, 1.22, 1.35], look: [D.x, 1.15, D.z], fov: 30},
    {s: 37.1, pos: [-0.28, 1.2, 1.2], look: [D.x, 1.15, D.z], fov: 29},
  ]},
  // 9a. picks it up
  {from: 37.1, to: 40.0, keys: [
    {s: 37.1, pos: [0.7, 1.4, -0.95], look: [D.x, 0.85, 0.15], fov: 38},
    {s: 40.0, pos: [0.55, 1.32, -0.85], look: [D.x, 0.75, 0.1], fov: 36},
  ]},
  // 9b. into the drawer with the note (top-down)
  {from: 40.0, to: 43.0, keys: [
    {s: 40.0, pos: [-0.9, 1.3, -0.3], look: [DRAWER.x, DRAWER.y, 0.03], fov: 34},
    {s: 43.0, pos: [-0.85, 1.2, -0.22], look: [DRAWER.x, DRAWER.y, 0.03], fov: 30},
  ]},
  // 10. rain, afternoon
  {from: 43.0, to: 44.9, keys: [
    {s: 43.0, pos: [1.4, 0.55, 5.6], look: [-0.2, 1.45, 0.4], fov: 40},
    {s: 44.9, pos: [1.2, 0.6, 5.0], look: [-0.2, 1.4, 0.4], fov: 40},
  ]},
  // 11. serves another buyer, then sits and waits
  {from: 44.9, to: 48.65, shake: 1, keys: [
    {s: 44.9, pos: [-1.45, 1.4, 2.55], look: [-0.25, 1.05, 0.35], fov: 38},
    {s: 48.65, pos: [-1.3, 1.35, 2.3], look: [-0.45, 0.95, 0.1], fov: 38},
  ]},
  // 12. maghrib: bapak returns, worried
  {from: 48.65, to: 52.2, shake: 1, keys: [
    {s: 48.65, pos: [2.2, 1.5, 3.6], look: [-1.4, 1.15, 1.3], fov: 38},
    {s: 50.9, pos: [1.9, 1.45, 3.2], look: [-0.25, 1.15, 0.7], fov: 36},
    {s: 52.2, pos: [1.8, 1.45, 3.05], look: [-0.25, 1.15, 0.6], fov: 35},
  ]},
  // 13. Dani stands, opens the drawer, hands it over (profile two-shot)
  {from: 52.2, to: 56.0, keys: [
    {s: 52.2, pos: [0.8, 1.55, 0.65], look: [-0.7, 0.95, -0.35], fov: 48},
    {s: 56.0, pos: [0.7, 1.5, 0.6], look: [-0.5, 1.0, -0.15], fov: 44},
  ]},
  // 14a. over Dani's shoulder onto bapak
  {from: 56.0, to: 59.6, keys: [
    {s: 56.0, pos: [-0.85, 1.42, -0.85], look: [B0.x, 1.45, B0.z], fov: 30},
    {s: 59.6, pos: [-0.78, 1.42, -0.72], look: [B0.x, 1.47, B0.z], fov: 28},
  ]},
  // 14b. "Terima kasih, Nak": two-shot
  {from: 59.6, to: 63.0, keys: [
    {s: 59.6, pos: [0.42, 1.6, 1.72], look: [-0.45, 1.22, -0.25], fov: 30},
    {s: 63.0, pos: [0.38, 1.58, 1.6], look: [-0.45, 1.22, -0.25], fov: 28},
  ]},
  // 15. message: crane back from the glowing warung
  {from: 63.0, to: AUDIO_END + OUTRO, keys: [
    {s: 63.0, pos: [0.35, 1.5, 3.1], look: [-0.3, 1.2, 0.3], fov: 36},
    {s: 70.0, pos: [0.4, 2.4, 6.2], look: [0.0, 1.35, 0.2], fov: 38},
    {s: AUDIO_END + 2.0, pos: [0.45, 3.1, 8.8], look: [0.0, 1.45, 0.0], fov: 40},
  ]},
];

export const camKeysFor = (shot: Shot): CamKey[] => shot.keys.map((k) => ({at: f(k.s), pos: k.pos, look: k.look, fov: k.fov}));

// ---------------------------------------------------------------------------
// Subtitles: script text on the measured segments; '|' splits a segment
// proportionally by characters.
// ---------------------------------------------------------------------------
const SEGMENTS: [number, number, string][] = [
  [0.0, 6.0, 'Pagi di depan warung kecil, | Dani, dua belas tahun, membantu ibunya menata gorengan.'],
  [6.76, 11.2, 'Ia tahu, setiap uang yang masuk laci itu | hasil keringat, bukan hanya hitungan.'],
  [12.24, 17.28, 'Seorang bapak membeli dua bungkus nasi, | membayar lima puluh ribu, dan menerima kembalian.'],
  [18.08, 22.08, 'Lalu ia pergi dengan tergesa-gesa, | meninggalkan uang dua puluh ribu di atas meja.'],
  [23.04, 24.04, 'Dani menatap uang itu.'],
  [24.92, 27.4, 'Tidak ada yang melihat. Ibunya sedang di dapur.'],
  [28.16, 30.64, 'Ia sempat berpikir, “Ini rezeki, kan?”'],
  [31.52, 36.6, 'Lalu ia ingat pesan ibunya: | uang yang bukan hak kita, tetap harus kita kembalikan.'],
  [37.56, 42.56, 'Dani menyimpan uang itu di laci | dan menandainya dengan kertas kecil | bertuliskan jam dan ciri bapak tadi.'],
  [43.32, 44.52, 'Hujan turun sore itu.'],
  [45.12, 48.24, 'Ia tetap menunggu, | sambil melayani pembeli lain dengan sabar.'],
  [49.04, 51.92, 'Menjelang magrib, | bapak itu kembali dengan wajah cemas.'],
  [52.52, 55.52, 'Dani berdiri, membuka laci, | dan menyerahkan uang itu utuh.'],
  [56.28, 59.28, 'Bapak itu terdiam, | lalu tersenyum dan berkata,'],
  [59.64, 62.64, '“Terima kasih, Nak. | Kamu jujur saat tidak ada yang melihat.”'],
  [63.36, 65.68, 'Kejujuran tidak selalu dilihat orang.'],
  [66.36, 69.68, 'Yang kita lakukan saat sendirian, | itulah yang sebenarnya menjadi diri kita.'],
];

export type Sub = {from: number; to: number; text: string};
export const SUBTITLES: Sub[] = SEGMENTS.flatMap(([a, b, text]) => {
  const parts = text.split('|').map((p) => p.trim());
  const total = parts.reduce((n, p) => n + p.length, 0);
  let t = a;
  return parts.map((p, i) => {
    const d = ((b - a) * p.length) / total;
    const sub = {from: f(t), to: f(i === parts.length - 1 ? b + 0.25 : t + d), text: p};
    t += d;
    return sub;
  });
});

export const AYAT_FROM = 70.2;
