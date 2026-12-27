import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {Najm39Set} from '../components/najm39/Najm39Set';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Konsep 3 — Tadabbur Ayat QS. An-Najm [53]: 39–40 ("Tiada Selain Usahanya").
 * Silent Drama + User-supplied Murottal (19.15s) + Natural Countryside Ambience (no music).
 * Total duration: 30.0 s (900 frames, 9:16, 30 fps) — PBR Realistic Mode (shading="real").
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_NAJM39 = f(30.0);
const REC_START = 3.8; // recitation (19.15s) runs 3.8s .. 22.95s
const ENDCARD_FROM = 25.8;

type V3 = [number, number, number];
type Shot = {from: number; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};

const SHOTS: Shot[] = [
  // Shot 1 (0.0 - 6.0s): Misty pre-dawn wide establishing — wooden saung, glowing lantern, mirror puddle & farmer tending soil
  {from: 0.0, p0: [2.45, 1.52, 2.35], p1: [1.95, 1.44, 1.85], l0: [-0.45, 1.12, -1.65], l1: [-0.35, 1.08, -1.55], fov: 46},
  // Shot 2 (6.0 - 12.2s): Low-angle across the wet mirror puddle as he kneels planting seeds on the furrowed soil bed
  {from: 6.0, p0: [-1.45, 0.92, 1.45], p1: [-1.05, 0.98, 1.05], l0: [0.35, 0.68, -0.78], l1: [0.38, 0.72, -0.82], fov: 44},
  // Shot 3 (12.2 - 18.8s): Gentle rain falling — unobstructed low macro glide across the wet soil bed & mirror puddle as 3D green sprouts push up!
  {from: 12.2, p0: [1.85, 0.62, 0.35], p1: [1.28, 0.56, -0.05], l0: [0.85, 0.28, -0.92], l1: [0.65, 0.34, -0.95], fov: 40},
  // Shot 4 (18.8 - 25.8s): Molten Golden Sunrise Breakthrough! Volumetric god-rays slice through trees, farmer rises gazing over thriving green sprouts!
  {from: 18.8, p0: [1.85, 1.44, 1.95], p1: [2.25, 1.66, 2.65], l0: [-0.45, 1.24, -1.30], l1: [-0.52, 1.36, -1.50], fov: 48},
  // Shot 5 (25.8 - 30.0s): Hold gentle drift into EndCard
  {from: 25.8, p0: [2.25, 1.66, 2.65], p1: [2.45, 1.76, 2.95], l0: [-0.52, 1.36, -1.50], l1: [-0.56, 1.42, -1.65], fov: 48},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 30.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

// ---------- Farmer Skeletal Clips, World Path & Expressions ----------

const CLIPS: ClipKey[] = [
  // Kneeling & tending the soil bed in the cold pre-dawn mist
  {at: f(0.0), clip: 'kneel_pat', fade: 0},
  {at: f(12.2), clip: 'heel_look_up', fade: 20},
  // Rising as golden sunrise breaks through the trees -> peaceful gratitude
  {at: f(18.5), clip: 'stand_resolve', fade: 22},
  {at: f(21.5), clip: 'dua_in', loop: false, fade: 18},
  {at: f(23.2), clip: 'dua', fade: 18},
];

const PATH: PathKey[] = [
  // Kneeling cleanly on the flat furrow beside Bed_Hero (z = -0.32), facing the soil bed — zero clipping!
  {at: f(0.0), x: -0.22, y: 0.0, z: -0.32, rotY: Math.PI - 0.35},
  {at: f(18.2), x: -0.22, y: 0.0, z: -0.32, rotY: Math.PI - 0.35},
  // Standing tall facing the golden sunrise & thriving field
  {at: f(18.8), x: -0.18, y: 0.0, z: -0.32, rotY: 0.42},
  {at: f(30.0), x: -0.18, y: 0.0, z: -0.32, rotY: 0.30},
];

const FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.22, smile: 0.0},
  {at: f(12.5), sad: 0.10, smile: 0.12},
  {at: f(19.5), sad: 0.0, smile: 0.35},
  {at: f(25.0), sad: 0.0, smile: 0.45},
];

// Organic farmer planting, brow-wipe & dawn gratitude micro-motion
const onFarmerPose = (root: THREE.Object3D, frame: number) => {
  const s = frame / FPS;
  const add = (name: string, x: number, y: number, z: number) => {
    const o = root.getObjectByName(name);
    if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  };
  if (s < 8.4) {
    // Rhythmic gentle soil-patting & seed-planting hand motion
    const pat = Math.sin(s * 2.4);
    const lag = Math.sin(s * 2.4 - 0.35);
    add('Spine', 0.08 + 0.025 * pat, 0.0, 0.0);
    add('Shoulder_R', 0.0, 0.0, -0.04 * pat);
    add('Forearm_R', 0.10 * pat, 0.04 * Math.cos(s * 1.6), 0.0);
    add('Hand_R', 0.08 * lag, 0.0, 0.04 * pat);
  } else if (s < 12.2) {
    // Natural tired pause — briefly lifts forearm to wipe sweat from brow in the cool mist
    const w = Math.sin(Math.min(1, Math.max(0, (s - 8.4) / 3.4)) * Math.PI);
    add('Chest', -0.05 * w, 0.04 * w, 0.0);
    add('Head', -0.08 * w, 0.08 * w, 0.04 * w);
    add('UpperArm_R', -0.45 * w, 0.18 * w, -0.15 * w);
    add('Forearm_R', -0.55 * w, 0.22 * w, 0.0);
    add('Hand_R', 0.12 * w, 0.0, 0.0);
  } else if (s >= 18.8) {
    // Peaceful upward gaze & gentle breathing catching the warm sunrise breeze
    const b = Math.sin(s * 1.3);
    add('Chest', 0.02 * b, 0.0, 0.0);
    add('Neck', -0.08, 0.04, 0.0);
    add('Head', -0.10 + 0.015 * b, 0.05 * Math.sin(s * 0.6), 0.0);
  }
};

// ---------- Cinematic Camera Director ----------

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
  camera.position.set(p[0] + 0.006 * Math.sin(s * 0.8), p[1] + 0.004 * Math.cos(s * 0.7), p[2]);
  camera.lookAt(l[0], l[1], l[2]);
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// ---------- Typography Overlays ----------

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.25, 3.6, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '40px 54px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,18,0.72) 0%, rgba(6,10,18,0) 76%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 23, letterSpacing: 7, color: GOLD, textShadow: SHADOW}}>
          TADABBUR AYAT · QS. AN-NAJM: 39–40
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 52, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.26, maxWidth: 840}}>
          Tiada Selain Usahanya
        </div>
        <div style={{width: 100, height: 2, background: GOLD, margin: '20px auto 0', opacity: 0.82}} />
      </div>
    </AbsoluteFill>
  );
};

const VerseOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const verses = [
    {
      from: REC_START,
      to: REC_START + 10.6,
      ar: 'وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ',
      id: '“Dan bahwasanya seorang manusia tiada memperoleh selain apa yang telah diusahakannya,”',
      ref: 'QS. AN-NAJM [53]: 39',
    },
    {
      from: REC_START + 10.6,
      to: REC_START + 20.4,
      ar: 'وَأَنَّ سَعْيَهُ سَوْفَ يُرَىٰ',
      id: '“dan bahwasanya usahanya itu kelak akan diperlihatkan (kepadanya).”',
      ref: 'QS. AN-NAJM [53]: 40',
    },
  ];
  const cur = verses.find((v) => s >= v.from && s < v.to);
  if (!cur) return null;
  const o = win(frame, cur.from, cur.to, 12);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      {/* Bottom gradient scrim with Arabic Calligraphy + Indonesian Translation */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 560,
          background: 'linear-gradient(to top, rgba(4,7,14,0.88) 0%, rgba(4,7,14,0.48) 58%, rgba(4,7,14,0) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 64px 168px',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 60, lineHeight: 1.48, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          {cur.ar}
        </div>
        <div style={{width: 108, height: 2, background: 'rgba(232,196,122,0.72)', margin: '14px 0 16px'}} />
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 33, lineHeight: 1.44, color: '#f6f1e8', textShadow: SHADOW, maxWidth: 900}}>
          {cur.id}
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 19, letterSpacing: 4, color: GOLD, marginTop: 14, opacity: 0.92}}>
          {cur.ref}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 3.6, ENDCARD_FROM - 0.2, 10);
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
          background: 'rgba(12, 16, 24, 0.76)',
          border: '1px solid rgba(232,196,122,0.28)',
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Inter',
          fontWeight: 700,
          fontSize: 24,
          color: '#f4efe6',
        }}
      >
        Tadabbur Ayat&nbsp;<span style={{color: GOLD}}>· QS. An-Najm: 39–40</span>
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

export const TadaburNajm39: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    petani: 'models/najm39/petani_mh.glb',
    ladang: 'models/najm39/ladang_hero.glb',
  });
  const s = frame / FPS;

  // Dynamic atmospheric progression across the 30 seconds:
  // 0..10s: Misty indigo pre-dawn -> 10..19s: Gentle rain & sprouting -> 19..30s: Golden sunrise breakthrough!
  const dawn = interpolate(s, [0.0, 11.0, 18.5, 24.5], [0.05, 0.14, 0.42, 1.0], cl);
  const rain = interpolate(s, [9.5, 12.2, 18.2, 20.5], [0.0, 1.0, 0.85, 0.0], cl);
  const growth = interpolate(s, [0.0, 8.5, 16.5, 22.5], [0.04, 0.14, 0.65, 1.12], cl);

  // Crisp filmic color grade interpolating from cool pre-dawn blue-hour to molten golden sunrise!
  const grade: Grade = {
    sat: 0.98 + 0.12 * dawn,
    shadow: [-0.04 + 0.03 * dawn, 0.0, 0.06 - 0.04 * dawn],
    highlight: [0.09 + 0.08 * dawn, 0.05 + 0.05 * dawn, -0.01 - 0.02 * dawn],
    contrast: 1.24 - 0.04 * dawn,
    lift: 0.008 * dawn,
    vignette: 0.70 - 0.12 * dawn,
    bloom: 0.22 + 0.12 * dawn,
    dof: 0.08,
  };

  const fadeIn = interpolate(frame, [0, 16], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION_NAJM39 - 16, DURATION_NAJM39], [0, 1], cl);

  return (
    <AbsoluteFill style={{background: '#050810'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 46, near: 0.05, far: 160, position: [2.45, 1.52, 2.35]}}>
        <Director />
        <PostFX grade={grade} />
        {fontsReady && chars && (
          <>
            <Najm39Set model={chars.ladang.scene} dawn={dawn} rain={rain} growth={growth} />
            <Character
              asset={chars.petani}
              clips={CLIPS}
              path={PATH}
              face={FACE}
              onPose={onFarmerPose}
              shading="real"
              blinkSeed={39}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      {fontsReady && (
        <>
          <TitleCard />
          <VerseOverlay />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/najm39/ambience.mp3')} volume={0.90} />
      <Sequence from={f(REC_START)}>
        <Audio src={staticFile('audio/najm39/recitation.mp3')} volume={1.0} />
      </Sequence>
    </AbsoluteFill>
  );
};
