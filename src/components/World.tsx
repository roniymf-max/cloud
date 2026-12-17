import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';

/** Night room with a moonlit window, deterministic rain. Used for the "room" scene. */
export const RoomWorld: React.FC<{rain?: boolean}> = ({rain = true}) => {
  const frame = useCurrentFrame();
  return (
    <>
      <color attach="background" args={['#0b1020']} />
      <ambientLight intensity={0.25} color="#8fa6d8" />
      {/* moonlight through window */}
      <directionalLight position={[-3, 4, 2]} intensity={1.6} color="#cfe0ff" />
      <mesh position={[0, 0, -2]}>
        <planeGeometry args={[6, 4]} />
        <meshStandardMaterial color="#1b2238" />
      </mesh>
      <mesh position={[0, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6, 6]} />
        <meshStandardMaterial color="#2a2118" />
      </mesh>
      {rain && <Rain frame={frame} />}
    </>
  );
};

/** Dawn street with a mosque silhouette; sky lerps from night to dawn over `duration` frames. */
export const DawnWorld: React.FC<{duration: number}> = ({duration}) => {
  const frame = useCurrentFrame();
  const k = Math.min(1, Math.max(0, frame / duration));
  const sky = useMemo(() => new THREE.Color('#0b1020').lerp(new THREE.Color('#f2a478'), k), [k]);
  return (
    <>
      <color attach="background" args={[sky]} />
      <ambientLight intensity={0.6} color="#ffd9b8" />
      <directionalLight position={[2, 3, 4]} intensity={1.2} color="#ffc38a" />
      <mesh position={[0, -1.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#3a2d26" />
      </mesh>
      {/* mosque: body + dome + minaret */}
      <mesh position={[0, 0.2, -6]}>
        <boxGeometry args={[4, 2.8, 1.6]} />
        <meshStandardMaterial color="#2c2a3a" />
      </mesh>
      <mesh position={[0, 1.8, -6]}>
        <sphereGeometry args={[1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#3b3550" />
      </mesh>
      <mesh position={[2.4, 1.2, -6]}>
        <cylinderGeometry args={[0.2, 0.25, 4.2, 16]} />
        <meshStandardMaterial color="#2c2a3a" />
      </mesh>
    </>
  );
};

/** Deterministic rain: positions are a pure function of the frame index. */
export const Rain: React.FC<{frame: number; count?: number; zMin?: number; zMax?: number}> = ({
  frame,
  count = 400,
  zMin = -0.5,
  zMax = 2,
}) => {
  const drops = useMemo(() => {
    const arr: {x: number; y: number; z: number; speed: number}[] = [];
    let seed = 1337;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      arr.push({x: rnd() * 8 - 4, y: rnd() * 6 - 2, z: zMin + rnd() * (zMax - zMin), speed: 0.06 + rnd() * 0.05});
    }
    return arr;
  }, [count, zMin, zMax]);

  return (
    <group>
      {drops.map((d, i) => {
        const y = ((d.y - d.speed * frame) % 6 + 6) % 6 - 2;
        return (
          <mesh key={i} position={[d.x, y, d.z]}>
            <boxGeometry args={[0.01, 0.12, 0.01]} />
            <meshBasicMaterial color="#9bb5e6" transparent opacity={0.5} />
          </mesh>
        );
      })}
    </group>
  );
};
