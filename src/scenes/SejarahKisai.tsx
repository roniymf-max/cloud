import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey, HoldKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {KisaiSet, KisaiPlace, getAntY} from '../components/kisai/KisaiSets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Sejarah Islam — "Imam Al-Kisa’i: Terlambat Menurut Manusia" (9:16, 30 fps, 149.0 s / 4,470 frames).
 * Trilogy Konsep 2 (Tema: "Akhir Tahun, Tapi Belum Jadi Apa-Apa").
 * Voiceover: Gemini TTS "Puck" (public/audio/kisai/narration.mp3).
 * Foley SFX & Maqam Hijaz Oud/Strings score: public/audio/kisai/bg_mix.mp3.
 * Worlds: Solid beveled Blender 3D Kufah study room (flickering brass oil lamp + mashrabiya),
 *         dusk courtyard with 130+ individual 3D sandstone blocks + live 3D AnimatedAnt + planar water mirror,
 *         and grand vaulted Abbasid Madrasa hall with fluted muqarnas columns & GLSL Baghdad dawn god-rays.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_KISAI = f(149.0);
const ENDCARD_FROM = 144.8;

type V3 = [number, number, number];
type Shot = {
  from: number;
  place: KisaiPlace;
  p0: V3;
  p1: V3;
  l0: V3;
  l1: V3;
  fov: number;
  trackAnt?: boolean;
};

const SHOTS: Shot[] = [
  // Act 1 (0 - 24s): Kufah / Baghdad night study — wide over-shoulder + warm side-profile facing desk, lamp & arched book-niches!
  {from: 0.0, place: 'study', p0: [1.58, 1.46, 1.32], p1: [1.26, 1.40, 0.92], l0: [-0.08, 0.96, -1.55], l1: [-0.05, 0.94, -1.55], fov: 44},
  {from: 13.0, place: 'study', p0: [-1.72, 1.28, -0.58], p1: [-1.42, 1.24, -0.72], l0: [0.18, 0.98, -1.52], l1: [0.14, 0.96, -1.56], fov: 44},
  // Act 2 (24 - 57.5s): Late start at 40, burning the midnight oil with qalam & brass lamp
  {from: 24.0, place: 'study', p0: [1.68, 1.26, -0.55], p1: [1.38, 1.22, -0.68], l0: [-0.18, 0.96, -1.52], l1: [-0.15, 0.94, -1.56], fov: 44},
  {from: 42.5, place: 'study', p0: [-1.05, 1.28, 0.25], p1: [-1.42, 1.46, 1.18], l0: [-0.10, 0.88, -1.52], l1: [-0.04, 0.96, -1.58], fov: 46},
  // Act 3 (57.5 - 94.5s): Dusk courtyard — wide showing bench, 3D stone wall, amphorae, water basin & dusk sky -> HERO MACRO 3D ANT!
  {from: 57.5, place: 'courtyard', p0: [1.65, 1.62, 3.25], p1: [0.98, 1.56, 2.42], l0: [-0.95, 1.18, -1.65], l1: [-1.12, 1.14, -1.68], fov: 48},
  {from: 70.0, place: 'courtyard', p0: [-0.55, 1.38, 0.65], p1: [0.22, 1.32, -0.35], l0: [0.10, 1.12, -2.35], l1: [0.26, 1.22, -2.35], fov: 42},
  // Dedicated dynamic macro tracking shot following the 3D ant climbing, slipping twice & conquering the 3D stone blocks!
  {from: 75.5, place: 'courtyard', p0: [0.76, 1.35, -1.36], p1: [0.68, 1.45, -1.42], l0: [0.28, 1.32, -2.36], l1: [0.28, 1.40, -2.36], fov: 40, trackAnt: true},
  {from: 90.5, place: 'courtyard', p0: [0.85, 1.50, 2.15], p1: [0.45, 1.56, 1.65], l0: [-0.95, 1.28, -1.75], l1: [-0.85, 1.32, -1.85], fov: 46},
  // Act 4 (94.5 - 120s): Grand Abbasid Madrasa Hall — wider architectural framing showing fluted columns, muqarnas, vault arches & lectern
  {from: 94.5, place: 'madrasa', p0: [-2.05, 1.72, 3.15], p1: [-1.55, 1.64, 2.25], l0: [0.15, 1.56, -1.85], l1: [0.22, 1.54, -1.90], fov: 48},
  {from: 107.5, place: 'madrasa', p0: [2.15, 1.68, 2.45], p1: [1.68, 1.62, 1.75], l0: [0.18, 1.56, -1.85], l1: [0.14, 1.58, -1.95], fov: 48},
  // Act 5 (120 - 149s): Golden Baghdad Dawn — One of the Seven Imams of Qira'at, GLSL volumetric god-rays & grand vaulted sanctuary!
  {from: 120.0, place: 'madrasa_dawn', p0: [-1.75, 1.68, 2.65], p1: [-1.32, 1.72, 2.05], l0: [0.12, 1.62, -1.85], l1: [0.06, 1.68, -2.05], fov: 48},
  {from: 133.5, place: 'madrasa_dawn', p0: [1.15, 1.68, 2.15], p1: [1.45, 2.12, 3.85], l0: [0.04, 1.64, -1.85], l1: [0.0, 2.05, -2.60], fov: 50},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 149.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

const GRADES: Record<KisaiPlace, Grade> = {
  study: {sat: 0.98, shadow: [-0.03, 0.0, 0.05], highlight: [0.10, 0.05, -0.02], contrast: 1.18, lift: 0.0, vignette: 0.74, bloom: 0.22, dof: 0.14},
  courtyard: {sat: 1.02, shadow: [-0.02, -0.01, 0.04], highlight: [0.12, 0.06, -0.03], contrast: 1.20, lift: 0.01, vignette: 0.68, bloom: 0.20, dof: 0.08},
  madrasa: {sat: 0.98, shadow: [-0.03, 0.0, 0.05], highlight: [0.10, 0.06, -0.02], contrast: 1.18, lift: 0.0, vignette: 0.72, bloom: 0.28, dof: 0.14},
  madrasa_dawn: {sat: 1.05, shadow: [-0.01, 0.0, 0.02], highlight: [0.14, 0.09, -0.03], contrast: 1.16, lift: 0.01, vignette: 0.62, bloom: 0.34, dof: 0.12},
};

// ---------- Imam Al-Kisa'i Skeletal Clips, World Path & Facial Expressions ----------

const CLIPS: ClipKey[] = [
  // Acts 1-2: Seated on the floor cushion at the low cedarwood desk writing & studying under the oil lamp
  {at: f(0.0), clip: 'heel_read', fade: 0},
  {at: f(14.0), clip: 'sit_write_qalam', fade: 20},
  {at: f(28.0), clip: 'heel_read', fade: 20},
  {at: f(36.0), clip: 'sit_tired', fade: 20},
  {at: f(44.0), clip: 'sit_write_qalam', fade: 20},
  // Act 3: Dusk courtyard — exhausted on the carved stone bench -> gazes at ant -> rises with resolve!
  {at: f(57.5), clip: 'sit_slump', fade: 8},
  {at: f(69.5), clip: 'sit_look_up', fade: 22},
  {at: f(90.0), clip: 'stand_resolve', fade: 18},
  // Act 4: Grand Abbasid Madrasa — walks in carrying book, studies beside carved lectern
  {at: f(94.5), clip: 'walk_book', fade: 8},
  {at: f(99.5), clip: 'stand_resolve', fade: 20},
  {at: f(107.5), clip: 'stand_read', fade: 20},
  // Act 5: Golden Baghdad Dawn — teaching as Imam of Qira'at & Nahwu, closing in grateful dua
  {at: f(120.0), clip: 'talk', fade: 20},
  {at: f(133.5), clip: 'dua_in', loop: false, fade: 16},
  {at: f(135.5), clip: 'dua', fade: 18},
];

// Held 3D objects with natural finger-curled grip (reed pen qalam + open Arabic manuscript codex)
const HOLDS: HoldKey[] = [
  {from: f(0.0), to: f(13.8), item: 'book', hand: 'R'},
  {from: f(14.1), to: f(27.8), item: 'qalam', hand: 'R'},
  {from: f(28.2), to: f(35.8), item: 'book', hand: 'R'},
  {from: f(44.2), to: f(57.3), item: 'qalam', hand: 'R'},
  {from: f(94.5), to: f(99.6), item: 'book', hand: 'R'},
  {from: f(107.4), to: f(119.8), item: 'book', hand: 'R'},
];

const SPEECH: [number, number][] = [[f(120.8), f(133.2)]];

// Organic per-frame skeletal micro-expression layer (calligraphy flow, tender head-hold, ant gaze tracking, bilateral teacher flow)
const onKisaiPose = (root: THREE.Object3D, frame: number) => {
  const s = frame / FPS;
  const add = (name: string, x: number, y: number, z: number) => {
    const o = root.getObjectByName(name);
    if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  };

  // 1. Arabic qalam calligraphy wrist & forearm glide cleanly ABOVE the desk top (Acts 1-2 writing)
  if ((s >= 14.0 && s < 27.8) || (s >= 44.0 && s < 57.4)) {
    const stroke = Math.sin(s * 2.6) * 0.5 + Math.sin(s * 5.2) * 0.25;
    add('UpperArm_R', -0.08, 0.0, 0.0);
    add('Forearm_R', -0.06 + 0.03 * Math.sin(s * 1.4), 0.05 * stroke, 0.0);
    add('Hand_R', 0.05 * Math.cos(s * 2.6), 0.04 * stroke, -0.03 * stroke);
    add('Head', 0.02 * Math.sin(s * 1.1), 0.04 * Math.sin(s * 0.85), 0.0);
  }

  // 2. Tender, weighted "holding head in despair" gesture on the courtyard stone bench (57.5s .. 69.5s)
  if (s >= 57.5 && s < 69.5) {
    const sigh = Math.sin((s - 57.5) * 1.35);
    const shake = Math.sin((s - 57.5) * 0.95) * 0.045;
    // Gently cup forearms & palms closer to the temples/forehead (never hovering awkwardly out in air)
    add('Spine', 0.045 + 0.018 * sigh, 0.0, 0.0);
    add('Chest', 0.055 + 0.020 * sigh, 0.0, 0.0);
    add('Head', 0.03 * sigh, shake, 0.020 * Math.cos(s * 0.7));
    add('UpperArm_L', 0.14, -0.14, 0.10);
    add('UpperArm_R', 0.14, 0.14, -0.10);
    add('Forearm_L', 0.26 + 0.025 * sigh, 0.12, -0.08);
    add('Forearm_R', 0.26 + 0.025 * sigh, -0.12, 0.08);
    add('Hand_L', 0.16, -0.08, 0.12);
    add('Hand_R', 0.16, 0.08, -0.12);
  }

  // 3. Live head & neck gaze tracking the 3D ant climbing & slipping on the stone wall (69.5s .. 89.9s)
  if (s >= 69.5 && s < 89.9) {
    const {y: antY, slip} = getAntY(s);
    const pitch = -Math.min(0.32, Math.max(-0.08, (antY - 1.15) * 0.14));
    add('Neck', pitch * 0.45, 0.04, 0.0);
    add('Head', pitch * 0.55 + (slip ? 0.06 : 0.0), 0.06, slip ? 0.04 : 0.0);
  }

  // 4. Natural BILATERAL scholar teaching gesture in the Grand Abbasid Madrasa (120.0s .. 133.5s)
  if (s >= 120.0 && s < 133.5) {
    const flow = Math.sin(s * 1.55);
    const flowLag = Math.sin(s * 1.55 - 0.38);
    add('Chest', 0.025 * flow, 0.045 * Math.sin(s * 0.72), 0.0);
    add('Head', 0.03 * Math.sin(s * 1.1), 0.06 * Math.sin(s * 0.65), 0.02 * flow);
    // Lift left arm naturally forward into an expressive open-teaching posture instead of hanging stiffly!
    add('UpperArm_L', 0.32 + 0.06 * flow, -0.10, 0.14);
    add('Forearm_L', 0.48 + 0.08 * flowLag, 0.12, 0.08);
    add('Hand_L', 0.12 * flowLag, -0.10, 0.08 * flow);
    // Smooth right-hand teaching arc
    add('UpperArm_R', -0.12 - 0.05 * flow, -0.08, -0.06);
    add('Forearm_R', -0.16 + 0.08 * flow, 0.06 * flowLag, 0.0);
    add('Hand_R', 0.10 * flowLag, 0.08 * flow, -0.06 * flowLag);
  }
};

const PATH: PathKey[] = [
  // Acts 1-2: Seated cleanly ON TOP of FloorCushion (top y = 0.18) with ZERO leg/arm clipping into cushion or desk!
  {at: f(0.0), x: 0.0, y: 0.185, z: -0.94, rotY: Math.PI},
  {at: f(13.8), x: 0.0, y: 0.185, z: -0.94, rotY: Math.PI},
  {at: f(14.3), x: 0.0, y: 0.02, z: -0.94, rotY: Math.PI},
  {at: f(27.8), x: 0.0, y: 0.02, z: -0.94, rotY: Math.PI},
  {at: f(28.3), x: 0.0, y: 0.185, z: -0.94, rotY: Math.PI},
  {at: f(35.8), x: 0.0, y: 0.185, z: -0.94, rotY: Math.PI},
  {at: f(36.3), x: 0.0, y: 0.02, z: -0.94, rotY: Math.PI},
  {at: f(57.45), x: 0.0, y: 0.02, z: -0.94, rotY: Math.PI},
  // Act 3: Dusk courtyard — seated cleanly ON TOP of carved stone bench (z = -1.28 clears bench edge completely!)
  {at: f(57.5), x: -1.58, y: 0.05, z: -1.28, rotY: 0.42},
  {at: f(89.95), x: -1.58, y: 0.05, z: -1.28, rotY: 0.72},
  // Rises beside bench looking toward the conquered stone wall!
  {at: f(90.0), x: -1.18, y: 0.0, z: -1.22, rotY: 1.42},
  {at: f(94.45), x: -1.18, y: 0.0, z: -1.22, rotY: 1.42},
  // Acts 4-5: Grand Abbasid Madrasa — walks toward carved lectern (0.88, 0, -1.55), stands & teaches
  {at: f(94.5), x: -0.75, y: 0.0, z: -0.15, rotY: 2.55},
  {at: f(99.5), x: 0.14, y: 0.0, z: -1.52, rotY: 0.42, lin: true},
  {at: f(119.95), x: 0.14, y: 0.0, z: -1.52, rotY: 0.35},
  {at: f(120.0), x: 0.10, y: 0.0, z: -1.52, rotY: 0.22},
  {at: f(149.0), x: 0.10, y: 0.0, z: -1.52, rotY: 0.18},
];

const FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.35, smile: 0.0},
  {at: f(36.0), sad: 0.72, smile: 0.0},
  {at: f(45.0), sad: 0.45, smile: 0.0},
  {at: f(58.0), sad: 0.80, smile: 0.0},
  {at: f(76.0), sad: 0.25, smile: 0.0},
  {at: f(90.5), sad: 0.0, smile: 0.22},
  {at: f(107.5), sad: 0.0, smile: 0.28},
  {at: f(122.0), sad: 0.0, smile: 0.42},
  {at: f(140.0), sad: 0.0, smile: 0.48},
];

// ---------- Subtitle Cues synced 1:1 with public/audio/kisai/cues_synced.json ----------

const CUES = [
  // Act 1 (2.73 - 22.35)
  {from: 2.73, to: 8.92, text: 'Di akhir tahun ini, mungkin kamu sedang berbisik dalam hati: “Aku sudah terlalu terlambat untuk mulai dari nol.”'},
  {from: 8.92, to: 15.94, text: 'Jika rasa itu sedang menekan dadamu, mari menengok ke Kufah dan Baghdad, lebih dari seribu dua ratus tahun lalu.'},
  {from: 15.94, to: 22.35, text: 'Di sana pernah hidup seorang laki-laki bernama Ali bin Hamzah—yang kelak dikenal dunia Islam sebagai Imam Al-Kisa’i.'},
  // Act 2 (24.35 - 56.24)
  {from: 24.35, to: 29.8, text: 'Tahukah kamu? Di masa mudanya, Al-Kisa’i bukanlah seorang ulama besar.'},
  {from: 29.8, to: 36.07, text: 'Ia baru mulai belajar ilmu bahasa dan nahwu saat usianya sudah dewasa—sebagian riwayat menyebut sekitar 40 tahun.'},
  {from: 36.07, to: 43.86, text: 'Suatu hari, ia salah mengucapkan kalimat di hadapan orang-orang. Mereka menertawakannya karena dianggap tak paham kaidah bahasa.'},
  {from: 43.86, to: 49.6, text: 'Dari rasa malu yang perih itulah ia bertekad belajar. Malam demi malam ia duduk di depan pelita minyak, memegang pena kayu,'},
  {from: 49.6, to: 56.24, text: 'mengulang pelajaran yang bagi anak muda terasa mudah… tapi baginya terasa begitu berat.'},
  // Act 3 (58.24 - 93.30)
  {from: 58.24, to: 64.1, text: 'Hingga suatu sore, lelah dan putus asa datang bersamaan. Hafalannya terasa buntu. Usianya terus bertambah.'},
  {from: 64.1, to: 69.7, text: 'Ia menutup kitabnya dan hampir memutuskan untuk berhenti selamanya.'},
  {from: 69.7, to: 79.26, text: 'Saat duduk termenung di dekat dinding batu tua, matanya tertuju pada seekor semut kecil yang membawa sebutir makanan naik ke atas dinding.'},
  {from: 79.26, to: 86.2, text: 'Semut itu merayap pelan… lalu terpeleset dan jatuh ke tanah. Ia naik lagi… lalu jatuh lagi.'},
  {from: 86.2, to: 93.3, text: 'Berkali-kali ia gagal, tapi tak sekalipun ia meninggalkan bebannya—sampai akhirnya ia berhasil mencapai puncak dinding.'},
  // Act 4 (95.48 - 118.93)
  {from: 95.48, to: 101.2, text: 'Seketika hati Al-Kisa’i bergetar. Ia berkata pada dirinya sendiri:'},
  {from: 101.2, to: 107.33, text: '“Seekor semut yang sekecil ini saja terus mencoba sampai berhasil… mengapa aku yang diberi akal oleh Allah malah memilih menyerah?”'},
  {from: 107.33, to: 113.1, text: 'Sejak hari itu, ia tidak pernah menoleh ke belakang lagi. Ia mengembara mencari guru, mencatat setiap huruf dengan sabar,'},
  {from: 113.1, to: 118.93, text: 'dan tidak lagi peduli pada suara orang yang menyebutnya sudah terlambat.'},
  // Act 5 (120.93 - 144.95)
  {from: 120.93, to: 127.6, text: 'Hasilnya? Pria yang dulu dianggap terlambat itu tumbuh menjadi satu dari tujuh Imam Qira’at terbesar sepanjang sejarah,'},
  {from: 127.6, to: 133.88, text: 'rujukan utama ilmu nahwu di Baghdad, bahkan dipercaya mendidik putra-putra Khalifah Harun ar-Rasyid.'},
  {from: 133.88, to: 139.2, text: 'Jadi di penghujung tahun ini, jangan biarkan usiamu atau lambatnya langkahmu membuatmu berhenti.'},
  {from: 139.2, to: 144.95, text: 'Di hadapan Allah, tidak ada kata terlambat bagi hamba yang mau bangkit dan terus melangkah.'},
];

// ---------- Cinematic Camera Director (with Dynamic Macro Ant Tracking!) ----------

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const {camera} = useThree();
  const s = frame / FPS;
  const idx = shotIdx(s);
  const sh = SHOTS[idx];
  const span = Math.max(0.01, shotEnd(idx) - sh.from);
  const k = smooth(Math.min(1, Math.max(0, (s - sh.from) / span)));

  if (sh.trackAnt) {
    const {y: antY} = getAntY(s);
    const antX = 0.28 + Math.sin(antY * 3.8) * 0.05;
    // Cinema macro angle raking across multiple 3D beveled stone blocks while tracking the tiny determined ant!
    const camX = antX + 0.38 - 0.14 * k;
    const camY = Math.max(0.76, antY + 0.08);
    const camZ = -1.36 + 0.10 * k;
    camera.position.set(camX + 0.005 * Math.sin(s * 1.1), camY + 0.004 * Math.cos(s * 0.9), camZ);
    camera.lookAt(antX, antY + 0.02, -2.36);
  } else {
    const p = mixV(sh.p0, sh.p1, k);
    const l = mixV(sh.l0, sh.l1, k);
    camera.position.set(p[0] + 0.008 * Math.sin(s * 0.85), p[1] + 0.005 * Math.sin(s * 0.65), p[2]);
    camera.lookAt(l[0], l[1], l[2]);
  }

  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// ---------- Typography Overlays ----------

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.2, 2.75, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '44px 56px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,20,0.74) 0%, rgba(6,10,20,0) 76%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, letterSpacing: 8, color: GOLD, textShadow: SHADOW}}>
          SEJARAH ISLAM · BAGHDAD
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 54, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.24, maxWidth: 860}}>
          Imam Al-Kisa’i
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 32, color: '#eadbc0', textShadow: SHADOW, marginTop: 10}}>
          Terlambat Menurut Manusia
        </div>
        <div style={{width: 110, height: 2, background: GOLD, margin: '22px auto 0', opacity: 0.82}} />
      </div>
    </AbsoluteFill>
  );
};

const ScholarCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 16.0, 22.4, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 72,
          top: 290,
          padding: '22px 32px',
          borderRadius: 16,
          background: 'rgba(10, 14, 24, 0.72)',
          border: '1px solid rgba(232,196,122,0.36)',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 48, lineHeight: 1.35, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          الإمامُ الكِسَائِيّ — عليّ بنُ حَمْزَة
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 19, letterSpacing: 4, color: GOLD, marginTop: 8}}>
          119 – 189 H · IMAM QIRA’AT & NAHWU KUFAH–BAGHDAD
        </div>
      </div>
    </AbsoluteFill>
  );
};

const HikmahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 134.0, 144.2, 14);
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
          background: 'rgba(10, 13, 22, 0.72)',
          border: '1px solid rgba(232,196,122,0.40)',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 54, lineHeight: 1.42, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          لَا يَأْسَ مَعَ الصَّبْرِ وَالسَّعْيِ
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 20, letterSpacing: 4, color: GOLD, marginTop: 10}}>
          TIDAK ADA KATA TERLAMBAT DI HADAPAN ALLAH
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
  const o = win(frame, 2.8, ENDCARD_FROM - 0.3, 12);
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
          fontSize: 24,
          color: '#f4efe6',
        }}
      >
        Sejarah Islam&nbsp;<span style={{color: GOLD}}>· Imam Al-Kisa’i</span>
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

// ---------- Main Composition ----------

export const SejarahKisai: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    kisai: 'models/kisai/kisai_mh.glb',
    study: 'models/kisai/baghdad_study.glb',
    courtyard: 'models/kisai/ant_courtyard.glb',
    madrasa: 'models/kisai/baghdad_madrasa.glb',
    ant: 'models/kisai/ant_hero.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const dawn =
    place === 'madrasa'
      ? interpolate(s, [94.5, 120.0], [0.12, 0.44], cl)
      : place === 'madrasa_dawn'
      ? interpolate(s, [120.0, 141.0], [0.62, 1.0], cl)
      : 0.05;

  const fadeIn = interpolate(frame, [0, 18], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION_KISAI - 18, DURATION_KISAI], [0, 1], cl);
  const cutDip = Math.max(
    interpolate(s, [57.2, 57.5, 57.8], [0, 0.88, 0], cl),
    interpolate(s, [94.2, 94.5, 94.8], [0, 0.88, 0], cl),
    interpolate(s, [119.7, 120.0, 120.3], [0, 0.82, 0], cl)
  );

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 44, near: 0.05, far: 160, position: [1.62, 1.48, 1.38]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <KisaiSet
              place={place}
              dawn={dawn}
              models={{
                study: chars.study.scene,
                courtyard: chars.courtyard.scene,
                madrasa: chars.madrasa.scene,
                ant: chars.ant.scene,
              }}
            />
            <Character
              asset={chars.kisai}
              clips={CLIPS}
              path={PATH}
              face={FACE}
              holds={HOLDS}
              speech={SPEECH}
              onPose={onKisaiPose}
              shading="toon"
              blinkSeed={21}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      {fontsReady && (
        <>
          <TitleCard />
          <ScholarCard />
          <HikmahCard />
          <Captions />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/kisai/narration.mp3')} volume={1.0} />
      <Audio src={staticFile('audio/kisai/bg_mix.mp3')} volume={0.88} />
    </AbsoluteFill>
  );
};
