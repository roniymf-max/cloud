import React from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';

/**
 * Anime-style camera: keys with per-segment easing (inOut, out = crash/snap, in, linear),
 * Dutch roll, and impact shake. Frames are absolute.
 */
export type Ease = 'inOut' | 'out' | 'in' | 'linear' | 'snap';
export type CamKey2 = {at: number; pos: [number, number, number]; look: [number, number, number]; fov?: number; roll?: number; ease?: Ease};

const EASES: Record<Ease, (t: number) => number> = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 4),
  in: (t) => t * t * t,
  linear: (t) => t,
  snap: (t) => 1 - Math.pow(1 - t, 7),
};

export const CameraRig2: React.FC<{keys: CamKey2[]; drift?: number; shake?: {at: number; amp: number; dur: number}[]}> = ({keys, drift = 0, shake = []}) => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].at <= frame) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.at - a.at;
  const t = span > 0 ? EASES[b.ease ?? 'inOut'](Math.min(1, Math.max(0, (frame - a.at) / span))) : 0;
  const mix = (p: number[], q: number[]) => p.map((v, k) => v + (q[k] - v) * t) as [number, number, number];
  const pos = mix(a.pos, b.pos);
  const look = mix(a.look, b.look);
  // handheld drift
  pos[0] += drift * (Math.sin(frame * 0.051) * 0.01 + Math.sin(frame * 0.13 + 2) * 0.003);
  pos[1] += drift * (Math.sin(frame * 0.037 + 1.3) * 0.008 + Math.sin(frame * 0.17) * 0.002);
  // impact shake (decaying)
  let sh = 0;
  for (const s of shake) {
    const d = frame - s.at;
    if (d >= 0 && d < s.dur) sh += s.amp * Math.pow(1 - d / s.dur, 2);
  }
  const lookV = new THREE.Vector3(...look);
  if (sh > 0) {
    const n = (k: number) => Math.sin(frame * 2.7 + k * 1.9) * Math.cos(frame * 1.3 + k);
    pos[0] += sh * n(1) * 0.02;
    pos[1] += sh * n(2) * 0.02;
    lookV.x += sh * n(3) * 0.01;
    lookV.y += sh * n(4) * 0.01;
  }
  camera.position.set(...pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(lookV);
  const roll = (a.roll ?? 0) + ((b.roll ?? a.roll ?? 0) - (a.roll ?? 0)) * t;
  if (roll) camera.rotateZ(roll);
  camera.userData.look = lookV;
  const fov = (a.fov ?? 35) + ((b.fov ?? a.fov ?? 35) - (a.fov ?? 35)) * t;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};
