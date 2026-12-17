import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Humanoid, useHumanoidAsset} from '../components/Humanoid';
import {DawnWorld, RoomWorld} from '../components/World';
import {FPS} from '../config';

// Ayat #07 "Aku Dekat": room (pray in rain) -> walk to mosque at dawn.
// Lengths are placeholders; tune to the narration/tilawah timing.
const ROOM_FRAMES = 20 * FPS;
const WALK_FRAMES = Math.round(40.6 * FPS) - ROOM_FRAMES;

export const Ayat07: React.FC = () => {
  const bima = useHumanoidAsset();
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Sequence from={0} durationInFrames={ROOM_FRAMES}>
        <ThreeCanvas width={1080} height={1920} camera={{fov: 40, position: [0, 0.6, 4.2]}}>
          <RoomWorld />
          <Humanoid asset={bima} clip="pray" position={[0, -1.2, 0]} />
        </ThreeCanvas>
      </Sequence>
      <Sequence from={ROOM_FRAMES} durationInFrames={WALK_FRAMES}>
        <ThreeCanvas width={1080} height={1920} camera={{fov: 40, position: [0, 0.6, 5.5]}}>
          <DawnWorld duration={WALK_FRAMES} />
          <Humanoid asset={bima} clip="walk" position={[0, -1.2, 0]} />
        </ThreeCanvas>
      </Sequence>
    </AbsoluteFill>
  );
};
