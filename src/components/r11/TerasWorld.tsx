import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, plasterTexture, prng, woodTexture} from '../warung/textures';
import {Box, LightCone, Plant, SkyDome, V3} from '../r10/common';
import {Rain, dropletTexture} from './kamarParts';
import {BENCH, Look, SET_X, rainAmount, worldTime} from '../../scenes/r11/timeline';

const T = SET_X.teras;
const rnd = prng;

type TLook = {hemi: [string, string, number]; bulb: number; street: number; win: number; sky: [string, string]; fog: [string, number, number]};
const TLOOKS: Partial<Record<Look, TLook>> = {
  teras: {hemi: ['#3a4a6a', '#14100c', 0.3], bulb: 1, street: 1, win: 1, sky: ['#0a1020', '#24304a'], fog: ['#141a28', 6, 40]},
  terasAlt: {hemi: ['#2a3450', '#0c0a0a', 0.18], bulb: 0.55, street: 0.7, win: 0.4, sky: ['#070a14', '#151c2c'], fog: ['#0c101a', 5, 30]},
};

const ROOF_Z = 1.35;
const WALL_Z = -0.78;

/** moths around the bulb */
const Moths: React.FC<{p: V3; t: number}> = ({p, t}) => {
  const data = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
    const mat = new THREE.PointsMaterial({size: 4, sizeAttenuation: false, color: '#f6e6c8', transparent: true, opacity: 0.85});
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return {geo, pts};
  }, []);
  const a = data.geo.attributes.position.array as Float32Array;
  for (let i = 0; i < 7; i++) {
    const w = 2.3 + i * 0.37;
    a[i * 3] = p[0] + Math.sin(t * w + i * 2) * (0.12 + 0.03 * i);
    a[i * 3 + 1] = p[1] + Math.sin(t * w * 1.3 + i) * 0.08 - 0.02;
    a[i * 3 + 2] = p[2] + Math.cos(t * w * 0.9 + i * 3) * (0.1 + 0.02 * i);
  }
  data.geo.attributes.position.needsUpdate = true;
  return <primitive object={data.pts} />;
};

/** water dripping off the roof edge: a dense line of streams */
const RoofDrips: React.FC<{t: number; amount: number}> = ({t, amount}) => {
  const data = useMemo(() => {
    const n = 60;
    const r = rnd(31);
    const geo = new THREE.PlaneGeometry(0.008, 0.5);
    const mat = new THREE.MeshBasicMaterial({color: '#cfe0ff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false});
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    const seeds = Array.from({length: n}, () => [r(), r(), r()]);
    return {mesh, seeds, n, mat};
  }, []);
  const m = new THREE.Matrix4();
  data.seeds.forEach(([a, b, c], i) => {
    const x = T - 3.2 + a * 6.4;
    const y = 2.38 - ((t * (4 + b * 2) + c) % 1) * 2.4;
    m.makeTranslation(x, y, ROOF_Z + 0.06 + (b - 0.5) * 0.04);
    data.mesh.setMatrixAt(i, m);
  });
  data.mesh.instanceMatrix.needsUpdate = true;
  data.mat.opacity = 0.55 * amount;
  return <primitive object={data.mesh} />;
};

export const TerasWorld: React.FC<{s: number; look: Look; phoneOnBench: boolean; phoneTex: THREE.Texture}> = ({s, look, phoneOnBench, phoneTex}) => {
  const L = TLOOKS[look] ?? TLOOKS.teras!;
  const scene = useThree((st) => st.scene);
  const t = worldTime(s);
  const rain = Math.max(0.6, rainAmount(s));
  scene.background = null;
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  const mats = useMemo(() => {
    const pl = plasterTexture();
    pl.repeat.set(3, 1);
    const tiles = canvasTex(512, 512, (g) => {
      g.fillStyle = '#8a5a44';
      g.fillRect(0, 0, 512, 512);
      const r = rnd(8);
      for (let y = 0; y < 512; y += 64)
        for (let x = 0; x < 512; x += 64) {
          g.fillStyle = `rgb(${130 + r() * 20},${80 + r() * 14},${60 + r() * 10})`;
          g.fillRect(x + 2, y + 2, 60, 60);
        }
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(6, 3);
    const yard = canvasTex(512, 512, (g) => {
      g.fillStyle = '#2a2c30';
      g.fillRect(0, 0, 512, 512);
      const r = rnd(9);
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '140,150,170'},${r() * 0.18})`;
        g.fillRect(r() * 512, r() * 512, 2 + r() * 4, 2 + r() * 4);
      }
      // puddles
      for (let i = 0; i < 14; i++) {
        g.fillStyle = 'rgba(160,180,220,0.18)';
        g.beginPath();
        g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    });
    yard.wrapS = yard.wrapT = THREE.RepeatWrapping;
    yard.repeat.set(4, 4);
    const winTex = canvasTex(256, 256, (g) => {
      g.fillStyle = '#ffd39a';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(160,90,40,0.55)';
      g.fillRect(0, 0, 70, 256);
      g.fillRect(186, 0, 70, 256);
      g.fillStyle = 'rgba(60,40,30,0.8)';
      g.fillRect(124, 0, 8, 256);
      g.fillRect(0, 124, 256, 8);
    });
    return {
      wall: new THREE.MeshStandardMaterial({color: '#d9cdb4', map: pl, roughness: 0.95}),
      tiles: new THREE.MeshStandardMaterial({color: '#ffffff', map: tiles, roughness: 0.35, metalness: 0.05}),
      yard: new THREE.MeshStandardMaterial({color: '#ffffff', map: yard, roughness: 0.2, metalness: 0.3}),
      wood: new THREE.MeshStandardMaterial({color: '#a87a4e', map: woodTexture(5, 4), roughness: 0.6}),
      door: new THREE.MeshStandardMaterial({color: '#6a4228', map: woodTexture(6, 2), roughness: 0.55}),
      win: new THREE.MeshBasicMaterial({map: winTex, toneMapped: false}),
      drops: new THREE.MeshBasicMaterial({map: dropletTexture(11, 256, 256, 160), transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false}),
    };
  }, []);
  mats.win.color.setScalar(0.9 * L.win);
  const bulbT = useMemo(() => new THREE.Object3D(), []);
  const BULB: V3 = [T + 0.15, 2.18, 0.25];
  const bulbFlicker = 1 + (look === 'terasAlt' ? 0.08 * Math.sin(s * 23) * Math.sin(s * 7) : 0);
  return (
    <group>
      <SkyDome top={L.sky[0]} horizon={L.sky[1]} radius={200} center={[T, 0, 0]} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      {/* the bulb */}
      <primitive object={bulbT} position={[T, 0.5, 0.2]} />
      <spotLight position={BULB} target={bulbT} angle={1.1} penumbra={0.8} intensity={9 * L.bulb * bulbFlicker} distance={7} decay={1.5} color="#ffc27a" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} />
      <pointLight position={[BULB[0], BULB[1] - 0.1, BULB[2] + 0.3]} intensity={1.6 * L.bulb} distance={5} decay={1.6} color="#ffb870" />
      {/* street light + cold moon fill */}
      <pointLight position={[T - 4.2, 4.2, 6.5]} intensity={26 * L.street} distance={16} decay={1.5} color="#ff9a4a" />
      <directionalLight position={[T + 6, 10, 8]} intensity={0.35} color="#7a8cc0" />
      {/* phone glow on Fajar's face */}
      <pointLight position={[BENCH.x, 1.0, BENCH.z + 0.48]} intensity={phoneOnBench ? 0 : 0.8} distance={1.2} decay={2} color="#bcd2ff" />

      {/* floor: terrace tiles + wet yard (step down) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[T, 0, (WALL_Z + ROOF_Z + 0.25) / 2]} material={mats.tiles} receiveShadow>
        <planeGeometry args={[7, ROOF_Z + 0.25 - WALL_Z]} />
      </mesh>
      <Box p={[T, -0.08, ROOF_Z + 0.25]} s={[7, 0.16, 0.06]} c="#5a4a40" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[T, -0.16, 8]} material={mats.yard} receiveShadow>
        <planeGeometry args={[40, 13]} />
      </mesh>
      {/* house wall, door, lit window */}
      <Box p={[T, 1.4, WALL_Z - 0.06]} s={[8, 2.8, 0.12]} m={mats.wall} />
      <Box p={[T, 0.06, WALL_Z + 0.01]} s={[8, 0.12, 0.02]} c="#5a4a40" />
      <Box p={[T - 1.55, 1.03, WALL_Z + 0.02]} s={[0.92, 2.06, 0.06]} m={mats.door} />
      <Box p={[T - 1.2, 1.0, WALL_Z + 0.07]} s={[0.04, 0.12, 0.03]} c="#c9b27a" metal={0.6} rough={0.3} />
      <mesh position={[T + 1.35, 1.45, WALL_Z + 0.005]} material={mats.win}>
        <planeGeometry args={[1.1, 0.95]} />
      </mesh>
      <Box p={[T + 1.35, 0.95, WALL_Z + 0.05]} s={[1.2, 0.04, 0.1]} c="#e9e4d8" />
      <pointLight position={[T + 1.35, 1.4, WALL_Z + 0.5]} intensity={1.2 * L.win} distance={3} decay={2} color="#ffc48a" />
      {/* roof: ceiling + fascia + gutter */}
      <Box p={[T, 2.45, (WALL_Z + ROOF_Z) / 2]} s={[8, 0.06, ROOF_Z - WALL_Z + 0.1]} c="#e8e2d6" />
      <Box p={[T, 2.42, ROOF_Z]} s={[8, 0.18, 0.06]} c="#4a3a30" />
      <Box p={[T, 2.32, ROOF_Z + 0.06]} s={[8, 0.06, 0.08]} c="#8a8c90" metal={0.4} rough={0.4} />
      {[-2.6, 2.6].map((dx, i) => (
        <Box key={i} p={[T + dx, 1.2, ROOF_Z - 0.08]} s={[0.14, 2.4, 0.14]} m={mats.wall} />
      ))}
      {/* bulb + cord */}
      <Box p={[BULB[0], 2.32, BULB[2]]} s={[0.006, 0.22, 0.006]} c="#1a1a1a" />
      <mesh position={BULB}>
        <sphereGeometry args={[0.04, 16, 12]} />
        <meshBasicMaterial color="#fff0c8" toneMapped={false} />
      </mesh>
      <Moths p={BULB} t={s} />
      <LightCone p={[BULB[0], 1.1, BULB[2]]} r0={0.05} r1={1.1} h={2.2} color="#ffbf7a" strength={0.05 * L.bulb} />
      {/* bench (Fajar sits at BENCH, facing +z) */}
      <group position={[BENCH.x + 0.3, 0, BENCH.z - 0.1]}>
        <Box p={[0, 0.42, 0]} s={[1.5, 0.04, 0.4]} m={mats.wood} />
        <Box p={[0, 0.72, -0.2]} s={[1.5, 0.3, 0.03]} m={mats.wood} />
        {[-0.68, 0.68].map((dx, i) => (
          <Box key={i} p={[dx, 0.21, 0]} s={[0.05, 0.42, 0.36]} m={mats.wood} />
        ))}
      </group>
      {/* glass of tea + his phone (in the "what if", put down, face up) */}
      <mesh position={[BENCH.x + 0.72, 0.49, BENCH.z - 0.05]} castShadow>
        <cylinderGeometry args={[0.032, 0.028, 0.09, 16]} />
        <meshStandardMaterial color="#b4602a" transparent opacity={0.8} roughness={0.1} />
      </mesh>
      {phoneOnBench && (
        <group position={[BENCH.x + 0.42, 0.446, BENCH.z - 0.02]} rotation={[0, 0.3, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.075, 0.0085, 0.156]} />
            <meshStandardMaterial color="#1a1c21" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0046, 0]}>
            <planeGeometry args={[0.0695, 0.1475]} />
            <meshBasicMaterial map={phoneTex} toneMapped={false} color="#9da0a6" />
          </mesh>
          <pointLight position={[0, 0.08, 0]} intensity={0.35} distance={0.9} decay={2} color="#cfe0ff" />
        </group>
      )}
      <Plant p={[T - 0.75, 0, -0.45]} scale={0.9} seed={4} />
      <Plant p={[T + 2.2, 0, -0.5]} scale={1.1} seed={8} />
      <Plant p={[T - 2.4, 0, 0.9]} scale={0.8} seed={2} />
      {/* sandals by the door */}
      <Box p={[T - 1.35, 0.01, -0.35]} s={[0.1, 0.02, 0.26]} c="#2a4a7a" />
      <Box p={[T - 1.2, 0.01, -0.3]} s={[0.1, 0.02, 0.26]} r={[0, 0.2, 0]} c="#2a4a7a" />
      {/* motorbike under the roof edge (simple) */}
      <group position={[T + 2.0, 0, 0.6]} rotation={[0, -0.35, 0]}>
        {[-0.55, 0.55].map((dz, i) => (
          <mesh key={i} position={[0, 0.27, dz]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.22, 0.06, 10, 24]} />
            <meshStandardMaterial color="#141414" roughness={0.7} />
          </mesh>
        ))}
        <Box p={[0, 0.55, 0.0]} s={[0.26, 0.3, 0.9]} c="#a9262a" rough={0.35} metal={0.3} />
        <Box p={[0, 0.76, -0.15]} s={[0.24, 0.08, 0.55]} c="#1a1a1a" rough={0.6} />
        <Box p={[0, 0.9, 0.5]} s={[0.6, 0.03, 0.03]} c="#2a2a2a" metal={0.6} rough={0.3} />
        <Box p={[0, 0.78, 0.52]} s={[0.2, 0.2, 0.1]} c="#a9262a" rough={0.35} metal={0.3} />
      </group>
      {/* fence + houses across the street */}
      <Box p={[T, 0.55, 4.2]} s={[14, 1.1, 0.08]} c="#3a3c40" metal={0.4} rough={0.5} />
      {Array.from({length: 6}, (_, i) => (
        <group key={i} position={[T - 12 + i * 4.6, -0.16, 11 + (i % 2) * 1.5]}>
          <Box p={[0, 1.6, 0]} s={[4.2, 3.2, 3]} c={['#3a3f4a', '#4a4440', '#353a44'][i % 3]} />
          <mesh position={[0.6, 1.7, -1.51]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.9, 0.8]} />
            <meshBasicMaterial color={i % 3 === 1 ? '#6f8fd0' : '#e8b070'} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* street light pole */}
      <Box p={[T - 4.2, 2.1, 6.5]} s={[0.1, 4.4, 0.1]} c="#3a3c40" />
      <mesh position={[T - 4.2, 4.25, 6.5]}>
        <sphereGeometry args={[0.12, 12, 8]} />
        <meshBasicMaterial color="#ffc890" toneMapped={false} />
      </mesh>
      <LightCone p={[T - 4.2, 2.1, 6.5]} r0={0.1} r1={1.8} h={4.2} color="#ff9a4a" strength={0.07 * L.street} />
      {/* rain */}
      <RoofDrips t={t} amount={rain} />
      <Rain t={t} box={[[T - 6, -0.2, ROOF_Z + 0.3], [T + 6, 5, 3.2]]} n={1300} amount={rain} />
      <Rain t={t} box={[[T - 12, -0.2, 5], [T + 12, 8, 14]]} n={1500} amount={rain} opacity={0.3} seed={6} />
    </group>
  );
};
