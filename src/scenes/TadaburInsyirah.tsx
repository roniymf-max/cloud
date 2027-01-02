import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {InsyirahSet, InsyirahPlace} from '../components/insyirah/InsyirahSets';
import {useShuhaibPbr} from '../components/shuhaib/ShuhaibSets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Tadabbur Ayat — QS. Al-Insyirah [94]: 1–8 ("Bersama Kesulitan Ada Kemudahan")
 * Trilogy 2 Konsep 3 (Tema: "Memulai Ulang dari Nol, Tanpa Merasa Kalah").
 * 9:16, 30 fps, 68.0 s / 2,040 frames.
 * - Real Murottal: Syaikh Yasser Al-Dosari (public/audio/insyirah/recitation.mp3).
 * - Zero-Crackle FluidSynth Rain-to-Dawn Soundscape (public/audio/insyirah/bg_mix.mp3).
 * - Distinct PBR Character: Tariq (tariq_mh.glb) + distant morning valley walker for living world depth.
 * - 12 Film-Grade Storytelling Cuts (4–6s): Storm Shelter (swinging lantern, slanted rain, puddle ripples, backpack insert)
 *   -> Arched Stone Valley Bridge at Golden Dawn (rippled river reflection, swaying trees, cottages, golden god-rays)!
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.90), 0 2px 12px rgba(0,0,0,0.78), 0 0 32px rgba(0,0,0,0.52)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_INSYIRAH = f(68.0);
const ENDCARD_FROM = 63.2;

type V3 = [number, number, number];
type Shot = {from: number; place: InsyirahPlace; p0: V3; p1: V3; l0: V3; l1: V3; fov: number; orbitDeg?: number};

// 12 Dynamic Storytelling Film Cuts (4–6.5s average shot length)
const SHOTS: Shot[] = [
  // ---- STORM NIGHT SHELTER (0.0 – 32.0s) ----
  // 1. Establishing low-angle across curb rain puddle & ripples looking at Tariq sheltered from pouring rain
  {from: 0.0, place: 'storm', p0: [2.15, 0.72, 1.85], p1: [1.65, 0.96, 1.25], l0: [0.0, 1.15, -2.55], l1: [0.0, 1.18, -2.55], fov: 48},
  // 2. Storytelling Cutaway: Swinging glowing brass storm lantern under rain-lashed eaves!
  {from: 6.8, place: 'storm', p0: [1.65, 1.92, -0.35], p1: [1.45, 2.02, -0.58], l0: [0.85, 2.26, -1.55], l1: [0.85, 2.26, -1.55], fov: 40},
  // 3. Intimate Medium Close-Up: Tariq sitting on wooden bench, full face centered on rule-of-thirds lifting eyes toward lantern
  {from: 11.8, place: 'storm', p0: [0.85, 1.44, -1.05], p1: [0.70, 1.46, -1.20], l0: [0.12, 1.38, -2.42], l1: [0.12, 1.40, -2.42], fov: 40, orbitDeg: -8},
  // 4. Cutaway Insert: Weathered canvas backpack resting beside Tariq on wet timber bench as rain pours outside
  {from: 17.5, place: 'storm', p0: [-1.62, 1.24, -1.78], p1: [-1.42, 1.18, -1.94], l0: [-0.82, 0.86, -2.72], l1: [-0.82, 0.86, -2.72], fov: 38},
  // 5. Storm Clearing Profile: Rain eases, Tariq stands up cleanly from the bench with newfound calm!
  {from: 22.8, place: 'clearing', p0: [-1.55, 1.26, -0.55], p1: [-1.25, 1.34, -0.82], l0: [0.15, 1.32, -2.35], l1: [0.18, 1.36, -2.15], fov: 46, orbitDeg: 12},
  // 6. Low-Angle Footsteps Exiting Shelter: Stepping off stone plinth past reflecting rain puddle into the breaking dawn!
  {from: 27.6, place: 'clearing', p0: [1.28, 0.52, 0.55], p1: [1.05, 0.78, 0.95], l0: [0.18, 0.72, -1.45], l1: [0.18, 1.08, -0.85], fov: 46},

  // ---- GOLDEN DAWN STONE VALLEY BRIDGE (32.0 – 68.0s) ----
  // 7. Radiant Dawn Reveal ("Fa inna ma'al-'usri yusra!"): Arched stone bridge, shimmering valley river, swaying trees & god-rays!
  {from: 32.0, place: 'dawn_bridge', p0: [1.75, 1.56, 1.65], p1: [1.28, 1.62, 1.05], l0: [0.0, 1.58, -2.25], l1: [0.0, 1.62, -1.85], fov: 50},
  // 8. Storytelling Cutaway: Looking over mossy stone parapet straight onto the shimmering golden morning river below!
  {from: 37.8, place: 'dawn_bridge', p0: [-1.05, 1.88, -0.35], p1: [-1.25, 1.80, -0.85], l0: [-3.20, 0.08, -3.60], l1: [-3.60, 0.12, -4.40], fov: 46},
  // 9. Warm Golden-Hour Close-Up ("Inna ma'al-'usri yusra"): Tariq's serene smiling face bathed in sunrise rays!
  {from: 42.5, place: 'dawn_bridge', p0: [0.88, 1.90, -0.35], p1: [0.72, 1.92, -0.52], l0: [0.0, 1.88, -1.45], l1: [0.0, 1.90, -1.35], fov: 36, orbitDeg: -10},
  // 10. Dynamic Low-Angle Stride ("Fa idza faraghta fanshab"): Stepping forward with fresh purpose across the sunlit bridge!
  {from: 48.0, place: 'dawn_hope', p0: [-1.12, 0.96, 0.72], p1: [-0.92, 1.24, 0.48], l0: [0.0, 1.48, -0.95], l1: [0.0, 1.62, -0.65], fov: 46},
  // 11. Medium Dua Hero Shot ("Wa ila rabbika farghab"): Raising both hands in peaceful prayer framed by golden sunrise!
  {from: 54.0, place: 'dawn_hope', p0: [1.18, 1.64, 1.25], p1: [0.96, 1.72, 1.05], l0: [0.0, 1.74, -0.65], l1: [0.0, 1.78, -0.65], fov: 44, orbitDeg: 10},
  // 12. Epic Golden-Hour Orbital Crane Pullback: Tariq praying on stone bridge, river, swaying trees & peaceful valley cottages!
  {from: 59.5, place: 'dawn_hope', p0: [-0.88, 1.75, 1.85], p1: [-1.45, 2.35, 3.25], l0: [0.0, 1.68, -0.95], l1: [0.0, 1.85, -2.25], fov: 50, orbitDeg: 16},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 68.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

// Kodak Vision3 Cinematic Color Grading (Cold Teal Storm -> Warm Golden Sunrise)
const GRADES: Record<InsyirahPlace, Grade> = {
  storm: {sat: 0.92, shadow: [-0.055, 0.014, 0.075], highlight: [0.13, 0.065, -0.025], contrast: 1.25, lift: 0.0, vignette: 0.74, bloom: 0.28, dof: 0.11},
  clearing: {sat: 0.96, shadow: [-0.045, 0.012, 0.060], highlight: [0.14, 0.075, -0.03], contrast: 1.22, lift: 0.002, vignette: 0.68, bloom: 0.26, dof: 0.10},
  dawn_bridge: {sat: 1.06, shadow: [-0.03, 0.008, 0.04], highlight: [0.14, 0.085, -0.035], contrast: 1.19, lift: 0.006, vignette: 0.58, bloom: 0.20, dof: 0.09},
  dawn_hope: {sat: 1.10, shadow: [-0.024, 0.006, 0.03], highlight: [0.15, 0.09, -0.04], contrast: 1.17, lift: 0.008, vignette: 0.54, bloom: 0.20, dof: 0.09},
};

// ---------- Character 1: TARIQ (Main Hero) ----------

const TARIQ_CLIPS: ClipKey[] = [
  // Storm Shelter: seated cleanly on timber bench (y=0.21, z=-2.50 -> zero clipping!), lifts eyes, stands up & walks out
  {at: f(0.0), clip: 'sit_slump', fade: 0},
  {at: f(13.2), clip: 'sit_look_up', fade: 22},
  {at: f(22.8), clip: 'stand_resolve', fade: 14},
  {at: f(27.2), clip: 'walk', fade: 14},
  // Golden Dawn Bridge (deck top y = 0.40!): walks forward into sunrise -> pauses smiling -> strides -> peaceful dua!
  {at: f(32.0), clip: 'walk', fade: 8},
  {at: f(41.5), clip: 'stand_resolve', fade: 20},
  {at: f(47.8), clip: 'walk', fade: 16},
  {at: f(52.5), clip: 'stand_open', fade: 18},
  {at: f(54.8), clip: 'dua_in', loop: false, fade: 18},
  {at: f(56.8), clip: 'dua', fade: 18},
];

const TARIQ_PATH: PathKey[] = [
  // Shelter plinth top y=0.20; bench seat front edge z=-2.46 -> seated cleanly at x=0.12, y=0.21, z=-2.48!
  {at: f(0.0), x: 0.12, y: 0.21, z: -2.48, rotY: 0.12},
  {at: f(22.75), x: 0.12, y: 0.21, z: -2.48, rotY: 0.12},
  // Standing cleanly in front of bench on plinth (y=0.20, z=-2.05) then walking down to street (y=0.0)
  {at: f(22.8), x: 0.16, y: 0.20, z: -2.05, rotY: 0.08},
  {at: f(27.2), x: 0.16, y: 0.20, z: -2.05, rotY: 0.06},
  {at: f(31.95), x: 0.20, y: 0.0, z: -0.65, rotY: 0.04, lin: true},
  // Golden Dawn Stone Bridge: deck top is y = 0.40!
  {at: f(32.0), x: 0.0, y: 0.40, z: -3.20, rotY: 0.04},
  {at: f(41.5), x: 0.0, y: 0.40, z: -1.45, rotY: 0.10, lin: true},
  {at: f(47.8), x: 0.0, y: 0.40, z: -1.45, rotY: 0.06},
  {at: f(52.5), x: 0.0, y: 0.40, z: -0.65, rotY: 0.08, lin: true},
  {at: f(68.0), x: 0.0, y: 0.40, z: -0.65, rotY: 0.10},
];

const TARIQ_FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.68, smile: 0.0},
  {at: f(14.0), sad: 0.45, smile: 0.0},
  {at: f(24.0), sad: 0.15, smile: 0.08},
  {at: f(34.0), sad: 0.0, smile: 0.28},
  {at: f(44.0), sad: 0.0, smile: 0.46},
  {at: f(56.0), sad: 0.0, smile: 0.56},
];

const onTariqPose = (root: THREE.Object3D, frame: number) => {
  const s = frame / FPS;
  const add = (name: string, x: number, y: number, z: number) => {
    const o = root.getObjectByName(name);
    if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  };
  if (s >= 42.0 && s < 48.0) {
    // Calm head lifted slightly toward the golden valley horizon
    add('Neck', -0.05, 0.04, 0.0);
    add('Head', -0.07, 0.04 * Math.sin(s * 0.7), 0.0);
  } else if (s >= 55.0) {
    add('Neck', -0.06, 0.02, 0.0);
    add('Head', -0.08, 0.03 * Math.sin(s * 0.6), 0.0);
  }
};

// ---------- Character 2: DISTANT MORNING VALLEY WALKER (Living World Depth on Dawn Bridge!) ----------
const WALKER_CLIPS: ClipKey[] = [
  {at: f(32.0), clip: 'walk', fade: 0},
  {at: f(52.0), clip: 'idle', fade: 20},
];
const WALKER_PATH: PathKey[] = [
  {at: f(32.0), x: 0.88, y: 0.40, z: -5.20, rotY: Math.PI},
  {at: f(56.0), x: 0.88, y: 0.40, z: -7.10, rotY: Math.PI, lin: true},
  {at: f(68.0), x: 0.88, y: 0.40, z: -7.10, rotY: Math.PI},
];

// ---------- Synced Arabic + Indonesian Ayah Cues (QS. Al-Insyirah [94]: 1–8) ----------

type AyahCue = {id: string; from: number; to: number; ar: string; id_text: string; hero?: boolean};

const CUES: AyahCue[] = [
  {id: 'basmalah', from: 3.1, to: 8.3, ar: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', id_text: 'Dengan menyebut nama Allah Yang Maha Pengasih lagi Maha Penyayang'},
  {id: 'a1', from: 8.6, to: 13.8, ar: 'أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ', id_text: 'Bukankah Kami telah melapangkan dadamu?'},
  {id: 'a2', from: 14.1, to: 19.5, ar: 'وَوَضَعْنَا عَنكَ وِزْرَكَ', id_text: 'Dan Kami telah menghilangkan beban darimu,'},
  {id: 'a3', from: 19.8, to: 26.8, ar: 'الَّذِي أَنقَضَ ظَهْرَكَ', id_text: 'yang memberatkan punggungmu,'},
  {id: 'a4', from: 27.1, to: 32.8, ar: 'وَرَفَعْنَا لَكَ ذِكْرَكَ', id_text: 'dan Kami tinggikan sebutan namamu bagimu.'},
  {id: 'a5', from: 33.3, to: 40.5, ar: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا', id_text: 'Maka sesungguhnya beserta kesulitan ada kemudahan,', hero: true},
  {id: 'a6', from: 40.8, to: 48.3, ar: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', id_text: 'sesungguhnya beserta kesulitan itu ada kemudahan.', hero: true},
  {id: 'a7', from: 48.6, to: 55.4, ar: 'فَإِذَا فَرَغْتَ فَانصَبْ', id_text: 'Maka apabila engkau telah selesai dari suatu urusan, tetaplah bekerja keras,'},
  {id: 'a8', from: 55.7, to: 62.6, ar: 'وَإِلَىٰ رَبِّكَ فَارْغَب', id_text: 'dan hanya kepada Tuhanmulah engkau berharap.'},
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
  const o = win(frame, 0.2, 3.0, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '44px 56px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,20,0.74) 0%, rgba(6,10,20,0) 76%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, letterSpacing: 8, color: GOLD, textShadow: SHADOW}}>
          TADABBUR AYAT · QS. AL-INSYIRAH: 1–8
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 52, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.26, maxWidth: 860}}>
          Bersama Kesulitan Ada Kemudahan
        </div>
        <div style={{width: 110, height: 2, background: GOLD, margin: '22px auto 0', opacity: 0.82}} />
      </div>
    </AbsoluteFill>
  );
};

const AyahOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const cur = CUES.find((c) => s >= c.from && s < c.to);
  if (!cur) return null;
  const o = win(frame, cur.from, cur.to, 10);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 540,
          background: 'linear-gradient(to top, rgba(4,7,15,0.90) 0%, rgba(4,7,15,0.50) 58%, rgba(4,7,15,0) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 64px 168px',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: 'Amiri',
            fontWeight: 700,
            fontSize: cur.hero ? 64 : 56,
            lineHeight: 1.48,
            color: cur.hero ? '#ffe5a3' : '#fff8ea',
            textShadow: cur.hero ? `${SHADOW}, 0 0 28px rgba(232,196,122,0.52)` : SHADOW,
            direction: 'rtl',
            marginBottom: 14,
          }}
        >
          {cur.ar}
        </div>
        <div style={{width: cur.hero ? 140 : 96, height: 2, background: cur.hero ? GOLD : 'rgba(232,196,122,0.68)', marginBottom: 16}} />
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 33, lineHeight: 1.42, color: '#f7f3eb', textShadow: SHADOW, maxWidth: 910}}>
          “{cur.id_text}”
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 3.0, ENDCARD_FROM - 0.3, 12);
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
        QS. Al-Insyirah&nbsp;<span style={{color: GOLD}}>· 1–8</span>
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
        Murottal: Syaikh Yasser Al-Dosari · Visual 3D AI · Diyaul Islah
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
        <filter id={`ins-grain-${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves={2} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#ins-grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- Main Composition ----------

export const TadaburInsyirah: React.FC = () => {
  const fontsReady = useFonts();
  const pbr = useShuhaibPbr();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    tariq: 'models/insyirah/tariq_mh.glb',
    walker: 'models/r15/hendra_mh.glb',
    shelter: 'models/insyirah/storm_shelter.glb',
    bridge: 'models/insyirah/dawn_bridge.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const rainIntensity = interpolate(s, [0.0, 22.0, 31.8], [1.0, 0.92, 0.12], cl);
  const dawn =
    place === 'dawn_bridge'
      ? interpolate(s, [32.0, 48.0], [0.55, 0.84], cl)
      : place === 'dawn_hope'
      ? interpolate(s, [48.0, 62.0], [0.84, 1.0], cl)
      : 0.05;

  const fadeIn = interpolate(frame, [0, 18], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION_INSYIRAH - 18, DURATION_INSYIRAH], [0, 1], cl);
  const cutDip = interpolate(s, [31.7, 32.0, 32.3], [0, 0.90, 0], cl);

  const onBridge = place === 'dawn_bridge' || place === 'dawn_hope';

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 48, near: 0.05, far: 160, position: [2.15, 0.72, 1.85]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && pbr && chars && (
          <>
            <InsyirahSet
              place={place}
              dawn={dawn}
              rainIntensity={rainIntensity}
              pbr={pbr}
              models={{
                shelter: chars.shelter.scene,
                bridge: chars.bridge.scene,
              }}
            />
            <Character
              asset={chars.tariq}
              clips={TARIQ_CLIPS}
              path={TARIQ_PATH}
              face={TARIQ_FACE}
              onPose={onTariqPose}
              shading="real"
              blinkSeed={94}
            />
            {/* Distant peaceful villager walking across the far bridge for living world depth! */}
            <Character
              asset={chars.walker}
              clips={WALKER_CLIPS}
              path={WALKER_PATH}
              shading="real"
              blinkSeed={98}
              visible={onBridge}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      <FilmGrain />

      {fontsReady && (
        <>
          <TitleCard />
          <AyahOverlay />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/insyirah/recitation.mp3')} volume={1.0} />
      <Audio src={staticFile('audio/insyirah/bg_mix.mp3')} volume={0.86} />
    </AbsoluteFill>
  );
};
