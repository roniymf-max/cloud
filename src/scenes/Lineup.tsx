import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters, ClipKey} from '../components/Character';
import {CameraRig} from '../components/CameraRig';

// QA sheet: every character, every clip, 3 s each.
export const LINEUP_CLIPS = ['idle', 'walk', 'talk', 'look_down', 'look_around', 'think', 'arrange', 'give', 'drawer', 'pay', 'receive', 'stunned', 'thank', 'worried', 'sit', 'stand_up', 'wave', 'nod', 'resolve', 'give_both', 'walk_fast'];
const STEP = 90;


export const Lineup: React.FC<{side?: boolean}> = ({side = false}) => {
  const frame = useCurrentFrame();
  const chars = useCharacters({dani: 'models/dani.glb', bapak: 'models/bapak.glb', ibu: 'models/ibu.glb', pembeli: 'models/pembeli.glb'});
  const clips: ClipKey[] = LINEUP_CLIPS.map((c, i) => ({at: i * STEP, clip: c, fade: 1}));
  const idx = Math.min(LINEUP_CLIPS.length - 1, Math.floor(frame / STEP));
  const order: (keyof NonNullable<typeof chars>)[] = ['dani', 'bapak', 'ibu', 'pembeli'];
  return (
    <AbsoluteFill style={{background: '#20242c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 30, position: [0, 0.85, 8]}}>
        <color attach="background" args={['#cfd6de']} />
        <hemisphereLight args={['#ffffff', '#8a7a6a', 0.9]} />
        <directionalLight position={[2, 4, 5]} intensity={1.6} castShadow shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-mapSize={[2048, 2048]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#b8b0a4" />
        </mesh>
        <CameraRig keys={[side ? {at: 0, pos: [5.2, 1.1, 3.2], look: [0, 0.85, 0], fov: 30} : {at: 0, pos: [0, 0.85, 8], look: [0, 0.85, 0], fov: 30}]} />
        {chars && <DrawOnMount />}
        {chars &&
          order.map((k, i) => (
            <Character
              key={k}
              asset={chars[k]}
              clips={clips}
              path={[{at: 0, x: -0.93 + i * 0.62, z: 0, rotY: 0}]}
              face={[{at: 0}, {at: STEP * 2, smile: 1}, {at: STEP * 4, smile: 0, sad: 1}, {at: STEP * 6, sad: 0}]}
              speech={[[STEP * 2, STEP * 3]]}
              holds={[{from: STEP * 9, to: STEP * 10, item: 'money50'}]}
              blinkSeed={i}
            />
          ))}
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', color: '#fff', fontSize: 64, fontFamily: 'sans-serif'}}>
        {LINEUP_CLIPS[idx]}
      </div>
    </AbsoluteFill>
  );
};
