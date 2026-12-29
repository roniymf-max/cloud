import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {R15Set, R15Place} from '../components/r15/R15Sets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Kisah Renungan #15 — "Memulai Ulang dari Nol, Tanpa Merasa Kalah" (9:16, 30 fps, 138.0 s / 4,140 frames).
 * Trilogy 2 Konsep 1 (Tema: "Memulai Ulang dari Nol, Tanpa Merasa Kalah").
 * PBR Realistic Mode (shading="real") with distinct character Pak Hendra (hendra_mh.glb).
 * Voiceover: Gemini TTS "Puck" (public/audio/r15/narration.mp3).
 * SFX & Emotional Score: public/audio/r15/bg_mix.mp3.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION15 = f(160.0);
const ENDCARD_FROM = 154.8;

type V3 = [number, number, number];
type Shot = {from: number; place: R15Place; p0: V3; p1: V3; l0: V3; l1: V3; fov: number; orbitDeg?: number};

const SHOTS: Shot[] = [
  // Act 1 (0 - 31.0s): Low-angle hero shot across curb rain-puddle -> smooth dolly-in -> slow orbital tracking arc (+16 deg)!
  {from: 0.0, place: 'ruko', p0: [2.15, 0.76, 1.95], p1: [1.55, 0.92, 1.25], l0: [-0.05, 1.18, -2.25], l1: [0.0, 1.16, -2.30], fov: 46},
  {from: 15.5, place: 'ruko', p0: [-1.75, 1.02, 1.35], p1: [-1.45, 1.08, 0.92], l0: [0.05, 1.18, -2.20], l1: [0.02, 1.16, -2.15], fov: 44, orbitDeg: 16},
  // Act 2 (31.0 - 62.6s): Low-angle dolly-in -> slow orbital pullback across misty street
  {from: 31.0, place: 'ruko', p0: [1.45, 0.84, 2.05], p1: [1.15, 0.98, 1.52], l0: [-0.05, 1.16, -1.20], l1: [-0.08, 1.16, -1.10], fov: 44},
  {from: 46.5, place: 'ruko', p0: [-1.45, 0.92, 1.95], p1: [-1.95, 1.22, 2.85], l0: [0.0, 1.18, -1.40], l1: [0.0, 1.26, -1.75], fov: 48, orbitDeg: -14},
  // Act 3 (62.6 - 94.0s): Rule-of-thirds mosque serambi wide framing + slow orbital tracking arc (zero pillar occlusion!)
  {from: 62.6, place: 'serambi', p0: [1.12, 1.22, -0.35], p1: [0.95, 1.24, -0.58], l0: [-0.14, 1.16, -2.28], l1: [-0.08, 1.18, -2.28], fov: 48, orbitDeg: -12},
  {from: 73.5, place: 'serambi', p0: [-1.08, 1.20, -0.45], p1: [-0.88, 1.24, -0.68], l0: [0.08, 1.20, -2.28], l1: [0.05, 1.24, -2.28], fov: 46, orbitDeg: 14},
  {from: 84.5, place: 'serambi', p0: [0.98, 1.22, -0.48], p1: [1.18, 1.34, -0.22], l0: [0.0, 1.22, -2.28], l1: [0.0, 1.28, -2.28], fov: 48},
  // Act 4 (94.0 - 132.2s): Wooden morning coffee cart — smooth dolly-in -> slow orbital tracking around steaming kettle & Pak Hendra
  {from: 94.0, place: 'gerobak', p0: [1.95, 1.38, 1.55], p1: [1.48, 1.34, 0.98], l0: [-0.25, 1.24, -1.75], l1: [-0.22, 1.22, -1.80], fov: 46},
  {from: 113.0, place: 'gerobak', p0: [-1.85, 1.32, 1.05], p1: [-1.45, 1.36, 0.72], l0: [-0.15, 1.26, -1.78], l1: [-0.12, 1.28, -1.82], fov: 46, orbitDeg: 18},
  // Act 5 (132.2 - 160.0s): Epic Kodak Vision3 Golden Hour low-angle hero -> slow orbital crane shot!
  {from: 132.2, place: 'gerobak_dawn', p0: [2.05, 1.08, 1.95], p1: [1.65, 1.18, 1.55], l0: [0.34, 1.28, -1.35], l1: [0.38, 1.32, -1.35], fov: 48},
  {from: 143.5, place: 'gerobak_dawn', p0: [-0.30, 1.12, 2.65], p1: [-0.58, 1.44, 3.55], l0: [0.42, 1.28, -1.40], l1: [0.36, 1.44, -1.65], fov: 48, orbitDeg: 14},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 160.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

// Kodak Vision3 Cinematic Color Grading (Teal Shadows + Warm Orange/Amber Highlights + Subtle Halation Bloom)
const GRADES: Record<R15Place, Grade> = {
  ruko: {sat: 0.96, shadow: [-0.045, 0.01, 0.065], highlight: [0.14, 0.07, -0.03], contrast: 1.24, lift: 0.0, vignette: 0.72, bloom: 0.30, dof: 0.11},
  serambi: {sat: 0.98, shadow: [-0.04, 0.01, 0.055], highlight: [0.14, 0.075, -0.03], contrast: 1.22, lift: 0.0, vignette: 0.68, bloom: 0.30, dof: 0.11},
  gerobak: {sat: 1.04, shadow: [-0.03, 0.008, 0.04], highlight: [0.14, 0.08, -0.035], contrast: 1.20, lift: 0.006, vignette: 0.62, bloom: 0.22, dof: 0.10},
  gerobak_dawn: {sat: 1.08, shadow: [-0.025, 0.006, 0.03], highlight: [0.14, 0.085, -0.04], contrast: 1.18, lift: 0.006, vignette: 0.58, bloom: 0.20, dof: 0.09},
};

// ---------- Pak Hendra Skeletal Clips, Exact Non-Clipping World Path & Expressions ----------

const CLIPS: ClipKey[] = [
  // Acts 1-2: Standing quietly before locked metal shutter -> steps onto damp street in quiet reflection
  {at: f(0.0), clip: 'idle', fade: 0},
  {at: f(12.0), clip: 'look_down', fade: 22},
  {at: f(30.5), clip: 'walk', fade: 14},
  {at: f(34.5), clip: 'idle', fade: 20},
  {at: f(43.0), clip: 'worried', fade: 22},
  // Act 3: Village mosque serambi — seated cleanly on teak bench (y = 0.25, z = -2.24 -> ZERO clipping!)
  {at: f(62.6), clip: 'sit_slump', fade: 8},
  {at: f(72.5), clip: 'sit_look_up', fade: 22},
  {at: f(83.5), clip: 'sit_dua_in', loop: false, fade: 18},
  {at: f(85.5), clip: 'sit_dua', fade: 18},
  // Act 4: Behind humble wooden morning coffee cart — arranging cups & kettle with calm dignity
  {at: f(94.0), clip: 'arrange', fade: 8},
  {at: f(115.0), clip: 'stand_resolve', fade: 22},
  // Act 5: Walks around beside cart into golden sunrise -> grateful peaceful dua!
  {at: f(132.2), clip: 'walk', fade: 14},
  {at: f(136.0), clip: 'stand_resolve', fade: 20},
  {at: f(142.5), clip: 'dua_in', loop: false, fade: 18},
  {at: f(144.5), clip: 'dua', fade: 18},
];

const PATH: PathKey[] = [
  // Acts 1-2: Porch top is y = 0.16 (z = -3.4 .. -1.8), street is y = 0.0
  {at: f(0.0), x: 0.0, y: 0.16, z: -2.25, rotY: Math.PI},
  {at: f(28.0), x: 0.0, y: 0.16, z: -2.25, rotY: Math.PI},
  {at: f(30.5), x: 0.0, y: 0.16, z: -2.15, rotY: 0.18},
  {at: f(34.5), x: -0.05, y: 0.0, z: -0.95, rotY: 0.20, lin: true},
  {at: f(62.55), x: -0.05, y: 0.0, z: -0.95, rotY: 0.20},
  // Act 3: Serambi deck top y = 0.24, bench front edge z = -2.34 -> seated cleanly at y = 0.25, z = -2.24!
  {at: f(62.6), x: 0.0, y: 0.25, z: -2.24, rotY: 0.14},
  {at: f(93.95), x: 0.0, y: 0.25, z: -2.24, rotY: 0.14},
  // Act 4: Behind wooden gerobak counter (cart back edge z = -2.09) -> standing cleanly at z = -2.38!
  {at: f(94.0), x: -0.22, y: 0.0, z: -2.38, rotY: 0.10},
  {at: f(132.15), x: -0.22, y: 0.0, z: -2.38, rotY: 0.10},
  // Act 5: Walks around right side of cart to stand proudly beside it in golden dawn!
  {at: f(132.2), x: 0.85, y: 0.0, z: -2.25, rotY: 0.15},
  {at: f(136.0), x: 0.82, y: 0.0, z: -1.18, rotY: 0.24, lin: true},
  {at: f(160.0), x: 0.82, y: 0.0, z: -1.18, rotY: 0.20},
];

const FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.55, smile: 0.0},
  {at: f(36.0), sad: 0.72, smile: 0.0},
  {at: f(63.0), sad: 0.65, smile: 0.0},
  {at: f(78.0), sad: 0.25, smile: 0.08},
  {at: f(95.0), sad: 0.0, smile: 0.24},
  {at: f(133.0), sad: 0.0, smile: 0.38},
  {at: f(150.0), sad: 0.0, smile: 0.45},
];

// Subtle organic per-frame micro-motion
const onHendraPose = (root: THREE.Object3D, frame: number) => {
  const s = frame / FPS;
  const add = (name: string, x: number, y: number, z: number) => {
    const o = root.getObjectByName(name);
    if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  };
  if (s >= 62.6 && s < 72.5) {
    // Gentle heavy breathing sigh while sitting on the quiet mosque serambi
    const sigh = Math.sin((s - 62.6) * 1.3);
    add('Spine', 0.03 + 0.016 * sigh, 0.0, 0.0);
    add('Head', 0.025 * sigh, 0.035 * Math.sin(s * 0.8), 0.0);
  } else if (s >= 136.0) {
    // Calm head held high catching the golden January sunrise
    add('Neck', -0.06, 0.03, 0.0);
    add('Head', -0.08, 0.04 * Math.sin(s * 0.6), 0.0);
  }
};

// ---------- Subtitle Cues synced 1:1 with public/audio/r15/cues_synced.json (160.0s / 4,800 frames) ----------

const CUES = [
  // Act 1 (2.88 - 29.88)
  {from: 2.88, to: 7.45, text: 'Awal Januari seharusnya terasa seperti awal yang baru…'},
  {from: 7.45, to: 12.22, text: 'tapi bagi sebagian orang, tahun baru justru dimulai dengan menutup pintu yang selama ini ia perjuangkan.'},
  {from: 12.22, to: 17.65, text: 'Bunyi gembok yang terkunci di pagi berkabut itu bukan sekadar tanda sebuah usaha berhenti.'},
  {from: 17.65, to: 23.14, text: 'Di baliknya ada tahun-tahun lelah, modal yang habis, dan doa yang sempat terasa tidak didengar.'},
  {from: 23.14, to: 29.88, text: 'Tangan yang dulu membuka pintu ini dengan penuh harapan, pagi ini terpaksa menariknya turun dengan dada yang sesak.'},
  // Act 2 (32.00 - 61.53)
  {from: 32.0, to: 37.2, text: 'Yang paling berat dari jatuh bukanlah kehilangan harta.'},
  {from: 37.2, to: 42.92, text: 'Yang paling berat adalah suara di kepala sendiri yang terus berbisik: “Kamu gagal. Kamu sudah kembali ke titik nol.”'},
  {from: 42.92, to: 48.0, text: 'Rasanya malu bertemu orang-orang. Rasanya berat menatap keluarga di rumah.'},
  {from: 48.0, to: 53.27, text: 'Seolah-olah semua langkah yang pernah kamu tempuh kemarin hilang begitu saja tanpa sisa.'},
  {from: 53.27, to: 61.53, text: 'Padahal di jalan yang dingin itu, langkahmu tidak berhenti karena lemah—kamu hanya sedang kelelahan memikul semua beban sendirian.'},
  // Act 3 (63.64 - 92.77)
  {from: 63.64, to: 72.13, text: 'Tapi tunggu sebentar. Coba duduklah sejenak di serambi masjid saat subuh masih dingin, tarik napas pelan, dan jujurlah pada hatimu sendiri.'},
  {from: 72.13, to: 78.4, text: 'Benarkah kamu benar-benar mulai dari nol? Bukankah kamu kini membawa pengalaman yang dulu tidak kamu punya?'},
  {from: 78.4, to: 84.71, text: 'Bukankah hatimu kini lebih sabar, lebih tahu mana yang harus dijaga, dan lebih dekat kepada Allah?'},
  {from: 84.71, to: 92.77, text: 'Dalam Islam, jatuh bukan berarti kalah. Kalah yang sesungguhnya hanyalah ketika seorang hamba berhenti percaya pada rahmat Tuhannya.'},
  // Act 4 (95.08 - 131.16)
  {from: 95.08, to: 107.68, text: 'Lihatlah ke luar saat fajar mulai pecah. Tidak ada yang memalukan dari memulai kembali dari langkah kecil—dari meja sederhana, modal seadanya, dengan niat yang jauh lebih bersih.'},
  {from: 107.68, to: 117.8, text: 'Kadang Allah menyederhanakan langkah kita, bukan untuk merendahkan, melainkan agar kita kembali mengingat untuk siapa semua ikhtiar ini dijalankan.'},
  {from: 117.8, to: 131.16, text: 'Allah tidak pernah menilai kemuliaan hamba-Nya dari seberapa megah tempat ia berdiri. Allah melihat ketulusan hatinya, kehalalan nafkahnya, dan keberaniannya untuk bangkit lagi.'},
  // Act 5 (133.27 - 154.27)
  {from: 133.27, to: 142.49, text: 'Maka di awal tahun ini, jika kamu harus memulai ulang dari awal… berjalanlah dengan kepala tegak. Kamu tidak sedang mengulang kekalahan.'},
  {from: 142.49, to: 154.27, text: 'Kamu sedang membuka halaman baru bersama Allah—dengan langkah yang lebih tenang, doa yang lebih jujur, dan keyakinan bahwa pintu rezeki-Nya tidak pernah benar-benar tertutup.'},
];

// ---------- Camera Director & Overlays ----------

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const {camera} = useThree();
  const s = frame / FPS;
  const idx = shotIdx(s);
  const sh = SHOTS[idx];
  const span = Math.max(0.01, shotEnd(idx) - sh.from);
  const k = smooth(Math.min(1, Math.max(0, (s - sh.from) / span)));
  const p = mixV(sh.p0, sh.p1, k);
  const l = mixV(sh.l0, sh.l1, k);
  let px = p[0];
  let pz = p[2];
  if (sh.orbitDeg) {
    const rad = ((sh.orbitDeg * Math.PI) / 180) * (k - 0.5);
    const dx = px - l[0];
    const dz = pz - l[2];
    const c = Math.cos(rad);
    const sn = Math.sin(rad);
    px = l[0] + dx * c - dz * sn;
    pz = l[2] + dx * sn + dz * c;
  }
  camera.position.set(px + 0.007 * Math.sin(s * 0.8), p[1] + 0.004 * Math.cos(s * 0.7), pz);
  camera.lookAt(l[0], l[1], l[2]);
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.2, 2.9, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '44px 56px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,20,0.74) 0%, rgba(6,10,20,0) 76%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, letterSpacing: 8, color: GOLD, textShadow: SHADOW}}>
          KISAH RENUNGAN · #15
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 52, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.26, maxWidth: 860}}>
          Memulai Ulang dari Nol, Tanpa Merasa Kalah
        </div>
        <div style={{width: 110, height: 2, background: GOLD, margin: '22px auto 0', opacity: 0.82}} />
      </div>
    </AbsoluteFill>
  );
};

const HikmahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 84.5, 93.0, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          top: 300,
          padding: '26px 36px',
          borderRadius: 18,
          background: 'rgba(10, 14, 24, 0.74)',
          border: '1px solid rgba(232,196,122,0.38)',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 54, lineHeight: 1.42, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 19, letterSpacing: 4, color: GOLD, marginTop: 10}}>
          “JANGANLAH BERPUTUS ASA DARI RAHMAT ALLAH” · QS. AZ-ZUMAR: 53
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const cur = CUES.find((c) => s >= c.from && s < c.to);
  if (!cur) return null;
  const o = win(frame, cur.from, cur.to, 8);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 480,
          background: 'linear-gradient(to top, rgba(4,7,15,0.88) 0%, rgba(4,7,15,0.46) 55%, rgba(4,7,15,0) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 72px 175px',
          textAlign: 'center',
        }}
      >
        <div style={{width: 96, height: 2, background: 'rgba(232,196,122,0.68)', marginBottom: 18}} />
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 34, lineHeight: 1.44, color: '#f7f3eb', textShadow: SHADOW, maxWidth: 910}}>
          {cur.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 2.9, ENDCARD_FROM - 0.3, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 48,
          top: 120,
          height: 48,
          padding: '0 22px',
          borderRadius: 12,
          background: 'rgba(14, 18, 28, 0.78)',
          border: '1px solid rgba(232,196,122,0.28)',
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Inter',
          fontWeight: 700,
          fontSize: 25,
          color: '#f4efe6',
        }}
      >
        Kisah Renungan&nbsp;<span style={{color: GOLD}}>· #15</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 62, top: 112, width: 68, opacity: 0.72}} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  if (frame < e - 12) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 14], [0, 1], cl);
  const mark = interpolate(k, [6, 26], [0, 1], cl);
  const text = interpolate(k, [18, 36], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 610, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 938, width: 562, opacity: text}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 130, textAlign: 'center', fontFamily: 'Inter', fontSize: 18, color: 'rgba(232,220,200,0.52)', opacity: text}}>
        Visual 3D & audio diproduksi berbantuan AI · Diyaul Islah
      </div>
    </AbsoluteFill>
  );
};

// Subtle 35mm Kodak Vision3 film grain overlay (deterministic per-frame seed)
const FilmGrain: React.FC = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 60;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: 0.042, mixBlendMode: 'overlay'}}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <filter id={`r15-grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#r15-grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Main Composition ----------

export const Renungan15: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    hendra: 'models/r15/hendra_mh.glb',
    ruko: 'models/r15/ruko_tutup.glb',
    serambi: 'models/r15/serambi_subuh.glb',
    gerobak: 'models/r15/gerobak_pagi.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const dawn =
    place === 'gerobak'
      ? interpolate(s, [94.0, 132.2], [0.42, 0.78], cl)
      : place === 'gerobak_dawn'
      ? interpolate(s, [132.2, 152.0], [0.78, 1.0], cl)
      : 0.08;

  const fadeIn = interpolate(frame, [0, 18], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION15 - 18, DURATION15], [0, 1], cl);
  const cutDip = Math.max(
    interpolate(s, [62.3, 62.6, 62.9], [0, 0.88, 0], cl),
    interpolate(s, [93.7, 94.0, 94.3], [0, 0.88, 0], cl)
  );

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 46, near: 0.05, far: 160, position: [2.15, 1.56, 2.35]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <R15Set
              place={place}
              dawn={dawn}
              models={{
                ruko: chars.ruko.scene,
                serambi: chars.serambi.scene,
                gerobak: chars.gerobak.scene,
              }}
            />
            <Character
              asset={chars.hendra}
              clips={CLIPS}
              path={PATH}
              face={FACE}
              onPose={onHendraPose}
              shading="real"
              blinkSeed={15}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      <FilmGrain />

      {fontsReady && (
        <>
          <TitleCard />
          <HikmahCard />
          <Captions />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/r15/narration.mp3')} volume={1.0} />
      <Audio src={staticFile('audio/r15/bg_mix.mp3')} volume={0.88} />
    </AbsoluteFill>
  );
};
