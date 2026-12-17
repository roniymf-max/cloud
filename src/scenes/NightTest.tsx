import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {useFonts} from '../components/fonts';
import {NightStreet} from '../components/night/NightStreet';

const LookAt: React.FC = () => {
  const {camera} = useThree();
  camera.lookAt(new THREE.Vector3(0, 1.15, -1.0));
  return null;
};

/** First look test: anime character (toon shading) in the 3D rainy night street. */
export const NightTest: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({tb: 'models/test/twoblock_test.glb'});
  return (
    <AbsoluteFill style={{background: '#05080c'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 46, near: 0.05, far: 200, position: [0, 1.4, 5.2]}}>
        <LookAt />
        <NightStreet />
        {fontsReady && chars && (
          <>
            <Character asset={chars.tb} clips={[{at: 0, clip: 'idle', fade: 0}]} shading="toon" path={[]} visible />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
