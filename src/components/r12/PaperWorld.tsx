// The paper workshop: a sunlit courtyard with a pulp vat, moulds, and lines of drying sheets.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng} from '../warung/textures';
import {Box, Motes, SkyDome, V3} from '../r10/common';
import {archWallGeo} from './HallWorld';
import {limePlaster} from './tex12';
import {PX, VAT} from '../../scenes/r12/layout';

export type PaperState = {s: number; lift: number};

export const PaperWorld: React.FC<PaperState> = ({s, lift}) => {
  const scene = useThree((st) => st.scene);
  const M = useMemo(() => {
    const pl = limePlaster('#dcc6a0', 17);
    pl.wrapS = pl.wrapT = THREE.RepeatWrapping;
    pl.repeat.set(3, 1);
    const ground = canvasTex(512, 512, (g) => {
      const r = prng(12);
      g.fillStyle = '#c6a676';
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '120,90,55' : '240,220,180'},${r() * 0.12})`;
        g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3);
      }
    });
    ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
    ground.repeat.set(6, 6);
    const sheet = canvasTex(128, 160, (g) => {
      const r = prng(4);
      g.fillStyle = '#f2e8d2';
      g.fillRect(0, 0, 128, 160);
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(180,160,120,${r() * 0.12})`;
        g.fillRect(r() * 128, r() * 160, 2, 2);
      }
      // laid lines of the mould
      g.strokeStyle = 'rgba(160,140,100,0.18)';
      for (let y = 0; y < 160; y += 5) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(128, y);
        g.stroke();
      }
    });
    return {
      wall: new THREE.MeshStandardMaterial({map: pl, roughness: 0.95, side: THREE.DoubleSide}),
      ground: new THREE.MeshStandardMaterial({map: ground, roughness: 1}),
      sheet: new THREE.MeshStandardMaterial({map: sheet, side: THREE.DoubleSide, roughness: 0.9}),
      water: new THREE.MeshStandardMaterial({color: '#c9c2a8', roughness: 0.15, metalness: 0.1}),
      wood: new THREE.MeshStandardMaterial({color: '#7a5634', roughness: 0.85}),
    };
  }, []);
  const arch = useMemo(() => archWallGeo(3.2, 4.4, 0.5, 2.3, 2.2), []);
  const sheets = useMemo(() => {
    const r = prng(19);
    const out: {p: V3; ph: number}[] = [];
    for (const z of [-2.6, -1.6]) for (let x = -3.2; x <= 3.2; x += 0.62) out.push({p: [PX + x + (r() - 0.5) * 0.06, 1.85, z], ph: r() * 6.28});
    return out;
  }, []);
  scene.fog = new THREE.Fog('#e8d2a8', 25, 120);
  return (
    <group>
      <SkyDome top="#6aa2d8" horizon="#f6e2bc" sunDir={[-0.5, 0.6, 0.6]} sunColor="#fff0d0" sunSize={0.6} radius={80} center={[PX, 0, 0]} />
      <hemisphereLight args={['#eaf2ff', '#a08060', 0.8]} />
      <directionalLight position={[PX - 6, 10, 7]} target-position={[PX, 0, -1]} intensity={3.0} color="#fff0d6" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-bias={-0.0004} shadow-normalBias={0.03} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[PX, 0, 0]} material={M.ground} receiveShadow>
        <planeGeometry args={[40, 40]} />
      </mesh>
      {/* arcaded courtyard walls */}
      {[-4.8, -1.6, 1.6, 4.8].map((x, k) => (
        <mesh key={k} position={[PX + x, 0, -4.2]} geometry={arch} material={M.wall} castShadow receiveShadow />
      ))}
      <Box p={[PX, 2.0, -4.9]} s={[13, 4, 0.2]} c="#8a6a4a" />
      {[-1, 1].map((sd) => (
        <group key={sd}>
          {[-2.6, 0.6].map((z, k) => (
            <mesh key={k} position={[PX + sd * 6.4, 0, z]} rotation={[0, Math.PI / 2, 0]} geometry={arch} material={M.wall} castShadow receiveShadow />
          ))}
        </group>
      ))}
      {/* vat with pulp */}
      <group position={[VAT.x, 0, VAT.z]}>
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow material={M.wood}>
          <cylinderGeometry args={[0.75, 0.7, 0.8, 24, 1, true]} />
        </mesh>
        <mesh position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.water}>
          <circleGeometry args={[0.73, 24]} />
        </mesh>
        <mesh position={[0, 0.8, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.wood}>
          <torusGeometry args={[0.74, 0.04, 6, 24]} />
        </mesh>
      </group>
      {/* moulds leaning on the wall, a stack of finished sheets */}
      {[0, 1, 2].map((k) => (
        <Box key={k} p={[PX + 2.2 + k * 0.08, 0.45, -3.8]} s={[0.04, 0.9, 0.6]} m={M.wood} r={[0, 0, -0.25]} />
      ))}
      {Array.from({length: 18}, (_, k) => (
        <Box key={'p' + k} p={[PX + 1.4, 0.45 + k * 0.006, 0.6]} s={[0.5, 0.005, 0.62]} m={M.sheet} r={[0, k * 0.02, 0]} />
      ))}
      <Box p={[PX + 1.4, 0.22, 0.6]} s={[0.6, 0.44, 0.7]} m={M.wood} />
      {/* drying lines */}
      {[-2.6, -1.6].map((z, k) => (
        <group key={'l' + k}>
          <mesh position={[PX, 2.05, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.006, 0.006, 7.4, 4]} />
            <meshStandardMaterial color="#6a5030" />
          </mesh>
          {[-1, 1].map((sd) => (
            <Box key={sd} p={[PX + sd * 3.7, 1.05, z]} s={[0.08, 2.1, 0.08]} m={M.wood} />
          ))}
        </group>
      ))}
      {sheets.map((sh, k) => {
        const away = Math.min(1, Math.max(0, (lift - (k / sheets.length) * 0.5) / 0.5));
        const sway = Math.sin(s * 1.6 + sh.ph) * 0.12;
        const y = sh.p[1] + away * away * 9;
        return (
          <mesh key={'s' + k} position={[sh.p[0] + away * 2 * Math.sin(sh.ph), y - 0.25, sh.p[2] + away * 3]} rotation={[sway + away * 2.4, away * sh.ph, 0]} material={M.sheet} castShadow>
            <planeGeometry args={[0.5, 0.5]} />
          </mesh>
        );
      })}
      <Motes s={s} center={[PX, 2, -1]} size={[8, 4, 6]} n={200} color="#fff4d8" opacity={0.45} seed={8} px={6} />
    </group>
  );
};
