import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {useCurrentFrame} from 'remotion';
import {Env} from '../d01/common';
import {canvasTex, prng} from '../warung/textures';
import {AtmosphericSkyDome, VolumetricGodRay, RainRippleOverlay} from '../shaders/CinemaShaders';
import {FPS} from '../../config';

// ---------- High-Detail Procedural PBR Textures (Diffuse + Bump + Roughness) ----------

const wetEarthTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(5339);
    g.fillStyle = '#251a12';
    g.fillRect(0, 0, 512, 512);
    // Organic soil clods & humus mottling
    for (let i = 0; i < 6500; i++) {
      const dark = r() < 0.55;
      g.fillStyle = dark
        ? `rgba(14,9,6,${0.08 + r() * 0.16})`
        : `rgba(92,68,46,${0.05 + r() * 0.12})`;
      const s = 1 + r() * 6;
      g.fillRect(r() * 512, r() * 512, s, s * (0.7 + r() * 0.6));
    }
    // Tiny fallen dry grass bits & pebbles
    for (let i = 0; i < 180; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(128,112,78,0.22)' : 'rgba(62,78,42,0.18)';
      g.fillRect(r() * 512, r() * 512, 2 + r() * 8, 1.5);
    }
  });

const microBumpTex = (seed: number, streaks = false) =>
  canvasTex(256, 256, (g) => {
    const r = prng(seed);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    if (streaks) {
      // Wood grain fiber lines for weathered timber & bamboo
      for (let i = 0; i < 420; i++) {
        const v = Math.floor(70 + r() * 120);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, r() * 256, 256, 1 + r() * 2.5);
      }
    } else {
      // Granular soil/clay/stone micro-relief
      for (let i = 0; i < 4000; i++) {
        const v = Math.floor(50 + r() * 165);
        g.fillStyle = `rgb(${v},${v},${v})`;
        const s = 1 + r() * 4;
        g.fillRect(r() * 256, r() * 256, s, s);
      }
    }
  });

const warmHaloTex = () =>
  canvasTex(256, 256, (g) => {
    const rad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
    rad.addColorStop(0, 'rgba(255,220,132,0.92)');
    rad.addColorStop(0.35, 'rgba(255,148,48,0.34)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 256, 256);
  });

// ---------- Real-Time Mirror Rain Puddle ----------

const PuddleMirror: React.FC<{position: [number, number, number]; size: [number, number]}> = ({position, size}) => {
  const reflector = useMemo(() => {
    const ref = new Reflector(new THREE.PlaneGeometry(size[0], size[1]), {
      clipBias: 0.004,
      textureWidth: 512,
      textureHeight: 512,
      color: 0x526478,
    });
    ref.rotation.x = -Math.PI / 2;
    return ref;
  }, [size]);
  return <primitive object={reflector} position={position} />;
};

// ---------- Procedural Botanical Veined Leaf Texture (Midrib + Lateral Veins + Chlorophyll Gradient) ----------

const veinedLeafTex = () =>
  canvasTex(128, 256, (g) => {
    const grad = g.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0, '#224c14');
    grad.addColorStop(0.55, '#3b7c22');
    grad.addColorStop(1, '#78b838');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 256);
    // Central midrib vein
    g.strokeStyle = 'rgba(182,224,110,0.68)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(64, 256);
    g.lineTo(64, 14);
    g.stroke();
    // Delicate diagonal lateral veins
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(165,212,96,0.42)';
    for (let y = 230; y >= 38; y -= 26) {
      g.beginPath();
      g.moveTo(64, y);
      g.quadraticCurveTo(36, y - 10, 10, y - 26);
      g.moveTo(64, y);
      g.quadraticCurveTo(92, y - 10, 118, y - 26);
      g.stroke();
    }
  });

// ---------- Living 3D Botanical Sprouts (Curved Pointed Veined Leaves) + 160+ Swaying Wild Grass Blades! ----------

const SproutsGrowth: React.FC<{growth: number; dawn: number}> = ({growth, dawn}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  // Wind gust strength synced with dramatic audio gusts (2.2s, 8.5s, 15.2s, 22.8s)
  const wind =
    0.45 +
    0.55 * Math.exp(-(((t - 2.2) / 1.8) ** 2)) +
    0.65 * Math.exp(-(((t - 8.5) / 2.2) ** 2)) +
    0.55 * Math.exp(-(((t - 15.2) / 2.4) ** 2)) +
    0.70 * Math.exp(-(((t - 22.8) / 2.6) ** 2));

  const leafTex = useMemo(() => veinedLeafTex(), []);

  // Curved, pointed real botanical leaf mesh (arched down naturally at the tip!)
  const leafGeo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(0.032, 0.035, 0.038, 0.095, 0, 0.145);
    sh.bezierCurveTo(-0.038, 0.095, -0.032, 0.035, 0, 0);
    const geo = new THREE.ShapeGeometry(sh, 10);
    const pos = geo.attributes.position;
    const uvs = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const frac = ly / 0.145;
      // Organic V-fold along midrib + gentle downward droop toward tip!
      const bendZ = -0.048 * frac * frac + Math.abs(lx) * 0.22;
      pos.setZ(i, bendZ);
      uvs.setXY(i, (lx / 0.076) + 0.5, frac);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Tapered curved grass blade geometry
  const grassGeo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.008, 0);
    sh.lineTo(0.008, 0);
    sh.quadraticCurveTo(0.004, 0.12, 0, 0.22);
    sh.quadraticCurveTo(-0.004, 0.12, -0.008, 0);
    const geo = new THREE.ShapeGeometry(sh, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ly = pos.getY(i);
      const frac = ly / 0.22;
      pos.setZ(i, -0.055 * frac * frac);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const plants = useMemo(() => {
    const r = prng(5340);
    const list: {x: number; y: number; z: number; rot: number; sc: number; phase: number}[] = [];
    const rows = [
      {z: 0.35, y: 0.19, xMin: -1.4, xMax: 2.1, count: 12},
      {z: -0.88, y: 0.21, xMin: -1.3, xMax: 2.3, count: 14},
      {z: -2.08, y: 0.19, xMin: -0.4, xMax: 2.6, count: 10},
      {z: -3.25, y: 0.18, xMin: -0.2, xMax: 2.7, count: 9},
    ];
    for (const row of rows) {
      for (let i = 0; i < row.count; i++) {
        const k = i / Math.max(1, row.count - 1);
        list.push({
          x: row.xMin + k * (row.xMax - row.xMin) + (r() - 0.5) * 0.16,
          y: row.y,
          z: row.z + (r() - 0.5) * 0.32,
          rot: r() * Math.PI * 2,
          sc: 0.85 + r() * 0.52,
          phase: r() * Math.PI * 2,
        });
      }
    }
    return list;
  }, []);

  // 165 wild countryside grass blades framing soil bed edges, saung posts & bamboo fence!
  const grass = useMemo(() => {
    const r = prng(5349);
    const list: {x: number; z: number; rot: number; sc: number; phase: number; dark: boolean}[] = [];
    for (let i = 0; i < 165; i++) {
      const zone = i % 3;
      let gx = 0;
      let gz = 0;
      if (zone === 0) {
        // Along soil bed borders & around saung footing
        gx = -2.8 + r() * 5.6;
        gz = -3.8 + r() * 4.4;
      } else if (zone === 1) {
        // Lush wild grass along the back bamboo fence
        gx = -3.8 + r() * 7.8;
        gz = -4.9 + r() * 0.85;
      } else {
        // Foreground tufts framing lower corners
        gx = -1.8 + r() * 4.4;
        gz = 0.05 + r() * 0.85;
      }
      list.push({x: gx, z: gz, rot: r() * Math.PI * 2, sc: 0.65 + r() * 0.95, phase: r() * Math.PI * 2, dark: r() < 0.45});
    }
    return list;
  }, []);

  return (
    <group>
      {/* Wild swaying countryside grass blades */}
      {grass.map((gb, i) => {
        const sway = (0.14 + 0.16 * wind) * Math.sin(t * 2.8 + gb.phase);
        return (
          <mesh
            key={`gr-${i}`}
            geometry={grassGeo}
            position={[gb.x, 0.01, gb.z]}
            rotation={[sway, gb.rot, sway * 0.4]}
            scale={[1, gb.sc, 1]}
          >
            <meshStandardMaterial
              color={gb.dark ? '#284a18' : '#3e6e22'}
              roughness={0.58}
              side={THREE.DoubleSide}
            />
          </mesh>
        );
      })}

      {/* Hero Growing 3D Botanical Plants with Veined Pointed Leaves & Morning Dew! */}
      {growth > 0.01 &&
        plants.map((p, i) => {
          const g = Math.max(0.04, Math.min(1.32, growth * p.sc));
          const sway = (0.06 + 0.09 * wind) * Math.sin(t * 2.4 + p.phase) * g;
          return (
            <group key={i} position={[p.x, p.y - 0.02, p.z]} rotation={[sway, p.rot, sway * 0.5]} scale={g}>
              {/* Tapered organic stem */}
              <mesh position={[0, 0.085, 0]} castShadow>
                <cylinderGeometry args={[0.005, 0.011, 0.17, 6]} />
                <meshStandardMaterial color="#34631e" roughness={0.58} />
              </mesh>
              {/* 6 fanned curved botanical veined leaves (3 lower mature + 3 upper fresh shoots) */}
              {[0, 1, 2, 3, 4, 5].map((li) => {
                const upper = li >= 3;
                const ang = (li % 3) * ((Math.PI * 2) / 3) + (upper ? 1.05 : 0.0);
                const hOff = upper ? 0.145 : 0.095;
                const tilt = upper ? 0.58 : 0.88;
                const lsc = upper ? 0.82 : 1.08;
                return (
                  <mesh
                    key={li}
                    geometry={leafGeo}
                    position={[0, hOff, 0]}
                    rotation={[tilt, ang, 0]}
                    scale={lsc}
                    castShadow
                  >
                    <meshStandardMaterial
                      map={leafTex}
                      roughness={0.38}
                      side={THREE.DoubleSide}
                      emissive="#325912"
                      emissiveIntensity={0.22 * dawn}
                    />
                  </mesh>
                );
              })}
              {/* Glistening morning dewdrop catching golden sunrise */}
              {dawn > 0.42 && (
                <mesh position={[0.026, 0.165, 0.015]}>
                  <sphereGeometry args={[0.0075, 8, 8]} />
                  <meshStandardMaterial color="#fffbe8" roughness={0.04} metalness={0.1} emissive="#ffe296" emissiveIntensity={0.95 * dawn} />
                </mesh>
              )}
            </group>
          );
        })}
    </group>
  );
};

// ---------- Falling 3D Rain Streaks (10s .. 20s) ----------

const RainStreaks: React.FC<{intensity: number}> = ({intensity}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const drops = useMemo(() => {
    const r = prng(5341);
    return Array.from({length: 110}, () => ({
      x: (r() - 0.5) * 8.0,
      y0: r() * 5.2,
      z: -4.2 + r() * 6.8,
      speed: 5.5 + r() * 2.8,
      len: 0.20 + r() * 0.16,
    }));
  }, []);

  if (intensity <= 0.02) return null;

  return (
    <group>
      {drops.map((d, i) => {
        const y = ((d.y0 - t * d.speed) % 5.2 + 5.2) % 5.2;
        return (
          <mesh key={i} position={[d.x, y, d.z]} rotation={[0, 0, 0.06]}>
            <cylinderGeometry args={[0.0022, 0.0022, d.len, 4]} />
            <meshBasicMaterial color="#c8dcf5" transparent opacity={0.34 * intensity} depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
};

// ---------- Living Storm Lantern Light on Wooden Saung Eave ----------

const StormLanternLight: React.FC<{dawn: number; halo: THREE.CanvasTexture}> = ({dawn, halo}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const flick = 0.92 + 0.08 * Math.sin(t * 10.5) + 0.05 * Math.cos(t * 17.3);
  const dim = Math.max(0.28, 1.0 - dawn * 0.65);
  return (
    <group position={[-1.05, 2.02, -1.92]}>
      <sprite scale={[0.78 * flick, 0.78 * flick, 1]}>
        <spriteMaterial map={halo} transparent opacity={0.55 * dim * flick} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <pointLight position={[0, -0.05, 0.12]} color="#ff9d3b" intensity={5.2 * dim * flick} distance={9.5} decay={1.85} castShadow />
    </group>
  );
};

// ---------- Main Hyper-Detailed PBR Field Set ----------

export const Najm39Set: React.FC<{
  model: THREE.Group;
  dawn: number;
  rain: number;
  growth: number;
}> = ({model, dawn, rain, growth}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;

  const earthMap = useMemo(() => {
    const tx = wetEarthTex();
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(9, 9);
    return tx;
  }, []);
  const earthBump = useMemo(() => {
    const tx = microBumpTex(501, false);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(9, 9);
    return tx;
  }, []);
  const woodBump = useMemo(() => {
    const tx = microBumpTex(502, true);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    return tx;
  }, []);
  const stoneBump = useMemo(() => {
    const tx = microBumpTex(503, false);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 4);
    return tx;
  }, []);
  const halo = useMemo(() => warmHaloTex(), []);

  // Clone ladang_hero.glb and inject real PBR bump/roughness micro-detail onto wood, clay tiles, soil & stones!
  const clone = useMemo(() => {
    const g = model.clone(true);
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat || !mat.isMeshStandardMaterial) return;
      const n = mat.name || '';
      if (n.includes('Timber') || n.includes('Plank') || n.includes('Bamboo') || n.includes('Bark')) {
        mat.bumpMap = woodBump;
        mat.bumpScale = 0.032;
      } else if (n.includes('Soil')) {
        mat.map = earthMap;
        mat.bumpMap = earthBump;
        mat.bumpScale = 0.055;
        mat.color.set('#b8a490');
      } else if (n.includes('Tile') || n.includes('Stone') || n.includes('Burlap') || n.includes('Terracotta')) {
        mat.bumpMap = stoneBump;
        mat.bumpScale = 0.024;
      }
      mat.needsUpdate = true;
    });
    return g;
  }, [model, earthMap, earthBump, woodBump, stoneBump]);

  // Floating golden morning mist/pollen motes catching the sunrise beams
  const motes = useMemo(() => {
    const r = prng(5342);
    return Array.from({length: 44}, () => ({
      x: -2.8 + r() * 6.0,
      y: 0.45 + r() * 3.0,
      z: -4.2 + r() * 4.5,
      s: 0.0045 + r() * 0.006,
      p: r() * Math.PI * 2,
    }));
  }, []);

  // Smooth fog transition: misty indigo blue-hour -> warm golden-amber morning haze
  const fogColor = useMemo(() => {
    const cNight = new THREE.Color('#131b2c');
    const cDawn = new THREE.Color('#6b5542');
    return '#' + cNight.lerp(cDawn, dawn).getHexString();
  }, [dawn]);

  return (
    <group>
      <Env intensity={0.26 + 0.22 * dawn} />
      <AtmosphericSkyDome dawn={dawn} />
      <fog attach="fog" args={[fogColor, 10, 34]} />

      {/* Rich PBR Loam Earth Ground Plane with Bump Relief & Rain Wetness Roughness */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial
          map={earthMap}
          bumpMap={earthBump}
          bumpScale={0.045}
          roughness={0.86 - 0.34 * Math.max(rain, 0.35)}
          metalness={0.04}
        />
      </mesh>

      {/* Real-Time Mirror Rain Puddle nestled cleanly between Bed_Front and Bed_Hero! */}
      <PuddleMirror position={[0.55, 0.014, -0.26]} size={[3.8, 0.56]} />
      <RainRippleOverlay
        position={[0.55, 0.017, -0.26]}
        size={[3.8, 0.56]}
        opacity={0.14 + 0.34 * rain}
      />

      {/* Solid Blender-modeled Field: 4 Displaced Soil Beds, 58 Rocks, Wooden Saung with 72 Clay Tiles, Cangkul, Bamboo Fence & 5 Multi-Branch Trees */}
      <primitive object={clone} />

      {/* Living 3D Growing Sprouts & Dewy Morning Leaves */}
      <SproutsGrowth growth={growth} dawn={dawn} />

      {/* Falling 3D Rain Streaks */}
      <RainStreaks intensity={rain} />

      {/* Warm Flickering Iron-and-Glass Storm Lantern */}
      <StormLanternLight dawn={dawn} halo={halo} />

      {/* Custom GLSL Shimmering Volumetric Golden Sunrise God-Rays piercing through the trees! */}
      {dawn > 0.32 && (
        <>
          <VolumetricGodRay position={[-0.95, 2.85, -3.2]} rotation={[0.18, 0.16, -0.40]} size={[1.85, 7.6]} opacity={0.34 * dawn} />
          <VolumetricGodRay position={[0.75, 2.95, -2.8]} rotation={[0.20, 0.12, -0.38]} size={[2.20, 7.8]} opacity={0.40 * dawn} />
          <VolumetricGodRay position={[2.25, 2.80, -3.1]} rotation={[0.18, 0.08, -0.36]} size={[1.80, 7.4]} opacity={0.32 * dawn} />
        </>
      )}

      {/* Fine Golden Morning Mist / Pollen Motes */}
      {dawn > 0.35 &&
        motes.map((m, i) => (
          <mesh key={i} position={[m.x + Math.sin(t * 0.45 + m.p) * 0.12, m.y + Math.cos(t * 0.35 + m.p) * 0.08, m.z]}>
            <sphereGeometry args={[m.s, 6, 6]} />
            <meshBasicMaterial color="#ffe7a6" transparent opacity={0.48 * dawn} toneMapped={false} />
          </mesh>
        ))}

      {/* Cinematic Pre-Dawn -> Golden Sunrise PBR Lighting */}
      <hemisphereLight
        args={[dawn > 0.45 ? '#ffd6a1' : '#5878a8', '#2a2016', 0.48 + 0.45 * dawn]}
      />
      <ambientLight intensity={0.22 + 0.12 * dawn} color={dawn > 0.45 ? '#7c6b58' : '#3a4a66'} />
      {/* Cool moon / mist rim light */}
      <directionalLight position={[-4.5, 5.5, 3.8]} intensity={0.95 * (1 - 0.5 * dawn)} color="#7ba4db" />
      {/* Molten golden sunrise key light raking low through the trees & soil ridges */}
      <directionalLight
        position={[5.5, 2.6 + 2.4 * dawn, -5.8]}
        intensity={0.45 + 3.1 * dawn}
        color="#ffbe68"
        castShadow
      />
      {/* Gentle warm fill so farmer's face & clothing read richly in PBR */}
      <directionalLight position={[1.8, 2.4, 3.5]} intensity={0.45 + 0.40 * dawn} color="#ffdcb0" />
    </group>
  );
};
