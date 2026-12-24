import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useCurrentFrame} from 'remotion';
import {Env} from '../d01/common';
import {canvasTex, prng} from '../warung/textures';
import {AtmosphericSkyDome, VolumetricGodRay} from '../shaders/CinemaShaders';
import {FPS} from '../../config';

export type KisaiPlace = 'study' | 'courtyard' | 'madrasa' | 'madrasa_dawn';

export type KisaiModels = {
  study: THREE.Group;
  courtyard: THREE.Group;
  madrasa: THREE.Group;
};

// ---------- Procedural Textures (Abbasid Sandstone, Woven Persian Rug, Courtyard Cobbles) ----------

const sandstonePlasterTex = (base: string, seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(28,18,10,${0.025 + r() * 0.06})` : `rgba(255,244,224,${0.02 + r() * 0.04})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
    }
    const bot = g.createLinearGradient(0, 512, 0, 310);
    bot.addColorStop(0, 'rgba(35,24,15,0.38)');
    bot.addColorStop(1, 'rgba(35,24,15,0)');
    g.fillStyle = bot;
    g.fillRect(0, 310, 512, 202);
  });

const persianCarpetTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(88);
    g.fillStyle = '#5a1820';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,220,160,0.05)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    // Ornate gold & indigo geometric border + medallions
    g.strokeStyle = '#d9b166';
    g.lineWidth = 10;
    g.strokeRect(18, 18, 476, 476);
    g.strokeStyle = '#1b384a';
    g.lineWidth = 16;
    g.strokeRect(42, 42, 428, 428);
    g.strokeStyle = '#e5c176';
    g.lineWidth = 4;
    g.strokeRect(56, 56, 400, 400);
    for (let y = 128; y <= 384; y += 128) {
      for (let x = 128; x <= 384; x += 128) {
        g.fillStyle = '#1d3b4d';
        g.beginPath();
        g.moveTo(x, y - 42);
        g.lineTo(x + 42, y);
        g.lineTo(x, y + 42);
        g.lineTo(x - 42, y);
        g.closePath();
        g.fill();
        g.strokeStyle = '#e5c176';
        g.lineWidth = 3;
        g.stroke();
      }
    }
  });

const courtyardFloorTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(64);
    g.fillStyle = '#75644e';
    g.fillRect(0, 0, 512, 512);
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      const off = ((y / step) % 2) * 32;
      for (let x = -32; x < 544; x += step) {
        const v = 104 + Math.floor(r() * 28);
        g.fillStyle = `rgb(${v},${v - 14},${v - 28})`;
        g.fillRect(x + off + 3, y + 3, step - 6, step - 6);
      }
    }
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,245,220,0.05)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

const warmHaloTex = () =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    rad.addColorStop(0, 'rgba(255,224,140,0.92)');
    rad.addColorStop(0.35, 'rgba(255,158,56,0.34)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

const PlanarWater: React.FC<{radius: number; position: [number, number, number]}> = ({radius, position}) => {
  const reflector = useMemo(() => {
    const ref = new Reflector(new THREE.CircleGeometry(radius, 8), {
      clipBias: 0.004,
      textureWidth: 256,
      textureHeight: 256,
      color: 0x4b5c72,
    });
    ref.rotation.x = -Math.PI / 2;
    return ref;
  }, [radius]);
  return <primitive object={reflector} position={position} />;
};

// ---------- Living 3D Animated Oil-Lamp Flame ----------

const FlickeringFlame: React.FC<{position: [number, number, number]; halo: THREE.CanvasTexture}> = ({position, halo}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.90 + 0.10 * Math.sin(t * 11.3) + 0.06 * Math.cos(t * 19.7);
  const sway = Math.sin(t * 7.5) * 0.08;
  return (
    <group position={position}>
      {/* Outer warm orange flame */}
      <mesh position={[0, 0.045 * flick, 0]} rotation={[0, 0, sway]} scale={[0.022, 0.058 * flick, 0.022]}>
        <coneGeometry args={[1, 2, 10]} />
        <meshBasicMaterial color="#ff9024" toneMapped={false} />
      </mesh>
      {/* Inner bright ivory-gold core */}
      <mesh position={[0, 0.032 * flick, 0]} rotation={[0, 0, sway * 0.6]} scale={[0.012, 0.034 * flick, 0.012]}>
        <coneGeometry args={[1, 2, 10]} />
        <meshBasicMaterial color="#fff2b8" toneMapped={false} />
      </mesh>
      <sprite position={[0, 0.04, 0]} scale={[0.42 * flick, 0.42 * flick, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.34 * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0, 0.09, 0.08]} color="#ffa238" intensity={3.1 * flick} distance={6.5} decay={2.0} castShadow />
    </group>
  );
};

// ---------- Living 3D Animated Ant Climbing, Slipping & Conquering the Stone Wall! ----------

export const getAntY = (s: number): {y: number; slip: boolean} => {
  // Choreographed to Act 3 narration (58s .. 95s):
  // Climbs up -> slips at 80.3s -> climbs again -> slips briefly at 85.1s -> conquers wall!
  if (s < 70.0) return {y: 0.48 + Math.max(0, s - 58.0) * 0.045, slip: false};
  if (s < 80.3) return {y: 1.02 + (s - 70.0) * 0.068, slip: false}; // climbs to 1.72
  if (s < 81.4) {
    const k = (s - 80.3) / 1.1;
    return {y: 1.72 - k * k * 0.88, slip: true}; // slips down to 0.84!
  }
  if (s < 85.1) return {y: 0.84 + (s - 81.4) * 0.24, slip: false}; // climbs back to 1.73
  if (s < 86.0) {
    const k = (s - 85.1) / 0.9;
    return {y: 1.73 - k * k * 0.45, slip: true}; // second smaller slip to 1.28
  }
  return {y: Math.min(3.55, 1.28 + (s - 86.0) * 0.26), slip: false}; // conquers the top!
};

const AnimatedAnt: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const {y, slip} = getAntY(s);
  const x = 0.28 + Math.sin(y * 3.8) * 0.05;
  const z = -2.36; // flush right on the front face of the 3D stone blocks!
  const legPhase = s * (slip ? 28.0 : 14.0);
  const tilt = slip ? 0.55 * Math.sin(s * 22.0) : Math.cos(y * 3.8) * 0.14;

  return (
    <group position={[x, y, z]} rotation={[0, 0, tilt]} scale={0.78}>
      {/* Sculpted chestnut-obsidian 3-segment ant body (facing +Y up the wall) */}
      {/* Abdomen (gaster) */}
      <mesh position={[0, -0.046, 0.014]} scale={[0.020, 0.032, 0.017]}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshStandardMaterial color="#2b1208" roughness={0.38} metalness={0.12} />
      </mesh>
      {/* Petiole waist node */}
      <mesh position={[0, -0.016, 0.012]} scale={[0.008, 0.010, 0.008]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color="#240f07" roughness={0.42} />
      </mesh>
      {/* Thorax */}
      <mesh position={[0, 0.006, 0.014]} scale={[0.013, 0.022, 0.013]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#36180c" roughness={0.38} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 0.036, 0.015]} scale={[0.015, 0.016, 0.014]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#261007" roughness={0.36} />
      </mesh>
      {/* Jointed Antennae */}
      {[-1, 1].map((side) => (
        <group key={`ant-${side}`} position={[side * 0.008, 0.048, 0.016]} rotation={[0, 0, -side * (0.38 + 0.14 * Math.sin(s * 9 + side))]}>
          <mesh position={[0, 0.011, 0]}>
            <cylinderGeometry args={[0.0016, 0.0018, 0.022, 6]} />
            <meshStandardMaterial color="#1f0d06" roughness={0.45} />
          </mesh>
          <mesh position={[side * 0.006, 0.025, -0.002]} rotation={[0, 0, -side * 0.55]}>
            <cylinderGeometry args={[0.0012, 0.0015, 0.018, 6]} />
            <meshStandardMaterial color="#1f0d06" roughness={0.45} />
          </mesh>
        </group>
      ))}
      {/* Curved Mandibles gripping the wheat grain */}
      {[-1, 1].map((side) => (
        <mesh key={`mand-${side}`} position={[side * 0.008, 0.052, 0.016]} rotation={[0, 0, side * 0.35]}>
          <coneGeometry args={[0.0032, 0.014, 6]} />
          <meshStandardMaterial color="#1a0a04" roughness={0.4} />
        </mesh>
      ))}
      {/* 6 Jointed 2-Segment Walking Legs (Femur rising outward + Tibia angled onto stone face!) */}
      {[-1, 1].flatMap((side) =>
        [
          {ly: -0.012, ang: 0.45},
          {ly: 0.004, ang: 0.05},
          {ly: 0.018, ang: -0.35},
        ].map((leg, li) => {
          const swing = Math.sin(legPhase + li * 2.1 + (side > 0 ? Math.PI : 0)) * 0.24;
          return (
            <group key={`leg-${side}-${li}`} position={[side * 0.012, leg.ly, 0.012]} rotation={[0, 0, side * (leg.ang + swing)]}>
              {/* Femur angling outward and slightly away from wall */}
              <mesh position={[side * 0.012, 0, 0.005]} rotation={[0, -side * 0.35, side * 1.45]}>
                <cylinderGeometry args={[0.0020, 0.0022, 0.026, 6]} />
                <meshStandardMaterial color="#230f07" roughness={0.48} />
              </mesh>
              {/* Tibia bending back down to grip the sandstone surface */}
              <mesh position={[side * 0.027, -0.004, -0.002]} rotation={[0, side * 0.55, side * 1.15]}>
                <cylinderGeometry args={[0.0014, 0.0019, 0.028, 6]} />
                <meshStandardMaterial color="#1c0b05" roughness={0.48} />
              </mesh>
            </group>
          );
        })
      )}
      {/* Realistic Elongated Golden Wheat Grain carried in the ant's mandibles */}
      <mesh position={[0, 0.072, 0.020]} rotation={[0.18, 0.12, 0.32]} scale={[0.016, 0.032, 0.013]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#e8c87a" roughness={0.62} emissive="#5c4214" emissiveIntensity={0.22} />
      </mesh>
    </group>
  );
};

// ==============================================================================
// SET 1: KUFAH / BAGHDAD STUDY ROOM AT NIGHT (Acts 1–2)
// ==============================================================================
const StudySet: React.FC<{model: THREE.Group}> = ({model}) => {
  const plaster = useMemo(() => sandstonePlasterTex('#a68e70', 301), []);
  const rug = useMemo(() => {
    const tx = persianCarpetTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(2, 2);
    return tx;
  }, []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => model.clone(true), [model]);

  return (
    <group>
      <Env intensity={0.20} />
      <AtmosphericSkyDome dawn={0.05} />

      {/* Persian woven carpet floor + sandstone ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.8]} receiveShadow>
        <planeGeometry args={[7.4, 7.4]} />
        <meshStandardMaterial map={rug} roughness={0.88} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.6, -0.8]}>
        <planeGeometry args={[7.4, 7.4]} />
        <meshStandardMaterial color="#3c2f23" roughness={0.92} />
      </mesh>

      {/* Back thick sandstone wall with central arched window opening (-0.84..0.84, y=0.96..3.1) */}
      <mesh position={[-2.15, 1.8, -2.62]} receiveShadow>
        <boxGeometry args={[2.65, 3.7, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[2.15, 1.8, -2.62]} receiveShadow>
        <boxGeometry args={[2.65, 3.7, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.48, -2.62]} receiveShadow>
        <boxGeometry args={[1.75, 0.96, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      {[-3.2, 3.2].map((sx) => (
        <mesh key={sx} position={[sx, 1.8, -0.8]} rotation={[0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[7.2, 3.7]} />
          <meshStandardMaterial map={plaster} color="#967e62" roughness={0.88} />
        </mesh>
      ))}

      {/* Solid Blender-modeled Baghdad Study Room: Cedarwood Desk, Brass Lamp, Inkwell, Qalam, Scrolls, Cushions & Arched Niches */}
      <primitive object={clone} />

      {/* Live flickering flame on the sculpted brass oil lamp spout (-0.36, 0.78, -1.71) */}
      <FlickeringFlame position={[-0.36, 0.78, -1.71]} halo={halo} />

      {/* Cool starry Kufah moonlight entering through the 3D Mashrabiya window */}
      <directionalLight position={[0.4, 3.2, -5.5]} intensity={1.35} color="#7ea8e8" />
      <pointLight position={[0.6, 1.8, 0.2]} color="#ffd294" intensity={2.2} distance={6.5} decay={2} />
      <ambientLight intensity={0.24} color="#4e4656" />
    </group>
  );
};

// ==============================================================================
// SET 2: DUSK COURTYARD WITH TRUE 3D STONE-BLOCK WALL & ANIMATED ANT (Act 3)
// ==============================================================================
const CourtyardSet: React.FC<{model: THREE.Group}> = ({model}) => {
  const floorTex = useMemo(() => {
    const tx = courtyardFloorTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(5, 5);
    return tx;
  }, []);
  const clone = useMemo(() => model.clone(true), [model]);

  return (
    <group>
      <Env intensity={0.28} />
      {/* Warm late-afternoon / dusk golden-violet GLSL sky */}
      <AtmosphericSkyDome dawn={0.58} />
      <fog attach="fog" args={['#3b2f3c', 16, 58]} />

      {/* Warm sandstone courtyard cobble floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[22, 22]} />
        <meshStandardMaterial map={floorTex} roughness={0.78} />
      </mesh>

      {/* Real-time reflective water surface inside the octagonal stone basin at (2.0, 0.50, -0.2) */}
      <PlanarWater radius={1.12} position={[2.0, 0.50, -0.2]} />

      {/* Solid Blender-modeled Courtyard: 130+ Individual 3D Sandstone Wall Blocks, Bench, Basin, Amphorae, Olive Trees */}
      <primitive object={clone} />

      {/* Hero Living 3D Animated Ant climbing, slipping & conquering the 3D stone wall! */}
      <AnimatedAnt />

      {/* Warm golden late-afternoon directional sun raking across the 3D stone blocks so every mortar gap casts real shadows! */}
      <directionalLight position={[-6.5, 5.2, 4.8]} intensity={2.45} color="#ffb96e" castShadow />
      <directionalLight position={[4.5, 4.0, -4.5]} intensity={0.95} color="#8da8e0" />
      <hemisphereLight args={['#c89b78', '#3c3024', 0.65]} />
      <ambientLight intensity={0.24} color="#685648" />
    </group>
  );
};

// ==============================================================================
// SET 3 & 4: GRAND ABBASID BAGHDAD MADRASA HALL (Acts 4–5 -> Golden Dawn!)
// ==============================================================================
const MadrasaSet: React.FC<{model: THREE.Group; dawn: number}> = ({model, dawn}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const rug = useMemo(() => {
    const tx = persianCarpetTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 4);
    return tx;
  }, []);
  const plaster = useMemo(() => sandstonePlasterTex('#8f7b62', 309), []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => model.clone(true), [model]);

  const motes = useMemo(() => {
    const r = prng(314);
    return Array.from({length: 48}, () => ({
      x: (r() - 0.5) * 4.4,
      y: 0.9 + r() * 3.6,
      z: -5.2 + r() * 3.0,
      s: 0.004 + r() * 0.006,
      p: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      <Env intensity={0.26} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={['#141520', 9, 26]} />

      {/* Grand Persian carpet floor, ceiling & side stone walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[18, 20]} />
        <meshStandardMaterial map={rug} roughness={0.86} />
      </mesh>
      <mesh position={[0, 7.4, -2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#1f1a18" roughness={0.92} />
      </mesh>
      {[-6.2, 6.2].map((sx) => (
        <mesh key={sx} position={[sx, 3.8, -2]} rotation={[0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          <planeGeometry args={[16, 7.8]} />
          <meshStandardMaterial map={plaster} roughness={0.86} />
        </mesh>
      ))}

      {/* Solid Blender-modeled Grand Abbasid Madrasa Hall */}
      <primitive object={clone} />

      {/* Warm brass chandelier glow */}
      <sprite position={[0, 4.22, -2.8]} scale={[3.8, 2.4, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.42} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0, 3.85, -2.8]} color="#ffbd62" intensity={8.5} distance={15} decay={2} />
      <pointLight position={[0, 1.9, -5.2]} color="#ffc272" intensity={4.2} distance={8} decay={2} />

      {/* Custom GLSL Shimmering Volumetric Golden Baghdad Dawn God-Rays */}
      {dawn > 0.25 && (
        <>
          <VolumetricGodRay position={[-1.15, 2.75, -2.6]} rotation={[0.18, 0.22, -0.36]} size={[1.65, 7.2]} opacity={0.34 * dawn} />
          <VolumetricGodRay position={[0.45, 2.85, -2.2]} rotation={[0.20, 0.16, -0.34]} size={[2.0, 7.4]} opacity={0.38 * dawn} />
          <VolumetricGodRay position={[1.75, 2.7, -2.5]} rotation={[0.18, 0.12, -0.35]} size={[1.7, 7.2]} opacity={0.32 * dawn} />
        </>
      )}

      {/* Floating golden dust motes */}
      {motes.map((m, i) => (
        <mesh key={i} position={[m.x + Math.sin(t * 0.42 + m.p) * 0.14, m.y + Math.cos(t * 0.34 + m.p) * 0.10, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe49e" transparent opacity={0.28 + 0.58 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* Cinematic Baghdad Dawn Lighting */}
      <ambientLight intensity={0.24 + 0.10 * dawn} color="#586482" />
      <directionalLight position={[3.2, 5.2, -3.5]} intensity={1.2 + 2.0 * dawn} color="#ffd082" castShadow />
      <directionalLight position={[-2.2, 2.8, 2.8]} intensity={0.60 + 0.25 * dawn} color="#ffe0b5" />
    </group>
  );
};

// ---------- Unified Switcher ----------

export const KisaiSet: React.FC<{place: KisaiPlace; dawn: number; models: KisaiModels}> = ({place, dawn, models}) => {
  if (place === 'study') return <StudySet model={models.study} />;
  if (place === 'courtyard') return <CourtyardSet model={models.courtyard} />;
  return <MadrasaSet model={models.madrasa} dawn={place === 'madrasa_dawn' ? Math.max(0.65, dawn) : dawn} />;
};
