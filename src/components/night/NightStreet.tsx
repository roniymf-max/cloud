import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {canvasTex, prng} from '../warung/textures';
import {Rain} from '../World';
import {Env} from '../d01/common';

/**
 * A real-feeling wet city street at night, in 3D. Worn plaster and brick facades with real window
 * frames, sills, balconies, air-conditioners, pipes and shop fronts; sodium street lamps; power poles
 * with sagging wires; wet asphalt with puddles that reflect the environment; a parked car; a tram.
 * The street runs away from the viewer along -z.
 */

const SODIUM = '#ffb36b';
const SHOP = ['#ffd9a0', '#ffe7c2', '#c9f0ff', '#ffcf8a'];

// ---------- textures ----------

/** worn wall: base colour, mottled stains, vertical rain streaks from the parapet */
const wallTex = (seed: number, base: string, brick: boolean) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    if (brick) {
      g.strokeStyle = 'rgba(40,20,15,0.35)';
      g.lineWidth = 2;
      for (let y = 0; y < 512; y += 16) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
        const off = (Math.floor(y / 16) % 2) * 24;
        for (let x = off; x < 512; x += 48) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke();
        }
      }
    }
    for (let i = 0; i < 1400; i++) {
      const v = r();
      g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.03 + r() * 0.07})` : `rgba(255,255,255,${0.02 + r() * 0.04})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 4);
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * 512, w = 6 + r() * 30, h = 120 + r() * 380;
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, 'rgba(20,18,16,0.32)');
      grd.addColorStop(1, 'rgba(20,18,16,0)');
      g.fillStyle = grd;
      g.fillRect(x, 0, w, h);
    }
  });

/** asphalt with fine grain and a few patches */
const asphaltTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(7);
    g.fillStyle = '#23272b';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = r();
      g.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.12 + r() * 0.2})` : `rgba(200,210,220,${0.03 + r() * 0.06})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(10,12,14,${0.2 + r() * 0.2})`;
      g.beginPath();
      g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 10 + r() * 30, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

/** sidewalk slabs with joints */
const slabTex = () =>
  canvasTex(256, 256, (g) => {
    const r = prng(3);
    g.fillStyle = '#4a4d52';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(15,15,15,0.7)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)';
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
  });

/** facade with window grid: every window has a frame, sill, curtain or blind, and some are lit */
const facadeWindowTex = (seed: number, cols: number, rows: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.clearRect(0, 0, 512, 512);
    const cw = 512 / cols, rh = 512 / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * cw + cw * 0.18, y = j * rh + rh * 0.2, w = cw * 0.64, h = rh * 0.6;
        const lit = r() < 0.5;
        // sill
        g.fillStyle = 'rgba(210,205,195,0.85)';
        g.fillRect(x - 4, y + h, w + 8, 6);
        // frame
        g.fillStyle = '#2a2d31';
        g.fillRect(x - 3, y - 3, w + 6, h + 6);
        if (lit) {
          const grd = g.createLinearGradient(0, y, 0, y + h);
          grd.addColorStop(0, '#ffe2a8');
          grd.addColorStop(1, '#ffb864');
          g.fillStyle = grd;
          g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(120,80,40,0.35)';
          if (r() < 0.6) g.fillRect(x, y + h * 0.4, w, h * 0.6); // half-drawn blind
        } else {
          g.fillStyle = '#1c2530';
          g.fillRect(x, y, w, h);
          g.fillStyle = 'rgba(120,150,180,0.25)';
          g.fillRect(x + w * 0.15, y, w * 0.25, h);
        }
        // mullion
        g.fillStyle = '#2a2d31';
        g.fillRect(x + w / 2 - 1.5, y, 3, h);
      }
    }
  });

/** shop awning with stripes */
const awningTex = (c1: string, c2: string) =>
  canvasTex(256, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? c1 : c2;
      g.fillRect(i * 32, 0, 32, 64);
    }
  });

// ---------- parts ----------

const Building: React.FC<{x: number; z0: number; len: number; floors: number; seed: number; base: string; brick: boolean; side: number}> = ({
  x, z0, len, floors, seed, base, brick, side,
}) => {
  const r = useMemo(() => prng(seed * 13 + 5), [seed]);
  const wall = useMemo(() => wallTex(seed, base, brick), [seed, base, brick]);
  const winTex = useMemo(() => facadeWindowTex(seed + 1, Math.max(2, Math.round(len / 1.8)), floors), [seed, len, floors]);
  const H = floors * 3.2;
  const depth = 6;
  const zc = z0 - len / 2;
  const frontX = x; // the street-facing plane
  const balconies: {z: number; y: number}[] = [];
  const acs: {z: number; y: number}[] = [];
  for (let f = 1; f < floors; f++) {
    for (let z = z0 - 1.5; z > z0 - len + 1; z -= 3.6) {
      if (r() < 0.22) balconies.push({z, y: f * 3.2});
      else if (r() < 0.12) acs.push({z, y: f * 3.2 + 1.2});
    }
  }
  return (
    <group>
      {/* the building mass */}
      <mesh position={[x + side * depth / 2, H / 2, zc]} castShadow receiveShadow>
        <boxGeometry args={[depth, H, len]} />
        <meshStandardMaterial color="#ffffff" map={wall} roughness={0.88} />
      </mesh>
      {/* window grid on the street face */}
      <mesh position={[frontX - side * 0.02, H / 2 + 0.2, zc]} rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
        <planeGeometry args={[len, H - 0.6]} />
        <meshStandardMaterial map={winTex} transparent alphaTest={0.05} roughness={0.6} emissive="#ffffff" emissiveMap={winTex} emissiveIntensity={0.35} />
      </mesh>
      {/* parapet and roof cap */}
      <mesh position={[x - side * 0.25, H + 0.25, zc]}>
        <boxGeometry args={[0.5, 0.5, len]} />
        <meshStandardMaterial color="#5a5e63" roughness={0.7} />
      </mesh>
      {/* shop front at ground level: a glass window with warm light, a door, a striped awning */}
      {Array.from({length: Math.max(1, Math.floor(len / 4.5))}).map((_, i) => {
        const z = z0 - 1.2 - i * 4.2;
        const col = SHOP[Math.floor(r() * SHOP.length)];
        const awn = awningTex(r() < 0.5 ? '#7a2b2b' : '#2b4a6e', '#e7dfd0');
        return (
          <group key={i} position={[x - side * 0.0, 0, z]}>
            <mesh position={[-side * 0.02, 1.4, 0]}>
              <boxGeometry args={[0.05, 2.2, 3.2]} />
              <meshStandardMaterial color="#202428" roughness={0.3} metalness={0.4} />
            </mesh>
            <mesh position={[-side * 0.04, 1.4, 0]}>
              <planeGeometry args={[3.0, 2.0]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.1} toneMapped={false} />
            </mesh>
            <mesh position={[-side * 0.36, 2.9, 0]} rotation={[0.35, 0, 0]} castShadow>
              <boxGeometry args={[0.5, 0.04, 3.6]} />
              <meshStandardMaterial map={awn} roughness={0.8} />
            </mesh>
            <mesh position={[-side * 0.02, 1.0, 2.2]}>
              <boxGeometry args={[0.06, 2.0, 0.95]} />
              <meshStandardMaterial color="#3a2a22" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
      {/* balconies: a slab with a railing */}
      {balconies.map((b, i) => (
        <group key={'b' + i} position={[x - side * 0.6, b.y, b.z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.2, 0.12, 2.6]} />
            <meshStandardMaterial color="#6c6f74" roughness={0.7} />
          </mesh>
          <mesh position={[-side * 0.55, 0.5, 0]}>
            <boxGeometry args={[0.04, 0.9, 2.6]} />
            <meshStandardMaterial color="#1c1f22" roughness={0.5} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.5, 1.3]}>
            <boxGeometry args={[1.2, 0.9, 0.04]} />
            <meshStandardMaterial color="#1c1f22" roughness={0.5} metalness={0.6} />
          </mesh>
        </group>
      ))}
      {/* air-conditioner units */}
      {acs.map((a, i) => (
        <mesh key={'a' + i} position={[x - side * 0.3, a.y, a.z]} castShadow>
          <boxGeometry args={[0.7, 0.55, 0.9]} />
          <meshStandardMaterial color="#c9ccd0" roughness={0.6} metalness={0.2} />
        </mesh>
      ))}
      {/* a drainpipe at each end of the block */}
      {[z0 - 0.3, z0 - len + 0.3].map((z, i) => (
        <mesh key={'p' + i} position={[x - side * 0.4, H / 2, z]}>
          <cylinderGeometry args={[0.07, 0.07, H, 8]} />
          <meshStandardMaterial color="#3d4247" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
};

const StreetLamp: React.FC<{x: number; z: number}> = ({x, z}) => {
  const armX = x > 0 ? -1.3 : 1.3;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 3.6, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 7.2, 10]} />
        <meshStandardMaterial color="#2d3136" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[armX / 2, 7.1, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, Math.abs(armX), 8]} />
        <meshStandardMaterial color="#2d3136" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[armX, 6.95, 0]}>
        <boxGeometry args={[0.45, 0.12, 0.3]} />
        <meshStandardMaterial color="#2d3136" roughness={0.5} metalness={0.6} />
      </mesh>
      <mesh position={[armX, 6.88, 0]}>
        <boxGeometry args={[0.4, 0.04, 0.26]} />
        <meshStandardMaterial color={SODIUM} emissive={SODIUM} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <spotLight position={[armX, 6.8, 0]} target-position={[armX * 0.6, 0, z * 0 + 1.5]} color={SODIUM} intensity={22} angle={0.9} penumbra={0.7} distance={16} decay={1.7} />
    </group>
  );
};

const PowerPole: React.FC<{x: number; z: number}> = ({x, z}) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 4.5, 0]} castShadow>
      <cylinderGeometry args={[0.1, 0.14, 9, 8]} />
      <meshStandardMaterial color="#4a3a2e" roughness={0.9} />
    </mesh>
    <mesh position={[0, 8.2, 0]}>
      <boxGeometry args={[1.6, 0.1, 0.1]} />
      <meshStandardMaterial color="#3a2c22" roughness={0.9} />
    </mesh>
  </group>
);

/** a thin wire that sags between two points */
const Wire: React.FC<{a: [number, number, number]; b: [number, number, number]; sag: number}> = ({a, b, sag}) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * Math.sin(Math.PI * t), a[2] + (b[2] - a[2]) * t));
  }
  const geo = useMemo(() => new THREE.BufferGeometry().setFromPoints(pts), []);
  return (
    <primitive object={new THREE.Line(geo, new THREE.LineBasicMaterial({color: '#0c0c0e'}))} />
  );
};

const ParkedCar: React.FC<{x: number; z: number; color: string}> = ({x, z, color}) => (
  <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
    <mesh position={[0, 0.55, 0]} castShadow>
      <boxGeometry args={[1.8, 0.7, 4.2]} />
      <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={1} clearcoatRoughness={0.08} />
    </mesh>
    <mesh position={[0, 1.2, -0.3]} castShadow>
      <boxGeometry args={[1.6, 0.6, 2.2]} />
      <meshStandardMaterial color="#14181c" roughness={0.1} metalness={0.5} />
    </mesh>
    {[[-0.8, 1.4], [0.8, 1.4], [-0.8, -1.4], [0.8, -1.4]].map(([wx, wz], i) => (
      <mesh key={i} position={[wx, 0.32, wz]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.32, 0.32, 0.22, 14]} />
        <meshStandardMaterial color="#111" roughness={0.9} />
      </mesh>
    ))}
  </group>
);

/** a flat puddle that catches the environment reflection */
const Puddle: React.FC<{x: number; z: number; r: number}> = ({x, z, r}) => (
  <mesh position={[x, 0.004, z]} rotation={[-Math.PI / 2, 0, 0]}>
    <circleGeometry args={[r, 24]} />
    <meshPhysicalMaterial color="#060a0d" roughness={0.02} metalness={0.2} clearcoat={1} clearcoatRoughness={0.02} transparent opacity={0.85} />
  </mesh>
);


/** a lit board with the shop name; KOPI is the one this scene needs */
const signTex = (text: string, color: string) =>
  canvasTex(256, 768, (g) => {
    g.clearRect(0, 0, 256, 768);
    g.font = 'bold 150px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = color;
    g.shadowBlur = 36;
    g.fillStyle = color;
    text.split('').forEach((ch, i) => g.fillText(ch, 128, 110 + i * 150));
    g.shadowBlur = 0;
  });

const Sign: React.FC<{p: [number, number, number]; text: string; color: string}> = ({p, text, color}) => {
  const tex = useMemo(() => signTex(text, color), [text, color]);
  return (
    <group position={p}>
      <mesh>
        <planeGeometry args={[0.9, 2.7]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
      </mesh>
      <pointLight color={color} intensity={1.4} distance={7} decay={2} position={[0, -0.4, 0.8]} />
    </group>
  );
};

const Tram: React.FC<{frame: number; far?: boolean}> = ({frame, far = false}) => {
  // default: the tram drives toward the camera (Sabar, unchanged). far: parked in the distance, never crosses the set.
  const z = far ? -58 : -34 + frame * 0.09;
  return (
    <group position={[-1.4, 0, z]}>
      <mesh position={[0, 1.2, 0]} castShadow>
        <boxGeometry args={[2.4, 2.3, 7]} />
        <meshPhysicalMaterial color="#a8292a" roughness={0.4} clearcoat={0.6} clearcoatRoughness={0.1} />
      </mesh>
      <mesh position={[0, 2.5, 0]}>
        <boxGeometry args={[2.2, 0.35, 6.4]} />
        <meshStandardMaterial color="#e9dcc4" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.55, 3.52]}>
        <boxGeometry args={[2.1, 1.1, 0.05]} />
        <meshStandardMaterial color="#d9c49a" emissive="#ffd27a" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
};

// ---------- the street ----------

export const NightStreet: React.FC<{tramFar?: boolean; bare?: boolean}> = ({tramFar = false, bare = false}) => {
  const frame = useCurrentFrame();
  const asphalt = useMemo(() => asphaltTex(), []);
  const slab = useMemo(() => slabTex(), []);
  const puddles = useMemo(() => {
    const r = prng(99);
    return Array.from({length: 22}, () => ({x: (r() - 0.5) * 9, z: -r() * 40 + 2, r: 0.4 + r() * 1.1}));
  }, []);
  const blocks = useMemo(() => {
    const r = prng(21);
    const out: {x: number; z0: number; len: number; floors: number; seed: number; base: string; brick: boolean; side: number}[] = [];
    const bases = ['#8a7460', '#6f6a64', '#7d6d5e', '#5f6670', '#8b8176', '#6a5a4e'];
    for (let side of [-1, 1]) {
      let z = 6;
      while (z > -60) {
        const len = 8 + r() * 6;
        out.push({
          x: side * 4.2, z0: z, len, floors: 3 + Math.floor(r() * 4), seed: Math.floor(r() * 9999),
          base: bases[Math.floor(r() * bases.length)], brick: r() < 0.5, side,
        });
        z -= len;
      }
    }
    return out;
  }, []);

  return (
    <group>
      <Env intensity={0.16} />
      {/* road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -26]} receiveShadow>
        <planeGeometry args={[9, 90]} />
        <meshPhysicalMaterial map={asphalt} color="#8c9298" roughness={0.6} clearcoat={0.45} clearcoatRoughness={0.2} />
      </mesh>
      {puddles.map((p, i) => <Puddle key={i} {...p} />)}
      {/* sidewalks and curbs */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 5.4, 0.09, -26]} receiveShadow>
            <boxGeometry args={[2.4, 0.18, 90]} />
            <meshStandardMaterial map={slab} roughness={0.7} color="#ffffff" />
          </mesh>
          <mesh position={[s * 4.1, 0.1, -26]}>
            <boxGeometry args={[0.2, 0.2, 90]} />
            <meshStandardMaterial color="#8e9196" roughness={0.6} />
          </mesh>
        </group>
      ))}
      {/* buildings on both sides */}
      {blocks.map((b, i) => <Building key={i} {...b} x={b.side * 6.6} />)}
      {/* street furniture */}
      {[-4.4, 4.4].flatMap((x) => [-7, -15, -25, -35].map((z) => <StreetLamp key={x + ':' + z} x={x} z={z} />))}
      {[-5.7, 5.7].flatMap((x) => [-6, -18, -30].map((z) => <PowerPole key={x + ':' + z} x={x} z={z} />))}
      {[-6, -18, -30].map((z, i) => (
        <group key={'w' + i}>
          <Wire a={[-5.7, 8.1, z]} b={[5.7, 8.1, z]} sag={0.5} />
          <Wire a={[-5.7, 8.0, z + 0.2]} b={[5.7, 8.0, z + 0.2]} sag={0.45} />
        </group>
      ))}
      <ParkedCar x={2.9} z={-9} color="#24344d" />
      <ParkedCar x={-2.9} z={-15} color="#5a1f22" />
      {!bare && <Sign p={[-1.2, 2.6, -4.6]} text="KOPI" color="#ff4d3d" />}
      {!bare && <Sign p={[1.6, 3.3, -8]} text="CAFE" color="#ffc857" />}
      {!bare && <Tram frame={frame} far={tramFar} />}
      <ambientLight intensity={0.3} color="#3a5575" />
      <directionalLight position={[-2, 6, 3]} intensity={0.8} color="#9fb8d6" />
      <directionalLight position={[2.5, 3, -4]} intensity={1.1} color="#ffb27a" />
      <Rain frame={frame} count={420} zMin={-3} zMax={5} />
    </group>
  );
};
