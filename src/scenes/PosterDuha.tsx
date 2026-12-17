import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {StageD} from './Duha';

/** 1080x1920 poster: a frozen story frame with the title. */
export const PosterDuha: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({
    ilham: 'models/d01/ilham.glb', kecil: 'models/d01/kecil.glb', nenek: 'models/d01/nenek.glb',
    umi: 'models/d01/umi.glb', yatim: 'models/d01/yatim.glb', kakek: 'models/d01/kakek.glb',
  });
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 34, near: 0.02, far: 2000, position: [0, 1.5, 5]}}>
        {fontsReady && chars && (
          <>
            <StageD chars={chars} />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.4) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(rgba(8,10,16,0.75) 0%, rgba(8,10,16,0) 32%, rgba(8,10,16,0) 62%, rgba(8,10,16,0.88) 100%)'}} />
      {fontsReady && (
        <>
          <div style={{position: 'absolute', top: 140, width: '100%', textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 34, letterSpacing: 8, color: '#f3d27a'}}>TADABBUR QUR&rsquo;AN</div>
            <div style={{fontFamily: 'Amiri Quran', fontSize: 92, color: '#fff8ea', marginTop: 18, direction: 'rtl', textShadow: '0 6px 30px rgba(0,0,0,0.5)'}}>سُورَةُ الضُّحَىٰ</div>
          </div>
          <div style={{position: 'absolute', bottom: 215, width: '100%', textAlign: 'center', padding: '0 90px', boxSizing: 'border-box'}}>
            <div style={{fontFamily: 'Inter Display', fontWeight: 800, fontSize: 66, lineHeight: 1.12, color: '#fff8ea', textShadow: '0 4px 20px rgba(0,0,0,0.6)'}}>
              Engkau Tidak Pernah
              <br />
              Ditinggalkan
            </div>
            <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, marginTop: 24, letterSpacing: 3, color: '#f3d27a'}}>QS. AD-DUHA [93]: 3</div>
          </div>
          <Img src={staticFile('brand/logo-full.png')} style={{position: 'absolute', left: 540 - 78, bottom: 52, width: 156, opacity: 0.95, filter: 'drop-shadow(0 0 10px rgba(230,180,90,0.25))'}} />
        </>
      )}
    </AbsoluteFill>
  );
};
