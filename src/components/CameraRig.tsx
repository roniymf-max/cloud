import React from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';

export type CamKey = {at: number; pos: [number, number, number]; look: [number, number, number]; fov?: number};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Keyframed camera (frames local to the Sequence), eased between keys. */
export const CameraRig: React.FC<{keys: CamKey[]; shake?: number}> = ({keys, shake = 0}) => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].at <= frame) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.at - a.at;
  const t = span > 0 ? ease(Math.min(1, Math.max(0, (frame - a.at) / span))) : 0;
  const mix = (p: number[], q: number[]) => p.map((v, k) => v + (q[k] - v) * t) as [number, number, number];
  const pos = mix(a.pos, b.pos);
  const look = mix(a.look, b.look);
  // subtle handheld drift, deterministic
  const s = shake;
  pos[0] += s * Math.sin(frame * 0.051) * 0.01;
  pos[1] += s * Math.sin(frame * 0.037 + 1.3) * 0.008;
  camera.position.set(...pos);
  const lookV = new THREE.Vector3(...look);
  camera.lookAt(lookV);
  camera.userData.look = lookV;
  const fov = (a.fov ?? 35) + ((b.fov ?? a.fov ?? 35) - (a.fov ?? 35)) * t;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  return null;
};
