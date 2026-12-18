import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {NightStreet} from '../components/night/NightStreet';
import {HomeRoom, DawnField} from '../components/sabar/Sets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Tadabbur QS. Al-Baqarah 153–157: "Sabar Menunggu Jawaban". 9:16, 30 fps.
 * Story and timing follow the approved naskah; cue times come from public/audio/sabar/cues.json.
 * World: rainy night street (3D). Characters: anime-style toon models.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 8) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_SABAR = f(149.5);
const ENDCARD_FROM = 145.2;

const GRADE: Grade = {sat: 0.9, shadow: [-0.02, 0.0, 0.06], highlight: [0.05, 0.04, 0.02], contrast: 1.08, lift: 0.012, vignette: 0.62, bloom: 0.3, dof: 0.3};

// cue starts (seconds) from cues.json
const CUE = {N1: 3.0, D1: 6.46, D2: 9.24, N2: 14.44, Q153: 20.22, N3: 35.05, D3: 41.55, N4: 46.69, Q155: 54.47,
  D4: 73.93, N5: 78.49, Q156: 85.15, D5: 104.11, D6: 109.69, Q157: 115.24, N6: 131.72, P1: 139.2};

type Shot = {from: number; to: number; pos: [number, number, number]; look: [number, number, number]; fov: number; world: 'room' | 'street' | 'dawn'};
const SHOTS: Shot[] = [
  {from: 0, to: 3.0, pos: [0, 1.6, 6.5], look: [0, 1.5, -6], fov: 40, world: 'room'},
  {from: 3.0, to: 14.4, pos: [0.1, 1.45, 3.4], look: [0, 1.2, 0], fov: 34, world: 'room'},
  {from: 14.4, to: 34.6, pos: [0.0, 1.35, 2.6], look: [0, 1.25, -0.6], fov: 34, world: 'room'},
  {from: 34.6, to: 46.5, pos: [-0.35, 1.4, 1.7], look: [0, 1.25, -0.6], fov: 34, world: 'room'},
  {from: 46.5, to: 72.9, pos: [0.2, 1.35, 2.2], look: [0, 1.25, -0.3], fov: 34, world: 'street'},
  {from: 72.9, to: 103.0, pos: [0, 1.38, 1.9], look: [0, 1.25, -0.2], fov: 34, world: 'room'},
  {from: 103.0, to: 131.0, pos: [0.1, 1.45, 3.6], look: [0, 1.25, 0], fov: 34, world: 'dawn'},
  {from: 131.0, to: 139.0, pos: [0, 1.8, 6.5], look: [0, 1.5, -2], fov: 36, world: 'dawn'},
  {from: 139.0, to: 145.2, pos: [0, 1.6, 5.5], look: [0, 1.3, -1], fov: 34, world: 'dawn'},
];

/** where each character stands in each shot (null = not in frame) */
type Stand = {x: number; z: number; rot: number} | null;
const CAST: Record<'bapak' | 'dina' | 'ibu', Stand[]> = {
  bapak: [null, null, {x: 0, z: -0.6, rot: 0}, {x: 0, z: -0.6, rot: 0}, null, null, {x: -0.55, z: -0.1, rot: 0}, {x: -0.6, z: -0.4, rot: 0}, null],
  dina: [null, {x: -0.55, z: 0.2, rot: 0}, null, null, {x: 0, z: 0, rot: 0}, {x: 0, z: 0, rot: 0}, {x: 0.55, z: 0.1, rot: 0}, {x: 0.6, z: -0.2, rot: 0}, null],
  ibu: [null, {x: 0.6, z: 0.0, rot: 0}, null, null, null, null, null, null, {x: 0, z: 0, rot: 0}],
};
const shotIndex = (s: number) => {
  const i = SHOTS.findIndex((x) => s >= x.from && s < x.to);
  return i === -1 ? SHOTS.length - 1 : i;
};

/** camera director: hard cuts between shots, a slight handheld drift */
const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const s = frame / FPS;
  const sh = SHOTS[shotIndex(s)];
  const t = s * 1.3;
  const prog = Math.min(1, Math.max(0, (s - sh.from) / (sh.to - sh.from)));
  camera.position.set(sh.pos[0] + 0.012 * Math.sin(t), sh.pos[1] + 0.008 * Math.sin(t * 0.7), sh.pos[2] - 0.35 * prog);
  camera.lookAt(new THREE.Vector3(sh.look[0], sh.look[1], sh.look[2]));
  if (camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// expressions follow the verses: Dina's grief in 155 and 156, relief in 157; Bapak's hope in 153 and 157
const faceFor = (who: 'bapak' | 'dina' | 'ibu'): FaceKey[] => {
  if (who === 'dina') return [{at: f(46.5), sad: 0.7}, {at: f(72.9), sad: 0.8}, {at: f(103), sad: 0.4}, {at: f(115.2), sad: 0.1, smile: 0.4}];
  if (who === 'bapak') return [{at: f(14.4), smile: 0.1}, {at: f(34.6), sad: 0.4}, {at: f(115.2), smile: 0.5}];
  return [];
};

const clipsFor = (who: 'bapak' | 'dina' | 'ibu'): ClipKey[] => {
  if (who === 'bapak') return [{at: 0, clip: 'idle', fade: 0}, {at: f(16.2), clip: 'dua', fade: 14}];
  if (who === 'dina') return [{at: 0, clip: 'idle', fade: 0}, {at: f(46.5), clip: 'walk', fade: 8}, {at: f(53.0), clip: 'idle', fade: 10}];
  return [{at: 0, clip: 'idle', fade: 0}];
};
const pathFor = (who: 'bapak' | 'dina' | 'ibu'): PathKey[] => {
  const base: PathKey[] = CAST[who].flatMap((st, i) => (st ? [{at: f(SHOTS[i].from), x: st.x, z: st.z, rotY: st.rot, y: 0}] : []));
  if (who !== 'dina') return base;
  // Dina walks from the back of the street toward the camera during ayat 155, then stands
  return [
    ...base.filter((k) => k.at < f(46.5)),
    {at: f(46.5), x: 0.1, z: -3.2, rotY: 0, y: 0},
    {at: f(53.0), x: 0.0, z: 0.0, rotY: 0, y: 0},
    {at: f(72.9), x: 0.0, z: 0.0, rotY: 0, y: 0},
  ];
};

// ---------- overlays ----------

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.0, 3.0, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 420, background: 'rgba(3,5,10,0.35)'}}>
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>TADABBUR</div>
      <div style={{fontFamily: 'Amiri Quran', fontSize: 110, lineHeight: 1.7, color: '#fff3dc', direction: 'rtl', textShadow: SHADOW}}>سُورَةُ الْبَقَرَةِ</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 46, letterSpacing: 2, color: '#fff6e4', textShadow: SHADOW, marginTop: 6}}>QS. Al-Baqarah [2]: 153–157</div>
      <div style={{width: 300, height: 2, background: GOLD, margin: '26px 0 22px'}} />
      <div style={{fontFamily: 'Noto Serif', fontStyle: 'italic', fontSize: 40, color: '#ffe6c4', textShadow: SHADOW}}>Sabar Menunggu Jawaban</div>
      <div style={{fontFamily: 'Inter', fontWeight: 500, fontSize: 24, letterSpacing: 2, color: '#e8dccb', textShadow: SHADOW, marginTop: 30}}>Tilawah: Shidqi Abu Usamah</div>
    </AbsoluteFill>
  );
};

const AYAT = [
  {from: CUE.Q153, to: CUE.Q153 + 13.6, n: '153', ar: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    id: 'Wahai orang-orang yang beriman, jadikanlah sabar dan salat sebagai penolongmu. Sesungguhnya Allah beserta orang-orang yang sabar.'},
  {from: CUE.Q155, to: CUE.Q155 + 18.1, n: '155', ar: 'وَلَنَبْلُوَنَّكُم بِشَيْءٍ مِّنَ الْخَوْفِ وَالْجُوعِ وَنَقْصٍ مِّنَ الْأَمْوَالِ وَالْأَنفُسِ وَالثَّمَرَاتِ ۗ وَبَشِّرِ الصَّابِرِينَ',
    id: 'Dan Kami pasti akan menguji kamu dengan sedikit ketakutan, kelaparan, kekurangan harta, jiwa, dan buah-buahan. Dan sampaikanlah kabar gembira kepada orang-orang yang sabar.'},
  {from: CUE.Q156, to: CUE.Q156 + 17.6, n: '156', ar: 'الَّذِينَ إِذَا أَصَابَتْهُم مُّصِيبَةٌ قَالُوا إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ',
    id: '(Yaitu) orang-orang yang apabila ditimpa musibah, mereka berkata: "Sesungguhnya kami adalah milik Allah dan kepada-Nya kami kembali."'},
  {from: CUE.Q157, to: CUE.Q157 + 15.3, n: '157', ar: 'أُولَٰئِكَ عَلَيْهِمْ صَلَوَاتٌ مِّن رَّبِّهِمْ وَرَحْمَةٌ ۖ وَأُولَٰئِكَ هُمُ الْمُهْتَدُونَ',
    id: 'Mereka itulah yang mendapat keberkahan yang sempurna dan rahmat dari Tuhannya, dan mereka itulah orang-orang yang mendapat petunjuk.'},
];

const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const a = AYAT.find((x) => s >= x.from && s < x.to);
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

/** narration and dialogue lines, shown as captions in the lower third */
const LINES: {from: number; to: number; who?: string; text: string}[] = [
  {from: CUE.N1, to: CUE.N1 + 2.9, text: 'Ada penantian yang tidak punya jadwal.'},
  {from: CUE.D1, to: CUE.D1 + 1.8, who: 'Dina', text: 'Belum ada juga, Bu.'},
  {from: CUE.D2, to: CUE.D2 + 4.0, who: 'Ibu', text: 'Sabar, Nak. Pengumumannya bukan Ibu yang menentukan.'},
  {from: CUE.N2, to: CUE.N2 + 5.2, text: 'Sudah berbulan-bulan Bapak Hasan berdoa agar warungnya bisa bertahan.'},
  {from: CUE.N3, to: CUE.N3 + 5.6, text: 'Menunggu itu berat, karena kita merasa sudah berusaha, tapi hasilnya belum kelihatan.'},
  {from: CUE.D3, to: CUE.D3 + 4.3, who: 'Bapak Hasan', text: 'Kadang doa terasa seperti surat yang belum dibalas.'},
  {from: CUE.N4, to: CUE.N4 + 7.2, text: 'Allah tidak menjanjikan hidup tanpa ujian. Yang dijanjikan-Nya adalah kabar gembira bagi orang yang sabar.'},
  {from: CUE.D4, to: CUE.D4 + 4.0, who: 'Dina', text: 'Innā lillāhi wa innā ilaihi rāji‘ūn.'},
  {from: CUE.N5, to: CUE.N5 + 6.0, text: 'Ucapan itu bukan tanda menyerah. Itu tanda hati yang pulang kepada Allah dengan lapang.'},
  {from: CUE.D5, to: CUE.D5 + 5.3, who: 'Bapak Hasan', text: 'Doa Bapak juga belum dijawab dengan cara yang Bapak mau. Tapi warung ini masih buka tiap pagi.'},
  {from: CUE.D6, to: CUE.D6 + 4.9, who: 'Dina', text: 'Berarti jawabannya ada, cuma bukan yang kita bayangkan.'},
  {from: CUE.N6, to: CUE.N6 + 6.9, text: 'Jawaban doa tidak selalu datang seperti yang kita minta. Kadang ia datang sebagai petunjuk ke jalan lain.'},
  {from: CUE.P1, to: CUE.P1 + 5.9, text: 'Sabar bukan diam menunggu. Sabar adalah tetap berjalan sambil menunggu.'},
];

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const L = LINES.find((x) => s >= x.from && s < x.to);
  if (!L) return null;
  const o = interpolate(frame, [f(L.from), f(L.from) + 8, f(L.to) - 8, f(L.to)], [0, 1, 1, 0], cl);
  const hasAyat = AYAT.some((a) => s >= a.from && s < a.to);
  if (hasAyat) return null;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: 80, right: 80, bottom: 250, textAlign: 'center'}}>
        {L.who && <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, letterSpacing: 3, color: GOLD, textShadow: SHADOW, marginBottom: 10}}>{L.who.toUpperCase()}</div>}
        <div style={{fontFamily: 'Noto Serif', fontWeight: L.who ? 600 : 400, fontStyle: L.who ? 'normal' : 'italic', fontSize: 44, lineHeight: 1.35, color: '#fff8ea', textShadow: SHADOW}}>{L.text}</div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(3.4), f(4.0), f(ENDCARD_FROM) - 14, f(ENDCARD_FROM) - 6], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 239, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, color: '#f4efe6'}}>
        Tadabur&nbsp;<span style={{color: '#ec8a3c'}}>Qur’an</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62}} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  if (frame < e - 14) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 12], [0, 1], cl);
  const mark = interpolate(k, [4, 22], [0, 1], cl);
  const text = interpolate(k, [16, 32], [0, 1], cl);
  const glow = 0.55 + 0.45 * interpolate(k, [18, 40, 80], [0, 1, 0.6], cl);
  return (
    <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 540 - 220, top: 760 - 240, width: 440, height: 440, borderRadius: '50%', background: 'radial-gradient(circle, rgba(214,170,80,0.16) 0%, rgba(214,170,80,0) 65%)', opacity: glow * mark}} />
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 606, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 934, width: 562, opacity: text}} />
    </AbsoluteFill>
  );
};

// ---------- composition ----------

export const Sabar: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    bapak: 'models/sabar/bapak_hasan.glb', dina: 'models/sabar/dina.glb', ibu: 'models/sabar/ibu.glb',
  });
  const s = frame / FPS;
  const inShot = (who: 'bapak' | 'dina' | 'ibu') => CAST[who][shotIndex(s)] !== null;
  const fade = interpolate(frame, [0, 12], [1, 0], cl);
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.05, far: 200, position: [0, 1.4, 4.4]}}>
        <Director />
        {SHOTS[shotIndex(frame / FPS)].world === 'street' && <NightStreet bare />}
        {SHOTS[shotIndex(frame / FPS)].world === 'room' && <HomeRoom warm={0.6} moon={0.5} />}
        {SHOTS[shotIndex(frame / FPS)].world === 'dawn' && <DawnField glow={0.7} />}
        <PostFX grade={GRADE} />
        {fontsReady && chars && (
          <>
            {(['bapak', 'dina', 'ibu'] as const).map((who) => (
              <Character key={who} asset={chars[who]} clips={clipsFor(who)} path={pathFor(who)} face={faceFor(who)} shading="toon" visible={inShot(who)} />
            ))}
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      {fontsReady && (
        <>
          <TitleCard />
          <Captions />
          <AyahCard />
          <Watermark />
          <EndCard />
        </>
      )}
      <AbsoluteFill style={{background: '#000', opacity: fade, pointerEvents: 'none'}} />
      <Audio src={staticFile('audio/sabar/sabar_voice_master.wav')} />
      <Audio src={staticFile('audio/rain-loop.wav')} volume={0.16} loop />
    </AbsoluteFill>
  );
};
