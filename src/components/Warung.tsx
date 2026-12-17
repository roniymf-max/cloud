import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Rain} from './World';

/**
 * Open-front warung seen from the street. Counter on the left, the keeper stands to its right.
 * dusk: 0 = siang, 1 = senja. Rain falls on the street, between the camera and the warung.
 */
export const WarungWorld: React.FC<{rain?: boolean; dusk?: number}> = ({rain = false, dusk = 0}) => {
  const frame = useCurrentFrame();
  const ambient = 0.75 - dusk * 0.4;
  const sun = 1.2 - dusk * 0.6;
  return (
    <>
      <color attach="background" args={[dusk > 0.5 ? '#2a2030' : '#7fb7d9']} />
      <ambientLight intensity={ambient} color="#fff1dc" />
      <directionalLight position={[2, 4, 4]} intensity={sun} color={dusk > 0.5 ? '#ffb27a' : '#ffe9c8'} />
      {/* warm bulb inside the warung, stronger at dusk */}
      <pointLight position={[0.2, 1.1, 0.6]} intensity={0.4 + dusk * 1.6} distance={4} color="#ffcf8a" />

      {/* back wall */}
      <mesh position={[0, 0.4, -1]}>
        <planeGeometry args={[4, 4]} />
        <meshStandardMaterial color="#c9a27a" />
      </mesh>
      {/* floor */}
      <mesh position={[0, -1.2, 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4, 5]} />
        <meshStandardMaterial color="#6b5a48" />
      </mesh>
      {/* awning */}
      <mesh position={[0, 1.45, 0.7]} rotation={[0.35, 0, 0]}>
        <boxGeometry args={[2.6, 0.04, 1.2]} />
        <meshStandardMaterial color="#2f6f5e" />
      </mesh>
      {/* signboard */}
      <mesh position={[0, 1.05, -0.95]}>
        <boxGeometry args={[1.6, 0.36, 0.04]} />
        <meshStandardMaterial color="#b5442e" />
      </mesh>

      {/* counter (left) */}
      <mesh position={[-0.5, -0.82, 0.3]}>
        <boxGeometry args={[1.0, 0.76, 0.6]} />
        <meshStandardMaterial color="#8a5a34" />
      </mesh>
      {/* gorengan tray */}
      <mesh position={[-0.55, -0.4, 0.3]}>
        <boxGeometry args={[0.7, 0.06, 0.42]} />
        <meshStandardMaterial color="#d9c7a0" />
      </mesh>
      {/* cash drawer (laci), front face of the counter */}
      <mesh position={[-0.3, -0.62, 0.61]}>
        <boxGeometry args={[0.4, 0.16, 0.03]} />
        <meshStandardMaterial color="#4e3420" />
      </mesh>

      {rain && <Rain frame={frame} count={260} zMin={1.4} zMax={3.4} />}
    </>
  );
};
