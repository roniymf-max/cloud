import React, {useMemo} from 'react';
import * as THREE from 'three';
import {PI, V3} from './kit';

/**
 * Background figures for crowds of the old city: a long robe that flares to the ground, sleeves,
 * a head with a wrapped turban or a veil. Poses: stand, walk, raise (hands up in prayer), kneel, bow.
 * Kept for the middle and far distance; the close figures are the real characters.
 */
export type RobeLook = {robe: string; skin: string; head: string; veil?: boolean; h?: number; sash?: string};
export type RobePose = 'stand' | 'walk' | 'raise' | 'kneel' | 'bow' | 'look_up' | 'point';

const cache = new Map<string, THREE.Material>();
const mat = (c: string) => {
  if (!cache.has(c)) cache.set(c, new THREE.MeshStandardMaterial({color: c, roughness: 0.92}));
  return cache.get(c)!;
};
let ROBE: THREE.BufferGeometry | null = null;
const robeGeo = () => {
  if (ROBE) return ROBE;
  const pts = [
    [0.001, 0], [0.3, 0], [0.29, 0.1], [0.25, 0.5], [0.21, 0.85], [0.19, 1.0], [0.2, 1.15], [0.22, 1.3], [0.2, 1.4], [0.12, 1.47], [0.07, 1.5], [0.001, 1.5],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  ROBE = new THREE.LatheGeometry(pts, 18);
  const pa = ROBE.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    // a bit deeper front to back at the chest, folds at the hem
    const y = pa.getY(i), x = pa.getX(i), z = pa.getZ(i);
    const a = Math.atan2(z, x);
    const fold = 1 + 0.06 * Math.sin(a * 7) * Math.max(0, 1 - y / 0.9);
    pa.setX(i, x * fold * (y > 1.0 ? 1.12 : 1));
    pa.setZ(i, z * fold * (y > 1.0 ? 0.86 : 1));
  }
  ROBE.computeVertexNormals();
  return ROBE;
};

export const Robe: React.FC<{p: V3; rotY: number; look: RobeLook; pose?: RobePose; t: number; phase?: number}> = ({p, rotY, look, pose = 'stand', t, phase = 0}) => {
  const geo = useMemo(() => robeGeo(), []);
  const k = (look.h ?? 1.7) / 1.7;
  const ph = t * 5.6 + phase;
  const walk = pose === 'walk';
  const bob = walk ? Math.abs(Math.cos(ph)) * 0.03 : Math.sin(t * 1.2 + phase) * 0.006;
  const sw = walk ? Math.sin(ph) * 0.35 : 0;
  const kneel = pose === 'kneel' || pose === 'bow';
  const bow = pose === 'bow' ? 0.9 + 0.15 * Math.sin(t * 0.6 + phase) : 0;
  const lean = (walk ? 0.06 : 0) + (pose === 'look_up' ? -0.12 : 0);
  // arms: shoulder pitch/roll per pose
  const armL: [number, number] = pose === 'raise' ? [-2.2 + 0.05 * Math.sin(t + phase), 0.35] : pose === 'point' ? [-1.5, 0.1] : kneel ? [-0.5, 0.1] : [sw, 0.1];
  const armR: [number, number] = pose === 'raise' ? [-2.2 + 0.05 * Math.sin(t + phase + 1), -0.35] : kneel ? [-0.5, -0.1] : [-sw, -0.1];
  const headTilt = pose === 'look_up' || pose === 'raise' ? -0.35 : bow ? 0.3 : Math.sin(t * 0.5 + phase) * 0.05;
  return (
    <group position={[p[0], p[1] + bob, p[2]]} rotation={[0, rotY, 0]} scale={[k, k, k]}>
      <group position={[0, kneel ? -0.55 : 0, 0]} rotation={[lean + bow, 0, 0]}>
        <mesh geometry={geo} material={mat(look.robe)} scale={kneel ? [1.25, 0.72, 1.5] : [1, 1, 1]} position={[0, kneel ? 0.55 : 0, kneel ? -0.1 : 0]} castShadow receiveShadow />
        {look.sash && (
          <mesh material={mat(look.sash)} position={[0, kneel ? 1.25 : 0.98, 0]}>
            <cylinderGeometry args={[0.2, 0.205, 0.08, 16]} />
          </mesh>
        )}
        {(
          [
            [-1, armL],
            [1, armR],
          ] as [number, [number, number]][]
        ).map(([sd, [pitch, roll]]) => (
          <group key={sd} position={[sd * 0.25, kneel ? 1.82 : 1.37, 0]} rotation={[pitch, 0, roll + sd * 0.12]}>
            <mesh material={mat(look.robe)} position={[0, -0.27, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.1, 0.56, 8]} />
            </mesh>
            <mesh material={mat(look.skin)} position={[0, -0.6, 0]}>
              <sphereGeometry args={[0.05, 8, 6]} />
            </mesh>
          </group>
        ))}
        <group position={[0, kneel ? 2.03 : 1.6, 0]} rotation={[headTilt, Math.sin(t * 0.3 + phase) * 0.15, 0]}>
          <mesh material={mat(look.skin)} castShadow>
            <sphereGeometry args={[0.115, 14, 10]} />
          </mesh>
          {look.veil ? (
            <>
              <mesh material={mat(look.head)} position={[0, 0.02, -0.015]} castShadow>
                <sphereGeometry args={[0.145, 14, 10, 0, PI * 2, 0, PI * 0.62]} />
              </mesh>
              <mesh material={mat(look.head)} position={[0, -0.16, -0.02]}>
                <cylinderGeometry args={[0.13, 0.22, 0.3, 14, 1, true]} />
              </mesh>
            </>
          ) : (
            <mesh material={mat(look.head)} position={[0, 0.09, -0.005]} castShadow>
              <torusGeometry args={[0.095, 0.055, 8, 16]} />
            </mesh>
          )}
          {!look.veil && (
            <mesh material={mat(look.head)} position={[0, 0.11, -0.005]}>
              <sphereGeometry args={[0.1, 12, 8, 0, PI * 2, 0, PI * 0.5]} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  );
};

export const LOOKS: RobeLook[] = [
  {robe: '#8a5a3a', skin: '#b07a52', head: '#e2d6bc', sash: '#c8a868'},
  {robe: '#5a4632', skin: '#a8724c', head: '#3a2e24'},
  {robe: '#6a5a7a', skin: '#b98660', head: '#4a3a52', veil: true, h: 1.6},
  {robe: '#a89070', skin: '#9a6440', head: '#7a2a22', sash: '#4a3a2a'},
  {robe: '#3e4a5a', skin: '#b48058', head: '#d6c6a4'},
  {robe: '#7a4a36', skin: '#c08a62', head: '#2a2420', veil: true, h: 1.58},
  {robe: '#c8b494', skin: '#a8724c', head: '#5a3a2a', sash: '#8a3a2a'},
  {robe: '#4a5a3a', skin: '#b07a52', head: '#e8dcc0'},
  {robe: '#8a6a5a', skin: '#b98660', head: '#6a4a3a', veil: true, h: 1.62},
  {robe: '#2e3a4a', skin: '#a46e4a', head: '#c8b898', sash: '#b89a62'},
];
