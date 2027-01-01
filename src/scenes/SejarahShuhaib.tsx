import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {ShuhaibSet, ShuhaibPlace, useShuhaibPbr} from '../components/shuhaib/ShuhaibSets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Sejarah Islam — Shuhaib ar-Rumi r.a.: "Beruntunglah Perniagaan Abu Yahya!" (v2 Cinema Overhaul)
 * 9:16, 30 fps, 160.0 s / 4,800 frames.
 * - Multi-character cast: Shuhaib, 2 Quraisy pursuers with blazing torches/spears, 2 welcoming Madinah Ansar companions.
 * - 26 dynamic storytelling film cuts (every 4-7s): wide reveals, gold chest cutaway, OTS ambush, torchlit close-ups,
 *   leather dinar pouch/key insert on rock, low-angle desert footsteps, Quba village dawn & golden-hour orbital crane!
 * - Real Poly Haven CC0 photographic PBR textures + swaying palm crowns + rising fire embers/smoke + rippled oasis water.
 * - Studio FluidSynth + smooth crossfaded natural ambience (ZERO crackle/GM122) + automatic vocal sidechain ducking.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_SHUHAIB = f(160.0);
const ENDCARD_FROM = 154.6;

type V3 = [number, number, number];
type Shot = {from: number; place: ShuhaibPlace; p0: V3; p1: V3; l0: V3; l1: V3; fov: number; orbitDeg?: number};

// 26 Film-Grade Storytelling Cuts (4–7s average shot length — establishing, cutaways, OTS, close-ups, low-angles!)
const SHOTS: Shot[] = [
  // ---- ACT 1: RICH MAKKAH MERCHANT COURTYARD AT NIGHT (0.0 – 31.0s) ----
  // 1. Establishing low-angle wide of Makkah mansion courtyard, open gold chest, lanterns & Shuhaib
  {from: 0.0, place: 'makkah', p0: [2.25, 1.05, 1.85], p1: [1.75, 1.18, 1.25], l0: [-0.25, 1.18, -1.85], l1: [-0.15, 1.20, -1.80], fov: 48},
  // 2. Storytelling Cutaway Close-Up: Open cedar chest brimming with gleaming gold dinars & bronze key!
  {from: 8.5, place: 'makkah', p0: [-0.35, 1.08, -0.78], p1: [-0.58, 0.94, -1.02], l0: [-1.18, 0.54, -1.85], l1: [-1.18, 0.52, -1.85], fov: 40},
  // 3. Medium Close-Up: Shuhaib looking down over his wealth, warm oil-lamp key + teal moon rim
  {from: 13.8, place: 'makkah', p0: [0.85, 1.48, -0.58], p1: [0.68, 1.50, -0.76], l0: [0.02, 1.44, -1.65], l1: [0.0, 1.46, -1.65], fov: 38, orbitDeg: -10},
  // 4. Medium Wide Side-Angle: Shuhaib resolves to leave his mansion, silks & chest behind
  {from: 19.2, place: 'makkah', p0: [-1.95, 1.18, 0.72], p1: [-1.65, 1.24, 0.45], l0: [0.05, 1.25, -1.60], l1: [0.10, 1.26, -1.45], fov: 45, orbitDeg: 12},
  // 5. Low-Angle Sandals & Hem Walking Away: Stepping off the crimson rug toward the night Hijrah!
  {from: 24.5, place: 'makkah', p0: [1.15, 0.48, 0.85], p1: [0.85, 0.72, 1.15], l0: [0.04, 0.65, -1.05], l1: [0.08, 0.98, -0.45], fov: 46},

  // ---- ACT 2: QURAISY AMBUSH IN ROCKY HIJAZ MOUNTAIN PASS (31.0 – 58.0s) ----
  // 6. Dramatic Wide Canyon Reveal: Shuhaib walking forward while 2 Quraisy pursuers with BLAZING TORCHES block the pass!
  {from: 31.0, place: 'desert', p0: [2.35, 1.05, 2.25], p1: [1.85, 1.16, 1.80], l0: [0.0, 1.18, -0.75], l1: [0.0, 1.20, -0.70], fov: 50},
  // 7. Over-The-Shoulder (OTS) from behind Quraisy torchbearer (left foreground) looking clearly onto Shuhaib!
  {from: 36.8, place: 'desert', p0: [-1.42, 1.56, 1.48], p1: [-1.22, 1.54, 1.24], l0: [0.02, 1.38, -1.35], l1: [0.02, 1.38, -1.35], fov: 44},
  // 8. Medium Shot of Quraisy Leader & Torchbearer confronting aggressively under flickering orange firelight!
  {from: 42.2, place: 'desert', p0: [0.85, 1.32, -1.05], p1: [0.68, 1.36, -0.82], l0: [-0.35, 1.42, 0.55], l1: [-0.10, 1.44, 0.55], fov: 42, orbitDeg: -10},
  // 9. Tense Wide Confrontation Profile: Shuhaib facing the two Quraisy pursuers across the glowing torches
  {from: 49.0, place: 'desert', p0: [-2.45, 1.15, -0.55], p1: [-2.15, 1.22, -0.35], l0: [0.0, 1.28, -0.45], l1: [0.0, 1.30, -0.40], fov: 48, orbitDeg: 10},
  // 10. Tight Reaction Close-Up on Quraisy Pursuer ("Demi Allah, itu tidak akan terjadi!")
  {from: 53.5, place: 'desert', p0: [-0.45, 1.50, -0.68], p1: [-0.32, 1.52, -0.52], l0: [-0.52, 1.48, 0.55], l1: [-0.48, 1.48, 0.55], fov: 38},

  // ---- ACT 3: THE NOBLE SACRIFICE — LEAVING EVERYTHING FOR ALLAH (58.0 – 97.0s) ----
  // 11. Dramatic Torchlit Close-Up on Shuhaib's Calm, Unshaken Face (warm orange fire key vs cold teal moon rim!)
  {from: 58.0, place: 'desert', p0: [0.72, 1.50, -0.25], p1: [0.58, 1.52, -0.42], l0: [0.0, 1.48, -1.35], l1: [0.0, 1.50, -1.35], fov: 36, orbitDeg: 10},
  // 12. Reverse OTS Hero Shot: Shuhaib speaking calmly & gesturing ("Bagaimana jika kutinggalkan seluruh hartaku...")
  {from: 64.2, place: 'desert', p0: [1.38, 1.44, 1.18], p1: [1.15, 1.42, 0.92], l0: [0.0, 1.36, -1.35], l1: [0.0, 1.36, -1.35], fov: 44},
  // 13. Medium Open-Hands Shot: Shuhaib spreads his empty hands in noble dignity before the flickering firelight
  {from: 70.5, place: 'desert', p0: [-1.18, 1.24, -0.10], p1: [-0.95, 1.30, -0.28], l0: [0.0, 1.32, -1.35], l1: [0.0, 1.34, -1.35], fov: 42, orbitDeg: 14},
  // 14. HERO STORYTELLING INSERT CUTAWAY: Leather gold dinar pouch, spilled coins & Makkah house key left on the desert rock!
  {from: 75.5, place: 'desert', p0: [1.45, 0.88, -0.78], p1: [1.22, 0.78, -0.96], l0: [0.82, 0.48, -1.45], l1: [0.82, 0.48, -1.45], fov: 36},
  // 15. Low-Angle Desert Footsteps: Shuhaib turns & walks away empty-handed across windblown sand!
  {from: 81.0, place: 'desert', p0: [-1.25, 0.44, -1.15], p1: [-1.55, 0.68, -1.65], l0: [0.0, 0.62, -1.85], l1: [0.0, 0.95, -2.55], fov: 46},
  // 16. Poetic Wide Pullback: Shuhaib walking free into the starry Hijaz canyon while Quraisy stand behind with torches
  {from: 87.5, place: 'desert', p0: [1.95, 1.35, 1.85], p1: [2.45, 1.68, 2.85], l0: [0.0, 1.22, -1.80], l1: [0.0, 1.35, -2.85], fov: 50, orbitDeg: -10},

  // ---- ACT 4: ARRIVAL AT QUBA / OUTSKIRTS OF MADINAH AT GOLDEN DAWN (97.0 – 119.2s) ----
  // 17. Lush Oasis & Village Reveal: Swaying palms, shimmering rippled water stream, Madinah village houses & welcoming Ansar!
  {from: 97.0, place: 'quba', p0: [-1.65, 1.35, 2.45], p1: [-1.15, 1.28, 1.85], l0: [0.15, 1.25, -2.35], l1: [0.25, 1.26, -1.85], fov: 50},
  // 18. Low-Angle Arrival Shot beside the Rippling Oasis Water: Shuhaib's dusty steps entering Quba!
  {from: 103.5, place: 'quba', p0: [-0.88, 0.56, 0.85], p1: [-0.62, 0.86, 0.45], l0: [0.42, 0.72, -1.65], l1: [0.45, 1.15, -1.30], fov: 46},
  // 19. Warm Golden Medium Close-Up: Shuhaib's serene, dust-kissed face looking toward Madinah ("tidak ada yang hilang...")
  {from: 109.2, place: 'quba', p0: [1.28, 1.46, -0.35], p1: [1.08, 1.48, -0.52], l0: [0.45, 1.46, -1.25], l1: [0.45, 1.48, -1.25], fov: 38, orbitDeg: 10},
  // 20. Mid-Wide Two-Shot Framing: Shuhaib pausing in gratitude as welcoming Ansar companions greet him near the archway!
  {from: 114.2, place: 'quba', p0: [-1.05, 1.26, 1.55], p1: [-0.82, 1.28, 1.25], l0: [0.32, 1.32, -1.95], l1: [0.36, 1.34, -1.80], fov: 48},

  // ---- ACT 5: "BERUNTUNGLAH PERNIAGAANMU, WAHAI ABU YAHYA!" (119.2 – 160.0s) ----
  // 21. Radiant Golden Hour Hero Shot: Warm sunrise light pouring through Quba archway onto Shuhaib!
  {from: 119.2, place: 'quba_dawn', p0: [-1.15, 1.10, 2.05], p1: [-0.85, 1.18, 1.68], l0: [0.42, 1.32, -1.25], l1: [0.44, 1.34, -1.25], fov: 46},
  // 22. Emotional Close-Up: Shuhaib smiling with radiant peace upon hearing Rasulullah's praise!
  {from: 126.2, place: 'quba_dawn', p0: [1.18, 1.50, -0.38], p1: [1.02, 1.52, -0.50], l0: [0.45, 1.50, -1.25], l1: [0.45, 1.52, -1.25], fov: 36, orbitDeg: -10},
  // 23. Medium Dua Reveal: Both hands rising cleanly in grateful prayer beneath the swaying golden palms!
  {from: 133.5, place: 'quba_dawn', p0: [-0.65, 1.18, 1.75], p1: [-0.48, 1.24, 1.55], l0: [0.44, 1.34, -1.25], l1: [0.44, 1.36, -1.25], fov: 44},
  // 24. Epic Golden-Hour Orbital Crane Pullback: Shuhaib in prayer, shimmering oasis water, swaying palms, Ansar & Madinah village!
  {from: 141.5, place: 'quba_dawn', p0: [-0.45, 1.18, 2.35], p1: [-0.92, 1.62, 3.65], l0: [0.35, 1.30, -1.35], l1: [0.18, 1.55, -2.05], fov: 50, orbitDeg: 16},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 160.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

// Kodak Vision3 Cinematic Color Grading
const GRADES: Record<ShuhaibPlace, Grade> = {
  makkah: {sat: 1.00, shadow: [-0.045, 0.01, 0.06], highlight: [0.14, 0.075, -0.03], contrast: 1.22, lift: 0.0, vignette: 0.70, bloom: 0.28, dof: 0.10},
  desert: {sat: 0.98, shadow: [-0.05, 0.012, 0.07], highlight: [0.14, 0.065, -0.03], contrast: 1.24, lift: 0.0, vignette: 0.72, bloom: 0.26, dof: 0.10},
  quba: {sat: 1.05, shadow: [-0.03, 0.008, 0.04], highlight: [0.14, 0.08, -0.035], contrast: 1.20, lift: 0.006, vignette: 0.58, bloom: 0.20, dof: 0.09},
  quba_dawn: {sat: 1.08, shadow: [-0.025, 0.006, 0.03], highlight: [0.14, 0.085, -0.04], contrast: 1.18, lift: 0.006, vignette: 0.54, bloom: 0.20, dof: 0.09},
};

// ---------- Character 1: SHUHAIB AR-RUMI r.a. ----------

const SHUHAIB_CLIPS: ClipKey[] = [
  // Act 1: Makkah courtyard
  {at: f(0.0), clip: 'idle', fade: 0},
  {at: f(10.5), clip: 'look_down', fade: 22},
  {at: f(18.5), clip: 'stand_resolve', fade: 22},
  {at: f(24.0), clip: 'walk', fade: 16},
  // Act 2: Desert ambush — walks in, stops calmly facing Quraisy
  {at: f(31.0), clip: 'walk', fade: 8},
  {at: f(36.0), clip: 'idle', fade: 20},
  {at: f(43.0), clip: 'stand_resolve', fade: 22},
  // Act 3: Noble sacrifice — speaks calmly, spreads empty hands, turns & walks away free!
  {at: f(59.0), clip: 'talk', fade: 20},
  {at: f(67.5), clip: 'stand_open', fade: 22},
  {at: f(74.5), clip: 'stand_resolve', fade: 20},
  {at: f(80.0), clip: 'walk', fade: 16},
  // Act 4: Quba / Madinah arrival
  {at: f(97.0), clip: 'walk', fade: 8},
  {at: f(106.5), clip: 'idle', fade: 20},
  {at: f(112.5), clip: 'stand_resolve', fade: 22},
  // Act 5: Radiant praise & grateful dua
  {at: f(120.0), clip: 'stand_open', fade: 22},
  {at: f(128.0), clip: 'stand_resolve', fade: 20},
  {at: f(133.2), clip: 'dua_in', loop: false, fade: 20},
  {at: f(135.4), clip: 'dua', fade: 20},
];

const SHUHAIB_PATH: PathKey[] = [
  // Act 1: Makkah courtyard center (facing chest & doorway)
  {at: f(0.0), x: 0.0, y: 0.0, z: -1.65, rotY: -0.35},
  {at: f(18.0), x: 0.0, y: 0.0, z: -1.65, rotY: -0.20},
  {at: f(23.5), x: 0.0, y: 0.0, z: -1.65, rotY: 0.08},
  {at: f(30.95), x: 0.08, y: 0.0, z: -0.20, rotY: 0.05, lin: true},
  // Acts 2-3: Desert mountain pass facing Quraisy pursuers at z=+0.55!
  {at: f(31.0), x: 0.0, y: 0.0, z: -2.65, rotY: 0.0},
  {at: f(36.0), x: 0.0, y: 0.0, z: -1.35, rotY: -0.06, lin: true},
  {at: f(79.5), x: 0.0, y: 0.0, z: -1.35, rotY: 0.04},
  {at: f(81.2), x: 0.0, y: 0.0, z: -1.42, rotY: Math.PI},
  {at: f(96.95), x: 0.0, y: 0.0, z: -3.95, rotY: Math.PI, lin: true},
  // Acts 4-5: Quba earthen walkway right of oasis stream (x=+0.45 is 100% dry & clear!)
  {at: f(97.0), x: 0.45, y: 0.0, z: -3.05, rotY: 0.12},
  {at: f(106.5), x: 0.45, y: 0.0, z: -1.25, rotY: 0.16, lin: true},
  {at: f(160.0), x: 0.45, y: 0.0, z: -1.25, rotY: 0.14},
];

const SHUHAIB_FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.25, smile: 0.0},
  {at: f(15.0), sad: 0.40, smile: 0.0},
  {at: f(42.0), sad: 0.12, smile: 0.0},
  {at: f(62.0), sad: 0.0, smile: 0.12},
  {at: f(98.0), sad: 0.0, smile: 0.26},
  {at: f(122.0), sad: 0.0, smile: 0.48},
  {at: f(150.0), sad: 0.0, smile: 0.56},
];

const onShuhaibPose = (root: THREE.Object3D, frame: number) => {
  const s = frame / FPS;
  const add = (name: string, x: number, y: number, z: number) => {
    const o = root.getObjectByName(name);
    if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  };
  if (s >= 58.0 && s < 79.0) {
    add('Spine', -0.04, 0.0, 0.0);
    add('Head', -0.05, 0.04 * Math.sin(s * 0.7), 0.0);
  } else if (s >= 120.0) {
    add('Neck', -0.05, 0.02, 0.0);
    add('Head', -0.08, 0.035 * Math.sin(s * 0.6), 0.0);
  }
};

// ---------- Characters 2 & 3: QURAISY PURSUERS (Acts 2-3 Desert Ambush, 31.0 – 97.0s) ----------

const QURAISY_A_CLIPS: ClipKey[] = [
  {at: f(31.0), clip: 'stand_resolve', fade: 0},
  {at: f(41.0), clip: 'talk', fade: 18},
  {at: f(50.0), clip: 'stand_open', fade: 18},
  {at: f(58.0), clip: 'stand_resolve', fade: 20},
  {at: f(76.0), clip: 'look_down', fade: 22},
  {at: f(84.0), clip: 'idle', fade: 22},
];
const QURAISY_A_PATH: PathKey[] = [
  // Facing Shuhaib (rotY = Math.PI -> facing -Z toward Shuhaib at z=-1.35!), right beside left torch (-0.74, 0.20)
  {at: f(31.0), x: -0.52, y: 0.0, z: 0.58, rotY: Math.PI - 0.24},
  {at: f(97.0), x: -0.52, y: 0.0, z: 0.58, rotY: Math.PI - 0.24},
];
const QURAISY_A_FACE: FaceKey[] = [
  {at: f(31.0), sad: 0.35, smile: 0.0},
  {at: f(45.0), sad: 0.45, smile: 0.0, open: 0.25},
  {at: f(58.0), sad: 0.20, smile: 0.0, open: 0.0},
];

const QURAISY_B_CLIPS: ClipKey[] = [
  {at: f(31.0), clip: 'idle', fade: 0},
  {at: f(44.0), clip: 'stand_resolve', fade: 20},
  {at: f(62.0), clip: 'idle', fade: 22},
  {at: f(78.0), clip: 'look_down', fade: 22},
];
const QURAISY_B_PATH: PathKey[] = [
  // Flanking right side of the rocky pass beside right torch (+0.92, 0.14), facing Shuhaib!
  {at: f(31.0), x: 0.68, y: 0.0, z: 0.52, rotY: Math.PI + 0.30},
  {at: f(97.0), x: 0.68, y: 0.0, z: 0.52, rotY: Math.PI + 0.30},
];

// ---------- Characters 4 & 5: WELCOMING ANSAR COMPANIONS (Acts 4-5 Quba / Madinah, 97.0 – 160.0s) ----------

const ANSAR_1_CLIPS: ClipKey[] = [
  {at: f(97.0), clip: 'wave', fade: 0},
  {at: f(112.0), clip: 'stand_open', fade: 22},
  {at: f(124.0), clip: 'idle', fade: 22},
];
const ANSAR_1_PATH: PathKey[] = [
  {at: f(97.0), x: -0.35, y: 0.0, z: -3.65, rotY: 0.28},
  {at: f(160.0), x: -0.35, y: 0.0, z: -3.65, rotY: 0.28},
];
const ANSAR_2_CLIPS: ClipKey[] = [
  {at: f(97.0), clip: 'stand_open', fade: 0},
  {at: f(115.0), clip: 'idle', fade: 22},
];
const ANSAR_2_PATH: PathKey[] = [
  {at: f(97.0), x: 1.72, y: 0.0, z: -4.35, rotY: -0.52},
  {at: f(160.0), x: 1.72, y: 0.0, z: -4.35, rotY: -0.52},
];
const ANSAR_FACE: FaceKey[] = [{at: f(97.0), smile: 0.55, sad: 0.0}];

// ---------- Subtitle Cues synced 1:1 with public/audio/shuhaib/cues_synced.json (160.0s / 4,800 frames) ----------

const CUES = [
  // Act 1 (2.93 - 29.87)
  {from: 2.93, to: 10.6, text: 'Di kota Makkah, tidak ada yang tidak mengenal Shuhaib bin Sinan ar-Rumi.'},
  {from: 10.6, to: 18.47, text: 'Ia datang tanpa apa-apa, namun dengan kejujuran dan kerja keras, Allah melapangkan perniagaannya hingga ia menjadi saudagar kaya.'},
  {from: 18.47, to: 29.87, text: 'Namun malam itu, ketika perintah hijrah ke Madinah tiba, Shuhaib menatap rumah, emas, dan seluruh jerih payahnya… lalu memilih melangkah pergi.'},
  // Act 2 (32.02 - 56.70)
  {from: 32.02, to: 40.62, text: 'Baru saja ia melintasi celah batu di pinggiran Makkah di bawah angin malam yang dingin, sekelompok pemuka Quraisy mencegat langkahnya.'},
  {from: 40.62, to: 48.6, text: 'Mereka berkata meremehkan: “Wahai Shuhaib, dulu engkau datang miskin dan tidak punya apa-apa, lalu hartamu melimpah di tengah kami…”'},
  {from: 48.6, to: 56.7, text: '“…dan kini engkau ingin pergi membawa semuanya? Demi Allah, itu tidak akan terjadi!”'},
  // Act 3 (58.85 - 95.72)
  {from: 58.85, to: 66.8, text: 'Shuhaib berhenti dengan tenang. Ia tidak gentar, tidak pula meratap. Ia menatap mereka dengan kepala tegak lalu berkata:'},
  {from: 66.8, to: 74.69, text: '“Bagaimana jika kutinggalkan seluruh hartaku di Makkah untuk kalian—asal kalian membukakan jalan bagiku menuju Rasulullah?”'},
  {from: 74.69, to: 86.97, text: 'Tanpa ragu, ia menunjukkan simpanan hartanya. Ia melepaskan semua yang ia bangun bertahun-tahun dalam satu malam… lalu berjalan pergi dengan tangan kosong.'},
  {from: 86.97, to: 95.72, text: 'Di mata manusia, Shuhaib baru saja kehilangan segalanya dan kembali ke titik nol. Namun di hatinya, ia justru merasa paling merdeka.'},
  // Act 4 (98.07 - 118.05)
  {from: 98.07, to: 105.91, text: 'Hari demi hari ia berjalan menembus gurun yang panjang hingga akhirnya fajar menyingsing di pinggiran Quba, pintu gerbang Madinah.'},
  {from: 105.91, to: 118.05, text: 'Bajunya berdebu, kakinya letih, tanpa sekeping dinar pun di tangannya. Tapi wajahnya tenang—karena ia masih menggenggam imannya.'},
  // Act 5 (120.20 - 154.02)
  {from: 120.2, to: 127.6, text: 'Belum sempat Shuhaib bercerita, Rasulullah ﷺ menyambutnya dengan senyum bercahaya dan bersabda:'},
  {from: 127.6, to: 135.1, text: '“Beruntunglah perniagaanmu, wahai Abu Yahya! Beruntunglah perniagaanmu, wahai Abu Yahya!”'},
  {from: 135.1, to: 144.6, text: 'Allah pun menurunkan Surah Al-Baqarah ayat 207, memuji hamba yang rela mengorbankan dunianya demi mencari ridha Allah.'},
  {from: 144.6, to: 154.02, text: 'Maka jika hari ini kamu harus memulai ulang dari nol di jalan yang halal… jangan pernah merasa kalah. Bersama Allah, perniagaanmu tidak pernah merugi.'},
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
  camera.position.set(px + 0.006 * Math.sin(s * 0.85), p[1] + 0.003 * Math.cos(s * 0.72), pz);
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
          SEJARAH ISLAM · SHUHAIB AR-RUMI r.a.
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 52, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.26, maxWidth: 860}}>
          Beruntunglah Perniagaan Abu Yahya!
        </div>
        <div style={{width: 110, height: 2, background: GOLD, margin: '22px auto 0', opacity: 0.82}} />
      </div>
    </AbsoluteFill>
  );
};

const HadithCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 126.5, 136.0, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          top: 295,
          padding: '26px 36px',
          borderRadius: 18,
          background: 'rgba(10, 14, 24, 0.76)',
          border: '1px solid rgba(232,196,122,0.40)',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 56, lineHeight: 1.42, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          رَبِحَ الْبَيْعُ أَبَا يَحْيَى
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 19, letterSpacing: 3.5, color: GOLD, marginTop: 10}}>
          “BERUNTUNGLAH PERNIAGAANMU, WAHAI ABU YAHYA!” · QS. AL-BAQARAH: 207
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
        Sejarah Islam&nbsp;<span style={{color: GOLD}}>· Shuhaib ar-Rumi</span>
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

const FilmGrain: React.FC = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 60;
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: 0.040, mixBlendMode: 'overlay'}}>
      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <filter id={`shuhaib-grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#shuhaib-grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Main Composition ----------

export const SejarahShuhaib: React.FC = () => {
  const fontsReady = useFonts();
  const pbr = useShuhaibPbr();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    shuhaib: 'models/shuhaib/shuhaib_mh.glb',
    quraisyA: 'models/shuhaib/quraisy_a_mh.glb',
    quraisyB: 'models/shuhaib/quraisy_b_mh.glb',
    ansar: 'models/shuhaib/ansar_mh.glb',
    makkah: 'models/shuhaib/makkah_house.glb',
    desert: 'models/shuhaib/desert_pass.glb',
    quba: 'models/shuhaib/madinah_quba.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const dawn =
    place === 'quba'
      ? interpolate(s, [97.0, 119.2], [0.46, 0.78], cl)
      : place === 'quba_dawn'
      ? interpolate(s, [119.2, 148.0], [0.78, 1.0], cl)
      : 0.06;

  const fadeIn = interpolate(frame, [0, 18], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION_SHUHAIB - 18, DURATION_SHUHAIB], [0, 1], cl);
  const cutDip = Math.max(
    interpolate(s, [30.7, 31.0, 31.3], [0, 0.88, 0], cl),
    interpolate(s, [96.7, 97.0, 97.3], [0, 0.88, 0], cl)
  );

  const inDesert = place === 'desert';
  const inQuba = place === 'quba' || place === 'quba_dawn';

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 48, near: 0.05, far: 160, position: [2.25, 1.05, 1.85]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && pbr && chars && (
          <>
            <ShuhaibSet
              place={place}
              dawn={dawn}
              pbr={pbr}
              models={{
                makkah: chars.makkah.scene,
                desert: chars.desert.scene,
                quba: chars.quba.scene,
              }}
            />
            {/* Main Hero: Shuhaib ar-Rumi r.a. */}
            <Character
              asset={chars.shuhaib}
              clips={SHUHAIB_CLIPS}
              path={SHUHAIB_PATH}
              face={SHUHAIB_FACE}
              onPose={onShuhaibPose}
              shading="real"
              blinkSeed={16}
            />
            {/* Multi-Character Quraisy Pursuers blocking the rocky Hijaz pass with blazing torches! */}
            <Character
              asset={chars.quraisyA}
              clips={QURAISY_A_CLIPS}
              path={QURAISY_A_PATH}
              face={QURAISY_A_FACE}
              shading="real"
              blinkSeed={23}
              visible={inDesert}
            />
            <Character
              asset={chars.quraisyB}
              clips={QURAISY_B_CLIPS}
              path={QURAISY_B_PATH}
              shading="real"
              blinkSeed={31}
              visible={inDesert}
            />
            {/* Welcoming Madinah Ansar Companions near the Quba archway & shaded pergola! */}
            <Character
              asset={chars.ansar}
              clips={ANSAR_1_CLIPS}
              path={ANSAR_1_PATH}
              face={ANSAR_FACE}
              shading="real"
              blinkSeed={42}
              visible={inQuba}
            />
            <Character
              asset={chars.ansar}
              clips={ANSAR_2_CLIPS}
              path={ANSAR_2_PATH}
              face={ANSAR_FACE}
              shading="real"
              blinkSeed={55}
              visible={inQuba}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      <FilmGrain />

      {fontsReady && (
        <>
          <TitleCard />
          <HadithCard />
          <Captions />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/shuhaib/narration.mp3')} volume={1.0} />
      <Audio src={staticFile('audio/shuhaib/bg_mix.mp3')} volume={0.88} />
    </AbsoluteFill>
  );
};
