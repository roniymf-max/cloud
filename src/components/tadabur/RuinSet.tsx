import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {canvasTex, prng} from '../warung/textures';
import {softSprite} from '../d01/common';

/**
 * Pak Rahman's building-supply shop after the fire, one set seen three ways:
 *  exterior — night, from the wet street, smoke and embers still rising
 *  interior — night, inside the ruin, moonlight through the empty window
 *  dawn     — first light behind the shop, sun through the window and the broken roof
 * Coordinates: floor y = 0; shop back wall z = -3, open front at z = -0.6, street toward +z.
 */
export type RuinMode = 'exterior' | 'interior' | 'dawn';
type V3 = [number, number, number];

// ---------- textures ----------
const brickTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(11);
    g.fillStyle = '#5a3e32';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 24) {
      const off = (y / 24) % 2 ? 32 : 0;
      for (let x = -64; x < 512; x += 64) {
        const v = 0.7 + r() * 0.45;
        g.fillStyle = `rgb(${Math.round(112 * v)},${Math.round(72 * v)},${Math.round(56 * v)})`;
        g.fillRect(x + off + 2, y + 2, 60, 20);
      }
    }
    // soot: heaviest at the top where the flames licked
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, 'rgba(6,5,4,0.96)');
    grd.addColorStop(0.5, 'rgba(10,8,7,0.72)');
    grd.addColorStop(1, 'rgba(18,14,12,0.3)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 36; i++) {
      const x = r() * 512, w = 20 + r() * 70, h = 160 + r() * 320;
      const gg = g.createLinearGradient(0, 512 - h, 0, 512);
      gg.addColorStop(0, 'rgba(0,0,0,0)');
      gg.addColorStop(1, 'rgba(0,0,0,0.55)');
      g.fillStyle = gg;
      g.fillRect(x, 512 - h, w, h);
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = r() < 0.55 ? `rgba(0,0,0,${0.1 + r() * 0.25})` : `rgba(255,235,210,${0.03 + r() * 0.05})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
    }
  });

const ashTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(5);
    g.fillStyle = '#3b3631';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7000; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${0.15 + r() * 0.35})` : `rgba(210,200,190,${0.05 + r() * 0.12})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
    }
    for (let i = 0; i < 28; i++) {
      g.fillStyle = `rgba(4,4,4,${0.25 + r() * 0.35})`;
      g.beginPath();
      g.ellipse(r() * 512, r() * 512, 10 + r() * 50, 6 + r() * 30, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

const signTex = () =>
  canvasTex(512, 160, (g) => {
    const r = prng(3);
    g.fillStyle = '#e6dcc6';
    g.fillRect(0, 0, 512, 160);
    g.fillStyle = '#1f4f86';
    g.fillRect(0, 0, 512, 20);
    g.fillRect(0, 140, 512, 20);
    g.fillStyle = '#1d3a62';
    g.textAlign = 'center';
    g.font = 'bold 42px sans-serif';
    g.fillText('TOKO BANGUNAN', 256, 72);
    g.font = 'bold 56px sans-serif';
    g.fillText('RAHMAN', 256, 128);
    // burned from the right edge, blistered paint
    const grd = g.createLinearGradient(512, 0, 170, 0);
    grd.addColorStop(0, 'rgba(4,3,2,1)');
    grd.addColorStop(0.45, 'rgba(14,9,5,0.85)');
    grd.addColorStop(1, 'rgba(30,20,10,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 160);
    for (let i = 0; i < 1000; i++) {
      g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`;
      g.fillRect(230 + r() * 282, r() * 160, 2 + r() * 6, 2 + r() * 6);
    }
  });

const skyTex = (stops: [number, string][]) =>
  canvasTex(16, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([o, c]) => grd.addColorStop(o, c));
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 256);
  });

// ---------- helpers ----------
/** a spot light aimed at a world point (its target is added to the scene) */
const SpotTo: React.FC<{p: V3; at: V3; color: string; intensity: number; angle: number; distance: number; shadow?: boolean}> = ({p, at, color, intensity, angle, distance, shadow}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={at} />
      <spotLight
        position={p}
        target={target}
        color={color}
        intensity={intensity}
        angle={angle}
        penumbra={0.6}
        distance={distance}
        decay={1.6}
        castShadow={shadow}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
    </>
  );
};

/** a soft additive volume of light from a to b (god ray through the window) */
const Shaft: React.FC<{a: V3; b: V3; r0: number; r1: number; color: string; opacity: number}> = ({a, b, r0, r1, color, opacity}) => {
  const {pos, quat, len} = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize());
    return {pos: A.clone().add(B).multiplyScalar(0.5), quat: q, len: d.length()};
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[r0, r1, len, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  );
};

// ---------- atmosphere ----------
const Atmos: React.FC<{mode: RuinMode; soft: THREE.Texture}> = ({mode, soft}) => {
  const frame = useCurrentFrame();
  const s = frame / 30;
  const seeds = useMemo(() => {
    const r = prng(91);
    return Array.from({length: 120}, () => [r(), r(), r(), r()]);
  }, []);
  const smokeN = mode === 'exterior' ? 16 : mode === 'interior' ? 9 : 6;
  const emberN = mode === 'exterior' ? 46 : mode === 'interior' ? 26 : 8;
  const dustN = mode === 'exterior' ? 0 : 60;
  const smokeCol = mode === 'dawn' ? '#d8b49c' : mode === 'interior' ? '#3c3c44' : '#50505a';
  return (
    <group>
      {Array.from({length: smokeN}).map((_, i) => {
        const [a, b, c, d] = seeds[i];
        const t = ((s / 9 + a) % 1);
        const x = (b - 0.5) * 3.4 + Math.sin(t * 3 + d * 9) * 0.5;
        const z = -2.6 + c * 2.0;
        const sc = 0.9 + t * 3.0;
        const op = Math.sin(Math.PI * t) * (mode === 'dawn' ? 0.12 : 0.24);
        return (
          <sprite key={'s' + i} position={[x, 0.6 + t * 5.2, z]} scale={[sc, sc, 1]}>
            <spriteMaterial map={soft} color={smokeCol} transparent opacity={op} depthWrite={false} />
          </sprite>
        );
      })}
      {Array.from({length: emberN}).map((_, i) => {
        const [a, b, c, d] = seeds[20 + i];
        const t = ((s / 4.5 + a) % 1);
        const x = (b - 0.5) * 3.6 + Math.sin(t * 6 + d * 20) * 0.25;
        const z = -2.7 + c * 2.2;
        const flick = 0.55 + 0.45 * Math.sin(frame * 0.7 + d * 40);
        const sc = 0.035 + 0.02 * d;
        return (
          <sprite key={'e' + i} position={[x, 0.15 + t * 3.6, z]} scale={[sc, sc, 1]}>
            <spriteMaterial map={soft} color="#ff8a3a" transparent opacity={flick * (1 - t)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
      {Array.from({length: dustN}).map((_, i) => {
        const [a, b, c, d] = seeds[60 + (i % 60)];
        // motes drifting inside the window light
        const k = (a + s * 0.01 * (0.5 + d)) % 1;
        const x = -1.1 + (0.9 - -1.1) * k + (b - 0.5) * 0.5 + Math.sin(s * 0.3 + d * 7) * 0.05;
        const y = 2.0 - 1.9 * k + (c - 0.5) * 0.4;
        const z = -3.0 + 1.8 * k + (d - 0.5) * 0.4;
        const sc = 0.012 + 0.01 * c;
        return (
          <sprite key={'d' + i} position={[x, y, z]} scale={[sc, sc, 1]}>
            <spriteMaterial map={soft} color={mode === 'dawn' ? '#ffe2b8' : '#dfe8ff'} transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------- the set ----------
export const RuinSet: React.FC<{mode: RuinMode}> = ({mode}) => {
  const ext = mode === 'exterior';
  const inside = mode === 'interior';
  const dawn = mode === 'dawn';
  const tex = useMemo(() => {
    const brick = brickTex();
    brick.wrapS = brick.wrapT = THREE.RepeatWrapping;
    brick.repeat.set(2, 1.3);
    const ash = ashTex();
    ash.wrapS = ash.wrapT = THREE.RepeatWrapping;
    ash.repeat.set(3, 2);
    return {
      brick, ash, sign: signTex(), soft: softSprite(1, 0.35),
      night: skyTex([[0, '#03050a'], [0.6, '#0c1220'], [1, '#1b2434']]),
      dawn: skyTex([[0, '#4f4a78'], [0.45, '#c9876f'], [0.8, '#ffc48a'], [1, '#ffe0aa']]),
    };
  }, []);
  const M = useMemo(() => ({
    brick: new THREE.MeshStandardMaterial({map: tex.brick, roughness: 0.95}),
    charred: new THREE.MeshStandardMaterial({color: '#141110', roughness: 0.82}),
    wood: new THREE.MeshStandardMaterial({color: '#221a14', roughness: 0.9}),
    ash: new THREE.MeshStandardMaterial({map: tex.ash, roughness: 0.92}),
    street: new THREE.MeshPhysicalMaterial({color: '#1a1d22', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12}),
    puddle: new THREE.MeshPhysicalMaterial({color: '#0c0e11', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03}),
    rust: new THREE.MeshStandardMaterial({color: '#4c3526', roughness: 0.75, metalness: 0.45, side: THREE.DoubleSide}),
    tin: new THREE.MeshStandardMaterial({color: '#3a3836', roughness: 0.55, metalness: 0.6}),
    sack: new THREE.MeshStandardMaterial({color: '#2b2621', roughness: 1}),
    lamp: new THREE.MeshStandardMaterial({color: '#2a2d31', roughness: 0.5, metalness: 0.6}),
    neighbour: new THREE.MeshStandardMaterial({color: '#2c2a2a', roughness: 0.95}),
  }), [tex]);
  const rubble = useMemo(() => {
    const r = prng(77);
    // keep the patch around the pot and the low close-up camera clear
    return Array.from({length: 80}, () => ({x: (r() - 0.5) * 4.8, z: -0.75 - r() * 2.1, s: 0.07 + r() * 0.2, ry: r() * 3, rx: r() * 0.7, brick: r() < 0.55}))
      .filter((b) => Math.hypot(b.x + 0.4, b.z + 1.35) > 0.6 && Math.hypot(b.x - 0.2, b.z + 1.15) > 0.45);
  }, []);
  const lit = useMemo(() => {
    const r = prng(13);
    return Array.from({length: 10}, () => r() < 0.4);
  }, []);
  const sky = ext || inside ? tex.night : tex.dawn;
  const bg = dawn ? '#e4a47c' : '#070a12';

  // the burned back wall around a window hole (x -1.7..-0.5, y 1.0..2.2) and a door hole (x 0.7..1.6, y 0..2.1)
  const back: [V3, V3][] = [
    [[-2.2, 1.5, -3.0], [1.0, 3.0, 0.25]],
    [[-1.1, 0.5, -3.0], [1.2, 1.0, 0.25]],
    [[-1.1, 2.45, -3.0], [1.2, 0.5, 0.25]],
    [[0.1, 1.5, -3.0], [1.2, 3.0, 0.25]],
    [[1.15, 2.5, -3.0], [0.9, 0.8, 0.25]],
    [[2.15, 1.3, -3.0], [1.1, 2.6, 0.25]],
  ];
  return (
    <group>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[dawn ? '#e0a27c' : '#0a0d16', dawn ? 8 : 6, dawn ? 34 : 22]} />
      {/* sky behind everything */}
      <mesh position={[0, 7, -14]}>
        <planeGeometry args={[60, 26]} />
        <meshBasicMaterial map={sky} toneMapped={false} fog={false} />
      </mesh>

      {/* --- lights --- */}
      <ambientLight intensity={dawn ? 0.45 : ext ? 0.48 : 0.34} color={dawn ? '#ffd6b0' : '#8a9ab8'} />
      {ext && <SpotTo p={[2.75, 4.9, 1.4]} at={[0.2, 0, -0.8]} color="#ffb36b" intensity={70} angle={0.75} distance={14} shadow />}
      {ext && <pointLight position={[-0.4, 0.6, -1.6]} color="#ff7a32" intensity={2.4} distance={4} decay={2} />}
      {inside && <SpotTo p={[-1.1, 2.6, -5.0]} at={[0.3, 0, -1.2]} color="#a9c1ea" intensity={60} angle={0.42} distance={12} shadow />}
      {inside && <pointLight position={[1.2, 1.6, 0.4]} color="#ffad66" intensity={3} distance={5} decay={2} />}
      {inside && <Shaft a={[-1.1, 1.7, -3.0]} b={[0.25, 0.0, -1.2]} r0={0.42} r1={0.85} color="#a9c1ea" opacity={0.07} />}
      {dawn && <SpotTo p={[-1.1, 2.2, -9.0]} at={[0.0, 0, 0.6]} color="#ffb070" intensity={160} angle={0.5} distance={22} shadow />}
      {dawn && <directionalLight position={[0.4, 6, -6]} intensity={1.3} color="#ffc08a" />}
      {dawn && <Shaft a={[-1.1, 1.65, -3.0]} b={[0.1, 0.0, 0.2]} r0={0.45} r1={1.05} color="#ffbd7a" opacity={0.1} />}
      {dawn && <Shaft a={[0.4, 3.0, -2.2]} b={[0.6, 0.0, -0.6]} r0={0.25} r1={0.55} color="#ffc98a" opacity={0.08} />}
      {/* rim from behind: separates the figures from the dark set */}
      <directionalLight position={[0.5, 2.5, -4]} intensity={dawn ? 0.6 : 1.3} color={dawn ? '#ffd2a0' : '#ffb070'} />

      {/* the sun, low behind the window */}
      {dawn && (
        <mesh position={[-1.1, 1.75, -12]}>
          <circleGeometry args={[1.25, 48]} />
          <meshBasicMaterial color="#fff0c8" toneMapped={false} fog={false} />
        </mesh>
      )}

      {/* --- ground: wet street outside, ash inside --- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]} receiveShadow material={M.street}>
        <planeGeometry args={[24, 12]} />
      </mesh>
      {[[1.8, 1.6, 0.9], [-1.2, 2.4, 0.7], [0.4, 3.6, 1.1], [2.6, 3.2, 0.5]].map(([x, z, r], i) => (
        <mesh key={'p' + i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, z]} material={M.puddle}>
          <circleGeometry args={[r, 28]} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, -1.8]} receiveShadow material={M.ash}>
        <planeGeometry args={[5.4, 2.6]} />
      </mesh>

      {/* --- walls --- */}
      {back.map(([p, sz], i) => (
        <mesh key={'b' + i} position={p} castShadow receiveShadow material={M.brick}>
          <boxGeometry args={sz} />
        </mesh>
      ))}
      <mesh position={[-2.7, 1.5, -1.8]} castShadow receiveShadow material={M.brick}>
        <boxGeometry args={[0.25, 3.0, 2.4]} />
      </mesh>
      <mesh position={[2.7, 0.95, -1.8]} castShadow receiveShadow material={M.brick}>
        <boxGeometry args={[0.25, 1.9, 2.4]} />
      </mesh>
      <mesh position={[2.7, 2.1, -2.5]} castShadow material={M.brick}>
        <boxGeometry args={[0.25, 0.5, 1.0]} />
      </mesh>
      {/* front pillars and the charred lintel, sagging */}
      <mesh position={[-2.35, 1.5, -0.6]} castShadow receiveShadow material={M.brick}>
        <boxGeometry args={[0.75, 3.0, 0.3]} />
      </mesh>
      <mesh position={[2.35, 1.4, -0.6]} castShadow receiveShadow material={M.brick}>
        <boxGeometry args={[0.75, 2.8, 0.3]} />
      </mesh>
      <mesh position={[0, 2.78, -0.6]} rotation={[0, 0, -0.04]} castShadow material={M.charred}>
        <boxGeometry args={[5.2, 0.22, 0.28]} />
      </mesh>

      {/* --- the roof: rafters left standing, some fallen, a sheet of corrugated iron down --- */}
      {[-2.0, -1.0, 0.0, 1.0, 2.0].map((x, i) => (
        <mesh key={'r' + i} position={[x, 3.05, -1.8]} rotation={[0, 0, 0]} castShadow material={M.wood}>
          <boxGeometry args={[0.12, 0.16, i === 2 ? 1.4 : 2.6]} />
        </mesh>
      ))}
      <mesh position={[0.9, 1.5, -2.0]} rotation={[0.9, 0.3, 0.35]} castShadow material={M.charred}>
        <boxGeometry args={[0.14, 0.18, 3.2]} />
      </mesh>
      <mesh position={[-1.4, 0.9, -1.3]} rotation={[0.45, -0.6, 0.2]} castShadow material={M.charred}>
        <boxGeometry args={[0.12, 0.15, 2.6]} />
      </mesh>
      <mesh position={[1.6, 0.6, -1.4]} rotation={[-0.35, 0.5, 0.55]} castShadow material={M.rust}>
        <boxGeometry args={[1.6, 0.02, 1.1]} />
      </mesh>
      <mesh position={[-0.6, 0.25, -2.4]} rotation={[-0.15, 0.2, -0.12]} castShadow material={M.rust}>
        <boxGeometry args={[1.3, 0.02, 0.9]} />
      </mesh>

      {/* --- shelves along the left wall, scorched; tins and sacks --- */}
      {[-2.45].map((x) => (
        <group key="shelf">
          {[-2.6, -1.4].map((z) => (
            <mesh key={'sp' + z} position={[x, 1.1, z]} castShadow material={M.wood}>
              <boxGeometry args={[0.07, 2.2, 0.07]} />
            </mesh>
          ))}
          {[0.5, 1.15, 1.8].map((y, i) => (
            <mesh key={'pl' + y} position={[x + 0.05, y, -2.0]} rotation={[0, 0, i === 1 ? 0.25 : 0]} castShadow material={M.wood}>
              <boxGeometry args={[0.35, 0.04, 1.3]} />
            </mesh>
          ))}
          {[[-2.5, -2.4], [-2.35, -2.15], [-2.4, -1.75], [-2.3, -1.55]].map(([sx, sz], i) => (
            <mesh key={'tin' + i} position={[sx, 0.62, sz]} castShadow material={M.tin}>
              <cylinderGeometry args={[0.08, 0.08, 0.2, 12]} />
            </mesh>
          ))}
        </group>
      ))}
      {[[-1.9, 0.18, -0.95], [-1.6, 0.16, -1.15], [2.15, 0.2, -2.3]].map(([x, y, z], i) => (
        <mesh key={'sack' + i} position={[x, y, z]} scale={[1, 0.7, 0.85]} castShadow material={M.sack}>
          <sphereGeometry args={[0.26, 14, 10]} />
        </mesh>
      ))}

      {/* --- rubble: brick bats and charcoal --- */}
      {rubble.map((b, i) => (
        <mesh key={'rb' + i} position={[b.x, b.s * 0.4, b.z]} rotation={[b.rx, b.ry, 0]} castShadow receiveShadow material={b.brick ? M.brick : M.charred}>
          <boxGeometry args={[b.s * 1.6, b.s * 0.7, b.s]} />
        </mesh>
      ))}

      {/* the charred cooking pot (what Pak Rahman kneels over) */}
      <mesh position={[-0.25, 0.14, -1.62]} castShadow material={M.tin}>
        <cylinderGeometry args={[0.2, 0.16, 0.26, 18]} />
      </mesh>

      {/* the fallen shop sign on the pavement */}
      <mesh position={[1.35, 0.32, 0.6]} rotation={[-1.05, -0.35, 0.06]} castShadow>
        <planeGeometry args={[1.6, 0.5]} />
        <meshStandardMaterial map={tex.sign} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>

      {/* a green shoot in the ash, catching the first light */}
      {dawn && (
        <group position={[0.35, 0, 0.45]}>
          <mesh position={[0, 0.07, 0]} rotation={[0, 0, 0.12]}>
            <cylinderGeometry args={[0.006, 0.01, 0.14, 6]} />
            <meshStandardMaterial color="#5f9a4c" />
          </mesh>
          {[[0.03, 0.13, 0.5], [-0.03, 0.11, -0.6]].map(([x, y, rz], i) => (
            <mesh key={'leaf' + i} position={[x, y, 0]} rotation={[0, 0, rz]} scale={[1, 0.45, 0.2]}>
              <sphereGeometry args={[0.04, 10, 8]} />
              <meshStandardMaterial color="#7cc062" emissive="#2f5f22" emissiveIntensity={0.35} />
            </mesh>
          ))}
        </group>
      )}

      {/* --- street furniture and the neighbours --- */}
      <group position={[2.75, 0, 1.4]}>
        <mesh position={[0, 2.5, 0]} castShadow material={M.lamp}>
          <cylinderGeometry args={[0.06, 0.09, 5.0, 10]} />
        </mesh>
        <mesh position={[0, 4.95, 0]} material={M.lamp}>
          <boxGeometry args={[0.36, 0.1, 0.26]} />
        </mesh>
        <mesh position={[0, 4.88, 0]}>
          <boxGeometry args={[0.3, 0.03, 0.2]} />
          <meshStandardMaterial color="#ffcf9a" emissive="#ffb36b" emissiveIntensity={ext ? 3 : 0.4} toneMapped={false} />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={'n' + side}>
          <mesh position={[side * 5.4, 3.2, -2.2]} castShadow receiveShadow material={M.neighbour}>
            <boxGeometry args={[5.0, 6.4, 4.4]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={'w' + k} position={[side * (3.5 + (k % 3) * 1.1), 1.6 + Math.floor(k / 3) * 2.1, 0.012]}>
              <planeGeometry args={[0.6, 0.9]} />
              <meshStandardMaterial color={lit[k + (side > 0 ? 5 : 0)] && !dawn ? '#ffcf8a' : '#141821'} emissive={lit[k + (side > 0 ? 5 : 0)] && !dawn ? '#ffb46a' : '#000000'} emissiveIntensity={0.9} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      <Atmos mode={mode} soft={tex.soft} />
    </group>
  );
};
