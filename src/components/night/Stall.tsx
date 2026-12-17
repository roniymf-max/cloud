import React from 'react';
import * as THREE from 'three';

/**
 * The family's small warung in the street. Closed and dark while the ayah speaks of loss (155);
 * the shutter rises and warm light returns when relief comes (157).
 */
export const Stall: React.FC<{x: number; z: number; lit: number}> = ({x, z, lit}) => {
  const shutterY = 1.05 + 0.95 * (1 - lit); // shutter down (closed) when lit is 0
  const warm = new THREE.Color('#ffb868');
  return (
    <group position={[x, 0, z]}>
      {/* counter and stools */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.8, 1.0, 0.7]} />
        <meshStandardMaterial color="#5a3c28" roughness={0.8} />
      </mesh>
      {[-0.55, 0.55].map((sx) => (
        <mesh key={sx} position={[sx, 0.22, 0.9]}>
          <cylinderGeometry args={[0.18, 0.18, 0.44, 12]} />
          <meshStandardMaterial color="#3a2a22" roughness={0.9} />
        </mesh>
      ))}
      {/* back wall and roof */}
      <mesh position={[0, 1.4, -0.3]} castShadow>
        <boxGeometry args={[2.0, 2.8, 0.1]} />
        <meshStandardMaterial color="#4b4a49" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.85, 0.1]} castShadow>
        <boxGeometry args={[2.2, 0.12, 1.2]} />
        <meshStandardMaterial color="#2a2c2e" roughness={0.7} />
      </mesh>
      {/* rolling shutter */}
      <mesh position={[0, shutterY, 0.36]}>
        <boxGeometry args={[1.9, 1.9, 0.03]} />
        <meshStandardMaterial color="#6b6f74" roughness={0.5} metalness={0.4} />
      </mesh>
      {/* sign: dim when closed, warm when open */}
      <mesh position={[0, 2.45, 0.42]}>
        <boxGeometry args={[1.2, 0.3, 0.03]} />
        <meshStandardMaterial color={warm} emissive={warm} emissiveIntensity={0.15 + 1.6 * lit} toneMapped={false} />
      </mesh>
      {/* the light that turns on with relief */}
      <pointLight color="#ffb868" intensity={0.2 + 2.4 * lit} distance={6} decay={2} position={[0, 1.4, 0.9]} />
    </group>
  );
};
