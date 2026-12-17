import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {DrawOnMount, useCharacters, Character} from '../components/Character';
import {useFonts} from '../components/fonts';

const LookAt: React.FC = () => {
  const {camera} = useThree();
  camera.lookAt(new THREE.Vector3(0, 0.9, 0));
  return null;
};

/** Look test: the same character with cel shading (toon) and with the PBR look (soft). */
export const ToonTest: React.FC<{shading: 'toon' | 'soft'}> = ({shading}) => {
  const fontsReady = useFonts();
  const chars = useCharacters({tb: 'models/test/twoblock_test.glb'});
  return (
    <AbsoluteFill style={{background: '#c9ccd1'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 30, near: 0.02, far: 100, position: [0, 0.9, 3.4]}}>
        <LookAt />
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 3, 3]} intensity={1.6} castShadow />
        {fontsReady && chars && (
          <>
            <Character asset={chars.tb} clips={[{at: 0, clip: 'idle', fade: 0}]} shading={shading} path={[]} visible />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
