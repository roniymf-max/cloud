// Ayat 9-10: a housing lane (gang) in the morning. The lane runs along x (z -7.2 .. -1.4);
// a row of small pastel houses behind low walls to the north (walls at z -7.45), a paved front
// yard to the south where the girl and Ilham meet (z ~ 0). Low warm sun from the east and the
// camera side, blue sky fill, poles and sagging wires, trees above the roofs.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng, woodTexture} from '../warung/textures';
import {Box, Motes, Plant} from '../r10/common';
import {MistBand, Sky2, V3, noiseTex} from './common';
import {Tree} from './FieldWorld';

const HOUSES = [
  {x: -21, c: '#e9dcc0', door: '#6a4a32'},
  {x: -14, c: '#cfe0d4', door: '#4a5a6a'},
  {x: -7, c: '#f2cfae', door: '#5a3a2a'},
  {x: 0, c: '#dcd6ea', door: '#6a4a32'},
  {x: 7, c: '#f3e4c2', door: '#3f5a4a'},
  {x: 14, c: '#cadcc2', door: '#5a3a2a'},
  {x: 21, c: '#efd2c4', door: '#4a4a5a'},
];

const useMats = () =>
  useMemo(() => {
    const paving = canvasTex(512, 512, (g) => {
      // concrete paving blocks (conblock), slightly uneven tones
      const r = prng(9);
      g.fillStyle = '#9a958c';
      g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 32)
        for (let x = (y / 32) % 2 ? -16 : 0; x < 512; x += 64) {
          const v = 140 + Math.floor(r() * 30);
          g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
          g.fillRect(x + 2, y + 2, 60, 28);
        }
      for (let i = 0; i < 500; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(40,36,30,0.12)' : 'rgba(255,250,240,0.10)';
        g.beginPath();
        g.arc(r() * 512, r() * 512, 1 + r() * 3, 0, 6.28);
        g.fill();
      }
    });
    paving.wrapS = paving.wrapT = THREE.RepeatWrapping;
    paving.repeat.set(40, 3);
    const tiles = canvasTex(256, 256, (g) => {
      const r = prng(3);
      g.fillStyle = '#7a5040';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 64)
        for (let x = 0; x < 256; x += 64) {
          const v = r() * 18;
          g.fillStyle = `rgb(${176 + v},${118 + v},${92 + v})`;
          g.fillRect(x + 2, y + 2, 60, 60);
        }
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(10, 4);
    const ground = noiseTex('#6f7a4a', 21, 0.16, 512, 1200, '#3a3a22');
    ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
    ground.repeat.set(30, 30);
    const wall = noiseTex('#e8e2d4', 7, 0.07, 512, 700, '#8a8070');
    wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
    wall.repeat.set(6, 1);
    const door = woodTexture(5, 9);
    return {
      paving: new THREE.MeshStandardMaterial({map: paving, roughness: 0.92}),
      tiles: new THREE.MeshStandardMaterial({map: tiles, roughness: 0.8}),
      ground: new THREE.MeshStandardMaterial({map: ground, roughness: 1}),
      wall: new THREE.MeshStandardMaterial({map: wall, roughness: 0.95}),
      glass: new THREE.MeshStandardMaterial({color: '#22303a', roughness: 0.12, metalness: 0.6, envMapIntensity: 1.4}),
      frame: new THREE.MeshStandardMaterial({color: '#f4f0e6', roughness: 0.6}),
      roof: new THREE.MeshStandardMaterial({color: '#a4523a', roughness: 0.8}),
      iron: new THREE.MeshStandardMaterial({color: '#2a2d30', roughness: 0.5, metalness: 0.4}),
      gutter: new THREE.MeshStandardMaterial({color: '#3a3832', roughness: 1}),
      doorWood: door,
    };
  }, []);

/** gable roof along x: a triangular prism */
const Roof: React.FC<{p: V3; w: number; d: number; h: number; m: THREE.Material}> = ({p, w, d, h, m}) => {
  const geo = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-d / 2, 0);
    sh.lineTo(d / 2, 0);
    sh.lineTo(0, h);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {depth: w, bevelEnabled: false});
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  }, [w, d, h]);
  return <mesh geometry={geo} position={p} material={m} castShadow receiveShadow />;
};

const House: React.FC<{cx: number; x: number; c: string; door: string; M: ReturnType<typeof useMats>}> = ({cx, x, c, door, M}) => {
  const X = cx + x;
  const front = -8.8;
  const body = useMemo(() => {
    const t = noiseTex(c, Math.round(x * 7 + 200), 0.06, 256, 400, '#6a6050');
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    return new THREE.MeshStandardMaterial({map: t, roughness: 0.95});
  }, [c, x]);
  const doorM = useMemo(() => new THREE.MeshStandardMaterial({map: M.doorWood, color: door, roughness: 0.7}), [door, M]);
  return (
    <group>
      <Box p={[X, 1.6, front - 3]} s={[6.2, 3.2, 6]} m={body} />
      <Roof p={[X, 3.2, front - 3]} w={6.8} d={7.0} h={1.6} m={M.roof} />
      {/* porch: a flat concrete awning on two posts */}
      <Box p={[X, 2.55, front + 0.65]} s={[3.4, 0.1, 1.3]} m={M.frame} />
      <Box p={[X - 1.6, 1.27, front + 1.2]} s={[0.12, 2.55, 0.12]} m={M.frame} />
      <Box p={[X + 1.6, 1.27, front + 1.2]} s={[0.12, 2.55, 0.12]} m={M.frame} />
      <Box p={[X, 0.08, front + 0.65]} s={[3.4, 0.16, 1.3]} c="#b8ada0" />
      {/* door and windows */}
      <Box p={[X - 0.5, 1.05, front + 0.02]} s={[0.92, 2.1, 0.06]} m={doorM} />
      <Box p={[X - 0.5, 1.05, front + 0.01]} s={[1.08, 2.24, 0.04]} m={M.frame} />
      {[-2.1, 1.3].map((dx, i) => (
        <group key={i}>
          <Box p={[X + dx, 1.55, front + 0.03]} s={[1.2, 1.1, 0.05]} m={M.glass} />
          <Box p={[X + dx, 1.55, front + 0.02]} s={[1.34, 1.24, 0.04]} m={M.frame} />
          {[-0.3, 0, 0.3].map((gx, k) => (
            <Box key={k} p={[X + dx + gx, 1.55, front + 0.07]} s={[0.025, 1.1, 0.025]} m={M.iron} />
          ))}
          <Box p={[X + dx, 0.95, front + 0.12]} s={[1.4, 0.06, 0.2]} m={M.frame} />
        </group>
      ))}
      {/* front wall with a gate opening at the house centre */}
      <Box p={[X - 2.05, 0.5, -7.45]} s={[2.9, 1.0, 0.16]} m={M.wall} />
      <Box p={[X + 2.05, 0.5, -7.45]} s={[2.9, 1.0, 0.16]} m={M.wall} />
      {[-3.5, -0.6, 0.6, 3.5].map((dx, i) => (
        <Box key={i} p={[X + dx, 0.62, -7.45]} s={[0.26, 1.24, 0.26]} m={M.frame} />
      ))}
      <Box p={[X, 0.55, -7.5]} s={[1.18, 1.0, 0.04]} m={M.iron} />
      {/* yard floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[X, 0.012, -8.15]} material={M.tiles} receiveShadow>
        <planeGeometry args={[6.9, 1.3]} />
      </mesh>
    </group>
  );
};

/** wire sagging between two points */
const Wire: React.FC<{a: V3; b: V3; sag: number; m: THREE.Material}> = ({a, b, sag, m}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.009, 4, false);
  }, [a, b, sag]);
  return <mesh geometry={geo} material={m} />;
};

export const StreetWorld: React.FC<{s: number; cx: number}> = ({s, cx}) => {
  const M = useMats();
  const poles = [-24, -10, 4, 18, 32];
  const sunDir: V3 = [0.62, 0.42, 0.66];
  const pots = useMemo(() => {
    const r = prng(17);
    const out: {x: number; z: number; sc: number; seed: number}[] = [];
    for (const h of HOUSES)
      for (const dx of [-3.1, -1.3, 1.2, 2.9]) if (r() < 0.75) out.push({x: h.x + dx + (r() - 0.5) * 0.3, z: -7.2, sc: 0.55 + r() * 0.35, seed: Math.floor(r() * 99)});
    // keep the old man's spot clear
    return out.filter((p) => Math.abs(p.x - 8.3) > 0.9);
  }, []);
  return (
    <>
      <Sky2 zen="#4a7fc0" mid="#9cc0e0" hor="#ece4d0" sunDir={sunDir} sunColor="#fff0d0" sunGlow={0.35} center={[cx, 0, 0]} radius={900} />
      <hemisphereLight args={['#c4d8ee', '#8a7a5e', 0.8]} />
      <directionalLight position={[cx + 4 + sunDir[0] * 40, sunDir[1] * 40, -3 + sunDir[2] * 40]} target-position={[cx + 4, 0, -3]} intensity={2.2} color="#ffe2b8"
        castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0006} />
      {/* bounce from the bright paving */}
      <directionalLight position={[cx, -2, 10]} target-position={[cx, 1.5, -3]} intensity={0.35} color="#f2e2c8" />
      {/* ground, lane, gutters, the south yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, -20]} material={M.ground} receiveShadow>
        <planeGeometry args={[200, 120]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.006, -4.3]} material={M.paving} receiveShadow>
        <planeGeometry args={[90, 5.8]} />
      </mesh>
      <Box p={[cx, 0.01, -7.28]} s={[90, 0.02, 0.22]} m={M.gutter} shadow={false} />
      <Box p={[cx, 0.01, -1.32]} s={[90, 0.02, 0.22]} m={M.gutter} shadow={false} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.014, 1.0]} material={M.tiles} receiveShadow>
        <planeGeometry args={[40, 4.6]} />
      </mesh>
      {/* south yard fence, open in front of the pair */}
      {[[-12, -2.6], [3.2, 16]].map(([a, b], i) => (
        <group key={i}>
          <Box p={[cx + (a + b) / 2, 0.2, -1.1]} s={[b - a, 0.4, 0.18]} m={M.wall} />
          {Array.from({length: Math.floor((b - a) / 0.16)}, (_, k) => (
            <Box key={k} p={[cx + a + 0.08 + k * 0.16, 0.72, -1.1]} s={[0.025, 0.66, 0.025]} m={M.iron} shadow={false} />
          ))}
          <Box p={[cx + (a + b) / 2, 1.06, -1.1]} s={[b - a, 0.04, 0.05]} m={M.iron} />
        </group>
      ))}
      {HOUSES.map((h) => (
        <House key={h.x} cx={cx} x={h.x} c={h.c} door={h.door} M={M} />
      ))}
      {pots.map((p, i) => (
        <group key={i}>
          <mesh position={[cx + p.x, 0.14 * p.sc, p.z]} castShadow>
            <cylinderGeometry args={[0.16 * p.sc, 0.11 * p.sc, 0.28 * p.sc, 12]} />
            <meshStandardMaterial color={i % 3 ? '#a85a3a' : '#5a6a72'} roughness={0.8} />
          </mesh>
          <Plant p={[cx + p.x, 0.26 * p.sc, p.z]} scale={p.sc * 0.9} seed={p.seed} />
        </group>
      ))}
      {/* poles and wires along the south edge of the lane */}
      {poles.map((x) => (
        <group key={x}>
          <mesh position={[cx + x, 3.6, -1.45]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 7.2, 8]} />
            <meshStandardMaterial color="#8a8a86" roughness={0.7} />
          </mesh>
          <Box p={[cx + x, 6.6, -1.45]} s={[0.08, 0.08, 1.1]} c="#5a5a58" />
        </group>
      ))}
      {poles.slice(0, -1).map((x, i) =>
        [-0.45, 0, 0.45].map((dz, k) => <Wire key={i * 3 + k} a={[cx + x, 6.62, -1.45 + dz]} b={[cx + poles[i + 1], 6.62, -1.45 + dz]} sag={0.45 + k * 0.08} m={M.iron} />)
      )}
      {/* service drops to the houses */}
      {HOUSES.map((h, i) => (
        <Wire key={'d' + i} a={[cx + poles[Math.min(poles.length - 1, Math.max(0, Math.round((h.x + 24) / 14)))], 6.5, -1.45]} b={[cx + h.x + 2.6, 3.0, -8.9]} sag={0.35} m={M.iron} />
      ))}
      {/* trees above and between the roofs, far trees and a minaret */}
      <Tree p={[cx - 10.5, 0, -15]} s={s} seed={3} scale={1.3} />
      <Tree p={[cx + 3.6, 0, -16]} s={s} seed={7} scale={1.5} />
      <Tree p={[cx + 17.5, 0, -14.5]} s={s} seed={11} scale={1.25} />
      <Tree p={[cx - 24, 0, -18]} s={s} seed={13} scale={1.4} />
      <Tree p={[cx + 26, 0, 6]} s={s} seed={19} scale={1.3} />
      <group position={[cx - 30, 0, -48]}>
        <mesh position={[0, 9, 0]}>
          <cylinderGeometry args={[0.7, 0.9, 18, 12]} />
          <meshStandardMaterial color="#e8e4da" roughness={0.8} />
        </mesh>
        <mesh position={[0, 18.6, 0]}>
          <sphereGeometry args={[1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#3f7a64" roughness={0.5} />
        </mesh>
        <mesh position={[0, 20, 0]}>
          <coneGeometry args={[0.12, 0.9, 8]} />
          <meshStandardMaterial color="#c9a24a" roughness={0.4} metalness={0.5} />
        </mesh>
      </group>
      <MistBand p={[cx - 10, 3, -70]} w={260} h={14} color="#e8eef4" opacity={0.45} />
      <Motes s={s} center={[cx + 4, 1.6, -2]} size={[16, 3, 10]} n={140} color="#fff4dc" opacity={0.5} seed={9} px={2.5} />
    </>
  );
};
