import React, {useMemo} from 'react';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {FPS} from '../../config';
import {Env} from '../d01/common';
import {AtmosphericSkyDome, VolumetricGodRay} from '../shaders/CinemaShaders';
import {PbrBank, PbrSet} from '../shuhaib/ShuhaibSets';

export type InsyirahPlace = 'storm' | 'clearing' | 'dawn_bridge' | 'dawn_hope';

export interface InsyirahModels {
  shelter: THREE.Group;
  bridge: THREE.Group;
}

const prng = (seed: number) => {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
};

const warmHaloTex = () => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,235,175,0.95)');
  gr.addColorStop(0.28, 'rgba(255,168,62,0.46)');
  gr.addColorStop(0.65, 'rgba(255,108,24,0.12)');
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
  gr.addColorStop(0, 'rgba(248,244,236,0.52)');
  gr.addColorStop(0.45, 'rgba(220,224,232,0.20)');
  gr.addColorStop(1, 'rgba(200,205,215,0)');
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
  const r = prng(9408);
  for (let i = 0; i < 110; i++) {
    g.fillStyle = `rgba(255,244,215,${0.08 + r() * 0.14})`;
    g.fillRect(r() * 256, r() * 256, 20 + r() * 48, 2 + r() * 3.5);
  }
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(3, 5);
  return tx;
};

const applyPbr = (src: THREE.Group, pbr: PbrBank) => {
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
          const bind = (set: PbrSet, norScale = 1.0, roughScale = 0.90) => {
            m.map = set.diff;
            m.normalMap = set.nor;
            m.normalScale = new THREE.Vector2(norScale, norScale);
            m.roughnessMap = set.rough;
            m.roughness = roughScale;
          };
          if (n.includes('foliage')) m.side = THREE.DoubleSide;
          if (n.includes('makkahstone')) bind(pbr.makkah_stone, 1.15, 0.88);
          else if (n.includes('courtyardtile')) bind(pbr.courtyard_tile, 1.0, 0.82);
          else if (n.includes('cedarwood')) bind(pbr.cedar_wood, 1.05, 0.84);
          else if (n.includes('cliffrock')) bind(pbr.cliff_rock, 1.25, 0.92);
          else if (n.includes('qubaclay')) bind(pbr.quba_clay, 0.95, 0.92);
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
    const r = prng(9409);
    return Array.from({length: 10}, (_, i) => ({
      x: -4.6 + (i / 9) * 9.2 + (r() - 0.5) * 0.9,
      y: yBase + r() * 0.85,
      z: -6.2 + r() * 5.0,
      sc: 3.6 + r() * 2.4,
      sp: 0.14 + r() * 0.12,
      ph: r() * Math.PI * 2,
    }));
  }, [yBase]);
  return (
    <group>
      {puffs.map((p, i) => (
        <sprite key={`hz-${i}`} position={[p.x + Math.sin(t * p.sp + p.ph) * 0.65, p.y, p.z]} scale={[p.sc * 1.5, p.sc * 0.65, 1]}>
          <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
};

// ==============================================================================
// SET 1: STORMY NIGHT SHELTER WITH SWINGING LANTERN, SLANTED RAIN & CURB RAIN PUDDLE
// ==============================================================================
const StormShelterSet: React.FC<{model: THREE.Group; rainIntensity: number; pbr: PbrBank; mistTex: THREE.CanvasTexture}> = ({model, rainIntensity, pbr, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const clone = useMemo(() => applyPbr(model, pbr), [model, pbr]);
  const halo = useMemo(() => warmHaloTex(), []);

  // Animate storm trees swaying hard in the wind!
  useMemo(() => {
    let i = 0;
    clone.traverse((o) => {
      if (o.name.startsWith('TreeCrown_')) {
        i++;
        const amp = 0.04 + 0.06 * rainIntensity;
        o.rotation.z = amp * Math.sin(t * 2.8 + i * 1.7) + amp * 0.4 * Math.sin(t * 5.1 + i);
      }
    });
  }, [clone, t, rainIntensity]);

  // Swinging hanging storm lantern right under shelter front beam (x=0.85, y=2.70, z=-1.55)
  const swing = (0.08 + 0.14 * rainIntensity) * Math.sin(t * 2.4) + 0.04 * Math.sin(t * 4.3);
  const flick = 0.90 + 0.10 * Math.sin(t * 12.0) * Math.cos(t * 5.7);

  // Subtle distant storm lightning flash around t=5.4s & t=20.9s (synced to muffled thunder!)
  const flash =
    Math.exp(-Math.pow((t - 5.35) / 0.14, 2)) * 1.8 +
    Math.exp(-Math.pow((t - 20.85) / 0.16, 2)) * 1.5;

  // Natural rain puddle right in front of the shelter curb (planar reflection ONLY on real rain puddle!)
  const puddle = useMemo(() => {
    const r = new Reflector(new THREE.CircleGeometry(1.75, 32), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3b485a,
    });
    r.rotation.x = -Math.PI / 2;
    r.scale.set(1.55, 0.72, 1);
    r.position.set(0.35, 0.014, -0.35);
    return r;
  }, []);

  // 140 slanted falling rain streaks + puddle splash rings!
  const drops = useMemo(() => {
    const r = prng(9411);
    return Array.from({length: 140}, () => ({
      x: -3.2 + r() * 6.4,
      y: r() * 4.5,
      z: -1.35 + r() * 3.8,
      sp: 5.5 + r() * 2.5,
      len: 0.18 + r() * 0.14,
    }));
  }, []);
  const ripples = useMemo(() => {
    const r = prng(9412);
    return Array.from({length: 14}, () => ({
      x: -0.9 + r() * 2.5,
      z: -1.0 + r() * 1.3,
      off: r(),
      sp: 1.2 + r() * 0.7,
    }));
  }, []);

  const roadDiff = useMemo(() => {
    const tx = pbr.courtyard_tile.diff.clone();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(9, 9);
    return tx;
  }, [pbr]);

  return (
    <group>
      <Env intensity={0.20 + 0.10 * (1 - rainIntensity)} />
      <AtmosphericSkyDome dawn={0.04 + 0.16 * (1 - rainIntensity)} />
      <fog attach="fog" args={['#0c1320', 8, 28]} />

      {/* Wet dark roadside pavement (natural rough texture outside puddle) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
        <planeGeometry args={[38, 38]} />
        <meshStandardMaterial map={roadDiff} normalMap={pbr.courtyard_tile.nor} color="#282d36" roughness={0.58} />
      </mesh>

      {/* REAL CURB RAIN PUDDLE — Planar reflection ONLY where rainwater pools! */}
      <primitive object={puddle} />

      {/* Expanding raindrop splash ripples on the curb puddle */}
      {rainIntensity > 0.1 &&
        ripples.map((rp, i) => {
          const ph = (t * rp.sp + rp.off) % 1.0;
          const sc = 0.03 + ph * 0.22;
          return (
            <mesh key={`rip-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[rp.x, 0.018, rp.z]} scale={[sc, sc, 1]}>
              <ringGeometry args={[0.78, 1.0, 20]} />
              <meshBasicMaterial color="#9cbce6" transparent opacity={(1 - ph) * 0.42 * rainIntensity} depthWrite={false} />
            </mesh>
          );
        })}

      <primitive object={clone} />

      {/* Swinging Hanging Brass Storm Lantern under Front Eaves (0.85, 2.70, -1.55) */}
      <group position={[0.85, 2.72, -1.55]} rotation={[swing * 0.4, 0, swing]}>
        <mesh position={[0, -0.20, 0]}>
          <cylinderGeometry args={[0.010, 0.010, 0.40, 8]} />
          <meshStandardMaterial color="#3c3024" metalness={0.8} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.46, 0]}>
          <cylinderGeometry args={[0.09, 0.075, 0.22, 10]} />
          <meshBasicMaterial color="#ffdf94" toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.34, 0]}>
          <coneGeometry args={[0.14, 0.08, 12]} />
          <meshStandardMaterial color="#463420" metalness={0.85} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.58, 0]}>
          <cylinderGeometry args={[0.10, 0.11, 0.05, 12]} />
          <meshStandardMaterial color="#463420" metalness={0.85} roughness={0.35} />
        </mesh>
        <sprite position={[0, -0.46, 0]} scale={[1.25 * flick, 1.25 * flick, 1]}>
          <spriteMaterial map={halo} transparent opacity={0.68 * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <pointLight position={[0, -0.48, 0.12]} color="#ffa63c" intensity={6.2 * flick} distance={10.5} decay={1.8} castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />
      </group>

      {/* Slanted falling rain streaks */}
      {rainIntensity > 0.08 &&
        drops.map((d, i) => {
          const yy = 4.4 - ((d.y + t * d.sp) % 4.4);
          return (
            <mesh key={`rn-${i}`} position={[d.x - yy * 0.10, yy, d.z]} rotation={[0, 0, -0.14]}>
              <boxGeometry args={[0.0020, d.len * 0.9, 0.0020]} />
              <meshBasicMaterial color="#b8d4f4" transparent opacity={0.26 * rainIntensity} depthWrite={false} />
            </mesh>
          );
        })}

      <VolumetricHaze tex={mistTex} color="#7e9bc2" opacity={0.14} yBase={0.75} />

      {/* Cool blue-teal storm moon rim + subtle distant lightning flash */}
      <directionalLight position={[-4.5, 5.2, 3.8]} intensity={1.35 + flash} color="#74a4e2" />
      <hemisphereLight args={['#466898', '#141820', 0.44 + flash * 0.2]} />
      <ambientLight intensity={0.20} color="#2c3a50" />
    </group>
  );
};

// ==============================================================================
// SET 2: ARCHED STONE BRIDGE & GOLDEN DAWN VALLEY (Acts 2-3 — Rippled River + Swaying Trees + God-Rays)
// ==============================================================================
const DawnBridgeSet: React.FC<{model: THREE.Group; dawn: number; pbr: PbrBank; mistTex: THREE.CanvasTexture}> = ({model, dawn, pbr, mistTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const clone = useMemo(() => applyPbr(model, pbr), [model, pbr]);
  const shimmerTex = useMemo(() => waterShimmerTex(), []);

  // Swaying lush valley tree crowns in the golden morning breeze!
  useMemo(() => {
    let i = 0;
    clone.traverse((o) => {
      if (o.name.startsWith('TreeCrown_')) {
        i++;
        const ph = i * 1.3;
        o.rotation.z = 0.042 * Math.sin(t * 1.35 + ph) + 0.018 * Math.sin(t * 2.4 + ph);
        o.rotation.x = 0.025 * Math.cos(t * 1.15 + ph);
      }
    });
  }, [clone, t]);

  // Animated flowing morning river shimmer
  shimmerTex.offset.x = (t * 0.16) % 1.0;
  shimmerTex.offset.y = Math.sin(t * 0.6) * 0.05;

  // NATURAL VALLEY RIVER flowing beneath the arched stone bridge (planar reflection ONLY on real river water!)
  const river = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(36, 22), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x3c626e,
    });
    r.rotation.x = -Math.PI / 2;
    r.position.set(0, 0.02, -5.5);
    return r;
  }, []);

  const motes = useMemo(() => {
    const r = prng(9422);
    return Array.from({length: 48}, () => ({
      x: -2.8 + r() * 5.6,
      y: 0.7 + r() * 3.0,
      z: -4.8 + r() * 4.5,
      s: 0.0045 + r() * 0.005,
      p: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.28 + 0.20 * dawn} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={['#725a42', 12, 36]} />

      {/* REAL VALLEY RIVER — Planar reflection + moving water shimmer ONLY on river water! */}
      <primitive object={river} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, -5.5]}>
        <planeGeometry args={[36, 22]} />
        <meshBasicMaterial map={shimmerTex} transparent opacity={0.48} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      <primitive object={clone} />

      <VolumetricHaze tex={mistTex} color="#ffd492" opacity={0.08 * dawn} yBase={0.95} />

      {/* Balanced Golden-Hour GLSL Volumetric God-Rays piercing through the valley trees! */}
      {dawn > 0.35 && (
        <>
          <VolumetricGodRay position={[-1.8, 3.4, -4.4]} rotation={[0.18, 0.14, -0.34]} size={[2.0, 8.2]} opacity={0.14 * dawn} />
          <VolumetricGodRay position={[0.45, 3.5, -3.8]} rotation={[0.18, 0.10, -0.32]} size={[2.2, 8.4]} opacity={0.17 * dawn} />
          <VolumetricGodRay position={[2.45, 3.2, -4.2]} rotation={[0.16, 0.08, -0.30]} size={[1.9, 7.8]} opacity={0.14 * dawn} />
        </>
      )}

      {motes.map((m, i) => (
        <mesh key={`mt-${i}`} position={[m.x + Math.sin(t * 0.45 + m.p) * 0.12, m.y + Math.cos(t * 0.35 + m.p) * 0.08, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe8a8" transparent opacity={0.44 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* Balanced Kodak Vision3 Golden-Hour Lighting */}
      <hemisphereLight args={['#f6c484', '#262428', 0.42 + 0.24 * dawn]} />
      <ambientLight intensity={0.20 + 0.06 * dawn} color="#645c54" />
      <directionalLight position={[5.4, 3.2 + 2.0 * dawn, -5.8]} intensity={1.0 + 1.70 * dawn} color="#ffa844" castShadow shadow-bias={-0.0008} shadow-normalBias={0.03} />
      <directionalLight position={[-2.6, 2.5, 3.5]} intensity={0.52 + 0.22 * dawn} color="#b8cce6" />
    </group>
  );
};

export const InsyirahSet: React.FC<{place: InsyirahPlace; dawn: number; rainIntensity: number; models: InsyirahModels; pbr: PbrBank}> = ({
  place,
  dawn,
  rainIntensity,
  models,
  pbr,
}) => {
  const mistTex = useMemo(() => softMistTex(), []);
  if (place === 'storm' || place === 'clearing') {
    return <StormShelterSet model={models.shelter} rainIntensity={rainIntensity} pbr={pbr} mistTex={mistTex} />;
  }
  return <DawnBridgeSet model={models.bridge} dawn={dawn} pbr={pbr} mistTex={mistTex} />;
};
