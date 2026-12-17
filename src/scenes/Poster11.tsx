import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {Stage} from './Renungan11';

/** 1080x1920 poster: a frozen story frame with the title. */
export const Poster11: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({dimas: 'models/r11/dimas.glb', dimas_k: 'models/r11/dimas_k.glb', fajar: 'models/r11/fajar.glb', fajar_k: 'models/r11/fajar_k.glb', wahyu: 'models/r11/wahyu.glb', nadia: 'models/r11/nadia.glb', rudi: 'models/r11/rudi.glb'});
  return (
    <AbsoluteFill style={{background: '#000'}}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.02, far: 400, position: [0, 1.5, 5]}}>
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
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 34, letterSpacing: 8, color: '#f3d27a'}}>RENUNGAN PEJUANG · #11</div>
            <div style={{fontFamily: 'Inter Display', fontWeight: 800, fontSize: 92, lineHeight: 1.04, color: '#fff8ea', marginTop: 22, textShadow: '0 6px 30px rgba(0,0,0,0.5)'}}>
              Komentar yang
              <br />
              Tidak Jadi Dikirim
            </div>
          </div>
          <div style={{position: 'absolute', bottom: 215, width: '100%', textAlign: 'center', padding: '0 90px', boxSizing: 'border-box'}}>
            <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 50, lineHeight: 1.25, color: '#fff8ea', textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>
              Lisan kita kini ada di ujung jari.
            </div>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, marginTop: 22, letterSpacing: 3, color: '#f3d27a'}}>QS. QAF [50]: 18</div>
          </div>
          <Img src={staticFile('brand/logo-full.png')} style={{position: 'absolute', left: 540 - 78, bottom: 52, width: 156, opacity: 0.95, filter: 'drop-shadow(0 0 10px rgba(230,180,90,0.25))'}} />
        </>
      )}
    </AbsoluteFill>
  );
};
