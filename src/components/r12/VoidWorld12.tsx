// The gold void: a dark stage with a glowing geometric star on the floor and drifting gold dust.
// Props: a balance where books outweigh gold; three foreign manuscripts whose letters fly into an Arabic one.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng} from '../warung/textures';
import {Motes, SkyDome, V3} from '../r10/common';
import {SPINE_COLORS, manuscript, softDot} from './tex12';
import {VX} from '../../scenes/r12/layout';

export type VoidState = {
  s: number;
  tone: 'gold' | 'red' | 'blue';
  /** balance: seconds since it appears (-1 hidden) */
  scale?: number;
  /** manuscripts: 0..1 (gather, letters fly, arabic page forms) (-1 hidden) */
  ms?: number;
};

const starFloor = () =>
  canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = '#ffd38a';
    g.lineCap = 'round';
    const c = 512;
    // an eight-fold rosette: two rotated squares, nested stars, rings
    for (const [R, w] of [[470, 3], [440, 1.5], [300, 2.5], [180, 2], [90, 1.5]] as [number, number][]) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(c, c, R, 0, Math.PI * 2);
      g.stroke();
    }
    for (const R of [430, 290]) {
      for (const rot of [0, Math.PI / 4]) {
        g.lineWidth = 3;
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = rot + (k / 4) * Math.PI * 2 + Math.PI / 4;
          g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
        }
        g.closePath();
        g.stroke();
      }
    }
    g.lineWidth = 2;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 180, c + Math.sin(a) * 180);
      g.lineTo(c + Math.cos(a + Math.PI / 8) * 300, c + Math.sin(a + Math.PI / 8) * 300);
      g.lineTo(c + Math.cos(a + Math.PI / 4) * 180, c + Math.sin(a + Math.PI / 4) * 180);
      g.stroke();
    }
  });

const TONES = {
  gold: {top: '#06070d', horizon: '#2a1e10', floor: '#ffcf7a', motes: '#ffdca0', light: '#ffd08a'},
  red: {top: '#0a0303', horizon: '#3a0c06', floor: '#ff6a3a', motes: '#ff9a6a', light: '#ff8a5a'},
  blue: {top: '#03050c', horizon: '#101a34', floor: '#8ab4ff', motes: '#c8dcff', light: '#b0c8ff'},
};

export const VoidWorld12: React.FC<VoidState> = ({s, tone, scale = -1, ms = -1}) => {
  const scene = useThree((st) => st.scene);
  const T = TONES[tone];
  const M = useMemo(() => {
    const star = starFloor();
    return {
      star: new THREE.MeshBasicMaterial({map: star, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: '#ffcf7a'}),
      floor: new THREE.MeshStandardMaterial({color: '#0b0a0c', roughness: 0.25, metalness: 0.6}),
      brass: new THREE.MeshStandardMaterial({color: '#c8963c', roughness: 0.3, metalness: 0.9}),
      gold: new THREE.MeshStandardMaterial({color: '#f2c14e', roughness: 0.25, metalness: 1, emissive: '#5a3a00', emissiveIntensity: 0.4}),
      dot: softDot(),
    };
  }, []);
  scene.fog = new THREE.Fog(T.horizon, 10, 40);
  M.star.color.set(T.floor);
  M.star.opacity = 0.55 + 0.1 * Math.sin(s * 1.3);
  return (
    <group>
      <SkyDome top={T.top} horizon={T.horizon} radius={60} center={[VX, 0, 0]} />
      <hemisphereLight args={[T.light, '#000000', 0.5]} />
      <directionalLight position={[VX + 3, 8, 6]} intensity={2.2} color={T.light} />
      <pointLight position={[VX, 3.5, 1.5]} intensity={18} distance={12} decay={1.8} color={T.light} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[VX, 0, 0]} material={M.floor} receiveShadow>
        <circleGeometry args={[40, 64]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, s * 0.05]} position={[VX, 0.01, 0]} material={M.star}>
        <planeGeometry args={[9, 9]} />
      </mesh>
      <Motes s={s} center={[VX, 2.4, 0]} size={[10, 5, 8]} n={500} color={T.motes} opacity={0.75} seed={4} px={8} />
      {scale >= 0 && <Balance t={scale} mats={M} />}
      {ms >= 0 && <Manuscripts k={ms} s={s} dot={M.dot} />}
    </group>
  );
};

/** a balance: gold coins on the left pan, books on the right; it rocks, then the books go down */
const Balance: React.FC<{t: number; mats: {brass: THREE.Material; gold: THREE.Material}}> = ({t, mats}) => {
  const coins = useMemo(() => {
    const r = prng(8);
    return Array.from({length: 46}, (_, i) => {
      const ring = Math.floor(Math.sqrt(i));
      const a = r() * Math.PI * 2;
      const rr = Math.min(0.3, ring * 0.06) * r();
      return {p: [Math.cos(a) * rr, 0.02 + i * 0.006, Math.sin(a) * rr] as V3, rot: [r() * 0.4, r() * 6, r() * 0.4] as V3};
    });
  }, []);
  // the beam: settles in a rock, then tips toward the books at TIP
  const TIP = 1.05;
  const rock = Math.sin(t * 4.5) * 0.08 * Math.exp(-t * 1.2);
  const k = Math.min(1, Math.max(0, (t - TIP) / 0.45));
  const tip = -0.32 * (1 - Math.pow(1 - k, 3)) + (k >= 1 ? Math.sin((t - TIP - 0.45) * 7) * 0.025 * Math.exp(-(t - TIP - 0.45) * 2.5) : 0);
  const ang = rock + tip; // positive = left (gold) down
  const arm = 1.25;
  const top: V3 = [VX, 2.6, 0];
  const end = (side: number): V3 => [top[0] + side * Math.cos(ang) * arm, top[1] - side * Math.sin(ang) * arm, top[2]];
  const L = end(-1);
  const R = end(1);
  const panY = 1.15;
  return (
    <group>
      {/* post and base */}
      <mesh position={[VX, 1.3, 0]} material={mats.brass} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 2.6, 16]} />
      </mesh>
      <mesh position={[VX, 0.05, 0]} material={mats.brass}>
        <cylinderGeometry args={[0.45, 0.55, 0.1, 32]} />
      </mesh>
      <mesh position={[VX, 2.72, 0]} material={mats.brass}>
        <coneGeometry args={[0.07, 0.25, 12]} />
      </mesh>
      {/* beam */}
      <mesh position={top} rotation={[0, 0, -ang]} material={mats.brass} castShadow>
        <boxGeometry args={[arm * 2, 0.06, 0.06]} />
      </mesh>
      {[L, R].map((e, i) => (
        <group key={i} position={[e[0], e[1] - panY, e[2]]}>
          {/* chains */}
          {[0, 1, 2].map((c) => {
            const a = (c / 3) * Math.PI * 2;
            const bx = Math.cos(a) * 0.36;
            const bz = Math.sin(a) * 0.36;
            const len = Math.hypot(bx, panY, bz);
            return (
              <mesh key={c} position={[bx / 2, panY / 2, bz / 2]} quaternion={new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-bx, panY, -bz).normalize())} material={mats.brass}>
                <cylinderGeometry args={[0.008, 0.008, len, 4]} />
              </mesh>
            );
          })}
          <mesh material={mats.brass} castShadow>
            <cylinderGeometry args={[0.4, 0.32, 0.06, 32]} />
          </mesh>
          {i === 0 &&
            coins.map((c, q) => (
              <mesh key={q} position={c.p} rotation={c.rot} material={mats.gold}>
                <cylinderGeometry args={[0.05, 0.05, 0.008, 16]} />
              </mesh>
            ))}
          {i === 1 &&
            [0, 1, 2, 3].map((q) => (
              <mesh key={q} position={[0, 0.06 + q * 0.07, 0]} rotation={[0, q * 0.35 - 0.4, 0]} castShadow>
                <boxGeometry args={[0.42, 0.065, 0.3]} />
                <meshStandardMaterial color={SPINE_COLORS[q * 2]} roughness={0.75} />
              </mesh>
            ))}
        </group>
      ))}
    </group>
  );
};

/** three foreign codices in an arc; at k > 0.35 their letters fly to the centre, where an Arabic page forms */
const Manuscripts: React.FC<{k: number; s: number; dot: THREE.Texture}> = ({k, s, dot}) => {
  const M = useMemo(
    () => ({
      greek: new THREE.MeshStandardMaterial({map: manuscript('greek', 'ΣΤΟΙΧΕΙΑ', 3), roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.12}),
      pahlavi: new THREE.MeshStandardMaterial({map: manuscript('pahlavi', '𐭦𐭩𐭪 𐭱𐭠𐭤', 5), roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.12}),
      sanskrit: new THREE.MeshStandardMaterial({map: manuscript('sanskrit', 'सिद्धान्त', 7), roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.12}),
      arabic: new THREE.MeshStandardMaterial({map: manuscript('arabic', 'كِتَابُ الأُصُول', 9), roughness: 0.9, emissive: '#ffe0a0', emissiveIntensity: 0.25, transparent: true}),
      spark: new THREE.SpriteMaterial({map: dot, color: '#ffd38a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
    }),
    [dot]
  );
  const books: {m: THREE.Material; a: number}[] = [
    {m: M.greek, a: -0.95},
    {m: M.pahlavi, a: 0},
    {m: M.sanskrit, a: 0.95},
  ];
  const gather = Math.min(1, k / 0.35);
  const fly = Math.min(1, Math.max(0, (k - 0.3) / 0.5));
  const form = Math.min(1, Math.max(0, (k - 0.55) / 0.4));
  const center: V3 = [VX, 1.75, 0.2];
  (M.arabic as THREE.MeshStandardMaterial).opacity = form;
  const sparks = useMemo(() => {
    const r = prng(3);
    return Array.from({length: 150}, (_, i) => ({b: i % 3, u: r() - 0.5, v: r() - 0.5, d: r() * 0.5, sw: r() * 6.28}));
  }, []);
  const bookPos = (a: number): V3 => {
    const R = 2.1 - 0.5 * gather;
    return [VX + Math.sin(a) * R, 1.75 + Math.cos(a * 2) * 0.15 + Math.sin(s * 1.2 + a) * 0.04, -Math.cos(a) * R * 0.4 + 0.2];
  };
  return (
    <group>
      {books.map((b, i) => {
        const p = bookPos(b.a);
        const fade = 1 - form * 0.85;
        return (
          <group key={i} position={p} rotation={[0.1, -b.a * 0.7, 0]} scale={[fade, fade, fade]}>
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.24, 0, 0]} rotation={[0, sd * -0.12, 0]} material={b.m}>
                <planeGeometry args={[0.46, 0.64]} />
              </mesh>
            ))}
            <mesh position={[0, 0, -0.02]}>
              <boxGeometry args={[0.98, 0.68, 0.02]} />
              <meshStandardMaterial color="#5a3320" roughness={0.8} />
            </mesh>
          </group>
        );
      })}
      {fly > 0 &&
        sparks.map((sp, i) => {
          const from = bookPos(books[sp.b].a);
          const t = Math.min(1, Math.max(0, (fly - sp.d * 0.6) / 0.5));
          if (t <= 0 || t >= 1) return null;
          const e = t * t * (3 - 2 * t);
          const x = from[0] + sp.u * 0.6 + (center[0] - from[0] - sp.u * 0.6) * e;
          const y = from[1] + sp.v * 0.6 + (center[1] - from[1] - sp.v * 0.6) * e + Math.sin(t * Math.PI) * 0.5;
          const z = from[2] + (center[2] + 0.3 - from[2]) * e + Math.sin(t * Math.PI + sp.sw) * 0.2;
          const sz = 0.05 + 0.04 * Math.sin(t * Math.PI);
          return <sprite key={i} material={M.spark} position={[x, y, z]} scale={[sz, sz, 1]} />;
        })}
      {form > 0 && (
        <group position={[center[0], center[1], center[2] + 0.3]} scale={[0.6 + 0.4 * form, 0.6 + 0.4 * form, 1]}>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.3, 0, 0]} rotation={[0, sd * -0.12, 0]} material={M.arabic}>
              <planeGeometry args={[0.58, 0.8]} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
};
