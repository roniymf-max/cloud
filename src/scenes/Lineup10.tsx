import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters, ClipKey} from '../components/Character';
import {CameraRig} from '../components/CameraRig';

// QA sheet for Renungan #10: every character, the new clips, 3 s each.
export const LINEUP10_CLIPS = ['idle', 'sit_idle', 'sit_type', 'sit_phone', 'sit_phone_still', 'stand_resolve', 'bow', 'sit_write', 'sit_point', 'sit_talk', 'sit_wait', 'sit_look_up', 'lean_talk', 'surprised', 'run', 'walk_box', 'stand_phone', 'walk'];
const STEP = 90;
export const SEAT_Y = 0.44;

export const Lineup10: React.FC<{side?: boolean}> = ({side = false}) => {
  const frame = useCurrentFrame();
  const chars = useCharacters({arif: 'models/r10/arif.glb', yusuf: 'models/r10/yusuf.glb', hendra: 'models/r10/hendra.glb', sari: 'models/r10/sari.glb', darto: 'models/r10/darto.glb'});
  const clips: ClipKey[] = LINEUP10_CLIPS.map((c, i) => ({at: i * STEP, clip: c, fade: 1}));
  const idx = Math.min(LINEUP10_CLIPS.length - 1, Math.floor(frame / STEP));
  const order: (keyof NonNullable<typeof chars>)[] = ['arif', 'yusuf', 'hendra', 'sari', 'darto'];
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
        <CameraRig keys={[side ? {at: 0, pos: [5.6, 1.0, 1.2], look: [0, 0.85, 0], fov: 30} : {at: 0, pos: [0, 0.9, 13], look: [0, 0.85, 0], fov: 30}]} />
        {chars && <DrawOnMount />}
        {order.map((k, i) => (
          <group key={k + 'c'} position={[-1.4 + i * 0.7, 0, 0]}>
            <mesh position={[0, SEAT_Y / 2, -0.12]} castShadow receiveShadow>
              <boxGeometry args={[0.4, SEAT_Y, 0.36]} />
              <meshStandardMaterial color="#7a5a40" />
            </mesh>
            <mesh position={[0, 0.74, 0.42]} castShadow receiveShadow>
              <boxGeometry args={[0.5, 0.03, 0.4]} />
              <meshStandardMaterial color="#9a7a55" transparent opacity={0.6} />
            </mesh>
          </group>
        ))}
        {chars &&
          order.map((k, i) => (
            <Character
              key={k}
              asset={chars[k]}
              clips={clips}
              path={[{at: 0, x: -1.4 + i * 0.7, z: 0, rotY: 0}]}
              face={[{at: 0}, {at: STEP * 2, smile: 1}, {at: STEP * 4, smile: 0, sad: 1}, {at: STEP * 6, sad: 0}]}
              holds={[{from: STEP * 3, to: STEP * 6, item: 'phone'}, {from: STEP * 15, to: STEP * 16, item: 'box'}, {from: STEP * 16, to: STEP * 17, item: 'phone'}]}
              blinkSeed={i}
            />
          ))}
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', color: '#fff', fontSize: 64, fontFamily: 'sans-serif'}}>
        {LINEUP10_CLIPS[idx]}
      </div>
    </AbsoluteFill>
  );
};
