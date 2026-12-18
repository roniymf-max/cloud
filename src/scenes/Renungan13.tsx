import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, PROP_TEX, useCharacters, ClipKey, PathKey, FaceKey, HoldKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {R13Set, R13Place, Tod, Person, PersonLook, MASJID, WARUNG, FAIR, ROOM, laptopScreen, phoneScreen, folderPage, SetState} from '../components/r13/R13Sets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Renungan #13 "Jalan Keluar Itu Ada" — for those looking for work.
 * The user's narration (198.1 s) from N = 3.0 s. Self-made SFX and a quiet self-composed score (maqam bayati/hijaz colour).
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);
const PI = Math.PI;

const N = 3.0; // narration starts here
const END_FROM = 201.6;
export const DURATION13 = f(209.0);

// ---------------------------------------------------------------- the dawn walk (shared by his path and the cameras)
const DW_T0 = 184.7, DW_X0 = -88, DW_V = 1.22, DW_Z = 13.0;
const dwX = (t: number) => DW_X0 - Math.max(0, t - DW_T0) * DW_V;

// ---------------------------------------------------------------- shots
type V3 = [number, number, number];
type Shot = {from: number; place: R13Place; tod: Tod; p0: V3; p1: V3; l0: V3; l1: V3; fov: number; lin?: boolean};
const SH: Shot[] = [
  // the room at night: the outbox, the silent phone; morning on the bed
  {from: 0, place: 'room', tod: 'night', p0: [1.75, 1.55, 0.95], p1: [1.35, 1.38, 0.15], l0: [0.45, 1.0, -1.6], l1: [0.55, 1.0, -1.55], fov: 38},
  {from: 9.4, place: 'room', tod: 'night', p0: [0.74, 1.0, -1.33], p1: [0.66, 0.97, -1.42], l0: [0.62, 0.89, -1.72], l1: [0.62, 0.89, -1.72], fov: 30},
  {from: 14.5, place: 'room', tod: 'night', p0: [1.06, 1.16, -1.26], p1: [1.02, 1.06, -1.36], l0: [0.98, 0.77, -1.55], l1: [0.98, 0.77, -1.55], fov: 30},
  {from: 18.4, place: 'room', tod: 'morning', p0: [0.75, 1.3, 0.45], p1: [0.45, 1.25, 0.2], l0: [-0.85, 0.95, -0.9], l1: [-0.85, 0.92, -0.9], fov: 36},
  // the town in the morning: everyone on the road, the job-fair queue
  {from: 22.4, place: 'town', tod: 'morning', p0: [-16, 14, -5], p1: [-11, 10.5, -2.5], l0: [12, 1, 8], l1: [14, 1, 8.5], fov: 40},
  {from: 27.6, place: 'town', tod: 'morning', p0: [39.2, 1.6, 14.2], p1: [39.8, 1.55, 14.5], l0: [42.0, 1.4, 15.8], l1: [42.0, 1.4, 15.8], fov: 34},
  {from: 31.0, place: 'town', tod: 'morning', p0: [40.9, 1.32, 14.7], p1: [41.05, 1.3, 14.85], l0: [42.4, 1.25, 15.85], l1: [42.4, 1.2, 15.85], fov: 32},
  // Friday, after the prayer
  {from: 37.0, place: 'town', tod: 'noon', p0: [7, 17, 11], p1: [2.6, 2.1, 1.2], l0: [0, 9, -15], l1: [0, 1.7, -10], fov: 38},
  {from: 42.6, place: 'town', tod: 'noon', p0: [0.6, 1.95, -5.0], p1: [3.0, 1.9, -5.0], l0: [0.3, 1.6, -8.7], l1: [3.3, 1.6, -8.4], fov: 34},
  {from: 47.8, place: 'town', tod: 'noon', p0: [7.6, 1.5, -2.2], p1: [7.1, 1.45, -2.8], l0: [4.2, 0.95, -7.4], l1: [4.2, 0.95, -7.4], fov: 36},
  {from: 56.0, place: 'town', tod: 'noon', p0: [4.36, 1.12, -6.3], p1: [4.32, 1.1, -6.55], l0: [4.2, 1.12, -7.35], l1: [4.2, 1.12, -7.35], fov: 30},
  {from: 60.0, place: 'town', tod: 'noon', p0: [4.58, 1.55, -7.9], p1: [4.52, 1.5, -7.82], l0: [4.2, 0.92, -7.0], l1: [4.2, 0.92, -7.0], fov: 32},
  {from: 65.2, place: 'town', tod: 'noon', p0: [1.5, 1.0, -5.6], p1: [1.8, 1.0, -5.45], l0: [4.2, 0.95, -7.4], l1: [4.2, 0.95, -7.4], fov: 34},
  {from: 67.9, place: 'town', tod: 'noon', p0: [10.5, 1.3, -5.5], p1: [10.0, 1.25, -5.8], l0: [4.0, 1.0, -7.4], l1: [4.0, 1.0, -7.4], fov: 34},
  {from: 71.8, place: 'town', tod: 'noon', p0: [8.0, 0.7, -4.2], p1: [7.4, 0.75, -4.6], l0: [3.4, 2.6, -8.2], l1: [3.4, 2.4, -8.2], fov: 44},
  {from: 76.8, place: 'town', tod: 'noon', p0: [-7, 12, 5], p1: [-5, 13, 4], l0: [2, 0, -5], l1: [2, 0, -5], fov: 40},
  {from: 81.8, place: 'town', tod: 'noon', p0: [0.5, 20, 3.2], p1: [0.5, 30, 6.5], l0: [0, 0, 0.5], l1: [0, 0, 2.0], fov: 44},
  {from: 95.6, place: 'town', tod: 'noon', p0: [6.3, 1.2, -5.5], p1: [6.0, 1.18, -5.85], l0: [4.2, 1.02, -7.3], l1: [4.2, 1.02, -7.3], fov: 34},
  {from: 102.3, place: 'town', tod: 'noon', p0: [4.26, 1.16, -6.15], p1: [4.23, 1.13, -6.42], l0: [4.2, 1.12, -7.3], l1: [4.2, 1.12, -7.3], fov: 32},
  {from: 108.0, place: 'town', tod: 'noon', p0: [-1.2, 1.6, -1.0], p1: [-1.6, 1.6, 0.2], l0: [4.0, 1.0, -7.0], l1: [1.2, 1.2, 0.5], fov: 38},
  {from: 114.0, place: 'town', tod: 'noon', p0: [1.9, 1.7, -3.6], p1: [0.9, 1.65, -0.6], l0: [0.9, 1.3, -0.5], l1: [1.6, 1.2, 3.6], fov: 40},
  // the afternoon: across the street, the warung, the message, the tea
  {from: 118.8, place: 'town', tod: 'afternoon', p0: [-6, 2.2, 10.2], p1: [-4, 2.0, 9.6], l0: [6.6, 1.2, 6.5], l1: [6.6, 1.2, 10.8], fov: 36},
  {from: 124.0, place: 'town', tod: 'afternoon', p0: [4.6, 1.45, 8.8], p1: [5.1, 1.4, 9.5], l0: [7.0, 1.1, 13.2], l1: [7.0, 1.05, 13.2], fov: 36},
  {from: 129.2, place: 'town', tod: 'afternoon', p0: [6.35, 1.8, 13.15], p1: [6.4, 1.77, 13.08], l0: [6.85, 0.98, 12.4], l1: [6.85, 0.98, 12.4], fov: 30},
  {from: 131.9, place: 'town', tod: 'afternoon', p0: [6.98, 1.15, 11.3], p1: [6.95, 1.13, 11.45], l0: [6.9, 1.18, 12.75], l1: [6.9, 1.18, 12.75], fov: 30},
  {from: 136.1, place: 'town', tod: 'afternoon', p0: [5.1, 1.3, 11.3], p1: [5.35, 1.3, 11.55], l0: [7.8, 1.1, 13.0], l1: [7.8, 1.1, 13.0], fov: 36},
  {from: 139.3, place: 'town', tod: 'afternoon', p0: [2.2, 1.6, 6.2], p1: [0.4, 5.5, 2.6], l0: [7.4, 1.3, 13], l1: [7.2, 2.0, 13.5], fov: 40},
  // maghrib: back to the mosque
  {from: 151.6, place: 'town', tod: 'dusk', p0: [6.2, 1.55, -4.8], p1: [6.0, 1.5, -4.2], l0: [0.6, 1.4, 2.5], l1: [3.0, 1.3, -3.0], fov: 38},
  {from: 158.4, place: 'town', tod: 'dusk', p0: [5.7, 1.2, -4.8], p1: [5.4, 1.15, -5.2], l0: [4.2, 1.05, -7.3], l1: [4.2, 1.05, -7.3], fov: 34},
  {from: 164.4, place: 'town', tod: 'dusk', p0: [8.5, 2.0, 3.4], p1: [9.0, 4.6, 5.0], l0: [0, 5, -10], l1: [-2, 8, -12], fov: 42},
  // night: the desk again (fix, learn), the morning: go there, hand it in
  {from: 170.0, place: 'room', tod: 'night', p0: [1.62, 1.25, -1.15], p1: [1.48, 1.2, -0.92], l0: [0.6, 1.05, -1.2], l1: [0.6, 1.05, -1.2], fov: 34},
  {from: 175.3, place: 'room', tod: 'night', p0: [0.74, 1.0, -1.33], p1: [0.68, 0.98, -1.4], l0: [0.62, 0.89, -1.72], l1: [0.62, 0.89, -1.72], fov: 30},
  {from: 177.1, place: 'room', tod: 'night', p0: [1.25, 1.25, -1.9], p1: [1.15, 1.22, -1.86], l0: [0.62, 1.0, -1.0], l1: [0.62, 1.0, -1.0], fov: 40},
  {from: 179.1, place: 'town', tod: 'morning', p0: [32.8, 1.6, 13.0], p1: [34.4, 1.6, 14.0], l0: [37, 1.3, 17.5], l1: [37, 1.3, 17.5], fov: 36},
  {from: 182.1, place: 'town', tod: 'morning', p0: [32.2, 1.55, 16.6], p1: [32.6, 1.5, 16.7], l0: [37, 1.25, 17.2], l1: [37, 1.25, 17.2], fov: 40},
  // a new morning: the road between the fields, toward the light
  {from: 184.7, place: 'town', tod: 'dawn', p0: [dwX(184.7) + 5.2, 1.85, DW_Z + 0.15], p1: [dwX(190.4) + 5.2, 1.85, DW_Z + 0.15], l0: [dwX(184.7) - 14, 1.2, DW_Z + 0.3], l1: [dwX(190.4) - 14, 1.2, DW_Z + 0.3], fov: 36, lin: true},
  {from: 190.4, place: 'town', tod: 'dawn', p0: [dwX(190.4) + 0.6, 1.4, DW_Z + 7.0], p1: [dwX(196.4) + 0.6, 1.4, DW_Z + 7.0], l0: [dwX(190.4), 1.1, DW_Z], l1: [dwX(196.4), 1.1, DW_Z], fov: 36, lin: true},
  {from: 196.4, place: 'town', tod: 'dawn', p0: [dwX(196.4) + 5, 1.8, DW_Z + 0.7], p1: [dwX(196.4) + 11, 9, DW_Z + 1.5], l0: [-150, 2, DW_Z], l1: [-150, 3, DW_Z], fov: 44},
];
const shotIndex = (s: number) => {
  let i = 0;
  while (i < SH.length - 1 && SH[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SH.length - 1 ? SH[i + 1].from : DURATION13 / FPS);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const camAt = (s: number) => {
  const i = shotIndex(s);
  const sh = SH[i];
  const prog = Math.min(1, Math.max(0, (s - sh.from) / (shotEnd(i) - sh.from)));
  const k = sh.lin ? prog : prog * prog * (3 - 2 * prog);
  return {sh, p: mixV(sh.p0, sh.p1, k), l: mixV(sh.l0, sh.l1, k)};
};

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const {sh, p, l} = camAt(s);
  const hand = sh.place === 'room' || sh.fov <= 32 ? 0.006 : 0.012;
  camera.position.set(p[0] + hand * Math.sin(s * 1.1), p[1] + hand * 0.6 * Math.sin(s * 0.8 + 1), p[2] + hand * 0.4 * Math.sin(s * 0.7));
  const look = new THREE.Vector3(l[0], l[1], l[2]);
  camera.lookAt(look);
  camera.userData.look = look;
  if (camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const G = (o: Partial<Grade>): Grade => ({sat: 0.95, shadow: [-0.02, 0.0, 0.04], highlight: [0.06, 0.03, -0.01], contrast: 1.16, lift: 0.0, vignette: 0.7, bloom: 0.35, dof: 0.35, ...o});
const GRADE: Record<Tod, Grade> = {
  night: G({sat: 0.85, shadow: [-0.04, 0.0, 0.08], highlight: [0.08, 0.04, -0.02], contrast: 1.22, vignette: 0.85, bloom: 0.55}),
  morning: G({sat: 1.0, highlight: [0.05, 0.04, 0.0], bloom: 0.3}),
  noon: G({sat: 1.0, shadow: [-0.02, 0.0, 0.03], highlight: [0.04, 0.03, 0.0], contrast: 1.14, bloom: 0.25}),
  afternoon: G({sat: 0.98, shadow: [-0.02, -0.01, 0.04], highlight: [0.06, 0.03, -0.02], contrast: 1.18, bloom: 0.45}),
  dusk: G({sat: 0.95, shadow: [-0.04, 0.0, 0.08], highlight: [0.1, 0.04, -0.02], contrast: 1.22, vignette: 0.85, bloom: 0.6}),
  dawn: G({sat: 1.02, shadow: [-0.03, 0.0, 0.06], highlight: [0.11, 0.06, -0.02], contrast: 1.18, bloom: 0.6}),
};

// ---------------------------------------------------------------- path helper
const at = (t: number) => f(t);
type Stop = [number, number, number, number, number?]; // time, x, z, rotY, y
/** path keys: consecutive stops interpolate (walk); a time in `cuts` jumps there */
const path = (stops: Stop[], cuts: number[] = []): PathKey[] => {
  const out: PathKey[] = [];
  stops.forEach(([t, x, z, r, y], i) => {
    if (cuts.includes(t) && i > 0) {
      const p = stops[i - 1];
      out.push({at: at(t) - 1, x: p[1], z: p[2], rotY: p[3], y: p[4] ?? 0});
    }
    out.push({at: at(t), x, z, rotY: r, y: y ?? 0});
  });
  return out;
};
const F = MASJID.floorY;
const SIT_X = 4.2, SIT_Z = MASJID.edgeZ + 0.28; // on the veranda edge, feet on the courtyard
const BENCH_X = 6.9, BENCH_Z = WARUNG.benchZ - 0.3, WALK_Y = 0.15;
const CHAIR: [number, number] = [ROOM.deskX, ROOM.chairZ + 0.05];

// ---------------------------------------------------------------- the young man
// room (no cap, t-shirt) and town (shirt, black cap) are two builds of the same person
const KAOS_PATH = path(
  [
    [0, CHAIR[0], CHAIR[1], PI], [18.4, CHAIR[0], CHAIR[1], PI],
    [18.4, ROOM.bedX1 + 0.26, -0.9, PI / 2], [22.4, ROOM.bedX1 + 0.26, -0.9, PI / 2],
    [170.0, CHAIR[0], CHAIR[1], PI], [179.1, CHAIR[0], CHAIR[1], PI],
  ],
  [18.4, 170.0]
);
const KAOS_CLIPS: ClipKey[] = [
  {at: 0, clip: 'sit_type', fade: 0},
  {at: at(18.4), clip: 'sit_hunch_phone', fade: 1},
  {at: at(170.0), clip: 'sit_type', fade: 1},
  {at: at(177.1), clip: 'sit_read', fade: 1},
];
const KAOS_HOLDS: HoldKey[] = [{from: at(18.4), to: at(22.4), item: 'phone', hand: 'R'}, {from: at(177.1), to: at(179.1), item: 'book', hand: 'R'}];
const KAOS_FACE: FaceKey[] = [{at: 0, sad: 0.35}, {at: at(18.4), sad: 0.6}, {at: at(170), sad: 0.0, smile: 0.12}];
const KAOS_ON = (s: number) => (s < 22.4) || (s >= 170.0 && s < 179.1);

const P_PATH = path(
  [
    [37.0, 0.0, -12.9, 0, F], [40.2, 0.0, -12.9, 0, F], // inside the door
    [43.4, 0.1, -8.7, 0.15, F], [43.6, 0.1, -8.7, PI / 2, F], [46.6, 3.7, -8.25, PI / 2, F], [47.8, 3.9, -8.2, PI / 2, F], // along the veranda edge
    [47.8, SIT_X, SIT_Z, 0], [108.2, SIT_X, SIT_Z, 0], // sitting at the edge
    [109.1, SIT_X, SIT_Z + 0.15, -0.5], [112.9, 1.8, -2.6, -0.3], [116.2, 0.7, 1.9, 0], [117.0, 0.7, 2.9, PI / 2, WALK_Y], [118.8, 3.0, 3.0, PI / 2, WALK_Y], // out through the gate
    [118.8, 6.6, 3.5, 0, WALK_Y], [119.4, 6.6, 3.9, 0, 0], [125.0, 6.6, 12.1, 0, 0], [125.6, 6.7, 12.5, 0.4, WALK_Y], [126.1, BENCH_X, BENCH_Z, PI, WALK_Y], [139.3, BENCH_X, BENCH_Z, PI, WALK_Y], // across, to the bench
    [151.6, 0.5, 3.4, PI, WALK_Y], [152.4, 0.6, 2.4, PI, 0], [158.4, 3.8, -6.4, PI - 0.4, 0], // back in at maghrib
    [158.4, SIT_X, SIT_Z, 0], [170.0, SIT_X, SIT_Z, 0],
    [179.1, 33.4, 14.9, 0.7, 0.02], [182.1, 36.9, 16.45, 0.1, 0.02], [184.6, 37.0, 16.5, 0, 0.02], // to the registration table
    [DW_T0, DW_X0, DW_Z, -PI / 2, WALK_Y], [209, dwX(209), DW_Z, -PI / 2, WALK_Y],
  ],
  [47.8, 118.8, 151.6, 158.4, 179.1, DW_T0]
).map((k) => (k.at === at(209) ? {...k, lin: true} : k));
const P_CLIPS: ClipKey[] = [
  {at: 0, clip: 'idle', fade: 0},
  {at: at(40.2), clip: 'walk', fade: 8},
  {at: at(47.8), clip: 'sit_idle', fade: 1},
  {at: at(60.0), clip: 'sit_read', fade: 10},
  {at: at(65.0), clip: 'sit_idle', fade: 14},
  {at: at(68.4), clip: 'sit_idle', fade: 16},
  {at: at(95.6), clip: 'sit_idle', fade: 1},
  {at: at(101.0), clip: 'sit_dua_in', fade: 10, loop: false},
  {at: at(102.2), clip: 'sit_dua', fade: 6},
  {at: at(108.2), clip: 'stand_up', fade: 10, loop: false},
  {at: at(109.1), clip: 'walk', fade: 8},
  {at: at(125.6), clip: 'walk', fade: 1},
  {at: at(126.1), clip: 'sit_down', fade: 6, loop: false},
  {at: at(127.0), clip: 'sit_idle', fade: 8},
  {at: at(128.9), clip: 'sit_phone', fade: 10},
  {at: at(131.9), clip: 'sit_phone_still', fade: 1},
  {at: at(136.4), clip: 'sit_look_up', fade: 10},
  {at: at(138.2), clip: 'sit_talk', fade: 10},
  {at: at(139.6), clip: 'sit_idle', fade: 16},
  {at: at(151.6), clip: 'walk', fade: 1},
  {at: at(158.4), clip: 'sit_idle', fade: 1},
  {at: at(159.0), clip: 'sit_dua_in', fade: 10, loop: false},
  {at: at(160.2), clip: 'sit_dua', fade: 6},
  {at: at(179.1), clip: 'walk', fade: 1},
  {at: at(182.1), clip: 'idle', fade: 8},
  {at: at(182.4), clip: 'give', fade: 8, loop: false},
  {at: at(184.0), clip: 'idle', fade: 12},
  {at: at(DW_T0), clip: 'walk', fade: 1},
];
const P_HOLDS: HoldKey[] = [
  {from: at(37.0), to: at(47.8), item: 'folder', hand: 'R'},
  {from: at(47.8), to: at(60.3), item: 'folder', hand: 'R'},
  {from: at(60.3), to: at(64.8), item: 'folder_open', hand: 'R'},
  {from: at(64.8), to: at(101.0), item: 'folder', hand: 'R'},
  {from: at(108.2), to: at(118.8), item: 'folder', hand: 'R'},
  {from: at(118.8), to: at(126.1), item: 'folder', hand: 'L'},
  {from: at(128.9), to: at(136.4), item: 'phone', hand: 'R'},
  {from: at(179.1), to: at(183.2), item: 'folder', hand: 'R'},
];
const P_FACE: FaceKey[] = [
  {at: 0, sad: 0.3}, {at: at(47.8), sad: 0.45}, {at: at(56.0), sad: 0.75}, {at: at(67.9), sad: 0.8}, {at: at(95.6), sad: 0.45}, {at: at(101.0), sad: 0.15},
  {at: at(108.2), sad: 0.25}, {at: at(124.0), sad: 0.35}, {at: at(129.4), sad: 0.2}, {at: at(131.0), sad: 0.0, smile: 0.35}, {at: at(133.5), smile: 0.6},
  {at: at(136.4), smile: 0.45}, {at: at(138.2), smile: 0.7}, {at: at(151.6), smile: 0.3}, {at: at(159.0), smile: 0.2},
  {at: at(179.1), smile: 0.35}, {at: at(182.4), smile: 0.55}, {at: at(DW_T0), smile: 0.45},
];
const P_ON = (s: number) => s >= 37.0 && s < 170.0 || (s >= 179.1 && s < END_FROM);

// ---------------------------------------------------------------- the congregation after Jumat (noon)
type Walker = {who: 'a' | 'b' | 'c'; t0: number; door: number; lane: number; side: 1 | -1; fast?: boolean};
const WALKERS: Walker[] = [
  {who: 'a', t0: 37.2, door: -4.2, lane: -1.6, side: -1},
  {who: 'b', t0: 37.8, door: 4.2, lane: 1.4, side: 1, fast: true},
  {who: 'c', t0: 38.6, door: 0, lane: -0.6, side: 1},
  {who: 'b', t0: 44.0, door: -4.2, lane: -1.0, side: -1},
  {who: 'c', t0: 46.5, door: 4.2, lane: 0.9, side: 1, fast: true},
  {who: 'a', t0: 49.0, door: 0, lane: 0.3, side: -1},
  {who: 'c', t0: 82.0, door: 4.2, lane: 1.2, side: 1},
  {who: 'a', t0: 83.5, door: -4.2, lane: -1.3, side: -1},
];
/** stops for a worshipper: from a door across the veranda, down the steps, to the gate, then along the walk */
const walkerStops = (w: Walker): Stop[] => {
  const v = w.fast ? 1.85 : 1.2;
  const pts: [number, number, number][] = [
    [w.door, -12.9, F], [w.door * 0.4 + w.lane * 0.4, -8.0, F], [w.lane, -6.7, 0], [w.lane * 0.6, 1.6, 0], [w.lane * 0.5, 3.0, WALK_Y], [w.side * 30, 3.0 + (w.side > 0 ? 0.3 : -0.2), WALK_Y],
  ];
  const out: Stop[] = [];
  let t = w.t0;
  pts.forEach((p, i) => {
    if (i > 0) {
      const q = pts[i - 1];
      t += Math.hypot(p[0] - q[0], p[1] - q[1]) / v;
    }
    const nx = i < pts.length - 1 ? pts[i + 1] : [p[0] + w.side, p[1]];
    const r = Math.atan2(nx[0] - p[0], nx[1] - p[1]);
    out.push([t, p[0], p[1], r, p[2]]);
  });
  return out;
};
const walkerPos = (w: Walker, s: number) => {
  const st = walkerStops(w);
  if (s <= st[0][0]) return {x: st[0][1], z: st[0][2], y: st[0][4] ?? 0, r: st[0][3], moving: false};
  for (let i = 1; i < st.length; i++) {
    if (s <= st[i][0]) {
      const a = st[i - 1], b = st[i];
      const k = (s - a[0]) / (b[0] - a[0]);
      return {x: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, y: (a[4] ?? 0) + ((b[4] ?? 0) - (a[4] ?? 0)) * k, r: Math.atan2(b[1] - a[1], b[2] - a[2]), moving: true};
    }
  }
  const e = st[st.length - 1];
  return {x: e[1], z: e[2], y: e[4] ?? 0, r: e[3], moving: false};
};
const walkerKeys = (w: Walker) => {
  const st = walkerStops(w);
  return {
    path: path([[0, st[0][1], st[0][2], st[0][3], st[0][4]], ...st]),
    clips: [{at: 0, clip: 'idle', fade: 0}, {at: at(w.t0), clip: w.fast ? 'walk_fast' : 'walk', fade: 8}, {at: at(st[st.length - 1][0]), clip: 'idle', fade: 8}] as ClipKey[],
  };
};
// background people for the wide shots: same routes, simple figures
const LOOKS: PersonLook[] = [
  {shirt: '#e8e2d4', pants: '#3a3630', skin: '#b07c56', cap: '#1b1a1f'},
  {shirt: '#6a8aa0', pants: '#2c2c32', skin: '#a8714d', cap: '#ece3cf'},
  {shirt: '#d8c8a0', pants: '#4a4236', skin: '#c08a62', cap: '#1b1a1f'},
  {shirt: '#5a6a4a', pants: '#2e3028', skin: '#b8825a', cap: '#ece3cf'},
  {shirt: '#f0ece2', pants: '#3a3a40', skin: '#a46e4a', cap: '#1b1a1f'},
  {shirt: '#8a4a3a', pants: '#2a2a2a', skin: '#b07c56'},
  {shirt: '#3a4a6a', pants: '#3a3d46', skin: '#c49470', cap: '#1b1a1f'},
  {shirt: '#c9d3d8', pants: '#2c3140', skin: '#b08060', cap: '#ece3cf'},
];
const CROWD: (Walker & {look: number})[] = Array.from({length: 34}).map((_, i) => {
  const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {who: 'a', t0: 36.6 + i * 1.55 + r(1) * 1.2, door: [-4.2, 0, 4.2][i % 3] + (r(2) - 0.5) * 0.8, lane: (r(3) - 0.5) * 4.6, side: r(4) < 0.5 ? -1 : 1, fast: r(5) < 0.3, look: i % LOOKS.length};
});

// the queue at the job fair (morning): standing figures with folders, two of them real people
const QUEUE: [number, number, number][] = Array.from({length: 16}).map((_, i) => [39.4 + i * 0.72 + (i % 3) * 0.05, 15.75 + Math.sin(i * 1.7) * 0.08, -PI / 2 + Math.sin(i * 2.3) * 0.25]);
// morning walkers on both walks
const MORNING: {x0: number; z: number; v: number; look: number; folder: boolean}[] = Array.from({length: 26}).map((_, i) => ({
  x0: -30 + ((i * 37) % 90), z: i % 2 ? 3.0 : 13.0, v: (i % 3 === 0 ? 1.6 : 1.2) * (i % 4 < 2 ? 1 : -1), look: i % LOOKS.length, folder: i % 3 !== 1,
}));
// maghrib: a few people going in
const DUSK_IN: {t0: number; x: number; look: number}[] = Array.from({length: 7}).map((_, i) => ({t0: 150.5 + i * 1.6, x: (i % 2 ? 1 : -1) * (0.4 + (i % 3) * 0.5), look: (i * 3) % LOOKS.length}));

// ---------------------------------------------------------------- the warung owner, the clerk at the fair
const PAK_PATH = path(
  [
    [118.8, 7.3, 14.85, PI], [135.4, 7.3, 14.85, PI],
    [135.4, 10.3, 13.25, -PI / 2], [136.5, 9.35, 12.62, -PI / 2 - 0.35, WALK_Y], [139.3, 9.35, 12.62, -PI / 2 - 0.35, WALK_Y],
    [139.3, 8.6, 14.85, PI], [151.6, 8.6, 14.85, PI],
  ],
  [135.4, 139.3]
);
const PAK_CLIPS: ClipKey[] = [
  {at: 0, clip: 'arrange', fade: 0},
  {at: at(135.4), clip: 'walk', fade: 1},
  {at: at(136.5), clip: 'give', fade: 8, loop: false},
  {at: at(138.0), clip: 'nod', fade: 10, loop: false},
  {at: at(139.3), clip: 'arrange', fade: 1},
];
const PAK_HOLDS: HoldKey[] = [{from: at(135.4), to: at(137.3), item: 'glass', hand: 'R'}];
const PAK_FACE: FaceKey[] = [{at: 0, smile: 0.5}];
const CLERK_PATH = path([[0, 37.0, 17.95, PI], [209, 37.0, 17.95, PI]]);
const CLERK_CLIPS: ClipKey[] = [{at: 0, clip: 'idle', fade: 0}, {at: at(182.9), clip: 'receive', fade: 8, loop: false}, {at: at(184.2), clip: 'nod', fade: 10, loop: false}];
const CLERK_HOLDS: HoldKey[] = [{from: at(183.2), to: at(209), item: 'folder', hand: 'L'}];
// two in the queue (morning)
const QB_PATH = path([[0, 41.6, 15.7, -PI / 2 - 0.2], [209, 41.6, 15.7, -PI / 2 - 0.2]]);
const QC_PATH = path([[0, 42.4, 15.85, -PI / 2 + 0.25], [209, 42.4, 15.85, -PI / 2 + 0.25]]);

// ---------------------------------------------------------------- overlays
const LINES: [number, number, string][] = [
  [0.0, 6.6, 'Ada masa dalam hidup ketika kita sudah berusaha sekuat tenaga, tapi hasilnya belum juga terlihat.'],
  [7.4, 11.5, 'Lamaran sudah dikirim. Pesan sudah dibalas seadanya.'],
  [12.3, 14.9, 'Telepon belum juga berdering.'],
  [15.0, 18.5, 'Dan setiap pagi, harapan itu kembali diuji.'],
  [19.4, 24.6, 'Kalau kamu sedang berada di titik itu, ketahuilah bahwa kamu tidak sendirian.'],
  [25.3, 30.1, 'Banyak orang sedang berjalan di jalan yang sama, membawa berkas yang sama,'],
  [30.2, 33.7, 'dan menyimpan doa yang sama di dalam dada.'],
  [34.5, 39.5, 'Pagi itu, setelah salat Jumat, seorang pemuda keluar dari masjid.'],
  [40.2, 44.6, 'Di tangannya ada map berisi berkas lamaran yang sudah ia rapikan berkali-kali.'],
  [45.3, 49.7, 'Ia duduk di tangga pelataran, memandang jamaah yang berlalu-lalang.'],
  [49.9, 52.9, 'Sebagian tampak tenang, sebagian lagi tergesa.'],
  [53.5, 56.6, 'Dalam hati ia bertanya, “Kapan giliranku?”'],
  [57.3, 62.3, 'Ia membuka map itu, membaca sekali lagi daftar lowongan yang sudah ia tandai.'],
  [62.4, 64.4, 'Lalu ia menutupnya pelan-pelan.'],
  [64.9, 68.2, 'Ada rasa lelah yang tidak pernah ia ceritakan kepada siapa pun.'],
  [68.9, 73.4, 'Di saat seperti itu, sering kali kita merasa usaha kita sia-sia.'],
  [73.8, 78.3, 'Padahal Allah tidak pernah menyuruh hamba-Nya diam dan menunggu tanpa bergerak.'],
  [79.0, 81.6, 'Dalam surah Al-Jumu‘ah, Allah berfirman:'],
  [92.7, 95.4, 'Ayat ini mengajarkan dua hal yang berjalan bersama.'],
  [96.0, 99.3, 'Ada usaha yang harus kita lakukan dengan sungguh-sungguh,'],
  [99.4, 102.0, 'dan ada zikir yang menjaga hati tetap lurus.'],
  [102.6, 104.4, 'Keduanya tidak boleh dipisahkan.'],
  [105.1, 106.3, 'Pemuda itu berdiri.'],
  [106.7, 111.0, 'Ia menarik napas panjang, lalu melangkah melewati gerbang masjid.'],
  [111.5, 115.7, 'Mungkin langkahnya belum yakin sepenuhnya, tapi ia tetap melangkah.'],
  [116.3, 120.7, 'Kadang kita mengira jawaban akan datang dengan cara yang kita bayangkan.'],
  [121.2, 125.6, 'Padahal Allah sering membuka pintu dari arah yang tidak pernah kita duga.'],
  [126.2, 128.2, 'Sebuah kabar dari teman lama.'],
  [128.8, 132.3, 'Sebuah kesempatan kecil yang ternyata menjadi awal yang baru.'],
  [133.1, 135.7, 'Sebuah kebaikan yang datang tanpa diminta.'],
  [136.3, 138.4, 'Allah juga berfirman dalam surah At-Talaq:'],
  [148.7, 150.7, 'Perhatikan kata-kata itu baik-baik.'],
  [151.1, 154.8, 'Jalan keluar itu dijanjikan bagi orang yang bertakwa.'],
  [155.4, 160.9, 'Bukan bagi orang yang sempurna, dan bukan bagi orang yang tidak pernah punya masalah.'],
  [161.5, 166.4, 'Tapi bagi orang yang terus menjaga hatinya kepada Allah, di tengah kesulitan apa pun.'],
  [167.1, 171.9, 'Jadi, untukmu yang sedang menunggu, lanjutkan langkahmu.'],
  [172.4, 173.8, 'Perbaiki lamaranmu.'],
  [174.2, 175.6, 'Pelajari hal-hal baru.'],
  [176.1, 178.4, 'Datangi tempat yang perlu didatangi.'],
  [179.1, 181.1, 'Lakukan semua yang bisa kamu lakukan.'],
  [181.7, 185.9, 'Setelah itu, serahkan hasilnya kepada Allah dengan hati yang lapang.'],
  [186.6, 188.1, 'Jalan keluar itu ada.'],
  [188.6, 190.0, 'Kadang datangnya pelan,'],
  [190.4, 193.1, 'kadang datangnya dari arah yang tidak kita kira.'],
  [193.5, 198.3, 'Yang penting, jangan berhenti bergerak dan jangan berhenti berharap kepada-Nya.'],
];
const Subs: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS - N;
  const l = LINES.find(([a, b]) => s >= a && s < b);
  if (!l) return null;
  const [a, b, text] = l;
  const o = interpolate(frame, [f(a + N), f(a + N) + 6, f(b + N) - 6, f(b + N)], [0, 1, 1, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 150, height: 420, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5))'}} />
      <div style={{position: 'absolute', left: 70, right: 70, bottom: 232, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 38, lineHeight: 1.35, color: '#fff6e4', textShadow: SHADOW}}>{text}</div>
    </AbsoluteFill>
  );
};

const LABELS: [number, number, string][] = [
  [22.8, 26.8, 'PAGI'],
  [37.4, 41.6, 'JUMAT, SELEPAS SALAT'],
  [119.2, 123.2, 'SORE'],
  [151.9, 155.9, 'MAGRIB'],
  [185.0, 189.0, 'PAGI YANG BARU'],
];
const Labels: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const l = LABELS.find(([a, b]) => s >= a && s < b);
  if (!l) return null;
  const [a, b, text] = l;
  const o = win(frame, a, b, 14);
  const rise = interpolate(frame, [f(a), f(a) + 20], [14, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 70, top: 330 + rise}}>
        <div style={{width: 60, height: 3, background: GOLD, marginBottom: 16}} />
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: '#f4ead6', textShadow: SHADOW}}>{text}</div>
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, N + 0.6, 14);
  if (o <= 0) return null;
  const rise = interpolate(frame, [0, f(N)], [10, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 560 + rise, background: 'rgba(3,5,10,0.0)'}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>RENUNGAN</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 84, letterSpacing: 1, color: '#fff6e4', textShadow: SHADOW, marginTop: 14}}>Jalan Keluar Itu Ada</div>
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 36, color: '#ffe6c4', textShadow: SHADOW, marginTop: 12}}>Untukmu yang sedang mencari kerja</div>
    </AbsoluteFill>
  );
};

const AYAT: {from: number; to: number; ar: string; id: string; ref: string}[] = [
  {
    from: N + 79.3, to: N + 92.6,
    ar: 'فَإِذَا قُضِيَتِ الصَّلَاةُ فَانْتَشِرُوا فِي الْأَرْضِ وَابْتَغُوا مِنْ فَضْلِ اللَّهِ وَاذْكُرُوا اللَّهَ كَثِيرًا لَعَلَّكُمْ تُفْلِحُونَ',
    id: '“Apabila salat telah ditunaikan, maka bertebaranlah kamu di bumi, carilah karunia Allah, dan ingatlah Allah banyak-banyak supaya kamu beruntung.”',
    ref: 'QS. AL-JUMU‘AH [62]: 10',
  },
  {
    from: N + 136.6, to: N + 148.3,
    ar: 'وَمَنْ يَتَّقِ اللَّهَ يَجْعَلْ لَهُ مَخْرَجًا ۝ وَيَرْزُقْهُ مِنْ حَيْثُ لَا يَحْتَسِبُ',
    id: '“Barangsiapa bertakwa kepada Allah, niscaya Dia mengadakan baginya jalan keluar, dan memberinya rezeki dari arah yang tidak disangka-sangkanya.”',
    ref: 'QS. AT-TALAQ [65]: 2–3',
  },
];
const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const a = AYAT.find((x) => s >= x.from && s < x.to);
  if (!a) return null;
  const o = win(frame, a.from, a.to, 16);
  const ar = interpolate(frame, [f(a.from) + 4, f(a.from) + 26], [0, 1], cl);
  const tr = interpolate(frame, [f(a.from) + 22, f(a.from) + 44], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 150, height: 900, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 45%, rgba(0,0,0,0.72))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 220, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{width: 70, height: 2, background: GOLD, marginBottom: 22, opacity: ar}} />
        <div style={{fontFamily: 'Amiri Quran', fontSize: 60, lineHeight: 1.8, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW, opacity: ar}}>{a.ar}</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 33, lineHeight: 1.32, color: '#ffffff', textShadow: SHADOW, marginTop: 10, maxWidth: 920, opacity: tr}}>{a.id}</div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 16, opacity: tr}}>{a.ref}</div>
      </div>
    </AbsoluteFill>
  );
};

const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(END_FROM - 1.0), f(END_FROM + 1.2)], [0, 1], cl);
  const k = frame - f(END_FROM);
  const line = interpolate(k, [0, 20], [0, 1], cl);
  const mark = interpolate(k, [24, 44], [0, 1], cl);
  const text = interpolate(k, [36, 54], [0, 1], cl);
  if (frame < f(END_FROM - 1.0)) return null;
  return (
    <AbsoluteFill style={{opacity: o, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 600, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 52, color: '#fff6e4', opacity: line, textShadow: SHADOW}}>Jalan keluar itu ada.</div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 740, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 1068, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(N + 0.6), f(N + 1.2), f(END_FROM) - 14, f(END_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 189, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Renungan&nbsp;<span style={{color: '#ec8a3c'}}>Islami</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 180, width: 64, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the 3D content of one frame
const World: React.FC<{s: number; fontsReady: boolean}> = ({s, fontsReady}) => {
  const chars = useCharacters({
    kaos: 'models/r13/pemuda_k.glb', p: 'models/r13/pemuda.glb', a: 'models/r13/jamaah_a.glb', b: 'models/r13/jamaah_b.glb', c: 'models/r13/jamaah_c.glb', pak: 'models/r13/pak_warung.glb',
  });
  const screens = useMemo(() => (fontsReady ? {laptop: laptopScreen(), phone: phoneScreen(), page: folderPage()} : null), [fontsReady]);
  if (screens) PROP_TEX.folderPage = screens.page;
  const {sh, l} = camAt(s);
  const place = sh.place, tod = sh.tod;
  // screens
  if (screens) {
    if (s < 170) screens.laptop.draw(Math.min(1, Math.max(0, (s - 10.2) / 2.2)));
    else screens.laptop.draw(2 + Math.min(1, Math.max(0, (s - 175.5) / 1.6)));
    screens.phone.draw(s < 120 ? 0 : 1 + Math.min(1, Math.max(0, (s - 129.6) / 0.5)));
  }
  const phoneLit = s >= 15.3 && s < 18.4 ? interpolate(s, [15.3, 15.5, 17.6, 18.2], [0, 1, 1, 0.15], cl) : 0;
  const st: SetState = {
    focus: place === 'room' ? [0, 0, 0] : [l[0], 0, l[2]],
    dayK: tod === 'morning' ? 1 : 0,
    laptop: screens?.laptop,
    phone: screens?.phone,
    phoneLit,
    tea: s >= 137.3,
    pigeonsFly: 78.2,
  };
  const town = place === 'town';
  const noon = town && tod === 'noon';
  const morning = town && tod === 'morning';
  const fairShot = morning && s >= 27.6;
  const vis = (on: boolean) => on;
  return (
    <>
      <R13Set place={place} tod={tod} s={s} st={st} />
      <PostFX grade={GRADE[tod]} />
      {/* simple background people */}
      {noon && CROWD.map((w, i) => {
        const q = walkerPos(w, s);
        if (s < w.t0 - 0.01 || (!q.moving && s > w.t0 + 1)) return null;
        return <Person key={'cr' + i} p={[q.x, q.y, q.z]} rotY={q.r} look={LOOKS[w.look]} walk={q.moving ? s * (w.fast ? 1.4 : 1) + i : -1} sway={s + i} />;
      })}
      {morning && !fairShot && MORNING.map((m, i) => {
        const x = ((m.x0 + s * m.v + 90) % 120 + 120) % 120 - 60;
        return <Person key={'mo' + i} p={[x, 0.15, m.z + (i % 3) * 0.3]} rotY={m.v > 0 ? PI / 2 : -PI / 2} look={{...LOOKS[m.look], folder: m.folder}} walk={s * Math.abs(m.v) * 0.85 + i} sway={s + i} />;
      })}
      {morning && QUEUE.map(([x, z, r], i) => (i <= 5 ? null : <Person key={'q' + i} p={[x, 0.02, z]} rotY={r} look={{...LOOKS[(i * 5) % LOOKS.length], folder: true, h: 1.6 + (i % 4) * 0.04}} sway={s * 0.8 + i * 1.7} />))}
      {town && tod === 'dusk' && DUSK_IN.map((d, i) => {
        const k = Math.max(0, s - d.t0);
        const z = 3.4 - k * 1.25;
        if (z < -7.5) return null;
        return <Person key={'dk' + i} p={[d.x + Math.sin(i) * 1.2, z > 2.2 ? 0.15 : 0, z]} rotY={PI} look={LOOKS[d.look]} walk={k > 0 ? s + i : -1} sway={s + i} />;
      })}
      {fontsReady && chars && (
        <>
          <Character asset={chars.kaos} clips={KAOS_CLIPS} path={KAOS_PATH} face={KAOS_FACE} holds={KAOS_HOLDS} phoneTex={screens?.phone.tex} visible={vis(place === 'room' && KAOS_ON(s))} blinkSeed={3} />
          <Character asset={chars.p} clips={P_CLIPS} path={P_PATH} face={P_FACE} holds={P_HOLDS} phoneTex={screens?.phone.tex} visible={vis(town && P_ON(s))} blinkSeed={7} />
          {WALKERS.map((w, i) => {
            const k = walkerKeys(w);
            return <Character key={'w' + i} asset={chars[w.who]} clips={k.clips} path={k.path} face={[{at: 0, smile: 0.2}]} visible={noon && s >= w.t0 - 0.2} blinkSeed={11 + i} />;
          })}
          <Character asset={chars.pak} clips={PAK_CLIPS} path={PAK_PATH} face={PAK_FACE} holds={PAK_HOLDS} visible={town && tod === 'afternoon'} blinkSeed={23} />
          <Character asset={chars.a} clips={CLERK_CLIPS} path={CLERK_PATH} face={[{at: 0, smile: 0.35}]} holds={CLERK_HOLDS} visible={morning && s > 170} blinkSeed={29} />
          <Character asset={chars.b} clips={[{at: 0, clip: 'idle', fade: 0}]} path={QB_PATH} face={[{at: 0, sad: 0.3}]} holds={[{from: 0, to: at(209), item: 'folder', hand: 'R'}]} visible={morning} blinkSeed={31} />
          <Character asset={chars.c} clips={[{at: 0, clip: 'stand_read', fade: 0}]} path={QC_PATH} face={[{at: 0, sad: 0.2}]} holds={[{from: 0, to: at(209), item: 'folder_open', hand: 'R'}]} visible={morning} blinkSeed={37} />
          <DrawOnMount />
        </>
      )}
    </>
  );
};

// ---------------------------------------------------------------- sound
type Bed = {file: string; from: number; to: number; vol: number};
const BEDS: Bed[] = [
  {file: 'bed_room_night', from: 0, to: 18.4, vol: 0.32},
  {file: 'bed_room_morning', from: 18.4, to: 22.4, vol: 0.3},
  {file: 'bed_town_morning', from: 22.4, to: 37.0, vol: 0.34},
  {file: 'bed_crowd', from: 27.6, to: 37.0, vol: 0.22},
  {file: 'bed_masjid_noon', from: 37.0, to: 118.8, vol: 0.3},
  {file: 'bed_crowd', from: 37.0, to: 60.0, vol: 0.16},
  {file: 'bed_street_afternoon', from: 118.8, to: 151.6, vol: 0.3},
  {file: 'bed_dusk', from: 151.6, to: 170.0, vol: 0.3},
  {file: 'bed_room_night', from: 170.0, to: 179.1, vol: 0.28},
  {file: 'bed_town_morning', from: 179.1, to: 184.7, vol: 0.3},
  {file: 'bed_crowd', from: 179.1, to: 184.7, vol: 0.18},
  {file: 'bed_dawn_fields', from: 184.7, to: 203.0, vol: 0.34},
];
const HITS: [string, number, number][] = [
  ['title', 0.2, 0.42],
  ['keys', 1.2, 0.25], ['keys', 5.0, 0.2], ['click', 10.6, 0.45], ['send', 11.2, 0.4], ['clock', 14.5, 0.32], ['tap_screen', 15.2, 0.35], ['drop_low', 18.0, 0.3],
  ['birds_morning', 18.5, 0.3], ['moto_pass', 23.6, 0.4], ['moto_pass', 29.8, 0.3], ['paper_handle', 32.4, 0.35],
  ['door_wood', 40.0, 0.3], ['steps_tile', 40.4, 0.32], ['steps_tile', 44.0, 0.3], ['sit_cloth', 47.9, 0.3],
  ['heartbeat', 56.2, 0.32], ['folder_open', 60.2, 0.5], ['page_turn', 61.4, 0.38], ['folder_close', 64.0, 0.5],
  ['breath_wind', 67.9, 0.3], ['flutter', 78.3, 0.55], ['swell_soft', 80.6, 0.32], ['ayat', 82.3, 0.4], ['crowd_disperse', 83.0, 0.32],
  ['moto_pass', 90.0, 0.25], ['sit_cloth', 101.0, 0.25], ['stand_cloth', 108.2, 0.3], ['steps_tile', 109.2, 0.28], ['gate_creak', 115.8, 0.28],
  ['moto_pass', 116.5, 0.4], ['car_pass', 121.0, 0.3], ['sit_bench', 126.3, 0.35], ['phone_ping', 129.5, 0.5], ['glass_set', 137.2, 0.55], ['spoon', 137.7, 0.3],
  ['swell_soft', 138.0, 0.3], ['ayat', 139.5, 0.4], ['birds_dusk', 152.0, 0.3], ['lamp_hum', 158.6, 0.2],
  ['keys', 170.4, 0.3], ['keys', 172.6, 0.3], ['keys_fast', 175.4, 0.35], ['page_turn', 177.3, 0.4], ['steps_paving', 179.3, 0.3], ['paper_handle', 182.6, 0.4],
  ['rise_dawn', 183.6, 0.36], ['birds_dawn', 185.0, 0.32], ['swell_soft', 196.0, 0.3], ['logo', END_FROM + 0.8, 0.55],
];
const BED_MIX = 0.5, HIT_MIX = 0.72;
const BedAudio: React.FC<{b: Bed}> = ({b}) => {
  const frame = useCurrentFrame();
  const len = f(b.to) - f(b.from);
  const v = interpolate(frame, [0, 14, len - 14, len], [0, b.vol, b.vol, 0], cl) * BED_MIX;
  return <Audio src={staticFile(`audio/r13/sfx/${b.file}.wav`)} volume={v} loop />;
};

export const Renungan13: React.FC = () => {
  const fontsReady = useFonts();
  const s = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.03, far: 900, position: [0, 1.4, 4.4]}}>
        <Director />
        <World s={s} fontsReady={fontsReady} />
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
          <AyahCard />
          <Watermark />
          <Closing />
        </>
      )}
      <Sequence from={f(N)} layout="none">
        <Audio src={staticFile('audio/r13/narasi.wav')} />
      </Sequence>
      <Audio src={staticFile('audio/r13/score.wav')} volume={0.4} />
      {BEDS.map((b, i) => (
        <Sequence key={'b' + i} from={f(b.from)} durationInFrames={f(b.to) - f(b.from)} layout="none">
          <BedAudio b={b} />
        </Sequence>
      ))}
      {HITS.map(([file, t, v], i) => (
        <Sequence key={'h' + i} from={f(t)} layout="none">
          <Audio src={staticFile(`audio/r13/sfx/${file}.wav`)} volume={['title', 'logo', 'ayat'].includes(file) ? v : v * HIT_MIX} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
