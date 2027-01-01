import React, {useEffect, useMemo, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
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

export interface PbrSet {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
}

export type PbrBank = Record<'desert_sand' | 'makkah_stone' | 'cliff_rock' | 'quba_clay' | 'cedar_wood' | 'courtyard_tile', PbrSet>;

const PBR_KEYS = ['desert_sand', 'makkah_stone', 'cliff_rock', 'quba_clay', 'cedar_wood', 'courtyard_tile'] as const;

let pbrCache: Promise<PbrBank> | null = null;
const loadTex = (url: string, isColor: boolean) =>
  new Promise<THREE.Texture>((resolve, reject) => {
    new THREE.TextureLoader().load(
      staticFile(url),
      (tx) => {
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
        if (isColor) tx.colorSpace = THREE.SRGBColorSpace;
        tx.needsUpdate = true;
        resolve(tx);
      },
      undefined,
      reject
    );
  });

const loadPbrBank = (): Promise<PbrBank> => {
  if (!pbrCache) {
    pbrCache = Promise.all(
      PBR_KEYS.map(async (k) => {
        const [diff, nor, rough] = await Promise.all([
          loadTex(`textures/pbr/${k}_diff.jpg`, true),
          loadTex(`textures/pbr/${k}_nor.jpg`, false),
          loadTex(`textures/pbr/${k}_rough.jpg`, false),
        ]);
        return [k, {diff, nor, rough}] as const;
      })
    ).then((entries) => Object.fromEntries(entries) as PbrBank);
  }
  return pbrCache;
};

/** Preload all 18 real Poly Haven CC0 photographic PBR textures outside <ThreeCanvas> with delayRender. */
export const useShuhaibPbr = () => {
  const [bank, setBank] = useState<PbrBank | null>(null);
  const [handle] = useState(() => delayRender('Loading Poly Haven CC0 PBR textures'));
  useEffect(() => {
    loadPbrBank()
      .then((b) => {
        setBank(b);
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return bank;
};

const prng = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
};

const warmHaloTex = (inner = 'rgba(255,235,175,0.95)', mid = 'rgba(255,160,56,0.48)', outer = 'rgba(255,90,18,0.12)') => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.28, mid);
  gr.addColorStop(0.65, outer);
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
  gr.addColorStop(0, 'rgba(255,244,226,0.52)');
  gr.addColorStop(0.45, 'rgba(230,222,208,0.22)');
  gr.addColorStop(1, 'rgba(210,205,195,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

const waterShimmerTex = () => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(0,0,0,0)';
  g.fillRect(0, 0, 256, 256);
  const r = prng(1688);
  for (let i = 0; i < 95; i++) {
    const x = r() * 256;
    const y = r() * 256;
    const w = 18 + r() * 44;
    const h = 2 + r() * 3.5;
    g.fillStyle = `rgba(255,240,205,${0.08 + r() * 0.14})`;
    g.fillRect(x, y, w, h);
  }
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(1.5, 4.5);
  return tx;
};

const applyPolyHavenPbr = (src: THREE.Group, pbr: PbrBank) => {
  const g = src.clone(true);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((orig) => {
        if (orig instanceof THREE.MeshStandardMaterial) {
          const m = orig.clone();
          const n = (m.name || '').toLowerCase();
          if (n.includes('glow') || n.includes('flame')) {
            m.toneMapped = false;
            o.material = m;
            return;
          }
          if (n.includes('frond')) {
            m.side = THREE.DoubleSide;
          }
          const bind = (set: PbrSet, norScale = 1.0, roughScale = 0.92) => {
            m.map = set.diff;
            m.normalMap = set.nor;
            m.normalScale = new THREE.Vector2(norScale, norScale);
            m.roughnessMap = set.rough;
            m.roughness = roughScale;
          };
          if (n.includes('makkahstone')) {
            bind(pbr.makkah_stone, 1.15, 0.95);
          } else if (n.includes('courtyardtile')) {
            bind(pbr.courtyard_tile, 0.95, 0.88);
          } else if (n.includes('cedarwood')) {
            bind(pbr.cedar_wood, 1.05, 0.86);
          } else if (n.includes('cliffrock')) {
            bind(pbr.cliff_rock, 1.35, 0.96);
          } else if (n.includes('qubaclay')) {
            bind(pbr.quba_clay, 1.0, 0.94);
          } else if (n.includes('golddinar')) {
            m.roughness = 0.16;
            m.metalness = 0.96;
            m.emissive = new THREE.Color('#6a4808');
            m.emissiveIntensity = 0.35;
          } else if (n.includes('brass')) {
            m.roughness = 0.24;
            m.metalness = 0.92;
          } else if (n.includes('iron')) {
            m.roughness = 0.28;
            m.metalness = 0.92;
          }
          m.needsUpdate = true;
          o.material = m;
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
      sp: 0.12 + r() * 0.12,
      ph: r() * Math.PI * 2,
    }));
  }, [yBase]);
  return (
    <group>
      {puffs.map((p, i) => (
        <sprite key={`hz-${i}`} position={[p.x + Math.sin(t * p.sp + p.ph) * 0.65, p.y, p.z]} scale={[p.sc * 1.45, p.sc * 0.65, 1]}>
          <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
};

/** Living blazing wooden torch with flickering fire core, rising glowing embers, drifting smoke, and dynamic warm firelight! */
const BlazingTorch: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  seed: number;
  fireHalo: THREE.CanvasTexture;
  smokeTex: THREE.CanvasTexture;
}> = ({position, rotation = [0, 0, 0], seed, fireHalo, smokeTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.86 + 0.14 * Math.sin(t * 14.5 + seed) * Math.cos(t * 7.3 + seed * 1.7);
  const sway = Math.sin(t * 9.0 + seed) * 0.025;
  const embers = useMemo(() => {
    const r = prng(seed * 97 + 13);
    return Array.from({length: 14}, () => ({
      off: r(),
      dx: (r() - 0.5) * 0.24,
      dz: (r() - 0.5) * 0.24,
      sp: 0.65 + r() * 0.65,
      s: 0.008 + r() * 0.009,
    }));
  }, [seed]);
  const smokes = useMemo(() => Array.from({length: 6}, (_, i) => i / 6), []);

  return (
    <group position={position} rotation={rotation}>
      {/* Charred wooden torch staff & pitch-soaked wrap */}
      <mesh position={[0, -0.32, 0]} castShadow>
        <cylinderGeometry args={[0.024, 0.018, 0.72, 10]} />
        <meshStandardMaterial color="#3c2616" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.042, 0.032, 0.14, 10]} />
        <meshStandardMaterial color="#24160e" roughness={0.95} />
      </mesh>
      {/* Glowing fire core */}
      <mesh position={[sway * 0.4, 0.15, 0]} scale={[1.0, 1.45 * flick, 1.0]}>
        <sphereGeometry args={[0.052, 10, 10]} />
        <meshBasicMaterial color="#fff0b0" toneMapped={false} />
      </mesh>
      {/* Multi-layer flickering flame glow sprites */}
      <sprite position={[sway, 0.21, 0]} scale={[0.42 * flick, 0.58 * flick, 1]}>
        <spriteMaterial map={fireHalo} transparent opacity={0.92} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <sprite position={[sway * 1.4, 0.30, 0]} scale={[0.26 * flick, 0.40 * flick, 1]}>
        <spriteMaterial map={fireHalo} color="#ff7a22" transparent opacity={0.72} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      {/* Rising glowing fire embers/sparks */}
      {embers.map((e, i) => {
        const ph = (t * e.sp + e.off) % 1.0;
        const op = Math.sin(ph * Math.PI) * 0.95;
        return (
          <mesh key={`em-${i}`} position={[e.dx * ph + Math.sin(t * 5 + i) * 0.04 * ph, 0.18 + ph * 0.95, e.dz * ph]}>
            <sphereGeometry args={[e.s * (1 - ph * 0.5), 5, 5]} />
            <meshBasicMaterial color={i % 2 ? '#ffcc48' : '#ff6a18'} transparent opacity={op} toneMapped={false} />
          </mesh>
        );
      })}
      {/* Drifting warm torch smoke */}
      {smokes.map((off, i) => {
        const ph = (t * 0.55 + off) % 1.0;
        const op = Math.sin(ph * Math.PI) * 0.22;
        const sc = 0.22 + ph * 0.46;
        return (
          <sprite key={`sm-${i}`} position={[Math.sin(t * 1.4 + i) * 0.10 * ph + 0.12 * ph, 0.36 + ph * 1.15, Math.cos(t * 1.2 + i) * 0.06 * ph]} scale={[sc, sc, 1]}>
            <spriteMaterial map={smokeTex} color="#8c8074" transparent opacity={op} depthWrite={false} />
          </sprite>
        );
      })}
      {/* Dynamic flickering torchlight illuminating faces & sandstone cliffs */}
      <pointLight position={[0, 0.24, 0.15]} color="#ff8e30" intensity={5.4 * flick} distance={8.5} decay={1.75} />
    </group>
  );
};

// ==============================================================================
// SET 1: RICH MAKKAH MERCHANT COURTYARD AT NIGHT (Act 1 — Photographic Sandstone & Cedar + Gold Chest)
// ==============================================================================
const MakkahHouseSet: React.FC<{model: THREE.Group; pbr: PbrBank; mistTex: THREE.CanvasTexture}> = ({model, pbr, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick1 = 0.93 + 0.07 * Math.sin(t * 9.5) * Math.sin(t * 4.2);
  const flick2 = 0.94 + 0.06 * Math.cos(t * 8.1) * Math.sin(t * 5.0);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => applyPolyHavenPbr(model, pbr), [model, pbr]);

  // Subtle floating dust motes catching the warm lantern light
  const motes = useMemo(() => {
    const r = prng(1620);
    return Array.from({length: 28}, () => ({
      x: -2.2 + r() * 4.4,
      y: 0.4 + r() * 2.5,
      z: -2.8 + r() * 2.8,
      s: 0.004 + r() * 0.004,
      ph: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.26} />
      <AtmosphericSkyDome dawn={0.04} />
      <fog attach="fog" args={['#0d1422', 9, 28]} />

      <primitive object={clone} />

      <VolumetricHaze tex={mistTex} color="#8ba2c4" opacity={0.10} yBase={0.85} />

      {motes.map((m, i) => (
        <mesh key={`mm-${i}`} position={[m.x + Math.sin(t * 0.5 + m.ph) * 0.08, m.y + Math.cos(t * 0.4 + m.ph) * 0.06, m.z]}>
          <sphereGeometry args={[m.s, 5, 5]} />
          <meshBasicMaterial color="#ffd98a" transparent opacity={0.45} toneMapped={false} />
        </mesh>
      ))}

      {/* Pedestal brass oil lamp on right (1.18, 1.20, -2.55) */}
      <sprite position={[1.18, 1.20, -2.55]} scale={[1.15 * flick1, 1.15 * flick1, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.62 * flick1} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[1.18, 1.28, -2.42]} color="#ffa238" intensity={5.8 * flick1} distance={10.0} decay={1.8} castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />

      {/* Hanging archway brass lantern (0.0, 2.34, -2.72) */}
      <sprite position={[0.0, 2.34, -2.72]} scale={[1.05 * flick2, 1.05 * flick2, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.56 * flick2} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0.0, 2.25, -2.55]} color="#ffb24c" intensity={4.2 * flick2} distance={9.0} decay={1.85} />

      {/* Warm accent bounce right over the open gold dinar treasure chest (-1.18, 0.95, -1.75) */}
      <pointLight position={[-1.08, 1.05, -1.65]} color="#ffbe55" intensity={2.6 * flick1} distance={4.5} decay={2.0} />

      {/* Cool moonlight teal rim separating Shuhaib's silhouette */}
      <directionalLight position={[-4.5, 5.2, 3.2]} intensity={1.15} color="#7298d4" />
      <hemisphereLight args={['#5072a4', '#241a12', 0.44]} />
      <ambientLight intensity={0.20} color="#384054" />
    </group>
  );
};

// ==============================================================================
// SET 2: ROCKY HIJAZ MOUNTAIN PASS AMBUSH (Acts 2-3 — Blazing Torches, Windblown Sand, Poly Haven Cliffs)
// ==============================================================================
const DesertPassSet: React.FC<{model: THREE.Group; pbr: PbrBank; mistTex: THREE.CanvasTexture}> = ({model, pbr, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const clone = useMemo(() => applyPolyHavenPbr(model, pbr), [model, pbr]);
  const fireHalo = useMemo(() => warmHaloTex('rgba(255,245,195,0.98)', 'rgba(255,140,32,0.65)', 'rgba(230,60,12,0.16)'), []);

  const sandMat = useMemo(() => {
    const diff = pbr.desert_sand.diff.clone();
    const nor = pbr.desert_sand.nor.clone();
    const rough = pbr.desert_sand.rough.clone();
    [diff, nor, rough].forEach((tx) => {
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(12, 12);
      tx.needsUpdate = true;
    });
    return {diff, nor, rough};
  }, [pbr]);

  // Windblown desert sand & dust particles streaking across the night pass
  const dust = useMemo(() => {
    const r = prng(1612);
    return Array.from({length: 64}, () => ({
      x: -3.6 + r() * 7.2,
      y: 0.12 + r() * 2.9,
      z: -4.8 + r() * 5.8,
      s: 0.005 + r() * 0.006,
      sp: 0.95 + r() * 0.85,
      ph: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.24} />
      <AtmosphericSkyDome dawn={0.07} />
      <fog attach="fog" args={['#0e1626', 8, 28]} />

      {/* Photographic Poly Haven wind-rippled desert sand ground (DRY — zero mirror!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial
          map={sandMat.diff}
          normalMap={sandMat.nor}
          normalScale={new THREE.Vector2(1.2, 1.2)}
          roughnessMap={sandMat.rough}
          color="#685846"
          roughness={0.94}
        />
      </mesh>

      <primitive object={clone} />

      {/* TWO BLAZING WOODEN TORCHES held by Quraisy pursuers in the rocky pass! */}
      <BlazingTorch position={[-0.98, 1.46, 0.28]} rotation={[0.10, 0, 0.16]} seed={21} fireHalo={fireHalo} smokeTex={mistTex} />
      <BlazingTorch position={[0.98, 1.48, 0.22]} rotation={[0.08, 0, -0.16]} seed={47} fireHalo={fireHalo} smokeTex={mistTex} />

      {/* Subtle warm moonlight/fire bounce on the sacrifice rock (0.82, 0.85, -1.45) so gold dinars & key glint in cutaway! */}
      <pointLight position={[0.78, 0.98, -1.25]} color="#ffb252" intensity={1.8} distance={3.5} decay={2.0} />

      {/* Drifting night canyon mist & sand haze */}
      <VolumetricHaze tex={mistTex} color="#9ab0ca" opacity={0.14} yBase={0.62} />

      {dust.map((d, i) => (
        <mesh key={`du-${i}`} position={[((d.x + t * d.sp) % 7.2) - 3.6, d.y + Math.sin(t * 1.8 + d.ph) * 0.09, d.z]}>
          <sphereGeometry args={[d.s, 5, 5]} />
          <meshBasicMaterial color="#e0cfa8" transparent opacity={0.48} toneMapped={false} />
        </mesh>
      ))}

      {/* Strong cold-teal Hijaz moonlight rim contrasting the warm orange torchlight! */}
      <directionalLight position={[4.8, 5.5, -4.5]} intensity={1.95} color="#8ab4ea" castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />
      <hemisphereLight args={['#5678aa', '#261c14', 0.44]} />
      <ambientLight intensity={0.20} color="#3a4458" />
    </group>
  );
};

// ==============================================================================
// SET 3: ALIVE QUBA / MADINAH OASIS VILLAGE AT GOLDEN DAWN (Acts 4-5 — Swaying Palms + Rippled Oasis Water!)
// ==============================================================================
const MadinahQubaSet: React.FC<{model: THREE.Group; dawn: number; pbr: PbrBank; mistTex: THREE.CanvasTexture}> = ({model, dawn, pbr, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const clone = useMemo(() => applyPolyHavenPbr(model, pbr), [model, pbr]);
  const shimmerTex = useMemo(() => waterShimmerTex(), []);

  const sandMat = useMemo(() => {
    const diff = pbr.desert_sand.diff.clone();
    const nor = pbr.desert_sand.nor.clone();
    const rough = pbr.desert_sand.rough.clone();
    [diff, nor, rough].forEach((tx) => {
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.repeat.set(12, 12);
      tx.needsUpdate = true;
    });
    return {diff, nor, rough};
  }, [pbr]);

  // Animate all 7 PalmCrown_* meshes gently swaying in the golden Madinah morning breeze!
  useMemo(() => {
    let pi = 0;
    clone.traverse((o) => {
      if (o.name.startsWith('PalmCrown_')) {
        pi++;
        const ph = pi * 1.15;
        o.rotation.z = 0.055 * Math.sin(t * 1.45 + ph) + 0.025 * Math.sin(t * 2.6 + ph * 0.7);
        o.rotation.x = 0.035 * Math.cos(t * 1.2 + ph);
      }
    });
  }, [clone, t]);

  // Scroll animated water ripples down the oasis channel
  shimmerTex.offset.y = -(t * 0.24) % 1.0;
  shimmerTex.offset.x = Math.sin(t * 0.8) * 0.04;

  const oasisWater = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(1.66, 6.7), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b646a,
    });
    r.rotation.x = -Math.PI / 2;
    r.position.set(-1.55, 0.03, -1.4);
    return r;
  }, []);

  const motes = useMemo(() => {
    const r = prng(1615);
    return Array.from({length: 44}, () => ({
      x: -2.6 + r() * 5.6,
      y: 0.6 + r() * 3.0,
      z: -4.2 + r() * 3.8,
      s: 0.0045 + r() * 0.005,
      p: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.28 + 0.18 * dawn} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={['#725940', 12, 36]} />

      {/* Warm photographic Poly Haven desert-sand Quba walkway (DRY — zero artificial floor mirror!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial
          map={sandMat.diff}
          normalMap={sandMat.nor}
          normalScale={new THREE.Vector2(1.0, 1.0)}
          roughnessMap={sandMat.rough}
          color="#b29268"
          roughness={0.88}
        />
      </mesh>

      {/* NATURAL OASIS WATER STREAM (x = -1.55, z = -1.4) — Planar reflection + moving water ripples ONLY on real water! */}
      <primitive object={oasisWater} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.55, 0.038, -1.4]}>
        <planeGeometry args={[1.64, 6.65]} />
        <meshBasicMaterial map={shimmerTex} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      <primitive object={clone} />

      {/* Gentle golden sunrise valley haze */}
      <VolumetricHaze tex={mistTex} color="#ffcf88" opacity={0.07 * dawn} yBase={0.85} />

      {/* Balanced Golden-Hour GLSL Volumetric God-Rays through the swaying Madinah date palms! */}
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
      <directionalLight position={[5.2, 3.0 + 2.0 * dawn, -5.5]} intensity={1.0 + 1.65 * dawn} color="#ffa844" castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />
      <directionalLight position={[-2.4, 2.4, 3.4]} intensity={0.50 + 0.20 * dawn} color="#b8cce6" />
    </group>
  );
};

export const ShuhaibSet: React.FC<{place: ShuhaibPlace; dawn: number; models: ShuhaibModels; pbr: PbrBank}> = ({place, dawn, models, pbr}) => {
  const mistTex = useMemo(() => softMistTex(), []);
  if (place === 'makkah') return <MakkahHouseSet model={models.makkah} pbr={pbr} mistTex={mistTex} />;
  if (place === 'desert') return <DesertPassSet model={models.desert} pbr={pbr} mistTex={mistTex} />;
  return <MadinahQubaSet model={models.quba} dawn={place === 'quba_dawn' ? Math.max(0.75, dawn) : dawn} pbr={pbr} mistTex={mistTex} />;
};
