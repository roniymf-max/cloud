// Renungan #10 "Janji Jam Empat": story timeline in seconds of the narration (Whisper word times).
import {FPS} from '../../config';
import type {ClipKey, FaceKey, HoldKey, PathKey} from '../../components/Character';
import type {CamKey2, Ease} from '../../components/CameraRig2';

export const f = (sec: number) => Math.round(sec * FPS);

export const AUDIO_END = 95.8;
export const OUTRO = 4.2;
export const ENDCARD_FROM = AUDIO_END + 1.1;
export const DURATION = f(AUDIO_END + OUTRO);
export const AYAT_FROM = 90.0;

const PI = Math.PI;

// ---------------------------------------------------------------------------
// Sets (each world lives at its own x offset; only the active one is drawn)
// ---------------------------------------------------------------------------
export type SetName = 'office' | 'meet' | 'kopi' | 'void';
export const SET_X: Record<SetName, number> = {office: 0, meet: 25, kopi: 50, void: -40};
const K = SET_X.kopi;
const M = SET_X.meet;
const V = SET_X.void;

// office layout
export const DESK_TOP = 0.74;
export const ARIF_SEAT = {x: 0, z: 0.6};
export const SARI_SEAT = {x: 2.0, z: 0.6};
export const DESK_C_SEAT = {x: -2.1, z: 0.6};
export const PHONE_POS: [number, number, number] = [0.42, DESK_TOP + 0.0048, 0.15];
export const WALL_CLOCK: [number, number, number] = [1.05, 2.3, -1.52];
export const MONITOR = {x: 0, y: DESK_TOP, z: -0.2};
export const STACK_POS: [number, number, number] = [-0.46, DESK_TOP, -0.02];
export const HENDRA_AT = {x: -0.78, z: 0.55};
// kopi layout
export const YUSUF_K = {x: K, z: 0};
export const ARIF_K = {x: K + 0.64, z: 0};
export const KOPI_TABLE = {x: K + 0.3, z: 0.55, y: 0.74};
export const GLASS_POS: [number, number, number] = [K + 0.3, 0.74, 0.42];
export const FOLDER_POS: [number, number, number] = [K - 0.02, 0.742, 0.5];
export const DARTO_AT = {x: K - 1.0, z: -1.75};

// ---------------------------------------------------------------------------
// Time state
// ---------------------------------------------------------------------------
/** clock in hours shown on wall clocks, monitor and phone */
export const clockAt = (s: number) => {
  const lin = (a: number, b: number, h0: number, h1: number) => h0 + ((h1 - h0) * (s - a)) / (b - a);
  if (s < 18.5) return 7 + 41 / 60 + s / 360;
  if (s < 21.0) return lin(18.5, 21.0, 7.8, 12.1);
  if (s < 22.7) return lin(21.0, 22.7, 13.1, 14.6);
  if (s < 24.4) return lin(22.7, 24.4, 14.75, 15.3);
  if (s < 33.6) return 15 + 32 / 60 + (s - 24.4) / 600;
  if (s < 53.5) return 15.75 + (s > 45 ? 1 / 60 : 0);
  if (s < 73.2) return 16 + 2 / 60 + (s - 57) / 300;
  if (s < 79.6) return 8 + 5 / 60;
  return 18 + 22 / 60;
};

export const fmtClock = (h: number) => {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60 + 1e-6);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

/** paper stack height on Arif's desk */
export const stackAt = (s: number) => (s < 22.7 ? 0.03 : s < 24.4 ? 0.03 + ((s - 22.7) / 1.7) * 0.15 : 0.18);

// ---------------------------------------------------------------------------
// Phone screen state
// ---------------------------------------------------------------------------
export const YUSUF_MSG = 'Rif, bisa bantu lihat CV-ku? Nanti jam empat, di warung kopi biasa.';
export const REPLY = 'Siap, jam empat.';
export const EXCUSE = 'Maaf, Suf, mendadak ada kerjaan. Lain kali, ya.';
export const THANKS_TXT = 'Rif, hari ini hari pertama aku kerja lagi. Makasih, ya, udah datang waktu itu.';

export type PhoneState = {
  mode: 'off' | 'lock' | 'chat';
  /** messages visible: [fromMe, text, time, popT 0..1] */
  msgs: [boolean, string, string, number][];
  draft: string;
  caret: boolean;
  clock: string;
  /** vibration offset in metres */
  buzz: number;
};

const typed = (s: number, a: number, b: number, text: string) => text.slice(0, Math.max(0, Math.min(text.length, Math.round(((s - a) / (b - a)) * text.length))));

export const phoneAt = (s: number): PhoneState => {
  const clock = fmtClock(clockAt(s));
  const buzz = [2.0, 2.45].some((t) => s >= t && s < t + 0.32) || (s >= 9.25 && s < 9.55) || (s >= 76.9 && s < 77.2) ? Math.sin(s * 260) * 0.0016 : 0;
  if (s < 2.0) return {mode: 'off', msgs: [], draft: '', caret: false, clock, buzz};
  if (s < 8.6) return {mode: 'lock', msgs: [[false, YUSUF_MSG, '07:42', 1]], draft: '', caret: false, clock, buzz};
  const pop = (t: number) => Math.min(1, Math.max(0, (s - t) / 0.25));
  const msgs: PhoneState['msgs'] = [[false, YUSUF_MSG, '07:42', s < 73 ? pop(9.2) : 1]];
  let draft = '';
  if (s >= 16.9 && s < 17.85) draft = typed(s, 16.9, 17.7, REPLY);
  if (s >= 17.85) msgs.push([true, REPLY, '07:44', pop(17.85)]);
  if (s >= 39.18 && s < 52.96) draft = typed(s, 39.18, 42.0, EXCUSE);
  if (s >= 52.96 && s < 53.5) draft = EXCUSE.slice(0, Math.max(0, Math.round(EXCUSE.length * (1 - (s - 52.96) / 0.45))));
  if (s >= 76.9) msgs.push([false, THANKS_TXT, '08:05', pop(76.9)]);
  const caret = s >= 36.6 && s < 53.5 ? Math.floor(s * 2.2) % 2 === 0 || (s > 39.1 && s < 42.1) : s >= 16.6 && s < 17.85;
  return {mode: 'chat', msgs, draft, caret, clock, buzz};
};

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
export type Track = {clips: ClipKey[]; path: PathKey[]; face?: FaceKey[]; holds?: HoldKey[]; speech?: [number, number][]};

const C = (s: number, clip: string, fade = 8): ClipKey => ({at: f(s), clip, fade});
const Fk = (s: number, smile = 0, sad = 0, open = 0): FaceKey => ({at: f(s), smile, sad, open});
const Hk = (a: number, b: number, item: HoldKey['item'], hand: 'L' | 'R' = 'R'): HoldKey => ({from: f(a), to: f(b), item, hand});

type PE = [number, number, number, number, boolean?]; // s, x, z, rotY, jump
const OFF: [number, number] = [200, 0];
const path = (list: PE[]): PathKey[] => {
  const out: PathKey[] = [];
  list.forEach(([s, x, z, r, jump], i) => {
    if (jump && i > 0) {
      const p = out[out.length - 1];
      out.push({...p, at: f(s) - 1});
    }
    out.push({at: f(s), x, z, rotY: r});
  });
  return out;
};

const A = ARIF_SEAT;
export const ARIF: Track = {
  clips: [
    C(0, 'sit_type'),
    C(14.2, 'sit_phone_still', 6),
    C(16.8, 'sit_type', 6),
    C(21.0, 'sit_idle', 1),
    C(22.7, 'sit_type', 1),
    C(26.1, 'sit_look_up', 8),
    C(31.0, 'sit_idle', 10),
    C(36.7, 'sit_phone_still', 8),
    C(37.7, 'sit_phone', 6),
    C(42.3, 'sit_phone_still', 1),
    C(49.9, 'sit_phone_still', 1),
    C(53.5, 'stand_resolve', 3),
    C(54.6, 'bow', 8),
    C(56.95, 'run', 1),
    C(63.9, 'run', 1),
    C(64.9, 'idle', 8),
    C(67.8, 'sit_idle', 1),
    C(68.7, 'sit_point', 10),
    C(79.6, 'sit_talk', 1),
    C(82.0, 'sit_idle', 14),
  ],
  path: path([
    [0, A.x, A.z, PI],
    [21.0, M - 0.4, 0.8, PI, true],
    [22.7, A.x, A.z, PI, true],
    [42.3, V, 0, 0, true],
    [49.9, A.x, A.z, PI, true],
    [53.5, A.x, A.z, PI],
    [54.4, A.x, A.z + 0.06, -PI / 2],
    [56.95, K + 8.5, 2.9, -PI / 2, true],
    [57.9, K + 3.0, 2.9, -PI / 2],
    [58.0, ...OFF, 0, true],
    [63.9, K + 4.2, 2.6, -PI / 2 - 0.5, true],
    [64.9, ARIF_K.x + 0.75, 0.95, -PI / 2 - 0.6],
    [67.8, ARIF_K.x, ARIF_K.z, 0, true],
    [73.2, ...OFF, 0, true],
    [79.6, ARIF_K.x, ARIF_K.z, 0, true],
    [84.1, ...OFF, 0, true],
  ]),
  face: [
    Fk(0, 0.15), Fk(14.3, 0.1, 0.15), Fk(15.6, 0.6), Fk(18.0, 0.3),
    Fk(21.0, 0, 0.3), Fk(22.7, 0, 0.2, 0.05), Fk(26.2, 0.2, 0, 0.1), Fk(29.4, 0.75), Fk(31.2, 0.55, 0, 0.1), Fk(33.5, 0.2),
    Fk(34.2, 0, 0.45), Fk(37.0, 0, 0.6), Fk(42.3, 0, 0.7), Fk(49.4, 0, 0.75), Fk(52.3, 0, 0.3), Fk(53.0, 0, 0.0),
    Fk(53.6, 0, 0.05), Fk(56.95, 0, 0.2, 0.4), Fk(64.9, 0.1, 0.2, 0.35), Fk(66.5, 0.35, 0.15), Fk(67.8, 0.55), Fk(73, 0.6),
    Fk(79.6, 0.7), Fk(84, 0.6),
  ],
  holds: [Hk(14.2, 16.8, 'phone'), Hk(36.7, 53.5, 'phone')],
  speech: [[f(53.56), f(55.1)], [f(55.45), f(56.95)]],
};

export const YUSUF: Track = {
  clips: [
    C(0, 'sit_phone_still'),
    C(11.4, 'sit_phone', 8),
    C(14.2, 'sit_wait', 1),
    C(57.9, 'sit_wait', 1),
    C(64.35, 'sit_look_up', 6),
    C(65.1, 'sit_talk', 10),
    C(67.8, 'sit_write', 1),
    C(73.2, 'sit_type', 1),
    C(79.6, 'sit_idle', 1),
    C(81.0, 'sit_talk', 16),
  ],
  path: path([
    [0, V, 0, 0],
    [14.2, ...OFF, 0, true],
    [57.9, YUSUF_K.x, YUSUF_K.z, 0, true],
    [73.2, DESK_C_SEAT.x, DESK_C_SEAT.z, PI, true],
    [79.6, YUSUF_K.x, YUSUF_K.z, 0, true],
    [84.1, ...OFF, 0, true],
  ]),
  face: [
    Fk(0, 0, 0.7), Fk(11.4, 0.1, 0.45), Fk(14, 0, 0.6),
    Fk(57.9, 0, 0.55), Fk(64.4, 0, 0.3, 0.2), Fk(65.0, 0.2, 0.45), Fk(67.0, 0.45, 0.2), Fk(67.8, 0.4, 0.05),
    Fk(73.2, 0.85), Fk(79.6, 0.8),
  ],
  holds: [Hk(0, 14.2, 'phone'), Hk(67.8, 73.2, 'pen')],
  speech: [[f(65.12), f(67.6)]],
};

export const HENDRA: Track = {
  clips: [
    C(0, 'sit_talk'),
    C(24.4, 'walk_fast', 1),
    C(26.0, 'talk', 8),
    C(30.3, 'idle', 12),
    C(31.4, 'walk', 10),
    C(49.3, 'idle', 1),
    C(54.2, 'surprised', 5),
    C(56.2, 'nod', 10),
  ],
  path: path([
    [0, ...OFF, 0],
    [21.0, M + 1.55, 0, -PI / 2, true],
    [22.7, ...OFF, 0, true],
    [24.4, -3.55, 2.15, 0.95, true],
    [25.6, HENDRA_AT.x - 0.35, HENDRA_AT.z + 0.3, 1.25],
    [26.0, HENDRA_AT.x, HENDRA_AT.z, PI / 2],
    [31.4, HENDRA_AT.x, HENDRA_AT.z, PI / 2],
    [31.8, HENDRA_AT.x - 0.3, HENDRA_AT.z + 0.4, -2.2],
    [34.0, -3.9, 2.6, -2.1],
    [49.3, HENDRA_AT.x - 0.1, HENDRA_AT.z + 0.08, PI / 2, true],
    [73.2, ...OFF, 0, true],
  ]),
  face: [Fk(0, 0.2), Fk(24.4, 0.15), Fk(26.0, 0.35), Fk(30.3, 0.5), Fk(49.3, 0.25), Fk(54.25, 0, 0.1, 0.55), Fk(55.4, 0, 0.15, 0.15), Fk(56.3, 0.55), Fk(57, 0.6)],
  speech: [[f(25.96), f(28.95)], [f(29.38), f(30.3)]],
};

export const SARI: Track = {
  clips: [C(0, 'sit_type'), C(21.0, 'sit_idle', 1), C(22.7, 'sit_type', 1)],
  path: path([
    [0, SARI_SEAT.x, SARI_SEAT.z, PI],
    [21.0, M + 0.45, -0.8, 0, true],
    [22.7, SARI_SEAT.x, SARI_SEAT.z, PI, true],
    [57, ...OFF, 0, true],
    [73.2, SARI_SEAT.x, SARI_SEAT.z, PI, true],
    [76.5, ...OFF, 0, true],
  ]),
  face: [Fk(0, 0.25), Fk(21, 0, 0.15), Fk(22.7, 0.2)],
};

export const DARTO: Track = {
  clips: [C(0, 'arrange')],
  path: path([[0, DARTO_AT.x, DARTO_AT.z, 0]]),
  face: [Fk(0, 0.45)],
};

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------
export type Look =
  | 'officeMorning' | 'officeNoon' | 'officeAfternoon' | 'officeTense' | 'officeDusk' | 'meeting'
  | 'void' | 'voidBubbles' | 'kopiGolden' | 'kopiDusk' | 'monthMorning';

type K3 = [number, number, number];
type SK = {s: number; pos: K3; look: K3; fov?: number; roll?: number; ease?: Ease};
export type Shot = {
  from: number; to: number; set: SetName; look: Look; keys: SK[]; drift?: number;
  shake?: {s: number; amp: number; dur: number}[];
  /** 2D overlays */
  speed?: [number, number]; flash?: number; sparkle?: number;
  /** show the phone lying on the desk even while Arif holds it (macro inserts) */
  macroPhone?: boolean;
  /** void: chat bubbles */
  bubbles?: boolean;
};

const PH = PHONE_POS;
const ph = (dx: number, dy: number, dz: number): K3 => [PH[0] + dx, PH[1] + dy, PH[2] + dz];
const phoneMacro = (from: number, to: number, look: Look, extra: Partial<Shot> = {}, k: [number, number] = [0.21, 0.17]): Shot => ({
  from, to, set: 'office', look, macroPhone: true, drift: 0.25,
  keys: [
    {s: from, pos: ph(0.004, k[0], k[0] * 0.33), look: ph(0, 0, -0.006), fov: 42},
    {s: to, pos: ph(0.003, k[1], k[1] * 0.33), look: ph(0, 0, -0.006), fov: 42, ease: 'linear'},
  ],
  ...extra,
});

// eye points measured from the rig (seated head bone + eye offset)
const AE: K3 = [0, 1.22, 0.27]; // Arif at his desk, head level
const AD: K3 = [0, 1.15, 0.2]; // Arif at his desk, looking down at the phone
const YE: K3 = [V, 1.2, 0.36]; // Yusuf in the void (head down)
const YK: K3 = [K, 1.2, 0.38]; // Yusuf at the warung
const YC: K3 = [DESK_C_SEAT.x, 1.22, 0.27]; // Yusuf at his new desk

export const SHOTS: Shot[] = [
  // 1. morning city through the office glass; title
  {from: 0, to: 1.9, set: 'office', look: 'officeMorning', drift: 0.6, keys: [
    {s: 0, pos: [0.65, 1.7, -1.3], look: [-6, 2.5, -40], fov: 46},
    {s: 1.9, pos: [0.6, 1.66, -1.38], look: [-4.5, 1.5, -40], fov: 43, ease: 'linear'},
  ]},
  // 2. the phone buzzes on the desk
  phoneMacro(1.9, 3.6, 'officeMorning', {shake: [{s: 2.0, amp: 0.25, dur: 8}], keys: [
    {s: 1.9, pos: ph(0.004, 0.3, 0.1), look: ph(0, 0, -0.05), fov: 42},
    {s: 3.6, pos: ph(0.003, 0.26, 0.085), look: ph(0, 0, -0.045), fov: 42, ease: 'linear'},
  ]}),
  // 3. Yusuf alone in the dark
  {from: 3.6, to: 6.2, set: 'void', look: 'void', drift: 0.5, keys: [
    {s: 3.6, pos: [V + 1.5, 1.05, 2.7], look: [V, 0.85, 0], fov: 34},
    {s: 6.2, pos: [V + 1.0, 1.05, 2.0], look: [V, 0.9, 0], fov: 32, ease: 'linear'},
  ]},
  // 4. the box of his desk things beside him, slide to his face
  {from: 6.2, to: 8.6, set: 'void', look: 'void', drift: 0.4, keys: [
    {s: 6.2, pos: [V + 1.05, 0.78, 1.05], look: [V + 0.62, 0.62, 0.04], fov: 30},
    {s: 7.5, pos: [V + 0.98, 0.8, 1.0], look: [V + 0.62, 0.64, 0.04], fov: 29, ease: 'linear'},
    {s: 8.0, pos: [V + 0.5, 1.05, 1.05], look: YE, fov: 28, ease: 'inOut'},
    {s: 8.6, pos: [V + 0.46, 1.06, 1.02], look: YE, fov: 28, ease: 'linear'},
  ]},
  // 5. the message on Arif's phone
  phoneMacro(8.6, 11.4, 'officeMorning', {}, [0.235, 0.205]),
  // 6. Yusuf waits for an answer
  {from: 11.4, to: 14.2, set: 'void', look: 'void', drift: 0.4, keys: [
    {s: 11.4, pos: [V + 0.3, 1.02, 1.0], look: YE, fov: 28},
    {s: 14.2, pos: [V + 0.24, 1.03, 0.9], look: YE, fov: 26, ease: 'linear'},
  ]},
  // 7. Arif reads it and smiles
  {from: 14.2, to: 16.8, set: 'office', look: 'officeMorning', drift: 0.5, keys: [
    {s: 14.2, pos: [0.66, 1.02, -0.34], look: [0, 1.08, 0.24], fov: 32},
    {s: 16.8, pos: [0.6, 1.02, -0.3], look: [0, 1.1, 0.24], fov: 30, ease: 'linear'},
  ]},
  // 8. "Siap, jam empat." typed and sent
  phoneMacro(16.8, 18.5, 'officeMorning', {}, [0.225, 0.205]),
  // 9. time-lapse: the wall clock spins, crash out to the office
  {from: 18.5, to: 21.0, set: 'office', look: 'officeNoon', keys: [
    {s: 18.5, pos: [WALL_CLOCK[0] + 0.05, WALL_CLOCK[1] - 0.04, WALL_CLOCK[2] + 0.55], look: WALL_CLOCK, fov: 34},
    {s: 19.5, pos: [WALL_CLOCK[0] + 0.05, WALL_CLOCK[1] - 0.04, WALL_CLOCK[2] + 0.5], look: WALL_CLOCK, fov: 32, ease: 'linear'},
    {s: 19.85, pos: [2.9, 2.1, 3.4], look: [0.2, 1.0, -0.4], fov: 46, ease: 'snap'},
    {s: 21.0, pos: [2.75, 2.05, 3.25], look: [0.2, 1.0, -0.4], fov: 45, ease: 'linear'},
  ]},
  // 10. the meeting that runs late
  {from: 21.0, to: 22.7, set: 'meet', look: 'meeting', drift: 0.4, keys: [
    {s: 21.0, pos: [M - 1.7, 1.7, 2.1], look: [M + 0.4, 0.95, 0], fov: 38, roll: 0.06},
    {s: 22.7, pos: [M - 1.5, 1.62, 1.9], look: [M + 0.4, 0.95, 0], fov: 37, roll: 0.04, ease: 'linear'},
  ]},
  // 11. the stack of reports grows (overhead, spinning)
  {from: 22.7, to: 24.4, set: 'office', look: 'officeAfternoon', keys: [
    {s: 22.7, pos: [-0.95, 1.05, 0.22], look: [-0.4, 0.86, -0.02], fov: 36, roll: -0.18},
    {s: 24.4, pos: [-0.9, 1.12, 0.3], look: [-0.36, 0.92, 0.0], fov: 34, roll: 0.12, ease: 'linear'},
  ]},
  // 12. the boss walks over (low tracking)
  {from: 24.4, to: 26.0, set: 'office', look: 'officeAfternoon', drift: 0.6, keys: [
    {s: 24.4, pos: [-5.1, 0.45, 3.5], look: [-0.5, 1.05, 0.35], fov: 36},
    {s: 26.0, pos: [-3.3, 0.5, 2.35], look: [-0.5, 1.15, 0.35], fov: 34, ease: 'linear'},
  ]},
  // 13. low angle on the boss
  {from: 26.0, to: 29.3, set: 'office', look: 'officeAfternoon', drift: 0.4, keys: [
    {s: 26.0, pos: [-0.18, 0.9, 1.15], look: [HENDRA_AT.x + 0.1, 1.58, HENDRA_AT.z], fov: 34},
    {s: 29.3, pos: [-0.24, 0.92, 1.05], look: [HENDRA_AT.x + 0.1, 1.6, HENDRA_AT.z], fov: 32, ease: 'linear'},
  ]},
  // 14. over the boss's shoulder: Arif lights up
  {from: 29.3, to: 31.2, set: 'office', look: 'officeAfternoon', drift: 0.4, keys: [
    {s: 29.3, pos: [-1.38, 1.66, 0.18], look: AE, fov: 30},
    {s: 31.2, pos: [-1.3, 1.64, 0.2], look: AE, fov: 28, ease: 'linear'},
  ]},
  // 15. ECU: a rare opportunity
  {from: 31.2, to: 33.6, set: 'office', look: 'officeAfternoon', sparkle: 31.6, keys: [
    {s: 31.2, pos: [0.06, 1.17, 0.0], look: [0, 1.16, 0.5], fov: 20},
    {s: 33.6, pos: [0.05, 1.17, 0.05], look: [0, 1.16, 0.5], fov: 16, ease: 'linear'},
  ]},
  // 16. the screen clock: slow push, then crash zoom on 15:45
  {from: 33.6, to: 36.7, set: 'office', look: 'officeTense', speed: [35.2, 35.6], shake: [{s: 35.25, amp: 0.35, dur: 10}], keys: [
    {s: 33.6, pos: [0.16, 1.4, 0.66], look: [0.0, 0.99, -0.18], fov: 40},
    {s: 35.15, pos: [0.13, 1.34, 0.52], look: [0.02, 0.98, -0.18], fov: 38, ease: 'linear'},
    {s: 35.45, pos: [0.268, 0.85, -0.015], look: [0.268, 0.843, -0.184], fov: 36, ease: 'snap'},
    {s: 36.7, pos: [0.268, 0.85, -0.03], look: [0.268, 0.843, -0.184], fov: 33, ease: 'linear'},
  ]},
  // 17. Dutch angle: he takes the phone
  {from: 36.7, to: 39.1, set: 'office', look: 'officeTense', drift: 0.5, keys: [
    {s: 36.7, pos: [0.42, 1.5, 0.75], look: [0, 0.9, 0.08], fov: 34, roll: 0.2},
    {s: 39.1, pos: [0.34, 1.46, 0.63], look: [0, 0.9, 0.08], fov: 32, roll: 0.24, ease: 'linear'},
  ]},
  // 18. the excuse, letter by letter
  phoneMacro(39.1, 42.3, 'officeTense', {keys: [
    {s: 39.1, pos: ph(0.004, 0.23, 0.075), look: ph(0, 0, -0.006), fov: 42, roll: -0.14},
    {s: 42.3, pos: ph(0.003, 0.2, 0.065), look: ph(0, 0, -0.006), fov: 42, roll: -0.1, ease: 'linear'},
  ]}),
  // 19-22. the sentences we all send: inner void with floating chat bubbles
  {from: 42.3, to: 45.5, set: 'void', look: 'voidBubbles', bubbles: true, drift: 0.4, keys: [
    {s: 42.3, pos: [V + 1.7, 1.5, 2.6], look: [V, 1.15, 0], fov: 36},
    {s: 45.5, pos: [V - 1.2, 1.7, 2.6], look: [V, 1.2, 0], fov: 36, ease: 'linear'},
  ]},
  {from: 45.5, to: 46.8, set: 'void', look: 'voidBubbles', bubbles: true, keys: [
    {s: 45.5, pos: [V + 0.75, 1.62, 1.55], look: [V + 0.62, 1.6, 0.7], fov: 30},
    {s: 46.8, pos: [V + 0.72, 1.61, 1.4], look: [V + 0.62, 1.6, 0.7], fov: 30, ease: 'linear'},
  ]},
  {from: 46.8, to: 48.4, set: 'void', look: 'voidBubbles', bubbles: true, keys: [
    {s: 46.8, pos: [V - 0.85, 1.35, 1.6], look: [V - 0.75, 1.3, 0.55], fov: 30, roll: -0.05},
    {s: 48.4, pos: [V - 0.82, 1.34, 1.45], look: [V - 0.75, 1.3, 0.55], fov: 30, roll: -0.05, ease: 'linear'},
  ]},
  {from: 48.4, to: 49.9, set: 'void', look: 'voidBubbles', bubbles: true, keys: [
    {s: 48.4, pos: [V + 0.2, 1.6, 2.2], look: [V, 1.0, 0], fov: 34},
    {s: 49.9, pos: [V + 0.25, 2.9, 4.0], look: [V, 0.9, 0], fov: 36, ease: 'out'},
  ]},
  // 23. he stares at the message for a long time (ECU, heartbeat)
  {from: 49.9, to: 52.45, set: 'office', look: 'officeTense', shake: [{s: 50.6, amp: 0.12, dur: 6}, {s: 51.4, amp: 0.12, dur: 6}], keys: [
    {s: 49.9, pos: [0.08, 0.95, -0.12], look: [0, 1.1, 0.2], fov: 22},
    {s: 52.45, pos: [0.07, 0.96, -0.08], look: [0, 1.1, 0.2], fov: 18, ease: 'linear'},
  ]},
  // 24. "Lalu ia menghapusnya." Impact.
  phoneMacro(52.45, 53.5, 'officeTense', {speed: [52.9, 53.5], flash: 52.96, shake: [{s: 52.96, amp: 0.6, dur: 12}], keys: [
    {s: 52.45, pos: ph(0.006, 0.3, 0.1), look: ph(0, 0, -0.006), fov: 44, roll: 0.12},
    {s: 52.96, pos: ph(0.003, 0.2, 0.066), look: ph(0, 0, -0.006), fov: 42, roll: 0.0, ease: 'snap'},
    {s: 53.5, pos: ph(0.003, 0.195, 0.064), look: ph(0, 0, -0.006), fov: 42, ease: 'linear'},
  ]}),
  // 25. he stands up. Heroic low angle.
  {from: 53.5, to: 55.3, set: 'office', look: 'officeAfternoon', shake: [{s: 53.6, amp: 0.25, dur: 8}], keys: [
    {s: 53.5, pos: [-0.62, 0.4, 1.3], look: [0, 1.2, 0.62], fov: 36},
    {s: 55.3, pos: [-0.66, 0.48, 1.4], look: [0, 1.5, 0.64], fov: 35, ease: 'out'},
  ]},
  // 26a. "Maaf, Pak. Sore ini saya sudah ada janji." (over the boss's shoulder)
  {from: 55.3, to: 56.25, set: 'office', look: 'officeAfternoon', drift: 0.4, keys: [
    {s: 55.3, pos: [-1.55, 1.62, 0.88], look: [0, 1.56, 0.64], fov: 28},
    {s: 56.25, pos: [-1.5, 1.62, 0.86], look: [0, 1.56, 0.64], fov: 27, ease: 'linear'},
  ]},
  // 26b. the boss nods
  {from: 56.25, to: 56.95, set: 'office', look: 'officeAfternoon', drift: 0.4, keys: [
    {s: 56.25, pos: [0.35, 1.62, 0.2], look: [HENDRA_AT.x + 0.05, 1.62, HENDRA_AT.z + 0.08], fov: 27},
    {s: 56.95, pos: [0.33, 1.62, 0.22], look: [HENDRA_AT.x + 0.05, 1.62, HENDRA_AT.z + 0.08], fov: 26, ease: 'linear'},
  ]},
  // 27. he runs (side tracking, speed lines)
  {from: 56.95, to: 57.9, set: 'kopi', look: 'kopiGolden', speed: [56.95, 57.9], keys: [
    {s: 56.95, pos: [K + 8.3, 0.95, 5.0], look: [K + 8.3, 1.0, 2.9], fov: 38},
    {s: 57.9, pos: [K + 3.0, 0.95, 5.0], look: [K + 3.0, 1.0, 2.9], fov: 38, ease: 'inOut'},
  ]},
  // 28. the warung kopi: Yusuf alone (golden hour)
  {from: 57.9, to: 60.9, set: 'kopi', look: 'kopiGolden', drift: 0.5, keys: [
    {s: 57.9, pos: [K + 2.9, 1.35, 4.6], look: [K - 0.1, 0.95, -0.2], fov: 36},
    {s: 60.9, pos: [K + 2.5, 1.3, 4.1], look: [K - 0.1, 0.95, -0.2], fov: 35, ease: 'linear'},
  ]},
  // 29. the printed CV in its folder (rack focus from the coffee)
  {from: 60.9, to: 64.3, set: 'kopi', look: 'kopiGolden', drift: 0.3, keys: [
    {s: 60.9, pos: [K + 0.62, 0.93, 1.05], look: GLASS_POS, fov: 28},
    {s: 61.9, pos: [K + 0.58, 0.93, 1.02], look: GLASS_POS, fov: 28, ease: 'linear'},
    {s: 62.6, pos: [K + 0.5, 0.95, 1.0], look: FOLDER_POS, fov: 27},
    {s: 64.3, pos: [K + 0.42, 0.97, 0.98], look: FOLDER_POS, fov: 26, ease: 'linear'},
  ]},
  // 30. Arif arrives, out of breath
  {from: 64.3, to: 65.1, set: 'kopi', look: 'kopiGolden', keys: [
    {s: 64.3, pos: [K - 1.1, 1.1, 2.0], look: [K + 1.6, 1.2, 1.0], fov: 36},
    {s: 65.1, pos: [K - 1.05, 1.1, 1.95], look: [K + 1.4, 1.3, 0.95], fov: 35, ease: 'linear'},
  ]},
  // 31. "Aku kira kamu batal juga… seperti yang lain."
  {from: 65.1, to: 67.8, set: 'kopi', look: 'kopiGolden', drift: 0.3, keys: [
    {s: 65.1, pos: [K + 0.38, 1.17, 1.08], look: YK, fov: 27},
    {s: 67.8, pos: [K + 0.33, 1.17, 0.98], look: YK, fov: 25, ease: 'linear'},
  ]},
  // 32. side by side, fixing it
  {from: 67.8, to: 70.6, set: 'kopi', look: 'kopiGolden', drift: 0.4, keys: [
    {s: 67.8, pos: [K + 0.34, 1.26, 2.7], look: [K + 0.32, 1.0, 0.3], fov: 40},
    {s: 70.6, pos: [K + 0.33, 1.23, 2.45], look: [K + 0.32, 1.0, 0.3], fov: 39, ease: 'linear'},
  ]},
  // 33. sentence by sentence (overhead on the paper)
  {from: 70.6, to: 73.2, set: 'kopi', look: 'kopiGolden', keys: [
    {s: 70.6, pos: [K + 0.12, 1.55, 0.86], look: [K + 0.1, 0.74, 0.47], fov: 34, roll: 0.2},
    {s: 73.2, pos: [K + 0.12, 1.45, 0.8], look: [K + 0.1, 0.74, 0.47], fov: 34, roll: -0.05, ease: 'linear'},
  ]},
  // 34. a month later: Yusuf at work again
  {from: 73.2, to: 76.4, set: 'office', look: 'monthMorning', drift: 0.4, keys: [
    {s: 73.2, pos: [DESK_C_SEAT.x + 0.55, 1.16, -0.2], look: YC, fov: 32},
    {s: 76.4, pos: [DESK_C_SEAT.x + 0.48, 1.16, -0.14], look: YC, fov: 30, ease: 'linear'},
  ]},
  // 35. his message to Arif
  phoneMacro(76.4, 79.6, 'monthMorning', {}, [0.24, 0.205]),
  // 36. dusk at the warung: two friends (crane up)
  {from: 79.6, to: 84.1, set: 'kopi', look: 'kopiDusk', keys: [
    {s: 79.6, pos: [K + 0.35, 1.2, 3.4], look: [K + 0.32, 1.05, 0.2], fov: 34},
    {s: 84.1, pos: [K + 0.35, 2.6, 5.4], look: [K + 0.32, 1.35, 0], fov: 38, ease: 'linear'},
  ]},
  // 37. the empty desk at dusk, rise to the city
  {from: 84.1, to: 90.0, set: 'office', look: 'officeDusk', keys: [
    {s: 84.1, pos: [0.62, 0.98, 0.5], look: PHONE_POS, fov: 30},
    {s: 86.0, pos: [0.58, 1.05, 0.42], look: PHONE_POS, fov: 30, ease: 'linear'},
    {s: 90.0, pos: [0.3, 1.6, -0.7], look: [-1.0, 4.5, -30], fov: 40},
  ]},
  // 38. ayat over the city skyline at dusk
  {from: 90.0, to: AUDIO_END + OUTRO + 1, set: 'office', look: 'officeDusk', keys: [
    {s: 90.0, pos: [0.3, 1.6, -0.7], look: [-1.0, 4.5, -30], fov: 40},
    {s: AUDIO_END + 2, pos: [0.3, 1.66, -1.1], look: [-1.0, 7.5, -30], fov: 42, ease: 'inOut'},
  ]},
];

export const shotAt = (s: number) => SHOTS.find((sh) => s >= sh.from && s < sh.to) ?? SHOTS[SHOTS.length - 1];
export const camKeys = (shot: Shot): CamKey2[] =>
  shot.keys.map((k) => ({at: f(k.s), pos: k.pos, look: k.look, fov: k.fov, roll: k.roll, ease: k.ease}));

// ---------------------------------------------------------------------------
// Subtitles (spoken text, split proportionally by '|')
// ---------------------------------------------------------------------------
const SEGMENTS: [number, number, string][] = [
  [0.0, 2.96, 'Pagi itu, sebuah pesan masuk ke ponsel Arif.'],
  [3.6, 8.32, 'Dari Yusuf, teman lamanya | yang baru saja kehilangan pekerjaan.'],
  [9.22, 14.12, '“Rif, bisa bantu lihat CV-ku? | Nanti jam empat, di warung kopi biasa.”'],
  [15.0, 18.02, 'Arif membalas cepat. | “Siap, jam empat.”'],
  [18.66, 20.34, 'Siang berjalan seperti biasa.'],
  [21.14, 24.2, 'Rapat yang molor, | laporan yang menumpuk,'],
  [24.5, 25.9, 'lalu atasannya mampir ke mejanya.'],
  [25.96, 30.3, '“Rif, nanti sore ikut ketemu klien, ya. | Sekalian makan malam.”'],
  [31.32, 32.9, 'Kesempatan yang jarang datang.'],
  [33.66, 36.72, 'Jam di layar menunjukkan | pukul empat kurang seperempat.'],
  [37.68, 38.9, 'Jarinya sudah mengetik:'],
  [39.18, 42.06, '“Maaf, Suf, mendadak ada kerjaan. | Lain kali, ya.”'],
  [42.9, 44.9, 'Kalimat yang sering kita kirim.'],
  [45.58, 49.24, 'Mudah diketik, | mudah dimaafkan, | dan mudah dilupakan.'],
  [49.88, 51.8, 'Arif menatap pesan itu lama.'],
  [52.48, 53.5, 'Lalu ia menghapusnya.'],
  [53.54, 56.95, '“Maaf, Pak. | Sore ini saya sudah ada janji.”'],
  [57.86, 60.34, 'Di warung kopi, Yusuf duduk sendirian.'],
  [60.92, 64.32, 'Di depannya, map berisi CV | yang sudah dicetak rapi.'],
  [65.12, 67.6, '“Aku kira kamu batal juga… | seperti yang lain.”'],
  [68.42, 72.58, 'Sore itu, mereka memperbaiki CV-nya, | kalimat demi kalimat.'],
  [73.4, 75.76, 'Sebulan kemudian, | Yusuf kembali bekerja.'],
  [76.54, 79.12, 'Bagi kita, janji itu mungkin kecil.'],
  [79.9, 83.34, 'Tapi bagi yang sedang jatuh, | kehadiran kita bisa jadi pegangan.'],
  [84.18, 89.5, 'Dan setiap janji, sekecil apa pun, | akan ditanya kembali oleh Allah.'],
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
