import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useCurrentFrame} from 'remotion';
import {NightStreet} from '../night/NightStreet';
import {Rain} from '../World';
import {canvasTex, prng} from '../warung/textures';
import {FPS} from '../../config';

export type AshPlace = 'street' | 'courtyard' | 'hall';

export type AshSetModels = {
  club: THREE.Group;
  mosque: THREE.Group;
  hall: THREE.Group;
};

// ---------- Shared Procedural Textures ----------

const glowHaloTex = (inner: string, mid: string) =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    rad.addColorStop(0, inner);
    rad.addColorStop(0.32, mid);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

const godRayTex = () =>
  canvasTex(256, 512, (g) => {
    const h = g.createLinearGradient(0, 0, 256, 0);
    h.addColorStop(0, 'rgba(255,214,130,0)');
    h.addColorStop(0.28, 'rgba(255,218,142,0.52)');
    h.addColorStop(0.5, 'rgba(255,235,180,0.88)');
    h.addColorStop(0.72, 'rgba(255,218,142,0.52)');
    h.addColorStop(1, 'rgba(255,214,130,0)');
    g.fillStyle = h;
    g.fillRect(0, 0, 256, 512);
    g.globalCompositeOperation = 'destination-in';
    const v = g.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, 'rgba(255,255,255,0.0)');
    v.addColorStop(0.14, 'rgba(255,255,255,0.95)');
    v.addColorStop(0.66, 'rgba(255,255,255,0.45)');
    v.addColorStop(1, 'rgba(255,255,255,0.0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 256, 512);
  });

const mistTex = () =>
  canvasTex(512, 256, (g) => {
    const rad = g.createRadialGradient(256, 140, 20, 256, 140, 240);
    rad.addColorStop(0, 'rgba(195,215,245,0.34)');
    rad.addColorStop(0.55, 'rgba(160,185,225,0.12)');
    rad.addColorStop(1, 'rgba(120,150,200,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 512, 256);
  });

/** Semi-transparent wet asphalt texture with clear mirror puddle cutouts */
const wetAsphaltOverlayTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(19);
    g.fillStyle = 'rgba(22, 25, 32, 0.78)';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const a = 0.05 + r() * 0.14;
      g.fillStyle = r() < 0.5 ? `rgba(8,10,14,${a})` : `rgba(110,120,138,${a * 0.5})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    // Cut out glossy rainwater puddles so the planar Reflector mirror shines cleanly underneath!
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 18; i++) {
      const cx = r() * 512;
      const cy = r() * 512;
      const rx = 38 + r() * 92;
      const ry = 24 + r() * 68;
      const rad = g.createRadialGradient(cx, cy, rx * 0.12, cx, cy, rx);
      rad.addColorStop(0, 'rgba(0,0,0,0.82)');
      rad.addColorStop(0.65, 'rgba(0,0,0,0.52)');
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

const clubMarqueeTex = (label: string, strokeCol: string, glowCol: string, textCol: string) =>
  canvasTex(640, 192, (g) => {
    g.fillStyle = '#090412';
    g.fillRect(0, 0, 640, 192);
    g.strokeStyle = strokeCol;
    g.lineWidth = 8;
    g.strokeRect(14, 14, 612, 164);
    g.fillStyle = textCol;
    g.shadowColor = glowCol;
    g.shadowBlur = 26;
    g.font = 'bold 72px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 320, 98);
  });

const dawnSkyTex = () =>
  canvasTex(1024, 512, (g) => {
    const r = prng(88);
    // SphereGeometry upper hemisphere is y = 0 (zenith) to y = 256 (horizon)
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0.0, '#071026');
    grd.addColorStop(0.18, '#14234a');
    grd.addColorStop(0.32, '#333564');
    grd.addColorStop(0.41, '#824b5c');
    grd.addColorStop(0.47, '#de854a');
    grd.addColorStop(0.51, '#f9c278');
    grd.addColorStop(0.62, '#282032');
    grd.addColorStop(1.0, '#0c0f1b');
    g.fillStyle = grd;
    g.fillRect(0, 0, 1024, 512);

    // Delicate twilight stars
    for (let i = 0; i < 190; i++) {
      const x = r() * 1024;
      const y = r() * 165;
      const a = 0.25 + r() * 0.75;
      const sz = r() < 0.8 ? 1.4 : 2.5;
      g.fillStyle = `rgba(245,248,255,${a})`;
      g.beginPath();
      g.arc(x, y, sz, 0, Math.PI * 2);
      g.fill();
    }

    // Soft anime-cinema dawn clouds above horizon
    for (let i = 0; i < 34; i++) {
      const cx = r() * 1024;
      const cy = 142 + r() * 110;
      const rx = 65 + r() * 145;
      const ry = 8 + r() * 20;
      const rad = g.createRadialGradient(cx, cy, 4, cx, cy, rx);
      const warm = cy > 195;
      rad.addColorStop(0, warm ? 'rgba(255,212,148,0.50)' : 'rgba(178,138,180,0.34)');
      rad.addColorStop(0.6, warm ? 'rgba(235,140,86,0.22)' : 'rgba(95,82,135,0.16)');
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

const marbleTileOverlayTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(41);
    g.fillStyle = 'rgba(42, 47, 58, 0.56)';
    g.fillRect(0, 0, 512, 512);
    const step = 128;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const checker = ((x / step + y / step) % 2) === 0;
        const shade = (checker ? 68 : 48) + Math.floor(r() * 10);
        g.fillStyle = `rgba(${shade},${shade + 4},${shade + 12},0.52)`;
        g.fillRect(x + 3, y + 3, step - 6, step - 6);
      }
    }
    // Crisp dark marble tile grout joints
    g.strokeStyle = 'rgba(12,16,24,0.65)';
    g.lineWidth = 3;
    for (let i = 0; i <= 512; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    }
    // Marble veining
    g.strokeStyle = 'rgba(230,235,245,0.10)';
    g.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      const x0 = r() * 512, y0 = r() * 512;
      g.moveTo(x0, y0);
      g.quadraticCurveTo(x0 + (r() - 0.5) * 140, y0 + (r() - 0.5) * 140, x0 + (r() - 0.5) * 200, y0 + (r() - 0.5) * 200);
      g.stroke();
    }
  });

const stoneTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(77);
    g.fillStyle = '#8b7e6d';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      const off = ((y / 32) % 2) * 48;
      for (let x = -48; x < 560; x += 96) {
        const v = 128 + Math.floor(r() * 26);
        g.fillStyle = `rgb(${v},${v - 10},${v - 23})`;
        g.fillRect(x + off + 2, y + 2, 92, 28);
      }
    }
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,248,235,0.05)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

const carpetTex = () =>
  canvasTex(512, 512, (g) => {
    g.fillStyle = '#1b303f';
    g.fillRect(0, 0, 512, 512);
    const r = prng(52);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.04)';
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    g.strokeStyle = 'rgba(225,186,108,0.48)';
    g.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      g.strokeRect(10, y + 10, 492, 108);
      for (let x = 24; x < 480; x += 76) {
        g.beginPath();
        g.moveTo(x, y + 102);
        g.lineTo(x, y + 48);
        g.quadraticCurveTo(x + 8, y + 26, x + 38, y + 18);
        g.quadraticCurveTo(x + 68, y + 26, x + 76, y + 48);
        g.lineTo(x + 76, y + 102);
        g.stroke();
      }
    }
  });

// ---------- Real-Time Planar Mirror Reflection Helper (Three.js Reflector) ----------

const PlanarMirror: React.FC<{
  width: number;
  height: number;
  position: [number, number, number];
  color?: number;
  resolution?: number;
}> = ({width, height, position, color = 0x5c6678, resolution = 512}) => {
  const reflector = useMemo(() => {
    const geom = new THREE.PlaneGeometry(width, height);
    const ref = new Reflector(geom, {
      clipBias: 0.004,
      textureWidth: resolution,
      textureHeight: resolution,
      color,
    });
    ref.rotation.x = -Math.PI / 2;
    return ref;
  }, [width, height, color, resolution]);

  return <primitive object={reflector} position={position} />;
};

const CypressTree: React.FC<{position: [number, number, number]; scale?: number}> = ({position, scale = 1}) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.7, 0]}>
      <cylinderGeometry args={[0.12, 0.18, 1.4, 8]} />
      <meshStandardMaterial color="#2a2018" roughness={0.9} />
    </mesh>
    <mesh position={[0, 2.8, 0]} castShadow>
      <coneGeometry args={[0.85, 3.8, 10]} />
      <meshStandardMaterial color="#13221d" roughness={0.85} />
    </mesh>
    <mesh position={[0, 4.4, 0]} castShadow>
      <coneGeometry args={[0.62, 3.0, 10]} />
      <meshStandardMaterial color="#172a23" roughness={0.85} />
    </mesh>
    <mesh position={[0, 5.7, 0]} castShadow>
      <coneGeometry args={[0.36, 2.1, 10]} />
      <meshStandardMaterial color="#1b3129" roughness={0.85} />
    </mesh>
  </group>
);

const HangingLantern: React.FC<{
  position: [number, number, number];
  chainLen?: number;
  halo: THREE.CanvasTexture;
  withLight?: boolean;
  lightIntensity?: number;
  scale?: number;
}> = ({position, chainLen = 1.1, halo, withLight = false, lightIntensity = 5.5, scale = 1}) => (
  <group position={position} scale={scale}>
    <mesh position={[0, chainLen * 0.5 + 0.25, 0]}>
      <cylinderGeometry args={[0.014, 0.014, chainLen, 6]} />
      <meshStandardMaterial color="#3b2f22" metalness={0.8} roughness={0.35} />
    </mesh>
    <mesh position={[0, 0.24, 0]}>
      <coneGeometry args={[0.17, 0.16, 8]} />
      <meshStandardMaterial color="#8f6c3a" metalness={0.8} roughness={0.3} />
    </mesh>
    <mesh>
      <cylinderGeometry args={[0.13, 0.095, 0.34, 8]} />
      <meshBasicMaterial color="#ffe099" toneMapped={false} />
    </mesh>
    <mesh position={[0, -0.22, 0]} rotation={[Math.PI, 0, 0]}>
      <coneGeometry args={[0.11, 0.12, 8]} />
      <meshStandardMaterial color="#8f6c3a" metalness={0.8} roughness={0.3} />
    </mesh>
    <sprite scale={[1.45, 1.45, 1]}>
      <spriteMaterial map={halo} transparent opacity={0.62} blending={THREE.AdditiveBlending} depthWrite={false} />
    </sprite>
    {withLight && <pointLight position={[0, -0.15, 0]} color="#ffb24d" intensity={lightIntensity} distance={11} decay={2} />}
  </group>
);

// ---------- Scene 1: Rainy Night Street + Blender 3D Karaoke/Club + Real Puddle Mirror Reflections ----------

const StreetSet: React.FC<{clubModel: THREE.Group}> = ({clubModel}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const lounge = useMemo(() => clubMarqueeTex('VIP LOUNGE', '#ff2e97', '#ff1a8c', '#ffe2f3'), []);
  const pinkHalo = useMemo(() => glowHaloTex('rgba(255,70,170,0.85)', 'rgba(255,30,130,0.28)'), []);
  const cyanHalo = useMemo(() => glowHaloTex('rgba(60,230,255,0.85)', 'rgba(0,185,255,0.26)'), []);
  const warmHalo = useMemo(() => glowHaloTex('rgba(255,205,120,0.8)', 'rgba(255,150,60,0.24)'), []);
  const mist = useMemo(() => mistTex(), []);
  const asphaltOverlay = useMemo(() => {
    const tx = wetAsphaltOverlayTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 14);
    return tx;
  }, []);

  const clubClone = useMemo(() => clubModel.clone(true), [clubModel]);
  const pulse = 0.88 + 0.12 * Math.sin(t * 4.2);
  const pulse2 = 0.88 + 0.12 * Math.cos(t * 3.1);

  return (
    <group>
      {/* Open 3D wet city street receding along -z */}
      <NightStreet bare />

      {/* REAL-TIME PLANAR MIRROR REFLECTION UNDER WET PUDDLE-MASKED ASPHALT! */}
      <PlanarMirror width={8.2} height={48} position={[0, 0.008, -18]} color={0x505a6e} resolution={512} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -18]} receiveShadow>
        <planeGeometry args={[8.4, 48]} />
        <meshStandardMaterial map={asphaltOverlay} transparent roughness={0.35} metalness={0.15} depthWrite={false} />
      </mesh>

      {/* Real Blender-modeled 3D Karaoke / Night Club Corner Building on left sidewalk */}
      <group position={[-4.15, 0, -4.6]}>
        <primitive object={clubClone} />
        {/* Soft volumetric neon halos around 3D extruded KARAOKE & NIGHT CLUB signs */}
        <sprite position={[1.05, 3.65, -0.35]} scale={[2.4, 3.8, 1]}>
          <spriteMaterial map={pinkHalo} transparent opacity={0.22 * pulse} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <sprite position={[0.85, 3.5, 1.85]} scale={[3.0, 1.5, 1]}>
          <spriteMaterial map={cyanHalo} transparent opacity={0.22 * pulse2} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        <sprite position={[0.25, 1.5, 1.75]} scale={[2.5, 2.5, 1]}>
          <spriteMaterial map={pinkHalo} transparent opacity={0.20 * pulse} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>

      {/* Distant neon signs & city bokeh down the deep rainy street */}
      <group position={[3.6, 3.4, -12.5]} rotation={[0, -0.22, 0]}>
        <mesh>
          <planeGeometry args={[2.1, 0.62]} />
          <meshBasicMaterial map={lounge} toneMapped={false} />
        </mesh>
        <sprite position={[0, 0, 0.2]} scale={[3.4, 1.8, 1]}>
          <spriteMaterial map={pinkHalo} transparent opacity={0.44 * pulse} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>
      <group position={[-3.7, 4.2, -17.5]}>
        <mesh>
          <boxGeometry args={[0.5, 2.1, 0.12]} />
          <meshBasicMaterial color="#00d8ff" toneMapped={false} />
        </mesh>
        <sprite position={[0, 0, 0.2]} scale={[2.8, 3.6, 1]}>
          <spriteMaterial map={cyanHalo} transparent opacity={0.40 * pulse2} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      </group>

      {/* Volumetric sodium lamp halos along the rainy street */}
      {[-4.4, 4.4].flatMap((sx) =>
        [-7, -15, -25].map((sz) => (
          <sprite key={`lh-${sx}-${sz}`} position={[sx > 0 ? sx - 0.65 : sx + 0.65, 5.15, sz]} scale={[3.6, 3.6, 1]}>
            <spriteMaterial map={warmHalo} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        ))
      )}

      {/* Drifting rain mist in the deep street */}
      {[-8, -16, -24].map((mz, idx) => (
        <sprite key={mz} position={[Math.sin(t * 0.2 + idx) * 0.6, 1.4, mz]} scale={[12, 4.2, 1]}>
          <spriteMaterial map={mist} transparent opacity={0.24} depthWrite={false} />
        </sprite>
      ))}

      {/* High-contrast cinematic club lighting */}
      <directionalLight position={[-1.6, 3.8, 2.2]} intensity={0.60} color="#b8c8e8" castShadow />
      <pointLight position={[-2.6, 2.5, -3.0]} color="#ff2e97" intensity={12.0 * pulse} distance={13} decay={2} />
      <pointLight position={[-1.5, 3.1, -3.6]} color="#00e0ff" intensity={10.0 * pulse2} distance={13} decay={2} />
      <pointLight position={[2.2, 2.6, -2.8]} color="#4aa8ff" intensity={5.2} distance={10} decay={2} />
      <ambientLight intensity={0.20} color="#262040" />
    </group>
  );
};

// ---------- Scene 2: Wet Marble Mosque Courtyard + Blender 3D Sanctuary + Real Marble Mirror Reflections ----------

const MosqueCourtyardSet: React.FC<{dawn: number; mosqueModel: THREE.Group}> = ({dawn, mosqueModel}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const tileOverlay = useMemo(() => {
    const tx = marbleTileOverlayTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(14, 24);
    return tx;
  }, []);
  const stone = useMemo(() => {
    const tx = stoneTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 2);
    return tx;
  }, []);
  const sky = useMemo(() => dawnSkyTex(), []);
  const warmHalo = useMemo(() => glowHaloTex('rgba(255,215,130,0.85)', 'rgba(255,155,65,0.28)'), []);
  const mist = useMemo(() => mistTex(), []);

  const mosqueClone = useMemo(() => mosqueModel.clone(true), [mosqueModel]);
  const fogCol = useMemo(() => new THREE.Color('#13192d').lerp(new THREE.Color('#352a3f'), dawn), [dawn]);

  return (
    <group>
      <color attach="background" args={[fogCol.getStyle()]} />
      <fog attach="fog" args={[fogCol.getStyle(), 24, 76]} />

      {/* Panoramic pre-dawn sky dome */}
      <mesh position={[0, 4, -10]}>
        <sphereGeometry args={[62, 32, 20]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} />
      </mesh>

      {/* Crescent moon with soft twilight halo */}
      <group position={[-8.5, 16.5, -42]}>
        <mesh>
          <circleGeometry args={[0.82, 24]} />
          <meshBasicMaterial color="#fff6db" fog={false} />
        </mesh>
        <mesh position={[0.30, 0.16, 0.05]}>
          <circleGeometry args={[0.74, 24]} />
          <meshBasicMaterial color="#101c39" fog={false} />
        </mesh>
        <sprite scale={[5.5, 5.5, 1]}>
          <spriteMaterial map={warmHalo} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
        </sprite>
      </group>

      {/* REAL-TIME PLANAR MIRROR REFLECTION UNDER WET MARBLE COURTYARD TILES! */}
      <PlanarMirror width={24} height={44} position={[0, 0.005, -13]} color={0x586278} resolution={512} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -13]} receiveShadow>
        <planeGeometry args={[28, 48]} />
        <meshStandardMaterial map={tileOverlay} transparent roughness={0.18} metalness={0.22} depthWrite={false} />
      </mesh>

      {/* Real-time reflective water surface inside the Blender octagonal fountain at (-3.0, 0, -10.5) */}
      <PlanarMirror width={3.0} height={3.0} position={[-3.0, 0.56, -10.5]} color={0x485872} resolution={256} />

      {/* Real Blender-modeled 3D Grand Mosque Sanctuary + Ribbed Domes + Twin Minarets + Octagonal Fountain */}
      <group position={[0, 0, -22]}>
        <primitive object={mosqueClone} />
        {/* Warm golden halos spilling from carved portal & flanking mashrabiya windows */}
        <sprite position={[0, 3.0, 2.2]} scale={[7.2, 6.4, 1]}>
          <spriteMaterial map={warmHalo} transparent opacity={0.44} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
        {[-5.5, 5.5].map((wx) => (
          <sprite key={wx} position={[wx, 3.4, 1.8]} scale={[3.8, 4.8, 1]}>
            <spriteMaterial map={warmHalo} transparent opacity={0.30} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
        {/* Minaret lantern balcony halos */}
        {[-9.4, 9.4].map((mx) => (
          <sprite key={mx} position={[mx, 16.6, 0.4]} scale={[4.2, 4.2, 1]}>
            <spriteMaterial map={warmHalo} transparent opacity={0.46} blending={THREE.AdditiveBlending} depthWrite={false} />
          </sprite>
        ))}
        <pointLight position={[0, 3.5, 3.8]} color="#ffba5c" intensity={20} distance={28} decay={1.8} />
      </group>

      {/* Tall Cypress Trees flanking the courtyard & mosque */}
      <CypressTree position={[-5.3, 0, -18.5]} scale={1.15} />
      <CypressTree position={[5.3, 0, -18.5]} scale={1.1} />
      <CypressTree position={[-8.8, 0, -21.0]} scale={1.35} />
      <CypressTree position={[8.8, 0, -21.0]} scale={1.3} />
      <CypressTree position={[4.8, 0, -9.5]} scale={0.92} />

      {/* Left & Right Arched Stone Colonnades with Hanging Ornate Brass Lanterns */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 6.8, 0, 0]}>
          <mesh position={[0, 4.95, -11]} castShadow receiveShadow>
            <boxGeometry args={[2.6, 0.72, 36]} />
            <meshStandardMaterial map={stone} color="#948777" roughness={0.76} />
          </mesh>
          <mesh position={[-side * 1.15, 5.45, -11]}>
            <boxGeometry args={[0.28, 0.34, 36]} />
            <meshStandardMaterial color="#b2a490" roughness={0.68} />
          </mesh>
          <mesh position={[side * 1.1, 2.45, -11]} receiveShadow>
            <boxGeometry args={[0.42, 4.9, 36]} />
            <meshStandardMaterial map={stone} color="#6b6054" roughness={0.85} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const z = 2 - i * 4.4;
            return (
              <group key={i} position={[0, 0, z]}>
                <mesh position={[0, 0.22, 0]}>
                  <boxGeometry args={[0.62, 0.44, 0.62]} />
                  <meshStandardMaterial color="#a69a88" roughness={0.6} />
                </mesh>
                <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.20, 0.24, 4.1, 16]} />
                  <meshStandardMaterial color="#c2b7a6" roughness={0.42} />
                </mesh>
                <mesh position={[0, 4.35, 0]}>
                  <boxGeometry args={[0.64, 0.28, 0.64]} />
                  <meshStandardMaterial color="#b2a490" roughness={0.55} />
                </mesh>
                <mesh position={[0, 3.78, -2.2]} rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[1.65, 0.20, 10, 20, Math.PI]} />
                  <meshStandardMaterial map={stone} color="#a49786" roughness={0.72} />
                </mesh>
                {i < 6 && (
                  <HangingLantern
                    position={[-side * 0.12, 3.25, -2.2]}
                    chainLen={1.1}
                    halo={warmHalo}
                    withLight={i < 4}
                    lightIntensity={6.0}
                  />
                )}
              </group>
            );
          })}
        </group>
      ))}

      {/* Soft pre-dawn ground mist */}
      {[-6, -13, -18].map((mz, idx) => (
        <sprite key={mz} position={[Math.cos(t * 0.25 + idx) * 0.8, 1.1, mz]} scale={[14, 3.6, 1]}>
          <spriteMaterial map={mist} transparent opacity={0.20} depthWrite={false} />
        </sprite>
      ))}

      {/* Cinematic pre-dawn lighting */}
      <hemisphereLight args={['#6280bc', '#2a2018', 0.88 + 0.35 * dawn]} />
      <ambientLight intensity={0.28 + 0.14 * dawn} color="#7690c4" />
      <directionalLight position={[6, 14, 8]} intensity={0.75 + 0.55 * dawn} color="#d4dcff" castShadow />
      <directionalLight position={[-4, 10, -18]} intensity={1.8 + 1.1 * dawn} color="#ffba66" />
      <Rain frame={frame} count={150} />
    </group>
  );
};

// ---------- Scene 3: Blender 3D Mosque Interior Sanctuary + Volumetric Golden Dawn God-Rays ----------

const MosqueHallSet: React.FC<{dawn: number; hallModel: THREE.Group}> = ({dawn, hallModel}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const stone = useMemo(() => {
    const tx = stoneTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const carpet = useMemo(() => {
    const tx = carpetTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(6, 6);
    return tx;
  }, []);
  const warmHalo = useMemo(() => glowHaloTex('rgba(255,222,145,0.9)', 'rgba(255,165,70,0.32)'), []);
  const rayTex = useMemo(() => godRayTex(), []);
  const hallClone = useMemo(() => hallModel.clone(true), [hallModel]);

  const motes = useMemo(() => {
    const r = prng(91);
    return Array.from({length: 55}, () => ({
      x: (r() - 0.5) * 5.2,
      y: 0.35 + r() * 3.8,
      z: -5.2 + r() * 6.8,
      s: 0.014 + r() * 0.022,
      p: r() * Math.PI * 2,
    }));
  }, []);

  const dawnWinCol = useMemo(
    () => new THREE.Color('#6a82b5').lerp(new THREE.Color('#ffe09a'), dawn),
    [dawn]
  );

  return (
    <group>
      <color attach="background" args={['#090e1a']} />
      <fog attach="fog" args={['#0f1524', 7.5, 22]} />

      {/* Woven mosque prayer carpet floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[20, 22]} />
        <meshStandardMaterial map={carpet} roughness={0.88} />
      </mesh>
      {/* Golden dawn sunlight pool on the carpet */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.25, 0.012, -0.5]}>
        <planeGeometry args={[4.4, 4.8]} />
        <meshBasicMaterial
          map={warmHalo}
          transparent
          opacity={0.18 + 0.36 * dawn}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ceiling & Side Walls enclosing the sanctuary */}
      <mesh position={[0, 7.6, -2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#18151d" roughness={0.9} />
      </mesh>
      {[-6.4, 6.4].map((sx) => (
        <mesh key={sx} position={[sx, 4.0, -2]} rotation={[0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          <planeGeometry args={[16, 8.2]} />
          <meshStandardMaterial map={stone} color="#4d463e" roughness={0.86} />
        </mesh>
      ))}

      {/* Glowing dawn sky plane directly behind the real 3D perforated mashrabiya window openings */}
      <mesh position={[0, 3.6, -7.1]}>
        <planeGeometry args={[11.5, 6.4]} />
        <meshBasicMaterial color={dawnWinCol} toneMapped={false} />
      </mesh>

      {/* Real Blender-modeled 3D Mosque Hall: Recessed Carved Mihrab, 3D Perforated Mashrabiya Windows,
          Receding Fluted Marble Colonnade + Pointed Arches, 2-Tier Brass Chandelier & Carved Rehal */}
      <primitive object={hallClone} />

      {/* Warm additive glow halos on chandelier & flanking windows */}
      <sprite position={[0, 4.25, -3.2]} scale={[4.4, 2.8, 1]}>
        <spriteMaterial map={warmHalo} transparent opacity={0.48} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      {[-2.9, 2.9].map((wx) => (
        <sprite key={wx} position={[wx, 3.5, -6.1]} scale={[4.6, 5.8, 1]}>
          <spriteMaterial map={warmHalo} transparent opacity={0.30 + 0.35 * dawn} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      ))}
      <pointLight position={[0, 3.85, -3.2]} color="#ffbe68" intensity={10.5} distance={15} decay={2} />
      <pointLight position={[0, 1.9, -5.6]} color="#ffc270" intensity={5.2} distance={8} decay={2} />

      {/* Flanking Hanging Brass Lanterns */}
      <HangingLantern position={[-1.95, 3.1, -2.5]} chainLen={2.2} halo={warmHalo} withLight lightIntensity={5.0} scale={0.95} />
      <HangingLantern position={[1.95, 3.1, -2.5]} chainLen={2.2} halo={warmHalo} withLight lightIntensity={5.0} scale={0.95} />

      {/* Dramatic Diagonal Volumetric Sunrise God-Rays streaming through the real 3D mashrabiya windows */}
      {[
        {pos: [-1.15, 2.7, -2.8] as [number, number, number], rot: [0.18, 0.22, -0.38] as [number, number, number], w: 1.7},
        {pos: [0.35, 2.85, -2.3] as [number, number, number], rot: [0.20, 0.16, -0.34] as [number, number, number], w: 2.15},
        {pos: [1.65, 2.75, -2.6] as [number, number, number], rot: [0.18, 0.12, -0.36] as [number, number, number], w: 1.8},
        {pos: [-0.25, 2.55, -0.9] as [number, number, number], rot: [0.22, 0.18, -0.35] as [number, number, number], w: 1.95},
      ].map((beam, i) => (
        <mesh key={i} position={beam.pos} rotation={beam.rot}>
          <planeGeometry args={[beam.w, 7.6]} />
          <meshBasicMaterial
            map={rayTex}
            transparent
            opacity={(0.12 + 0.28 * dawn) * (0.88 + 0.12 * Math.sin(t * 0.8 + i * 1.4))}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Floating golden dust motes */}
      {motes.map((m, i) => (
        <mesh key={i} position={[m.x + Math.sin(t * 0.42 + m.p) * 0.14, m.y + Math.cos(t * 0.34 + m.p) * 0.10, m.z]}>
          <sphereGeometry args={[m.s, 6, 6]} />
          <meshBasicMaterial color="#ffe49e" transparent opacity={0.34 + 0.56 * dawn} toneMapped={false} />
        </mesh>
      ))}

      {/* High-contrast Dawn Chiaroscuro Lighting */}
      <ambientLight intensity={0.22 + 0.08 * dawn} color="#4d628c" />
      <directionalLight position={[3.2, 5.2, -3.5]} intensity={1.35 + 1.85 * dawn} color="#ffd082" castShadow />
      <directionalLight position={[-2.2, 2.8, 2.8]} intensity={0.55 + 0.25 * dawn} color="#ffdcb0" />
      <pointLight position={[0.2, 2.1, -1.6]} color="#ffc872" intensity={4.2 + 4.5 * dawn} distance={9} decay={2} />
    </group>
  );
};

// ---------- Unified Switcher ----------

export const AshoitukaSet: React.FC<{place: AshPlace; dawn: number; models: AshSetModels}> = ({place, dawn, models}) => {
  if (place === 'street') return <StreetSet clubModel={models.club} />;
  if (place === 'courtyard') return <MosqueCourtyardSet dawn={dawn} mosqueModel={models.mosque} />;
  return <MosqueHallSet dawn={dawn} hallModel={models.hall} />;
};
