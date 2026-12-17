import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {NightStreet} from '../components/night/NightStreet';
import {PostFX, Grade} from '../components/PostFX';

/** 1080x1920 poster: the night street, Dina and Bapak Hasan, with the title. */
const GRADE: Grade = {sat: 0.9, shadow: [-0.02, 0.0, 0.06], highlight: [0.05, 0.04, 0.02], contrast: 1.08, lift: 0.012, vignette: 0.62, bloom: 0.85, dof: 0.6};

const Cam: React.FC = () => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(0.25, 1.4, 3.4);
  camera.lookAt(new THREE.Vector3(0, 1.3, -0.4));
  camera.fov = 36;
  camera.updateProjectionMatrix();
  return null;
};

export const PosterSabar: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({dina: 'models/sabar/dina.glb', bapak: 'models/sabar/bapak_hasan.glb'});
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.05, far: 200, position: [0.25, 1.4, 3.4]}}>
        <Cam />
        <NightStreet />
        <PostFX grade={GRADE} />
        {fontsReady && chars && (
          <>
            <Character asset={chars.bapak} clips={[{at: 0, clip: 'dua', fade: 0}]} path={[{at: 0, x: -0.6, z: -0.4, rotY: 0, y: 0}]} shading="toon" visible />
            <Character asset={chars.dina} clips={[{at: 0, clip: 'idle', fade: 0}]} path={[{at: 0, x: 0.55, z: 0.1, rotY: 0, y: 0}]} shading="toon" visible />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      <AbsoluteFill style={{background: 'linear-gradient(rgba(8,10,16,0.78) 0%, rgba(8,10,16,0) 30%, rgba(8,10,16,0) 62%, rgba(8,10,16,0.88) 100%)'}} />
      {fontsReady && (
        <>
          <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 34, letterSpacing: 8, color: '#f3d27a'}}>TADABBUR QUR’AN</div>
            <div style={{fontFamily: 'Amiri Quran', fontSize: 96, color: '#fff8ea', marginTop: 18, direction: 'rtl', textShadow: '0 6px 30px rgba(0,0,0,0.5)'}}>سُورَةُ الْبَقَرَةِ</div>
          </div>
          <div style={{position: 'absolute', bottom: 215, width: '100%', textAlign: 'center', padding: '0 90px', boxSizing: 'border-box'}}>
            <div style={{fontFamily: 'Inter Display', fontWeight: 800, fontSize: 66, lineHeight: 1.12, color: '#fff8ea', textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>
              Sabar Menunggu
              <br />
              Jawaban
            </div>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, marginTop: 24, letterSpacing: 3, color: '#f3d27a'}}>QS. AL-BAQARAH [2]: 153–157</div>
          </div>
          <Img src={staticFile('brand/logo-full.png')} style={{position: 'absolute', left: 540 - 78, bottom: 52, width: 156, opacity: 0.95}} />
        </>
      )}
    </AbsoluteFill>
  );
};
