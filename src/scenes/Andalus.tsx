import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey, HoldKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {AndalusSet, AndalusPlace} from '../components/andalus/AndalusSets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Sejarah Ulama Andalusia: sabar saat Islam runtuh di Spanyol.
 * Narrated (the user's recording, 132.7 s) from N = 3.0 s. No music; sparse, self-made SFX.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

const N = 3.0; // narration starts here
const END_FROM = 136.2;
export const DURATION_ANDALUS = f(141.0);

const G = (o: Partial<Grade>): Grade => ({sat: 0.9, shadow: [-0.03, 0.0, 0.05], highlight: [0.08, 0.04, -0.01], contrast: 1.22, lift: 0.0, vignette: 0.85, bloom: 0.45, dof: 0.3, ...o});
const GRADES: Record<AndalusPlace, Grade> = {
  granada: G({sat: 1.0, highlight: [0.1, 0.05, -0.02], bloom: 0.6}),
  street: G({sat: 0.95, highlight: [0.09, 0.05, -0.01], bloom: 0.5}),
  street_night: G({sat: 0.75, shadow: [-0.05, 0.02, 0.08], contrast: 1.32, bloom: 0.55}),
  plaza: G({sat: 0.85, shadow: [-0.04, 0.0, 0.06], highlight: [0.12, 0.05, -0.03], contrast: 1.3, bloom: 0.75}),
  hide: G({sat: 0.8, shadow: [-0.04, 0.01, 0.07], contrast: 1.3, bloom: 0.5}),
  cellar: G({sat: 0.85, shadow: [-0.02, -0.01, 0.04], highlight: [0.12, 0.06, -0.02], contrast: 1.3, bloom: 0.5}),
  kitchen: G({sat: 0.8, shadow: [-0.05, 0.01, 0.09], contrast: 1.25, bloom: 0.5}),
  attic: G({sat: 0.92, highlight: [0.1, 0.06, -0.02], bloom: 0.65}),
  exodus: G({sat: 0.95, highlight: [0.1, 0.05, -0.02], bloom: 0.4}),
  sea: G({sat: 1.0, highlight: [0.1, 0.05, -0.02], bloom: 0.45}),
};

type V3 = [number, number, number];
type Shot = {from: number; to: number; place: AndalusPlace; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};

// the family's walk to the ships: speed and start (shared by the path keys and the camera)
const EX_T0 = 112.0, EX_V = 0.8;
const exZ = (t: number, z0: number) => z0 - Math.max(0, t - EX_T0) * EX_V;

const SHOTS: Shot[] = [
  {from: 0, to: 10.6, place: 'granada', p0: [-2.0, 11.5, 12], p1: [-1.0, 8.5, 6.5], l0: [5, 9, -58], l1: [6, 12, -58], fov: 36},
  {from: 10.6, to: 17.2, place: 'street', p0: [0.35, 1.05, 3.2], p1: [0.25, 1.15, 2.2], l0: [0, 1.3, -7], l1: [-0.1, 1.35, -6], fov: 36},
  {from: 17.2, to: 24.3, place: 'street_night', p0: [0.7, 1.55, 1.8], p1: [0.5, 1.5, 0.9], l0: [0, 1.3, -9], l1: [0, 1.4, -4], fov: 36},
  {from: 24.3, to: 29.6, place: 'street_night', p0: [0.18, 1.66, -1.55], p1: [0.12, 1.64, -1.95], l0: [0, 1.58, -3], l1: [0, 1.6, -3], fov: 32},
  {from: 29.6, to: 34.5, place: 'plaza', p0: [5.5, 6.0, 9.0], p1: [3.8, 3.6, 6.0], l0: [0, 0.8, -3], l1: [0, 1.2, -3], fov: 38},
  {from: 34.5, to: 39.0, place: 'plaza', p0: [-3.05, 1.6, -5.45], p1: [-3.25, 1.62, -5.75], l0: [-4.2, 1.5, -6.8], l1: [-4.2, 1.52, -6.8], fov: 34},
  {from: 39.0, to: 44.3, place: 'plaza', p0: [2.6, 1.6, 2.4], p1: [3.4, 2.2, 5.8], l0: [0, 2.0, -3], l1: [0, 5.5, -4], fov: 44},
  {from: 44.3, to: 47.4, place: 'street_night', p0: [0.6, 1.25, 1.2], p1: [0.45, 1.3, 0.6], l0: [0, 1.15, -4], l1: [0, 1.2, -2], fov: 36},
  {from: 47.4, to: 51.2, place: 'hide', p0: [-0.35, 1.3, 0.75], p1: [-0.3, 1.2, 0.5], l0: [0.45, 0.6, -0.6], l1: [0.4, 0.5, -0.6], fov: 42},
  {from: 51.2, to: 54.4, place: 'hide', p0: [0.4, 1.1, 0.6], p1: [-0.8, 1.0, -0.9], l0: [1.4, 0.4, -1.7], l1: [-1.3, 0.75, -2.4], fov: 38},
  {from: 54.4, to: 60.9, place: 'cellar', p0: [1.7, 2.0, 1.0], p1: [1.1, 1.6, 1.3], l0: [0, 0.6, -1.2], l1: [0, 0.6, -1.2], fov: 40},
  {from: 60.9, to: 63.3, place: 'cellar', p0: [0.6, 1.25, -0.42], p1: [0.55, 1.18, -0.5], l0: [0.22, 0.48, -1.05], l1: [0.22, 0.48, -1.05], fov: 32},
  {from: 63.3, to: 67.5, place: 'cellar', p0: [0.4, 1.2, -2.6], p1: [0.3, 1.15, -2.4], l0: [0, 0.7, -0.5], l1: [0, 0.7, -0.5], fov: 38},
  {from: 67.5, to: 75.0, place: 'cellar', p0: [0.28, 1.2, -0.55], p1: [0.16, 1.2, -0.85], l0: [0, 1.12, -1.85], l1: [0, 1.12, -1.85], fov: 32},
  {from: 75.0, to: 80.0, place: 'kitchen', p0: [1.8, 1.5, 1.4], p1: [1.6, 1.45, 1.0], l0: [-1.0, 1.1, -2.4], l1: [0.2, 1.0, -0.8], fov: 38},
  {from: 80.0, to: 83.4, place: 'kitchen', p0: [0.95, 1.4, -2.4], p1: [0.9, 1.35, -2.3], l0: [0.5, 0.82, -0.85], l1: [0.5, 0.82, -0.85], fov: 36},
  {from: 83.4, to: 89.6, place: 'kitchen', p0: [0.8, 0.86, -0.2], p1: [0.9, 0.84, -0.25], l0: [1.8, 0.76, -0.6], l1: [1.8, 0.76, -0.6], fov: 32},
  {from: 89.6, to: 95.6, place: 'attic', p0: [1.2, 1.05, -1.6], p1: [1.05, 0.98, -1.5], l0: [0.3, 0.72, -1.05], l1: [0.3, 0.68, -1.05], fov: 40},
  {from: 95.6, to: 99.6, place: 'attic', p0: [1.6, 1.24, 2.05], p1: [1.6, 1.19, 1.85], l0: [1.6, 1.0, 1.2], l1: [1.6, 1.0, 1.2], fov: 36},
  {from: 99.6, to: 107.6, place: 'attic', p0: [0.2, 1.15, 0.3], p1: [-0.45, 1.1, -0.3], l0: [-1.6, 0.95, -1.1], l1: [-1.6, 0.95, -1.1], fov: 36},
  {from: 107.6, to: 112.0, place: 'exodus', p0: [2.6, 2.6, 6], p1: [1.8, 2.0, 3.6], l0: [-1, 0.6, -40], l1: [-1, 0.6, -40], fov: 40},
  {from: 112.0, to: 117.0, place: 'exodus', p0: [0.3, 2.3, 4.4], p1: [0.3, 2.3, 4.4 - 5 * EX_V], l0: [0.2, 0.9, -6], l1: [0.2, 0.9, -6 - 5 * EX_V], fov: 40},
  {from: 117.0, to: 121.0, place: 'exodus', p0: [0.12, 0.98, exZ(117, -0.4) - 1.25], p1: [0.12, 0.98, exZ(121, -0.4) - 1.25], l0: [0, 0.95, exZ(117, -0.4)], l1: [0, 0.95, exZ(121, -0.4)], fov: 34},
  {from: 121.0, to: 127.0, place: 'sea', p0: [0, 3.0, 6], p1: [0, 3.4, 2.5], l0: [4, 3.0, -60], l1: [6, 4.0, -60], fov: 40},
  {from: 127.0, to: 141, place: 'attic', p0: [-0.55, 1.4, 1.35], p1: [-0.9, 1.22, 1.0], l0: [-1.2, 0.8, 0.6], l1: [-1.2, 0.8, 0.6], fov: 36},
];
const shotIndex = (s: number) => {
  const i = SHOTS.findIndex((x) => s >= x.from && s < x.to);
  return i === -1 ? SHOTS.length - 1 : i;
};
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const sh = SHOTS[shotIndex(s)];
  const prog = Math.min(1, Math.max(0, (s - sh.from) / (sh.to - sh.from)));
  // tracking shots move linearly with the walkers; the rest ease in and out
  const k = sh.from >= 112 && sh.from < 121 ? prog : prog * prog * (3 - 2 * prog);
  const p = mixV(sh.p0, sh.p1, k);
  const l = mixV(sh.l0, sh.l1, k);
  camera.position.set(p[0] + 0.008 * Math.sin(s * 1.1), p[1] + 0.005 * Math.sin(s * 0.8), p[2]);
  camera.lookAt(new THREE.Vector3(l[0], l[1], l[2]));
  if (camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// ---------------------------------------------------------------- the people
const PI = Math.PI;
const at = (t: number) => f(t);
type Stop = [number, number, number, number]; // time, x, z, rotY
/** path keys from stops; a stop at the same place as the previous one holds, a different one walks there (or cuts if `cut`) */
const path = (stops: Stop[], cuts: number[] = []): PathKey[] => {
  const out: PathKey[] = [];
  stops.forEach(([t, x, z, r], i) => {
    if (cuts.includes(t) && i > 0) {
      const prev = stops[i - 1];
      out.push({at: at(t) - 1, x: prev[1], z: prev[2], rotY: prev[3]});
    }
    out.push({at: at(t), x, z, rotY: r});
  });
  return out;
};

// the scholar
const ULAMA_PATH = path(
  [
    [0, -1.3, -2.0, 0.9], [17.2, -1.3, -2.0, 0.9], // at his doorway at dusk
    [17.2, 0.1, -9.0, 0], [21.6, 0.1, -4.6, 0], [21.9, 0.1, -4.6, 2.6], [23.2, 0.1, -4.6, 2.6], [23.5, 0.1, -4.6, 0], // walking home, looks back
    [24.3, 0.0, -3.0, 0], [29.6, 0.0, -3.0, 0], // close-up
    [29.6, -4.2, -6.8, 0.835], [44.3, -4.2, -6.8, 0.835], // under the arcade, watching the pyre
    [44.3, 0.15, -6.5, 0], [47.4, 0.05, -1.6, 0], // hurrying with a book under his robe
    [47.4, 0.7, -0.55, -PI / 2], [54.4, 0.7, -0.55, -PI / 2], // kneeling at the lifted board
    [54.4, 0.0, -1.85, 0], [112.0, 0.0, -1.85, 0], // the cellar
    [112.0, -0.8, -1.6, PI], [141, -0.8, exZ(141, -1.6), PI], // old, walking to the ships
  ],
  [17.2, 24.3, 29.6, 44.3, 47.4, 54.4, 112.0]
);
const ULAMA_CLIPS: ClipKey[] = [
  {at: 0, clip: 'look_around', fade: 0},
  {at: at(17.2), clip: 'walk', fade: 1},
  {at: at(21.6), clip: 'look_around', fade: 8},
  {at: at(23.4), clip: 'worried', fade: 8},
  {at: at(24.3), clip: 'worried', fade: 1},
  {at: at(29.6), clip: 'idle', fade: 1},
  {at: at(31.4), clip: 'stunned', fade: 6},
  {at: at(35.6), clip: 'worried', fade: 14},
  {at: at(44.3), clip: 'hurry_book', fade: 1},
  {at: at(47.4), clip: 'kneel_pat', fade: 1},
  {at: at(54.4), clip: 'sit_talk', fade: 1},
  {at: at(63.3), clip: 'sit_point', fade: 10},
  {at: at(67.5), clip: 'sit_talk', fade: 1},
  {at: at(112.0), clip: 'walk', fade: 1},
];
const ULAMA_FACE: FaceKey[] = [{at: 0, smile: 0.15}, {at: at(17.2), sad: 0.3}, {at: at(24.3), sad: 0.75}, {at: at(31.4), sad: 1.0}, {at: at(44.3), sad: 0.5}, {at: at(54.4), sad: 0.2, smile: 0.1}, {at: at(112), sad: 0.4}];
const ULAMA_HOLDS: HoldKey[] = [{from: at(44.3), to: at(47.4), item: 'book', hand: 'R'}];
// the dialogue (narration timeline + N)
const ULAMA_SPEECH: [number, number][] = [[at(N + 64.9), at(N + 65.6)], [at(N + 66.3), at(N + 68.6)], [at(N + 69.2), at(N + 71.7)]];

// the mother
const IBU_PATH = path(
  [
    [0, -0.45, -9.5, 0], [10.6, -0.45, -9.5, 0], [17.2, -0.45, -4.2, 0], // walking down the street at dusk
    [75.0, -1.1, -2.35, PI], [77.6, -1.1, -2.35, PI], [77.8, -1.1, -2.35, 0.24], [79.3, -0.62, -0.25, 0.24], [79.45, -0.62, -0.25, PI / 2], [80.3, 0.5, -0.25, PI / 2], [80.5, 0.5, -0.25, PI], [89.6, 0.5, -0.25, PI], // the kitchen: around the table
    [112.0, 0.8, -0.9, PI], [141, 0.8, exZ(141, -0.9), PI], // to the ships
  ],
  [75.0, 112.0]
);
const IBU_CLIPS: ClipKey[] = [
  {at: 0, clip: 'walk', fade: 0},
  {at: at(75.0), clip: 'arrange', fade: 1},
  {at: at(77.8), clip: 'walk', fade: 8},
  {at: at(80.4), clip: 'arrange', fade: 8},
  {at: at(85.2), clip: 'look_around', fade: 12},
  {at: at(112.0), clip: 'walk', fade: 1},
];
const IBU_HOLDS: HoldKey[] = [{from: at(75.0), to: at(80.6), item: 'cbook', hand: 'R'}, {from: at(112.0), to: at(141), item: 'bag', hand: 'L'}];
const IBU_FACE: FaceKey[] = [{at: 0, smile: 0.35}, {at: at(75), sad: 0.45}, {at: at(112), sad: 0.5}];

// the children: A (boy, cap), B (girl), C (little boy)
const KID_A_PATH = path(
  [
    [0, 0.25, -9.0, 0], [10.6, 0.25, -9.0, 0], [17.2, 0.25, -3.7, 0.1],
    [54.4, -0.85, -0.55, 2.56], [112.0, -0.85, -0.55, 2.56],
    [112.0, 0.0, -0.4, PI], [141, 0.0, exZ(141, -0.4), PI],
  ],
  [54.4, 112.0]
);
const KID_B_PATH = path(
  [
    [0, 0.75, -9.6, 0], [10.6, 0.75, -9.6, 0], [17.2, 0.75, -4.3, -0.1],
    [54.4, 0.0, -0.25, PI], [75.0, 0.0, -0.25, PI],
    [75.0, 1.8, -0.62, -PI / 2 - 0.25], [112.0, 1.8, -0.62, -PI / 2 - 0.25],
    [112.0, 1.2, -0.3, PI], [141, 1.2, exZ(141, -0.3), PI],
  ],
  [54.4, 75.0, 112.0]
);
const KID_C_PATH = path(
  [
    [54.4, 0.85, -0.55, -2.56], [112.0, 0.85, -0.55, -2.56],
    [112.0, -0.6, 0.2, PI], [141, -0.6, exZ(141, 0.2), PI],
  ],
  [112.0]
);
const STREET_WALK: ClipKey[] = [{at: 0, clip: 'walk', fade: 0}];
const KID_A_CLIPS: ClipKey[] = [...STREET_WALK, {at: at(54.4), clip: 'sit_idle', fade: 1}, {at: at(63.3), clip: 'sit_look_up', fade: 10}, {at: at(112.0), clip: 'walk', fade: 1}];
const KID_B_CLIPS: ClipKey[] = [...STREET_WALK, {at: at(54.4), clip: 'sit_idle', fade: 1}, {at: at(75.0), clip: 'sit_idle', fade: 1}, {at: at(112.0), clip: 'walk', fade: 1}];
const KID_C_CLIPS: ClipKey[] = [{at: 0, clip: 'sit_idle', fade: 0}, {at: at(63.3), clip: 'sit_look_up', fade: 10}, {at: at(112.0), clip: 'walk', fade: 1}];
const KID_B_HOLDS: HoldKey[] = [{from: at(112.0), to: at(141), item: 'cbook', hand: 'R'}];
const KID_B_SPEECH: [number, number][] = [[at(N + 80.6), at(N + 84.0)], [at(N + 84.8), at(N + 86.0)]];
const KID_FACE: FaceKey[] = [{at: 0, smile: 0.4}, {at: at(54.4), sad: 0.15}, {at: at(112), sad: 0.4}];

// the granddaughter, decades later
const CUCU_PATH = path(
  [
    [89.6, 0.3, -0.95, PI], [99.6, 0.3, -0.95, PI],
    [99.6, -1.55, -1.1, PI / 2], [107.6, -1.55, -1.1, PI / 2],
  ],
  [99.6]
);
const CUCU_CLIPS: ClipKey[] = [{at: 0, clip: 'kneel_pat', fade: 0}, {at: at(99.6), clip: 'sit_read', fade: 1}];
const CUCU_HOLDS: HoldKey[] = [{from: at(93.4), to: at(99.6), item: 'book', hand: 'R'}, {from: at(99.6), to: at(107.6), item: 'book', hand: 'R'}];
const CUCU_FACE: FaceKey[] = [{at: 0, sad: 0.2}, {at: at(101.0), sad: 0.0, smile: 0.25}];

// who is on screen in which place
const PLACES_ON = {
  ulama: (s: number) => (s >= 10.6 && s < 75.0) || s >= 112.0,
  ibu: (s: number) => (s >= 10.6 && s < 17.2) || (s >= 75.0 && s < 89.6) || s >= 112.0,
  kidA: (s: number) => (s >= 10.6 && s < 17.2) || (s >= 54.4 && s < 75.0) || s >= 112.0,
  kidB: (s: number) => (s >= 10.6 && s < 17.2) || (s >= 54.4 && s < 89.6) || s >= 112.0,
  kidC: (s: number) => (s >= 54.4 && s < 75.0) || s >= 112.0,
  cucu: (s: number) => s >= 89.6 && s < 107.6,
};
const ON = (who: keyof typeof PLACES_ON, s: number) => PLACES_ON[who](s) && s < 121.0;

// ---------------------------------------------------------------- overlays
// narration subtitles: the script's words on the recording's timing (+N)
const LINES: [number, number, string, string?][] = [
  [0.0, 7.4, 'Granada, tahun 1492. Benteng terakhir Islam di Andalusia menyerah.'],
  [7.9, 13.8, 'Di jalan-jalan kota, orang-orang masih berharap janji kebebasan beragama akan ditepati.'],
  [14.4, 21.6, 'Janji itu tidak bertahan lama. Dalam beberapa tahun, pilihan yang tersisa semakin sempit:'],
  [21.9, 26.3, 'masuk agama baru, atau hidup dalam bayang-bayang kecurigaan.'],
  [26.8, 35.7, 'Tahun 1500. Di alun-alun Granada, rak-rak berisi buku ilmu dan mushaf dibawa keluar, lalu dinyalakan api.'],
  [36.0, 41.0, 'Asap naik ke langit yang sama dengan doa-doa yang masih terus dipanjatkan.'],
  [41.3, 43.9, 'Tapi tidak semua buku ikut terbakar.'],
  [44.2, 51.0, 'Ada yang disimpan di balik papan lantai, di bawah tumpukan kain, dan di dalam dinding yang sengaja dibuat tipis.'],
  [51.4, 57.7, 'Di sebuah ruang bawah tanah yang tidak pernah terlihat dari jalan, seorang ulama duduk di antara tiga anak.'],
  [57.9, 64.3, 'Lilin hanya setengah menyala. Ia mengajarkan huruf-huruf dengan suara yang nyaris tidak terdengar.'],
  [64.8, 68.8, 'Hafalkan ini. Di luar sini kalian tidak boleh mengucapkannya.', 'ULAMA'],
  [69.1, 71.9, 'Di dalam hati, kalian tetap bisa bersaksi.', 'ULAMA'],
  [72.3, 80.1, 'Di dapur, sebelum fajar, seorang ibu menutup pintu dengan hati-hati. Mushaf kecil ia selipkan di bawah tumpukan roti.'],
  [80.4, 86.3, 'Anaknya berbisik mengulang ayat dari hafalannya, pelan sekali, takut didengar tetangga.'],
  [86.7, 92.2, 'Bertahun-tahun berlalu. Cucu perempuan itu menemukan buku tua yang sudah menguning.'],
  [92.5, 96.3, 'Tulisannya berbahasa Spanyol, tetapi huruf-hurufnya Arab.'],
  [96.6, 104.4, 'Ia membacanya perlahan, satu kata demi satu kata, seolah menyambung kembali sebuah suara yang sempat terputus.'],
  [104.7, 111.4, 'Tahun 1609, pengusiran dimulai. Banyak keluarga pergi dengan membawa sedikit barang.'],
  [111.4, 117.8, 'Yang mereka bawa paling berharga bukan harta, tetapi ayat-ayat yang sudah tersimpan di dalam dada.'],
];
const Subs: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS - N;
  const l = LINES.find(([a, b]) => s >= a && s < b);
  if (!l) return null;
  const [a, b, text, who] = l;
  const o = interpolate(frame, [f(a + N), f(a + N) + 6, f(b + N) - 6, f(b + N)], [0, 1, 1, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 150, height: 420, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.55))'}} />
      <div style={{position: 'absolute', left: 70, right: 70, bottom: 230, textAlign: 'center'}}>
        {who && <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 5, color: GOLD, textShadow: SHADOW, marginBottom: 8}}>{who}</div>}
        <div style={{fontFamily: 'Noto Serif', fontStyle: who ? 'normal' : 'italic', fontWeight: who ? 700 : 400, fontSize: 38, lineHeight: 1.35, color: '#fff6e4', textShadow: SHADOW}}>{text}</div>
      </div>
    </AbsoluteFill>
  );
};

/** chapter labels: place and year */
const LABELS: [number, number, string, string][] = [
  [3.4, 9.4, 'GRANADA', '1492'],
  [29.8, 34.4, 'GRANADA', '1500'],
  [54.6, 59.6, 'RUANG BAWAH TANAH', 'MALAM'],
  [89.8, 94.6, 'BEBERAPA DEKADE KEMUDIAN', ''],
  [107.8, 112.0, 'PENGUSIRAN', '1609'],
];
const Labels: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const l = LABELS.find(([a, b]) => s >= a && s < b);
  if (!l) return null;
  const [a, b, place, year] = l;
  const o = win(frame, a, b, 14);
  const rise = interpolate(frame, [f(a), f(a) + 20], [14, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 70, top: 330 + rise}}>
        <div style={{width: 60, height: 3, background: GOLD, marginBottom: 16}} />
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 26, letterSpacing: 8, color: '#f4ead6', textShadow: SHADOW}}>{place}</div>
        {year && <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 76, color: GOLD, textShadow: SHADOW, marginTop: 4}}>{year}</div>}
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, N + 0.2, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 520, background: 'rgba(3,5,10,0.25)'}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>SEJARAH ULAMA</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 92, letterSpacing: 2, color: '#fff6e4', textShadow: SHADOW, marginTop: 14}}>Andalusia</div>
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 38, color: '#ffe6c4', textShadow: SHADOW, marginTop: 10}}>Sabar saat Islam runtuh di Spanyol</div>
    </AbsoluteFill>
  );
};

/** the reflection over the sea, then the verse over the open book */
const Reflection: React.FC = () => {
  const frame = useCurrentFrame();
  const o1 = win(frame, N + 117.9, N + 124.0, 14);
  const o2 = win(frame, N + 120.5, N + 124.0, 14);
  if (o1 <= 0) return null;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 540, height: 460, background: 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(0,0,0,0.42), rgba(0,0,0,0))', opacity: o1}} />
      <div style={{position: 'absolute', left: 80, right: 80, top: 640, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 50, lineHeight: 1.35, color: '#fff6e4', textShadow: SHADOW, opacity: o1}}>
        Sabar bukan hanya menahan diri.
      </div>
      <div style={{position: 'absolute', left: 80, right: 80, top: 790, textAlign: 'center', fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 54, lineHeight: 1.3, color: GOLD, textShadow: SHADOW, opacity: o2}}>
        Sabar adalah menjaga ilmu ketika dunia melarang.
      </div>
    </AbsoluteFill>
  );
};
const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, N + 124.1, END_FROM, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 760, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 50%, rgba(0,0,0,0.72))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{fontFamily: 'Amiri Quran', fontSize: 68, lineHeight: 1.75, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW}}>إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 34, lineHeight: 1.3, color: '#ffffff', textShadow: SHADOW, marginTop: 8, maxWidth: 900}}>
          “Sesungguhnya Kami-lah yang menurunkan Al-Qur’an, dan sesungguhnya Kami benar-benar memeliharanya.”
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 16}}>QS. AL-HIJR [15]: 9</div>
      </div>
    </AbsoluteFill>
  );
};

const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(END_FROM - 1.0), f(END_FROM + 1.2)], [0, 1], cl);
  const k = frame - f(END_FROM);
  const mark = interpolate(k, [4, 22], [0, 1], cl);
  const text = interpolate(k, [16, 32], [0, 1], cl);
  if (frame < f(END_FROM - 1.0)) return null;
  return (
    <AbsoluteFill style={{opacity: o, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 48, color: '#fff6e4', opacity: text, textShadow: SHADOW}}>Ilmu yang dijaga tidak pernah hilang.</div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 760, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 1088, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(N + 0.4), f(N + 1.0), f(END_FROM) - 14, f(END_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 189, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Sejarah&nbsp;<span style={{color: '#ec8a3c'}}>Ulama</span>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- sound
type Bed = {file: string; from: number; to: number; vol: number};
const BEDS: Bed[] = [
  {file: 'bed_wind', from: 0, to: 10.6, vol: 0.22},
  {file: 'bed_dawn', from: 10.6, to: 17.2, vol: 0.18},
  {file: 'bed_night', from: 17.2, to: 29.6, vol: 0.3},
  {file: 'bed_fire', from: 29.6, to: 44.3, vol: 0.42},
  {file: 'bed_night', from: 44.3, to: 54.4, vol: 0.26},
  {file: 'bed_room', from: 54.4, to: 75.0, vol: 0.16},
  {file: 'bed_dawn', from: 75.0, to: 89.6, vol: 0.12},
  {file: 'bed_room', from: 89.6, to: 107.6, vol: 0.14},
  {file: 'bed_river', from: 107.6, to: 127.0, vol: 0.28},
];
const HITS: [string, number, number][] = [
  ['title', 0.2, 0.45], ['heartbeat_slow', 25.0, 0.35], ['fire_whoosh', 30.2, 0.6], ['gust', 39.2, 0.3],
  ['page', 47.6, 0.55], ['dust', 51.4, 0.45], ['door', 75.8, 0.5], ['book_open', 90.7, 0.55], ['page', 95.9, 0.5],
  ['swell', 120.6, 0.28], ['ayat', 127.0, 0.45], ['logo', 136.4, 0.6],
];
const BedAudio: React.FC<{b: Bed}> = ({b}) => {
  const frame = useCurrentFrame();
  const len = f(b.to) - f(b.from);
  const v = interpolate(frame, [0, 12, len - 12, len], [0, b.vol, b.vol, 0], cl);
  return <Audio src={staticFile(`audio/andalus/sfx/${b.file}.wav`)} volume={v} loop />;
};

export const Andalus: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({
    ulama: 'models/andalus/ulama.glb', ibu: 'models/andalus/ibu.glb', cucu: 'models/andalus/cucu.glb',
    a: 'models/andalus/anak_a.glb', b: 'models/andalus/anak_b.glb', c: 'models/andalus/anak_c.glb',
  });
  const s = useCurrentFrame() / FPS;
  const place = SHOTS[shotIndex(s)].place;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.05, far: 900, position: [0, 1.4, 4.4]}}>
        <Director />
        <AndalusSet place={place} s={s} fontsReady={fontsReady} />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <Character asset={chars.ulama} clips={ULAMA_CLIPS} path={ULAMA_PATH} face={ULAMA_FACE} holds={ULAMA_HOLDS} speech={ULAMA_SPEECH} visible={ON('ulama', s) && place !== 'kitchen' && place !== 'attic'} blinkSeed={2} />
            <Character asset={chars.ibu} clips={IBU_CLIPS} path={IBU_PATH} face={IBU_FACE} holds={IBU_HOLDS} visible={ON('ibu', s)} blinkSeed={5} />
            <Character asset={chars.a} clips={KID_A_CLIPS} path={KID_A_PATH} face={KID_FACE} visible={ON('kidA', s)} blinkSeed={9} />
            <Character asset={chars.b} clips={KID_B_CLIPS} path={KID_B_PATH} face={KID_FACE} holds={KID_B_HOLDS} speech={KID_B_SPEECH} visible={ON('kidB', s)} blinkSeed={13} />
            <Character asset={chars.c} clips={KID_C_CLIPS} path={KID_C_PATH} face={KID_FACE} visible={ON('kidC', s)} blinkSeed={17} />
            <Character asset={chars.cucu} clips={CUCU_CLIPS} path={CUCU_PATH} face={CUCU_FACE} holds={CUCU_HOLDS} visible={ON('cucu', s)} blinkSeed={21} />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 150, background: '#000'}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: '#000'}} />
      </AbsoluteFill>
      {fontsReady && (
        <>
          <TitleCard />
          <Labels />
          <Subs />
          <Reflection />
          <AyahCard />
          <Watermark />
          <Closing />
        </>
      )}
      <Sequence from={f(N)} layout="none">
        <Audio src={staticFile('audio/andalus/narasi.wav')} />
      </Sequence>
      {BEDS.map((b, i) => (
        <Sequence key={'b' + i} from={f(b.from)} durationInFrames={f(b.to) - f(b.from)} layout="none">
          <BedAudio b={b} />
        </Sequence>
      ))}
      {HITS.map(([file, t, v], i) => (
        <Sequence key={'h' + i} from={f(t)} layout="none">
          <Audio src={staticFile(`audio/andalus/sfx/${file}.wav`)} volume={v} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
