import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters, ClipKey} from '../components/Character';
import {CameraRig} from '../components/CameraRig';

// QA sheet for Renungan #11: every character, the new clips, 3 s each.
export const LINEUP11_CLIPS = ['idle', 'sit_phone', 'bed_phone', 'sit_hunch_phone', 'sit_phone_lap', 'clap', 'sit_slump', 'sit_tired', 'bow', 'sit_type', 'talk', 'walk'];
const STEP = 90;
const SEAT_Y = 0.44;
const ORDER = ['dimas', 'dimas_k', 'fajar', 'fajar_k', 'wahyu', 'nadia', 'rudi'] as const;

export const Lineup11: React.FC<{view?: 'front' | 'side' | 'face' | 'hand' | 'solo' | 'soloq' | 'solofull'}> = ({view = 'front'}) => {
  const frame = useCurrentFrame();
  const chars = useCharacters({
    dimas: 'models/r11/dimas.glb', dimas_k: 'models/r11/dimas_k.glb', fajar: 'models/r11/fajar.glb', fajar_k: 'models/r11/fajar_k.glb',
    wahyu: 'models/r11/wahyu.glb', nadia: 'models/r11/nadia.glb', rudi: 'models/r11/rudi.glb',
  });
  const clips: ClipKey[] = LINEUP11_CLIPS.map((c, i) => ({at: i * STEP, clip: c, fade: 1}));
  const idx = Math.min(LINEUP11_CLIPS.length - 1, Math.floor(frame / STEP));
  const X = (i: number) => -1.8 + i * 0.6;
  const cam =
    view === 'side' ? {at: 0, pos: [7.5, 1.0, 1.2] as [number, number, number], look: [0, 0.7, 0] as [number, number, number], fov: 30}
      : view === 'hand' ? {at: 0, pos: [-1.8 + 0.45, 1.3, 1.5] as [number, number, number], look: [-1.8, 0.95, 0.1] as [number, number, number], fov: 34}
      : view === 'solo' ? {at: 0, pos: [-1.8, 1.56, 1.6] as [number, number, number], look: [-1.8, 1.53, 0] as [number, number, number], fov: 18}
      : view === 'soloq' ? {at: 0, pos: [-1.8 + 0.9, 1.6, 1.3] as [number, number, number], look: [-1.8, 1.52, 0] as [number, number, number], fov: 18}
      : view === 'solofull' ? {at: 0, pos: [-1.8 + 0.8, 1.0, 4.2] as [number, number, number], look: [-1.8, 0.86, 0] as [number, number, number], fov: 28}
      : view === 'face' ? {at: 0, pos: [0, 1.5, 6] as [number, number, number], look: [0, 1.5, 0] as [number, number, number], fov: 20}
        : {at: 0, pos: [0, 0.9, 14] as [number, number, number], look: [0, 0.85, 0] as [number, number, number], fov: 30};
  const bedShot = LINEUP11_CLIPS[idx] === 'bed_phone';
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
        {!bedShot &&
          ORDER.map((k, i) => (
            <mesh key={k + 'c'} position={[X(i), SEAT_Y / 2, -0.12]} castShadow receiveShadow>
              <boxGeometry args={[0.4, SEAT_Y, 0.36]} />
              <meshStandardMaterial color="#7a5a40" />
            </mesh>
          ))}
        {chars &&
          ORDER.map((k, i) => (
            <Character
              key={k}
              asset={chars[k]}
              clips={clips}
              path={[{at: 0, x: X(i), z: 0, rotY: 0}]}
              face={[{at: 0}, {at: STEP * 2, smile: 1}, {at: STEP * 4, smile: 0, sad: 1}, {at: STEP * 6, sad: 0}]}
              holds={[{from: STEP * 1, to: STEP * 5, item: 'phone'}]}
              blinkSeed={i}
            />
          ))}
      </ThreeCanvas>
      <div style={{position: 'absolute', top: 60, width: '100%', textAlign: 'center', color: '#fff', fontSize: 64, fontFamily: 'sans-serif'}}>
        {LINEUP11_CLIPS[idx]}
      </div>
    </AbsoluteFill>
  );
};
