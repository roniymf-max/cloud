import React, {useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {FPS} from '../../config';
import {Env} from '../d01/common';
import {AtmosphericSkyDome, VolumetricGodRay} from '../shaders/CinemaShaders';

export type ShuhaibPlace = 'makkah' | 'desert' | 'quba' | 'quba_dawn';

export interface ShuhaibModels {
  makkah: THREE.Group;
  desert: THREE.Group;
  quba: THREE.Group;
}

const prng = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
};

// Procedural warm sand & stone micro-bump texture for realistic PBR depth
const microBump = (seed: number, horizontal = false) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const r = prng(seed);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  if (horizontal) {
    for (let y = 0; y < 256; y += 3) {
      const v = Math.floor(110 + (r() - 0.5) * 44);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, 256, 2);
    }
  } else {
    for (let i = 0; i < 4200; i++) {
      const v = Math.floor(96 + r() * 68);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
    }
  }
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return tx;
};

// Procedural desert sand & sandstone ground albedo texture
const desertSandTex = (warmth = 0.0) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;
  const r = prng(1602);
  g.fillStyle = warmth > 0.5 ? '#6e583e' : '#3a3026';
  g.fillRect(0, 0, 512, 512);
  // Subtle wind-swept desert sand ripples
  for (let y = 0; y < 512; y += 6) {
    g.fillStyle = warmth > 0.5 ? 'rgba(255,220,165,0.05)' : 'rgba(180,155,125,0.045)';
    g.fillRect(0, y + Math.sin(y * 0.08) * 3, 512, 2);
  }
  for (let i = 0; i < 5500; i++) {
    const shade = warmth > 0.5 ? 110 + r() * 55 : 52 + r() * 42;
    g.fillStyle = `rgba(${shade},${shade * 0.84},${shade * 0.65},0.35)`;
    g.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3);
  }
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(8, 8);
  return tx;
};

const warmHaloTex = () => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,232,168,0.92)');
  gr.addColorStop(0.28, 'rgba(255,172,72,0.44)');
  gr.addColorStop(0.65, 'rgba(255,112,28,0.12)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

const softMistTex = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(128, 128, 8, 128, 128, 124);
  gr.addColorStop(0, 'rgba(255,244,226,0.50)');
  gr.addColorStop(0.45, 'rgba(230,222,208,0.20)');
  gr.addColorStop(1, 'rgba(210,205,195,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

const injectPbrBumps = (src: THREE.Group, woodBump: THREE.CanvasTexture, stoneBump: THREE.CanvasTexture) => {
  const g = src.clone(true);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m instanceof THREE.MeshStandardMaterial) {
          const n = (m.name || '').toLowerCase();
          if (n.includes('glow') || n.includes('flame')) {
            m.toneMapped = false;
            return;
          }
          if (n.includes('frond')) {
            m.side = THREE.DoubleSide;
          }
          if (n.includes('wood') || n.includes('cedar') || n.includes('beam') || n.includes('trunk')) {
            m.bumpMap = woodBump;
            m.bumpScale = 0.022;
          } else if (n.includes('brass')) {
            m.roughness = 0.28;
            m.metalness = 0.88;
          } else {
            m.bumpMap = stoneBump;
            m.bumpScale = 0.024;
          }
          m.needsUpdate = true;
        }
      });
    }
  });
  return g;
};

const VolumetricHaze: React.FC<{tex: THREE.CanvasTexture; color: string; opacity: number; yBase: number}> = ({tex, color, opacity, yBase}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const puffs = useMemo(() => {
    const r = prng(1609);
    return Array.from({length: 10}, (_, i) => ({
      x: -4.2 + (i / 9) * 8.4 + (r() - 0.5) * 0.9,
      y: yBase + r() * 0.75,
      z: -5.4 + r() * 4.4,
      sc: 3.4 + r() * 2.2,
      sp: 0.08 + r() * 0.09,
      ph: r() * Math.PI * 2,
    }));
  }, [yBase]);
  return (
    <group>
      {puffs.map((p, i) => (
        <sprite key={`hz-${i}`} position={[p.x + Math.sin(t * p.sp + p.ph) * 0.55, p.y, p.z]} scale={[p.sc * 1.45, p.sc * 0.65, 1]}>
          <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
};

// ==============================================================================
// SET 1: MAKKAH MERCHANT COURTYARD AT NIGHT (Act 1 — Dry Stone Courtyard, Oil Lamp Halation)
// ==============================================================================
const MakkahHouseSet: React.FC<{model: THREE.Group; woodBump: THREE.CanvasTexture; stoneBump: THREE.CanvasTexture; mistTex: THREE.CanvasTexture}> = ({model, woodBump, stoneBump, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.93 + 0.07 * Math.sin(t * 9.5) * Math.sin(t * 4.2);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, stoneBump), [model, woodBump, stoneBump]);

  return (
    <group>
      <Env intensity={0.22} />
      <AtmosphericSkyDome dawn={0.04} />
      <fog attach="fog" args={['#0d1422', 9, 28]} />

      <primitive object={clone} />

      <VolumetricHaze tex={mistTex} color="#8ba2c4" opacity={0.11} yBase={0.85} />

      {/* Warm glowing brass oil lamp on stone pedestal (x=1.18, y=1.18, z=-2.45) */}
      <sprite position={[1.18, 1.18, -2.45]} scale={[1.18 * flick, 1.18 * flick, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.62 * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[1.18, 1.24, -2.35]} color="#ffa238" intensity={6.4 * flick} distance={10.5} decay={1.8} castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />

      {/* Cool moonlight teal rim separating Shuhaib's silhouette from warm stone walls */}
      <directionalLight position={[-4.5, 5.2, 3.2]} intensity={1.15} color="#7298d4" />
      <hemisphereLight args={['#4c6c9c', '#221a14', 0.42]} />
      <ambientLight intensity={0.18} color="#343d52" />
    </group>
  );
};

// ==============================================================================
// SET 2: ROCKY HIJAZ MOUNTAIN PASS AT NIGHT (Acts 2-3 — Dry Desert Sand, Dramatic Moon Rim)
// ==============================================================================
const DesertPassSet: React.FC<{model: THREE.Group; woodBump: THREE.CanvasTexture; stoneBump: THREE.CanvasTexture; mistTex: THREE.CanvasTexture}> = ({model, woodBump, stoneBump, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const sandMap = useMemo(() => desertSandTex(0.0), []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, stoneBump), [model, woodBump, stoneBump]);

  // Blowing night desert dust specks catching moonlight
  const dust = useMemo(() => {
    const r = prng(1612);
    return Array.from({length: 48}, () => ({
      x: -3.2 + r() * 6.4,
      y: 0.25 + r() * 2.8,
      z: -4.5 + r() * 5.0,
      s: 0.005 + r() * 0.005,
      sp: 0.65 + r() * 0.55,
      ph: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.24} />
      <AtmosphericSkyDome dawn={0.08} />
      <fog attach="fog" args={['#101828', 8, 28]} />

      {/* Dry rocky desert trail ground (ZERO artificial mirror!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial map={sandMap} bumpMap={stoneBump} bumpScale={0.032} roughness={0.92} />
      </mesh>

      <primitive object={clone} />

      {/* Drifting cold desert canyon dust & mist */}
      <VolumetricHaze tex={mistTex} color="#96aec8" opacity={0.14} yBase={0.65} />

      {dust.map((d, i) => (
        <mesh key={`du-${i}`} position={[((d.x + t * d.sp) % 6.4) - 3.2, d.y + Math.sin(t * 1.4 + d.ph) * 0.08, d.z]}>
          <sphereGeometry args={[d.s, 5, 5]} />
          <meshBasicMaterial color="#d8c8a8" transparent opacity={0.44} toneMapped={false} />
        </mesh>
      ))}

      {/* Subtle warm torch-like amber bounce from off-camera Quraisy pursuers on left + strong silver-teal moon rim */}
      <pointLight position={[-3.2, 1.85, 1.4]} color="#ff8e36" intensity={4.2} distance={10.0} decay={1.85} />
      <directionalLight position={[4.8, 5.5, -4.2]} intensity={1.85} color="#8ab2e6" castShadow />
      <hemisphereLight args={['#5c7eb0', '#241c15', 0.44]} />
      <ambientLight intensity={0.20} color="#3a455a" />
    </group>
  );
};

// ==============================================================================
// SET 3: QUBA / OUTSKIRTS OF MADINAH AT GOLDEN DAWN (Acts 4-5 — Natural Oasis Stream Reflection!)
// ==============================================================================
const MadinahQubaSet: React.FC<{model: THREE.Group; dawn: number; woodBump: THREE.CanvasTexture; stoneBump: THREE.CanvasTexture; mistTex: THREE.CanvasTexture}> = ({model, dawn, woodBump, stoneBump, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const sandMap = useMemo(() => desertSandTex(1.0), []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, stoneBump), [model, woodBump, stoneBump]);

  const motes = useMemo(() => {
    const r = prng(1615);
    return Array.from({length: 42}, () => ({
      x: -2.6 + r() * 5.6,
      y: 0.6 + r() * 3.0,
      z: -4.2 + r() * 3.8,
      s: 0.0045 + r() * 0.005,
      p: r() * Math.PI * 2,
    }));
  }, []);

  const oasisWater = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(1.64, 6.1), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b6068,
    });
    r.rotation.x = -Math.PI / 2;
    r.position.set(-1.53, 0.03, -1.2);
    return r;
  }, []);

  return (
    <group>
      <Env intensity={0.28 + 0.18 * dawn} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={['#6c533c', 11, 34]} />

      {/* Warm dry earthen Quba walkway (ZERO artificial floor mirror!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial map={sandMap} bumpMap={stoneBump} bumpScale={0.028} roughness={0.86} />
      </mesh>

      {/* NATURAL OASIS WATER STREAM (x = -1.53, z = -1.2) — Planar reflection ONLY on real water! */}
      <primitive object={oasisWater} />

      <primitive object={clone} />

      {/* Gentle golden sunrise valley haze */}
      <VolumetricHaze tex={mistTex} color="#ffcf88" opacity={0.07 * dawn} yBase={0.85} />

      {/* Balanced Golden-Hour GLSL Volumetric God-Rays through the Madinah date palms! */}
      {dawn > 0.35 && (
        <>
          <VolumetricGodRay position={[-1.6, 3.2, -3.8]} rotation={[0.18, 0.14, -0.34]} size={[1.8, 7.6]} opacity={0.13 * dawn} />
          <VolumetricGodRay position={[0.45, 3.3, -3.4]} rotation={[0.18, 0.10, -0.32]} size={[2.1, 7.8]} opacity={0.16 * dawn} />
          <VolumetricGodRay position={[2.35, 3.1, -3.6]} rotation={[0.16, 0.08, -0.30]} size={[1.8, 7.4]} opacity={0.13 * dawn} />
        </>
      )}

      {/* Golden morning light motes */}
      {motes.map((m, i) => (
        <mesh key={`mt-${i}`} position={[m.x + Math.sin(t * 0.45 + m.p) * 0.12, m.y + Math.cos(t * 0.35 + m.p) * 0.08, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe8a8" transparent opacity={0.40 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* Balanced Kodak Vision3 Golden-Hour Back-Rim + Warm Key + Soft Teal Shadow Fill */}
      <hemisphereLight args={['#f6c484', '#262428', 0.40 + 0.24 * dawn]} />
      <ambientLight intensity={0.20 + 0.06 * dawn} color="#645c54" />
      <directionalLight position={[5.2, 3.0 + 2.0 * dawn, -5.5]} intensity={1.0 + 1.65 * dawn} color="#ffa844" castShadow />
      <directionalLight position={[-2.4, 2.4, 3.4]} intensity={0.50 + 0.20 * dawn} color="#b8cce6" />
    </group>
  );
};

export const ShuhaibSet: React.FC<{place: ShuhaibPlace; dawn: number; models: ShuhaibModels}> = ({place, dawn, models}) => {
  const woodBump = useMemo(() => {
    const tx = microBump(1605, true);
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const stoneBump = useMemo(() => {
    const tx = microBump(1606, false);
    tx.repeat.set(4, 4);
    return tx;
  }, []);
  const mistTex = useMemo(() => softMistTex(), []);

  if (place === 'makkah') return <MakkahHouseSet model={models.makkah} woodBump={woodBump} stoneBump={stoneBump} mistTex={mistTex} />;
  if (place === 'desert') return <DesertPassSet model={models.desert} woodBump={woodBump} stoneBump={stoneBump} mistTex={mistTex} />;
  return <MadinahQubaSet model={models.quba} dawn={place === 'quba_dawn' ? Math.max(0.75, dawn) : dawn} woodBump={woodBump} stoneBump={stoneBump} mistTex={mistTex} />;
};
