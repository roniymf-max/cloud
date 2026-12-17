// Tadabbur QS. Ad-Duha [93]. Sunrise -> a night of loneliness on a rooftop -> the light that comes
// -> the morning walk -> three dream-like memories (ayat 6-8) -> giving today (ayat 9-10) -> thanks
// on the roof in the Dhuha sun (ayat 11).
import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {CameraRig2} from '../components/CameraRig2';
import {Grade, PostFX} from '../components/PostFX';
import {useFonts} from '../components/fonts';
import {FPS} from '../config';
import {Env} from '../components/d01/common';
import {DawnWorld} from '../components/d01/DawnWorld';
import {RoofWorld} from '../components/d01/RoofWorld';
import {FieldWorld} from '../components/d01/FieldWorld';
import {Mem6World, Mem7World, Mem8World} from '../components/d01/MemoryWorlds';
import {StreetWorld} from '../components/d01/StreetWorld';
import {
  AYAT, ENDCARD_FROM, FX, ILHAM, KAKEK, KECIL, Look, M6, M7, M8, NENEK, SEAT, SHOTS, SX, TEAR, Track, UMI, YATIM, camKeys, clipFor, f, setOfX, shotAt,
} from './d01/timeline';

const W = 1080;
const H = 1920;

export const GRADES_D: Record<Look, Grade> = {
  black: {sat: 1.0, shadow: [0, 0, 0], highlight: [0.06, 0.03, -0.01], contrast: 1.08, lift: 0, vignette: 0.7, bloom: 1.0, dof: 0},
  dawn: {sat: 1.05, shadow: [-0.01, -0.006, 0.03], highlight: [0.07, 0.03, -0.015], contrast: 1.08, lift: 0.0, vignette: 0.62, bloom: 0.7, dof: 0},
  night: {sat: 0.85, shadow: [-0.02, 0.0, 0.06], highlight: [0.03, 0.025, 0.02], contrast: 1.08, lift: 0.012, vignette: 0.62, bloom: 0.85, dof: 0.9},
  nightLit: {sat: 0.9, shadow: [-0.02, 0.0, 0.055], highlight: [0.06, 0.04, 0.0], contrast: 1.08, lift: 0.012, vignette: 0.66, bloom: 1.05, dof: 1.1},
  blueHour: {sat: 0.95, shadow: [-0.015, 0.0, 0.045], highlight: [0.045, 0.03, 0.0], contrast: 1.06, lift: 0.015, vignette: 0.55, bloom: 0.8, dof: 0.8},
  field: {sat: 1.05, shadow: [-0.01, -0.005, 0.03], highlight: [0.07, 0.035, -0.015], contrast: 1.06, lift: 0.015, vignette: 0.5, bloom: 0.9, dof: 1.0},
  dream: {sat: 0.9, shadow: [0.0, -0.005, 0.03], highlight: [0.05, 0.035, 0.0], contrast: 0.97, lift: 0.04, vignette: 0.45, bloom: 0.7, dof: 1.4},
  dreamNight: {sat: 0.85, shadow: [-0.01, 0.0, 0.05], highlight: [0.06, 0.04, 0.0], contrast: 0.98, lift: 0.035, vignette: 0.55, bloom: 0.9, dof: 1.3},
  dreamWarm: {sat: 0.95, shadow: [0.01, -0.005, 0.02], highlight: [0.07, 0.04, -0.01], contrast: 0.98, lift: 0.04, vignette: 0.5, bloom: 0.65, dof: 1.4},
  street: {sat: 1.04, shadow: [-0.012, -0.004, 0.03], highlight: [0.05, 0.03, -0.01], contrast: 1.05, lift: 0.015, vignette: 0.45, bloom: 0.3, dof: 1.0},
  dhuha: {sat: 1.06, shadow: [-0.01, -0.004, 0.03], highlight: [0.06, 0.035, -0.01], contrast: 1.05, lift: 0.015, vignette: 0.45, bloom: 0.4, dof: 0.7},
};
const ENV: Record<Look, number> = {
  black: 0.05, dawn: 0.1, night: 0.12, nightLit: 0.16, blueHour: 0.3, field: 0.45, dream: 0.35, dreamNight: 0.25, dreamWarm: 0.35, street: 0.5, dhuha: 0.55,
};
const DREAM = new Set<Look>(['dream', 'dreamNight', 'dreamWarm']);

const Clip: React.FC<{near: number; far: number}> = ({near, far}) => {
  const cam = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  if (cam.near !== near || cam.far !== far) {
    cam.near = near;
    cam.far = far;
    cam.updateProjectionMatrix();
  }
  return null;
};

/** Mem7 sets a fog; every other set clears it */
const FogReset: React.FC<{keep: boolean}> = ({keep}) => {
  const scene = useThree((st) => st.scene);
  if (!keep) scene.fog = null;
  return null;
};

const xAt = (t: Track, frame: number) => {
  let i = 0;
  while (i < t.path.length - 1 && t.path[i + 1].at <= frame) i++;
  return t.path[i].x;
};

// ---------------------------------------------------------------------------
// The tear (ayat 3): from the inner corner of his left eye down the cheek, then it falls
// ---------------------------------------------------------------------------
type TearRef = {eye: THREE.Vector3; q: THREE.Quaternion; ok: boolean};
// offsets from the centre of the left eye, in the head bone's frame (+x his left, +y up, +z forward)
export const TEAR_LID = new THREE.Vector3(0.008, -0.012, 0.017);
export const TEAR_RUN = 0.042;
const TEAR_DEBUG = false;
const Tear: React.FC<{r: TearRef; s: number}> = ({r, s}) => {
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({color: '#e8f2ff', roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0, ior: 1.33, specularIntensity: 1, emissive: '#3a4a5a', emissiveIntensity: 0.4, envMapIntensity: 3}),
    []
  );
  const at = (k: THREE.Vector3) => k.clone().applyQuaternion(r.q).add(r.eye);
  // from the lower lid, the drop runs down with gravity over the cheek (kept just off the skin)
  const along = (k: number) => {
    const out = new THREE.Vector3(1, 0, 0).applyQuaternion(r.q);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(r.q);
    return at(TEAR_LID).add(new THREE.Vector3(0, -TEAR_RUN * k, 0)).addScaledVector(out, 0.007 * Math.sin(k * Math.PI) + 0.004 * k).addScaledVector(fwd, 0.004 * k);
  };
  if (TEAR_DEBUG && r.ok) {
    return (
      <>
        {[0, 0.25, 0.5, 0.75, 1].map((k) => (
          <mesh key={k} position={along(k)}><sphereGeometry args={[0.0025, 8, 6]} /><meshBasicMaterial color={k ? 'lime' : 'yellow'} /></mesh>
        ))}
      </>
    );
  }
  const t = s - TEAR.from;
  if (!r.ok || t < 0 || s > 21.3) return null;
  const gone = t > TEAR.slide + TEAR.fall;
  const sl = Math.min(1, t / TEAR.slide);
  const e = sl * sl * (3 - 2 * sl);
  const p = along(e);
  let sc = 0.6 + 0.4 * Math.min(1, t / 0.25);
  if (t > TEAR.slide) {
    const ft = t - TEAR.slide;
    p.y -= 0.5 * 9.8 * ft * ft + 0.05 * ft;
    sc = 1;
  }
  const pts = Array.from({length: 12}, (_, i) => along((i / 11) * e * 0.97));
  const trail = e > 0.03 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.00055, 5, false) : null;
  return (
    <>
      {trail && <mesh geometry={trail} material={mat} />}
      <group position={p} visible={!gone}>
        <mesh material={mat} scale={[0.0036 * sc, 0.0052 * sc, 0.0036 * sc]}>
          <sphereGeometry args={[1, 16, 12]} />
        </mesh>
        {/* the bright glint that makes it read at this size */}
        <mesh position={[0.0, 0.001, 0.0028]}>
          <sphereGeometry args={[0.0011, 8, 6]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>
    </>
  );
};

type Chars = NonNullable<ReturnType<typeof useCharacters<'ilham' | 'kecil' | 'nenek' | 'umi' | 'yatim' | 'kakek'>>>;

export const StageD: React.FC<{chars: Chars}> = ({chars}) => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  const [near, far] = clipFor(shot.set);
  const tear = useMemo<TearRef>(() => ({eye: new THREE.Vector3(), q: new THREE.Quaternion(), ok: false}), []);
  const tracks = [
    {key: 'ilham', t: ILHAM, seed: 0},
    {key: 'kecil', t: KECIL, seed: 1},
    {key: 'nenek', t: NENEK, seed: 2},
    {key: 'umi', t: UMI, seed: 3},
    {key: 'yatim', t: YATIM, seed: 4},
    {key: 'kakek', t: KAKEK, seed: 5},
  ] as const;
  const roof = shot.roof?.(s);
  const dawn = shot.dawn?.(s);
  const mem = shot.mem?.(s) ?? 0;
  tear.ok = false;
  return (
    <>
      <Clip near={near} far={far} />
      <FogReset keep={shot.set === 'mem7'} />
      <Env intensity={ENV[shot.look]} />
      <CameraRig2 keys={camKeys(shot)} drift={shot.drift ?? 0} />
      {shot.set === 'dawn' && dawn && <DawnWorld s={s} {...dawn} />}
      {shot.set === 'roof' && roof && <RoofWorld s={s} {...roof} seat={SEAT} />}
      {shot.set === 'field' && <FieldWorld s={s} cx={FX} />}
      {shot.set === 'mem6' && <Mem6World s={s} cx={M6} warm={mem} />}
      {shot.set === 'mem7' && <Mem7World s={s} cx={M7} light={mem} />}
      {shot.set === 'mem8' && <Mem8World s={s} cx={M8} warm={mem} bowl={s >= 59.55} />}
      {shot.set === 'street' && <StreetWorld s={s} cx={SX} />}
      <PostFX grade={GRADES_D[shot.look]} />
      {tracks.map(({key, t, seed}) => {
        const hidden = (t.hide ?? []).some(([a, b]) => s >= a && s < b);
        return (
          <Character
            key={key}
            asset={chars[key]}
            clips={t.clips}
            path={t.path}
            holds={t.holds}
            face={t.face}
            blinkSeed={seed}
            shading="soft"
            visible={!hidden && setOfX(xAt(t, frame)) === shot.set}
            onPose={
              key === 'ilham'
                ? (root) => {
                    if (!((s >= TEAR.from - 0.1 && s <= 21.35) || TEAR_DEBUG)) return;
                    // the Gaze node's origin is the centre of the left eye (it is parented to the Head bone)
                    let head: THREE.Object3D | null = null;
                    let gaze: THREE.Object3D | null = null;
                    root.traverse((o) => {
                      if (!head && (o as THREE.Bone).isBone && o.name === 'Head') head = o;
                      if (!gaze && o.name === 'Gaze') gaze = o;
                    });
                    const hd = head as THREE.Object3D | null;
                    const gz = gaze as THREE.Object3D | null;
                    if (!hd || !gz) return;
                    gz.getWorldPosition(tear.eye);
                    hd.getWorldQuaternion(tear.q);
                    tear.ok = true;
                  }
                : undefined
            }
          />
        );
      })}
      {shot.set === 'roof' && <Tear r={tear} s={s} />}
    </>
  );
};

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 8) => interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);
const up = (frame: number, a: number, d = 10, px = 16) => interpolate(frame, [f(a), f(a) + d], [px, 0], {...cl, easing: Easing.out(Easing.cubic)});

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.7, 5.3, 16);
  if (o <= 0) return null;
  const k = (a: number) => interpolate(frame, [f(a), f(a) + 14], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 430}}>
      <div style={{opacity: k(0.7), fontFamily: 'Inter', fontWeight: 600, fontSize: 27, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>TADABBUR</div>
      <div style={{opacity: k(1.0), transform: `translateY(${up(frame, 1.0, 22, 16)}px)`, fontFamily: 'Amiri Quran', fontSize: 120, lineHeight: 1.7, color: '#fff3dc', direction: 'rtl', textShadow: `${SHADOW}, 0 0 40px rgba(255,170,90,0.35)`}}>
        سُورَةُ الضُّحَىٰ
      </div>
      <div style={{opacity: k(1.4), fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 54, letterSpacing: 3, color: '#fff6e4', textShadow: SHADOW, marginTop: 8}}>QS. Ad-Duha [93]</div>
      <div style={{opacity: k(2.2), width: 300 * k(2.2), height: 2, background: GOLD, margin: '26px 0 22px'}} />
      <div style={{opacity: k(2.5), fontFamily: 'Noto Serif', fontStyle: 'italic', fontWeight: 400, fontSize: 40, color: '#ffe6c4', textShadow: SHADOW}}>Engkau tidak pernah ditinggalkan</div>
      <div style={{opacity: k(3.0) * 0.85, fontFamily: 'Inter', fontWeight: 500, fontSize: 24, letterSpacing: 2, color: '#e8dccb', textShadow: SHADOW, marginTop: 30}}>Tilawah: Ibrahim Idris</div>
    </AbsoluteFill>
  );
};

/** the ayah on screen: Arabic, then the meaning; ayah 3 is held larger and brighter */
const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const a = AYAT.find((x) => s >= x.from && s < x.to);
  if (!a) return null;
  const o = interpolate(frame, [f(a.from), f(a.from) + 12, f(a.to) - 10, f(a.to)], [0, 1, 1, 0], cl);
  const tr = interpolate(frame, [f(a.from + (a.hold ? 1.1 : 0.45)), f(a.from + (a.hold ? 1.1 : 0.45)) + 14], [0, 1], cl);
  const big = !!a.hold;
  const glow = big ? 0.6 + 0.4 * Math.sin(s * 1.6) : 0;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 900, background: 'linear-gradient(rgba(0,0,0,0), rgba(0,0,0,0.5) 60%, rgba(0,0,0,0.62))'}} />
      <div style={{position: 'absolute', left: 60, right: 60, bottom: big ? 470 : 430, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
        <div
          style={{
            transform: `translateY(${up(frame, a.from, 16, 14)}px)`, fontFamily: 'Amiri Quran', fontSize: big ? 92 : 78, lineHeight: 1.9, direction: 'rtl',
            color: big ? '#ffe7b0' : '#fff6e4', textShadow: big ? `${SHADOW}, 0 0 ${26 + 20 * glow}px rgba(255,190,100,0.6)` : SHADOW,
          }}
        >
          {a.ar}
        </div>
        <div style={{opacity: tr, transform: `translateY(${(1 - tr) * 10}px)`, fontFamily: 'Noto Serif', fontWeight: 700, fontSize: big ? 52 : 42, lineHeight: 1.3, color: big ? '#fff2d6' : '#ffffff', textShadow: SHADOW, marginTop: big ? 4 : 0, maxWidth: 900}}>
          {a.id}
        </div>
        <div style={{opacity: tr * 0.9, fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: 4, color: GOLD, textShadow: SHADOW, marginTop: 16}}>QS. AD-DUHA [93]: {a.n}</div>
      </div>
    </AbsoluteFill>
  );
};

/** soft flashes between shots: white for the quick flashback, warm haze into and out of memories */
const Dissolves: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  let o = 0;
  let color = '#fff6ea';
  for (const sh of SHOTS) {
    if (!sh.dissolve) continue;
    const d = sh.dissolve;
    const k = s < sh.from ? 1 - (sh.from - s) / (d * 0.5) : 1 - (s - sh.from) / d;
    if (k > 0 && k <= 1) {
      const v = k * k * (3 - 2 * k);
      if (v > o) {
        o = v;
        color = sh.look === 'night' ? '#ffffff' : DREAM.has(sh.look) ? '#fff0dc' : '#fff8ee';
      }
    }
  }
  if (o <= 0.001) return null;
  return <AbsoluteFill style={{background: color, opacity: o * 0.92}} />;
};

/** memories: haze, a soft blur at the edges of the frame, light leak */
const DreamFrame: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const sh = shotAt(s);
  if (!DREAM.has(sh.look)) return null;
  const warm = sh.look === 'dreamNight' ? 'rgba(170,190,255,0.10)' : 'rgba(255,210,160,0.14)';
  const leak = 0.5 + 0.5 * Math.sin(s * 0.7);
  return (
    <>
      <AbsoluteFill
        style={{
          backdropFilter: 'blur(9px)', WebkitBackdropFilter: 'blur(9px)',
          maskImage: 'radial-gradient(ellipse 62% 48% at 50% 46%, transparent 35%, black 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 62% 48% at 50% 46%, transparent 35%, black 100%)',
        }}
      />
      <AbsoluteFill style={{background: `radial-gradient(ellipse 70% 55% at 50% 45%, rgba(255,255,255,0) 40%, ${warm} 100%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(circle at ${85 - 10 * leak}% ${12 + 6 * leak}%, rgba(255,190,120,${0.16 + 0.08 * leak}) 0%, rgba(255,190,120,0) 40%)`, mixBlendMode: 'screen'}} />
    </>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  const dip = interpolate(frame, [e - 14, e], [0, 1], cl);
  if (frame < e - 14) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 12], [0, 1], cl);
  const mark = interpolate(k, [4, 22], [0, 1], cl);
  const scale = interpolate(k, [4, 40], [0.92, 1], {...cl, easing: Easing.out(Easing.cubic)});
  const text = interpolate(k, [16, 32], [0, 1], cl);
  const textY = interpolate(k, [16, 32], [14, 0], {...cl, easing: Easing.out(Easing.cubic)});
  const glow = 0.55 + 0.45 * interpolate(k, [18, 40, 80], [0, 1, 0.6], cl);
  return (
    <>
      <AbsoluteFill style={{background: '#000', opacity: dip}} />
      <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
        <div style={{position: 'absolute', left: 540 - 220, top: 760 - 240, width: 440, height: 440, borderRadius: '50%', background: 'radial-gradient(circle, rgba(214,170,80,0.16) 0%, rgba(214,170,80,0) 65%)', opacity: glow * mark}} />
        <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 606, width: 288, opacity: mark, transform: `scale(${scale})`, filter: `drop-shadow(0 0 ${10 * glow}px rgba(230,180,90,0.45))`}} />
        <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 934, width: 562, opacity: text, transform: `translateY(${textY}px)`, filter: 'drop-shadow(0 0 8px rgba(230,180,90,0.35))'}} />
      </AbsoluteFill>
    </>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(5.4), f(6.0), f(ENDCARD_FROM) - 16, f(ENDCARD_FROM) - 8], [0, 1, 1, 0], cl);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 239, height: 48, padding: '0 20px', boxSizing: 'border-box', borderRadius: 11, background: 'rgba(22, 20, 26, 0.82)', display: 'flex', alignItems: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, letterSpacing: 0.2, color: '#f4efe6'}}>
        Tadabbur&nbsp;<span style={{color: '#ec8a3c'}}>Qur’an</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Sound: the recitation (cut at breaths) + original SFX (scripts/make_sfx_duha.py), no music
// ---------------------------------------------------------------------------
type Cue = [string, number, number];
// Sparse on purpose: only cues that answer something on screen (the tear, the first steps on the grass,
// the memory shifts, the bowl and the book, the end-card logo). No ambience hits, no pads.
export const SFX_D: Cue[] = [
  ['drop', TEAR.from + TEAR.slide + TEAR.fall - 0.02, 0.45],
  ['step_grass', 29.25, 0.16],
  ['step_grass', 31.25, 0.19],
  ['step_grass', 33.25, 0.16],
  ['step_grass', 35.25, 0.19],
  ['memory', 36.45, 0.5],
  ['memory', 44.15, 0.45],
  ['memory', 54.05, 0.45],
  ['bowl', 59.5, 0.5],
  ['book', 66.4, 0.4],
  ['logo', ENDCARD_FROM - 0.45, 0.5],
];

const bedVolume = (match: (s: number) => boolean, gain: number) => (fr: number) => {
  const s = fr / FPS;
  const v = ((match(s) ? 1 : 0) * 2 + (match(s - 0.1) ? 1 : 0) + (match(s + 0.1) ? 1 : 0)) / 4;
  const end = interpolate(s, [ENDCARD_FROM - 0.8, ENDCARD_FROM + 0.4], [1, 0], cl);
  return gain * v * end;
};
const isShot = (pred: (set: string, look: Look) => boolean) => (s: number) => {
  const sh = shotAt(s);
  return pred(sh.set, sh.look);
};

export const Duha: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({
    ilham: 'models/d01/ilham.glb', kecil: 'models/d01/kecil.glb', nenek: 'models/d01/nenek.glb',
    umi: 'models/d01/umi.glb', yatim: 'models/d01/yatim.glb', kakek: 'models/d01/kakek.glb',
  });
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} shadows camera={{fov: 34, near: 0.02, far: 2000, position: [0, 1.5, 5]}}>
        {fontsReady && chars && (
          <>
            <StageD chars={chars} />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      <DreamFrame />
      <Dissolves />
      {fontsReady && (
        <>
          <TitleCard />
          <AyahCard />
          <Watermark />
          <EndCard />
        </>
      )}
      <Audio src={staticFile('audio/duha.wav')} />
      <Audio src={staticFile('audio/sfxd/bed_dawn.wav')} volume={bedVolume(isShot((st) => st === 'dawn'), 0.22)} loop />
      <Audio src={staticFile('audio/sfxd/bed_night.wav')} volume={bedVolume(isShot((st, l) => st === 'roof' && (l === 'night' || l === 'nightLit')), 0.2)} loop />
      <Audio src={staticFile('audio/sfxd/bed_morning.wav')} volume={bedVolume(isShot((st, l) => (st === 'roof' && (l === 'blueHour' || l === 'dhuha')) || st === 'field'), 0.2)} loop />
      <Audio src={staticFile('audio/sfxd/bed_dream.wav')} volume={bedVolume(isShot((_, l) => DREAM.has(l)), 0.18)} loop />
      <Audio src={staticFile('audio/sfxd/bed_street.wav')} volume={bedVolume(isShot((st) => st === 'street'), 0.2)} loop />
      {SFX_D.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/sfxd/${name}.wav`)} volume={vol * 0.8} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
