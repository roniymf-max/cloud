import React from 'react';
import {AbsoluteFill, Freeze, Img, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {Stage} from './Renungan09';
import {f} from './r09/timeline';

/** 1080x1920 poster: a frozen story frame with the title. */
export const Poster09: React.FC<{at?: number}> = ({at = 61.6}) => {
  const fontsReady = useFonts();
  const chars = useCharacters({dani: 'models/dani.glb', bapak: 'models/bapak.glb', ibu: 'models/ibu.glb', pembeli: 'models/pembeli.glb'});
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Freeze frame={f(at)}>
        <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 36, near: 0.05, far: 80, position: [0, 1.5, 5]}}>
          {fontsReady && chars && (
            <>
              <Stage chars={chars} />
              <DrawOnMount />
            </>
          )}
        </ThreeCanvas>
      </Freeze>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.45) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(rgba(8,10,16,0.78) 0%, rgba(8,10,16,0) 34%, rgba(8,10,16,0) 66%, rgba(8,10,16,0.85) 100%)'}} />
      {fontsReady && (
        <>
          <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 34, letterSpacing: 8, color: '#f3d27a'}}>RENUNGAN PEJUANG · #09</div>
            <div style={{fontFamily: 'Inter Display', fontWeight: 800, fontSize: 110, lineHeight: 1.02, color: '#fff8ea', marginTop: 22, textShadow: '0 6px 30px rgba(0,0,0,0.5)'}}>
              Kembalian
              <br />
              yang Terlupa
            </div>
          </div>
          <div style={{position: 'absolute', bottom: 215, width: '100%', textAlign: 'center', padding: '0 90px', boxSizing: 'border-box'}}>
            <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 50, lineHeight: 1.25, color: '#fff8ea', textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>
              Jujur saat tidak ada yang melihat.
            </div>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, marginTop: 22, letterSpacing: 3, color: '#f3d27a'}}>QS. AN-NISA: 58</div>
          </div>
          <Img src={staticFile('brand/logo-full.png')} style={{position: 'absolute', left: 540 - 78, bottom: 52, width: 156, opacity: 0.95, filter: 'drop-shadow(0 0 10px rgba(230,180,90,0.25))'}} />
        </>
      )}
    </AbsoluteFill>
  );
};
