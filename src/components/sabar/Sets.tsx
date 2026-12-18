import React from 'react';
import * as THREE from 'three';

/** Small home interior for the family scenes (floor at y = 0, back wall at z = -3.2). */
export const HomeRoom: React.FC<{warm?: number; moon?: number}> = ({warm = 0.6, moon = 0.5}) => {
  const wall = '#3a3a40';
  const floorC = '#4a3426';
  return (
    <group>
      <color attach="background" args={['#0a0d14']} />
      <ambientLight intensity={1.0} color="#9fb0cc" />
      <directionalLight position={[-1.5, 2.5, 2]} intensity={1.1} color="#cfdcf2" />
      {/* floor, back wall, side walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color={floorC} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.4, -3.2]} receiveShadow>
        <boxGeometry args={[8, 2.8, 0.1]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[-3.2, 1.4, -1]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[4.4, 2.8, 0.1]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[3.2, 1.4, -1]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[4.4, 2.8, 0.1]} />
        <meshStandardMaterial color={wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.8, -1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#2a2c33" roughness={0.9} />
      </mesh>
      {/* window on the back wall: moonlight outside, frame and mullion */}
      <mesh position={[-1.2, 1.5, -3.14]}>
        <planeGeometry args={[1.3, 1.6]} />
        <meshStandardMaterial color="#5d6f8f" emissive="#5d6f8f" emissiveIntensity={0.15 + 0.35 * moon} toneMapped={false} />
      </mesh>
      {[[-1.2, 2.33, 0.07, 1.4, 0.08], [-1.2, 0.67, 0.07, 1.4, 0.08], [-0.54, 1.5, 0.07, 0.08, 1.6], [-1.86, 1.5, 0.07, 0.08, 1.6]].map(([x, y, z, w, h], i) => (
        <mesh key={i} position={[x, y, -3.1]}>
          <boxGeometry args={[w, h, 0.06]} />
          <meshStandardMaterial color="#2b2a2e" roughness={0.6} />
        </mesh>
      ))}
      {/* low table with a lamp, and a prayer mat on the floor */}
      <mesh position={[1.1, 0.42, -1.6]} castShadow>
        <boxGeometry args={[1.2, 0.08, 0.7]} />
        <meshStandardMaterial color="#5a3d2a" roughness={0.7} />
      </mesh>
      {[[0.6, 0.2, -1.95], [1.6, 0.2, -1.95], [0.6, 0.2, -1.25], [1.6, 0.2, -1.25]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <boxGeometry args={[0.07, 0.4, 0.07]} />
          <meshStandardMaterial color="#5a3d2a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[1.1, 0.5, -1.6]}>
        <cylinderGeometry args={[0.05, 0.08, 0.2, 12]} />
        <meshStandardMaterial color="#c9b79c" />
      </mesh>
      <mesh position={[1.1, 0.64, -1.6]}>
        <sphereGeometry args={[0.16, 16, 12]} />
        <meshStandardMaterial color="#ffd7a0" emissive="#ffb868" emissiveIntensity={0.8 + 2 * warm} toneMapped={false} />
      </mesh>
      <pointLight position={[1.1, 0.8, -1.6]} color="#ffb868" intensity={2 + 4 * warm} distance={7} decay={2} />
      <mesh position={[-0.6, 0.011, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.9, 1.4]} />
        <meshStandardMaterial color="#6b2f3a" roughness={0.95} />
      </mesh>
    </group>
  );
};

/** Open street at dawn: horizon glow, a far mosque with minaret, a wet path. Floor at y = 0. */
export const DawnField: React.FC<{glow?: number}> = ({glow = 0.7}) => {
  return (
    <group>
      <color attach="background" args={['#e8a878']} />
      <ambientLight intensity={1.1} color="#ffd9b8" />
      <directionalLight position={[-6, 3, 4]} intensity={1.6 + glow} color="#ffc08a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#3b3530" roughness={0.9} />
      </mesh>
      {/* path toward the light */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, -4]}>
        <planeGeometry args={[1.6, 30]} />
        <meshStandardMaterial color="#6d6058" roughness={0.6} />
      </mesh>
      {/* sun low on the horizon */}
      <mesh position={[-2, 1.6, -28]}>
        <circleGeometry args={[2.6, 40]} />
        <meshStandardMaterial color="#ffd49a" emissive="#ffb070" emissiveIntensity={1.2 + glow} toneMapped={false} />
      </mesh>
      {/* far mosque: body, dome, minaret */}
      <mesh position={[-4, 1.8, -18]}>
        <boxGeometry args={[10, 3.6, 2.4]} />
        <meshStandardMaterial color="#3e3446" />
      </mesh>
      <mesh position={[-4, 4.2, -18]}>
        <sphereGeometry args={[1.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#4f4262" />
      </mesh>
      <mesh position={[2.2, 3.4, -18]}>
        <cylinderGeometry args={[0.3, 0.42, 7, 14]} />
        <meshStandardMaterial color="#3e3446" />
      </mesh>
      <mesh position={[2.2, 7.1, -18]}>
        <coneGeometry args={[0.4, 1.4, 14]} />
        <meshStandardMaterial color="#4f4262" />
      </mesh>
    </group>
  );
};
