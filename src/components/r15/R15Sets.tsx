import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useCurrentFrame} from 'remotion';
import {Env} from '../d01/common';
import {canvasTex, prng} from '../warung/textures';
import {AtmosphericSkyDome, VolumetricGodRay} from '../shaders/CinemaShaders';
import {FPS} from '../../config';

export type R15Place = 'ruko' | 'serambi' | 'gerobak' | 'gerobak_dawn';

export type R15Models = {
  ruko: THREE.Group;
  serambi: THREE.Group;
  gerobak: THREE.Group;
};

// ---------- Procedural PBR Diffuse & Bump Textures ----------

const asphaltTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(1501);
    g.fillStyle = '#202228';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6000; i++) {
      const v = Math.floor(24 + r() * 34);
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.15 + r() * 0.25})`;
      const s = 1 + r() * 3.5;
      g.fillRect(r() * 512, r() * 512, s, s);
    }
  });

const microBump = (seed: number, wood = false) =>
  canvasTex(256, 256, (g) => {
    const r = prng(seed);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    if (wood) {
      for (let i = 0; i < 380; i++) {
        const v = Math.floor(68 + r() * 124);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, r() * 256, 256, 1 + r() * 2.5);
      }
    } else {
      for (let i = 0; i < 3600; i++) {
        const v = Math.floor(55 + r() * 150);
        g.fillStyle = `rgb(${v},${v},${v})`;
        const s = 1 + r() * 4;
        g.fillRect(r() * 256, r() * 256, s, s);
      }
    }
  });

const warmHaloTex = () =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    rad.addColorStop(0, 'rgba(255,222,138,0.92)');
    rad.addColorStop(0.35, 'rgba(255,152,52,0.34)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

const softFogTex = () =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 10, 128, 128, 124);
    rad.addColorStop(0, 'rgba(225,234,248,0.52)');
    rad.addColorStop(0.45, 'rgba(200,214,235,0.20)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

const WetStreetMirror: React.FC<{position: [number, number, number]; size: [number, number]; color?: number}> = ({position, size, color = 0x455468}) => {
  const refObj = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(size[0], size[1]), {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color,
    });
    r.rotation.x = -Math.PI / 2;
    return r;
  }, [size, color]);
  return <primitive object={refObj} position={position} />;
};

const VolumetricGroundMist: React.FC<{tex: THREE.CanvasTexture; color: string; opacity: number; yBase?: number}> = ({tex, color, opacity, yBase = 0.55}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const banks = useMemo(() => {
    const r = prng(1599);
    return Array.from({length: 10}, (_, i) => ({
      x: -3.2 + (i / 9) * 6.4 + (r() - 0.5) * 0.6,
      y: yBase + r() * 0.75,
      z: -3.8 + r() * 3.8,
      sc: 2.6 + r() * 2.2,
      spd: 0.08 + r() * 0.08,
      p: r() * Math.PI * 2,
    }));
  }, [yBase]);
  return (
    <group>
      {banks.map((b, i) => (
        <sprite key={i} position={[b.x + Math.sin(t * b.spd + b.p) * 0.55, b.y, b.z]} scale={[b.sc * 1.45, b.sc * 0.65, 1]}>
          <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
};

const injectPbrBumps = (src: THREE.Group, woodBump: THREE.CanvasTexture, roughBump: THREE.CanvasTexture) => {
  const g = src.clone(true);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat || !mat.isMeshStandardMaterial) return;
    const n = mat.name || '';
    if (n.includes('Wood') || n.includes('Teak') || n.includes('Cart') || n.includes('Bark') || n.includes('Bamboo')) {
      mat.bumpMap = woodBump;
      mat.bumpScale = 0.028;
    } else if (n.includes('Plaster') || n.includes('Concrete') || n.includes('Shutter') || n.includes('Cardboard') || n.includes('Clay')) {
      mat.bumpMap = roughBump;
      mat.bumpScale = 0.024;
    }
    mat.needsUpdate = true;
  });
  return g;
};

// ==============================================================================
// SET 1: CLOSED SMALL INDONESIAN SHOPFRONT IN MISTY PRE-DAWN (Acts 1–2)
// ==============================================================================
const RukoSet: React.FC<{model: THREE.Group; woodBump: THREE.CanvasTexture; roughBump: THREE.CanvasTexture; fogTex: THREE.CanvasTexture}> = ({model, woodBump, roughBump, fogTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.94 + 0.06 * Math.sin(t * 14.0);
  const roadMap = useMemo(() => {
    const tx = asphaltTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(8, 8);
    return tx;
  }, []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, roughBump), [model, woodBump, roughBump]);

  return (
    <group>
      <Env intensity={0.24} />
      <AtmosphericSkyDome dawn={0.07} />
      <fog attach="fog" args={['#131b2b', 7, 25]} />

      {/* Damp early-morning Indonesian street asphalt + natural curb rain-puddle reflection ONLY where water collects */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial map={roadMap} bumpMap={roughBump} bumpScale={0.028} roughness={0.68} metalness={0.04} />
      </mesh>
      {/* Natural rain puddle tucked along the curb reflecting warm bulb & Pak Hendra */}
      <WetStreetMirror position={[0.15, 0.008, -0.72]} size={[3.4, 1.35]} color={0x465870} />

      <primitive object={clone} />

      {/* Subtle foreground roadside concrete bollard for true 3D orbital camera parallax */}
      <mesh position={[1.75, 0.28, 0.35]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.09, 0.56, 12]} />
        <meshStandardMaterial color="#42403c" bumpMap={roughBump} bumpScale={0.03} roughness={0.88} />
      </mesh>

      {/* Drifting pre-dawn volumetric mist banks */}
      <VolumetricGroundMist tex={fogTex} color="#8da8cf" opacity={0.16} yBase={0.62} />

      {/* Warm amber storefront porch bulb with subtle halation bloom */}
      <sprite position={[0.0, 2.83, -2.15]} scale={[1.15 * flick, 1.15 * flick, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.56 * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0.0, 2.74, -2.05]} color="#ffa63e" intensity={5.8 * flick} distance={10.5} decay={1.85} castShadow />
      {/* Dramatic cool-teal rim light separating Pak Hendra's silhouette from dark rolling shutter */}
      <directionalLight position={[-4.5, 4.8, -3.2]} intensity={1.35} color="#6898d8" />
      <hemisphereLight args={['#5278b0', '#181c26', 0.44]} />
      <ambientLight intensity={0.20} color="#34445e" />
    </group>
  );
};

// ==============================================================================
// SET 2: QUIET VILLAGE MOSQUE SERAMBI AT COLD SUBUH (Act 3 — Dry Polished Tile, No Artificial Mirror!)
// ==============================================================================
const SerambiSet: React.FC<{model: THREE.Group; woodBump: THREE.CanvasTexture; roughBump: THREE.CanvasTexture; fogTex: THREE.CanvasTexture}> = ({model, woodBump, roughBump, fogTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.96 + 0.04 * Math.sin(t * 7.5);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, roughBump), [model, woodBump, roughBump]);

  return (
    <group>
      <Env intensity={0.28} />
      <AtmosphericSkyDome dawn={0.24} />
      <fog attach="fog" args={['#141c2c', 9, 30]} />

      {/* Dry mosque courtyard ground outside the serambi (natural roughness, zero artificial mirror) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial color="#2a2d30" bumpMap={roughBump} bumpScale={0.025} roughness={0.82} />
      </mesh>

      <primitive object={clone} />

      {/* Soft cold subuh volumetric mist drifting outside the colonnade */}
      <VolumetricGroundMist tex={fogTex} color="#98b4dc" opacity={0.14} yBase={0.95} />

      {/* Hanging warm brass mosque lantern with subtle cinematic bloom */}
      <sprite position={[0.0, 2.96, -1.55]} scale={[1.45 * flick, 1.45 * flick, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.52 * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0.0, 2.75, -1.55]} color="#ffb856" intensity={6.8 * flick} distance={12} decay={1.85} castShadow />
      {/* Cool teal pre-dawn rim light entering from the courtyard */}
      <directionalLight position={[4.2, 4.2, 3.6]} intensity={1.15} color="#7ea4d8" />
      <hemisphereLight args={['#6e90c4', '#26211a', 0.50]} />
      <ambientLight intensity={0.24} color="#444e64" />
    </group>
  );
};

// ==============================================================================
// SET 3: HUMBLE WOODEN MORNING COFFEE CART IN GOLDEN SUNRISE (Acts 4–5 — Kodak Vision3 Golden Hour!)
// ==============================================================================
const GerobakSet: React.FC<{model: THREE.Group; dawn: number; woodBump: THREE.CanvasTexture; roughBump: THREE.CanvasTexture; fogTex: THREE.CanvasTexture}> = ({model, dawn, woodBump, roughBump, fogTex}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const roadMap = useMemo(() => {
    const tx = asphaltTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(8, 8);
    return tx;
  }, []);
  const clone = useMemo(() => injectPbrBumps(model, woodBump, roughBump), [model, woodBump, roughBump]);

  // Soft wispy sprite kettle steam rising from kettle spout (-0.77, 1.38, -1.60)
  const steamWisps = useMemo(() => Array.from({length: 10}, (_, i) => i / 10), []);

  // 90 roadside swaying wild grass blades for authentic Indonesian morning realism
  const grassGeo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.008, 0);
    sh.lineTo(0.008, 0);
    sh.quadraticCurveTo(0.004, 0.12, 0, 0.22);
    sh.quadraticCurveTo(-0.004, 0.12, -0.008, 0);
    const geo = new THREE.ShapeGeometry(sh, 5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const frac = pos.getY(i) / 0.22;
      pos.setZ(i, -0.05 * frac * frac);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  const grass = useMemo(() => {
    const r = prng(1515);
    return Array.from({length: 90}, () => ({
      x: -4.2 + r() * 8.4,
      z: -4.8 + r() * 2.2,
      rot: r() * Math.PI * 2,
      sc: 0.7 + r() * 0.9,
      p: r() * Math.PI * 2,
    }));
  }, []);

  // Fine golden morning pollen / mist motes
  const motes = useMemo(() => {
    const r = prng(1516);
    return Array.from({length: 44}, () => ({
      x: -2.6 + r() * 5.6,
      y: 0.6 + r() * 3.0,
      z: -4.2 + r() * 3.8,
      s: 0.0045 + r() * 0.0055,
      p: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.30 + 0.22 * dawn} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={['#6e553e', 11, 34]} />

      {/* Natural dry-damp morning village pavement (no artificial full-floor mirror!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
        <planeGeometry args={[36, 36]} />
        <meshStandardMaterial map={roadMap} bumpMap={roughBump} bumpScale={0.028} roughness={0.74} />
      </mesh>

      <primitive object={clone} />

      {/* Warm golden sunrise volumetric morning mist */}
      <VolumetricGroundMist tex={fogTex} color="#ffcf86" opacity={0.07 * dawn} yBase={0.85} />

      {/* Swaying roadside wild grass */}
      {grass.map((gb, i) => (
        <mesh
          key={`g-${i}`}
          geometry={grassGeo}
          position={[gb.x, 0.01, gb.z]}
          rotation={[0.16 * Math.sin(t * 2.4 + gb.p), gb.rot, 0.08 * Math.sin(t * 2.0 + gb.p)]}
          scale={[1, gb.sc, 1]}
        >
          <meshStandardMaterial color={i % 2 ? '#34641e' : '#4a7f2a'} roughness={0.56} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Soft wispy radial-gradient kettle steam rising & dissolving organically */}
      {steamWisps.map((off, i) => {
        const ph = (t * 0.48 + off) % 1.0;
        const op = Math.sin(ph * Math.PI) * 0.24;
        const sc = 0.14 + ph * 0.26;
        return (
          <sprite key={`st-${i}`} position={[-0.76 + Math.sin(t * 1.8 + i * 1.3) * 0.05 * ph, 1.38 + ph * 0.62, -1.60 + Math.cos(t * 1.5 + i) * 0.03 * ph]} scale={[sc, sc * 1.25, 1]}>
            <spriteMaterial map={fogTex} color="#fff6e6" transparent opacity={op} depthWrite={false} />
          </sprite>
        );
      })}

      {/* Custom GLSL Volumetric Golden January Sunrise God-Rays piercing through the street trees! */}
      {dawn > 0.35 && (
        <>
          <VolumetricGodRay position={[-1.45, 2.95, -3.5]} rotation={[0.18, 0.16, -0.38]} size={[1.85, 7.6]} opacity={0.14 * dawn} />
          <VolumetricGodRay position={[0.55, 3.05, -3.1]} rotation={[0.20, 0.12, -0.36]} size={[2.25, 7.8]} opacity={0.18 * dawn} />
          <VolumetricGodRay position={[2.25, 2.85, -3.4]} rotation={[0.18, 0.08, -0.35]} size={[1.85, 7.4]} opacity={0.14 * dawn} />
        </>
      )}

      {/* Golden morning mist motes */}
      {motes.map((m, i) => (
        <mesh key={`mt-${i}`} position={[m.x + Math.sin(t * 0.45 + m.p) * 0.12, m.y + Math.cos(t * 0.35 + m.p) * 0.08, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe8a8" transparent opacity={0.42 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* Dramatic Kodak Vision3 Golden-Hour Back-Rim + Warm Key + Soft Teal Shadow Fill */}
      <hemisphereLight args={['#f6c484', '#262428', 0.42 + 0.24 * dawn]} />
      <ambientLight intensity={0.20 + 0.06 * dawn} color="#645c54" />
      <directionalLight position={[5.2, 2.9 + 2.0 * dawn, -5.5]} intensity={1.0 + 1.75 * dawn} color="#ffa844" castShadow />
      <directionalLight position={[-2.4, 2.4, 3.4]} intensity={0.52 + 0.22 * dawn} color="#b8cce6" />
    </group>
  );
};

// ---------- Unified Switcher ----------

export const R15Set: React.FC<{place: R15Place; dawn: number; models: R15Models}> = ({place, dawn, models}) => {
  const woodBump = useMemo(() => {
    const tx = microBump(1502, true);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const roughBump = useMemo(() => {
    const tx = microBump(1503, false);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 4);
    return tx;
  }, []);
  const fogTex = useMemo(() => softFogTex(), []);

  if (place === 'ruko') return <RukoSet model={models.ruko} woodBump={woodBump} roughBump={roughBump} fogTex={fogTex} />;
  if (place === 'serambi') return <SerambiSet model={models.serambi} woodBump={woodBump} roughBump={roughBump} fogTex={fogTex} />;
  return <GerobakSet model={models.gerobak} dawn={place === 'gerobak_dawn' ? Math.max(0.75, dawn) : dawn} woodBump={woodBump} roughBump={roughBump} fogTex={fogTex} />;
};
