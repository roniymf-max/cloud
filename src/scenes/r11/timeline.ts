// Renungan #11 "Komentar yang Tidak Jadi Dikirim": story timeline in seconds of the narration (Whisper word times).
import {FPS} from '../../config';
import type {ClipKey, FaceKey, HoldKey, PathKey} from '../../components/Character';
import type {CamKey2, Ease} from '../../components/CameraRig2';
import type {Msg, Screen11} from '../../components/r11/screens11';
import {keyCenter, pxToLocal, sendPos} from '../../components/r11/screens11';

export const f = (sec: number) => Math.round(sec * FPS);

export const AUDIO_END = 104.07;
export const OUTRO = 4.2;
export const ENDCARD_FROM = AUDIO_END + 1.1;
export const DURATION = f(AUDIO_END + OUTRO);
export const AYAT_FROM = 95.36;

const PI = Math.PI;

// ---------------------------------------------------------------------------
// Sets (each world lives at its own x offset; only the active one is drawn)
// ---------------------------------------------------------------------------
export type SetName = 'kamar' | 'office' | 'void' | 'teras';
export const SET_X: Record<SetName, number> = {kamar: 0, office: 30, void: -40, teras: 60};
const O = SET_X.office;
const V = SET_X.void;
const T = SET_X.teras;

// bedroom layout (x = 0). Back wall with the window at z = -1.8; bed along the left wall, head at the back.
export const ROOM = {x0: -2.0, x1: 2.0, z0: -1.8, z1: 1.8, h: 2.75};
export const WINDOW = {x0: -1.6, x1: 0.4, y0: 0.95, y1: 2.3};
export const BED = {x0: -1.95, x1: -0.95, z0: -1.75, z1: 0.25, top: 0.52};
export const IN_BED = {x: -1.45, z: -1.3, y: 0.44};
export const EDGE = {x: -1.45, z: -0.08, y: 0.08};
export const AT_WINDOW = {x: -0.05, z: -1.42};
export const DESK = {x0: 1.3, x1: 1.95, z0: -1.45, z1: -0.1, top: 0.75};
export const LAMP: [number, number, number] = [1.72, 0.75, -1.28];
export const ROOM_CLOCK: [number, number, number] = [-1.985, 2.05, -0.45];
// office (copy of the #10 floor, at night or in the day)
export const DESK_TOP = 0.74;
export const DIMAS_SEAT = {x: O - 2.1, z: 0.6};
// terrace
export const BENCH = {x: T, z: -0.22, y: 0.44};

// ---------------------------------------------------------------------------
// Time state
// ---------------------------------------------------------------------------
/** time-stop: rain, fan and steam freeze while he remembers (40.16 .. 55.3) */
export const FREEZE: [number, number] = [40.16, 55.3];
export const worldTime = (s: number) => (s < FREEZE[0] ? s : s < FREEZE[1] ? FREEZE[0] : s - (FREEZE[1] - FREEZE[0]));
export const frozen = (s: number) => s >= FREEZE[0] && s < FREEZE[1];
/** how much of the rain is left (stops before the ending) */
export const rainAmount = (s: number) => (s < 80 ? 1 : s < 88 ? 1 - (s - 80) / 8 : 0);
/** lightning flashes (strike time) */
export const LIGHTNING = [0.55, 4.92, 38.94];
export const lightningAt = (s: number) => {
  let v = 0;
  for (const t of LIGHTNING) {
    const d = s - t;
    if (d >= 0 && d < 0.5) v = Math.max(v, d < 0.06 ? 1 : d < 0.12 ? 0.25 : d < 0.18 ? 0.85 : Math.max(0, 0.6 * (1 - (d - 0.18) / 0.32)));
  }
  return v;
};

/** room clock in hours */
export const roomClock = (s: number) => (s < 64.6 ? 21 + 40 / 60 + s / 600 : s < 67.4 ? 21 + 47 / 60 + ((s - 64.6) / 2.8) * (6 / 60) : 21 + 53 / 60 + (s - 67.4) / 600);
export const fmtClock = (h: number) => {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60 + 1e-6);
  return `${String(hh).padStart(2, '0')}.${String(mm).padStart(2, '0')}`;
};

// ---------------------------------------------------------------------------
// Phone text, typed in sync with the narration
// ---------------------------------------------------------------------------
export const SARC = 'Selamat… memang beda ya, kalau rajin dekat-dekat atasan.';
export const SMIRK = ' 😏';
export const KIND = 'Selamat, Jar. Kamu memang layak. Kalau butuh bantuan, bilang aja.';
export const REPLY1 = 'Makasih, Mas… Jujur aku deg-degan. 🙏';
export const REPLY2 = 'Aku justru banyak belajar dari Mas Dimas.';
export const ANNOUNCE = '📢 PENGUMUMAN\nMulai 1 Januari, Fajar Ramadhan resmi diangkat menjadi Kepala Tim Operasional. Mohon dukungannya. 🙏';

/** per-character type times from word start times (one start per space-separated word) */
const schedule = (text: string, starts: number[], cps = 26): number[] => {
  const words = text.split(' ');
  const out: number[] = [];
  words.forEach((w, i) => {
    const n = w.length + (i < words.length - 1 ? 1 : 0);
    const next = starts[i + 1] ?? starts[i] + n / cps + 0.1;
    const dur = Math.min(n / cps, Math.max(0.12, next - starts[i] - 0.03));
    for (let k = 0; k < n; k++) out.push(starts[i] + (dur * k) / n);
  });
  return out;
};
const SARC_T = schedule(SARC, [21.98, 23.24, 23.5, 24.1, 24.26, 24.6, 24.9, 25.38]);
const KIND_T = schedule(KIND, [59.74, 60.04, 60.9, 61.14, 61.36, 61.72, 62.56, 62.76, 63.48, 63.78]);
const REPLY2_T = schedule(REPLY2, [69.0, 69.35, 69.75, 70.05, 70.4, 70.7, 70.95].map((t) => t - 0.1), 20);
/** key-tap times (for the typing sounds) */
export const TAP_TIMES = [...SARC_T.filter((_, i) => SARC[i] !== ' '), ...KIND_T.filter((_, i) => KIND[i] !== ' ')];
export const DEL_TIMES = Array.from({length: 14}, (_, i) => 52.96 + i * 0.17);
const typedN = (s: number, times: number[]) => times.filter((t) => t <= s).length;

/** deletion: the emoji and the last letters go on the press, then letter by letter */
const DEL_PRESS = 52.96;
const deleteLeft = (s: number) => {
  const full = SARC.length;
  if (s < DEL_PRESS) return full;
  if (s < 54.02) return Math.round(full - ((s - DEL_PRESS) / (54.02 - DEL_PRESS)) * 8);
  if (s < 55.3) return Math.max(0, Math.round(full - 8 - ((s - 54.02) / 1.28) * (full - 8)));
  return 0;
};

const pop = (s: number, t: number, d = 0.22) => Math.min(1, Math.max(0, (s - t) / d));

const GROUP_PRE: [string, string, string, number][] = [
  ['Andi', 'Laporan minggu ini sudah saya upload ya 👍', '21.32', -10],
  ['Sinta', 'Siap, makasih Ndi', '21.33', -10],
  ['Pak Wahyu', ANNOUNCE, '21.40', 2.62],
  ['Bayu', 'Selamat Jar!! 🎉🎉', '21.41', 10.5],
  ['Sinta', 'Selamat Pak Kepala Tim 😁', '21.41', 11.3],
  ['Nadia', 'Selamat, Jar! 🎉', '21.41', 13.68],
  ['Rudi', 'Mantap! 👍', '21.42', 14.94],
  ['Andi', 'Traktiran, ya! 😄', '21.42', 16.1],
];
const ALT: [string, string, string, number][] = [
  ['me', SARC + SMIRK, '21.43', 75.0],
  ['Rudi', 'wkwkwk 😂', '21.43', 75.7],
  ['Andi', '😂😂😂', '21.43', 76.2],
  ['Bayu', 'HAHAHA parah 🤣', '21.43', 76.9],
  ['Sinta', 'Waduh 🤭', '21.44', 77.5],
];

const groupMsgs = (s: number, list = GROUP_PRE): Msg[] => list.filter(([, , , t]) => s >= t).map(([who, text, time, t]) => ({who, text, time, pop: pop(s, t)}));

export const clockStr = (s: number) => fmtClock(roomClock(s));

/** Dimas's phone */
export const phoneD = (s: number): Screen11 => {
  const clock = clockStr(s);
  const base: Screen11 = {mode: 'group', title: 'Tim Operasional', sub: '12 anggota', msgs: [], draft: '', caret: false, keyboard: false, key: null, send: 0, clock};
  if (s < 56.9) {
    const msgs = groupMsgs(s);
    if (s < 20.2) return {...base, msgs};
    // typing the comment
    const n = typedN(s, SARC_T);
    let draft = SARC.slice(0, n);
    if (s >= 28.22) draft = SARC + SMIRK;
    const left = deleteLeft(s);
    if (s >= DEL_PRESS) draft = SARC.slice(0, left);
    let key: string | null = null;
    const ti = SARC_T.findIndex((t) => s >= t && s < t + 0.09);
    if (ti >= 0 && s < 26) key = SARC[ti];
    if (s >= DEL_PRESS && s < 55.3 && Math.floor(s * 10) % 2 === 0) key = '⌫';
    const send = s >= 37.0 && s < DEL_PRESS ? 0.6 + 0.4 * Math.sin(s * 9) : 0;
    const caret = draft.length > 0 ? Math.floor(s * 2.2) % 2 === 0 || (s > 21.9 && s < 25.9) : Math.floor(s * 2.2) % 2 === 0;
    return {...base, msgs, draft, caret, keyboard: true, key, send};
  }
  // chat list, then the direct chat with Fajar
  if (s < 57.9) return {...base, mode: 'list', tapRow: s > 57.45 ? 1 : undefined, msgs: []};
  const dm: Screen11 = {...base, mode: 'dm', title: 'Fajar Ramadhan', sub: s > 64.3 ? 'online' : 'terakhir dilihat 21.40', msgs: [{who: 'Fajar', text: 'Oke Mas, siap 👍', time: 'Kemarin', pop: 1}]};
  if (s < 64.25) {
    const n = typedN(s, KIND_T);
    const ti = KIND_T.findIndex((t) => s >= t && s < t + 0.09);
    return {...dm, draft: KIND.slice(0, n), caret: true, keyboard: true, key: ti >= 0 ? KIND[ti] : null, send: s > 63.95 ? 1 : 0};
  }
  const msgs: Msg[] = [...dm.msgs, {who: 'me', text: KIND, time: '21.47', pop: pop(s, 64.25)}];
  if (s >= 66.52) msgs.push({who: 'Fajar', text: REPLY1, time: '21.53', pop: pop(s, 66.52)});
  if (s >= 71.28) msgs.push({who: 'Fajar', text: REPLY2, time: '21.53', pop: pop(s, 71.28)});
  return {...dm, msgs, keyboard: false, dim: s > 89.9 ? Math.min(0.85, (s - 89.9) / 2) : 0};
};

/** Fajar's phone (his side of the chat; in the "what if" it shows the group) */
export const phoneF = (s: number): Screen11 => {
  const clock = clockStr(s);
  if (s >= 74.9) {
    const msgs = groupMsgs(s, [...GROUP_PRE.map(([a, b, c]) => [a, b, c, -10] as [string, string, string, number]), ...ALT.map(([w, t, c, at]) => [w === 'me' ? 'Dimas' : w, t, c, at - 75 + 79.4] as [string, string, string, number])]);
    return {mode: 'group', title: 'Tim Operasional', sub: '12 anggota', msgs, draft: '', caret: false, keyboard: false, key: null, send: 0, clock};
  }
  const msgs: Msg[] = [
    {who: 'Dimas', text: KIND, time: '21.47', pop: 1},
    {who: 'me', text: REPLY1, time: '21.53', pop: 1},
  ];
  const n = typedN(s, REPLY2_T);
  if (s >= 71.28) msgs.push({who: 'me', text: REPLY2, time: '21.53', pop: pop(s, 71.28)});
  const ti = REPLY2_T.findIndex((t) => s >= t && s < t + 0.09);
  return {mode: 'dm', title: 'Dimas', sub: 'online', msgs, draft: s < 71.28 ? REPLY2.slice(0, n) : '', caret: true, keyboard: s < 71.6, key: ti >= 0 ? REPLY2[ti] : null, send: 0, clock};
};

/** the "what if" group chat (void, 74.95..79.35) */
export const phoneAlt = (s: number): Screen11 => ({
  mode: 'group', title: 'Tim Operasional', sub: '12 anggota', draft: '', caret: false, keyboard: false, key: null, send: 0, clock: '21.43',
  msgs: groupMsgs(s, [...GROUP_PRE.map(([a, b, c]) => [a, b, c, -10] as [string, string, string, number]), ...ALT]),
});
export const ALT_BUBBLES = ALT;

/** the void's floating sentence: words that exist (1) and dissolve (0) */
export const SARC_WORDS = (SARC + SMIRK).split(' ');
export const wordLife = (s: number, i: number) => {
  // appear while typed, all present 29.3..53; dissolve letter by letter 53..55.6
  const n = SARC_WORDS.length;
  const born = 29.4 + i * 0.12;
  const die = 54.95 + ((n - 1 - i) / (n - 1)) * 1.1; // last word first ("huruf demi huruf")
  return {born, die, a: Math.min(1, Math.max(0, (s - born) / 0.4)) * (s < die ? 1 : Math.max(0, 1 - (s - die) / 0.45)), dying: s >= die ? (s - die) / 0.9 : 0};
};

// ---------------------------------------------------------------------------
// Hero thumb over the phone (macro inserts): tip target in phone-local metres + hover height
// ---------------------------------------------------------------------------
export type Thumb = {x: number; y: number; h: number};
const keyLocal = (ch: string): [number, number] => {
  const c = keyCenter(ch === '…' ? '.' : ch === '😏' ? ' ' : ch);
  return c ? pxToLocal(c[0], c[1]) : pxToLocal(270, 900);
};
const tapPath = (s: number, text: string, times: number[]): Thumb | null => {
  if (s < times[0] - 0.25 || s > times[times.length - 1] + 0.3) return null;
  let i = 0;
  while (i < times.length - 1 && times[i + 1] <= s) i++;
  const a = keyLocal(text[i]);
  const b = keyLocal(text[Math.min(i + 1, text.length - 1)]);
  const span = Math.max(0.05, (times[i + 1] ?? times[i] + 0.2) - times[i]);
  const k = Math.min(1, Math.max(0, (s - times[i]) / span));
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  return {x: a[0] + (b[0] - a[0]) * e, y: a[1] + (b[1] - a[1]) * e, h: 0.0015 + Math.sin(Math.PI * k) * 0.006};
};
export const thumbAt = (s: number): Thumb => {
  const rest: Thumb = {x: 0.03, y: -0.06, h: 0.012};
  const typing = s < 40 ? tapPath(s, SARC, SARC_T) : s < 65 ? tapPath(s, KIND, KIND_T) : null;
  if (typing) return typing;
  const sp = sendPos(true);
  if (s >= 20.2 && s < 21.98) {
    // finds the field, then the first key
    const k = Math.min(1, (s - 20.2) / 1.6);
    const a = keyLocal('s');
    return {x: rest.x + (a[0] - rest.x) * k, y: rest.y + (a[1] - rest.y) * k, h: 0.01 - 0.007 * k};
  }
  if (s >= 26.0 && s < 28.4) {
    // the emoji key (bottom left)
    const a = pxToLocal(60, 1100);
    const k = Math.min(1, (s - 26.0) / 1.6);
    return {x: 0.02 + (a[0] - 0.02) * k, y: -0.04 + (a[1] + 0.04) * k, h: s > 28.1 && s < 28.3 ? 0.001 : 0.008};
  }
  if (s >= 28.4 && s < 52.5) {
    // hovering over the send button, trembling
    const tr = Math.sin(s * 23) * 0.0006 + Math.sin(s * 37 + 1) * 0.0004;
    const k = Math.min(1, (s - 28.4) / 1.2);
    return {x: 0.02 + (sp[0] - 0.02) * k + tr, y: -0.03 + (sp[1] + 0.03) * k + tr * 0.6, h: 0.009 - 0.002 * Math.min(1, Math.max(0, (s - 37.2) / 2.5))};
  }
  if (s >= 52.5 && s < 56.6) {
    // over to backspace and press
    const bk = keyLocal('⌫');
    const k = Math.min(1, (s - 52.5) / 0.4);
    const press = s >= 52.9 && s < 55.3 ? 0.0012 : 0.008;
    return {x: sp[0] + (bk[0] - sp[0]) * k, y: sp[1] + (bk[1] - sp[1]) * k, h: press};
  }
  if (s >= 64.0 && s < 65) {
    const k = Math.min(1, (s - 64.0) / 0.25);
    return {x: sp[0], y: sp[1], h: s > 64.2 && s < 64.35 ? 0.001 : 0.004 + 0.004 * (1 - k)};
  }
  return rest;
};

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
export type Track = {clips: ClipKey[]; path: PathKey[]; face?: FaceKey[]; holds?: HoldKey[]; speech?: [number, number][]};

const C = (s: number, clip: string, fade = 8): ClipKey => ({at: f(s), clip, fade});
const Fk = (s: number, smile = 0, sad = 0, open = 0): FaceKey => ({at: f(s), smile, sad, open});
const Hk = (a: number, b: number, item: HoldKey['item'], hand: 'L' | 'R' = 'R'): HoldKey => ({from: f(a), to: f(b), item, hand});

type PE = [number, number, number, number, boolean?, number?]; // s, x, z, rotY, jump, y
const OFF: [number, number] = [200, 0];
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

const B = IN_BED;
const E = EDGE;
export const DIMAS: Track = {
  clips: [
    C(0, 'bed_phone_still'),
    C(20.2, 'bed_phone', 6),
    C(26.6, 'bed_phone_still', 6),
    C(29.3, 'stand_phone_still', 1),
    C(37.2, 'bed_phone_still', 1),
    C(42.15, 'stand_phone_still', 1),
    C(56.6, 'sit_phone', 1),
    C(64.6, 'sit_idle', 1),
    C(73.7, 'sit_phone_lap', 1),
    C(89.9, 'idle', 1),
  ],
  path: path([
    [0, B.x, B.z, 0, false, B.y],
    [29.3, V, 0, 0, true, 0],
    [37.2, B.x, B.z, 0, true, B.y],
    [42.15, V, 0, PI, true, 0],
    [51.8, B.x, B.z, 0, true, B.y],
    [54.9, V, 0, 0, true, 0],
    [56.6, E.x, E.z, 0, true, E.y],
    [89.9, AT_WINDOW.x, AT_WINDOW.z, PI, true, 0],
  ]),
  face: [
    Fk(0, 0.1), Fk(3.0, 0.1), Fk(4.3, 0, 0.35, 0.2), Fk(6.0, 0, 0.6), Fk(17.8, 0, 0.7), Fk(20.5, 0, 0.45),
    Fk(28.3, 0.45), Fk(31.8, 0.6), Fk(34.5, 0.4), Fk(37.2, 0, 0.3), Fk(40.2, 0, 0.5, 0.15), Fk(46.8, 0, 0.75), Fk(51.8, 0, 0.5),
    Fk(55.0, 0, 0.2), Fk(56.6, 0.1, 0.1), Fk(60.0, 0.35), Fk(64.6, 0.2), Fk(73.7, 0.15, 0.4), Fk(75, 0.05, 0.5), Fk(89.9, 0.25, 0.15),
  ],
  holds: [Hk(0, 64.6, 'phone'), Hk(73.7, 89.9, 'phone')],
};

export const DIMAS_K: Track = {
  clips: [C(0, 'sit_type'), C(8.9, 'sit_tired', 6), C(10.4, 'sit_idle', 1)],
  path: path([
    [0, ...OFF, 0],
    [7.4, DIMAS_SEAT.x, DIMAS_SEAT.z, PI, true],
    [10.4, O - 2.0, 0.62, PI / 2 + 0.5, true],
    [13.6, ...OFF, 0, true],
  ]),
  face: [Fk(0, 0, 0.4), Fk(10.4, 0, 0.55), Fk(12, 0.1, 0.5)],
};

const FX = O + 0.7;
const FZ = 1.55;
export const FAJAR_K: Track = {
  clips: [C(0, 'idle'), C(11.2, 'bow', 10)],
  path: path([[0, ...OFF, 0], [10.4, FX, FZ, -PI / 2 - 0.15, true], [13.6, ...OFF, 0, true]]),
  face: [Fk(0, 0.4), Fk(10.4, 0.45, 0.1), Fk(11.5, 0.6)],
};
export const WAHYU: Track = {
  clips: [C(0, 'clap')],
  path: path([[0, ...OFF, 0], [10.4, FX + 0.75, FZ - 0.55, -PI / 2 - 0.9, true], [13.6, ...OFF, 0, true]]),
  face: [Fk(0, 0.6)],
};
export const NADIA: Track = {
  clips: [C(0, 'clap')],
  path: path([[0, ...OFF, 0], [10.4, FX + 0.85, FZ + 0.5, -PI / 2 + 0.6, true], [13.6, ...OFF, 0, true]]),
  face: [Fk(0, 0.8)],
};
export const RUDI: Track = {
  clips: [C(0, 'clap'), C(11.6, 'clap')],
  path: path([[0, ...OFF, 0], [10.4, FX - 0.75, FZ + 0.65, PI * 0.78, true], [13.6, ...OFF, 0, true]]),
  face: [Fk(0, 0.85)],
};

export const FAJAR: Track = {
  clips: [C(0, 'sit_phone_still'), C(68.9, 'sit_phone', 6), C(71.3, 'sit_phone_still', 6), C(79.3, 'sit_slump', 1)],
  path: path([[0, BENCH.x, BENCH.z, 0]]),
  face: [Fk(0, 0.2), Fk(67.4, 0.55, 0.1), Fk(69.0, 0.4), Fk(71.3, 0.75), Fk(79.3, 0, 0.85)],
  holds: [Hk(0, 79.3, 'phone')],
};

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------
export type Look =
  | 'nightRoom' | 'nightRoomTense' | 'freeze' | 'warmRoom' | 'ending' | 'exterior' | 'sky'
  | 'officeNight' | 'officeDay' | 'void' | 'voidRed' | 'voidGold' | 'voidAlt' | 'teras' | 'terasAlt' | 'macro' | 'macroTense' | 'macroWarm';

type K3 = [number, number, number];
type SK = {s: number; pos: K3; look: K3; fov?: number; roll?: number; ease?: Ease};
export type Shot = {
  from: number; to: number; set: SetName; look: Look; keys: SK[]; drift?: number;
  shake?: {s: number; amp: number; dur: number}[];
  /** 2D overlays */
  speed?: [number, number]; flash?: number; glitch?: boolean; crack?: number;
  /** macro insert of the hero phone + thumb (Dimas hidden). Keys are then in phone-local metres */
  hero?: boolean;
  /** void content */
  laugh?: boolean; book?: boolean; alt?: boolean;
};

// hero phone placement (in front of Dimas's chest in bed); local X right, Y up the screen, Z out of the screen
export const HERO = {pos: [-1.45, 1.02, -1.02] as K3, normal: [0, 0.62, -0.78] as K3, up: [0, 0.78, 0.62] as K3};
const hm = (from: number, to: number, look: Look, keys: SK[], extra: Partial<Shot> = {}): Shot => ({from, to, set: 'kamar', look, hero: true, keys, drift: 0.2, ...extra});

// eye points (approximate, refined from stills)
const DB: K3 = [B.x, 1.25, B.z + 0.14]; // in bed, looking down at the phone
const DE: K3 = [E.x, 1.24, E.z + 0.24]; // on the bed edge
const DV: K3 = [V, 1.6, 0.06]; // standing in the void
const FB: K3 = [BENCH.x, 1.08, BENCH.z + 0.24]; // Fajar on the bench

export const SHOTS: Shot[] = [
  // 1. outside, rain: his lit window on a dark kos facade (title)
  {from: 0, to: 2.55, set: 'kamar', look: 'exterior', drift: 0.3, keys: [
    {s: 0, pos: [2.2, 1.0, -7.2], look: [-0.6, 1.5, -1.9], fov: 40},
    {s: 2.55, pos: [1.3, 1.35, -4.6], look: [-0.7, 1.45, -1.9], fov: 36, ease: 'linear'},
  ]},
  // 2. the announcement pops into the group chat
  hm(2.55, 4.15, 'macro', [
    {s: 2.55, pos: [0.0, -0.005, 0.16], look: [0, 0.0, 0], fov: 40},
    {s: 4.15, pos: [0.0, -0.01, 0.135], look: [0, -0.005, 0], fov: 40, ease: 'linear'},
  ]),
  // 3. crash zoom on his name + lightning
  hm(4.15, 5.3, 'macroTense', [
    {s: 4.15, pos: [0.0, -0.01, 0.13], look: [0, -0.005, 0], fov: 40},
    {s: 4.4, pos: [-0.008, -0.012, 0.055], look: [-0.008, -0.012, 0], fov: 38, ease: 'snap'},
    {s: 5.3, pos: [-0.008, -0.012, 0.05], look: [-0.008, -0.012, 0], fov: 37, ease: 'linear'},
  ], {speed: [4.2, 4.8], shake: [{s: 4.92, amp: 0.4, dur: 10}]}),
  // 4. his face in the phone light (Dutch, low)
  {from: 5.3, to: 7.4, set: 'kamar', look: 'nightRoomTense', keys: [
    {s: 5.3, pos: [B.x + 0.22, 1.24, B.z + 0.62], look: DB, fov: 28, roll: -0.14},
    {s: 7.4, pos: [B.x + 0.18, 1.25, B.z + 0.52], look: DB, fov: 25, roll: -0.18, ease: 'linear'},
  ]},
  // 5. two years waiting: alone in the office at night
  {from: 7.4, to: 8.9, set: 'office', look: 'officeNight', keys: [
    {s: 7.4, pos: [O + 1.6, 2.6, 3.6], look: [DIMAS_SEAT.x, 0.9, 0.2], fov: 38},
    {s: 8.9, pos: [O + 1.3, 2.5, 3.2], look: [DIMAS_SEAT.x, 0.9, 0.2], fov: 37, ease: 'linear'},
  ]},
  // 6. tired, the calendar keeps turning
  {from: 8.9, to: 10.4, set: 'office', look: 'officeNight', drift: 0.3, keys: [
    {s: 8.9, pos: [DIMAS_SEAT.x + 0.75, 1.05, 0.1], look: [DIMAS_SEAT.x, 1.25, 0.6], fov: 32},
    {s: 10.4, pos: [DIMAS_SEAT.x + 0.7, 1.08, 0.18], look: [DIMAS_SEAT.x, 1.25, 0.6], fov: 30, ease: 'linear'},
  ]},
  // 7. everyone claps for Fajar; Dimas in the foreground, still
  {from: 10.4, to: 13.6, set: 'office', look: 'officeDay', drift: 0.4, keys: [
    {s: 10.4, pos: [O - 2.5, 1.34, -0.1], look: [FX, 1.35, FZ], fov: 32},
    {s: 13.6, pos: [O - 2.38, 1.36, -0.02], look: [FX, 1.4, FZ], fov: 28, ease: 'linear'},
  ]},
  // 8. "Selamat, Jar!" "Mantap!" "Traktiran, ya!"
  hm(13.6, 15.8, 'macro', [
    {s: 13.6, pos: [0.004, -0.02, 0.13], look: [0, -0.018, 0], fov: 40, roll: 0.04},
    {s: 15.8, pos: [0.002, -0.024, 0.118], look: [0, -0.022, 0], fov: 40, roll: 0.02, ease: 'linear'},
  ]),
  hm(15.8, 17.85, 'macro', [
    {s: 15.8, pos: [0.045, -0.04, 0.095], look: [0, -0.03, 0], fov: 38, roll: -0.12},
    {s: 17.85, pos: [0.04, -0.038, 0.09], look: [0, -0.03, 0], fov: 38, roll: -0.14, ease: 'linear'},
  ]),
  // 9. he stares at the screen for a long time (rain shadows on his face)
  {from: 17.85, to: 20.15, set: 'kamar', look: 'nightRoom', keys: [
    {s: 17.85, pos: [B.x + 0.05, 1.36, B.z + 0.78], look: DB, fov: 26},
    {s: 20.15, pos: [B.x + 0.04, 1.36, B.z + 0.6], look: DB, fov: 22, ease: 'linear'},
  ]},
  // 10. the thumb starts typing (low across the glass)
  hm(20.15, 21.95, 'macro', [
    {s: 20.15, pos: [0.07, -0.09, 0.03], look: [0.0, -0.02, 0], fov: 36},
    {s: 21.95, pos: [0.06, -0.085, 0.035], look: [0.0, -0.025, 0], fov: 36, ease: 'linear'},
  ]),
  // 11. the comment, letter by letter
  hm(21.95, 26.6, 'macroTense', [
    {s: 21.95, pos: [0.0, -0.01, 0.12], look: [0, -0.012, 0], fov: 40, roll: 0.06},
    {s: 26.6, pos: [0.0, -0.012, 0.1], look: [0, -0.012, 0], fov: 40, roll: 0.1, ease: 'linear'},
  ]),
  // 12. + the smirk emoji (crash zoom)
  hm(26.6, 29.3, 'macroTense', [
    {s: 26.6, pos: [0.0, -0.02, 0.11], look: [0, -0.02, 0], fov: 40},
    {s: 28.15, pos: [0.0, -0.02, 0.105], look: [0, -0.02, 0], fov: 40, ease: 'linear'},
    {s: 28.4, pos: [0.0, 0.0, 0.05], look: [0, 0.0, 0], fov: 38, ease: 'snap'},
    {s: 29.3, pos: [0.0, 0.0, 0.046], look: [0, 0.0, 0], fov: 37, ease: 'linear'},
  ], {speed: [28.2, 28.9]}),
  // 13. the void: the sentence rises out of the phone and circles him
  {from: 29.3, to: 31.7, set: 'void', look: 'voidRed', keys: [
    {s: 29.3, pos: [V + 0.4, 0.5, 2.8], look: [V, 1.4, 0], fov: 38},
    {s: 31.7, pos: [V - 0.6, 0.9, 2.4], look: [V, 1.55, 0], fov: 36, ease: 'linear'},
  ]},
  // 14. "Pedas, tapi bisa dibilang bercanda." his half smile, red rim
  {from: 31.7, to: 34.9, set: 'void', look: 'voidRed', keys: [
    {s: 31.7, pos: [V + 0.35, 1.55, 0.85], look: DV, fov: 26, roll: 0.12},
    {s: 34.9, pos: [V + 0.3, 1.56, 0.72], look: DV, fov: 24, roll: 0.16, ease: 'linear'},
  ]},
  // 15. everyone would get it: a ring of phones laughing
  {from: 34.9, to: 37.2, set: 'void', look: 'voidRed', laugh: true, keys: [
    {s: 34.9, pos: [V + 2.6, 2.2, 2.6], look: [V, 1.3, 0], fov: 40},
    {s: 37.2, pos: [V - 2.0, 2.0, 3.0], look: [V, 1.3, 0], fov: 40, ease: 'linear'},
  ]},
  // 16. the thumb over SEND (crash zoom on "tombol kirim")
  hm(37.2, 40.15, 'macroTense', [
    {s: 37.2, pos: [0.06, -0.12, 0.06], look: [0.02, -0.03, 0], fov: 34, roll: 0.16},
    {s: 38.9, pos: [0.05, -0.11, 0.055], look: [0.02, -0.032, 0], fov: 32, roll: 0.2, ease: 'linear'},
    {s: 39.1, pos: [0.034, -0.062, 0.035], look: [0.025, -0.036, 0], fov: 30, roll: 0.1, ease: 'snap'},
    {s: 40.15, pos: [0.033, -0.06, 0.033], look: [0.025, -0.036, 0], fov: 29, roll: 0.1, ease: 'linear'},
  ], {speed: [38.95, 39.6], shake: [{s: 38.95, amp: 0.4, dur: 10}]}),
  // 17. time stops: rain hangs in the air
  {from: 40.15, to: 42.15, set: 'kamar', look: 'freeze', keys: [
    {s: 40.15, pos: [-0.55, 0.95, 0.55], look: [B.x + 0.1, 1.3, B.z - 0.2], fov: 36, roll: 0.08},
    {s: 42.15, pos: [-0.8, 1.0, 0.45], look: [B.x + 0.1, 1.32, B.z - 0.2], fov: 34, roll: 0.1, ease: 'linear'},
  ]},
  // 18. a book of light: every word is written
  {from: 42.15, to: 46.8, set: 'void', look: 'voidGold', book: true, keys: [
    {s: 42.15, pos: [V + 0.2, 0.35, 3.2], look: [V, 2.4, -0.6], fov: 40},
    {s: 46.8, pos: [V + 0.1, 0.45, 2.6], look: [V, 2.7, -0.8], fov: 40, ease: 'linear'},
  ]},
  // 19. his words are pulled up into the page
  {from: 46.8, to: 49.0, set: 'void', look: 'voidGold', book: true, keys: [
    {s: 46.8, pos: [V + 1.2, 1.6, 1.4], look: [V, 2.0, -0.3], fov: 36},
    {s: 49.0, pos: [V + 0.7, 2.6, 0.9], look: [V, 3.0, -1.2], fov: 34, ease: 'inOut'},
  ]},
  // 20. the page: his sentence, inscribed
  {from: 49.0, to: 50.5, set: 'void', look: 'voidGold', book: true, keys: [
    {s: 49.0, pos: [V + 0.05, 3.2, -0.2], look: [V, 3.05, -1.35], fov: 30},
    {s: 50.5, pos: [V + 0.03, 3.18, -0.35], look: [V, 3.05, -1.35], fov: 28, ease: 'linear'},
  ]},
  // 21. ECU: his eye, the gold light in it
  {from: 50.5, to: 51.8, set: 'void', look: 'voidGold', book: true, keys: [
    {s: 50.5, pos: [V - 0.05, 1.56, -0.68], look: [V - 0.02, 1.535, -0.1], fov: 20},
    {s: 51.8, pos: [V - 0.05, 1.558, -0.62], look: [V - 0.02, 1.535, -0.1], fov: 16, ease: 'linear'},
  ]},
  // 22. he presses delete (impact)
  hm(51.8, 53.6, 'macroTense', [
    {s: 51.8, pos: [0.06, -0.1, 0.05], look: [0.015, -0.035, 0], fov: 36, roll: -0.1},
    {s: 52.96, pos: [0.05, -0.095, 0.048], look: [0.018, -0.038, 0], fov: 34, roll: -0.12, ease: 'linear'},
    {s: 53.1, pos: [0.0, -0.015, 0.11], look: [0, -0.015, 0], fov: 40, roll: 0, ease: 'snap'},
    {s: 53.6, pos: [0.0, -0.015, 0.105], look: [0, -0.015, 0], fov: 40, ease: 'linear'},
  ], {flash: 52.96, speed: [52.96, 53.5], shake: [{s: 52.96, amp: 0.6, dur: 12}]}),
  // 23. letter by letter it disappears
  hm(53.6, 54.9, 'macro', [
    {s: 53.6, pos: [0.0, -0.012, 0.1], look: [0, -0.012, 0], fov: 40},
    {s: 54.9, pos: [0.0, -0.01, 0.092], look: [0, -0.01, 0], fov: 40, ease: 'linear'},
  ]),
  // 24. ... and in the void the words crumble to dust
  {from: 54.9, to: 56.6, set: 'void', look: 'void', keys: [
    {s: 54.9, pos: [V + 0.9, 1.8, 2.2], look: [V, 1.5, 0], fov: 36},
    {s: 56.6, pos: [V + 0.6, 1.7, 2.6], look: [V, 1.45, 0], fov: 36, ease: 'out'},
  ]},
  // 25. calmer: sitting on the bed edge, he opens a private chat
  {from: 56.6, to: 58.0, set: 'kamar', look: 'warmRoom', drift: 0.4, keys: [
    {s: 56.6, pos: [E.x + 0.9, 1.15, E.z + 1.5], look: DE, fov: 32},
    {s: 58.0, pos: [E.x + 0.8, 1.15, E.z + 1.35], look: DE, fov: 31, ease: 'linear'},
  ]},
  hm(58.0, 59.7, 'macroWarm', [
    {s: 58.0, pos: [0.0, 0.0, 0.15], look: [0, 0.0, 0], fov: 40},
    {s: 59.7, pos: [0.0, -0.005, 0.135], look: [0, -0.005, 0], fov: 40, ease: 'linear'},
  ]),
  // 26. the kind message
  hm(59.7, 62.5, 'macroWarm', [
    {s: 59.7, pos: [0.0, -0.012, 0.115], look: [0, -0.012, 0], fov: 40, roll: -0.05},
    {s: 62.5, pos: [0.0, -0.014, 0.105], look: [0, -0.014, 0], fov: 40, roll: -0.03, ease: 'linear'},
  ]),
  // 27. over the shoulder: send
  {from: 62.5, to: 64.6, set: 'kamar', look: 'warmRoom', keys: [
    {s: 62.5, pos: [E.x + 0.45, 1.5, E.z - 0.5], look: [E.x + 0.02, 0.95, E.z + 0.36], fov: 32},
    {s: 64.6, pos: [E.x + 0.42, 1.47, E.z - 0.45], look: [E.x + 0.02, 0.95, E.z + 0.36], fov: 30, ease: 'linear'},
  ]},
  // 28. minutes later: the phone on the bed lights up
  {from: 64.6, to: 67.4, set: 'kamar', look: 'warmRoom', keys: [
    {s: 64.6, pos: [E.x + 0.75, 0.85, E.z + 0.2], look: [E.x + 0.32, 0.62, E.z - 0.3], fov: 30},
    {s: 67.4, pos: [E.x + 0.7, 0.82, E.z + 0.12], look: [E.x + 0.32, 0.62, E.z - 0.3], fov: 27, ease: 'linear'},
  ]},
  // 29. Fajar's terrace: rain curtain, a single bulb
  {from: 67.4, to: 69.0, set: 'teras', look: 'teras', drift: 0.4, keys: [
    {s: 67.4, pos: [T + 1.4, 1.2, 4.2], look: [T, 0.9, 0], fov: 36},
    {s: 69.0, pos: [T + 1.2, 1.18, 3.7], look: [T, 0.9, 0], fov: 35, ease: 'linear'},
  ]},
  // 30. Fajar, relieved, types back
  {from: 69.0, to: 71.2, set: 'teras', look: 'teras', drift: 0.3, keys: [
    {s: 69.0, pos: [T + 0.4, 1.14, 1.0], look: FB, fov: 28},
    {s: 71.2, pos: [T + 0.36, 1.14, 0.9], look: FB, fov: 26, ease: 'linear'},
  ]},
  // 31. his second message arrives
  hm(71.2, 73.7, 'macroWarm', [
    {s: 71.2, pos: [0.0, 0.01, 0.13], look: [0, 0.005, 0], fov: 40},
    {s: 73.7, pos: [0.0, 0.005, 0.118], look: [0, 0.0, 0], fov: 40, ease: 'linear'},
  ]),
  // 32. Dimas, silent
  {from: 73.7, to: 74.95, set: 'kamar', look: 'warmRoom', keys: [
    {s: 73.7, pos: [E.x + 0.12, 1.22, E.z + 1.25], look: [E.x, 1.2, E.z + 0.24], fov: 26},
    {s: 74.95, pos: [E.x + 0.1, 1.22, E.z + 1.12], look: [E.x, 1.2, E.z + 0.24], fov: 24, ease: 'linear'},
  ]},
  // 33. what if: it became a joke in the group
  {from: 74.95, to: 79.35, set: 'void', look: 'voidAlt', alt: true, glitch: true, keys: [
    {s: 74.95, pos: [V + 0.2, 1.5, 3.6], look: [V, 1.5, 0], fov: 40, roll: 0.1},
    {s: 79.35, pos: [V - 0.3, 1.6, 1.6], look: [V, 1.5, 0], fov: 44, roll: -0.08, ease: 'linear'},
  ]},
  // 34. ... and a wound someone carries for years
  {from: 79.35, to: 83.2, set: 'teras', look: 'terasAlt', crack: 80.44, keys: [
    {s: 79.35, pos: [T + 0.15, 1.2, 1.1], look: [T, 0.95, BENCH.z + 0.3], fov: 30},
    {s: 83.2, pos: [T + 0.8, 1.6, 3.6], look: [T, 0.95, BENCH.z + 0.3], fov: 34, ease: 'inOut'},
  ]},
  // 35. today: the city, every window a screen
  {from: 83.2, to: 86.95, set: 'kamar', look: 'ending', keys: [
    {s: 83.2, pos: [6, 12, -36], look: [-10, 0, -120], fov: 46},
    {s: 86.95, pos: [4, 14, -28], look: [-10, -1, -120], fov: 50, ease: 'linear'},
  ]},
  // 36. the fingertip
  hm(86.95, 89.95, 'macroWarm', [
    {s: 86.95, pos: [0.065, -0.07, 0.03], look: [0.015, -0.05, 0.006], fov: 30},
    {s: 88.5, pos: [0.06, -0.065, 0.028], look: [0.015, -0.05, 0.006], fov: 26, ease: 'linear'},
    {s: 89.95, pos: [0.055, -0.06, 0.026], look: [0.015, -0.05, 0.006], fov: 24, ease: 'linear'},
  ]),
  // 37. he puts the phone down and stands at the window; the rain has stopped (from outside)
  {from: 89.95, to: 95.36, set: 'kamar', look: 'ending', keys: [
    {s: 89.95, pos: [-0.05, 1.55, -2.7], look: [AT_WINDOW.x, 1.58, AT_WINDOW.z], fov: 30},
    {s: 95.36, pos: [0.4, 2.3, -4.6], look: [AT_WINDOW.x, 1.75, AT_WINDOW.z], fov: 34, ease: 'inOut'},
  ]},
  // 38. ayat over the night sky
  {from: 95.36, to: AUDIO_END + OUTRO + 1, set: 'kamar', look: 'sky', keys: [
    {s: 95.36, pos: [0.4, 2.3, -4.6], look: [-8, 22, -100], fov: 44},
    {s: AUDIO_END + 2, pos: [0.4, 2.6, -5.2], look: [-12, 34, -100], fov: 46, ease: 'inOut'},
  ]},
];

export const shotAt = (s: number) => SHOTS.find((sh) => s >= sh.from && s < sh.to) ?? SHOTS[SHOTS.length - 1];

const add = (a: K3, b: K3, k = 1): K3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: K3, b: K3): K3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: K3): K3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const HERO_BASIS = (() => {
  const Z = norm(HERO.normal);
  const Y = norm(HERO.up);
  const X = norm(cross(Y, Z));
  return {X, Y, Z};
})();
/** phone-local metres -> world */
export const heroToWorld = (p: K3): K3 => {
  const {X, Y, Z} = HERO_BASIS;
  return add(add(add(HERO.pos, X, p[0]), Y, p[1]), Z, p[2] + 0.0045);
};

export const camKeys = (shot: Shot): CamKey2[] =>
  shot.keys.map((k) => ({
    at: f(k.s),
    pos: shot.hero ? heroToWorld(k.pos) : k.pos,
    look: shot.hero ? heroToWorld(k.look) : k.look,
    fov: k.fov,
    roll: k.roll,
    ease: k.ease,
  }));

// ---------------------------------------------------------------------------
// Subtitles
// ---------------------------------------------------------------------------
const SEGMENTS: [number, number, string][] = [
  [0.0, 1.95, 'Malam itu, grup kantor ramai.'],
  [2.6, 4.15, 'Pengumuman resmi:'],
  [4.2, 7.0, 'Fajar diangkat jadi kepala tim.'],
  [7.46, 9.8, 'Posisi yang sudah dua tahun Dimas tunggu.'],
  [10.46, 13.0, 'Satu per satu ucapan selamat masuk.'],
  [13.68, 14.8, '“Selamat, Jar!”'],
  [14.94, 15.95, '“Mantap!”'],
  [16.1, 17.4, '“Traktiran, ya!”'],
  [17.88, 19.6, 'Dimas menatap layar lama.'],
  [20.2, 21.6, 'Lalu jempolnya mulai mengetik:'],
  [21.98, 24.2, '“Selamat… memang beda ya,'],
  [24.26, 26.0, 'kalau rajin dekat-dekat atasan.”'],
  [26.8, 29.0, 'Ditambah satu emoji senyum miring.'],
  [29.36, 31.3, 'Kalimat itu terasa pas.'],
  [31.76, 34.3, 'Pedas, tapi bisa dibilang bercanda.'],
  [34.96, 36.7, 'Semua orang akan paham maksudnya.'],
  [37.24, 39.7, 'Jempolnya sudah di atas tombol kirim.'],
  [40.16, 41.7, 'Lalu ia teringat sesuatu.'],
  [42.18, 44.9, 'Tidak ada satu kata pun yang kita ucapkan,'],
  [45.06, 46.8, 'kecuali ada yang mencatatnya.'],
  [46.82, 48.7, 'Termasuk yang kita ketik.'],
  [48.92, 51.4, 'Termasuk yang kita anggap cuma bercanda.'],
  [51.88, 53.6, 'Dimas menekan tombol hapus.'],
  [54.02, 56.0, 'Huruf demi huruf… hilang.'],
  [56.64, 59.0, 'Ia membuka pesan pribadi, dan menulis:'],
  [59.74, 61.7, '“Selamat, Jar. Kamu memang layak.'],
  [61.72, 64.2, 'Kalau butuh bantuan, bilang aja.”'],
  [64.78, 67.0, 'Beberapa menit kemudian, balasan masuk.'],
  [67.46, 68.9, '“Makasih, Mas…'],
  [69.0, 70.95, 'Jujur aku deg-degan.'],
  [71.28, 73.4, 'Aku justru banyak belajar dari Mas Dimas.”'],
  [73.76, 74.85, 'Dimas terdiam.'],
  [74.94, 76.95, 'Satu komentar tadi'],
  [77.04, 78.8, 'bisa saja jadi tawa di grup,'],
  [79.38, 81.2, 'tapi juga bisa jadi luka'],
  [81.22, 82.95, 'yang dibawa seseorang bertahun-tahun.'],
  [83.22, 84.8, 'Di zaman sekarang,'],
  [84.88, 86.8, 'lisan kita tidak hanya di mulut.'],
  [87.06, 89.4, 'Lisan kita ada di ujung jari.'],
  [89.94, 91.4, 'Dan setiap kata,'],
  [91.48, 93.1, 'yang diucapkan atau yang diketik,'],
  [93.16, 95.3, 'akan dimintai pertanggungjawabannya.'],
];

export type Sub = {from: number; to: number; text: string};
export const SUBTITLES: Sub[] = SEGMENTS.map(([a, b, text]) => ({from: f(a), to: f(b + 0.15), text}));
