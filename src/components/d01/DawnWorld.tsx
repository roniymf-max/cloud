// Ayat 1: from total black, a thin orange line on the horizon, then the sun rises very slowly
// behind layered mountain ridges (aerial perspective, mist in the valleys).
import React from 'react';
import {Glow, MistBand, Ridge, Sky2, lerpC, rampC} from './common';

export const DawnWorld: React.FC<{s: number; sun: number; line: number}> = ({sun, line}) => {
  // overall light level: nothing until the line appears, then it grows with the sun
  const L = line * (0.35 + 0.65 * Math.min(1, sun / 0.55));
  const elev = -0.03 + sun * 0.2; // the sun's elevation (radians-ish), behind the far ridge at first
  const sunDir: [number, number, number] = [0.06, elev, -1];
  const hor = rampC([[0, '#000000'], [0.25, '#5a2414'], [0.6, '#c2582c'], [1, '#f39a52']], L);
  const mid = rampC([[0, '#000000'], [0.3, '#2a1a24'], [1, '#7a5a6a']], L);
  const zen = rampC([[0, '#000000'], [0.4, '#0a0e1c'], [1, '#22335a']], L);
  const haze = (k: number) => lerpC('#05060a', hor, k * L);
  return (
    <>
      <Sky2 zen={zen} mid={mid} hor={hor} sunDir={sunDir} sunColor="#ff9a50" sunDisc={sun > 0.02 ? Math.min(0.55, sun * 1.6) : 0} sunGlow={0.1 + 0.6 * L} line={line} lineColor="#ff7a2a" />
      <Ridge z={-1500} width={5200} base={40} height={78} color={haze(0.62)} seed={11} rough={0.6} y={-6} />
      <MistBand p={[0, 6, -1300]} w={5000} h={60} color={hor} opacity={0.35 * L} />
      <Ridge z={-900} width={3400} base={40} height={52} color={haze(0.42)} seed={23} rough={0.8} y={-8} />
      <MistBand p={[0, 2, -760]} w={3200} h={40} color={hor} opacity={0.3 * L} />
      <Ridge z={-520} width={2200} base={30} height={32} color={haze(0.24)} seed={37} y={-8} />
      <MistBand p={[0, -2, -420]} w={2000} h={26} color={lerpC(hor, '#7a5a6a', 0.4)} opacity={0.22 * L} />
      <Ridge z={-260} width={1200} base={30} height={17} color={haze(0.1)} seed={41} rough={1.2} y={-8} />
      {/* the ground in front: dark fields */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -4, -100]}>
        <planeGeometry args={[1400, 400]} />
        <meshBasicMaterial color={haze(0.04)} fog={false} />
      </mesh>
      {/* the sun's bloom when it first breaks the ridge */}
      <Glow p={[sunDir[0] * 1400, sunDir[1] * 1400 + 4, -1400]} size={170 * (0.5 + sun)} color="#ff8a3a" opacity={sun > 0.05 ? Math.min(0.32, (sun - 0.05) * 1.4) : 0} />
    </>
  );
};
