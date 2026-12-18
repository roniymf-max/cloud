import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {NightStreet} from '../components/night/NightStreet';
import {HomeRoom, DawnField} from '../components/sabar/Sets';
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

const GRADE: Grade = {sat: 0.85, shadow: [-0.02, 0.0, 0.06], highlight: [0.04, 0.035, 0.02], contrast: 1.1, lift: 0.014, vignette: 0.66, bloom: 0.25, dof: 0.3};

type Shot = {from: number; to: number; pos: [number, number, number]; look: [number, number, number]; fov: number; world: 'room' | 'street' | 'dawn'};
const SHOTS: Shot[] = [
  {from: 0, to: START + 18.66, pos: [0.0, 1.45, 5.6], look: [0, 1.2, -1.2], fov: 34, world: 'street'},
  {from: START + 18.66, to: START + 40.88, pos: [0.2, 1.25, 4.4], look: [0.05, 0.95, -0.5], fov: 38, world: 'room'},
  {from: START + 40.88, to: END_FROM, pos: [0.0, 1.7, 7.2], look: [0, 1.2, -2.5], fov: 40, world: 'dawn'},
  {from: END_FROM, to: 61, pos: [0, 1.6, 5.5], look: [0, 1.3, -1], fov: 34, world: 'dawn'},
];
const shotIndex = (s: number) => {
  const i = SHOTS.findIndex((x) => s >= x.from && s < x.to);
  return i === -1 ? SHOTS.length - 1 : i;
};

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const sh = SHOTS[shotIndex(s)];
  const t = s * 1.1;
  camera.position.set(sh.pos[0] + 0.01 * Math.sin(t), sh.pos[1] + 0.006 * Math.sin(t * 0.7), sh.pos[2]);
  camera.lookAt(new THREE.Vector3(sh.look[0], sh.look[1], sh.look[2]));
  if (camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// who is on screen per shot: Pak Rahman (rahman) and Fajar (fajar)
const POS: Record<'rahman' | 'fajar', ({x: number; z: number} | null)[]> = {
  rahman: [{x: -0.3, z: -0.6}, {x: -0.25, z: -0.3}, {x: -0.4, z: -0.8}, null],
  fajar: [null, {x: 0.55, z: -0.1}, {x: 0.45, z: -0.6}, null],
};
const pathFor = (who: 'rahman' | 'fajar'): PathKey[] =>
  POS[who].flatMap((p, i) => (p ? [{at: f(SHOTS[i].from), x: p.x, z: p.z, rotY: 0, y: 0}] : []));
const clipsFor = (who: 'rahman' | 'fajar'): ClipKey[] => (who === 'rahman' ? [{at: 0, clip: 'idle', fade: 0}] : [{at: 0, clip: 'idle', fade: 0}]);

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
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 900, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.55) 60%, rgba(0,0,0,0.7))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 430, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{fontFamily: 'Amiri Quran', fontSize: 80, lineHeight: 1.9, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW}}>{a.ar}</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 40, lineHeight: 1.3, color: '#ffffff', textShadow: SHADOW, marginTop: 10, maxWidth: 900}}>{a.id}</div>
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
  const shot = shotIndex(s);
  const inShot = (who: 'rahman' | 'fajar') => POS[who][shot] !== null;
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.05, far: 200, position: [0, 1.4, 4.4]}}>
        <Director />
        {SHOTS[shotIndex(useCurrentFrame() / FPS)].world === 'street' && <NightStreet bare />}
        {SHOTS[shotIndex(useCurrentFrame() / FPS)].world === 'room' && <HomeRoom warm={0.6} moon={0.5} />}
        {SHOTS[shotIndex(useCurrentFrame() / FPS)].world === 'dawn' && <DawnField glow={0.7} />}
        <PostFX grade={GRADE} />
        {fontsReady && chars && (
          <>
            {(['rahman', 'fajar'] as const).map((who) => (
              <Character key={who} asset={chars[who]} clips={clipsFor(who)} path={pathFor(who)} shading="toon" visible={inShot(who)} />
            ))}
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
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
