import React from 'react';
import {AbsoluteFill, Audio, Img, getInputProps, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {HouseSet, HouseMode} from '../components/tadabur/HouseSet';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Tadabbur QS. Al-Mu'minun [23]: 111–114 — "Hanya Sebentar". Silent drama, no narration.
 * The recitation (supplied by the user) plays from 2.5 s; there is no music, only quiet ambience.
 * Kakek Hasan's patience before dawn (111), the years racing over his house (112), one whole day passing
 * in his room in seconds (113), the hourglass running out, the empty mat and his grave under the
 * frangipani at dusk (114).
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

const REC = 2.5; // recitation starts here (video time)
// verse windows in video time (from the recitation's pauses)
const AY = {111: [REC + 0.55, REC + 14.0], 112: [REC + 14.4, REC + 20.5], 113: [REC + 20.75, REC + 31.1], 114: [REC + 31.45, REC + 43.6]} as const;
const END_FROM = 47.0;
export const DURATION_TADABUR23 = f(52.0);

const GRADE_NIGHT: Grade = {sat: 0.82, shadow: [-0.04, 0.0, 0.06], highlight: [0.07, 0.04, -0.01], contrast: 1.22, lift: 0.0, vignette: 0.8, bloom: 0.5, dof: 0.7};
const GRADE_DAY: Grade = {sat: 0.9, shadow: [-0.02, 0.0, 0.03], highlight: [0.08, 0.04, -0.02], contrast: 1.16, lift: 0.0, vignette: 0.72, bloom: 0.55, dof: 0.6};
const GRADE_DUSK: Grade = {sat: 0.86, shadow: [-0.03, -0.01, 0.07], highlight: [0.1, 0.03, -0.03], contrast: 1.2, lift: 0.0, vignette: 0.85, bloom: 0.55, dof: 0.7};

type V3 = [number, number, number];
type Shot = {
  from: number; to: number; mode: HouseMode; p0: V3; p1: V3; l0: V3; l1: V3; fov: number;
  hour: (k: number, t: number) => number; grade: Grade; exp?: number; lamp?: (k: number) => number; empty?: boolean; grave?: number; petals?: number;
};
const lin = (a: number, b: number) => (k: number) => a + (b - a) * k;
// many days racing by: short nights, long days
const days = (t: number) => {
  const per = 2.1;
  const ph = ((t + 0.35) / per) % 1;
  return ph < 0.8 ? 6.0 + (ph / 0.8) * 12.6 : 18.6 + ((ph - 0.8) / 0.2) * 11.3;
};
const SHOTS: Shot[] = [
  // title: the hourglass on the table before dawn, the oil lamp burning
  {from: 0, to: 3.25, mode: 'room', p0: [-1.42, 0.72, -1.68], p1: [-1.47, 0.7, -1.76], l0: [-1.66, 0.64, -2.18], l1: [-1.66, 0.63, -2.18], fov: 30, hour: () => 5.15, grade: GRADE_NIGHT, lamp: () => 1},
  // 111 "Inni jazaituhumul yauma": his hands raised in du'a, the window still blue
  {from: 3.25, to: 8.6, mode: 'room', p0: [1.4, 1.18, 0.7], p1: [1.25, 1.12, 0.5], l0: [-0.18, 0.74, -1.55], l1: [-0.18, 0.76, -1.58], fov: 44, hour: lin(5.2, 5.55), grade: GRADE_NIGHT, lamp: () => 1},
  // "bima sabaru": from behind, small on his mat before the qibla window as the sky turns pink
  {from: 8.6, to: 13.0, mode: 'room', p0: [1.65, 1.5, 0.95], p1: [1.45, 1.42, 0.7], l0: [-0.1, 0.85, -1.6], l1: [-0.1, 0.85, -1.6], fov: 38, hour: lin(5.6, 6.12), grade: GRADE_NIGHT, lamp: lin(1, 0.6)},
  // "annahum humul faizun": the first sun comes in behind him and fills the room; he lifts his face
  {from: 13.0, to: 16.75, mode: 'room', p0: [0.35, 0.7, 0.75], p1: [0.2, 1.2, 1.35], l0: [0, 0.85, -1.6], l1: [0, 1.0, -1.8], fov: 40, hour: lin(6.12, 6.7), grade: GRADE_DAY, lamp: lin(0.6, 0.2)},
  // 112 "kam labithtum fil ardhi 'adada sinin": outside, the days and years racing over his house
  {from: 16.75, to: 23.1, mode: 'yard', p0: [5.6, 1.7, 6.2], p1: [4.7, 1.55, 5.0], l0: [-0.8, 1.9, -2.6], l1: [-0.6, 1.8, -2.6], fov: 40, hour: (k, t) => days(t - 16.75), grade: GRADE_DAY},
  // 113 "labithna yauman au ba'dha yaumin": one whole day in his room, morning to noon, as he reads
  {from: 23.1, to: 28.4, mode: 'room', p0: [-1.85, 1.95, 1.45], p1: [-1.75, 1.9, 1.3], l0: [0.2, 0.55, -1.5], l1: [0.2, 0.55, -1.5], fov: 40, hour: lin(7.0, 12.9), grade: GRADE_DAY},
  // "fas'alil 'addin": afternoon to sunset; the low sun now comes through the qibla window
  {from: 28.4, to: 33.8, mode: 'room', p0: [1.25, 1.28, 1.25], p1: [1.12, 1.2, 1.0], l0: [-0.35, 0.82, -1.6], l1: [-0.33, 0.8, -1.6], fov: 36, hour: lin(13.0, 18.15), grade: GRADE_DAY},
  // 114 "in labithtum illa qalila": the hourglass, the last grains
  {from: 33.8, to: 38.4, mode: 'room', p0: [-1.5, 0.66, -1.86], p1: [-1.57, 0.64, -1.95], l0: [-1.68, 0.62, -2.18], l1: [-1.68, 0.61, -2.18], fov: 24, hour: lin(18.15, 18.3), grade: GRADE_DUSK},
  // "lau annakum": the room without him: his peci and tasbih on the mat, the Qur'an closed
  {from: 38.4, to: 42.4, mode: 'room', p0: [1.0, 1.05, 0.3], p1: [0.86, 0.92, 0.08], l0: [0.0, -0.05, -1.5], l1: [0.0, -0.08, -1.52], fov: 42, hour: lin(18.3, 18.65), grade: GRADE_DUSK, empty: true},
  // "kuntum ta'lamun": his grave under the frangipani at dusk, flowers falling
  {from: 42.4, to: 52.0, mode: 'yard', p0: [2.4, 1.6, 2.4], p1: [1.6, 1.12, 1.05], l0: [0.4, 0.6, -2.0], l1: [0.25, 0.1, -1.85], fov: 36, hour: lin(18.0, 18.3), grade: GRADE_DUSK, grave: 1, petals: 1},
];
const shotIndex = (s: number) => {
  const i = SHOTS.findIndex((x) => s >= x.from && s < x.to);
  return i === -1 ? SHOTS.length - 1 : i;
};
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const shotK = (sh: Shot, s: number) => Math.min(1, Math.max(0, (s - sh.from) / (Math.min(sh.to, 47.5) - sh.from)));

type Dbg = [number, number, number, number, number, number, number];
/** each shot eases from its start framing to its end framing, with a faint handheld breath */
const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const gl = useThree((st) => st.gl);
  const s = frame / FPS;
  const sh = SHOTS[shotIndex(s)];
  const prog = shotK(sh, s);
  const k = prog * prog * (3 - 2 * prog);
  let p = mixV(sh.p0, sh.p1, k);
  let l = mixV(sh.l0, sh.l1, k);
  let fov = sh.fov;
  const dbg = (getInputProps() as {dbg?: Dbg}).dbg;
  if (dbg) {
    p = [dbg[0], dbg[1], dbg[2]];
    l = [dbg[3], dbg[4], dbg[5]];
    fov = dbg[6];
  }
  camera.position.set(p[0] + 0.006 * Math.sin(s * 1.1), p[1] + 0.004 * Math.sin(s * 0.8), p[2]);
  const look = new THREE.Vector3(l[0], l[1], l[2]);
  camera.lookAt(look);
  camera.userData.look = look;
  gl.toneMappingExposure = sh.exp ?? 1;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const PI = Math.PI;
const HASAN_PATH: PathKey[] = [{at: 0, x: 0, z: -1.02, rotY: PI}, {at: f(52), x: 0, z: -1.02, rotY: PI}];
const HASAN_CLIPS: ClipKey[] = [
  {at: 0, clip: 'heel_dzikr', fade: 0},
  {at: f(2.9), clip: 'heel_dua_in', fade: 6},
  {at: f(4.3), clip: 'heel_dua', fade: 8},
  {at: f(8.6), clip: 'heel_dzikr', fade: 1},
  {at: f(13.4), clip: 'heel_rise_gaze', fade: 10},
  {at: f(17.4), clip: 'heel_look_up', fade: 10},
  {at: f(23.1), clip: 'heel_read', fade: 1},
];
const HASAN_FACE: FaceKey[] = [{at: 0, sad: 0.25}, {at: f(8.6), sad: 0.1, smile: 0.1}, {at: f(14.5), sad: 0, smile: 0.3}, {at: f(23.1), sad: 0, smile: 0.12}];

const VERSES = [
  {n: 111, ar: 'إِنِّي جَزَيْتُهُمُ الْيَوْمَ بِمَا صَبَرُوا أَنَّهُمْ هُمُ الْفَائِزُونَ',
    id: 'Sesungguhnya pada hari ini Aku memberi balasan kepada mereka karena kesabaran mereka; sungguh, mereka itulah orang-orang yang memperoleh kemenangan.'},
  {n: 112, ar: 'قَالَ كَمْ لَبِثْتُمْ فِي الْأَرْضِ عَدَدَ سِنِينَ',
    id: 'Dia (Allah) berfirman, “Berapa tahunkah lamanya kamu tinggal di bumi?”'},
  {n: 113, ar: 'قَالُوا لَبِثْنَا يَوْمًا أَوْ بَعْضَ يَوْمٍ فَاسْأَلِ الْعَادِّينَ',
    id: 'Mereka menjawab, “Kami tinggal (di bumi) sehari atau setengah hari, maka tanyakanlah kepada mereka yang menghitung.”'},
  {n: 114, ar: 'قَالَ إِن لَّبِثْتُمْ إِلَّا قَلِيلًا ۖ لَّوْ أَنَّكُمْ كُنتُمْ تَعْلَمُونَ',
    id: 'Dia (Allah) berfirman, “Kamu tinggal (di bumi) hanya sebentar saja, jika kamu benar-benar mengetahui.”'},
] as const;

const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const a = VERSES.find((v) => s >= AY[v.n][0] - 0.25 && s < AY[v.n][1] + 0.3);
  if (!a) return null;
  const [from, to] = [AY[a.n][0] - 0.25, AY[a.n][1] + 0.3];
  const o = interpolate(frame, [f(from), f(from) + 12, f(to) - 10, f(to)], [0, 1, 1, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 720, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.74))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 190, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{fontFamily: 'Amiri Quran', fontSize: 60, lineHeight: 1.75, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW}}>{a.ar}</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 31, lineHeight: 1.32, color: '#ffffff', textShadow: SHADOW, marginTop: 6, maxWidth: 920}}>{a.id}</div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 16}}>QS. AL-MU’MINUN [23]: {a.n}</div>
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, 3.2, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 560, background: 'rgba(3,5,10,0.25)'}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>TADABBUR</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 88, letterSpacing: 2, color: '#fff6e4', textShadow: SHADOW, marginTop: 14}}>Hanya Sebentar</div>
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 36, color: '#ffe6c4', textShadow: SHADOW, marginTop: 10}}>QS. Al-Mu’minun [23]: 111–114</div>
    </AbsoluteFill>
  );
};

const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(END_FROM - 1.2), f(END_FROM + 1.2)], [0, 1], cl);
  const k = frame - f(END_FROM);
  const mark = interpolate(k, [4, 22], [0, 1], cl);
  const text = interpolate(k, [12, 28], [0, 1], cl);
  const text2 = interpolate(k, [30, 46], [0, 1], cl);
  if (frame < f(END_FROM - 1.2)) return null;
  return (
    <AbsoluteFill style={{opacity: o, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 54, color: '#fff6e4', opacity: text, textShadow: SHADOW}}>Dunia hanya sebentar.</div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 40, color: '#ffe6c4', opacity: text2, textShadow: SHADOW}}>Sabarmu tidak akan sia-sia.</div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 790, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 1118, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(REC + 0.6), f(REC + 1.2), f(END_FROM) - 14, f(END_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 239, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Tadabbur&nbsp;<span style={{color: '#ec8a3c'}}>Qur’an</span>
      </div>
    </AbsoluteFill>
  );
};

/** a short dip to black between shots that change place or time */
const Cuts: React.FC = () => {
  const frame = useCurrentFrame();
  let o = 0;
  for (const t of [16.75, 23.1, 33.8, 38.4, 42.4]) o = Math.max(o, interpolate(frame, [f(t) - 6, f(t), f(t) + 6], [0, 0.85, 0], cl));
  o = Math.max(o, interpolate(frame, [0, 10], [1, 0], cl));
  if (o <= 0) return null;
  return <AbsoluteFill style={{background: '#000', opacity: o}} />;
};

export const Tadabur23: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({hasan: 'models/tadabur23/kakek_hasan.glb'});
  const s = useCurrentFrame() / FPS;
  const sh = SHOTS[shotIndex(s)];
  const k = shotK(sh, s);
  const hour = sh.hour(k, s);
  const lamp = sh.lamp ? sh.lamp(k) : sh.mode === 'yard' ? (hour > 18.4 || hour < 6 ? 1 : 0) * (sh.grave ? 0 : 1) : 0;
  // the hourglass empties over the whole film; its last grains fall at about 37.4 s
  const sand = s < 33.8 ? 0.92 - (s / 33.8) * 0.8 : 0.12 - ((s - 33.8) / 3.6) * 0.12 - (s > 37.4 ? (s - 37.4) * 0.05 : 0);
  const hasanOn = sh.mode === 'room' && !sh.empty;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.03, far: 900, position: [0, 1.4, 4.4]}}>
        <Director />
        <HouseSet mode={sh.mode} hour={hour} s={s} lamp={lamp} empty={!!sh.empty} grave={sh.grave ?? 0} sand={sand} petals={sh.petals ?? 0} clouds={sh.mode === 'yard' && !sh.grave ? (s - 16.75) * 3.2 : s * 0.04} />
        <PostFX grade={sh.grade} />
        {fontsReady && chars && (
          <>
            <Character asset={chars.hasan} clips={HASAN_CLIPS} path={HASAN_PATH} face={HASAN_FACE} shading="real" visible={hasanOn} blinkSeed={5} />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      <AbsoluteFill style={{pointerEvents: 'none'}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 150, background: '#000'}} />
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 150, background: '#000'}} />
      </AbsoluteFill>
      <Cuts />
      {fontsReady && (
        <>
          <TitleCard />
          <AyahCard />
          <Watermark />
          <Closing />
        </>
      )}
      <Audio src={staticFile('audio/tadabur23/mix.wav')} />
    </AbsoluteFill>
  );
};
