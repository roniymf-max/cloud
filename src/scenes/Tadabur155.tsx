import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {RuinSet, RuinMode} from '../components/tadabur/RuinSet';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Tadabur QS. Al-Baqarah [2]: 155–157 — "Innā Lillāhi". Silent drama: no dialogue, no narration.
 * The recitation (Sheikh Yaser Al-Dosari) plays from 3.0 s. Scenes follow the verses.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

const START = 3.0; // recitation starts here
const AY = {155: [START, START + 18.66], 156: [START + 18.66, START + 38.82], 157: [START + 40.88, START + 51.96]} as const;
const END_FROM = 56.0;
export const DURATION_TADABUR155 = f(61.0);

const GRADE_NIGHT: Grade = {sat: 0.78, shadow: [-0.05, 0.02, 0.07], highlight: [0.08, 0.045, -0.01], contrast: 1.3, lift: 0.0, vignette: 0.85, bloom: 0.35, dof: 0.35};
const GRADE_DAWN: Grade = {sat: 0.95, shadow: [-0.02, 0.0, 0.04], highlight: [0.1, 0.05, -0.02], contrast: 1.2, lift: 0.0, vignette: 0.8, bloom: 0.55, dof: 0.35};

type V3 = [number, number, number];
type Shot = {from: number; to: number; mode: RuinMode; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};
// nine shots: 155 outside the burned shop, 156 inside the ruin, 157 at first light
const SHOTS: Shot[] = [
  {from: 0, to: 3.0, mode: 'exterior', p0: [3.6, 2.6, 7.6], p1: [3.3, 2.3, 6.9], l0: [0, 1.4, -1.5], l1: [0, 1.3, -1.5], fov: 40},
  {from: 3.0, to: 9.0, mode: 'exterior', p0: [3.4, 1.6, 6.2], p1: [2.6, 1.4, 4.6], l0: [0.3, 1.1, -0.8], l1: [0.1, 1.1, -0.8], fov: 38},
  {from: 9.0, to: 14.5, mode: 'exterior', p0: [2.3, 0.55, 2.0], p1: [1.95, 0.5, 1.75], l0: [1.35, 0.3, 0.55], l1: [1.25, 0.3, 0.55], fov: 30},
  {from: 14.5, to: 21.66, mode: 'exterior', p0: [0.45, 0.85, 3.0], p1: [0.35, 0.9, 2.3], l0: [0, 1.45, 0.3], l1: [0, 1.5, 0.3], fov: 32},
  {from: 21.66, to: 28.0, mode: 'interior', p0: [2.4, 1.7, 1.7], p1: [2.0, 1.5, 1.2], l0: [-0.1, 0.6, -1.6], l1: [0.0, 0.55, -1.5], fov: 40},
  {from: 28.0, to: 34.0, mode: 'interior', p0: [-1.6, 0.8, -0.35], p1: [-1.4, 0.68, -0.5], l0: [-0.15, 0.2, -1.5], l1: [-0.1, 0.22, -1.5], fov: 34},
  {from: 34.0, to: 43.88, mode: 'interior', p0: [0.9, 1.0, 1.6], p1: [0.6, 0.95, 0.9], l0: [0.0, 0.65, -1.2], l1: [0.0, 0.6, -1.2], fov: 36},
  {from: 43.88, to: 49.5, mode: 'dawn', p0: [0.2, 0.55, 3.6], p1: [0.1, 0.5, 2.9], l0: [-0.2, 1.4, -3], l1: [-0.2, 1.35, -3], fov: 40},
  {from: 49.5, to: 56.0, mode: 'dawn', p0: [0.62, 0.16, 1.0], p1: [1.9, 1.15, 2.6], l0: [0.35, 0.08, 0.45], l1: [0.0, 1.3, -1.5], fov: 34},
  {from: 56.0, to: 61, mode: 'dawn', p0: [0, 1.6, 5.5], p1: [0, 1.6, 5.5], l0: [0, 1.3, -1], l1: [0, 1.3, -1], fov: 34},
];
const shotIndex = (s: number) => {
  const i = SHOTS.findIndex((x) => s >= x.from && s < x.to);
  return i === -1 ? SHOTS.length - 1 : i;
};
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** each shot eases from its start framing to its end framing, with a faint handheld breath */
const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const sh = SHOTS[shotIndex(s)];
  const prog = Math.min(1, Math.max(0, (s - sh.from) / (sh.to - sh.from)));
  const k = prog * prog * (3 - 2 * prog);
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

const PI = Math.PI;
const WALK_IN = -1.96; // heading from the street corner toward the shop front
// Pak Rahman: walks home to the ruin, stands stunned, kneels over the pot, sits through the night, stands at dawn and prays toward the light
const RAHMAN_PATH: PathKey[] = [
  {at: 0, x: 2.8, z: 1.8, rotY: WALK_IN},
  {at: f(3.0), x: 2.8, z: 1.8, rotY: WALK_IN},
  {at: f(7.0), x: 0.15, z: 0.55, rotY: WALK_IN},
  {at: f(7.5), x: 0.15, z: 0.55, rotY: -PI},
  {at: f(14.5) - 1, x: 0.15, z: 0.55, rotY: -PI},
  {at: f(14.5), x: 0.0, z: 0.5, rotY: 0},
  {at: f(21.66) - 1, x: 0.0, z: 0.5, rotY: 0},
  {at: f(21.66), x: 0.15, z: -1.15, rotY: PI},
  {at: f(34.0) - 1, x: 0.15, z: -1.15, rotY: PI},
  {at: f(34.0), x: -0.25, z: -1.3, rotY: 0.35},
  {at: f(43.88) - 1, x: -0.25, z: -1.3, rotY: 0.35},
  {at: f(43.88), x: -0.45, z: -1.0, rotY: 0.15},
  {at: f(49.5) - 1, x: -0.45, z: -1.0, rotY: 0.15},
  {at: f(49.5), x: -0.45, z: -1.0, rotY: PI},
  {at: f(61), x: -0.45, z: -1.0, rotY: PI},
];
const RAHMAN_CLIPS: ClipKey[] = [
  {at: 0, clip: 'idle', fade: 0},
  {at: f(3.0), clip: 'walk', fade: 8},
  {at: f(7.0), clip: 'look_around', fade: 10},
  {at: f(14.5), clip: 'stunned', fade: 4},
  {at: f(18.2), clip: 'worried', fade: 14},
  {at: f(21.66), clip: 'kneel_pat', fade: 1},
  {at: f(34.0), clip: 'ground_hug_sky', fade: 1},
  {at: f(43.88), clip: 'ground_stand', fade: 1},
  {at: f(46.8), clip: 'stand_resolve', fade: 12},
  {at: f(49.5), clip: 'idle', fade: 1},
  {at: f(50.4), clip: 'dua', fade: 14},
];
// Fajar: comes into the ruin at night and kneels beside his father, stands with him at dawn
const FAJAR_PATH: PathKey[] = [
  {at: 0, x: 1.6, z: 0.4, rotY: -2.47},
  {at: f(34.0), x: 1.6, z: 0.4, rotY: -2.47},
  {at: f(37.4), x: 0.25, z: -1.1, rotY: -2.47},
  {at: f(37.7), x: 0.25, z: -1.1, rotY: -1.95},
  {at: f(43.88) - 1, x: 0.25, z: -1.1, rotY: -1.95},
  {at: f(43.88), x: 0.45, z: -0.85, rotY: -0.15},
  {at: f(49.5) - 1, x: 0.45, z: -0.85, rotY: -0.15},
  {at: f(49.5), x: 0.45, z: -0.85, rotY: -PI},
  {at: f(61), x: 0.45, z: -0.85, rotY: -PI},
];
const FAJAR_CLIPS: ClipKey[] = [
  {at: 0, clip: 'idle', fade: 0},
  {at: f(34.0), clip: 'walk', fade: 1},
  {at: f(37.4), clip: 'kneel_pat', fade: 10},
  {at: f(43.88), clip: 'ground_stand', fade: 1},
  {at: f(46.2), clip: 'idle', fade: 14},
];
const RAHMAN_FACE: FaceKey[] = [{at: f(7.0), sad: 0.5}, {at: f(14.5), sad: 0.9}, {at: f(34.0), sad: 0.6}, {at: f(46.8), sad: 0.1, smile: 0.25}];
const FAJAR_FACE: FaceKey[] = [{at: f(34.0), sad: 0.6}, {at: f(46.2), sad: 0.1, smile: 0.3}];

const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const items = [
    {from: AY[155][0], to: AY[155][1], n: '155', ar: 'وَلَنَبْلُوَنَّكُم بِشَيْءٍ مِّنَ الْخَوْفِ وَالْجُوعِ وَنَقْصٍ مِّنَ الْأَمْوَالِ وَالْأَنفُسِ وَالثَّمَرَاتِ ۗ وَبَشِّرِ الصَّابِرِينَ',
      id: 'Dan Kami pasti akan menguji kamu dengan sedikit ketakutan, kelaparan, kekurangan harta, jiwa, dan buah-buahan. Dan sampaikanlah kabar gembira kepada orang-orang yang sabar.'},
    {from: AY[156][0], to: AY[156][1], n: '156', ar: 'الَّذِينَ إِذَا أَصَابَتْهُم مُّصِيبَةٌ قَالُوا إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ',
      id: '(Yaitu) orang-orang yang apabila ditimpa musibah, mereka berkata: "Sesungguhnya kami adalah milik Allah dan kepada-Nya kami kembali."'},
    {from: AY[157][0], to: AY[157][1], n: '157', ar: 'أُولَٰئِكَ عَلَيْهِمْ صَلَوَاتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ ۖ وَأُولَٰئِكَ هُمُ الْمُهْتَدُونَ',
      id: 'Mereka itulah yang mendapat keberkahan yang sempurna dan rahmat dari Tuhannya, dan mereka itulah orang-orang yang mendapat petunjuk.'},
  ];
  const a = items.find((x) => s >= x.from && s < x.to);
  if (!a) return null;
  const o = interpolate(frame, [f(a.from), f(a.from) + 12, f(a.to) - 10, f(a.to)], [0, 1, 1, 0], cl);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 700, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.72))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 190, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{fontFamily: 'Amiri Quran', fontSize: 62, lineHeight: 1.75, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW}}>{a.ar}</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 32, lineHeight: 1.3, color: '#ffffff', textShadow: SHADOW, marginTop: 6, maxWidth: 900}}>{a.id}</div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 16}}>QS. AL-BAQARAH [2]: {a.n}</div>
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, START, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 560, background: 'rgba(3,5,10,0.3)'}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>TADABBUR</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 84, letterSpacing: 2, color: '#fff6e4', textShadow: SHADOW, marginTop: 14}}>Innā Lillāhi</div>
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 38, color: '#ffe6c4', textShadow: SHADOW, marginTop: 10}}>Ketika musibah datang</div>
    </AbsoluteFill>
  );
};

const Closing: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(END_FROM - 2), f(END_FROM + 1.5)], [0, 1], cl);
  const k = frame - f(END_FROM);
  const mark = interpolate(k, [4, 22], [0, 1], cl);
  const text = interpolate(k, [16, 32], [0, 1], cl);
  if (frame < f(END_FROM - 2)) return null;
  return (
    <AbsoluteFill style={{opacity: o, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 640, textAlign: 'center', fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 52, color: '#fff6e4', opacity: text, textShadow: SHADOW}}>Musibah bukan akhir.</div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 760, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 1088, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(START + 0.4), f(START + 1.0), f(END_FROM) - 14, f(END_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 239, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Tadabbur&nbsp;<span style={{color: '#ec8a3c'}}>Qur’an</span>
      </div>
    </AbsoluteFill>
  );
};

export const Tadabur155: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({rahman: 'models/tadabur155/pak_rahman.glb', fajar: 'models/tadabur155/fajar.glb'});
  const s = useCurrentFrame() / FPS;
  const mode = SHOTS[shotIndex(s)].mode;
  const rahmanOn = s < 56.0;
  const fajarOn = s >= 34.0 && s < 56.0;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.05, far: 200, position: [0, 1.4, 4.4]}}>
        <Director />
        <RuinSet mode={mode} />
        <PostFX grade={mode === 'dawn' ? GRADE_DAWN : GRADE_NIGHT} />
        {fontsReady && chars && (
          <>
            <Character asset={chars.rahman} clips={RAHMAN_CLIPS} path={RAHMAN_PATH} face={RAHMAN_FACE} shading="toon" visible={rahmanOn} blinkSeed={3} />
            <Character asset={chars.fajar} clips={FAJAR_CLIPS} path={FAJAR_PATH} face={FAJAR_FACE} shading="toon" visible={fajarOn} blinkSeed={7} />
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
          <AyahCard />
          <Watermark />
          <Closing />
        </>
      )}
      <Sequence from={f(START)} layout="none">
        <Audio src={staticFile('audio/tadabur155/recitation.mp3')} />
      </Sequence>
      <Audio src={staticFile('audio/rain-loop.wav')} volume={0.14} loop />
    </AbsoluteFill>
  );
};
