import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {SabarSet, SabarPlace} from '../components/sabar/SabarSets';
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

const GRADES: Record<SabarPlace, Grade> = {
  living: {sat: 0.95, shadow: [-0.02, 0.0, 0.04], highlight: [0.09, 0.05, -0.01], contrast: 1.18, lift: 0.0, vignette: 0.8, bloom: 0.4, dof: 0.35},
  prayer: {sat: 0.8, shadow: [-0.05, 0.02, 0.07], highlight: [0.06, 0.045, 0.0], contrast: 1.28, lift: 0.0, vignette: 0.88, bloom: 0.35, dof: 0.35},
  warung: {sat: 0.92, shadow: [-0.01, 0.0, 0.03], highlight: [0.06, 0.04, 0.0], contrast: 1.15, lift: 0.0, vignette: 0.75, bloom: 0.35, dof: 0.35},
  bedroom: {sat: 0.82, shadow: [-0.05, 0.02, 0.07], highlight: [0.08, 0.045, -0.01], contrast: 1.28, lift: 0.0, vignette: 0.88, bloom: 0.35, dof: 0.35},
  teras: {sat: 0.85, shadow: [-0.05, 0.02, 0.07], highlight: [0.09, 0.05, -0.01], contrast: 1.25, lift: 0.0, vignette: 0.85, bloom: 0.4, dof: 0.35},
  street: {sat: 0.82, shadow: [-0.05, 0.02, 0.07], highlight: [0.08, 0.045, -0.01], contrast: 1.25, lift: 0.0, vignette: 0.85, bloom: 0.4, dof: 0.3},
  opening: {sat: 0.98, shadow: [-0.02, 0.0, 0.04], highlight: [0.1, 0.05, -0.02], contrast: 1.18, lift: 0.0, vignette: 0.78, bloom: 0.55, dof: 0.3},
};

// cue starts (seconds) from cues.json
const CUE = {N1: 3.0, D1: 6.46, D2: 9.24, N2: 14.44, Q153: 20.22, N3: 35.05, D3: 41.55, N4: 46.69, Q155: 54.47,
  D4: 73.93, N5: 78.49, Q156: 85.15, D5: 104.11, D6: 109.69, Q157: 115.24, N6: 131.72, P1: 139.2};

type V3 = [number, number, number];
type Shot = {from: number; to: number; place: SabarPlace; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};
// nineteen shots, each place drawn from the naskah
const SHOTS: Shot[] = [
  {from: 0, to: 3.0, place: 'street', p0: [0.4, 1.6, 8.5], p1: [0.4, 1.5, 7.8], l0: [0, 1.4, -1.5], l1: [0, 1.4, -1.5], fov: 40},
  // 1. Dina waits on the sofa at dusk, Ibu comes to her
  {from: 3.0, to: 8.0, place: 'living', p0: [2.3, 1.55, 2.4], p1: [1.9, 1.45, 1.7], l0: [-0.6, 0.8, -1.4], l1: [-0.7, 0.8, -1.4], fov: 40},
  {from: 8.0, to: 14.4, place: 'living', p0: [0.8, 1.25, 0.9], p1: [0.6, 1.2, 0.6], l0: [-0.8, 0.85, -1.4], l1: [-0.8, 0.85, -1.45], fov: 36},
  // 2. Bapak Hasan at prayer (ayat 153)
  {from: 14.4, to: 20.2, place: 'prayer', p0: [0.9, 1.7, 1.9], p1: [0.7, 1.6, 1.4], l0: [-0.2, 1.2, -2.0], l1: [-0.2, 1.2, -2.0], fov: 40},
  {from: 20.2, to: 27.5, place: 'prayer', p0: [-1.3, 1.45, -2.05], p1: [-1.15, 1.42, -1.9], l0: [0.2, 1.45, -0.85], l1: [0.2, 1.45, -0.85], fov: 34},
  {from: 27.5, to: 34.6, place: 'prayer', p0: [0.25, 3.4, 0.1], p1: [0.25, 3.0, -0.2], l0: [0.2, 0, -0.95], l1: [0.2, 0, -0.95], fov: 44},
  // 3. The empty warung, the clock (N3, D3)
  {from: 34.6, to: 40.5, place: 'warung', p0: [1.6, 1.5, 3.8], p1: [1.2, 1.45, 3.0], l0: [0, 1.1, -1.2], l1: [0, 1.15, -1.2], fov: 38},
  {from: 40.5, to: 46.5, place: 'warung', p0: [-0.6, 1.5, 0.9], p1: [-0.45, 1.48, 0.6], l0: [0.3, 1.55, -1.2], l1: [0.3, 1.6, -1.2], fov: 32},
  // 4. Dina reads the mushaf in her room, rain at the window (ayat 155)
  {from: 46.5, to: 54.4, place: 'bedroom', p0: [1.6, 1.6, 1.4], p1: [1.3, 1.5, 1.0], l0: [-1.3, 0.8, -1.3], l1: [-1.3, 0.8, -1.3], fov: 40},
  {from: 54.4, to: 63.5, place: 'bedroom', p0: [0.1, 1.2, -0.2], p1: [-0.1, 1.15, -0.35], l0: [-1.45, 0.9, -1.2], l1: [-1.45, 0.9, -1.2], fov: 34},
  {from: 63.5, to: 72.9, place: 'bedroom', p0: [1.1, 1.45, -1.6], p1: [0.9, 1.4, -1.7], l0: [-1.3, 0.9, -1.15], l1: [-1.3, 0.9, -1.15], fov: 36},
  // 5. The announcement; Ibu holds her (D4, N5, ayat 156)
  {from: 72.9, to: 78.4, place: 'bedroom', p0: [0.0, 1.15, -0.3], p1: [-0.15, 1.1, -0.45], l0: [-1.45, 0.95, -1.2], l1: [-1.45, 0.95, -1.2], fov: 32},
  {from: 78.4, to: 90.0, place: 'bedroom', p0: [1.4, 1.5, 0.9], p1: [1.0, 1.35, 0.4], l0: [-1.2, 0.8, -1.2], l1: [-1.2, 0.8, -1.2], fov: 38},
  {from: 90.0, to: 103.0, place: 'bedroom', p0: [0.2, 1.1, 0.2], p1: [0.0, 1.05, -0.05], l0: [-1.2, 0.85, -1.2], l1: [-1.2, 0.85, -1.2], fov: 34},
  // 6. The veranda after the rain: the talk (D5, D6, ayat 157)
  {from: 103.0, to: 109.6, place: 'teras', p0: [1.6, 1.4, 3.6], p1: [1.3, 1.35, 2.9], l0: [-1.1, 0.9, -1.4], l1: [-1.1, 0.9, -1.4], fov: 36},
  {from: 109.6, to: 115.2, place: 'teras', p0: [0.4, 1.1, 0.6], p1: [0.2, 1.05, 0.35], l0: [-1.2, 0.95, -1.4], l1: [-1.2, 0.95, -1.4], fov: 34},
  {from: 115.2, to: 131.0, place: 'teras', p0: [0.3, 1.2, 0.9], p1: [0.8, 2.2, 4.2], l0: [-1.2, 0.9, -1.4], l1: [-0.8, 1.3, -1.6], fov: 36},
  // N6: the house from the street; P1: next morning, the shutter goes up
  {from: 131.0, to: 139.0, place: 'street', p0: [0.5, 1.3, 7.5], p1: [0.3, 2.4, 6.5], l0: [0, 1.4, -1.5], l1: [0, 1.5, -1.5], fov: 40},
  {from: 139.0, to: 149.5, place: 'opening', p0: [0.6, 1.3, 3.6], p1: [0.4, 1.4, 2.8], l0: [0, 1.4, -1.2], l1: [0, 1.5, -1.2], fov: 40},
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

// paths: [time, x, z, rotY, jump (cut), y]
type PE = [number, number, number, number, boolean?, number?];
const path = (list: PE[]): PathKey[] => {
  const out: PathKey[] = [];
  list.forEach(([t, x, z, r, jump, y], i) => {
    if (jump && i > 0) out.push({...out[out.length - 1], at: f(t) - 1});
    out.push({at: f(t), x, z, rotY: r, y: y ?? 0});
  });
  return out;
};
const PI = Math.PI;
const TERAS_Y = 0.08;

const DINA_PATH = path([
  [0, -1.15, -1.55, 0], [14.4, -1.15, -1.55, 0],
  [46.5, -1.5, -1.2, PI / 2, true], [103.0, -1.5, -1.2, PI / 2],
  [103.0 + 0.04, -0.85, -1.4, 0, true, TERAS_Y], [149.5, -0.85, -1.4, 0, false, TERAS_Y],
]);
const DINA_CLIPS: ClipKey[] = [
  {at: 0, clip: 'sit_phone_still', fade: 0},
  {at: f(46.5), clip: 'sit_read', fade: 1},
  {at: f(72.9), clip: 'sit_phone_still', fade: 1},
  {at: f(75.2), clip: 'sit_slump', fade: 16},
  {at: f(103.0), clip: 'sit_idle', fade: 1},
  {at: f(109.6), clip: 'sit_talk', fade: 10},
  {at: f(116.5), clip: 'sit_look_up', fade: 18},
];
const DINA_HOLDS = [
  {from: f(0), to: f(14.4), item: 'phone' as const, hand: 'R' as const},
  {from: f(46.5), to: f(72.9), item: 'book' as const, hand: 'R' as const},
  {from: f(72.9), to: f(103.0), item: 'phone' as const, hand: 'R' as const},
];
const DINA_SHADING: 'toon' | 'soft' = 'toon';
const DINA_FACE: FaceKey[] = [{at: f(3.0), sad: 0.35}, {at: f(46.5), sad: 0.5}, {at: f(73.0), sad: 0.9}, {at: f(103.0), sad: 0.4}, {at: f(115.2), sad: 0.05, smile: 0.4}];

const IBU_PATH = path([
  [0, 0.4, -0.85, -2.1], [8.0, 0.4, -0.85, -2.1], [9.0, -0.4, -1.2, -1.9],
  [78.4, 1.6, 0.5, -2.0, true], [81.4, -0.9, -1.15, -PI / 2], [149.5, -0.9, -1.15, -PI / 2],
]);
const IBU_CLIPS: ClipKey[] = [
  {at: 0, clip: 'arrange', fade: 0},
  {at: f(8.0), clip: 'walk', fade: 8},
  {at: f(9.0), clip: 'lean_talk', fade: 10},
  {at: f(78.4), clip: 'walk', fade: 1},
  {at: f(81.4), clip: 'kneel_hug_loop', fade: 12},
];
const IBU_FACE: FaceKey[] = [{at: f(3.0), smile: 0.25}, {at: f(78.4), sad: 0.6}];

const BAPAK_PATH = path([
  [0, 0.2, -0.85, PI], [34.6, 0.2, -0.85, PI],
  [34.6 + 0.04, 0.3, -1.25, 0, true], [46.5, 0.3, -1.25, 0],
  [103.0, -1.55, -1.4, 0, true, TERAS_Y], [139.0, -1.55, -1.4, 0, false, TERAS_Y],
  [139.0 + 0.04, 0.0, 0.35, PI, true], [149.5, 0.0, 0.35, PI],
]);
const BAPAK_CLIPS: ClipKey[] = [
  {at: 0, clip: 'idle', fade: 0},
  {at: f(14.6), clip: 'dua_in', fade: 10},
  {at: f(16.0), clip: 'dua', fade: 14},
  {at: f(34.6), clip: 'arrange', fade: 1},
  {at: f(40.6), clip: 'look_around', fade: 10},
  {at: f(43.2), clip: 'worried', fade: 16},
  {at: f(103.0), clip: 'sit_talk', fade: 1},
  {at: f(110.0), clip: 'sit_idle', fade: 14},
  {at: f(139.0), clip: 'stand_open', fade: 1},
];
const BAPAK_FACE: FaceKey[] = [{at: f(14.4), sad: 0.2}, {at: f(34.6), sad: 0.5}, {at: f(115.2), sad: 0.0, smile: 0.45}];

const ON = {
  dina: (s: number) => (s >= 3.0 && s < 14.4) || (s >= 46.5 && s < 139.0),
  ibu: (s: number) => (s >= 3.0 && s < 14.4) || (s >= 78.4 && s < 103.0),
  bapak: (s: number) => (s >= 14.4 && s < 46.5) || (s >= 103.0 && s < 145.2),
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
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 700, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 55%, rgba(0,0,0,0.72))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: 190, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div style={{fontFamily: 'Amiri Quran', fontSize: 62, lineHeight: 1.75, direction: 'rtl', color: '#fff6e4', textShadow: SHADOW}}>{a.ar}</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 32, lineHeight: 1.3, color: '#ffffff', textShadow: SHADOW, marginTop: 6, maxWidth: 900}}>{a.id}</div>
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
        Tadabbur&nbsp;<span style={{color: '#ec8a3c'}}>Qur’an</span>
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
  const place = SHOTS[shotIndex(s)].place;
  const shutter = interpolate(s, [139.6, 143.5], [0, 1], cl);
  const fade = interpolate(frame, [0, 12], [1, 0], cl);
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.05, far: 200, position: [0, 1.4, 4.4]}}>
        <Director />
        <SabarSet place={place} shutter={place === 'opening' ? shutter : 1} />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <Character asset={chars.dina} clips={DINA_CLIPS} path={DINA_PATH} holds={DINA_HOLDS} face={DINA_FACE} shading={DINA_SHADING} visible={ON.dina(s)} blinkSeed={2} />
            <Character asset={chars.ibu} clips={IBU_CLIPS} path={IBU_PATH} face={IBU_FACE} shading="toon" visible={ON.ibu(s)} blinkSeed={5} />
            <Character asset={chars.bapak} clips={BAPAK_CLIPS} path={BAPAK_PATH} face={BAPAK_FACE} shading="toon" visible={ON.bapak(s)} blinkSeed={9} />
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
