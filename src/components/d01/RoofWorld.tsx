// The rooftop of a small house above a low-rise city. Night (starless, the city's lights far below),
// a beam of light that falls on Ilham's shoulder, the blue hour, and the full Dhuha morning.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng, woodTexture} from '../warung/textures';
import {Box, LightCone, Motes} from '../r10/common';
import {Glow, MistBand, Ridge, Sky2, V3, lerpC, noiseTex, rampC} from './common';

export type RoofState = {s: number; day: number; beam: number; wind: number; sun: number; seat: {x: number; z: number}};

// ---------------------------------------------------------------------------
// The city below: kampung houses with tiled roofs, a few taller blocks, a mosque, lit windows at night
// ---------------------------------------------------------------------------
const City: React.FC<{cx: number; groundY: number; night: number; day: number}> = ({cx, groundY, night, day}) => {
  const data = useMemo(() => {
    const r = prng(91);
    const win = canvasTex(256, 256, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 256, 256);
      for (let y = 20; y < 256; y += 64)
        for (let x = 18; x < 256; x += 56) {
          const v = r();
          g.fillStyle = v < 0.42 ? `rgb(255,${190 + Math.floor(r() * 50)},${110 + Math.floor(r() * 60)})` : v < 0.5 ? '#9fb8ff' : '#000';
          g.fillRect(x, y, 26, 30);
        }
    });
    const wallMap = canvasTex(256, 256, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 256, 256);
      for (let y = 20; y < 256; y += 64)
        for (let x = 18; x < 256; x += 56) {
          g.fillStyle = '#5a6068';
          g.fillRect(x, y, 26, 30);
        }
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(0, 236, 256, 20);
    });
    const wallMat = new THREE.MeshStandardMaterial({map: wallMap, emissiveMap: win, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1, roughness: 0.9});
    const roofMat = new THREE.MeshStandardMaterial({roughness: 0.8});
    const roofGeo = (() => {
      const sh = new THREE.Shape();
      sh.moveTo(-0.5, 0);
      sh.lineTo(0, 0.45);
      sh.lineTo(0.5, 0);
      sh.lineTo(-0.5, 0);
      const g = new THREE.ExtrudeGeometry(sh, {depth: 1, bevelEnabled: false});
      g.translate(0, 0, -0.5);
      return g;
    })();
    const walls: {m: THREE.Matrix4; c: THREE.Color}[] = [];
    const roofs: {m: THREE.Matrix4; c: THREE.Color}[] = [];
    const WALLC = ['#e4dccd', '#d9c9ad', '#cdd5d6', '#e8d7c0', '#c6b59a', '#dfe3da', '#d8c3b0', '#efe6d4'];
    const ROOFC = ['#9a4a32', '#a8583a', '#8a3f2c', '#7a4434', '#b0683e', '#6e4a3e'];
    for (let i = 0; i < 1400; i++) {
      const ang = -Math.PI + r() * Math.PI * 2;
      const dist = 14 + Math.pow(r(), 0.7) * 520;
      const x = cx + Math.sin(ang) * dist;
      const z = -Math.cos(ang) * dist * (ang > -1.9 && ang < 1.9 ? 1 : 0.45);
      const tall = dist > 120 && r() < 0.06;
      const w = 6 + r() * 6;
      const d = 7 + r() * 7;
      const h = tall ? 18 + r() * 40 : 3.2 + Math.floor(r() * 3) * 3.2;
      const rot = Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.15;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0));
      walls.push({m: new THREE.Matrix4().compose(new THREE.Vector3(x, groundY + h / 2, z), q, new THREE.Vector3(w, h, d)), c: new THREE.Color(WALLC[Math.floor(r() * WALLC.length)])});
      if (!tall) roofs.push({m: new THREE.Matrix4().compose(new THREE.Vector3(x, groundY + h, z), q, new THREE.Vector3(w * 1.08, w * 0.9, d * 1.06)), c: new THREE.Color(ROOFC[Math.floor(r() * ROOFC.length)])});
    }
    const wm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, walls.length);
    walls.forEach((w, i) => {
      wm.setMatrixAt(i, w.m);
      wm.setColorAt(i, w.c);
    });
    const rm = new THREE.InstancedMesh(roofGeo, roofMat, roofs.length);
    roofs.forEach((w, i) => {
      rm.setMatrixAt(i, w.m);
      rm.setColorAt(i, w.c);
    });
    [wm, rm].forEach((m) => {
      m.frustumCulled = false;
      m.receiveShadow = true;
    });
    // street lights
    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI + r() * Math.PI * 2;
      const dist = 16 + Math.pow(r(), 0.6) * 500;
      pos.set([cx + Math.sin(ang) * dist, groundY + 4, -Math.cos(ang) * dist], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sprite = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.3, 'rgba(255,255,255,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const pm = new THREE.PointsMaterial({size: 9, sizeAttenuation: false, map: sprite, color: '#ffae5e', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false});
    const pts = new THREE.Points(geo, pm);
    pts.frustumCulled = false;
    return {wallMat, wm, rm, pts, pm};
  }, [cx, groundY]);
  data.wallMat.emissiveIntensity = 1.3 * night;
  data.pm.opacity = night;
  return (
    <>
      <primitive object={data.wm} />
      <primitive object={data.rm} />
      <primitive object={data.pts} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, groundY, -200]}>
        <planeGeometry args={[1600, 1200]} />
        <meshStandardMaterial color={lerpC('#0e1014', '#6f6a5c', day)} roughness={0.95} />
      </mesh>
      {/* a mosque toward the east: dome and minaret */}
      <group position={[cx - 46, groundY, -150]}>
        <Box p={[0, 6, 0]} s={[22, 12, 22]} c="#ece6d8" />
        <mesh position={[0, 12, 0]} castShadow>
          <sphereGeometry args={[8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#3f7a6a" roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[15, 16, 6]} castShadow>
          <cylinderGeometry args={[1.4, 1.7, 32, 16]} />
          <meshStandardMaterial color="#efe9dc" roughness={0.8} />
        </mesh>
        <mesh position={[15, 33.5, 6]}>
          <coneGeometry args={[1.9, 4, 16]} />
          <meshStandardMaterial color="#3f7a6a" roughness={0.5} />
        </mesh>
        <Glow p={[0, 14, 0]} size={30} color="#9ff0c8" opacity={0.25 * night} />
      </group>
    </>
  );
};

// ---------------------------------------------------------------------------
// A potted plant whose leaves hang limp at night and stir once the wind comes
// ---------------------------------------------------------------------------
const leafGeo = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(0.05, 0.12, 0, 0.3);
  sh.quadraticCurveTo(-0.05, 0.12, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6);
  return g;
})();
const Potted: React.FC<{p: V3; s: number; wind: number; seed: number; scale?: number; color?: string}> = ({p, s, wind, seed, scale = 1, color = '#4f7a3a'}) => {
  const leaves = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: 16}, () => ({a: r() * 6.28, tilt: 0.25 + r() * 0.6, len: 0.7 + r() * 0.5, ph: r() * 6.28, c: r()}));
  }, [seed]);
  return (
    <group position={p} scale={scale}>
      <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.26, 20]} />
        <meshStandardMaterial color="#9a5a3c" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.255, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.01, 20]} />
        <meshStandardMaterial color="#3a2a1e" roughness={1} />
      </mesh>
      {leaves.map((l, i) => {
        // limp: leaves bend out and down; wind: a lively flutter and a lift
        const flutter = wind * (0.18 * Math.sin(s * 3.1 + l.ph) + 0.08 * Math.sin(s * 7.3 + l.ph * 2));
        const bend = l.tilt + 0.9 * (1 - wind * 0.45) + flutter;
        const c = lerpC('#8a8a4a', color, 0.4 + 0.6 * wind);
        return (
          <group key={i} position={[0, 0.26, 0]} rotation={[0, l.a + wind * 0.1 * Math.sin(s * 2 + l.ph), 0]}>
            <mesh geometry={leafGeo} rotation={[bend, 0, 0]} scale={[l.len * 1.2, l.len, l.len]} castShadow>
              <meshStandardMaterial color={lerpC(c, '#2f4a22', l.c * 0.5)} roughness={0.7} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

/** a cloth hanging on the line, swinging in the wind */
const Cloth: React.FC<{p: V3; w: number; h: number; color: string; s: number; wind: number; ph: number}> = ({p, w, h, color, s, wind, ph}) => {
  const sw = wind * (0.22 + 0.12 * Math.sin(s * 2.3 + ph)) * Math.sin(s * 1.7 + ph);
  return (
    <group position={p} rotation={[sw, 0, 0]}>
      <mesh position={[0, -h / 2, 0]} castShadow>
        <planeGeometry args={[w, h, 4, 4]} />
        <meshStandardMaterial color={color} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

export const RoofWorld: React.FC<RoofState> = ({s, day, beam, wind, sun, seat}) => {
  const cx = seat.x;
  const M = useMemo(() => {
    const conc = noiseTex('#8f8b83', 3, 0.14, 512, 1200, '#2a2620');
    conc.wrapS = conc.wrapT = THREE.RepeatWrapping;
    conc.repeat.set(3, 3);
    const wall = noiseTex('#d9d1c2', 8, 0.08, 512, 700, '#6a5a48');
    wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
    wall.repeat.set(2, 1);
    const door = woodTexture(4, 3);
    return {
      floor: new THREE.MeshStandardMaterial({map: conc, roughness: 0.92}),
      wall: new THREE.MeshStandardMaterial({map: wall, roughness: 0.95}),
      cap: new THREE.MeshStandardMaterial({color: '#b9b2a4', roughness: 0.9}),
      door: new THREE.MeshStandardMaterial({map: door, color: '#8a6a4a', roughness: 0.8}),
    };
  }, []);
  const night = 1 - Math.min(1, day * 1.6);
  // sky: starless night -> blue hour -> pale blue (day 0.62) -> Dhuha
  const zen = rampC([[0, '#04060c'], [0.35, '#16233e'], [0.62, '#4f77a8'], [1, '#3f86d2']], day);
  const mid = rampC([[0, '#0a0d18'], [0.35, '#34405e'], [0.62, '#93abc8'], [1, '#8fbfe8']], day);
  const hor = rampC([[0, '#1d1714'], [0.35, '#6a5a5e'], [0.62, '#e0c6b0'], [1, '#f2e6d0']], day);
  const sunDir: V3 = [0.12, 0.05 + 0.32 * sun, -1];
  const sunPos: V3 = [cx + sunDir[0] * 60, sunDir[1] * 60, sunDir[2] * 60];
  const Z0 = -4.75; // inner face of the front parapet
  return (
    <>
      <Sky2 zen={zen} mid={mid} hor={hor} sunDir={sunDir} sunColor="#ffe2b0" sunDisc={sun} sunGlow={0.2 * day + 0.8 * sun} center={[cx, 0, 0]} radius={1800} />
      <Ridge z={-1300} x={cx} width={4200} base={60} height={70} color={lerpC('#0c0e14', '#9aa6b8', day)} seed={7} rough={0.6} y={-40} />
      <MistBand p={[cx, -18, -900]} w={3000} h={50} color={hor} opacity={0.25 + 0.25 * day} />
      <City cx={cx} groundY={-12} night={night} day={day} />

      {/* lights */}
      <hemisphereLight args={[lerpC('#26304a', '#bcd4f0', day), lerpC('#0c0a0a', '#7a6a58', day), 0.35 + 0.9 * day]} />
      {/* the glow of the city from below and in front (his face at night) */}
      <pointLight position={[cx - 0.6, -1.5, seat.z - 6]} intensity={9 * night} distance={16} decay={1.4} color="#ff9a5a" />
      {/* the bulb over the stair door, behind him: a warm rim on his back */}
      <pointLight position={[cx + 2.1, 2.25, 1.45]} intensity={2.6 * night + 0.2} distance={9} decay={1.5} color="#ffc27a" castShadow shadow-bias={-0.002} shadow-mapSize={[1024, 1024]} />
      <Glow p={[cx + 2.1, 2.25, 1.5]} size={0.5} color="#ffcf8a" opacity={0.7 * night + 0.05} />
      {/* the sun */}
      <directionalLight
        position={sunPos}
        target-position={[cx, 0, seat.z]}
        intensity={0.15 * day + 3.2 * sun}
        color={lerpC('#ffd2a0', '#fff1dc', sun)}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-bias={-0.0006}
      />
      {/* the beam from above onto his shoulder */}
      {beam > 0.001 && (
        <>
          <spotLight
            position={[seat.x + 0.45, 7.5, seat.z + 0.7]}
            target-position={[seat.x + 0.12, 0.7, seat.z]}
            angle={0.16}
            penumbra={0.9}
            intensity={beam * 220}
            distance={12}
            decay={1.6}
            color="#ffe6bc"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.001}
          />
          <LightCone p={[seat.x + 0.29, 4.1, seat.z + 0.35]} r0={0.18} r1={0.75} h={6.9} color="#ffd9a0" strength={0.32 * beam} rot={[-0.05, 0, 0.05]} />
          <Motes s={s} center={[seat.x + 0.25, 2.2, seat.z + 0.2]} size={[1.0, 3.4, 1.0]} n={160} color="#ffe2b0" opacity={0.7 * beam} px={6} seed={5} />
        </>
      )}

      {/* the house below the roof, and its neighbours' roofs close by */}
      <mesh position={[cx, -6.15, -0.8]} material={M.wall} receiveShadow>
        <boxGeometry args={[8.2, 11.7, 8.0]} />
      </mesh>
      {/* the roof slab and parapets */}
      <mesh position={[cx, -0.15, -0.8]} material={M.floor} receiveShadow castShadow>
        <boxGeometry args={[8.4, 0.3, 8.2]} />
      </mesh>
      <mesh position={[cx, 0.45, Z0 - 0.09]} material={M.wall} castShadow receiveShadow>
        <boxGeometry args={[8.4, 0.9, 0.18]} />
      </mesh>
      <mesh position={[cx, 0.92, Z0 - 0.09]} material={M.cap} castShadow receiveShadow>
        <boxGeometry args={[8.5, 0.05, 0.26]} />
      </mesh>
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[cx + k * 4.11, 0.45, -0.8]} material={M.wall} castShadow receiveShadow>
            <boxGeometry args={[0.18, 0.9, 8.2]} />
          </mesh>
          <mesh position={[cx + k * 4.11, 0.92, -0.8]} material={M.cap} receiveShadow>
            <boxGeometry args={[0.26, 0.05, 8.3]} />
          </mesh>
        </group>
      ))}
      {/* the stair house with its door and bulb */}
      <mesh position={[cx + 2.6, 1.2, 2.35]} material={M.wall} castShadow receiveShadow>
        <boxGeometry args={[2.6, 2.4, 1.6]} />
      </mesh>
      <mesh position={[cx + 2.6, 2.44, 2.3]} material={M.cap} castShadow>
        <boxGeometry args={[2.8, 0.08, 1.8]} />
      </mesh>
      <mesh position={[cx + 2.1, 0.95, 1.54]} material={M.door}>
        <boxGeometry args={[0.85, 1.9, 0.04]} />
      </mesh>
      <Box p={[cx + 2.1, 2.2, 1.52]} s={[0.12, 0.06, 0.06]} c="#ddd" />
      {/* water tank on a steel stand */}
      <group position={[cx - 3.0, 0, 2.3]}>
        {[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.6, z]} s={[0.06, 1.2, 0.06]} c="#5a5e62" metal={0.5} rough={0.5} />
        ))}
        <Box p={[0, 1.22, 0]} s={[1.1, 0.06, 1.1]} c="#5a5e62" metal={0.5} rough={0.5} />
        <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.55, 0.55, 1.2, 28]} />
          <meshStandardMaterial color="#e07a2a" roughness={0.55} />
        </mesh>
        <mesh position={[0, 2.5, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.3, 0.12, 20]} />
          <meshStandardMaterial color="#c86a22" roughness={0.6} />
        </mesh>
      </group>
      {/* clothesline */}
      {[-3.7, -0.9].map((x, i) => (
        <Box key={i} p={[cx + x, 0.9, 0.6]} s={[0.04, 1.8, 0.04]} c="#6a6e72" metal={0.4} rough={0.5} />
      ))}
      <mesh position={[cx - 2.3, 1.78, 0.6]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.004, 0.004, 2.8, 4]} />
        <meshStandardMaterial color="#d8d8d8" />
      </mesh>
      <Cloth p={[cx - 3.1, 1.78, 0.6]} w={0.55} h={0.7} color="#3e6a8a" s={s} wind={wind} ph={0} />
      <Cloth p={[cx - 2.35, 1.78, 0.6]} w={0.7} h={0.55} color="#e9e1cf" s={s} wind={wind} ph={1.3} />
      <Cloth p={[cx - 1.55, 1.78, 0.6]} w={0.5} h={0.8} color="#b85a48" s={s} wind={wind} ph={2.4} />
      {/* potted plants along the parapet */}
      <Potted p={[cx - 1.35, 0, Z0 + 0.3]} s={s} wind={wind} seed={3} />
      <Potted p={[cx - 0.82, 0, Z0 + 0.28]} s={s} wind={wind} seed={9} scale={0.8} color="#5a8a3a" />
      <Potted p={[cx + 1.1, 0, Z0 + 0.3]} s={s} wind={wind} seed={15} scale={1.1} />
      <Potted p={[cx + 3.6, 0, -2.2]} s={s} wind={wind} seed={21} scale={0.9} color="#3f6a32" />
      {/* an old plastic chair and a broom by the stair house */}
      <group position={[cx + 0.9, 0, 2.2]} rotation={[0, 0.4, 0]}>
        <Box p={[0, 0.42, 0]} s={[0.42, 0.04, 0.42]} c="#2f6a9a" rough={0.5} />
        <Box p={[0, 0.7, -0.2]} s={[0.42, 0.5, 0.04]} c="#2f6a9a" rough={0.5} />
        {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.2, z]} s={[0.035, 0.42, 0.035]} c="#2f6a9a" rough={0.5} />
        ))}
      </group>
    </>
  );
};
