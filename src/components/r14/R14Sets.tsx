import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useCurrentFrame} from 'remotion';
import {Rain} from '../World';
import {Env} from '../d01/common';
import {canvasTex, prng} from '../warung/textures';
import {
  AtmosphericSkyDome,
  DistantFireworksPlane,
  RainRippleOverlay,
  VolumetricGodRay,
} from '../shaders/CinemaShaders';
import {FPS} from '../../config';

export type R14Place = 'room' | 'veranda' | 'prayer' | 'dawn';

export type R14Models = {
  room: THREE.Group;
  veranda: THREE.Group;
  prayer: THREE.Group;
};

// ---------- Lived-In Indonesian Procedural Textures (Warm Plaster, Planks, December Calendar, Sajadah) ----------

const weatheredPlasterTex = (base: string, seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.02 + r() * 0.055})` : `rgba(255,248,235,${0.02 + r() * 0.04})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
    }
    // Subtle corner damp / baseboard patina (lived-in look)
    const grd = g.createLinearGradient(0, 512, 0, 320);
    grd.addColorStop(0, 'rgba(38,28,20,0.34)');
    grd.addColorStop(1, 'rgba(38,28,20,0)');
    g.fillStyle = grd;
    g.fillRect(0, 320, 512, 192);
    const topG = g.createLinearGradient(0, 0, 0, 120);
    topG.addColorStop(0, 'rgba(20,18,16,0.28)');
    topG.addColorStop(1, 'rgba(20,18,16,0)');
    g.fillStyle = topG;
    g.fillRect(0, 0, 512, 120);
  });

const woodPlankTex = (base: string) =>
  canvasTex(512, 512, (g) => {
    const r = prng(14);
    for (let i = 0; i < 10; i++) {
      const v = 0.82 + r() * 0.28;
      const c = new THREE.Color(base).multiplyScalar(v);
      g.fillStyle = '#' + c.getHexString();
      g.fillRect(0, i * 51.2, 512, 49.5);
      g.fillStyle = 'rgba(12,8,5,0.55)';
      g.fillRect(0, i * 51.2 + 49.5, 512, 1.8);
      for (let k = 0; k < 45; k++) {
        g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`;
        g.fillRect(r() * 512, i * 51.2 + r() * 48, 25 + r() * 90, 1.5);
      }
    }
  });

const decCalendarTex = () =>
  canvasTex(256, 384, (g) => {
    g.fillStyle = '#f3ece0';
    g.fillRect(0, 0, 256, 384);
    // Red header bar
    g.fillStyle = '#9e2626';
    g.fillRect(0, 0, 256, 86);
    g.fillStyle = '#fff8ee';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.fillText('DESEMBER', 128, 56);
    // Big "31" circled in red pen
    g.fillStyle = '#1e1b18';
    g.font = 'bold 138px serif';
    g.fillText('31', 128, 245);
    g.strokeStyle = '#b82525';
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(128, 200, 82, 74, -0.08, 0, Math.PI * 2);
    g.stroke();
    // Subtle footer line
    g.fillStyle = '#5c5348';
    g.font = '600 20px sans-serif';
    g.fillText('AKHIR TAHUN', 128, 336);
  });

const sajadahTex = () =>
  canvasTex(256, 384, (g) => {
    g.fillStyle = '#6f1b27';
    g.fillRect(0, 0, 256, 384);
    g.strokeStyle = '#dfb86c';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 228, 356);
    g.lineWidth = 2;
    g.strokeRect(28, 28, 200, 328);
    g.fillStyle = '#50111b';
    g.beginPath();
    g.moveTo(56, 305);
    g.lineTo(56, 125);
    g.quadraticCurveTo(128, 32, 200, 125);
    g.lineTo(200, 305);
    g.closePath();
    g.fill();
    g.strokeStyle = '#dfb86c';
    g.stroke();
  });

const wetYardOverlayTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(31);
    g.fillStyle = 'rgba(26, 30, 38, 0.72)';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(8,10,14,0.12)' : 'rgba(120,130,148,0.06)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) {
      const cx = r() * 512;
      const cy = r() * 512;
      const rx = 42 + r() * 88;
      const ry = 26 + r() * 62;
      const rad = g.createRadialGradient(cx, cy, rx * 0.15, cx, cy, rx);
      rad.addColorStop(0, 'rgba(0,0,0,0.82)');
      rad.addColorStop(0.65, 'rgba(0,0,0,0.50)');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      g.save();
      g.translate(cx, cy);
      g.scale(1, ry / rx);
      g.fillStyle = rad;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  });

const warmHaloTex = () =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    rad.addColorStop(0, 'rgba(255,218,132,0.92)');
    rad.addColorStop(0.35, 'rgba(255,164,68,0.34)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

const PlanarMirror: React.FC<{width: number; height: number; position: [number, number, number]; color?: number}> = ({
  width,
  height,
  position,
  color = 0x525d72,
}) => {
  const reflector = useMemo(() => {
    const ref = new Reflector(new THREE.PlaneGeometry(width, height), {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color,
    });
    ref.rotation.x = -Math.PI / 2;
    return ref;
  }, [width, height, color]);
  return <primitive object={reflector} position={position} />;
};

// ==============================================================================
// SET 1: LIVED-IN INDONESIAN ROOM ON DEC 31 NIGHT (Acts 1–2)
// ==============================================================================
const RoomSet: React.FC<{model: THREE.Group}> = ({model}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const plaster = useMemo(() => weatheredPlasterTex('#b8aa95', 141), []);
  const floorTex = useMemo(() => {
    const tx = woodPlankTex('#5c3e28');
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const calTex = useMemo(() => decCalendarTex(), []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => model.clone(true), [model]);

  // Organic living micro-animation curves
  const lampBreath = 0.94 + 0.06 * Math.sin(t * 2.4) + 0.03 * Math.sin(t * 6.7);
  const clockSecAngle = -Math.floor(t) * (Math.PI / 30);
  const phonePulse = t > 6.5 && t < 20.5 ? 0.55 + 0.45 * Math.sin(t * 3.8) : 0.15;
  const fwPulse = Math.max(0, Math.sin(t * 0.72)) ** 4;

  return (
    <group>
      <Env intensity={0.18} />
      <AtmosphericSkyDome dawn={0.04} />
      {/* Distant subtle New Year's Eve bokeh fireworks outside the rainy window! */}
      <DistantFireworksPlane position={[-0.1, 2.3, -9.5]} size={[9.5, 5.2]} intensity={0.95} />

      {/* Warm wooden plank floor & ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow>
        <planeGeometry args={[7.2, 7.2]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.25, -0.5]}>
        <planeGeometry args={[7.2, 7.2]} />
        <meshStandardMaterial color="#3c342b" roughness={0.9} />
      </mesh>

      {/* Back weathered plaster wall WITH REAL WINDOW OPENING around (-0.05, 1.92, -2.42) */}
      <mesh position={[-2.15, 1.65, -2.45]} receiveShadow>
        <boxGeometry args={[2.6, 3.4, 0.16]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[2.05, 1.65, -2.45]} receiveShadow>
        <boxGeometry args={[2.6, 3.4, 0.16]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[-0.05, 0.60, -2.45]} receiveShadow>
        <boxGeometry args={[1.65, 1.22, 0.16]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[-0.05, 2.98, -2.45]} receiveShadow>
        <boxGeometry args={[1.65, 0.72, 0.16]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      {/* Side plaster walls */}
      {[-3.1, 3.1].map((sx) => (
        <mesh key={sx} position={[sx, 1.65, -0.5]} rotation={[0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[7.0, 3.4]} />
          <meshStandardMaterial map={plaster} color="#a69782" roughness={0.88} />
        </mesh>
      ))}

      {/* Prominent "DESEMBER 31" Wall Calendar hanging on left-back wall */}
      <mesh position={[-1.38, 1.62, -2.35]}>
        <planeGeometry args={[0.38, 0.56]} />
        <meshStandardMaterial map={calTex} roughness={0.7} />
      </mesh>

      {/* Real-time ticking red second hand on the wall clock */}
      <group position={[-1.22, 2.28, -2.30]} rotation={[0, 0, clockSecAngle]}>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.008, 0.13, 0.006]} />
          <meshBasicMaterial color="#c8322b" />
        </mesh>
      </group>

      {/* Rising animated steam wisps curling softly from the warm ceramic tea mug */}
      {[0, 1, 2, 3].map((i) => {
        const phase = (t * 0.42 + i * 0.25) % 1;
        const y = 0.90 + phase * 0.34;
        const x = 0.48 + Math.sin(t * 1.8 + i * 1.9) * 0.028 * phase;
        const op = Math.sin(phase * Math.PI) * 0.24;
        const sc = 0.08 + phase * 0.14;
        return (
          <sprite key={i} position={[x, y, -1.98]} scale={[sc, sc * 1.4, 1]}>
            <spriteMaterial map={halo} color="#dce6f5" transparent opacity={op} depthWrite={false} />
          </sprite>
        );
      })}

      {/* Real Blender-modeled 3D Room Props: Desk, Chair, Brass Lamp, Open Notebook, Tea Mug, Phone, Bookshelf, Clock 23:55 */}
      <primitive object={clone} />

      {/* Rain falling visibly outside the window */}
      <Rain frame={frame} count={160} zMin={-8} zMax={-2.8} />

      {/* Signature Warm-vs-Cool Lighting: breathing desk lamp + phone glow + firework window bounce */}
      <sprite position={[-0.54, 1.12, -2.05]} scale={[0.68, 0.68, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.18 * lampBreath} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[-0.54, 1.18, -1.90]} color="#ffad48" intensity={3.1 * lampBreath} distance={6.5} decay={2.0} castShadow />
      <pointLight position={[0.34, 0.92, -1.76]} color="#7cb0ff" intensity={0.85 * phonePulse} distance={1.8} decay={2.2} />
      <pointLight position={[0.35, 1.65, -0.4]} color="#ffcf88" intensity={2.4} distance={6.5} decay={2} />
      <pointLight position={[-0.1, 2.2, -3.4]} color="#ffae68" intensity={2.2 * fwPulse} distance={7.0} decay={2} />
      <directionalLight position={[0.2, 2.8, -5.5]} intensity={1.35} color="#6ea0e8" />
      <ambientLight intensity={0.26} color="#4e5874" />
    </group>
  );
};

// ==============================================================================
// SET 2: LIVED-IN INDONESIAN RAINY VERANDA (Act 3 — Ayat 30 Detik Warm-vs-Cool!)
// ==============================================================================
const VerandaSet: React.FC<{model: THREE.Group}> = ({model}) => {
  const frame = useCurrentFrame();
  const plaster = useMemo(() => weatheredPlasterTex('#9b907f', 142), []);
  const tile = useMemo(() => {
    const tx = woodPlankTex('#48423b');
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 3);
    return tx;
  }, []);
  const yardOverlay = useMemo(() => {
    const tx = wetYardOverlayTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 6);
    return tx;
  }, []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => model.clone(true), [model]);

  return (
    <group>
      <AtmosphericSkyDome dawn={0.08} />
      <fog attach="fog" args={['#0d1526', 10, 42]} />

      {/* Elevated house veranda slab */}
      <mesh position={[0, 0.05, -0.7]} receiveShadow>
        <boxGeometry args={[7.4, 0.10, 3.2]} />
        <meshStandardMaterial map={tile} roughness={0.48} />
      </mesh>

      {/* REAL-TIME PLANAR MIRROR REFLECTION + GLSL RAIN RIPPLES on wet front yard! */}
      <PlanarMirror width={14} height={18} position={[0, 0.005, 5.5]} color={0x48566e} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 5.5]} receiveShadow>
        <planeGeometry args={[14, 18]} />
        <meshStandardMaterial map={yardOverlay} transparent roughness={0.32} depthWrite={false} />
      </mesh>
      <RainRippleOverlay position={[0, 0.02, 3.2]} size={[9.5, 9.5]} opacity={0.38} />

      {/* House front weathered plaster wall WITH OPEN DOORWAY showing warm glowing interior! */}
      <mesh position={[-2.15, 1.55, -2.18]} receiveShadow>
        <boxGeometry args={[3.4, 3.2, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[2.45, 1.55, -2.18]} receiveShadow>
        <boxGeometry args={[3.2, 3.2, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[0.2, 2.75, -2.18]} receiveShadow>
        <boxGeometry args={[1.45, 0.85, 0.22]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      {/* Warm sunlit/tungsten interior room visible through the open doorway */}
      <mesh position={[0.2, 1.4, -3.7]}>
        <boxGeometry args={[4.2, 3.0, 0.2]} />
        <meshStandardMaterial map={plaster} color="#c49d68" roughness={0.82} />
      </mesh>

      {/* Real Blender-modeled 3D Veranda: Corrugated Zinc Roof + Exposed Wooden Rafters + Door Frame + Hanging Bulb + Bench + Sandals + Plants */}
      <primitive object={clone} />

      {/* Signature bare warm pendant bulb glow halo inside doorway */}
      <sprite position={[0.02, 1.85, -2.6]} scale={[1.6, 1.6, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.78} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0.02, 1.85, -2.55]} color="#ffae4a" intensity={15.0} distance={11} decay={1.8} castShadow />
      <pointLight position={[-0.2, 2.35, -0.6]} color="#ffc475" intensity={5.5} distance={8} decay={2} />

      {/* Cool rainy night blue rim light from outside */}
      <directionalLight position={[3.5, 5.5, 6.0]} intensity={1.25} color="#7ea8e8" />
      <ambientLight intensity={0.28} color="#3a4c6e" />
      <Rain frame={frame} count={340} zMin={-0.8} zMax={8.5} />
    </group>
  );
};

// ==============================================================================
// SET 3 & 4: PRAYER CORNER (NIGHT -> GOLDEN JAN 1ST DAWN, Acts 4–5)
// ==============================================================================
const PrayerSet: React.FC<{model: THREE.Group; dawn: number}> = ({model, dawn}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const plaster = useMemo(() => weatheredPlasterTex('#aea18d', 143), []);
  const floorTex = useMemo(() => {
    const tx = woodPlankTex('#523724');
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const sajTex = useMemo(() => sajadahTex(), []);
  const halo = useMemo(() => warmHaloTex(), []);
  const clone = useMemo(() => model.clone(true), [model]);

  const motes = useMemo(() => {
    const r = prng(145);
    return Array.from({length: 42}, () => ({
      x: (r() - 0.5) * 3.8,
      y: 0.4 + r() * 2.8,
      z: -2.2 + r() * 3.4,
      s: 0.011 + r() * 0.018,
      p: r() * Math.PI * 2,
    }));
  }, []);

  return (
    <group>
      {/* Infinite-sharpness GLSL Sky transitioning smoothly from quiet night to golden Jan 1st sunrise! */}
      <AtmosphericSkyDome dawn={dawn} />

      {/* Warm wooden floor + textured maroon-gold prayer rug (sajadah) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.5]} receiveShadow>
        <planeGeometry args={[7.2, 7.2]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -0.45]} receiveShadow>
        <planeGeometry args={[1.15, 1.85]} />
        <meshStandardMaterial map={sajTex} roughness={0.9} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 3.45, -0.5]}>
        <planeGeometry args={[7.2, 7.2]} />
        <meshStandardMaterial color="#342d26" roughness={0.9} />
      </mesh>

      {/* Back weathered plaster wall WITH TALL WINDOW OPENING (-1.02..1.02, y=0.95..3.25) */}
      <mesh position={[-2.25, 1.75, -2.48]} receiveShadow>
        <boxGeometry args={[2.5, 3.6, 0.18]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[2.25, 1.75, -2.48]} receiveShadow>
        <boxGeometry args={[2.5, 3.6, 0.18]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.48, -2.48]} receiveShadow>
        <boxGeometry args={[2.15, 0.96, 0.18]} />
        <meshStandardMaterial map={plaster} roughness={0.86} />
      </mesh>
      {[-3.2, 3.2].map((sx) => (
        <mesh key={sx} position={[sx, 1.75, -0.5]} rotation={[0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[7.0, 3.6]} />
          <meshStandardMaterial map={plaster} color="#9c8f7b" roughness={0.88} />
        </mesh>
      ))}

      {/* Real Blender-modeled 3D Prayer Props: Carved Rehal + Open Green-Gold Mushaf + Hanging Brass Lantern + Window & Curtains */}
      <primitive object={clone} />

      {/* Warm brass lantern halo */}
      <sprite position={[0.95, 2.25, -1.65]} scale={[1.15, 1.15, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.38} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0.95, 2.20, -1.60]} color="#ffb856" intensity={5.2} distance={8.5} decay={2.0} />

      {/* Custom GLSL Shimmering Volumetric Dawn God-Rays pouring through the window at Act 5 */}
      {dawn > 0.18 && (
        <>
          <VolumetricGodRay position={[-0.45, 1.85, -1.35]} rotation={[0.20, 0.18, -0.32]} size={[1.45, 4.6]} opacity={0.34 * dawn} />
          <VolumetricGodRay position={[0.35, 1.95, -1.20]} rotation={[0.20, 0.14, -0.30]} size={[1.65, 4.8]} opacity={0.38 * dawn} />
        </>
      )}

      {/* Floating golden dust motes illuminated by morning sunbeams */}
      {motes.map((m, i) => (
        <mesh key={i} position={[m.x + Math.sin(t * 0.45 + m.p) * 0.12, m.y + Math.cos(t * 0.35 + m.p) * 0.08, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe49e" transparent opacity={0.18 + 0.65 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* Warm-vs-Cool Chiaroscuro -> Golden Jan 1st Sunrise */}
      <directionalLight position={[1.8, 3.8, -5.2]} intensity={0.8 + 2.4 * dawn} color={dawn > 0.4 ? '#ffd082' : '#7ba4e6'} castShadow />
      <directionalLight position={[-2.0, 2.4, 2.6]} intensity={0.55 + 0.35 * dawn} color="#ffe0b5" />
      <ambientLight intensity={0.24 + 0.14 * dawn} color={dawn > 0.4 ? '#786858' : '#4a5a7c'} />
    </group>
  );
};

// ---------- Unified Switcher ----------

export const R14Set: React.FC<{place: R14Place; dawn: number; models: R14Models}> = ({place, dawn, models}) => {
  if (place === 'room') return <RoomSet model={models.room} />;
  if (place === 'veranda') return <VerandaSet model={models.veranda} />;
  return <PrayerSet model={models.prayer} dawn={place === 'dawn' ? Math.max(0.55, dawn) : dawn} />;
};
