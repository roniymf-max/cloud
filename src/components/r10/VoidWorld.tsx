import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng} from '../warung/textures';
import {Box, LightCone, Motes, Plant} from './common';
import {bubbleTexture} from './screens';
import {SET_X} from '../../scenes/r10/timeline';

const V = SET_X.void;
const BG = new THREE.Color('#04060b');

// the sentences we all send
const BUBBLES: {text: string; me: boolean; p: [number, number, number]}[] = [
  {text: 'Lain kali, ya.', me: true, p: [V + 0.62, 1.6, 0.7]},
  {text: 'Maaf, mendadak ada urusan.', me: true, p: [V - 0.75, 1.3, 0.55]},
  {text: 'Nggak jadi dulu, ya.', me: true, p: [V + 1.25, 1.05, -0.3]},
  {text: 'Besok aja, gimana?', me: true, p: [V - 1.35, 1.95, -0.6]},
  {text: 'Sori, lupa 🙏', me: true, p: [V + 0.2, 2.3, -0.9]},
  {text: 'Next time deh!', me: true, p: [V - 1.6, 0.95, 0.2]},
  {text: 'Kerjaan numpuk, Suf.', me: true, p: [V + 1.7, 1.85, -0.8]},
  {text: 'Nanti aku kabari lagi.', me: true, p: [V - 0.45, 2.55, -1.4]},
  {text: 'Ada meeting dadakan.', me: true, p: [V + 0.9, 2.4, -1.6]},
  {text: 'Kapan-kapan ya.', me: true, p: [V - 2.0, 1.55, -1.3]},
];

export const VoidWorld: React.FC<{s: number; bubbles: boolean; boxVisible: boolean; tint: 'blue' | 'violet'}> = ({s, bubbles, boxVisible, tint}) => {
  const scene = useThree((st) => st.scene);
  const camera = useThree((st) => st.camera);
  scene.fog = new THREE.Fog('#05070d', 4, 14);
  scene.background = BG;
  const target = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(() => {
    const items = BUBBLES.map((b) => {
      const t = bubbleTexture(b.text.replace(' 🙏', ''), b.me);
      const mat = new THREE.MeshBasicMaterial({map: t.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
      return {...b, mat, aspect: t.aspect};
    });
    const floorTex = canvasTex(512, 512, (g) => {
      const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, 512);
    });
    const label = canvasTex(256, 64, (g) => {
      g.fillStyle = '#f4f2ea';
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#2a3a5a';
      g.font = '700 26px Inter';
      g.fillText('ID CARD', 20, 40);
    });
    return {items, floorTex, label, r: prng(3)};
  }, []);
  const col = tint === 'blue' ? '#8fb2ff' : '#b49cff';
  const fade = Math.min(1, Math.max(0, (49.0 - s) / 0.7)); // "dan mudah dilupakan": bubbles dissolve
  const appear = (i: number) => Math.min(1, Math.max(0, (s - 42.35 - i * 0.22) / 0.35));
  return (
    <group>
      <primitive object={target} position={[V, 0.6, 0]} />
      <hemisphereLight args={['#3a4a78', '#0a0a10', 0.35]} />
      <spotLight position={[V + 0.3, 4.2, 0.8]} angle={0.42} penumbra={0.6} intensity={38} distance={9} decay={1.6} color={col} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} target={target} />
      <pointLight position={[V + 0.5, 1.3, 1.2]} intensity={0.8} distance={4} decay={2} color="#6f8cff" />
      {/* phone glow / soft key on the face */}
      <pointLight position={[V + 0.15, 0.98, 0.85]} intensity={1.6} distance={1.6} decay={2} color="#a9c4ff" />
      {/* the floor: a dark reflective disc with a soft pool of light */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[V, 0, 0]} receiveShadow>
        <circleGeometry args={[14, 48]} />
        <meshStandardMaterial color="#0b0e16" roughness={0.35} metalness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[V + 0.1, 0.003, 0.1]}>
        <planeGeometry args={[3.6, 3.6]} />
        <meshBasicMaterial map={data.floorTex} color={col} transparent opacity={0.16} depthWrite={false} toneMapped={false} />
      </mesh>
      <LightCone p={[V + 0.15, 2.1, 0.4]} r0={0.12} r1={1.45} h={4.2} color={col} strength={0.11} />
      <Motes s={s} center={[V, 1.6, 0.2]} size={[2.6, 3, 2.6]} n={220} opacity={0.5} color={col} px={6} />
      {/* a plain bench */}
      <Box p={[V + 0.25, 0.42, 0.04]} s={[1.6, 0.04, 0.34]} c="#5a5f6a" rough={0.6} />
      {[-0.65, 0.65].map((dx, i) => (
        <Box key={i} p={[V + 0.25 + dx, 0.2, 0.04]} s={[0.05, 0.4, 0.3]} c="#3a3e46" />
      ))}
      {/* his desk things in a cardboard box (laid off) */}
      {boxVisible && (
        <group position={[V + 0.62, 0.44, 0.04]} rotation={[0, -0.25, 0]}>
          <Box p={[0, 0.12, 0]} s={[0.42, 0.24, 0.3]} c="#b88b57" rough={0.95} />
          <Box p={[0, 0.245, 0.0]} s={[0.4, 0.01, 0.28]} c="#6a4a2a" shadow={false} />
          <Plant p={[-0.1, 0.18, 0.02]} scale={0.38} seed={5} />
          <mesh position={[0.1, 0.27, 0.04]} castShadow>
            <cylinderGeometry args={[0.04, 0.036, 0.1, 16]} />
            <meshStandardMaterial color="#e9e4d8" roughness={0.4} />
          </mesh>
          <Box p={[0.14, 0.24, -0.09]} s={[0.12, 0.2, 0.02]} c="#2e3440" r={[0.3, 0, 0.1]} />
          {/* lanyard and ID card draped over the edge */}
          <mesh position={[0.05, 0.2, 0.152]} rotation={[0, 0, 0.12]}>
            <planeGeometry args={[0.07, 0.1]} />
            <meshStandardMaterial map={data.label} roughness={0.5} />
          </mesh>
          <Box p={[0.04, 0.25, 0.152]} s={[0.012, 0.06, 0.004]} c="#2f6fe8" shadow={false} />
        </group>
      )}
      {/* chat bubbles */}
      {bubbles &&
        data.items.map((b, i) => {
          const a = appear(i) * fade;
          if (a <= 0) return null;
          b.mat.opacity = a * 0.95;
          const h = 0.16;
          const bob = Math.sin(s * 0.8 + i * 1.7) * 0.03;
          const drift = (1 - fade) * 0.4;
          const sc = 0.85 + 0.15 * appear(i);
          return (
            <mesh
              key={i}
              material={b.mat}
              position={[b.p[0], b.p[1] + bob + drift, b.p[2]]}
              quaternion={camera.quaternion}
              scale={[sc, sc, sc]}
            >
              <planeGeometry args={[h * b.aspect, h]} />
            </mesh>
          );
        })}
    </group>
  );
};
