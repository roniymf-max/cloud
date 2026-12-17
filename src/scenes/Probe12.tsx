import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {CameraRig2} from '../components/CameraRig2';
import {PostFX} from '../components/PostFX';
import {HallWorld} from '../components/r12/HallWorld';
import {CityWorld, CityLook} from '../components/r12/CityWorld';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {useFonts} from '../components/fonts';
import {DESKS, SEAT_Y} from './r12/layout';
import {FPS} from '../config';

type V3 = [number, number, number];
export type ProbeProps = {cam: V3; look: V3; fov: number; grow: number; sun: number; lamps: number; fire: number; set?: string; clook?: CityLook; pages?: number; ink?: number; fall?: number; siege?: number};
const Clip: React.FC<{near: number; far: number}> = ({near, far}) => {
  const cam = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  cam.near = near;
  cam.far = far;
  cam.updateProjectionMatrix();
  return null;
};
export const Probe12: React.FC<ProbeProps> = (p) => {
  const fonts = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({khawarizmi: 'models/r12/khawarizmi.glb', tua: 'models/r12/tua.glb', muda: 'models/r12/muda.glb', penyalin: 'models/r12/penyalin.glb'});
  const who = ['khawarizmi', 'tua', 'muda', 'penyalin'] as const;
  const clip = ['sit_write_qalam', 'sit_read', 'sit_read', 'sit_write_qalam'];
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.02, far: 2000, position: [0, 1.5, 5]}}>
        {fonts && chars && (
          <>
            <CameraRig2 keys={[{at: 0, pos: p.cam, look: p.look, fov: p.fov}]} />
            {p.set === 'city' ? (
              <>
                <Clip near={0.5} far={5000} />
                <CityWorld s={frame / FPS} look={p.clook ?? 'dusk'} pages={p.pages} ink={p.ink} fall={p.fall} siege={p.siege} />
              </>
            ) : (
              <>
                <Clip near={0.02} far={300} />
                <HallWorld grow={p.grow} sun={p.sun} lamps={p.lamps} fire={p.fire} s={frame / FPS} />
              </>
            )}
            <PostFX grade={{sat: 0.95, shadow: [-0.012, -0.004, 0.035], highlight: [0.05, 0.025, -0.01], contrast: 1.06, lift: 0.02, vignette: 0.5, bloom: 0.6, dof: 0.6}} />
            {p.set !== 'city' && who.map((k, i) => (
              <Character key={k} asset={chars[k]} clips={[{at: 0, clip: clip[i]}]} path={[{at: 0, x: DESKS[i].x, z: DESKS[i].z - 0.1, rotY: DESKS[i].rot, y: SEAT_Y - 0.44}]} holds={clip[i] === 'sit_read' ? [{from: 0, to: 9999, item: 'book'}] : [{from: 0, to: 9999, item: 'qalam'}]} blinkSeed={i} />
            ))}
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
