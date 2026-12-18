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

/** Pak Rahman's shop after the fire. mode: exterior (night, in front of the shop), interior (inside, soft grey light), dawn (outside at first light). */
export const RuinShop: React.FC<{mode: 'exterior' | 'interior' | 'dawn'}> = ({mode}) => {
  const char = '#4a4440';
  const ash = '#6a625a';
  const dawn = mode === 'dawn';
  const ext = mode === 'exterior';
  return (
    <group>
      <color attach="background" args={[mode === 'interior' ? '#1a1614' : dawn ? '#d98f6a' : '#1a1f2c']} />
      <fog attach="fog" args={[mode === 'interior' ? '#1a1614' : dawn ? '#d98f6a' : '#1a1f2c', 5, 16]} />
      {/* rim light from behind: separates the figures from the dark set */}
      <directionalLight position={[0.5, 2.5, -4]} intensity={dawn ? 0.8 : 1.6} color={dawn ? '#ffd2a0' : '#ffb070'} />
      <ambientLight intensity={dawn ? 1.0 : ext ? 1.1 : 0.9} color={dawn ? '#ffd2a6' : '#9aa6bd'} />
      {ext && <pointLight position={[1.6, 2.2, 0.6]} color="#ffb868" intensity={3.2} distance={9} decay={2} />}
      <directionalLight position={[-2, 3, 3]} intensity={dawn ? 1.5 : ext ? 2.2 : 1.4} color={dawn ? '#ffb27a' : '#b4c0d8'} />
      {/* ground: wet ash and rubble */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
        <planeGeometry args={[9, 8]} />
        <meshStandardMaterial color={ash} roughness={dawn ? 0.9 : 0.5} />
      </mesh>
      {/* the burned back wall with an empty window frame and a charred door */}
      <mesh position={[0, 1.6, -2.6]} castShadow>
        <boxGeometry args={[5.2, 3.2, 0.25]} />
        <meshStandardMaterial color={char} roughness={0.95} />
      </mesh>
      <mesh position={[-1.2, 1.5, -2.45]}>
        <boxGeometry args={[1.6, 1.4, 0.05]} />
        <meshStandardMaterial color={dawn ? '#ffc58a' : '#2a2624'} emissive={dawn ? '#ffb070' : '#000000'} emissiveIntensity={dawn ? 1.2 : 0} toneMapped={false} />
      </mesh>
      <mesh position={[1.2, 1.1, -2.45]}>
        <boxGeometry args={[1.0, 2.2, 0.05]} />
        <meshStandardMaterial color="#0e0c0b" roughness={0.9} />
      </mesh>
      {/* side wall stubs, broken and blackened */}
      {[-2.6, 2.6].map((x, i) => (
        <mesh key={i} position={[x, 1.1, -1.4]} castShadow>
          <boxGeometry args={[0.25, 2.2, 2.4]} />
          <meshStandardMaterial color={char} roughness={0.95} />
        </mesh>
      ))}
      {/* fallen rafters and rubble */}
      {[[-0.8, 0.15, -0.9, 0.5], [0.3, 0.12, -1.3, 0.4], [1.1, 0.2, -0.6, 0.6], [-1.9, 0.1, -0.5, 0.35], [0.9, 0.08, -2.0, 0.3]].map(([x, y, z, s], i) => (
        <mesh key={'r' + i} position={[x, y, z]} rotation={[0.2 * i, 0.4 * i, 0.15]} castShadow>
          <boxGeometry args={[s, 0.22, s * 0.5]} />
          <meshStandardMaterial color={char} roughness={0.95} />
        </mesh>
      ))}
      {/* a charred pot and a few shards on the ash, the thing Pak Rahman picks up */}
      <mesh position={[-0.15, 0.22, -0.9]}>
        <cylinderGeometry args={[0.22, 0.18, 0.3, 14]} />
        <meshStandardMaterial color="#120f0e" roughness={0.6} metalness={0.3} />
      </mesh>
      {/* first green shoot in the cracked ash at dawn */}
      {dawn && (
        <mesh position={[0.6, 0.12, -0.4]}>
          <coneGeometry args={[0.05, 0.3, 6]} />
          <meshStandardMaterial color="#7fb86a" emissive="#3c7a2c" emissiveIntensity={0.4} />
        </mesh>
      )}
      {mode === 'interior' && (
        <>
          {/* a single cold window light across the ash and a dim lamp on the floor */}
          <mesh position={[-1.2, 1.5, -2.42]}>
            <planeGeometry args={[1.5, 1.3]} />
            <meshStandardMaterial color="#6d7d96" emissive="#6d7d96" emissiveIntensity={0.5} toneMapped={false} />
          </mesh>
          <pointLight position={[-1.2, 1.5, -1]} color="#9fb3d6" intensity={2.6} distance={6} decay={2} />
        </>
      )}
    </group>
  );
};
