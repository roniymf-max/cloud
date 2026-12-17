import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {asphaltTexture, canvasTex, plasterTexture, prng, sachetTexture, woodTexture} from '../warung/textures';
import {Box, LightCone, Motes, SkyDome, V3} from './common';
import {makeCvPaper} from './screens';
import {FOLDER_POS, GLASS_POS, KOPI_TABLE, Look, SET_X} from '../../scenes/r10/timeline';

const K = SET_X.kopi;

type KLook = {skyTop: string; skyHorizon: string; sun: V3; sunColor: string; sunI: number; hemi: [string, string, number]; bulbs: number; beam: number; fog: [string, number, number]};
const LOOKS: Partial<Record<Look, KLook>> = {
  kopiGolden: {
    skyTop: '#6d8fc4', skyHorizon: '#ffc58a', sun: [9, 2.4, -3.5], sunColor: '#ffbf78', sunI: 3.6,
    hemi: ['#c6d4ea', '#8a6a4c', 0.85], bulbs: 0.3, beam: 0.35, fog: ['#e8b98c', 14, 60],
  },
  kopiDusk: {
    skyTop: '#2a2f66', skyHorizon: '#f2905e', sun: [9, 0.8, -6], sunColor: '#ff8a5a', sunI: 1.3,
    hemi: ['#6a72b0', '#3a2a28', 0.5], bulbs: 1.0, beam: 0.12, fog: ['#8a6074', 12, 50],
  },
};

/** steam wisps over the coffee */
const Steam: React.FC<{s: number; p: V3}> = ({s, p}) => {
  const data = useMemo(() => {
    const tex = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    return Array.from({length: 7}, (_, i) => ({ph: i / 7, mat: new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, opacity: 0.3})}));
  }, []);
  return (
    <>
      {data.map(({ph, mat}, i) => {
        const t = (s * 0.35 + ph) % 1;
        mat.opacity = 0.22 * Math.sin(t * Math.PI);
        const sc = 0.03 + t * 0.07;
        return <sprite key={i} material={mat} position={[p[0] + Math.sin(t * 6 + i) * 0.015, p[1] + 0.05 + t * 0.18, p[2] + Math.cos(t * 5 + i) * 0.01]} scale={[sc, sc, sc]} />;
      })}
    </>
  );
};

const Motorbike: React.FC<{p: V3; r?: number; color: string}> = ({p, r = 0, color}) => (
  <group position={p} rotation={[0, r, 0]}>
    {[-0.62, 0.62].map((x, i) => (
      <mesh key={i} position={[x, 0.29, 0]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[0.24, 0.06, 10, 24]} />
        <meshStandardMaterial color="#1a1a1c" roughness={0.8} />
      </mesh>
    ))}
    <Box p={[0, 0.5, 0]} s={[1.0, 0.28, 0.26]} c={color} rough={0.35} metal={0.3} />
    <Box p={[0.15, 0.72, 0]} s={[0.55, 0.1, 0.28]} c="#1d1d20" rough={0.7} />
    <Box p={[-0.55, 0.85, 0]} s={[0.12, 0.5, 0.12]} c={color} rough={0.35} r={[0, 0, 0.35]} />
    <Box p={[-0.65, 1.08, 0]} s={[0.06, 0.04, 0.7]} c="#2a2a2e" />
    <mesh position={[-0.7, 0.92, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.07, 0.07, 0.06, 16]} />
      <meshStandardMaterial color="#f5f0d8" emissive="#fff3c0" emissiveIntensity={0.2} />
    </mesh>
  </group>
);

export const KopiWorld: React.FC<{s: number; look: Look; cvEdits: number}> = ({s, look, cvEdits}) => {
  const L = LOOKS[look] ?? LOOKS.kopiGolden!;
  const scene = useThree((st) => st.scene);
  scene.background = null;
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  const cv = useMemo(() => makeCvPaper(), []);
  cv.draw(cvEdits);
  const m = useMemo(() => {
    const wood = woodTexture(21, 5);
    const wood2 = woodTexture(22, 3);
    const asphalt = asphaltTexture();
    asphalt.repeat.set(6, 2);
    const plaster = plasterTexture();
    plaster.repeat.set(2, 1);
    const tarp = canvasTex(512, 512, (g) => {
      g.fillStyle = '#2f6db5';
      g.fillRect(0, 0, 512, 512);
      const r = prng(4);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
        g.lineWidth = 2 + r() * 6;
        g.beginPath();
        const y = r() * 512;
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + (r() - 0.5) * 80, 340, y + (r() - 0.5) * 80, 512, y + (r() - 0.5) * 40);
        g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.12)';
      g.lineWidth = 3;
      for (let k = 0; k <= 512; k += 64) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, 512);
        g.stroke();
      }
    });
    const zinc = canvasTex(512, 256, (g) => {
      for (let x = 0; x < 512; x += 16) {
        const gr = g.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, '#8f949a');
        gr.addColorStop(0.5, '#c3c7cc');
        gr.addColorStop(1, '#7d8288');
        g.fillStyle = gr;
        g.fillRect(x, 0, 16, 256);
      }
      const r = prng(8);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(120,70,30,${r() * 0.25})`;
        g.beginPath();
        g.arc(r() * 512, r() * 256, 4 + r() * 26, 0, 6.28);
        g.fill();
      }
    });
    zinc.wrapS = zinc.wrapT = THREE.RepeatWrapping;
    zinc.repeat.set(3, 1);
    const sign = canvasTex(1024, 256, (g) => {
      g.fillStyle = '#7a2a1c';
      g.fillRect(0, 0, 1024, 256);
      g.fillStyle = '#f6d34a';
      g.font = '800 120px Inter';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('KOPI PAK DARTO', 512, 120);
      g.font = '600 40px Inter';
      g.fillStyle = '#f2e6d0';
      g.fillText('kopi tubruk · teh · gorengan', 512, 210);
    });
    const folder = canvasTex(256, 360, (g) => {
      g.fillStyle = '#2a5d8f';
      g.fillRect(0, 0, 256, 360);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(0, 0, 18, 360);
    });
    return {
      wood: new THREE.MeshStandardMaterial({color: '#a3714a', map: wood, roughness: 0.8}),
      woodDark: new THREE.MeshStandardMaterial({color: '#6e4a30', map: wood2, roughness: 0.85}),
      asphalt: new THREE.MeshStandardMaterial({color: '#77736e', map: asphalt, roughness: 0.95}),
      dirt: new THREE.MeshStandardMaterial({color: '#a08568', roughness: 1}),
      plaster: new THREE.MeshStandardMaterial({color: '#e6d7bc', map: plaster, roughness: 0.95}),
      tarp: new THREE.MeshStandardMaterial({color: '#ffffff', map: tarp, roughness: 0.7, side: THREE.DoubleSide}),
      zinc: new THREE.MeshStandardMaterial({color: '#ffffff', map: zinc, roughness: 0.5, metalness: 0.4}),
      bamboo: new THREE.MeshStandardMaterial({color: '#c7a76a', roughness: 0.6}),
      sign: new THREE.MeshStandardMaterial({map: sign, roughness: 0.7}),
      folder: new THREE.MeshStandardMaterial({map: folder, roughness: 0.6}),
      glass: new THREE.MeshStandardMaterial({color: '#f2e8da', transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false}),
      coffee: new THREE.MeshStandardMaterial({color: '#2a160b', roughness: 0.2}),
      bulb: new THREE.MeshBasicMaterial({color: '#ffd9a0', toneMapped: false}),
      sachets: Array.from({length: 6}, (_, i) => new THREE.MeshStandardMaterial({map: sachetTexture(i), roughness: 0.5})),
    };
  }, []);
  const target = useMemo(() => new THREE.Object3D(), []);
  const r = useMemo(() => prng(31), []);
  const shops = useMemo(() => Array.from({length: 9}, (_, i) => ({x: -9 + i * 2.6 + r() * 0.4, h: 3.2 + r() * 2.2, c: ['#d9c7a5', '#bcc9b3', '#d6b39a', '#c5c9d3', '#e2d3b0'][i % 5]})), [r]);
  return (
    <group>
      <SkyDome top={L.skyTop} horizon={L.skyHorizon} sunDir={L.sun} sunColor={L.sunColor} sunSize={1} center={[K, 0, 0]} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <primitive object={target} position={[K, 0.6, 0.3]} />
      <directionalLight
        position={[K + L.sun[0], L.sun[1], L.sun[2]]}
        target={target}
        color={L.sunColor}
        intensity={L.sunI}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
      />
      {/* warm bulbs under the tarp */}
      <pointLight position={[K - 0.2, 2.05, -0.3]} intensity={L.bulbs * 3.5} distance={5} decay={1.8} color="#ffc27a" />
      <pointLight position={[K - 1.6, 2.1, -1.3]} intensity={L.bulbs * 2.5} distance={4} decay={1.8} color="#ffc27a" />
      {[[K - 0.2, -0.3], [K - 1.6, -1.3], [K + 1.3, -0.6]].map(([x, z], i) => (
        <group key={i} position={[x, 2.08, z]}>
          <mesh material={m.bulb}>
            <sphereGeometry args={[0.045, 12, 10]} />
          </mesh>
          <Box p={[0, 0.15, 0]} s={[0.006, 0.3, 0.006]} c="#222" shadow={false} />
        </group>
      ))}

      {/* ground: packed dirt under the stall, asphalt street in front */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[K, 0, -0.5]} receiveShadow material={m.dirt}>
        <planeGeometry args={[14, 4.6]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[K, 0.002, 4.2]} receiveShadow material={m.asphalt}>
        <planeGeometry args={[40, 5.0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[K, 0, 10]} receiveShadow material={m.dirt}>
        <planeGeometry args={[40, 7]} />
      </mesh>
      <Box p={[K, 0.06, 1.72]} s={[20, 0.12, 0.25]} c="#b8b2a6" />
      {/* the stall: zinc back wall, counter, shelves */}
      <mesh position={[K - 0.6, 1.2, -2.45]} receiveShadow castShadow material={m.zinc}>
        <boxGeometry args={[4.6, 2.4, 0.05]} />
      </mesh>
      <mesh position={[K - 2.9, 1.2, -1.2]} rotation={[0, Math.PI / 2, 0]} receiveShadow castShadow material={m.zinc}>
        <boxGeometry args={[2.5, 2.4, 0.05]} />
      </mesh>
      <Box p={[K - 1.2, 0.5, -1.35]} s={[2.4, 1.0, 0.5]} m={m.woodDark} />
      <Box p={[K - 1.2, 1.02, -1.35]} s={[2.5, 0.04, 0.6]} m={m.wood} />
      {/* jars, kettle, stove, glasses on the counter */}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[K - 2.1 + i * 0.22, 1.04, -1.2]}>
          <mesh>
            <cylinderGeometry args={[0.08, 0.08, 0.22, 18]} />
            <meshStandardMaterial color="#f2f7f6" transparent opacity={0.3} roughness={0.05} depthWrite={false} />
          </mesh>
          <mesh position={[0, -0.03, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.14, 16]} />
            <meshStandardMaterial color={['#d69a3a', '#b8742a', '#e2c27a', '#8a4a22'][i]} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <group position={[K - 0.4, 1.04, -1.4]}>
        <Box p={[0, 0.06, 0]} s={[0.36, 0.12, 0.3]} c="#3a3d42" metal={0.4} rough={0.5} />
        <mesh position={[0, 0.22, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 0.2, 18]} />
          <meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[0.13, 0.26, 0]} rotation={[0, 0, -0.9]}>
          <cylinderGeometry args={[0.015, 0.02, 0.14, 10]} />
          <meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
      <Steam s={s} p={[K - 0.25, 1.32, -1.4]} />
      {/* shelf with hanging sachet strips */}
      <Box p={[K - 1.0, 1.85, -2.3]} s={[2.6, 0.04, 0.3]} m={m.wood} />
      {Array.from({length: 7}, (_, i) => (
        <group key={i} position={[K - 2.1 + i * 0.34, 1.78, -2.25]}>
          {Array.from({length: 5}, (_, j) => (
            <mesh key={j} position={[0, -j * 0.13, 0]} material={m.sachets[(i + j) % 6]}>
              <planeGeometry args={[0.1, 0.13]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[K - 0.6, 2.32, -2.4]} material={m.sign}>
        <planeGeometry args={[2.2, 0.55]} />
      </mesh>
      {/* tarp roof on bamboo poles */}
      <mesh position={[K - 0.3, 2.3, -0.55]} rotation={[-Math.PI / 2 + 0.12, 0, 0]} material={m.tarp} castShadow receiveShadow>
        <planeGeometry args={[5.4, 3.9, 8, 8]} />
      </mesh>
      {[[-2.95, 1.35], [2.3, 1.35], [2.3, -2.4]].map(([x, z], i) => (
        <mesh key={i} position={[K + x, 1.1, z]} material={m.bamboo} castShadow>
          <cylinderGeometry args={[0.04, 0.045, 2.3 - (z > 0 ? 0.2 : 0), 10]} />
        </mesh>
      ))}

      {/* long table and bench */}
      <Box p={[KOPI_TABLE.x, KOPI_TABLE.y - 0.02, KOPI_TABLE.z]} s={[2.4, 0.04, 0.6]} m={m.wood} />
      {[-1.1, 1.1].map((dx, i) => (
        <Box key={i} p={[KOPI_TABLE.x + dx, (KOPI_TABLE.y - 0.04) / 2, KOPI_TABLE.z]} s={[0.06, KOPI_TABLE.y - 0.04, 0.52]} m={m.woodDark} />
      ))}
      <Box p={[KOPI_TABLE.x, 0.42, 0.04]} s={[2.4, 0.04, 0.32]} m={m.wood} />
      {[-1.05, 0, 1.05].map((dx, i) => (
        <Box key={i} p={[KOPI_TABLE.x + dx, 0.2, 0.04]} s={[0.06, 0.4, 0.28]} m={m.woodDark} />
      ))}
      {/* a second bench across the table (empty) */}
      <Box p={[KOPI_TABLE.x, 0.42, 1.2]} s={[2.4, 0.04, 0.3]} m={m.wood} />
      {[-1.05, 1.05].map((dx, i) => (
        <Box key={i} p={[KOPI_TABLE.x + dx, 0.2, 1.2]} s={[0.06, 0.4, 0.26]} m={m.woodDark} />
      ))}

      {/* on the table: coffee, folder with the CV, a pen, a saucer of gorengan */}
      <group position={GLASS_POS}>
        <mesh position={[0, 0.05, 0]} material={m.glass}>
          <cylinderGeometry args={[0.035, 0.03, 0.1, 18]} />
        </mesh>
        <mesh position={[0, 0.04, 0]} material={m.coffee}>
          <cylinderGeometry args={[0.031, 0.028, 0.075, 18]} />
        </mesh>
        <mesh position={[0, 0.004, 0]}>
          <cylinderGeometry args={[0.065, 0.06, 0.008, 22]} />
          <meshStandardMaterial color="#f1ece2" roughness={0.3} />
        </mesh>
      </group>
      <Steam s={s} p={[GLASS_POS[0], GLASS_POS[1] + 0.06, GLASS_POS[2]]} />
      <group position={[GLASS_POS[0] - 0.75, GLASS_POS[1], GLASS_POS[2] - 0.02]}>
        <mesh position={[0, 0.05, 0]} material={m.glass}>
          <cylinderGeometry args={[0.035, 0.03, 0.1, 18]} />
        </mesh>
        <mesh position={[0, 0.03, 0]} material={m.coffee}>
          <cylinderGeometry args={[0.031, 0.028, 0.05, 18]} />
        </mesh>
      </group>
      <group position={FOLDER_POS} rotation={[0, 0.12, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.115, 0.0, 0]} material={m.folder} receiveShadow>
          <planeGeometry args={[0.23, 0.32]} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.115, 0.003, 0]} receiveShadow>
          <planeGeometry args={[0.215, 0.304]} />
          <meshStandardMaterial map={cv.tex} roughness={0.9} />
        </mesh>
      </group>
      <mesh position={[FOLDER_POS[0] + 0.32, FOLDER_POS[1] + 0.006, FOLDER_POS[2] + 0.02]} rotation={[0, 0.5, Math.PI / 2]}>
        <cylinderGeometry args={[0.005, 0.005, 0.14, 8]} />
        <meshStandardMaterial color="#1f3f8a" roughness={0.4} />
      </mesh>

      {/* motorbikes and street */}
      <Motorbike p={[K + 3.3, 0, 2.2]} r={0.3} color="#b8262a" />
      <Motorbike p={[K - 2.3, 0, 2.4]} r={-0.2} color="#1e1f24" />
      <Motorbike p={[K + 5.0, 0, 2.5]} r={0.15} color="#e6e6e6" />
      {/* the shophouses across the street */}
      {shops.map((sh, i) => (
        <group key={i} position={[K + sh.x, 0, 8.2]}>
          <Box p={[0, sh.h / 2, 0]} s={[2.5, sh.h, 1.6]} c={sh.c} />
          <Box p={[0, 1.1, -0.82]} s={[2.0, 2.0, 0.02]} c="#6c6f75" />
          <Box p={[0, 2.5, -1.0]} s={[2.6, 0.06, 0.5]} c="#8a5a3c" r={[0.25, 0, 0]} />
        </group>
      ))}
      {/* a tree and a power pole */}
      <mesh position={[K + 4.6, 1.6, 1.9]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 3.2, 8]} />
        <meshStandardMaterial color="#8f8a82" />
      </mesh>
      <Box p={[K + 4.6, 3.0, 1.9]} s={[1.0, 0.06, 0.06]} c="#5a554e" />
      <group position={[K - 4.4, 0, -0.8]}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.16, 2.6, 10]} />
          <meshStandardMaterial color="#6a4e36" roughness={0.9} />
        </mesh>
        {[[0, 2.9, 0, 1.2], [0.6, 2.6, 0.3, 0.8], [-0.5, 2.7, -0.2, 0.9]].map(([x, y, z, rr], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[rr, 14, 10]} />
            <meshStandardMaterial color={i ? '#4b7a3c' : '#3f6d34'} roughness={0.85} />
          </mesh>
        ))}
      </group>
      {/* sun beam and dust */}
      {L.beam > 0 && <LightCone p={[K + 1.8, 1.2, -0.3]} r0={0.9} r1={1.3} h={5} color={L.sunColor} strength={L.beam * 0.5} rot={[0, 0, 1.25]} />}
      <Motes s={s} center={[K + 0.3, 1.2, 0.3]} size={[4, 2.0, 2.4]} n={240} opacity={L.beam * 1.8} px={7} color="#ffd8a0" />
    </group>
  );
};
