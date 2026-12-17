import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {Stage12 as Stage} from './Renungan12';

/** 1080x1920 poster: a frozen story frame with the title. */
export const Poster12: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({khawarizmi: 'models/r12/khawarizmi.glb', tua: 'models/r12/tua.glb', muda: 'models/r12/muda.glb', penyalin: 'models/r12/penyalin.glb', kertas: 'models/r12/kertas.glb', raka: 'models/r12/raka.glb'});
  return (
    <AbsoluteFill style={{background: '#000'}}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.02, far: 300, position: [0, 1.5, 5]}}>
          {fontsReady && chars && (
            <>
              <Stage chars={chars} />
              <DrawOnMount />
            </>
          )}
        </ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.45) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(rgba(8,10,16,0.78) 0%, rgba(8,10,16,0) 34%, rgba(8,10,16,0) 66%, rgba(8,10,16,0.85) 100%)'}} />
      {fontsReady && (
        <>
          <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 34, letterSpacing: 8, color: '#f3d27a'}}>SEJARAH ISLAM</div>
            <div style={{fontFamily: 'Inter Display', fontWeight: 800, fontSize: 84, lineHeight: 1.04, color: '#fff8ea', marginTop: 22, textShadow: '0 6px 30px rgba(0,0,0,0.5)'}}>
              Rumah Hikmah yang
              <br />
              Tenggelam di Tigris
            </div>
          </div>
          <div style={{position: 'absolute', bottom: 215, width: '100%', textAlign: 'center', padding: '0 90px', boxSizing: 'border-box'}}>
            <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 50, lineHeight: 1.25, color: '#fff8ea', textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>
              Baitul Hikmah telah runtuh. Semangatnya bisa dibangun lagi.
            </div>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, marginTop: 22, letterSpacing: 3, color: '#f3d27a'}}>QS. AL-MUJĀDILAH [58]: 11</div>
          </div>
          <Img src={staticFile('brand/logo-full.png')} style={{position: 'absolute', left: 540 - 78, bottom: 52, width: 156, opacity: 0.95, filter: 'drop-shadow(0 0 10px rgba(230,180,90,0.25))'}} />
        </>
      )}
    </AbsoluteFill>
  );
};
