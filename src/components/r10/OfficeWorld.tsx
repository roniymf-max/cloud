import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, plasterTexture, prng, woodTexture} from '../warung/textures';
import {Box, LightCone, Motes, OfficeChair, Plant, SkyDome, V3} from './common';
import {makeClockFace, makeMonitorScreen} from './screens';
import {
  ARIF_SEAT, DESK_C_SEAT, DESK_TOP, Look, MONITOR, PHONE_POS, SARI_SEAT, SET_X, STACK_POS, WALL_CLOCK, clockAt, fmtClock, stackAt,
} from '../../scenes/r10/timeline';

export type OLook = {
  skyTop: string; skyHorizon: string; sunColor: string; sunPos: V3; sunI: number; sunDisc: number;
  hemi: [string, string, number]; ceiling: number; city: number; cityTint: string; fog: [string, number, number]; beam: number; screen: number;
};
export const OFFICE_LOOKS: Partial<Record<Look, OLook>> = {
  officeMorning: {
    skyTop: '#7fb0e8', skyHorizon: '#f6e2c6', sunColor: '#ffe3bd', sunPos: [-7, 4.2, -9], sunI: 3.2, sunDisc: 1,
    hemi: ['#e3edf8', '#8a7c6a', 1.05], ceiling: 0.55, city: 0.0, cityTint: '#c9d8ea', fog: ['#c3d3e6', 30, 170], beam: 0.12, screen: 0.92,
  },
  officeNoon: {
    skyTop: '#6ea6e6', skyHorizon: '#e4eef6', sunColor: '#fff4e2', sunPos: [2, 12, -6], sunI: 3.0, sunDisc: 0.6,
    hemi: ['#e8f0fa', '#8a7c6a', 1.2], ceiling: 0.7, city: 0.0, cityTint: '#d2deeb', fog: ['#cfdbe8', 30, 170], beam: 0.0, screen: 0.92,
  },
  officeAfternoon: {
    skyTop: '#7aa0d4', skyHorizon: '#f5d2a4', sunColor: '#ffcf96', sunPos: [6.5, 3.4, -9], sunI: 3.0, sunDisc: 1,
    hemi: ['#d8e2f0', '#8a7360', 0.95], ceiling: 0.55, city: 0.05, cityTint: '#e2cdb5', fog: ['#d9c7b4', 30, 170], beam: 0.16, screen: 0.92,
  },
  officeTense: {
    skyTop: '#6f86b0', skyHorizon: '#eab78a', sunColor: '#ffb877', sunPos: [7, 2.6, -9], sunI: 2.7, sunDisc: 1,
    hemi: ['#b9c4d8', '#5e4c40', 0.6], ceiling: 0.25, city: 0.1, cityTint: '#d6b896', fog: ['#c8a98e', 30, 170], beam: 0.22, screen: 1.0,
  },
  officeDusk: {
    skyTop: '#1b2454', skyHorizon: '#f08d58', sunColor: '#ff8f5c', sunPos: [-8, 0.9, -12], sunI: 0.9, sunDisc: 0.7,
    hemi: ['#5a6aa8', '#2a2028', 0.42], ceiling: 0.0, city: 1.0, cityTint: '#5f6a99', fog: ['#5a4a68', 40, 260], beam: 0.0, screen: 0.42,
  },
  monthMorning: {
    skyTop: '#86bdf0', skyHorizon: '#fbeedb', sunColor: '#fff0d8', sunPos: [-5, 4.6, -9], sunI: 3.3, sunDisc: 1,
    hemi: ['#eaf2fb', '#93846f', 1.15], ceiling: 0.6, city: 0.0, cityTint: '#d4e2f0', fog: ['#d0dded', 30, 170], beam: 0.14, screen: 0.92,
  },
};

const rnd = prng;

// ---------------------------------------------------------------------------
// City outside the windows (office is on a high floor; streets far below)
// ---------------------------------------------------------------------------
const City: React.FC<{glow: number; tint: string}> = ({glow, tint}) => {
  const data = useMemo(() => {
    const winTex = (lit: boolean, seed: number) =>
      canvasTex(256, 512, (g) => {
        const r = rnd(seed);
        g.fillStyle = lit ? '#000000' : '#ffffff';
        g.fillRect(0, 0, 256, 512);
        for (let y = 6; y < 512; y += 16)
          for (let x = 6; x < 256; x += 16) {
            if (lit) {
              const on = r() < 0.16;
              g.fillStyle = on ? `rgba(255,${200 + Math.floor(r() * 40)},${130 + Math.floor(r() * 60)},1)` : '#000';
            } else g.fillStyle = r() < 0.5 ? '#9fb0c2' : '#8496aa';
            g.fillRect(x, y, 10, 9);
          }
      });
    const r = rnd(99);
    const mats = [0, 1, 2].map((k) => {
      const map = winTex(false, 10 + k);
      const em = winTex(true, 20 + k);
      [map, em].forEach((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(3 + k, 6 + k);
      });
      return new THREE.MeshStandardMaterial({map, emissiveMap: em, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0, roughness: 0.6, metalness: 0.2, color: ['#b9c3cf', '#c9c1b5', '#a9b4c0'][k]});
    });
    const list = mats.map(() => [] as THREE.Matrix4[]);
    for (let i = 0; i < 420; i++) {
      const x = (r() - 0.5) * 260;
      const z = -26 - r() * 200;
      const w = 6 + r() * 12;
      const d = 6 + r() * 12;
      // near the office the blocks stay below our floor; the skyline rises with distance
      const dist = Math.hypot(x, z);
      const cap = dist < 60 ? 30 : dist < 110 ? 48 : 95;
      const h = Math.min(cap, 14 + r() * r() * 95);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, -42 + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
      list[i % 3].push(m);
    }
    const meshes = mats.map((mat, k) => {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list[k].length);
      list[k].forEach((m, i) => im.setMatrixAt(i, m));
      im.frustumCulled = false;
      return im;
    });
    // roof beacons / street glow plane
    return {mats, meshes};
  }, []);
  data.mats.forEach((m) => {
    m.emissiveIntensity = glow * 1.4;
    m.color.set(tint);
  });
  return (
    <>
      {data.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -42, -120]}>
        <planeGeometry args={[600, 300]} />
        <meshStandardMaterial color="#4a4f58" roughness={1} />
      </mesh>
    </>
  );
};

// ---------------------------------------------------------------------------
// Desk with monitor, keyboard and clutter. Sitter faces -Z at (x, 0.6).
// ---------------------------------------------------------------------------
const Desk: React.FC<{x: number; z?: number; screen?: THREE.Texture; screenI?: number; seed?: number; mats: Mats; phone?: boolean}> = ({x, z = 0, screen, screenI = 0.9, seed = 1, mats}) => {
  const r = useMemo(() => rnd(seed), [seed]);
  const mugX = useMemo(() => 0.42 + r() * 0.12, [r]);
  return (
    <group position={[x, 0, z]}>
      <Box p={[0, DESK_TOP - 0.0175, 0]} s={[1.4, 0.035, 0.7]} m={mats.deskTop} />
      {[-0.66, 0.66].map((dx, i) => (
        <group key={i}>
          <Box p={[dx, (DESK_TOP - 0.035) / 2, 0]} s={[0.05, DESK_TOP - 0.035, 0.62]} m={mats.metal} />
        </group>
      ))}
      <Box p={[0, 0.45, -0.3]} s={[1.3, 0.45, 0.02]} m={mats.panel} />
      {/* monitor */}
      <group position={[MONITOR.x, DESK_TOP, MONITOR.z]}>
        <Box p={[0, 0.006, 0.02]} s={[0.24, 0.012, 0.18]} m={mats.dark} />
        <Box p={[0, 0.12, -0.02]} s={[0.05, 0.22, 0.03]} m={mats.dark} />
        <Box p={[0, 0.25, 0.0]} s={[0.64, 0.38, 0.03]} m={mats.dark} />
        <mesh position={[0, 0.255, 0.0155]}>
          <planeGeometry args={[0.6, 0.3375]} />
          {screen ? <meshBasicMaterial map={screen} toneMapped={false} color={new THREE.Color(screenI, screenI, screenI)} /> : <meshStandardMaterial color="#141820" roughness={0.2} />}
        </mesh>
      </group>
      {/* keyboard + mouse */}
      <Box p={[-0.05, DESK_TOP + 0.01, 0.17]} s={[0.44, 0.02, 0.14]} m={mats.kb} />
      <Box p={[0.255, DESK_TOP + 0.012, 0.19]} s={[0.06, 0.024, 0.1]} m={mats.kb} />
      {/* mug */}
      <mesh position={[-mugX, DESK_TOP + 0.05, 0.08]} castShadow>
        <cylinderGeometry args={[0.04, 0.036, 0.1, 18]} />
        <meshStandardMaterial color={seed % 2 ? '#e9e4d8' : '#2f5f8f'} roughness={0.4} />
      </mesh>
      {/* papers */}
      <mesh position={[0.5, DESK_TOP + 0.002, -0.05]} rotation={[-Math.PI / 2, 0, 0.2]} receiveShadow>
        <planeGeometry args={[0.21, 0.297]} />
        <meshStandardMaterial map={mats.paperTex} roughness={0.9} />
      </mesh>
      {/* small plant */}
      <Plant p={[-0.6, DESK_TOP, -0.2]} scale={0.45} seed={seed + 3} />
    </group>
  );
};

type Mats = {
  deskTop: THREE.Material; metal: THREE.Material; panel: THREE.Material; dark: THREE.Material; kb: THREE.Material;
  wall: THREE.Material; floor: THREE.Material; ceiling: THREE.Material; frame: THREE.Material; glass: THREE.Material;
  paperTex: THREE.Texture; light: THREE.MeshBasicMaterial; stack: THREE.Material;
};

const useMats = (): Mats =>
  useMemo(() => {
    const plaster = plasterTexture();
    plaster.repeat.set(3, 1);
    const wood = woodTexture(7, 6);
    const carpet = canvasTex(512, 512, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 512, 512);
      const r = rnd(5);
      for (let i = 0; i < 26000; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
        g.fillRect(r() * 512, r() * 512, 2, 2);
      }
      g.strokeStyle = 'rgba(0,0,0,0.10)';
      g.lineWidth = 3;
      for (let k = 0; k <= 512; k += 128) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, 512);
        g.moveTo(0, k);
        g.lineTo(512, k);
        g.stroke();
      }
    });
    carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping;
    carpet.repeat.set(6, 5);
    const paperTex = canvasTex(256, 362, (g) => {
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, 0, 256, 362);
      g.fillStyle = '#9aa0ae';
      for (let y = 40; y < 340; y += 16) g.fillRect(22, y, 120 + ((y * 7) % 90), 5);
      g.fillStyle = '#2f6fe8';
      g.fillRect(22, 18, 110, 8);
    });
    const stackSide = canvasTex(64, 256, (g) => {
      g.fillStyle = '#f4f2ec';
      g.fillRect(0, 0, 64, 256);
      for (let y = 0; y < 256; y += 3) {
        g.fillStyle = `rgba(0,0,0,${0.05 + ((y * 13) % 7) * 0.012})`;
        g.fillRect(0, y, 64, 1);
      }
    });
    return {
      deskTop: new THREE.MeshStandardMaterial({color: '#d9c4a5', map: wood, roughness: 0.6}),
      metal: new THREE.MeshStandardMaterial({color: '#9aa0a8', metalness: 0.6, roughness: 0.35}),
      panel: new THREE.MeshStandardMaterial({color: '#5d6672', roughness: 0.9}),
      dark: new THREE.MeshStandardMaterial({color: '#16181d', roughness: 0.4, metalness: 0.2}),
      kb: new THREE.MeshStandardMaterial({color: '#2a2d33', roughness: 0.5}),
      wall: new THREE.MeshStandardMaterial({color: '#e8e4dc', map: plaster, roughness: 0.95}),
      floor: new THREE.MeshStandardMaterial({color: '#6c7380', map: carpet, roughness: 1}),
      ceiling: new THREE.MeshStandardMaterial({color: '#eeece8', roughness: 1}),
      frame: new THREE.MeshStandardMaterial({color: '#3a3e45', metalness: 0.5, roughness: 0.4}),
      glass: new THREE.MeshStandardMaterial({color: '#cfe2f2', transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.1, depthWrite: false}),
      paperTex,
      light: new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}),
      stack: new THREE.MeshStandardMaterial({color: '#ffffff', map: stackSide, roughness: 0.95}),
    };
  }, []);

// ---------------------------------------------------------------------------
export const OfficeWorld: React.FC<{
  s: number; look: Look; phoneTex: THREE.Texture; phoneOnDesk: boolean; phoneBuzz: number; arifStanding: boolean; lookOverride?: OLook; clockH?: number; offsetX?: number;
}> = ({s, look, phoneTex, phoneOnDesk, phoneBuzz, arifStanding, lookOverride, clockH, offsetX}) => {
  const L = lookOverride ?? OFFICE_LOOKS[look] ?? OFFICE_LOOKS.officeAfternoon!;
  const mats = useMats();
  const scene = useThree((st) => st.scene);
  const gl = useThree((st) => st.gl);
  const monitor = useMemo(() => makeMonitorScreen(), []);
  const monitor2 = useMemo(() => makeMonitorScreen(), []);
  const clock = useMemo(() => makeClockFace(), []);
  const h = clockH ?? clockAt(s);
  monitor.draw(fmtClock(h), 16);
  monitor2.draw(fmtClock(h), 9);
  clock.draw(h);
  scene.background = null;
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  gl.toneMappingExposure = 1.0;
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const sunDir: V3 = [L.sunPos[0], L.sunPos[1], L.sunPos[2]];
  const lightPanels: V3[] = [];
  for (let x = -3.6; x <= 3.6; x += 2.4) for (let z = -0.6; z <= 3.4; z += 2.0) lightPanels.push([x, 2.88, z]);
  const stack = stackAt(s);
  const chairZ = arifStanding ? ARIF_SEAT.z + 0.4 : ARIF_SEAT.z - 0.06;
  const bz = PHONE_POS;
  const ox = offsetX ?? SET_X.office;
  return (
    <group position={[ox, 0, 0]}>
      <SkyDome top={L.skyTop} horizon={L.skyHorizon} sunDir={sunDir} sunColor={L.sunColor} sunSize={L.sunDisc} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <primitive object={sunTarget} position={[0, 0.6, 1]} />
      <directionalLight
        position={[L.sunPos[0], L.sunPos[1], L.sunPos[2]]}
        target={sunTarget}
        color={L.sunColor}
        intensity={L.sunI}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
      />
      {L.ceiling > 0 && <pointLight position={[0, 2.6, 1.2]} intensity={L.ceiling * 6} distance={9} decay={1.6} color="#f4f6ff" />}
      {L.ceiling > 0 && <pointLight position={[-2.4, 2.6, 1.2]} intensity={L.ceiling * 4} distance={7} decay={1.6} color="#f4f6ff" />}
      {/* screen glow onto Arif */}
      <pointLight position={[0, 0.98, -0.05]} intensity={look === 'officeDusk' ? 0.0 : L.screen * 0.6} distance={1.5} decay={2} color="#9fc0ff" />
      <City glow={L.city} tint={L.cityTint} />

      {/* room shell */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mats.floor} position={[0, 0, 1.3]}>
        <planeGeometry args={[11, 6]} />
      </mesh>
      <Box p={[0, 2.95, 1.3]} s={[11, 0.1, 6.2]} m={mats.ceiling} />
      {lightPanels.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]} material={mats.light}>
          <planeGeometry args={[1.2, 0.3]} />
        </mesh>
      ))}
      <Box p={[-5.5, 1.45, 1.3]} s={[0.1, 2.9, 6.2]} m={mats.wall} />
      <Box p={[5.5, 1.45, 1.3]} s={[0.1, 2.9, 6.2]} m={mats.wall} />
      <Box p={[0, 1.45, 4.4]} s={[11, 2.9, 0.1]} m={mats.wall} />
      <Box p={[-3.6, 1.05, 4.33]} s={[1.0, 2.1, 0.04]} c="#7a5a40" />
      <Box p={[1.8, 1.5, 4.33]} s={[1.6, 0.9, 0.03]} c="#f6f6f2" />
      {/* window wall: sill, mullions, transom, glass */}
      <Box p={[0, 0.18, -1.65]} s={[11, 0.36, 0.14]} m={mats.wall} />
      <Box p={[0, 0.37, -1.6]} s={[11, 0.03, 0.22]} m={mats.frame} />
      <Box p={[0, 2.8, -1.65]} s={[11, 0.3, 0.14]} m={mats.wall} />
      {Array.from({length: 9}, (_, i) => -5.2 + i * 1.3).map((x, i) => (
        <Box key={i} p={[x, 1.6, -1.62]} s={[0.06, 2.5, 0.1]} m={mats.frame} />
      ))}
      <mesh position={[0, 1.58, -1.62]} material={mats.glass}>
        <planeGeometry args={[11, 2.45]} />
      </mesh>
      {/* column with the wall clock */}
      <Box p={[WALL_CLOCK[0], 1.45, -1.76]} s={[0.46, 2.9, 0.46]} m={mats.wall} />
      <group position={[WALL_CLOCK[0], WALL_CLOCK[1], WALL_CLOCK[2] + 0.005]}>
        <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.17, 0.17, 0.03, 40]} />
          <meshStandardMaterial color="#23262d" roughness={0.4} />
        </mesh>
        <mesh rotation={[0, 0, 0]} position={[0, 0, 0.004]}>
          <circleGeometry args={[0.158, 48]} />
          <meshStandardMaterial map={clock.tex} roughness={0.5} />
        </mesh>
      </group>
      {/* sun beams through the glass */}
      {L.beam > 0 && (
        <LightCone p={[-1.2, 1.4, -0.4]} r0={1.4} r1={1.6} h={3.2} color={L.sunColor} strength={L.beam} rot={[0.9, 0, 0.7]} />
      )}
      <Motes s={s} center={[0, 1.3, 0.2]} size={[4, 2, 2.5]} n={180} opacity={L.beam * 2.2} px={6} />

      {/* desks: front row (window side) */}
      <Desk x={ARIF_SEAT.x} screen={monitor.tex} screenI={L.screen} seed={1} mats={mats} />
      <Desk x={SARI_SEAT.x} screen={monitor2.tex} screenI={L.screen * 0.9} seed={2} mats={mats} />
      <Desk x={DESK_C_SEAT.x} screen={monitor2.tex} screenI={L.screen * 0.9} seed={3} mats={mats} />
      <Desk x={4.1} seed={4} mats={mats} />
      <Desk x={-4.2} seed={5} mats={mats} />
      {/* back row, facing the other way */}
      <group position={[0, 0, 2.7]} rotation={[0, Math.PI, 0]}>
        {[-2.1, 0, 2.0].map((x, i) => (
          <group key={i}>
            <Desk x={x} seed={6 + i} mats={mats} screen={i === 1 ? monitor2.tex : undefined} screenI={L.screen * 0.85} />
            <OfficeChair p={[x, 0, 0.62]} rotY={Math.PI + 0.2 * (i - 1)} />
          </group>
        ))}
      </group>
      <OfficeChair p={[ARIF_SEAT.x, 0, chairZ]} rotY={Math.PI + (arifStanding ? 0.35 : 0)} />
      <OfficeChair p={[SARI_SEAT.x, 0, SARI_SEAT.z - 0.06]} rotY={Math.PI} color="#3a3440" />
      <OfficeChair p={[DESK_C_SEAT.x, 0, DESK_C_SEAT.z - 0.06]} rotY={Math.PI} />
      <Plant p={[-5.0, 0, -1.2]} scale={1.6} seed={11} />
      <Plant p={[5.0, 0, -1.2]} scale={1.4} seed={12} />
      <Plant p={[4.9, 0, 3.9]} scale={1.5} seed={13} />

      {/* paper stack on Arif's desk */}
      {[0, 1, 2].map((k) => (
        <Box key={k} p={[STACK_POS[0] + (k - 1) * 0.006, DESK_TOP + (stack / 3) * (k + 0.5), STACK_POS[2] + (k % 2) * 0.008]} s={[0.22, stack / 3, 0.3]} r={[0, (k - 1) * 0.04, 0]} m={mats.stack} />
      ))}
      {/* Arif's phone */}
      {phoneOnDesk && (
        <group position={[bz[0] + phoneBuzz, bz[1], bz[2] + phoneBuzz * 0.6]} rotation={[0, 0.0, 0]}>
          <mesh castShadow position={[0, -0.0005, 0]}>
            <boxGeometry args={[0.075, 0.0085, 0.156]} />
            <meshStandardMaterial color="#1a1c21" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0042, 0]}>
            <planeGeometry args={[0.0695, 0.1475]} />
            <meshBasicMaterial map={phoneTex} toneMapped={false} color={new THREE.Color(L.screen * 0.95, L.screen * 0.95, L.screen * 0.95)} />
          </mesh>
          <pointLight position={[0, 0.05, 0]} intensity={0.08} distance={0.5} decay={2} color="#cfe0ff" />
        </group>
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Meeting room (time-lapse montage)
// ---------------------------------------------------------------------------
export const MeetingRoom: React.FC<{s: number}> = ({s}) => {
  const mats = useMats();
  const scene = useThree((st) => st.scene);
  const clock = useMemo(() => makeClockFace(), []);
  clock.draw(clockAt(s));
  scene.background = null;
  scene.fog = new THREE.Fog('#b9c2cc', 20, 60);
  const M = SET_X.meet;
  const blinds = useMemo(() => {
    const t = canvasTex(64, 256, (g) => {
      for (let y = 0; y < 256; y += 16) {
        g.fillStyle = '#f2efe8';
        g.fillRect(0, y, 64, 11);
        g.fillStyle = 'rgba(255,255,255,0)';
      }
    });
    return t;
  }, []);
  const k = (s - 21) / 1.7; // time-lapse progress: the light slides across the table
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <group>
      <SkyDome top="#9cc0e6" horizon="#eef2f4" center={[M, 0, 0]} />
      <hemisphereLight args={['#e8eef6', '#7a6e62', 1.0]} />
      <primitive object={target} position={[M, 0.7, 0]} />
      <directionalLight
        position={[M + 6, 3.0 + k * 0.6, -2 + k * 4]}
        target={target}
        color="#ffe2b8"
        intensity={2.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <pointLight position={[M, 2.5, 0]} intensity={3} distance={7} decay={1.6} color="#f6f8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[M, 0, 0]} receiveShadow material={mats.floor}>
        <planeGeometry args={[7, 6]} />
      </mesh>
      <Box p={[M, 2.85, 0]} s={[7, 0.1, 6]} m={mats.ceiling} />
      <Box p={[M, 1.4, -2.2]} s={[7, 2.8, 0.1]} m={mats.wall} />
      <Box p={[M - 3.0, 1.4, 0]} s={[0.1, 2.8, 6]} m={mats.wall} />
      <Box p={[M, 1.4, 3.0]} s={[7, 2.8, 0.1]} m={mats.wall} />
      {/* window wall on +x with blinds (light passes between the slats) */}
      <Box p={[M + 3.0, 0.3, 0]} s={[0.1, 0.6, 6]} m={mats.wall} />
      <Box p={[M + 3.0, 2.6, 0]} s={[0.1, 0.5, 6]} m={mats.wall} />
      {Array.from({length: 22}, (_, i) => (
        <Box key={i} p={[M + 2.96, 0.65 + i * 0.08, 0]} s={[0.06, 0.012, 5.8]} r={[0, 0, 0.5]} c="#efe9de" />
      ))}
      {/* table and chairs */}
      <Box p={[M, 0.725, 0]} s={[2.6, 0.04, 1.0]} m={mats.deskTop} />
      <Box p={[M, 0.36, 0]} s={[1.8, 0.7, 0.3]} m={mats.metal} />
      <OfficeChair p={[M - 0.4, 0, 0.74]} rotY={Math.PI} />
      <OfficeChair p={[M + 0.45, 0, -0.74]} rotY={0} color="#3a3440" />
      <OfficeChair p={[M + 1.49, 0, 0]} rotY={-Math.PI / 2} />
      <OfficeChair p={[M - 1.2, 0, 0.92]} rotY={Math.PI + 0.2} />
      <OfficeChair p={[M - 0.6, 0, -0.92]} rotY={0.1} />
      {/* clutter: laptops, papers, cups */}
      {[[-0.4, 0.3], [0.45, -0.3], [1.0, 0.0]].map(([x, z], i) => (
        <group key={i} position={[M + x, 0.745, z]} rotation={[0, i === 2 ? -Math.PI / 2 : i === 0 ? Math.PI : 0, 0]}>
          <Box p={[0, 0.006, 0]} s={[0.32, 0.012, 0.22]} m={mats.dark} />
          <Box p={[0, 0.11, -0.11]} s={[0.32, 0.21, 0.01]} r={[-0.25, 0, 0]} m={mats.dark} />
        </group>
      ))}
      {[[-0.9, -0.2], [0.1, 0.25], [0.6, 0.1]].map(([x, z], i) => (
        <mesh key={i} position={[M + x, 0.747, z]} rotation={[-Math.PI / 2, 0, i]}>
          <planeGeometry args={[0.21, 0.297]} />
          <meshStandardMaterial map={mats.paperTex} roughness={0.9} />
        </mesh>
      ))}
      {[[-0.15, 0.32], [0.75, -0.3], [1.2, 0.25]].map(([x, z], i) => (
        <mesh key={i} position={[M + x, 0.79, z]} castShadow>
          <cylinderGeometry args={[0.038, 0.034, 0.09, 16]} />
          <meshStandardMaterial color="#f0ede6" roughness={0.4} />
        </mesh>
      ))}
      {/* whiteboard with a chart, wall clock */}
      <Box p={[M - 0.6, 1.5, -2.13]} s={[2.0, 1.0, 0.03]} c="#f7f7f4" rough={0.3} />
      {[0.3, 0.5, 0.42, 0.7, 0.62].map((hh, i) => (
        <Box key={i} p={[M - 1.3 + i * 0.32, 1.12 + hh * 0.35, -2.11]} s={[0.16, hh * 0.7, 0.01]} c={i === 3 ? '#d0402a' : '#3b6fd8'} />
      ))}
      <group position={[M + 1.3, 2.05, -2.14]}>
        <mesh position={[0, 0, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.03, 40]} />
          <meshStandardMaterial color="#23262d" />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <circleGeometry args={[0.186, 48]} />
          <meshStandardMaterial map={clock.tex} roughness={0.5} />
        </mesh>
      </group>
      <mesh position={[M + 2.9, 1.5, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[5.8, 1.8]} />
        <meshBasicMaterial color="#fff3df" map={blinds} toneMapped={false} />
      </mesh>
    </group>
  );
};
