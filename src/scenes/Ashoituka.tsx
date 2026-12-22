import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {AshoitukaSet, AshPlace} from '../components/ashoituka/AshoitukaSets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Muhasabah — 'Ashoituka Robbi (Syaikh Mansur Al-Salimi). 9:16, 30 fps, 60.0 s.
 * Permanent MakeHuman MPFB2 character (tokoh_v6_mh.glb) rendered with anime cel-shading + ink outline (toon.ts)
 * inside unified 3D environments: wet night street (KOPI), wet marble mosque courtyard, and carved dawn mosque hall.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION_ASHOITUKA = f(60.0);
const ENDCARD_FROM = 56.0;

// ---------- Camera Shots (6 cinematic cuts across 3 unified 3D environments) ----------

type V3 = [number, number, number];
type Shot = {from: number; place: AshPlace; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};

const SHOTS: Shot[] = [
  // Shot 1 (0.0 - 11.6s): Wide environmental wet night street — Karaoke/Night Club on left, deep neon city receding behind
  {from: 0.0, place: 'street', p0: [0.85, 1.48, 2.75], p1: [0.65, 1.45, 2.05], l0: [-0.95, 1.55, -3.5], l1: [-0.85, 1.50, -3.5], fov: 46},
  // Shot 2 (11.6 - 19.7s): Medium-wide 3/4 street angle — comfortable distance showing club entrance, rain & neon reflections
  {from: 11.6, place: 'street', p0: [1.55, 1.52, 0.35], p1: [1.35, 1.48, -0.05], l0: [-0.95, 1.38, -2.5], l1: [-0.95, 1.36, -2.5], fov: 42},
  // Shot 3 (19.7 - 27.7s): Medium-wide low-angle 3/4 looking down the deep rainy neon street (NOT tight close-up)
  {from: 19.7, place: 'street', p0: [-1.55, 1.25, 0.55], p1: [-1.35, 1.28, 0.15], l0: [-0.45, 1.55, -2.6], l1: [-0.35, 1.62, -2.8], fov: 42},
  // Shot 4 (27.7 - 34.2s): Wide 3/4 rear-tracking walk across wet marble courtyard — character centered, dome & dawn sky glowing ahead
  {from: 27.7, place: 'courtyard', p0: [1.15, 1.58, 3.4], p1: [0.95, 1.62, -1.4], l0: [0.15, 3.0, -16.0], l1: [0.0, 3.6, -20.0], fov: 54},
  // Shot 5 (34.2 - 40.5s): Wide majestic low-angle 3/4 courtyard tracking — character cleanly framed right-third + ribbed dome, minarets & dawn sky
  {from: 34.2, place: 'courtyard', p0: [-0.45, 1.38, -2.0], p1: [-0.25, 1.48, -6.0], l0: [0.25, 3.3, -18.0], l1: [0.10, 4.0, -21.0], fov: 54},
  // Shot 6 (40.5 - 48.0s): Medium-wide mosque hall — full/knees-up raising hands in du'a framed by pillars, chandelier & dawn windows
  {from: 40.5, place: 'hall', p0: [0.85, 1.42, 2.65], p1: [0.62, 1.46, 2.15], l0: [0.0, 1.65, -1.2], l1: [0.0, 1.72, -1.5], fov: 44},
  // Shot 7 (48.0 - 60.0s): Wide majestic pull-back across the sunlit mosque sanctuary with diagonal golden god-rays & dust motes
  {from: 48.0, place: 'hall', p0: [-0.75, 1.48, 2.25], p1: [-1.05, 1.68, 3.45], l0: [0.0, 1.75, -1.6], l1: [0.0, 2.05, -2.2], fov: 48},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 60.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

const GRADES: Record<AshPlace, Grade> = {
  street: {sat: 0.96, shadow: [-0.05, -0.01, 0.08], highlight: [0.10, 0.04, 0.05], contrast: 1.24, lift: -0.01, vignette: 0.78, bloom: 0.42, dof: 0.24},
  courtyard: {sat: 0.98, shadow: [-0.04, -0.01, 0.06], highlight: [0.12, 0.07, -0.02], contrast: 1.20, lift: 0.0, vignette: 0.70, bloom: 0.44, dof: 0.20},
  hall: {sat: 1.0, shadow: [-0.03, -0.01, 0.05], highlight: [0.14, 0.09, -0.03], contrast: 1.22, lift: 0.0, vignette: 0.72, bloom: 0.46, dof: 0.22},
};

// ---------- Character Skeletal Clips, World Path & Expressions ----------

const CLIPS: ClipKey[] = [
  {at: f(0.0), clip: 'idle'},
  {at: f(3.5), clip: 'look_down', fade: 0.6},
  {at: f(11.6), clip: 'worried', fade: 0.5},
  {at: f(19.7), clip: 'idle', fade: 0.6},
  {at: f(27.7), clip: 'walk', fade: 0.3},
  {at: f(40.5), clip: 'dua_in', loop: false, fade: 0.4},
  {at: f(42.2), clip: 'dua', fade: 0.5},
  {at: f(49.5), clip: 'dua', fade: 0.4},
];

const PATH: PathKey[] = [
  // Standing on rainy sidewalk edge outside corner Karaoke/Night Club, facing slightly right-front
  {at: f(0.0), x: -0.75, z: -2.2, rotY: 0.28},
  {at: f(27.65), x: -0.75, z: -2.2, rotY: 0.28},
  // Walking forward along wet marble courtyard beside the octagonal fountain toward the mosque portal
  {at: f(27.7), x: 0.65, z: -1.5, rotY: Math.PI},
  {at: f(40.45), x: 0.65, z: -11.2, rotY: Math.PI, lin: true},
  // Standing inside grand mosque hall bathed in golden dawn rays, raising hands in du'a
  {at: f(40.5), x: 0.0, z: -0.6, rotY: 0.14},
  {at: f(60.0), x: 0.0, z: -0.6, rotY: 0.14},
];

const FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.45, smile: 0.0},
  {at: f(11.6), sad: 0.78, smile: 0.0},
  {at: f(19.7), sad: 0.55, smile: 0.0},
  {at: f(26.5), sad: 0.15, smile: 0.12},
  {at: f(34.0), sad: 0.10, smile: 0.18},
  {at: f(40.5), sad: 0.85, smile: 0.0},
  {at: f(48.0), sad: 0.72, smile: 0.0},
  {at: f(54.5), sad: 0.12, smile: 0.28},
];

// ---------- Lyrics (Exact Arabic + Indonesian synced to audio @ +2.0s) ----------

const LYRICS = [
  {from: 2.00, to: 11.35, ar: 'عَصَيْتُكَ رَبِّي فَأَمْهَلْتَنِي', id: '“Aku bermaksiat kepada-Mu, ya Rabb, namun Engkau tetap memberiku tangguh”'},
  {from: 11.85, to: 19.45, ar: 'وَتَسْتُرُنِي رَغْمَ أَنِّي عَنِيدْ', id: '“Dan Engkau menutupi aibku, padahal aku tetap membangkang”'},
  {from: 19.90, to: 27.45, ar: 'لِأَنَّكَ رَبِّي غَفُورٌ وَدُودْ', id: '“Karena Engkau, ya Rabb, Maha Pengampun lagi Maha Penyayang”'},
  {from: 27.90, to: 40.25, ar: 'رَحِيمٌ بِكُلِّ الْوَرَى وَالْعَبِيدْ', id: '“Maha Penyayang kepada seluruh makhluk dan hamba-Nya”'},
  {from: 40.50, to: 47.75, ar: 'أَتَيْتُكَ يَا خَالِقِي بَاكِيًا', id: '“Aku datang kepada-Mu, wahai Penciptaku, sambil menangis”'},
  {from: 48.35, to: 55.30, ar: 'وَدَمْعُ الْأَسَى كُلَّ حِينٍ يَزِيدْ', id: '“Dan air mata penyesalan ini terus bertambah di setiap waktu”'},
];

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
  camera.position.set(p[0], p[1], p[2]);
  camera.lookAt(l[0], l[1], l[2]);
  if (camera instanceof THREE.PerspectiveCamera) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

// ---------- HUD Overlays ----------

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.2, 2.3, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '42px 60px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,20,0.68) 0%, rgba(6,10,20,0) 75%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 26, letterSpacing: 9, color: GOLD, textShadow: SHADOW}}>MUHASABAH</div>
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 102, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl', marginTop: 14, lineHeight: 1.25}}>
          عَصَيْتُكَ رَبِّي
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 36, color: '#ffffff', textShadow: SHADOW, marginTop: 8}}>
          ‘Ashoituka Robbi
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 22, color: 'rgba(235,225,205,0.88)', textShadow: SHADOW, marginTop: 10}}>
          Syair: Syaikh Mansur Al-Salimi
        </div>
      </div>
    </AbsoluteFill>
  );
};

const LyricOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const cur = LYRICS.find((l) => s >= l.from && s < l.to);
  if (!cur) return null;
  const o = win(frame, cur.from, cur.to, 12);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 540,
          background: 'linear-gradient(to top, rgba(4,7,15,0.86) 0%, rgba(4,7,15,0.48) 55%, rgba(4,7,15,0) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 76px 175px',
          textAlign: 'center',
        }}
      >
        <div style={{width: 120, height: 2, background: 'rgba(232,196,122,0.72)', marginBottom: 22}} />
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 70, lineHeight: 1.38, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          {cur.ar}
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 33, lineHeight: 1.4, color: '#f4efe6', textShadow: SHADOW, marginTop: 14, maxWidth: 900}}>
          {cur.id}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 2.3, ENDCARD_FROM - 0.3, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 46,
          top: 120,
          height: 50,
          padding: '0 24px',
          borderRadius: 12,
          background: 'rgba(18, 20, 28, 0.80)',
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Inter',
          fontWeight: 700,
          fontSize: 27,
          color: '#f4efe6',
        }}
      >
        Muhasabah
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 56, top: 114, width: 72, opacity: 0.72}} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  if (frame < e - 12) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 16], [0, 1], cl);
  const mark = interpolate(k, [6, 26], [0, 1], cl);
  const text = interpolate(k, [16, 36], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <div style={{position: 'absolute', left: 540 - 220, top: 760 - 240, width: 440, height: 440, borderRadius: '50%', background: 'radial-gradient(circle, rgba(214,170,80,0.18) 0%, rgba(214,170,80,0) 65%)', opacity: mark}} />
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 140, top: 640, width: 280, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 270, top: 960, width: 540, opacity: text}} />
      <div style={{position: 'absolute', left: 80, right: 80, top: 1120, textAlign: 'center', fontFamily: 'Noto Serif', fontSize: 34, color: '#fff8ea', textShadow: SHADOW, opacity: text}}>
        Tidak pernah terlambat untuk pulang kepada-Nya.
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 110, textAlign: 'center', fontFamily: 'Inter', fontSize: 21, color: 'rgba(180,185,205,0.65)', opacity: text}}>
        Animasi 3D dibuat dengan bantuan AI
      </div>
    </AbsoluteFill>
  );
};

// ---------- Main Composition ----------

export const Ashoituka: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    v6: 'models/v6/tokoh_v6_mh.glb',
    club: 'models/ashoituka/club_corner.glb',
    mosque: 'models/ashoituka/mosque_sanctuary.glb',
    hall: 'models/ashoituka/mosque_hall_hero.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const dawn =
    place === 'courtyard'
      ? interpolate(s, [27.7, 40.5], [0.15, 0.72], cl)
      : place === 'hall'
      ? interpolate(s, [40.5, 55.5], [0.12, 1.0], cl)
      : 0;
  const fadeIn = interpolate(frame, [0, 16], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION_ASHOITUKA - 18, DURATION_ASHOITUKA], [0, 1], cl);

  // Subtle dip-to-black at major location switches (27.7s street->courtyard, 40.5s courtyard->hall)
  const cutDip =
    Math.max(
      interpolate(s, [27.45, 27.7, 27.95], [0, 0.85, 0], cl),
      interpolate(s, [40.25, 40.5, 40.75], [0, 0.85, 0], cl)
    );

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 46, near: 0.05, far: 160, position: [0.85, 1.48, 2.75]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <AshoitukaSet
              place={place}
              dawn={dawn}
              models={{
                club: chars.club.scene,
                mosque: chars.mosque.scene,
                hall: chars.hall.scene,
              }}
            />
            <Character
              asset={chars.v6}
              clips={CLIPS}
              path={PATH}
              face={FACE}
              shading="toon"
              blinkSeed={4}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      {fontsReady && (
        <>
          <TitleCard />
          <LyricOverlay />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Sequence from={f(2.0)}>
        <Audio src={staticFile('audio/ashoituka/ashoituka.mp3')} volume={1.0} />
      </Sequence>
      <Audio
        src={staticFile('audio/rain-loop.wav')}
        loop
        volume={(fr) => {
          const sec = fr / FPS;
          return 0.13 * interpolate(sec, [0, 1.2, 36.0, 42.5], [0, 1, 1, 0], cl);
        }}
      />
    </AbsoluteFill>
  );
};
