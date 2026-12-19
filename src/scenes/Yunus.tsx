import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Img, Sequence, getInputProps, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey, HoldKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {YunusSet, YPlace, YTod, YState, shipPose, QUAY_CARGO, QUAY_BOLLARDS} from '../components/yunus/YunusSets';
import {Robe, RobePose, LOOKS} from '../components/yunus/Robe';
import {CITY, cityObstacles, Obstacle} from '../components/yunus/City';
import {SHIP} from '../components/yunus/Ship';
import {HOME, homePhoneTex} from '../components/yunus/Home';
import {canvasTex, prng} from '../components/yunus/kit';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Sejarah Islam — Nabi Yunus ‘alaihissalām: doa dari perut ikan.
 * The user's narration (225 s) from N = 3.0 s. The prophet himself is never shown: his presence is the camera
 * (point-of-view shots), footprints, an empty shade. Self-made SFX and a self-composed score.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);
const PI = Math.PI;
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const N = 3.0;
const END_FROM = 228.6;
export const DURATION_YUNUS = f(236.0);
const F = HOME.floor;
const D = SHIP.deck;

// ---------------------------------------------------------------- shots
type V3 = [number, number, number];
type Shot = {from: number; place: YPlace; tod: YTod; p0: V3; p1: V3; l0: V3; l1: V3; fov: number; lin?: boolean; frame?: 'ship'; roll?: number};
const SH: Shot[] = [
  // ---- Ninawa, golden afternoon
  {from: 0, place: 'city', tod: 'gold', p0: [-70, 58, -150], p1: [-38, 34, -96], l0: [0, 4, -4], l1: [0, 6, 6], fov: 40},
  {from: 10.9, place: 'city', tod: 'gold', p0: [0.6, 1.75, 13.6], p1: [0.3, 1.7, 12.4], l0: [-0.4, 1.3, 4], l1: [-0.6, 1.3, 3.5], fov: 40},
  {from: 14.2, place: 'city', tod: 'gold', p0: [3.2, 1.6, 6.8], p1: [2.2, 1.5, 5.2], l0: [0, 4.2, CITY.idolZ], l1: [0, 4.8, CITY.idolZ], fov: 40},
  {from: 18.1, place: 'city', tod: 'clear', p0: [14, 2.2, 98], p1: [9, 5.5, 84], l0: [0, 14, 0], l1: [0, 20, -8], fov: 44},
  {from: 24.2, place: 'city', tod: 'gold', p0: [0.3, 1.72, 8.2], p1: [0.1, 1.72, 7.4], l0: [0, 1.55, -2], l1: [0, 1.55, -2], fov: 40},
  {from: 31.9, place: 'city', tod: 'gold', p0: [0.4, 1.72, 6.0], p1: [0.2, 1.72, 5.6], l0: [0, 1.6, 2.2], l1: [0, 1.55, 1.0], fov: 38},
  {from: 38.6, place: 'city', tod: 'dusk', p0: [16, 10.5, 37], p1: [10, 10.8, 38], l0: [-6, 4, -30], l1: [-4, 5, -40], fov: 42},
  {from: 42.6, place: 'city', tod: 'dusk', p0: [1.6, 1.3, 68], p1: [1.2, 1.15, 64], l0: [0, 3.0, 34], l1: [0, 1.4, 40], fov: 36},
  // ---- the signs of punishment, the repentance
  {from: 50.2, place: 'city', tod: 'doom', p0: [-20, 14, 112], p1: [-16, 16, 100], l0: [0, 12, 0], l1: [0, 14, 0], fov: 42},
  {from: 54.5, place: 'city', tod: 'doom', p0: [2.4, 1.45, 5.2], p1: [1.8, 1.38, 4.6], l0: [-0.4, 2.1, -1], l1: [-0.6, 2.4, -1], fov: 38},
  {from: 57.4, place: 'city', tod: 'doom', p0: [7, 3.2, 66.5], p1: [5, 2.6, 64], l0: [0, 1.0, 56], l1: [0, 1.1, 55], fov: 40},
  {from: 62.2, place: 'city', tod: 'clear', p0: [4.5, 1.0, 64.5], p1: [4.0, 1.3, 63.5], l0: [-1, 3, 52], l1: [-2, 6, 50], fov: 46},
  {from: 65.2, place: 'city', tod: 'clear', p0: [6, 2.4, 82], p1: [3, 4.6, 74], l0: [0, 2.5, 50], l1: [0, 4, 36], fov: 40},
  // ---- the ship
  {from: 72.1, place: 'harbor', tod: 'evening', p0: [-17.5, 2.95, 6.8], p1: [-13, 2.85, 5.0], l0: [-4, 2.6, -2.5], l1: [-3, 2.8, -3], fov: 40},
  {from: 77.0, place: 'storm', tod: 'storm', p0: [26, 7, -18], p1: [20, 4.5, -12], l0: [0, 3, 0], l1: [0, 2.5, 1], fov: 40},
  {from: 81.7, place: 'storm', tod: 'storm', frame: 'ship', p0: [2.6, D + 1.7, 0.4], p1: [2.2, D + 1.6, -0.2], l0: [0, D + 0.95, -2.4], l1: [0, D + 0.95, -2.5], fov: 38},
  {from: 87.3, place: 'storm', tod: 'storm', frame: 'ship', p0: [0.1, D + 1.62, -0.55], p1: [0.1, D + 1.58, -0.8], l0: [0, D + 1.35, -2.6], l1: [0, D + 1.3, -2.6], fov: 42},
  {from: 90.2, place: 'storm', tod: 'storm', frame: 'ship', p0: [0.6, D + 1.65, -0.9], p1: [1.6, D + 1.4, -0.6], l0: [3.0, D + 0.6, -0.6], l1: [4.5, -0.5, -0.4], fov: 44},
  {from: 91.6, place: 'deep', tod: 'deep', p0: [0, -3, 1], p1: [0, -6, 2], l0: [0, -30, -20], l1: [0, -14, -6], fov: 48},
  // ---- the three darknesses, the prayer
  {from: 94.8, place: 'belly', tod: 'belly', p0: [0, 0.4, 3.0], p1: [0, 0.4, 1.6], l0: [0, 0.3, -6], l1: [0, 0.3, -6], fov: 40},
  {from: 99.7, place: 'storm', tod: 'storm', p0: [0, 6, 40], p1: [-6, 6.5, 36], l0: [0, 12, -200], l1: [-20, 10, -200], fov: 44},
  {from: 101.3, place: 'deep', tod: 'deep', p0: [8, -22, 12], p1: [6, -23, 9], l0: [-6, -24, -4], l1: [-4, -24, -4], fov: 44},
  {from: 102.8, place: 'belly', tod: 'belly', p0: [0, 0.5, 2.4], p1: [0, 0.45, 1.4], l0: [0, 0.4, -6], l1: [0, 0.4, -6], fov: 40},
  {from: 110.4, place: 'belly', tod: 'belly', p0: [0, 0.45, 1.4], p1: [0, 0.5, 0.6], l0: [0, 0.6, -4], l1: [0, 0.7, -4], fov: 40},
  {from: 124.2, place: 'deep', tod: 'deep', p0: [-20, -18, 6], p1: [-14, -17, -6], l0: [0, -20, 2], l1: [0, -19, -8], fov: 40},
  {from: 134.3, place: 'deep', tod: 'deep', p0: [6, -30, 14], p1: [4, -26, 8], l0: [0, -4, -10], l1: [0, -2, -16], fov: 46},
  {from: 143.0, place: 'shore', tod: 'dawn', p0: [-30, 2.6, -46], p1: [-22, 2.2, -36], l0: [0, 0, -28], l1: [0, 0, -18], fov: 38},
  // ---- the shore, the gourd
  {from: 152.2, place: 'shore', tod: 'dawn', p0: [16, 2.4, 16], p1: [12, 2.1, 13.5], l0: [0, -0.2, 1], l1: [0.5, 0, 3], fov: 40},
  {from: 157.8, place: 'shore', tod: 'dawn', p0: [4.8, 1.0, 12.8], p1: [4.0, 0.95, 12.0], l0: [1.2, 0.95, 8.6], l1: [1.2, 1.05, 8.6], fov: 36},
  // ---- back to Ninawa
  {from: 162.7, place: 'city', tod: 'morning', p0: [0, 1.72, 98], p1: [0, 1.72, 84], l0: [0, 6, 34], l1: [0, 5, 34], fov: 40, lin: true},
  {from: 169.3, place: 'city', tod: 'morning', p0: [0.1, 1.72, 51.6], p1: [0.05, 1.72, 50.0], l0: [0, 1.55, 44], l1: [0, 1.55, 44], fov: 40},
  {from: 176.0, place: 'deep', tod: 'deep', p0: [10, -11, 14], p1: [8, -8, 10], l0: [-12, -12, -8], l1: [0, -9, -8], fov: 44},
  {from: 183.8, place: 'storm', tod: 'evening', p0: [0, 3.2, 30], p1: [0, 4.0, 22], l0: [0, 4, -400], l1: [0, 5, -400], fov: 40},
  // ---- today
  {from: 194.3, place: 'home', tod: 'night', p0: [1.3, F + 1.55, 1.45], p1: [1.0, F + 1.45, 1.2], l0: [-0.9, F + 0.85, 0.15], l1: [-0.9, F + 0.85, 0.15], fov: 38},
  {from: 200.7, place: 'home', tod: 'night', p0: [-0.75, F + 1.25, 0.15], p1: [-0.8, F + 1.05, 0.05], l0: [-0.95, F + 0.6, -0.33], l1: [-0.95, F + 0.6, -0.33], fov: 34},
  {from: 203.4, place: 'home', tod: 'night', p0: [-1.42, F + 1.45, 0.8], p1: [-1.38, F + 1.32, 0.66], l0: [-0.85, F + 0.62, -0.19], l1: [-0.85, F + 0.62, -0.19], fov: 30},
  {from: 205.8, place: 'home', tod: 'night', p0: [1.45, F + 1.45, 1.1], p1: [1.25, F + 1.45, 0.85], l0: [0.5, F + 1.25, -0.8], l1: [0.5, F + 1.3, -0.8], fov: 36},
  {from: 210.3, place: 'home', tod: 'night', p0: [0.15, F + 1.55, -3.0], p1: [0.2, F + 1.55, -2.55], l0: [0.5, F + 1.45, -0.8], l1: [0.5, F + 1.45, -0.8], fov: 34},
  {from: 215.1, place: 'home', tod: 'dawn', p0: [5.45, F + 1.5, 0.4], p1: [5.4, F + 1.48, 0.35], l0: [1.6, F + 1.2, 0.2], l1: [1.8, F + 1.25, 0.15], fov: 38},
  {from: 219.3, place: 'home', tod: 'dawn', p0: [4.15, F + 1.5, 2.2], p1: [4.45, F + 2.4, 3.6], l0: [3.85, F + 1.3, -6], l1: [3.75, F + 1.4, -30], fov: 40},
  {from: 223.3, place: 'home', tod: 'dawn', p0: [9, 3.0, -2], p1: [6, 3.6, 3], l0: [0, 2, -80], l1: [0, 3, -120], fov: 42},
];
const shotIndex = (s: number) => {
  let i = 0;
  while (i < SH.length - 1 && SH[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SH.length - 1 ? SH[i + 1].from : DURATION_YUNUS / FPS);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---------------------------------------------------------------- state of the world at time s
const STRIKES_CITY: [number, number, number, number][] = [[51.4, -40, -60, 1], [53.0, 30, -120, 2], [55.2, -20, -40, 3], [56.6, 50, -80, 4], [58.6, -60, 10, 5], [60.4, 20, 0, 6]];
const STRIKES_SEA: [number, number, number, number][] = [[77.6, -60, -120, 7], [79.4, 40, -90, 8], [80.8, -30, -60, 9], [83.0, 70, -140, 10], [85.4, -50, -100, 11], [88.6, 30, -80, 12], [90.6, -20, -70, 13], [100.4, 30, -160, 14]];
const STRIKES_HOME: [number, number, number, number][] = [[196.0, -40, -120, 15], [199.2, 30, -140, 16], [207.5, -20, -100, 17], [212.8, 50, -160, 18]];

const shipAt = (s: number) => (s < 77 ? {x: 0, z: -4, rotY: PI / 2, speed: 0, y: -0.4} : {x: 0, z: (s - 77) * 0.6, rotY: 0.15, speed: 0.6});

const stateAt = (s: number, place: YPlace, tod: YTod, look: V3, phone?: THREE.Texture): YState => {
  const st: YState = {focus: [look[0], 0, look[2]], t: s, storm: 0, doom: 0, lift: 0, torches: 0, lit: 0};
  if (place === 'city') {
    st.torches = tod === 'dusk' || tod === 'doom' ? 1 : 0;
    st.lit = tod === 'dusk' ? 0.7 : tod === 'doom' ? 0.9 : 0;
    st.doom = tod === 'dusk' ? sm(38.6, 50, s) * 0.35 : tod === 'doom' ? 0.45 + 0.55 * sm(50.2, 56, s) : tod === 'clear' && s > 60 && s < 70 ? 1 - sm(62.2, 70, s) : 0;
    st.lift = tod === 'clear' && s > 60 && s < 75 ? sm(62.4, 68, s) : 0;
    st.rays = tod === 'clear' ? (s < 30 ? sm(18.1, 21, s) : sm(62.4, 64.5, s)) : 0;
    st.strikes = STRIKES_CITY;
  }
  if (place === 'harbor' || place === 'storm') {
    st.ship = shipAt(s);
    st.storm = tod === 'storm' ? 1 : 0;
    st.strikes = STRIKES_SEA;
    if (s > 99 && s < 101.3) st.ship = undefined;
    if (s > 183) st.ship = undefined;
  }
  if (place === 'deep') {
    st.focus = look;
    if (s < 94.8) {
      // the fall: the ship above, the fish rising from below with its mouth opening
      st.ship = shipAt(s);
      st.storm = 1;
      const k = sm(91.8, 94.8, s);
      st.whale = {p: [0, -46 + k * 36, -30 + k * 26], rot: [-0.95, 0, 0], swim: 1, mouth: sm(93.0, 94.4, s)};
    } else if (s < 110) {
      st.whale = {p: [-14 + (s - 101.3) * 4.5, -24, -4], rot: [0, PI / 2, 0], swim: 0.8, mouth: 0};
    } else if (s < 134.3) {
      st.whale = {p: [0, -20, 14 - (s - 124.2) * 2.4], rot: [0.02, PI, 0], swim: 1, mouth: 0};
    } else if (s < 176) {
      const k = sm(134.3, 143, s);
      st.whale = {p: [0, -34 + k * 26, 10 - (s - 134.3) * 3.2], rot: [0.5 - k * 0.3, PI, 0], swim: 1.1, mouth: 0};
    } else {
      st.whale = {p: [-26 + (s - 176) * 3.6, -14 + (s - 176) * 0.5, -8], rot: [-0.08, PI / 2, 0], swim: 1, mouth: 0};
    }
  }
  if (place === 'belly') st.bellyGlow = s < 105 ? 0.05 : sm(105.5, 112, s) * 0.85 + (s > 120 ? 0.15 * Math.sin(s * 0.8) : 0);
  if (place === 'shore') {
    st.grow = sm(158.4, 162.6, s);
    st.steps = s < 152 ? 0 : sm(153.5, 157.6, s);
    if (s < 152.2) st.whale = {p: [-4 + (s - 143) * 0.6, -1.9 + Math.sin(s * 0.6) * 0.15, -36 + (s - 143) * 1.4], rot: [0.04, 0.4, 0], swim: 0.6, mouth: 0};
    else st.whale = {p: [-4 - (s - 152.2) * 1.2, -2.6 - (s - 152.2) * 0.25, -24 - (s - 152.2) * 3.0], rot: [0.05, PI + 0.4, 0], swim: 1, mouth: 0};
  }
  if (place === 'home') {
    st.storm = tod === 'night' ? 0.8 : 0;
    st.strikes = STRIKES_HOME;
    const lit = s >= 194.3 && s < 205.8 ? 1 : 0;
    st.home = {bulb: tod === 'night' ? 1 : 0, phone, phoneLit: lit, door: tod === 'dawn' ? sm(215.4, 216.6, s) : 0, tablePhone: s >= 200.7};
  }
  return st;
};

const camAt = (s: number) => {
  const i = shotIndex(s);
  const sh = SH[i];
  const prog = Math.min(1, Math.max(0, (s - sh.from) / (shotEnd(i) - sh.from)));
  const k = sh.lin ? prog : prog * prog * (3 - 2 * prog);
  let p = mixV(sh.p0, sh.p1, k), l = mixV(sh.l0, sh.l1, k);
  let up = new THREE.Vector3(0, 1, 0);
  if (sh.frame === 'ship') {
    const st = stateAt(s, sh.place, sh.tod, [0, 0, 0]);
    const pose = shipPose(st);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pose.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2], 'YXZ')), new THREE.Vector3(1, 1, 1));
    const pw = new THREE.Vector3(...p).applyMatrix4(m), lw = new THREE.Vector3(...l).applyMatrix4(m);
    // the camera rides the ship but only half of its roll (a person balances)
    up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rot[0], 0, pose.rot[2])), 0.5));
    p = [pw.x, pw.y, pw.z];
    l = [lw.x, lw.y, lw.z];
  }
  if (sh.roll) up.applyAxisAngle(new THREE.Vector3(0, 0, 1), sh.roll * k);
  return {sh, p, l, up};
};

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const {sh, p: p_, l: l_, up} = camAt(s);
  const dbg = (getInputProps() as {dbg?: number[]}).dbg;
  const p: V3 = dbg ? [dbg[0], dbg[1], dbg[2]] : p_, l: V3 = dbg ? [dbg[3], dbg[4], dbg[5]] : l_;
  if (dbg) sh.fov = dbg[6];
  const storm = sh.place === 'storm' && sh.tod === 'storm' ? 1 : 0;
  const hand = (sh.place === 'home' || sh.fov <= 34 ? 0.006 : 0.014) + storm * 0.05;
  camera.position.set(p[0] + hand * Math.sin(s * 1.1), p[1] + hand * 0.6 * Math.sin(s * 0.8 + 1), p[2] + hand * 0.4 * Math.sin(s * 0.7));
  camera.up.copy(up);
  const look = new THREE.Vector3(l[0], l[1], l[2]);
  camera.lookAt(look);
  camera.userData.look = look;
  if (camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const G = (o: Partial<Grade>): Grade => ({sat: 1.0, shadow: [-0.02, 0.0, 0.04], highlight: [0.06, 0.03, -0.01], contrast: 1.14, lift: 0.0, vignette: 0.7, bloom: 0.4, dof: 0.35, ...o});
const GRADE: Record<YTod, Grade> = {
  gold: G({sat: 1.06, highlight: [0.07, 0.04, -0.02], bloom: 0.45}),
  dusk: G({sat: 1.0, shadow: [-0.03, -0.01, 0.07], highlight: [0.09, 0.04, -0.02], bloom: 0.55, vignette: 0.8}),
  doom: G({sat: 0.9, shadow: [0.02, -0.02, -0.01], highlight: [0.1, 0.02, -0.03], contrast: 1.24, bloom: 0.5, vignette: 0.95}),
  clear: G({sat: 1.04, highlight: [0.07, 0.05, 0.0], bloom: 0.55}),
  morning: G({sat: 1.04, highlight: [0.04, 0.04, 0.01], bloom: 0.35}),
  evening: G({sat: 1.04, shadow: [-0.03, 0.0, 0.07], highlight: [0.1, 0.04, -0.02], bloom: 0.6}),
  storm: G({sat: 0.8, shadow: [-0.03, 0.0, 0.06], highlight: [0.0, 0.02, 0.05], contrast: 1.2, bloom: 0.5, vignette: 0.95}),
  deep: G({sat: 1.0, shadow: [-0.04, 0.01, 0.06], highlight: [0.0, 0.05, 0.06], contrast: 1.1, bloom: 0.6, vignette: 0.9, dof: 0.2}),
  belly: G({sat: 0.95, shadow: [0.0, -0.01, -0.01], highlight: [0.1, 0.04, -0.03], contrast: 1.2, bloom: 0.8, vignette: 1.0, dof: 0.15}),
  dawn: G({sat: 1.04, shadow: [-0.03, 0.0, 0.07], highlight: [0.1, 0.06, -0.02], bloom: 0.6}),
  night: G({sat: 0.85, shadow: [-0.04, 0.0, 0.08], highlight: [0.08, 0.04, -0.02], contrast: 1.22, vignette: 0.9, bloom: 0.55}),
};

// ---------------------------------------------------------------- people
const at = (t: number) => f(t);
type Stop = [number, number, number, number, number?];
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
type Actor = {who: 'tua' | 'pria' | 'wanita' | 'pa' | 'pb'; path: PathKey[]; clips: ClipKey[]; face?: FaceKey[]; holds?: HoldKey[]; on: (s: number) => boolean; deck?: boolean};

// the five townspeople carry the city scenes; the sailors carry the sea
const T = (from: number, to: number) => (s: number) => s >= from && s < to;
const ACTORS: Actor[] = [
  // market (10.9 .. 14.2)
  {who: 'pria', path: path([[10.0, -3.2, 7.6, 1.75], [14.5, 1.6, 7.0, 1.75]]), clips: [{at: 0, clip: 'walk', fade: 0}], face: [{at: 0, smile: 0.3}], on: T(10.9, 14.2)},
  {who: 'wanita', path: path([[10.0, 2.4, 5.2, -1.9], [14.5, -1.8, 4.4, -1.9]]), clips: [{at: 0, clip: 'walk', fade: 0}], face: [{at: 0, smile: 0.2}], on: T(10.9, 14.2)},
  {who: 'tua', path: path([[0, -1.3, 2.6, 0.35]]), clips: [{at: 0, clip: 'talk', fade: 0}], face: [{at: 0, smile: 0.25, open: 0.2}], on: T(10.9, 14.2)},
  {who: 'pb', path: path([[10.0, 0.4, 1.0, 0.1], [14.5, 0.9, 5.4, 0.1]]), clips: [{at: 0, clip: 'walk_box', fade: 0}], holds: [{from: 0, to: at(20), item: 'box', hand: 'R'}], on: T(10.9, 14.2)},
  // before the idol (14.2 .. 18.1): two bowing among the robes
  {who: 'pria', path: path([[0, -1.1, -4.6, PI]]), clips: [{at: 0, clip: 'bow', fade: 0, loop: true}], on: T(14.2, 18.1)},
  {who: 'tua', path: path([[0, 1.3, -4.9, PI]]), clips: [{at: 0, clip: 'bow', fade: 0, loop: true}], on: T(14.2, 18.1)},
  // the call (24.2 .. 38.6): the front row faces the camera (+z); from 32.4 they mock and turn away
  {
    who: 'tua', path: path([[0, -0.9, 2.3, 0.1], [33.6, -0.9, 2.3, 0.1], [34.4, -0.9, 2.3, PI - 0.4], [38.6, -2.6, -2.0, PI - 0.4]], [34.4]),
    clips: [{at: 0, clip: 'idle', fade: 0}, {at: at(27.5), clip: 'think', fade: 10}, {at: at(32.6), clip: 'nod', fade: 8, loop: false}, {at: at(34.4), clip: 'walk', fade: 8}],
    face: [{at: 0, sad: 0.1}, {at: at(32), sad: 0.0, smile: 0.0}], on: T(24.2, 38.6),
  },
  {
    who: 'pria', path: path([[0, 0.85, 2.0, -0.15], [35.4, 0.85, 2.0, -0.15], [36.2, 0.85, 2.0, PI + 0.3], [38.6, 1.8, -1.5, PI + 0.3]], [36.2]),
    clips: [{at: 0, clip: 'idle', fade: 0}, {at: at(32.4), clip: 'talk', fade: 8}, {at: at(34.6), clip: 'wave', fade: 8, loop: false}, {at: at(36.2), clip: 'walk', fade: 8}],
    face: [{at: 0, smile: 0.0}, {at: at(32.4), smile: 0.75, open: 0.4}], on: T(24.2, 38.6),
  },
  {
    who: 'wanita', path: path([[0, -2.0, 1.2, 0.25], [33.0, -2.0, 1.2, 0.25], [33.8, -2.0, 1.2, PI - 0.2], [38.6, -3.0, -3.5, PI - 0.2]], [33.8]),
    clips: [{at: 0, clip: 'idle', fade: 0}, {at: at(33.8), clip: 'walk', fade: 8}], face: [{at: 0, sad: 0.2}], on: T(24.2, 38.6),
  },
  {
    who: 'pb', path: path([[0, 2.0, 1.0, -0.35], [34.8, 2.0, 1.0, -0.35], [35.6, 2.0, 1.0, PI + 0.4], [38.6, 3.4, -2.8, PI + 0.4]], [35.6]),
    clips: [{at: 0, clip: 'idle', fade: 0}, {at: at(32.0), clip: 'talk', fade: 8}, {at: at(35.6), clip: 'walk', fade: 8}], face: [{at: 0, smile: 0.2}, {at: at(32), smile: 0.8, open: 0.3}], on: T(24.2, 38.6),
  },
  // the signs (54.5 .. 57.4): looking up in fear
  {who: 'tua', path: path([[0, -0.6, -0.4, 0.5]]), clips: [{at: 0, clip: 'surprised', fade: 0, loop: false}], face: [{at: 0, sad: 0.8, open: 0.5}], on: T(54.5, 57.4)},
  {who: 'pria', path: path([[0, 0.9, -1.4, -0.3]]), clips: [{at: 0, clip: 'worried', fade: 0}], face: [{at: 0, sad: 0.9, open: 0.3}], on: T(54.5, 57.4)},
  {who: 'wanita', path: path([[0, -1.8, -1.9, 0.2]]), clips: [{at: 0, clip: 'worried', fade: 0}], face: [{at: 0, sad: 0.9}], on: T(54.5, 57.4)},
  {who: 'pb', path: path([[0, 1.9, 0.3, -0.7]]), clips: [{at: 0, clip: 'look_around', fade: 0}], face: [{at: 0, sad: 0.7, open: 0.4}], on: T(54.5, 57.4)},
  // the repentance on the field (57.4 .. 72.1): facing the sky to the north
  {who: 'tua', path: path([[0, -0.8, 56.6, PI]]), clips: [{at: 0, clip: 'dua', fade: 0}], face: [{at: 0, sad: 0.8}, {at: at(63), sad: 0.0, smile: 0.4}], on: T(57.4, 72.1)},
  {who: 'wanita', path: path([[0, 1.3, 57.4, PI + 0.1]]), clips: [{at: 0, clip: 'dua', fade: 0}], face: [{at: 0, sad: 0.9}, {at: at(63), sad: 0.1, smile: 0.35}], on: T(57.4, 72.1)},
  {who: 'pria', path: path([[0, -2.4, 58.2, PI - 0.1]]), clips: [{at: 0, clip: 'ground_hug_bow', fade: 0}, {at: at(63.4), clip: 'dua', fade: 20}], face: [{at: 0, sad: 1.0}, {at: at(63), sad: 0.1, smile: 0.3}], on: T(57.4, 72.1)},
  {who: 'pb', path: path([[0, 2.9, 58.8, PI + 0.2]]), clips: [{at: 0, clip: 'dua', fade: 0}], face: [{at: 0, sad: 0.8}, {at: at(63), smile: 0.4}], on: T(57.4, 72.1)},
  // the harbor (72.1 .. 77): sailors carry cargo along the quay to the jetty
  {who: 'pa', path: path([[72.0, -15, 3.2, PI / 2 + 0.25, 1.2], [75.5, -8.2, 1.6, PI / 2 + 0.4, 1.2], [77.0, -6.6, 0.6, PI, 1.2]]), clips: [{at: 0, clip: 'walk_box', fade: 0}], holds: [{from: 0, to: at(80), item: 'box', hand: 'R'}], on: T(72.1, 77), deck: false},
  {who: 'pb', path: path([[72.0, -5.4, 1.0, -0.9, 1.2], [77.0, -5.4, 1.0, -0.9, 1.2]]), clips: [{at: 0, clip: 'wave', fade: 0}], on: T(72.1, 77)},
  // on deck in the storm (81.7 .. 90.2): the lots; at 87.6 the elder holds out the marked lot to us
  {who: 'pa', path: path([[0, 0, -2.45, 0, D]]), clips: [{at: 0, clip: 'worried', fade: 0}, {at: at(86.6), clip: 'give', fade: 10, loop: false}], holds: [{from: 0, to: at(95), item: 'qalam', hand: 'R'}], face: [{at: 0, sad: 0.8}], on: T(81.7, 90.2), deck: true},
  {who: 'pb', path: path([[0, 1.15, -1.7, -0.95, D]]), clips: [{at: 0, clip: 'worried', fade: 0}], face: [{at: 0, sad: 0.9}], on: T(81.7, 90.2), deck: true},
  {who: 'pria', path: path([[0, -1.15, -1.8, 0.95, D]]), clips: [{at: 0, clip: 'dua', fade: 0}], face: [{at: 0, sad: 0.9}], on: T(81.7, 90.2), deck: true},
  {who: 'tua', path: path([[0, -0.4, -3.4, 0.2, D]]), clips: [{at: 0, clip: 'worried', fade: 0}], face: [{at: 0, sad: 0.8}], on: T(81.7, 90.2), deck: true},
  // the return (169.3 .. 176): welcome at the gate, facing us (+z)
  {who: 'tua', path: path([[0, -0.3, 46.4, 0]]), clips: [{at: 0, clip: 'stand_open', fade: 0}], face: [{at: 0, smile: 0.9}], on: T(169.3, 176)},
  {who: 'pria', path: path([[0, 1.2, 45.4, -0.25]]), clips: [{at: 0, clip: 'wave', fade: 0}], face: [{at: 0, smile: 0.85}], on: T(169.3, 176)},
  {who: 'wanita', path: path([[0, -1.7, 45.0, 0.3]]), clips: [{at: 0, clip: 'thank', fade: 0}], face: [{at: 0, smile: 0.8}], on: T(169.3, 176)},
  {who: 'pb', path: path([[0, 2.4, 44.3, -0.4]]), clips: [{at: 0, clip: 'clap', fade: 0}], face: [{at: 0, smile: 0.9}], on: T(169.3, 176)},
  {who: 'pa', path: path([[0, -2.6, 43.6, 0.35]]), clips: [{at: 0, clip: 'nod', fade: 0, loop: true}], face: [{at: 0, smile: 0.7}], on: T(169.3, 176)},
];

// the father, today
const AYAH_PATH = path(
  [
    [0, HOME.benchX, HOME.benchZ + 0.08, PI],
    [205.8, HOME.matX, HOME.matZ + 0.15, PI],
    [215.1, 1.6, HOME.doorZ, PI / 2], [217.4, 3.9, 0.1, PI / 2 - 0.1], [219.3, 3.95, 0.05, PI - 0.2], [228.6, 3.95, 0.05, PI - 0.2],
  ],
  [205.8, 215.1]
).map((k) => ({...k, y: F}));
const AYAH_CLIPS: ClipKey[] = [
  {at: 0, clip: 'sit_hunch_phone', fade: 0},
  {at: at(200.7), clip: 'sit_slump', fade: 14},
  {at: at(205.8), clip: 'dua_in', fade: 1, loop: false},
  {at: at(207.0), clip: 'dua', fade: 10},
  {at: at(215.1), clip: 'walk', fade: 1},
  {at: at(219.0), clip: 'idle', fade: 12},
  {at: at(221.0), clip: 'dua_in', fade: 10, loop: false},
  {at: at(222.2), clip: 'dua', fade: 10},
];
const AYAH_FACE: FaceKey[] = [{at: 0, sad: 0.75}, {at: at(200.7), sad: 0.9}, {at: at(207), sad: 0.5}, {at: at(212), sad: 0.15}, {at: at(215.1), smile: 0.35}, {at: at(221), smile: 0.5}];
const AYAH_HOLDS: HoldKey[] = [{from: at(194.3), to: at(200.7), item: 'phone', hand: 'R'}];

// background figures
type Crowd = {p: V3; rotY: number; look: number; pose: RobePose; walk?: [number, number]; phase: number};
type CrowdKind = 'market' | 'worship' | 'listen' | 'fear' | 'repent' | 'welcome' | 'quay';
/** after 32.4 the listeners drift away (the call rejected) */
const leaveAt = (c: Crowd) => 32.4 + Math.min(1, Math.max(0, (c.p[2] + 12) / 12)) * 3.6 + (c.phase % 1) * 0.8;
const leaveK = (c: Crowd, s: number) => (s < 32.4 ? 0 : sm(leaveAt(c), leaveAt(c) + 1.6, s));
/** where a background figure stands at time s, its facing and pose */
const crowdAt = (kind: CrowdKind, c: Crowd, s: number, t0: number): {x: number; z: number; rot: number; pose: RobePose} => {
  let x = c.p[0], z = c.p[2], rot = c.rotY;
  let pose: RobePose = c.pose;
  const dt = s - t0;
  if (c.walk) {
    x += c.walk[0] * dt;
    z += c.walk[1] * dt;
  }
  if (kind === 'listen') {
    const k = leaveK(c, s);
    if (k > 0) {
      rot = rot + PI;
      pose = 'walk';
      z -= k * 2 + Math.max(0, s - leaveAt(c) - 1.6) * 1.1;
    }
  }
  return {x, z, rot, pose};
};
/** an actor's ground position (linear between keys: good enough to keep the crowd clear) */
const keyXZ = (keys: PathKey[], fr: number): [number, number] => {
  if (fr <= keys[0].at) return [keys[0].x, keys[0].z];
  for (let i = 1; i < keys.length; i++)
    if (fr <= keys[i].at) {
      const a = keys[i - 1], b = keys[i];
      const k = b.at > a.at ? (fr - a.at) / (b.at - a.at) : 1;
      return [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
    }
  const l = keys[keys.length - 1];
  return [l.x, l.z];
};
const clearOf = (x: number, z: number, o: Obstacle) => {
  if ('c' in o) return Math.hypot(x - o.c[0], z - o.c[1]) - o.r;
  const [x0, z0, x1, z1] = o.box;
  const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
  return dx === 0 && dz === 0 ? -Math.min(x - x0, x1 - x, z - z0, z1 - z) : Math.hypot(dx, dz);
};
const CITY_OBS = cityObstacles();
const QUAY_OBS: Obstacle[] = [
  ...QUAY_CARGO.map((q): Obstacle => ({c: [q.x, q.z], r: q.box ? 0.58 : 0.32})),
  ...QUAY_BOLLARDS.map((x): Obstacle => ({c: [x, 0.6], r: 0.3})),
  {box: [-200, -50, 200, 0.45]}, // the water below the quay edge
  {box: [-200, 9.6, 200, 60]}, // the warehouses
];
const bulky = (p: RobePose) => p === 'kneel' || p === 'bow' || p === 'raise';
/**
 * A crowd with nobody inside anybody: each candidate is kept only if, over the whole time it is on
 * screen, it stays clear of the figures already placed, of the actors, of the set and of the camera.
 */
const crowdOf = (kind: CrowdKind, seed: number, n: number, span: [number, number], fn: (r: () => number, i: number) => Omit<Crowd, 'phase' | 'look'> | null): Crowd[] => {
  const r = prng(seed);
  const out: Crowd[] = [];
  const obs = kind === 'quay' ? QUAY_OBS : CITY_OBS;
  const times: number[] = [];
  for (let t = span[0]; t <= span[1] + 1e-6; t += 0.2) times.push(t);
  const actors = ACTORS.filter((a) => !a.deck);
  const cams = times.map((t) => camAt(t).p);
  const ground = kind === 'quay' ? 1.2 : 0;
  for (let i = 0; i < n * 12 && out.length < n; i++) {
    const c0 = fn(r, i);
    const look = Math.floor(r() * LOOKS.length), phase = r() * 10;
    if (!c0) continue;
    const c: Crowd = {...c0, look, phase};
    let ok = true;
    for (let ti = 0; ti < times.length && ok; ti++) {
      const t = times[ti];
      const q = crowdAt(kind, c, t, span[0]);
      const big = bulky(q.pose);
      for (const o of obs) if (clearOf(q.x, q.z, o) < (big ? 0.55 : 0.42)) ok = false;
      for (const other of out) {
        const w = crowdAt(kind, other, t, span[0]);
        if (Math.hypot(q.x - w.x, q.z - w.z) < (big || bulky(w.pose) ? 1.05 : 0.8)) ok = false;
      }
      for (const a of actors) {
        if (!a.on(t)) continue;
        const [ax, az] = keyXZ(a.path, at(t));
        if (Math.hypot(q.x - ax, q.z - az) < 1.05) ok = false;
      }
      const cp = cams[ti];
      if (cp[1] - ground < 4 && Math.hypot(q.x - cp[0], q.z - cp[2]) < 1.3) ok = false;
    }
    if (ok) out.push(c);
  }
  return out;
};
const MARKET = crowdOf('market', 11, 80, [10.9, 14.2], (r) => {
  const x = (r() - 0.5) * 16, z = -8 + r() * 18;
  if (Math.abs(x) < 2.2 && z > 0.5) return null;
  const moving = r() < 0.55;
  const a = r() * PI * 2;
  return {p: [x, 0, z], rotY: a, pose: moving ? 'walk' : 'stand', walk: moving ? [Math.sin(a) * 1.1, Math.cos(a) * 1.1] : undefined};
});
const WORSHIP = crowdOf('worship', 12, 40, [14.2, 18.1], (r, i) => {
  const row = Math.floor(i / 8), col = i % 8;
  if (row > 4) return null;
  const x = (col - 3.5) * 1.25 + (r() - 0.5) * 0.3, z = -4.0 + row * 1.35 + (r() - 0.5) * 0.3;
  return {p: [x, 0, z], rotY: PI, pose: r() < 0.8 ? 'bow' : 'stand'};
});
const LISTEN = crowdOf('listen', 13, 55, [24.2, 38.6], (r) => {
  const x = (r() - 0.5) * 16, z = -12 + r() * 12;
  if (z > 0 && Math.abs(x) < 3.5) return null;
  return {p: [x, 0, z], rotY: Math.atan2(-x, 8 - z) + (r() - 0.5) * 0.3, pose: 'stand'};
});
const FEAR = crowdOf('fear', 14, 62, [54.5, 57.4], (r) => {
  const x = (r() - 0.5) * 22, z = -9 + r() * 16;
  if (Math.abs(x) < 3 && z > -3) return null;
  return {p: [x, 0, z], rotY: r() * PI * 2, pose: r() < 0.6 ? 'look_up' : 'stand'};
});
const REPENT = crowdOf('repent', 15, 190, [57.4, 72.1], (r) => {
  const x = (r() - 0.5) * 46, z = 44 + r() * 17;
  if (Math.abs(x) < 3.8 && z > 53) return null;
  const k = r();
  return {p: [x, 0, z], rotY: PI + (r() - 0.5) * 0.3, pose: k < 0.45 ? 'raise' : k < 0.8 ? 'kneel' : 'bow'};
});
const WELCOME = crowdOf('welcome', 16, 80, [162.7, 176], (r) => {
  const x = (r() - 0.5) * 20, z = 36.5 + r() * 11;
  if (Math.abs(x) < 3.4 && z > 42) return null;
  const k = r();
  return {p: [x, 0, z], rotY: (r() - 0.5) * 0.4, pose: k < 0.35 ? 'raise' : 'stand'};
});
const QUAY = crowdOf('quay', 17, 14, [72.1, 77], (r) => ({p: [-20 + r() * 34, 1.2, 3 + r() * 5], rotY: 0, pose: r() < 0.5 ? 'walk' : 'stand', walk: [r() < 0.5 ? 1 : -1, 0]}));
// walkers face where they go
for (const c of [...MARKET, ...QUAY]) if (c.walk) c.rotY = Math.atan2(c.walk[0], c.walk[1]);
for (const c of QUAY) if (!c.walk) c.rotY = (c.phase * 1.7) % (PI * 2);

const crowdFor = (s: number): {list: Crowd[]; at: number; kind: CrowdKind} | null => {
  if (s >= 10.9 && s < 14.2) return {list: MARKET, at: 10.9, kind: 'market'};
  if (s >= 14.2 && s < 18.1) return {list: WORSHIP, at: 14.2, kind: 'worship'};
  if (s >= 24.2 && s < 38.6) return {list: LISTEN, at: 24.2, kind: 'listen'};
  if (s >= 54.5 && s < 57.4) return {list: FEAR, at: 54.5, kind: 'fear'};
  if (s >= 57.4 && s < 72.1) return {list: REPENT, at: 57.4, kind: 'repent'};
  if (s >= 162.7 && s < 176) return {list: WELCOME, at: 162.7, kind: 'welcome'};
  if (s >= 72.1 && s < 77) return {list: QUAY, at: 72.1, kind: 'quay'};
  return null;
};

// ---------------------------------------------------------------- footprints
const PRINTS: V3[] = Array.from({length: 40}, (_, i) => [0.4 + Math.sin(i * 0.35) * 0.3 + (i % 2 ? 0.13 : -0.13), 0.02, 36.4 + i * 0.68]);
const Prints: React.FC<{n: number; y?: number}> = ({n}) => {
  const m = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: canvasTex(64, 128, (g) => {
          g.fillStyle = 'rgba(255,214,170,0.45)';
          g.beginPath();
          g.ellipse(36, 44, 19, 31, 0, 0, PI * 2);
          g.fill();
          g.beginPath();
          g.ellipse(36, 100, 14, 19, 0, 0, PI * 2);
          g.fill();
          const gr = g.createRadialGradient(32, 40, 2, 32, 40, 24);
          gr.addColorStop(0, 'rgba(40,24,12,0.9)');
          gr.addColorStop(1, 'rgba(40,24,12,0.2)');
          g.fillStyle = gr;
          g.beginPath();
          g.ellipse(32, 40, 18, 30, 0, 0, PI * 2);
          g.fill();
          const g2 = g.createRadialGradient(32, 98, 2, 32, 98, 18);
          g2.addColorStop(0, 'rgba(40,24,12,0.9)');
          g2.addColorStop(1, 'rgba(40,24,12,0.2)');
          g.fillStyle = g2;
          g.beginPath();
          g.ellipse(32, 98, 13, 18, 0, 0, PI * 2);
          g.fill();
        }),
        transparent: true,
        depthWrite: false,
      }),
    []
  );
  return (
    <group>
      {PRINTS.slice(0, n).map((p, i) => (
        <mesh key={i} material={m} position={p} rotation={[-PI / 2, 0, PI + (i % 2 ? 0.08 : -0.08)]} scale={[0.17, 0.32, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- overlays
const LINES: [number, number, string][] = [
  [0.0, 6.9, 'Di tepi Sungai Tigris, di negeri yang kini dikenal sebagai Irak, pernah berdiri sebuah kota besar bernama Ninawa.'],
  [7.9, 10.4, 'Penduduknya lebih dari seratus ribu jiwa.'],
  [11.3, 14.3, 'Mereka menyembah berhala dan berpaling dari Allah.'],
  [15.2, 20.5, 'Kepada merekalah Allah mengutus seorang nabi, Yunus bin Matta, ‘alaihissalām.'],
  [21.3, 22.9, 'Bertahun-tahun ia berdakwah.'],
  [23.5, 28.5, 'Ia mengajak kaumnya meninggalkan berhala dan kembali kepada Allah Yang Maha Esa.'],
  [29.4, 35.6, 'Tetapi seruannya ditolak, ajakannya diejek, dan peringatannya dianggap angin lalu.'],
  [36.1, 39.1, 'Akhirnya Nabi Yunus memperingatkan bahwa azab akan datang.'],
  [39.9, 46.3, 'Lalu ia pergi meninggalkan kaumnya dalam keadaan marah, sebelum datang izin dari Allah untuk meninggalkan mereka.'],
  [47.5, 50.9, 'Sepeninggalnya, terjadi sesuatu yang tidak ia ketahui.'],
  [51.7, 54.0, 'Kaumnya melihat tanda-tanda azab mulai datang.'],
  [54.6, 58.6, 'Mereka ketakutan, lalu beriman dan bertaubat bersama-sama.'],
  [59.4, 61.4, 'Allah pun mengangkat azab itu dari mereka.'],
  [62.2, 68.5, 'Al-Qur’an menyebut mereka satu-satunya kaum yang imannya diterima tepat sebelum azab menimpa.'],
  [69.1, 73.1, 'Sementara itu, Nabi Yunus menaiki sebuah kapal yang penuh muatan.'],
  [74.0, 78.0, 'Di tengah laut, ombak mengguncang kapal itu hingga hampir tenggelam.'],
  [78.7, 83.6, 'Para penumpang sepakat mengundi siapa yang harus diturunkan ke laut untuk meringankan beban.'],
  [84.3, 86.6, 'Undian itu jatuh kepadanya.'],
  [87.3, 91.1, 'Nabi Yunus dilemparkan ke laut, lalu ditelan seekor ikan besar.'],
  [91.8, 95.8, 'Para ulama tafsir menggambarkan, ia berada dalam tiga kegelapan:'],
  [96.7, 101.4, 'gelapnya malam, gelapnya lautan, dan gelapnya perut ikan.'],
  [102.1, 106.5, 'Di sanalah ia menyadari kekeliruannya, lalu berseru kepada Rabb-nya:'],
  [121.2, 125.7, 'Allah berfirman, seandainya ia bukan termasuk orang yang banyak bertasbih,'],
  [126.5, 130.5, 'niscaya ia akan tetap tinggal di perut ikan itu sampai hari kebangkitan.'],
  [131.3, 132.1, 'Doa itu dijawab.'],
  [149.2, 154.2, 'Ikan itu memuntahkannya ke daratan yang tandus, dalam keadaan sakit dan lemah.'],
  [154.8, 159.1, 'Allah lalu menumbuhkan sebatang pohon labu untuk menaunginya, hingga ia pulih.'],
  [159.7, 165.4, 'Setelah itu, Nabi Yunus diutus kembali kepada kaumnya, yang berjumlah seratus ribu orang atau lebih.'],
  [166.3, 172.1, 'Kali ini mereka menyambutnya dengan iman, dan Allah memberi mereka kenikmatan hidup sampai waktu yang ditentukan.'],
  [173.0, 180.2, 'Sejak itu ia dikenal dengan julukan Dzun Nun, pemilik ikan. Dan doanya tetap hidup sampai hari ini.'],
  [191.3, 197.1, 'Mungkin hari ini kamu tidak berada di perut ikan. Tapi mungkin kamu sedang berada dalam gelap yang lain:'],
  [197.7, 202.8, 'utang yang menumpuk, rezeki yang terasa sempit, atau pintu yang terus tertutup.'],
  [203.3, 206.6, 'Kisah Nabi Yunus mengajarkan bahwa jalan keluar dimulai dari tiga hal:'],
  [207.3, 211.6, 'mengesakan Allah, menyucikan-Nya, dan jujur mengakui kesalahan diri.'],
  [212.1, 215.5, 'Lalu bangkit lagi, seperti ia bangkit dari tanah yang tandus.'],
  [216.3, 220.1, 'Karena tidak ada gelap yang terlalu dalam bagi Allah untuk dijangkau.'],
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

const LABELS: [number, number, string, string?][] = [
  [4.0, 9.6, 'NINAWA', 'tepi Sungai Tigris'],
  [19.0, 24.0, 'YUNUS BIN MATTA', '‘alaihissalām'],
  [72.6, 76.6, 'PELABUHAN'],
  [176.6, 182.6, 'DZUN NUN', 'pemilik ikan'],
  [194.8, 199.0, 'HARI INI'],
];
const Labels: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const l = LABELS.find(([a, b]) => s >= a && s < b);
  if (!l) return null;
  const [a, b, text, sub] = l;
  const o = win(frame, a, b, 14);
  const rise = interpolate(frame, [f(a), f(a) + 20], [14, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 70, top: 330 + rise}}>
        <div style={{width: 60, height: 3, background: GOLD, marginBottom: 16}} />
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: '#f4ead6', textShadow: SHADOW}}>{text}</div>
        {sub && <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 30, color: '#ffe6c4', textShadow: SHADOW, marginTop: 8}}>{sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, N + 0.9, 14);
  if (o <= 0) return null;
  const rise = interpolate(frame, [0, f(N)], [10, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 540 + rise}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>SEJARAH ISLAM</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 82, color: '#fff6e4', textShadow: SHADOW, marginTop: 14}}>Nabi Yunus</div>
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 38, color: '#ffe6c4', textShadow: SHADOW, marginTop: 10}}>Doa dari Perut Ikan</div>
    </AbsoluteFill>
  );
};

// the prayer and the verse: words appear with the recitation
type Word = [string, number];
const DOA: Word[] = [['لَا', 107.24], ['إِلَٰهَ', 107.7], ['إِلَّا', 108.3], ['أَنْتَ', 108.7], ['سُبْحَانَكَ', 109.1], ['إِنِّي', 110.56], ['كُنْتُ', 110.9], ['مِنَ', 111.3], ['الظَّالِمِينَ', 111.7]];
const DOA2: Word[] = [['لَا', 220.28], ['إِلَٰهَ', 220.6], ['إِلَّا', 221.04], ['أَنْتَ', 221.44], ['سُبْحَانَكَ', 221.8], ['إِنِّي', 222.62], ['كُنْتُ', 223.36], ['مِنَ', 223.7], ['الظَّالِمِينَ', 224.34]];
const AYAH88: Word[] = [['فَاسْتَجَبْنَا', 132.2], ['لَهُ', 133.66], ['وَنَجَّيْنَاهُ', 134.16], ['مِنَ', 135.26], ['الْغَمِّ', 135.58], ['ۚ وَكَذَٰلِكَ', 136.76], ['نُنْجِي', 137.3], ['الْمُؤْمِنِينَ', 138.14]];
const CARDS: {from: number; to: number; dark?: number; words: Word[]; id: string; idAt: number; ref: string; big?: boolean}[] = [
  {from: N + 106.6, to: N + 121.0, words: DOA, id: '“Tidak ada Tuhan selain Engkau. Mahasuci Engkau. Sungguh, aku termasuk orang-orang yang zalim.”', idAt: N + 112.8, ref: 'QS. AL-ANBIYA’ [21]: 87', big: true},
  {from: N + 131.9, to: N + 148.8, words: AYAH88, id: '“Maka Kami kabulkan doanya dan Kami selamatkan dia dari kedukaan. Dan demikianlah Kami menyelamatkan orang-orang yang beriman.”', idAt: N + 139.5, ref: 'QS. AL-ANBIYA’ [21]: 88'},
  {from: N + 219.8, to: END_FROM + 0.4, dark: 0.8, words: DOA2, id: '“Tidak ada Tuhan selain Engkau. Mahasuci Engkau. Sungguh, aku termasuk orang-orang yang zalim.”', idAt: N + 223.0, ref: 'QS. AL-ANBIYA’ [21]: 87', big: true},
];
const VerseCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const c = CARDS.find((x) => s >= x.from && s < x.to);
  if (!c) return null;
  const o = win(frame, c.from, c.to, 18);
  const tr = interpolate(frame, [f(c.idAt), f(c.idAt) + 20], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 150, bottom: 150, background: `radial-gradient(ellipse 85% 40% at 50% 52%, rgba(0,0,0,${c.dark ?? 0.55}), rgba(0,0,0,${(c.dark ?? 0.55) * 0.27}) 70%, rgba(0,0,0,0))`}} />
      <div style={{position: 'absolute', left: 50, right: 50, top: c.big ? 640 : 600, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{width: 70, height: 2, background: GOLD, marginBottom: 26}} />
        <div style={{fontFamily: 'Amiri Quran', fontSize: c.big ? 70 : 62, lineHeight: 1.75, direction: 'rtl', color: '#fff6e4', wordSpacing: 6}}>
          {c.words.map(([w, t], i) => {
            const k = interpolate(frame, [f(t + N) - 3, f(t + N) + 9], [0, 1], cl);
            return (
              <React.Fragment key={i}>
                <span style={{opacity: 0.08 + 0.92 * k, textShadow: `${SHADOW}, 0 0 ${24 * k}px rgba(255,200,120,${0.55 * k})`}}>{w}</span>{' '}
              </React.Fragment>
            );
          })}
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 34, lineHeight: 1.34, color: '#ffffff', textShadow: SHADOW, marginTop: 18, maxWidth: 920, opacity: tr}}>{c.id}</div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 18, opacity: tr}}>{c.ref}</div>
      </div>
    </AbsoluteFill>
  );
};

/** small reference tags (no Arabic read aloud there) */
const TAGS: [number, number, string][] = [
  [N + 62.6, N + 68.4, 'QS. YUNUS [10]: 98'],
  [N + 121.6, N + 130.4, 'QS. AS-SAFFAT [37]: 143–144'],
  [N + 149.6, N + 158.8, 'QS. AS-SAFFAT [37]: 145–146'],
  [N + 160.0, N + 172.0, 'QS. AS-SAFFAT [37]: 147–148'],
];
const Tag: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const t = TAGS.find(([a, b]) => s >= a && s < b);
  if (!t) return null;
  const o = win(frame, t[0], t[1], 14);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', right: 70, top: 330, fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW}}>{t[2]}</div>
    </AbsoluteFill>
  );
};

const HADITH: [number, number] = [N + 180.6, N + 190.9];
const HadithCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, HADITH[0], HADITH[1], 18);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 150, bottom: 150, background: 'radial-gradient(ellipse 85% 38% at 50% 50%, rgba(0,0,0,0.5), rgba(0,0,0,0))'}} />
      <div style={{position: 'absolute', left: 70, right: 70, top: 700, textAlign: 'center'}}>
        <div style={{width: 70, height: 2, background: GOLD, margin: '0 auto 26px'}} />
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 38, lineHeight: 1.38, color: '#fff6e4', textShadow: SHADOW}}>
          “Doa Dzun Nun… tidaklah seorang muslim berdoa dengannya dalam urusan apa pun, melainkan Allah akan mengabulkannya.”
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 22}}>HR. AT-TIRMIDZI</div>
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
      <div style={{position: 'absolute', left: 0, right: 0, top: 600, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 50, color: '#fff6e4', opacity: line, textShadow: SHADOW}}>Tidak ada gelap yang terlalu dalam.</div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 740, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 1068, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(N + 0.9), f(N + 1.5), f(END_FROM) - 14, f(END_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 189, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Sejarah&nbsp;<span style={{color: '#ec8a3c'}}>Islam</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 180, width: 64, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}} />
    </AbsoluteFill>
  );
};

/** fades through black between some shots (the fall, into the belly, to today) */
const DIPS: [number, number][] = [[91.5, 0.45], [94.8, 0.5], [99.7, 0.35], [101.3, 0.35], [102.8, 0.35], [143.0, 0.5], [176.0, 0.5], [194.3, 0.8], [215.1, 0.6]];
const Dip: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  let o = 0;
  for (const [t, d] of DIPS) o = Math.max(o, 1 - Math.min(1, Math.abs(s - t) / d));
  // the mouth closes over the camera
  o = Math.max(o, sm(94.2, 94.75, s) * (s < 94.8 ? 1 : 0));
  if (o <= 0.001) return null;
  return <AbsoluteFill style={{background: '#000', opacity: o, pointerEvents: 'none'}} />;
};

// ---------------------------------------------------------------- the 3D content of one frame
const World: React.FC<{s: number; fontsReady: boolean}> = ({s, fontsReady}) => {
  const chars = useCharacters({
    tua: 'models/yunus/ny_tua.glb', pria: 'models/yunus/ny_pria.glb', wanita: 'models/yunus/ny_wanita.glb', pa: 'models/yunus/pelaut_a.glb', pb: 'models/yunus/pelaut_b.glb', ayah: 'models/yunus/ayah.glb',
  });
  const phone = useMemo(() => (fontsReady ? homePhoneTex() : undefined), [fontsReady]);
  const {sh, l} = camAt(s);
  const place = sh.place, tod = sh.tod;
  const st = stateAt(s, place, tod, l, phone);
  const crowd = place === 'city' || place === 'harbor' ? crowdFor(s) : null;
  const pose = st.ship ? shipPose(st) : null;
  const deckEuler = pose ? new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2], 'YXZ') : undefined;
  const prints = s >= 42.6 && s < 50.2 ? Math.floor(sm(43.0, 49.6, s) * PRINTS.length) : 0;
  return (
    <>
      <YunusSet place={place} tod={tod} s={s} st={st} />
      <PostFX grade={GRADE[tod]} />
      {place === 'city' && prints > 0 && <Prints n={prints} />}
      {crowd &&
        crowd.list.map((c, i) => {
          const {x, z, rot, pose} = crowdAt(crowd.kind, c, s, crowd.at);
          return <Robe key={i} p={[x, c.p[1], z]} rotY={rot} look={LOOKS[c.look]} pose={pose} t={s} phase={c.phase} />;
        })}
      {fontsReady && chars && (
        <>
          {ACTORS.filter((a) => !a.deck).map((a, i) => (
            <Character key={'a' + i} asset={chars[a.who]} clips={a.clips} path={a.path} face={a.face} holds={a.holds} visible={a.on(s) && (place === 'city' || place === 'harbor')} blinkSeed={i * 3 + 1} shading="soft" />
          ))}
          {pose && (
            <group position={pose.pos} rotation={deckEuler}>
              {place === 'storm' && <pointLight position={[0.6, D + 2.1, -1.3]} color="#ffb060" intensity={5} distance={9} decay={1.5} />}
              {ACTORS.filter((a) => a.deck).map((a, i) => (
                <Character key={'d' + i} asset={chars[a.who]} clips={a.clips} path={a.path} face={a.face} holds={a.holds} visible={a.on(s) && place === 'storm'} blinkSeed={i * 5 + 2} shading="soft" />
              ))}
            </group>
          )}
          <Character asset={chars.ayah} clips={AYAH_CLIPS} path={AYAH_PATH} face={AYAH_FACE} holds={AYAH_HOLDS} phoneTex={phone} visible={place === 'home'} blinkSeed={41} shading="soft" />
          <DrawOnMount />
        </>
      )}
    </>
  );
};

// ---------------------------------------------------------------- sound
type Bed = {file: string; from: number; to: number; vol: number};
const BEDS: Bed[] = [
  {file: 'bed_river', from: 0, to: 10.9, vol: 0.35},
  {file: 'bed_market', from: 10.9, to: 38.6, vol: 0.32},
  {file: 'bed_wind_dusk', from: 38.6, to: 50.2, vol: 0.32},
  {file: 'bed_doom', from: 50.2, to: 62.4, vol: 0.32},
  {file: 'bed_relief', from: 62.2, to: 72.1, vol: 0.3},
  {file: 'bed_harbor', from: 72.1, to: 77.0, vol: 0.34},
  {file: 'bed_storm', from: 77.0, to: 91.6, vol: 0.36},
  {file: 'bed_under', from: 91.6, to: 94.9, vol: 0.34},
  {file: 'bed_belly', from: 94.8, to: 124.2, vol: 0.28},
  {file: 'bed_under', from: 124.2, to: 143.0, vol: 0.26},
  {file: 'bed_shore', from: 143.0, to: 162.7, vol: 0.36},
  {file: 'bed_morning_city', from: 162.7, to: 176.0, vol: 0.32},
  {file: 'bed_under', from: 176.0, to: 183.8, vol: 0.3},
  {file: 'bed_sea_evening', from: 183.8, to: 194.3, vol: 0.32},
  {file: 'bed_rain_room', from: 194.3, to: 215.1, vol: 0.38},
  {file: 'bed_dawn_sea', from: 215.1, to: 231.0, vol: 0.36},
];
const HITS: [string, number, number][] = [
  ['title', 0.2, 0.42],
  ['birds_far', 2.0, 0.3], ['crowd_swell', 11.0, 0.3], ['fire_crackle', 14.3, 0.35], ['gong_low', 15.0, 0.28], ['swell_soft', 17.6, 0.3], ['reveal', 18.3, 0.4],
  ['murmur_mock', 32.2, 0.4], ['wind_gust', 36.0, 0.35], ['thunder_far', 39.6, 0.35], ['steps_sand', 43.2, 0.3], ['wind_gust', 47.0, 0.3],
  ...STRIKES_CITY.map(([t]) => ['thunder', t + 0.25, 0.5] as [string, number, number]),
  ['crowd_fear', 54.6, 0.4], ['crowd_pray', 57.6, 0.32], ['rise_light', 62.0, 0.45], ['air_pad', 62.6, 0.3],
  ['ropes_creak', 72.4, 0.35], ['gulls', 73.0, 0.3], ['wave_hit', 77.2, 0.5], ['wave_hit', 80.0, 0.45],
  ...STRIKES_SEA.map(([t]) => ['thunder', t + 0.35, 0.45] as [string, number, number]),
  ['wood_creak', 82.0, 0.4], ['lots_rattle', 84.2, 0.45], ['heartbeat', 87.6, 0.4], ['wave_hit', 86.0, 0.4], ['splash_big', 91.55, 0.6], ['bubbles', 91.7, 0.45],
  ['whale_low', 92.6, 0.5], ['swallow', 94.2, 0.55], ['heartbeat_slow', 95.2, 0.4], ['whale_call', 101.6, 0.4], ['heartbeat_slow', 103.2, 0.35],
  ['swell_soft', 109.6, 0.35], ['ayat', 110.2, 0.4], ['whale_call', 125.0, 0.35], ['ayat', 135.0, 0.4], ['rise_light', 140.2, 0.35],
  ['breach', 147.0, 0.45], ['wave_wash', 152.6, 0.4], ['steps_sand', 153.6, 0.28], ['grow_shimmer', 158.4, 0.4],
  ['crowd_welcome', 169.6, 0.4], ['whale_call', 177.2, 0.35], ['swell_soft', 183.0, 0.3],
  ...STRIKES_HOME.map(([t]) => ['thunder_far', t + 0.6, 0.35] as [string, number, number]),
  ['phone_buzz', 196.6, 0.4], ['paper_handle', 201.0, 0.35], ['phone_buzz', 203.8, 0.35], ['cloth_rise', 205.9, 0.3], ['door_wood', 215.5, 0.35], ['steps_wood', 216.0, 0.3],
  ['rise_dawn', 218.6, 0.4], ['ayat', 223.0, 0.35], ['logo', END_FROM + 0.8, 0.55],
];
const BED_MIX = 0.36, HIT_MIX = 0.6;
const BedAudio: React.FC<{b: Bed}> = ({b}) => {
  const frame = useCurrentFrame();
  const len = f(b.to) - f(b.from);
  const v = interpolate(frame, [0, 18, len - 18, len], [0, b.vol, b.vol, 0], cl) * BED_MIX;
  return <Audio src={staticFile(`audio/yunus/sfx/${b.file}.wav`)} volume={v} loop />;
};

export const Yunus: React.FC = () => {
  const fontsReady = useFonts();
  const s = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 40, near: 0.05, far: 3000, position: [0, 1.6, 6]}}>
        <Director />
        <World s={s} fontsReady={fontsReady} />
      </ThreeCanvas>
      <Dip />
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 150, background: '#000'}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: '#000'}} />
      </AbsoluteFill>
      {fontsReady && (
        <>
          <TitleCard />
          <Labels />
          <Tag />
          <Subs />
          <VerseCard />
          <HadithCard />
          <Watermark />
          <Closing />
        </>
      )}
      <Sequence from={f(N)} layout="none">
        <Audio src={staticFile('audio/yunus/narasi.wav')} />
      </Sequence>
      <Audio src={staticFile('audio/yunus/score.wav')} volume={0.3} />
      {BEDS.map((b, i) => (
        <Sequence key={'b' + i} from={f(b.from)} durationInFrames={f(b.to) - f(b.from)} layout="none">
          <BedAudio b={b} />
        </Sequence>
      ))}
      {HITS.map(([file, t, v], i) => (
        <Sequence key={'h' + i} from={f(t)} layout="none">
          <Audio src={staticFile(`audio/yunus/sfx/${file}.wav`)} volume={['title', 'logo', 'ayat'].includes(file) ? v : v * HIT_MIX} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
