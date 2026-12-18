import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {canvasTex, prng} from '../warung/textures';
import {softSprite} from '../d01/common';

/**
 * The places of "Sabar Menunggu Jawaban", each built around the origin (floor y = 0, back wall toward -z):
 *  living  — the family's front room at dusk (Dina waits on the sofa, Ibu nearby)
 *  prayer  — Bapak Hasan's prayer corner at night (sajadah, moonlit window)
 *  warung  — the empty little shop in the afternoon (Bapak arranges goods no one buys)
 *  bedroom — Dina's room at night, rain on the window (the announcement)
 *  teras   — the veranda after the rain (tea, the talk)
 *  street  — the house seen from the wet street at night
 *  opening — the warung at sunrise, shutter rising
 */
export type SabarPlace = 'living' | 'prayer' | 'warung' | 'bedroom' | 'teras' | 'street' | 'opening';
type V3 = [number, number, number];

// ---------- textures ----------
const plaster = (base: string, seed: number) =>
  canvasTex(256, 256, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.02 + r() * 0.05})` : `rgba(255,255,255,${0.02 + r() * 0.04})`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3);
    }
    const gr = g.createLinearGradient(0, 256, 0, 170);
    gr.addColorStop(0, 'rgba(60,45,30,0.18)');
    gr.addColorStop(1, 'rgba(60,45,30,0)');
    g.fillStyle = gr;
    g.fillRect(0, 170, 256, 86);
  });
const tiles = (a: string, b: string) =>
  canvasTex(256, 256, (g) => {
    const r = prng(4);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? a : b;
        g.fillRect(x * 64, y * 64, 64, 64);
        g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.05})`;
        g.fillRect(x * 64, y * 64, 64, 64);
      }
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
    }
  });
const planks = (base: string) =>
  canvasTex(256, 256, (g) => {
    const r = prng(8);
    for (let i = 0; i < 8; i++) {
      const v = 0.85 + r() * 0.25;
      const c = new THREE.Color(base).multiplyScalar(v);
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(0, i * 32, 256, 31);
      for (let k = 0; k < 30; k++) {
        g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
        g.fillRect(r() * 256, i * 32 + r() * 30, 20 + r() * 60, 1);
      }
    }
  });
const sajadah = () =>
  canvasTex(256, 384, (g) => {
    g.fillStyle = '#7a1f2b';
    g.fillRect(0, 0, 256, 384);
    g.strokeStyle = '#d9b36a';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 228, 356);
    g.lineWidth = 2;
    g.strokeRect(28, 28, 200, 328);
    // the mihrab arch toward the top (qibla end)
    g.fillStyle = '#5a1420';
    g.beginPath();
    g.moveTo(60, 300); g.lineTo(60, 120); g.quadraticCurveTo(128, 30, 196, 120); g.lineTo(196, 300); g.closePath();
    g.fill();
    g.strokeStyle = '#d9b36a';
    g.stroke();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = '#d9b36a';
      g.fillRect(40 + i * 34, 330, 10, 10);
    }
  });
const signTex = (text: string) =>
  canvasTex(512, 128, (g) => {
    g.fillStyle = '#f2e9d2';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#2b6a3f';
    g.fillRect(0, 0, 512, 16);
    g.fillRect(0, 112, 512, 16);
    g.fillStyle = '#1f4d2e';
    g.textAlign = 'center';
    g.font = 'bold 64px sans-serif';
    g.fillText(text, 256, 86);
  });
const skyTex = (stops: [number, string][]) =>
  canvasTex(16, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([o, c]) => grd.addColorStop(o, c));
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 256);
  });

// ---------- helpers ----------
const Box: React.FC<{p: V3; s: V3; m: THREE.Material; r?: V3; shadow?: boolean}> = ({p, s, m, r, shadow = true}) => (
  <mesh position={p} rotation={r} material={m} castShadow={shadow} receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);
const SpotTo: React.FC<{p: V3; at: V3; color: string; intensity: number; angle: number; distance: number; shadow?: boolean}> = ({p, at, color, intensity, angle, distance, shadow}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={at} />
      <spotLight position={p} target={target} color={color} intensity={intensity} angle={angle} penumbra={0.7} distance={distance} decay={1.6}
        castShadow={shadow} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0005} />
    </>
  );
};
const Shaft: React.FC<{a: V3; b: V3; r0: number; r1: number; color: string; opacity: number}> = ({a, b, r0, r1, color, opacity}) => {
  const {pos, quat, len} = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    return {pos: A.clone().add(B).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize()), len: d.length()};
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[r0, r1, len, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  );
};
/** dust drifting along a light shaft */
const Dust: React.FC<{a: V3; b: V3; n: number; color: string; soft: THREE.Texture}> = ({a, b, n, color, soft}) => {
  const frame = useCurrentFrame();
  const seeds = useMemo(() => {
    const r = prng(31);
    return Array.from({length: n}, () => [r(), r(), r(), r()]);
  }, [n]);
  const s = frame / 30;
  return (
    <group>
      {seeds.map(([p, q, w, d], i) => {
        const k = (p + s * 0.012 * (0.5 + d)) % 1;
        const x = a[0] + (b[0] - a[0]) * k + (q - 0.5) * 0.5;
        const y = a[1] + (b[1] - a[1]) * k + (w - 0.5) * 0.35 + Math.sin(s * 0.4 + d * 9) * 0.03;
        const z = a[2] + (b[2] - a[2]) * k + (d - 0.5) * 0.45;
        const sc = 0.012 + 0.01 * w;
        return (
          <sprite key={i} position={[x, y, z]} scale={[sc, sc, 1]}>
            <spriteMaterial map={soft} color={color} transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};
/** rain falling outside a window or beyond the veranda */
const RainSheet: React.FC<{x0: number; x1: number; z: number; y0: number; y1: number; n: number; opacity: number}> = ({x0, x1, z, y0, y1, n, opacity}) => {
  const frame = useCurrentFrame();
  const seeds = useMemo(() => {
    const r = prng(53);
    return Array.from({length: n}, () => [r(), r(), r()]);
  }, [n]);
  return (
    <group>
      {seeds.map(([a, b, c], i) => {
        const t = ((frame * (0.045 + 0.02 * c)) + a) % 1;
        return (
          <mesh key={i} position={[x0 + (x1 - x0) * b, y1 - (y1 - y0) * t, z - c * 0.6]}>
            <boxGeometry args={[0.006, 0.16, 0.006]} />
            <meshBasicMaterial color="#cfd8e6" transparent opacity={opacity} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

/** shop goods: a shelf row of boxes, bottles and jars in many colours */
const Goods: React.FC<{x0: number; x1: number; y: number; z: number; seed: number; mats: THREE.Material[]}> = ({x0, x1, y, z, seed, mats}) => {
  const items = useMemo(() => {
    const r = prng(seed);
    const out: {x: number; kind: number; m: number; h: number}[] = [];
    let x = x0;
    while (x < x1 - 0.1) {
      const kind = Math.floor(r() * 3);
      const w = kind === 0 ? 0.16 : 0.09;
      out.push({x: x + w / 2, kind, m: Math.floor(r() * mats.length), h: 0.14 + r() * 0.16});
      x += w + 0.02;
    }
    return out;
  }, [x0, x1, seed, mats.length]);
  return (
    <group>
      {items.map((it, i) =>
        it.kind === 0 ? (
          <Box key={i} p={[it.x, y + it.h / 2, z]} s={[0.15, it.h, 0.12]} m={mats[it.m]} />
        ) : (
          <mesh key={i} position={[it.x, y + it.h / 2, z]} material={mats[it.m]} castShadow>
            <cylinderGeometry args={[0.035, 0.04, it.h, 12]} />
          </mesh>
        ),
      )}
    </group>
  );
};

// ---------- the places ----------
export const SabarSet: React.FC<{place: SabarPlace; shutter?: number}> = ({place, shutter = 1}) => {
  const frame = useCurrentFrame();
  const T = useMemo(() => {
    const wall = plaster('#c9b49a', 2);
    const wall2 = plaster('#a9b7a6', 3);
    const wallBed = plaster('#b7a7c2', 6);
    const floor = tiles('#d9cdb8', '#cbbfa8');
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(4, 4);
    const terr = tiles('#8c4a36', '#7c3f2d');
    terr.wrapS = terr.wrapT = THREE.RepeatWrapping;
    terr.repeat.set(5, 3);
    const wood = planks('#6b4a32');
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    return {
      wall, wall2, wallBed, floor, terr, wood, sajadah: sajadah(), sign: signTex('WARUNG HASAN'), soft: softSprite(1, 0.35),
      dusk: skyTex([[0, '#2b3558'], [0.55, '#c77a62'], [1, '#f0b27a']]),
      night: skyTex([[0, '#03050b'], [0.7, '#0d1424'], [1, '#1c2536']]),
      dawn: skyTex([[0, '#5d5a86'], [0.5, '#d89377'], [1, '#ffd29a']]),
      day: skyTex([[0, '#8fb2d6'], [1, '#e6eef2']]),
    };
  }, []);
  const M = useMemo(() => ({
    wall: new THREE.MeshStandardMaterial({map: T.wall, roughness: 0.95}),
    wall2: new THREE.MeshStandardMaterial({map: T.wall2, roughness: 0.95}),
    wallBed: new THREE.MeshStandardMaterial({map: T.wallBed, roughness: 0.95}),
    floor: new THREE.MeshStandardMaterial({map: T.floor, roughness: 0.55}),
    terr: new THREE.MeshStandardMaterial({map: T.terr, roughness: 0.6}),
    wood: new THREE.MeshStandardMaterial({map: T.wood, roughness: 0.7}),
    darkWood: new THREE.MeshStandardMaterial({color: '#3a2a1e', roughness: 0.7}),
    sofa: new THREE.MeshStandardMaterial({color: '#5d6e7c', roughness: 0.95}),
    cushion: new THREE.MeshStandardMaterial({color: '#c9a25a', roughness: 0.95}),
    curtain: new THREE.MeshStandardMaterial({color: '#d8c6a0', roughness: 1, side: THREE.DoubleSide}),
    glassNight: new THREE.MeshBasicMaterial({map: T.night, toneMapped: false, fog: false}),
    glassDusk: new THREE.MeshBasicMaterial({map: T.dusk, toneMapped: false, fog: false}),
    glassDay: new THREE.MeshBasicMaterial({map: T.day, toneMapped: false, fog: false}),
    glassDawn: new THREE.MeshBasicMaterial({map: T.dawn, toneMapped: false, fog: false}),
    frame: new THREE.MeshStandardMaterial({color: '#e8e2d6', roughness: 0.6}),
    bedding: new THREE.MeshStandardMaterial({color: '#e7e1ee', roughness: 1}),
    blanket: new THREE.MeshStandardMaterial({color: '#8e5f8a', roughness: 1}),
    metal: new THREE.MeshStandardMaterial({color: '#7a7d80', roughness: 0.45, metalness: 0.7}),
    shutter: new THREE.MeshStandardMaterial({color: '#8d939a', roughness: 0.45, metalness: 0.6}),
    stool: new THREE.MeshStandardMaterial({color: '#c4402f', roughness: 0.6}),
    stool2: new THREE.MeshStandardMaterial({color: '#2f6fb0', roughness: 0.6}),
    street: new THREE.MeshPhysicalMaterial({color: '#1b1e23', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12}),
    plant: new THREE.MeshStandardMaterial({color: '#3f6b38', roughness: 0.9}),
    pot: new THREE.MeshStandardMaterial({color: '#9a5a3c', roughness: 0.9}),
    sajadah: new THREE.MeshStandardMaterial({map: T.sajadah, roughness: 1}),
    sign: new THREE.MeshStandardMaterial({map: T.sign, roughness: 0.7}),
    lampWarm: new THREE.MeshStandardMaterial({color: '#ffe2b0', emissive: '#ffb868', emissiveIntensity: 2.2, toneMapped: false}),
    windowWarm: new THREE.MeshStandardMaterial({color: '#ffd59a', emissive: '#ffb066', emissiveIntensity: 1.1, toneMapped: false}),
    goods: ['#c8432f', '#e0b13a', '#2f78b8', '#3f9a5a', '#e9e3d0', '#8d3f8f', '#f07a2a'].map((c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.6})),
  }), [T]);

  const bg = {living: '#1a1a24', prayer: '#05070c', warung: '#cfd9e2', bedroom: '#05070c', teras: '#04060b', street: '#04060b', opening: '#e3a27c'}[place];
  const fogC = {living: '#2a2228', prayer: '#07090f', warung: '#dfe6ea', bedroom: '#07090f', teras: '#06080e', street: '#06080e', opening: '#e3a27c'}[place];

  return (
    <group>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[fogC, 7, 26]} />

      {place === 'living' && (
        <group>
          <ambientLight intensity={0.45} color="#ffd9c0" />
          {/* dusk through the big window, a warm table lamp inside */}
          <SpotTo p={[1.3, 2.0, -5.5]} at={[-0.6, 0, -0.4]} color="#ffa06a" intensity={55} angle={0.5} distance={14} shadow />
          <Shaft a={[1.3, 1.6, -2.6]} b={[-0.3, 0.0, -0.6]} r0={0.6} r1={1.0} color="#ffb07a" opacity={0.06} />
          <Dust a={[1.3, 1.6, -2.6]} b={[-0.3, 0.1, -0.6]} n={45} color="#ffd9b0" soft={T.soft} />
          <pointLight position={[-2.1, 1.1, -1.9]} color="#ffbe7a" intensity={4} distance={6} decay={2} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow material={M.floor}>
            <planeGeometry args={[7, 6]} />
          </mesh>
          {/* back wall with a window hole (x 0.6..2.0, y 0.9..2.2) */}
          <Box p={[-1.35, 1.4, -2.6]} s={[3.9, 2.8, 0.15]} m={M.wall} />
          <Box p={[2.65, 1.4, -2.6]} s={[1.3, 2.8, 0.15]} m={M.wall} />
          <Box p={[1.3, 0.45, -2.6]} s={[1.4, 0.9, 0.15]} m={M.wall} />
          <Box p={[1.3, 2.5, -2.6]} s={[1.4, 0.6, 0.15]} m={M.wall} />
          <mesh position={[1.3, 1.55, -2.9]} material={M.glassDusk}><planeGeometry args={[1.6, 1.5]} /></mesh>
          {[0.6, 2.0].map((x) => <Box key={x} p={[x, 1.55, -2.52]} s={[0.06, 1.36, 0.06]} m={M.frame} />)}
          <Box p={[1.3, 1.55, -2.52]} s={[0.04, 1.3, 0.04]} m={M.frame} />
          <Box p={[0.35, 1.5, -2.45]} s={[0.4, 2.2, 0.04]} m={M.curtain} shadow={false} />
          <Box p={[2.25, 1.5, -2.45]} s={[0.4, 2.2, 0.04]} m={M.curtain} shadow={false} />
          <Box p={[-3.3, 1.4, -0.8]} s={[0.15, 2.8, 3.8]} m={M.wall} />
          <Box p={[3.3, 1.4, -0.8]} s={[0.15, 2.8, 3.8]} m={M.wall} />
          {/* sofa (seat top 0.44) with cushions, coffee table, rug */}
          <Box p={[-0.9, 0.26, -1.75]} s={[2.0, 0.52, 0.75]} m={M.sofa} />
          <Box p={[-0.9, 0.8, -2.1]} s={[2.0, 0.6, 0.2]} m={M.sofa} />
          {[-1.95, 0.15].map((x) => <Box key={x} p={[x, 0.5, -1.75]} s={[0.18, 0.44, 0.8]} m={M.sofa} />)}
          <Box p={[-1.5, 0.7, -1.95]} s={[0.4, 0.32, 0.12]} m={M.cushion} r={[0.2, 0, 0.1]} />
          <Box p={[-0.95, 0.33, -0.75]} s={[1.0, 0.06, 0.55]} m={M.wood} />
          {[[-1.38, -0.98], [-0.52, -0.98], [-1.38, -0.52], [-0.52, -0.52]].map(([x, z]) => <Box key={`${x}${z}`} p={[x, 0.15, z]} s={[0.05, 0.3, 0.05]} m={M.darkWood} />)}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.9, 0.005, -1.0]} receiveShadow>
            <planeGeometry args={[2.4, 1.8]} />
            <meshStandardMaterial color="#6f3f3a" roughness={1} />
          </mesh>
          {/* side table with lamp, a clock, a framed picture, a plant */}
          <Box p={[-2.3, 0.3, -2.1]} s={[0.4, 0.6, 0.4]} m={M.darkWood} />
          <mesh position={[-2.3, 0.95, -2.1]} material={M.lampWarm}><cylinderGeometry args={[0.12, 0.17, 0.22, 16]} /></mesh>
          <mesh position={[-0.9, 2.2, -2.5]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.17, 0.17, 0.03, 24]} /><meshStandardMaterial color="#f2efe6" /></mesh>
          <Box p={[-0.9, 2.2, -2.47]} s={[0.012, 0.13, 0.01]} m={M.darkWood} r={[0, 0, 0.6]} />
          <Box p={[-0.9, 2.2, -2.47]} s={[0.01, 0.09, 0.01]} m={M.darkWood} r={[0, 0, -1.2]} />
          <Box p={[-2.0, 1.75, -2.5]} s={[0.6, 0.45, 0.03]} m={M.darkWood} />
          <mesh position={[2.7, 0.25, -2.0]} material={M.pot}><cylinderGeometry args={[0.16, 0.12, 0.3, 14]} /></mesh>
          <mesh position={[2.7, 0.65, -2.0]} material={M.plant} scale={[1, 1.5, 1]}><sphereGeometry args={[0.28, 12, 10]} /></mesh>
        </group>
      )}

      {place === 'prayer' && (
        <group>
          <ambientLight intensity={0.28} color="#8ea2c8" />
          <SpotTo p={[-1.0, 2.4, -5.0]} at={[0.2, 0, -0.6]} color="#a9c1ea" intensity={50} angle={0.45} distance={12} shadow />
          <Shaft a={[-1.0, 1.6, -2.6]} b={[0.3, 0.0, -0.7]} r0={0.45} r1={0.85} color="#a9c1ea" opacity={0.07} />
          <Dust a={[-1.0, 1.6, -2.6]} b={[0.3, 0.1, -0.7]} n={50} color="#dfe8ff" soft={T.soft} />
          <pointLight position={[1.3, 0.9, -1.6]} color="#ffb868" intensity={3.2} distance={5} decay={2} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow material={M.floor}><planeGeometry args={[6, 6]} /></mesh>
          <Box p={[-2.25, 1.4, -2.6]} s={[1.9, 2.8, 0.15]} m={M.wall2} />
          <Box p={[1.4, 1.4, -2.6]} s={[3.0, 2.8, 0.15]} m={M.wall2} />
          <Box p={[-0.65, 0.5, -2.6]} s={[1.3, 1.0, 0.15]} m={M.wall2} />
          <Box p={[-0.65, 2.5, -2.6]} s={[1.3, 0.6, 0.15]} m={M.wall2} />
          <mesh position={[-0.65, 1.6, -2.9]} material={M.glassNight}><planeGeometry args={[1.5, 1.4]} /></mesh>
          <Box p={[-0.65, 1.6, -2.52]} s={[0.04, 1.2, 0.04]} m={M.frame} />
          <Box p={[-1.4, 1.5, -2.45]} s={[0.35, 2.3, 0.04]} m={M.curtain} shadow={false} />
          <Box p={[-3.0, 1.4, -0.8]} s={[0.15, 2.8, 3.8]} m={M.wall2} />
          {/* sajadah on the floor, pointing to the qibla wall */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.006, -1.0]} receiveShadow material={M.sajadah}><planeGeometry args={[0.75, 1.15]} /></mesh>
          {/* low shelf with mushaf, tasbih, and a small lamp */}
          <Box p={[1.3, 0.3, -2.2]} s={[0.9, 0.6, 0.35]} m={M.wood} />
          <Box p={[1.15, 0.65, -2.2]} s={[0.24, 0.06, 0.18]} m={M.goods[3]} />
          <Box p={[1.15, 0.7, -2.2]} s={[0.22, 0.04, 0.16]} m={M.goods[0]} />
          <mesh position={[1.55, 0.72, -2.2]} material={M.lampWarm}><sphereGeometry args={[0.09, 14, 10]} /></mesh>
          <Box p={[1.8, 1.7, -2.5]} s={[0.5, 0.65, 0.02]} m={M.frame} />
        </group>
      )}

      {(place === 'warung' || place === 'opening') && (
        <group>
          <ambientLight intensity={place === 'warung' ? 0.75 : 0.5} color={place === 'warung' ? '#f2efe8' : '#ffd2b0'} />
          {place === 'warung' && <SpotTo p={[3.2, 3.4, 2.2]} at={[0.0, 0, -1.0]} color="#fff0d6" intensity={70} angle={0.55} distance={14} shadow />}
          {place === 'warung' && <Shaft a={[2.4, 2.4, 0.6]} b={[0.0, 0.0, -1.0]} r0={0.35} r1={0.9} color="#fff0d0" opacity={0.06} />}
          {place === 'warung' && <Dust a={[2.4, 2.4, 0.6]} b={[0.0, 0.1, -1.0]} n={45} color="#fff2dc" soft={T.soft} />}
          {place === 'opening' && <SpotTo p={[0.5, 1.6, 7.0]} at={[0.0, 0.8, -1.6]} color="#ffb070" intensity={30 + 120 * shutter} angle={0.6} distance={16} shadow />}
          <pointLight position={[0, 2.3, -1.2]} color="#ffe0b0" intensity={place === 'warung' ? 2 : 1.2} distance={5} decay={2} />
          {/* floor inside, pavement outside */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1.3]} receiveShadow material={M.floor}><planeGeometry args={[4.6, 2.6]} /></mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 3]} receiveShadow material={place === 'warung' ? M.terr : M.street}><planeGeometry args={[14, 7]} /></mesh>
          {/* walls and the front opening with a rolling shutter */}
          <Box p={[0, 1.5, -2.6]} s={[4.6, 3.0, 0.15]} m={M.wall} />
          {[-2.3, 2.3].map((x) => <Box key={x} p={[x, 1.5, -1.3]} s={[0.15, 3.0, 2.6]} m={M.wall} />)}
          <Box p={[0, 2.85, 0.0]} s={[4.75, 0.3, 0.2]} m={M.wall} />
          <mesh position={[0, 2.5, 0.12]} material={M.sign}><planeGeometry args={[2.6, 0.62]} /></mesh>
          <Box p={[0, 2.65 - (0.25 + 2.3 * (1 - shutter)) / 2, 0.05]} s={[4.4, 0.25 + 2.3 * (1 - shutter), 0.03]} m={M.shutter} />
          {/* shelves full of goods on the back wall */}
          {[0.55, 1.05, 1.55, 2.05].map((y, i) => (
            <group key={y}>
              <Box p={[0, y, -2.35]} s={[4.2, 0.04, 0.38]} m={M.wood} />
              <Goods x0={-2.0} x1={2.0} y={y + 0.02} z={-2.38} seed={20 + i} mats={M.goods} />
            </group>
          ))}
          {/* hanging snack strips */}
          {[-1.6, -1.2, 1.2, 1.6].map((x, i) => (
            <mesh key={x} position={[x, 2.25, -0.25]}>
              <planeGeometry args={[0.2, 0.8]} />
              <meshStandardMaterial color={['#e0b13a', '#c8432f', '#2f78b8', '#3f9a5a'][i]} roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
          ))}
          {/* the counter, a jar row, a scale; the empty stools in front */}
          <Box p={[0, 0.5, -0.55]} s={[3.2, 1.0, 0.55]} m={M.wood} />
          {[-1.1, -0.8, -0.5].map((x, i) => (
            <mesh key={x} position={[x, 1.13, -0.55]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, 0.26, 14]} />
              <meshStandardMaterial color={['#f2c34a', '#e06a3a', '#7cc062'][i]} transparent opacity={0.85} roughness={0.2} />
            </mesh>
          ))}
          <Box p={[0.9, 1.06, -0.55]} s={[0.35, 0.12, 0.28]} m={M.metal} />
          {[[-0.9, 0.9], [0.1, 1.05], [1.0, 0.85]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.22, z]} material={i % 2 ? M.stool2 : M.stool} castShadow>
              <cylinderGeometry args={[0.18, 0.15, 0.44, 16]} />
            </mesh>
          ))}
          {/* a wall clock the empty hours pass on */}
          <mesh position={[1.5, 2.45, -2.5]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.15, 0.15, 0.03, 24]} /><meshStandardMaterial color="#f2efe6" /></mesh>
          <Box p={[1.5, 2.45, -2.47]} s={[0.012, 0.11, 0.01]} m={M.darkWood} r={[0, 0, 0.3 + frame * 0.0005]} />
          {/* sky / street beyond */}
          <mesh position={[0, 4, 10]} rotation={[0, Math.PI, 0]} material={place === 'warung' ? M.glassDay : M.glassDawn}><planeGeometry args={[40, 14]} /></mesh>
          {place === 'opening' && (
            <mesh position={[0.6, 1.6, 9.5]} rotation={[0, Math.PI, 0]}>
              <circleGeometry args={[1.0, 40]} />
              <meshBasicMaterial color="#fff0c8" toneMapped={false} fog={false} />
            </mesh>
          )}
        </group>
      )}

      {place === 'bedroom' && (
        <group>
          <ambientLight intensity={0.3} color="#8ea2c8" />
          <pointLight position={[1.25, 1.2, -1.9]} color="#ffbe7a" intensity={5} distance={6} decay={2} castShadow />
          <SpotTo p={[0.3, 2.3, -5.0]} at={[-0.6, 0.3, -0.8]} color="#9fb4dc" intensity={30} angle={0.45} distance={12} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow material={M.wood}><planeGeometry args={[6, 6]} /></mesh>
          <Box p={[-1.6, 1.4, -2.6]} s={[2.8, 2.8, 0.15]} m={M.wallBed} />
          <Box p={[2.0, 1.4, -2.6]} s={[2.2, 2.8, 0.15]} m={M.wallBed} />
          <Box p={[0.3, 0.5, -2.6]} s={[1.0, 1.0, 0.15]} m={M.wallBed} />
          <Box p={[0.3, 2.5, -2.6]} s={[1.0, 0.6, 0.15]} m={M.wallBed} />
          <mesh position={[0.3, 1.6, -2.9]} material={M.glassNight}><planeGeometry args={[1.1, 1.3]} /></mesh>
          <RainSheet x0={-0.25} x1={0.85} z={-2.75} y0={1.0} y1={2.2} n={26} opacity={0.45} />
          <Box p={[0.3, 1.6, -2.52]} s={[0.04, 1.0, 0.04]} m={M.frame} />
          <Box p={[-2.9, 1.4, -0.8]} s={[0.15, 2.8, 3.8]} m={M.wallBed} />
          {/* bed against the left wall (top of mattress 0.46) */}
          <Box p={[-1.85, 0.23, -1.4]} s={[1.0, 0.46, 2.0]} m={M.darkWood} />
          <Box p={[-1.85, 0.49, -1.4]} s={[0.95, 0.06, 1.95]} m={M.bedding} />
          <Box p={[-1.85, 0.59, -2.15]} s={[0.7, 0.14, 0.35]} m={M.bedding} />
          <Box p={[-1.85, 0.53, -0.9]} s={[0.97, 0.05, 0.9]} m={M.blanket} />
          <Box p={[-1.85, 0.6, -2.42]} s={[1.0, 0.8, 0.06]} m={M.darkWood} />
          {/* desk with books, a lamp; a calendar on the wall */}
          <Box p={[1.25, 0.72, -2.2]} s={[1.1, 0.05, 0.55]} m={M.wood} />
          {[[0.75, -2.42], [1.75, -2.42], [0.75, -1.98], [1.75, -1.98]].map(([x, z]) => <Box key={`${x}${z}`} p={[x, 0.36, z]} s={[0.05, 0.72, 0.05]} m={M.darkWood} />)}
          <Box p={[1.0, 0.8, -2.3]} s={[0.25, 0.1, 0.18]} m={M.goods[2]} />
          <Box p={[1.0, 0.88, -2.3]} s={[0.22, 0.06, 0.16]} m={M.goods[1]} />
          <mesh position={[1.55, 0.95, -2.3]} material={M.lampWarm}><coneGeometry args={[0.12, 0.18, 16]} /></mesh>
          <Box p={[-0.6, 1.8, -2.5]} s={[0.45, 0.6, 0.02]} m={M.frame} />
        </group>
      )}

      {(place === 'teras' || place === 'street') && (
        <group>
          <ambientLight intensity={place === 'teras' ? 0.4 : 0.55} color="#8ea2c8" />
          <directionalLight position={[-3, 6, 4]} intensity={place === 'street' ? 0.7 : 0.35} color="#9fb4dc" />
          <SpotTo p={[-1.0, 2.7, -1.2]} at={[-1.2, 0.3, -0.6]} color="#ffbe7a" intensity={55} angle={0.85} distance={9} shadow />
          <pointLight position={[-0.4, 1.9, 0.4]} color="#ffb070" intensity={0.9} distance={4} decay={2} />
          {/* veranda floor, the house front with door and a lit window, a bench (seat top 0.44) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, -0.6]} receiveShadow material={M.terr}><planeGeometry args={[6, 2.6]} /></mesh>
          <Box p={[0, 0.04, -0.6]} s={[6, 0.08, 2.6]} m={M.wall} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 5]} receiveShadow material={M.street}><planeGeometry args={[24, 10]} /></mesh>
          <Box p={[-1.9, 1.5, -1.9]} s={[2.2, 3.0, 0.15]} m={M.wall} />
          <Box p={[1.9, 1.5, -1.9]} s={[2.2, 3.0, 0.15]} m={M.wall} />
          <Box p={[0, 2.55, -1.9]} s={[1.6, 0.9, 0.15]} m={M.wall} />
          <Box p={[0, 1.05, -1.95]} s={[1.0, 2.1, 0.05]} m={M.darkWood} />
          <mesh position={[1.8, 1.55, -1.82]} material={M.windowWarm}><planeGeometry args={[1.0, 0.9]} /></mesh>
          <Box p={[1.8, 1.55, -1.8]} s={[0.04, 0.9, 0.04]} m={M.frame} />
          <Box p={[0, 3.05, -0.5]} s={[6.4, 0.12, 3.2]} m={M.darkWood} />
          <mesh position={[-1.0, 2.75, -1.75]} material={M.lampWarm}><sphereGeometry args={[0.1, 14, 10]} /></mesh>
          <Box p={[-1.2, 0.57, -1.55]} s={[1.6, 0.06, 0.45]} m={M.wood} />
          {[-1.9, -0.5].map((x) => <Box key={x} p={[x, 0.32, -1.55]} s={[0.06, 0.5, 0.4]} m={M.darkWood} />)}
          {[[2.5, -1.3], [-2.6, -1.3], [2.6, 0.4]].map(([x, z], i) => (
            <group key={i}>
              <mesh position={[x, 0.3, z]} material={M.pot}><cylinderGeometry args={[0.18, 0.13, 0.3, 14]} /></mesh>
              <mesh position={[x, 0.7, z]} material={M.plant} scale={[1, 1.4, 1]}><sphereGeometry args={[0.28, 12, 10]} /></mesh>
            </group>
          ))}
          {/* the low fence and the night sky after the rain */}
          {Array.from({length: 13}).map((_, i) => <Box key={'f' + i} p={[-3 + i * 0.5, 0.45, 0.75]} s={[0.05, 0.9, 0.05]} m={M.frame} />)}
          <Box p={[0, 0.85, 0.75]} s={[6.2, 0.05, 0.05]} m={M.frame} />
          <mesh position={[0, 6, -10]} material={M.glassNight}><planeGeometry args={[60, 20]} /></mesh>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box p={[side * 5.6, 2.6, -2.4]} s={[4.6, 5.2, 4]} m={M.wall2} />
              <mesh position={[side * 4.5, 1.6, -0.39]} material={M.windowWarm}><planeGeometry args={[0.8, 0.8]} /></mesh>
            </group>
          ))}
          {place === 'street' && <RainSheet x0={-4} x1={4} z={3.5} y0={0} y1={4} n={60} opacity={0.25} />}
        </group>
      )}
    </group>
  );
};
