// A desert of dunes at sunset (the long road a seeker once walked for one manuscript).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {SkyDome} from '../r10/common';
import {DX} from '../../scenes/r12/layout';

export const duneY = (x: number, z: number) => {
  const lx = x - DX;
  return 2.2 * Math.sin(lx * 0.045 + z * 0.02) + 1.4 * Math.sin(lx * 0.11 - z * 0.06 + 1.3) + 0.5 * Math.sin(z * 0.17 + lx * 0.03) + 3 * Math.exp(-(((z + 6) / 6) ** 2));
};

export const DunesWorld: React.FC<{s: number}> = () => {
  const scene = useThree((st) => st.scene);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(900, 900, 220, 220);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, duneY(p.getX(i) + DX, p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: '#d9a464', roughness: 1}), []);
  scene.fog = new THREE.Fog('#e9a66a', 60, 520);
  return (
    <group>
      <SkyDome top="#3a3f74" horizon="#f6a35a" sunDir={[0.42, 0.08, -1]} sunColor="#ffd08a" sunSize={0.9} radius={600} center={[DX, 0, 0]} />
      <hemisphereLight args={['#ffcf9a', '#6a3a2a', 0.55]} />
      <directionalLight position={[DX + 50, 14, -120]} target-position={[DX, 0, 0]} intensity={3.4} color="#ffc27a" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-camera-far={400} shadow-bias={-0.0006} shadow-normalBias={0.05} />
      <mesh geometry={geo} position={[DX, 0, 0]} material={mat} receiveShadow castShadow />
    </group>
  );
};
