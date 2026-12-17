import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters, ClipKey, HoldKey} from '../components/Character';
import {CameraRig} from '../components/CameraRig';

// QA sheet for Renungan #12: every character, the new clips, 3 s each.
export const LINEUP12_CLIPS = ['idle', 'stand_read', 'sit_read', 'sit_write_qalam', 'walk_book', 'reach_up', 'sit_read_up', 'sit_phone', 'hurry_book'];
const STEP = 90;
const SEAT_Y = 0.44;
const ORDER = ['khawarizmi', 'tua', 'muda', 'penyalin', 'kertas', 'raka'] as const;
type View = 'front' | 'side' | 'face' | 'q';

export const Lineup12: React.FC<{view?: View}> = ({view = 'front'}) => {
  const frame = useCurrentFrame();
  const chars = useCharacters({
    khawarizmi: 'models/r12/khawarizmi.glb', tua: 'models/r12/tua.glb', muda: 'models/r12/muda.glb',
    penyalin: 'models/r12/penyalin.glb', kertas: 'models/r12/kertas.glb', raka: 'models/r12/raka.glb',
  });
  const clips: ClipKey[] = LINEUP12_CLIPS.map((c, i) => ({at: i * STEP, clip: c, fade: 1}));
  const idx = Math.min(LINEUP12_CLIPS.length - 1, Math.floor(frame / STEP));
  const clip = LINEUP12_CLIPS[idx];
  const X = (i: number) => -1.5 + i * 0.6;
  type C3 = [number, number, number];
  const cam =
    view === 'side' ? {at: 0, pos: [7.5, 1.0, 1.2] as C3, look: [0, 0.8, 0] as C3, fov: 30}
      : view === 'face' ? {at: 0, pos: [0, 1.5, 6] as C3, look: [0, 1.45, 0] as C3, fov: 20}
      : view === 'q' ? {at: 0, pos: [-1.5 + 1.4, 1.45, 1.9] as C3, look: [-1.5, 1.1, 0] as C3, fov: 30}
        : {at: 0, pos: [0, 0.9, 12] as C3, look: [0, 0.85, 0] as C3, fov: 30};
  const seated = clip.startsWith('sit');
  const holds: HoldKey[] = [];
  const at = (c: string) => LINEUP12_CLIPS.indexOf(c) * STEP;
  for (const c of ['stand_read', 'sit_read', 'walk_book', 'sit_read_up', 'hurry_book']) holds.push({from: at(c), to: at(c) + STEP - 1, item: 'book'});
  holds.push({from: at('sit_write_qalam'), to: at('sit_write_qalam') + STEP - 1, item: 'qalam'});
  holds.push({from: at('sit_phone'), to: at('sit_phone') + STEP - 1, item: 'phone'});
  return (
    <AbsoluteFill style={{background: '#20242c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 30, position: [0, 0.85, 8]}}>
        <color attach="background" args={['#cfd6de']} />
        <hemisphereLight args={['#ffffff', '#8a7a6a', 0.9]} />
        <directionalLight position={[2, 4, 5]} intensity={1.6} castShadow shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-mapSize={[2048, 2048]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#b8b0a4" />
        </mesh>
        <CameraRig keys={[cam]} />
        {chars && <DrawOnMount />}
        {seated &&
          ORDER.map((k, i) => (
            <mesh key={k + 'c'} position={[X(i), SEAT_Y / 2, -0.12]} castShadow receiveShadow>
              <boxGeometry args={[0.4, SEAT_Y, 0.36]} />
              <meshStandardMaterial color="#7a5a40" />
            </mesh>
          ))}
        {chars &&
          ORDER.map((k, i) => (
            <Character key={k} asset={chars[k]} clips={clips} path={[{at: 0, x: X(i), z: 0, rotY: 0}]} holds={holds} blinkSeed={i} />
          ))}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
