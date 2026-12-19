import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, Plane, PI, V3, Palm, canvasTex, mudTex, prng, sandTex, reedTex, spriteTex, std, tex2} from './kit';

/**
 * Ninawa on the Tigris: a walled mud-brick city. Layout (floor y = 0):
 *  walls: square x,z in [-34, 34]; the gate in the south wall at (0, 34) facing +z
 *  main street from the gate north to the square (centre 0, 0); the temple terrace (ziggurat) at z = -22
 *  the river runs east-west north of the walls (z -50 .. -95); outside the gate a road south and an open field (z 44 .. 80)
 */
export const CITY = {wall: 34, gateZ: 34, gateHalf: 2.6, squareZ: 0, templeZ: -22, idolZ: -10, river0: -50, river1: -95, fieldZ: 58};

const glazeTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(19);
    g.fillStyle = '#1f4f8a';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 16)
      for (let x = (y / 16) % 2 ? 0 : 16; x < 512; x += 32) {
        g.fillStyle = `rgba(${r() < 0.5 ? '10,30,70' : '80,140,210'},${0.15 + r() * 0.25})`;
        g.fillRect(x, y, 31, 15);
      }
    g.strokeStyle = 'rgba(10,20,40,0.5)';
    for (let y = 0; y < 512; y += 16) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(512, y);
      g.stroke();
    }
    // a band of rosettes in gold
    for (const by of [96, 416]) {
      g.fillStyle = '#e2b860';
      g.fillRect(0, by - 34, 512, 4);
      g.fillRect(0, by + 30, 512, 4);
      for (let x = 32; x < 512; x += 64) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * PI * 2;
          g.beginPath();
          g.ellipse(x + Math.cos(a) * 11, by + Math.sin(a) * 11, 9, 5, a, 0, PI * 2);
          g.fill();
        }
        g.fillStyle = '#f4e2b0';
        g.beginPath();
        g.arc(x, by, 6, 0, PI * 2);
        g.fill();
        g.fillStyle = '#e2b860';
      }
    }
  });
const stripeTex = (a: string, b: string, n = 8) =>
  canvasTex(256, 64, (g) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.fillRect((i * 256) / n, 0, 256 / n, 64);
    }
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 54, 256, 10);
  });
const waterNormal = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(4);
    g.fillStyle = 'rgb(128,128,255)';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1600; i++) {
      const x = r() * 512, y = r() * 512, w = 20 + r() * 60;
      const gr = g.createLinearGradient(x, y - 4, x, y + 4);
      gr.addColorStop(0, 'rgba(128,100,255,0)');
      gr.addColorStop(0.5, `rgba(${r() < 0.5 ? '128,160,255' : '128,96,255'},0.5)`);
      gr.addColorStop(1, 'rgba(128,100,255,0)');
      g.fillStyle = gr;
      g.fillRect(x, y - 4, w, 8);
    }
  });

type Mats = Record<string, THREE.Material>;
export const useCityMats = () =>
  useMemo(() => {
    const wn = tex2(waterNormal(), 6, 6);
    wn.colorSpace = THREE.NoColorSpace;
    const mud = [mudTex('#c9a77a', 1), mudTex('#bf9a6c', 2), mudTex('#d4b48a', 3), mudTex('#b8916a', 4)].map((t) => std({map: tex2(t, 1, 1), roughness: 0.95}));
    return {
      mud,
      wall: std({map: tex2(mudTex('#b8946a', 7), 6, 1), roughness: 0.95}),
      tower: std({map: tex2(mudTex('#b08a60', 8), 3, 1), roughness: 0.95}),
      temple: std({map: tex2(mudTex('#a88058', 9), 4, 1), roughness: 0.95}),
      glaze: std({map: tex2(glazeTex(), 1, 1), roughness: 0.35, metalness: 0.05}),
      ground: std({map: tex2(sandTex('#c8a878', 21), 60, 60), roughness: 1}),
      street: std({map: tex2(sandTex('#a88a64', 22, false), 10, 60), roughness: 1}),
      square: std({map: tex2(sandTex('#b39470', 23, false), 12, 10), roughness: 1}),
      beam: std({color: '#5a3e26', roughness: 0.85}),
      dark: std({color: '#2a1c12', roughness: 1}),
      door: std({color: '#4a3020', roughness: 0.8}),
      stone: std({color: '#4a4440', roughness: 0.7}),
      stoneDark: std({color: '#2e2a28', roughness: 0.55, metalness: 0.15}),
      gold: std({color: '#c89a48', roughness: 0.35, metalness: 0.7}),
      cloth: [std({map: stripeTex('#a83a2a', '#e8d8b8'), side: THREE.DoubleSide}), std({map: stripeTex('#2a5a7a', '#e0d0b0'), side: THREE.DoubleSide}), std({map: stripeTex('#c8902a', '#f0e4c8'), side: THREE.DoubleSide}), std({color: '#7a4a6a', side: THREE.DoubleSide})],
      reed: std({map: tex2(reedTex('#b8995a'), 2, 2), roughness: 1}),
      pot: std({color: '#a8603a', roughness: 0.8}),
      basket: std({color: '#a8884a', roughness: 1}),
      fruit: [std({color: '#d88a2a'}), std({color: '#7a2a3a'}), std({color: '#8aa83a'}), std({color: '#c8b048'})],
      leaf: std({color: '#4a6a2a', roughness: 0.8, side: THREE.DoubleSide}),
      leafDark: std({color: '#38541f', roughness: 0.8, side: THREE.DoubleSide}),
      trunk: std({color: '#6a5034', roughness: 1}),
      river: std({color: '#3a5a5a', roughness: 0.12, metalness: 0.35, normalMap: wn, normalScale: new THREE.Vector2(0.6, 0.6)}),
      bank: std({map: tex2(sandTex('#8a7450', 24, false), 40, 4), roughness: 1}),
      reedGreen: std({color: '#6a7a3a', roughness: 0.9, side: THREE.DoubleSide}),
      flame: new THREE.MeshBasicMaterial({color: '#ffb050', toneMapped: false, transparent: true, opacity: 0.9}),
      flameCore: new THREE.MeshBasicMaterial({color: '#fff0b0', toneMapped: false}),
      lamp: new THREE.MeshBasicMaterial({color: '#ffcf80', toneMapped: false}),
      window: std({color: '#1a120c', roughness: 1, emissive: new THREE.Color('#ff9a40'), emissiveIntensity: 0}),
      boat: std({color: '#6a4a2a', roughness: 0.85}),
    } as unknown as Mats & {mud: THREE.Material[]; cloth: THREE.Material[]; fruit: THREE.Material[]; river: THREE.MeshStandardMaterial; window: THREE.MeshStandardMaterial};
  }, []);
export type CityMats = ReturnType<typeof useCityMats>;

/** one house: walls, a parapet, roof beams poking out, a door, small windows; sometimes an upper room, an awning, a ladder */
const House: React.FC<{p: V3; w: number; d: number; h: number; face: number; seed: number; M: CityMats; lit: number}> = ({p, w, d, h, face, seed, M, lit}) => {
  const r = prng(seed);
  const mat = M.mud[Math.floor(r() * M.mud.length)];
  const upper = r() < 0.45;
  const uw = w * (0.45 + r() * 0.2), ud = d * (0.45 + r() * 0.2);
  const ux = (r() - 0.5) * (w - uw) * 0.8, uz = -(d - ud) * 0.3;
  const awning = r() < 0.35;
  const ladder = r() < 0.3;
  const win = [r() < 0.7, r() < 0.5];
  const cloth = M.cloth[Math.floor(r() * M.cloth.length)];
  const doorX = (r() - 0.5) * (w - 1.6);
  return (
    <group position={p} rotation={[0, face, 0]}>
      <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat} />
      {/* parapet */}
      {[
        [0, d / 2 - 0.12, w, 0.24],
        [0, -d / 2 + 0.12, w, 0.24],
      ].map(([x, z, sx, sz], i) => (
        <Box key={'pa' + i} p={[x, h + 0.3, z]} s={[sx, 0.6, sz]} m={mat} />
      ))}
      {[-1, 1].map((sd) => (
        <Box key={'pb' + sd} p={[(sd * (w - 0.24)) / 2, h + 0.3, 0]} s={[0.24, 0.6, d]} m={mat} />
      ))}
      {/* beam ends below the parapet */}
      {Array.from({length: Math.max(2, Math.floor(w / 0.9))}).map((_, i, a) => (
        <Cyl key={'bm' + i} p={[-w / 2 + ((i + 0.5) * w) / a.length, h - 0.25, d / 2 + 0.18]} r0={0.07} r1={0.07} h={0.4} m={M.beam} seg={6} r={[PI / 2, 0, 0]} cast={false} />
      ))}
      {/* door with a lintel */}
      <Box p={[doorX, 1.0, d / 2 + 0.01]} s={[1.05, 2.0, 0.08]} m={M.door} cast={false} />
      <Box p={[doorX, 2.1, d / 2 + 0.06]} s={[1.4, 0.16, 0.2]} m={M.beam} cast={false} />
      {win[0] && <Box p={[doorX + (doorX > 0 ? -1.6 : 1.6), h * 0.62, d / 2 + 0.01]} s={[0.5, 0.6, 0.06]} m={M.window} cast={false} />}
      {win[1] && <Box p={[w / 2 + 0.01, h * 0.62, 0]} s={[0.06, 0.6, 0.5]} m={M.window} cast={false} />}
      {upper && (
        <group position={[ux, h, uz]}>
          <Box p={[0, 1.3, 0]} s={[uw, 2.6, ud]} m={mat} />
          <Box p={[0, 1.1, ud / 2 + 0.01]} s={[0.8, 1.7, 0.06]} m={M.door} cast={false} />
          <Box p={[0, 2.75, 0]} s={[uw + 0.1, 0.3, ud + 0.1]} m={mat} />
        </group>
      )}
      {awning && (
        <group position={[doorX, 2.45, d / 2 + 0.75]}>
          <mesh material={cloth} rotation={[-PI / 2 + 0.25, 0, 0]} castShadow>
            <planeGeometry args={[2.4, 1.6]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <Cyl key={sd} p={[sd * 1.15, -1.05, 0.65]} r0={0.04} r1={0.04} h={2.4} m={M.beam} seg={5} />
          ))}
        </group>
      )}
      {ladder && (
        <group position={[w / 2 - 0.6, h / 2 + 0.3, d / 2 + 0.45]} rotation={[-0.22, 0, 0]}>
          {[-0.22, 0.22].map((x) => (
            <Cyl key={x} p={[x, 0, 0]} r0={0.035} r1={0.035} h={h + 0.8} m={M.beam} seg={5} />
          ))}
          {Array.from({length: Math.floor(h / 0.4)}).map((_, i) => (
            <Cyl key={'rg' + i} p={[0, -h / 2 + 0.3 + i * 0.4, 0]} r0={0.025} r1={0.025} h={0.44} m={M.beam} seg={5} r={[0, 0, PI / 2]} />
          ))}
        </group>
      )}
      {lit > 0.05 && win[0] && <pointLight position={[doorX, 1.8, d / 2 + 1.2]} color="#ff9a50" intensity={2.2 * lit} distance={6} decay={1.8} />}
    </group>
  );
};

/** a market stall: four posts, a striped cloth roof, a counter with goods */
const Stall: React.FC<{p: V3; rot: number; seed: number; M: CityMats}> = ({p, rot, seed, M}) => {
  const r = prng(seed);
  const cloth = M.cloth[Math.floor(r() * M.cloth.length)];
  return (
    <group position={p} rotation={[0, rot, 0]}>
      {[
        [-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8],
      ].map(([x, z], i) => (
        <Cyl key={i} p={[x, 1.15, z]} r0={0.05} r1={0.05} h={2.3 + (z < 0 ? 0.3 : 0)} m={M.beam} seg={6} />
      ))}
      <mesh material={cloth} position={[0, 2.42, 0]} rotation={[-PI / 2 + 0.12, 0, 0]} castShadow>
        <planeGeometry args={[2.8, 2.0]} />
      </mesh>
      <Box p={[0, 0.45, 0.5]} s={[2.3, 0.9, 0.7]} m={M.beam} />
      {Array.from({length: 5}).map((_, i) => {
        const fm = M.fruit[Math.floor(r() * M.fruit.length)];
        return (
          <group key={i} position={[-0.9 + i * 0.45, 0.9, 0.5]}>
            <Cyl p={[0, 0.06, 0]} r0={0.2} r1={0.15} h={0.14} m={M.basket} seg={10} />
            {Array.from({length: 4}).map((_, k) => (
              <mesh key={k} material={fm} position={[Math.cos(k * 1.6) * 0.08, 0.17 + (k > 2 ? 0.06 : 0), Math.sin(k * 1.6) * 0.08]}>
                <sphereGeometry args={[0.065, 8, 6]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {[-0.6, 0.1, 0.8].map((x, i) => (
        <group key={'pot' + i} position={[x, 0, -0.4]}>
          <mesh material={M.pot} position={[0, 0.32, 0]} scale={[1, 1.2, 1]} castShadow>
            <sphereGeometry args={[0.28, 12, 9]} />
          </mesh>
          <Cyl p={[0, 0.66, 0]} r0={0.1} r1={0.13} h={0.14} m={M.pot} seg={10} />
        </group>
      ))}
    </group>
  );
};

/** fire in a bronze bowl on a tripod */
export const Brazier: React.FC<{p: V3; t: number; M: CityMats; on: number; seed?: number; scale?: number}> = ({p, t, M, on, seed = 1, scale = 1}) => {
  const glow = useMemo(() => spriteTex(1, 0.35), []);
  const fl = 0.8 + 0.2 * Math.sin(t * 13 + seed) * Math.sin(t * 7.3 + seed * 2);
  return (
    <group position={p} scale={[scale, scale, scale]}>
      {[0, 1, 2].map((i) => (
        <Cyl key={i} p={[Math.cos((i * 2 * PI) / 3) * 0.25, 0.5, Math.sin((i * 2 * PI) / 3) * 0.25]} r0={0.025} r1={0.03} h={1.05} m={M.gold} seg={5} r={[Math.sin((i * 2 * PI) / 3) * 0.2, 0, -Math.cos((i * 2 * PI) / 3) * 0.2]} />
      ))}
      <mesh material={M.gold} position={[0, 1.05, 0]}>
        <sphereGeometry args={[0.34, 14, 8, 0, PI * 2, PI / 2, PI / 2]} />
      </mesh>
      {on > 0.01 && (
        <>
          {[0, 1, 2, 3].map((i) => (
            <mesh key={i} material={i === 0 ? M.flameCore : M.flame} position={[Math.sin(i * 2.1 + t * 3) * 0.06, 1.25 + i * 0.05, Math.cos(i * 1.7 + t * 2.6) * 0.06]} scale={[1, (0.9 + 0.3 * Math.sin(t * 11 + i * 1.9)) * on, 1]}>
              <coneGeometry args={[0.22 - i * 0.04, 0.6 - i * 0.05, 8]} />
            </mesh>
          ))}
          <sprite position={[0, 1.4, 0]} scale={[2.6 * fl, 2.6 * fl, 1]} renderOrder={7}>
            <spriteMaterial map={glow} color="#ff9a40" transparent opacity={0.7 * on} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
          <pointLight position={[0, 1.7, 0]} color="#ff9a48" intensity={9 * on * fl} distance={16} decay={1.6} />
        </>
      )}
    </group>
  );
};

/** the stone figure before the temple: a tall crowned figure, faceless, on a stepped pedestal */
const Idol: React.FC<{M: CityMats}> = ({M}) => (
  <group position={[0, 0, CITY.idolZ]}>
    <Box p={[0, 0.4, 0]} s={[3.2, 0.8, 3.2]} m={M.temple} />
    <Box p={[0, 1.1, 0]} s={[2.4, 0.6, 2.4]} m={M.temple} />
    <group position={[0, 1.4, 0]}>
      <Cyl p={[0, 1.9, 0]} r0={0.75} r1={1.05} h={3.8} m={M.stoneDark} seg={8} />
      <Box p={[0, 3.6, 0.1]} s={[2.0, 0.6, 1.1]} m={M.stoneDark} />
      <Box p={[0, 4.4, 0]} s={[0.95, 1.1, 0.95]} m={M.stoneDark} />
      <Box p={[0, 4.0, 0.5]} s={[0.8, 0.9, 0.3]} m={M.stoneDark} />
      <Cyl p={[0, 5.25, 0]} r0={0.42} r1={0.56} h={0.7} m={M.gold} seg={8} />
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={M.gold} position={[sd * 0.55, 5.4, 0]} rotation={[0, 0, sd * -0.6]}>
          <coneGeometry args={[0.09, 0.8, 6]} />
        </mesh>
      ))}
    </group>
  </group>
);

const Ziggurat: React.FC<{M: CityMats}> = ({M}) => (
  <group position={[0, 0, CITY.templeZ]}>
    <Box p={[0, 2.5, 0]} s={[26, 5, 20]} m={M.temple} />
    <Box p={[0, 7.0, -1.5]} s={[18, 4, 14]} m={M.temple} />
    <Box p={[0, 10.8, -2.5]} s={[10, 3.6, 8]} m={M.temple} />
    <Box p={[0, 13.6, -2.5]} s={[5.2, 2.2, 4.4]} m={M.temple} />
    <Box p={[0, 13.4, -0.28]} s={[1.4, 1.8, 0.1]} m={M.dark} />
    {/* the central stair up the front */}
    {Array.from({length: 18}).map((_, i) => (
      <Box key={i} p={[0, 0.15 + i * 0.3, 10.5 + 5.4 - i * 0.6]} s={[4.2, 0.3, 0.62]} m={M.temple} cast={false} />
    ))}
    {Array.from({length: 13}).map((_, i) => (
      <Box key={'u' + i} p={[0, 5.15 + i * 0.3, 5.5 + 3.6 - i * 0.6]} s={[3.0, 0.3, 0.62]} m={M.temple} cast={false} />
    ))}
    {/* buttresses (recessed niches) along the base */}
    {Array.from({length: 13}).map((_, i) => (
      <Box key={'n' + i} p={[-12 + i * 2, 2.5, 10.1]} s={[0.7, 5, 0.3]} m={M.temple} />
    ))}
    {/* blue glazed band around the top shrine */}
    <Box p={[0, 14.85, -2.5]} s={[5.4, 0.35, 4.6]} m={M.glaze} />
  </group>
);

/** walls with crenellations, corner towers, the south gate with glazed towers */
const Walls: React.FC<{M: CityMats; t: number; torches: number}> = ({M, t, torches}) => {
  const W = CITY.wall;
  const segs: {p: V3; s: V3}[] = [];
  // north, east, west full; south split at the gate
  segs.push({p: [0, 3.5, -W], s: [2 * W, 7, 2.4]});
  segs.push({p: [W, 3.5, 0], s: [2.4, 7, 2 * W]});
  segs.push({p: [-W, 3.5, 0], s: [2.4, 7, 2 * W]});
  const gx = CITY.gateHalf + 3.2;
  segs.push({p: [(W + gx) / 2, 3.5, W], s: [W - gx, 7, 2.4]});
  segs.push({p: [-(W + gx) / 2, 3.5, W], s: [W - gx, 7, 2.4]});
  const merlons: V3[] = [];
  for (let x = -W; x <= W; x += 1.6) {
    merlons.push([x, 7.4, -W]);
    if (Math.abs(x) > gx + 0.5) merlons.push([x, 7.4, W + 0.9]);
  }
  for (let z = -W; z <= W; z += 1.6) {
    merlons.push([W + 0.9, 7.4, z]);
    merlons.push([-W - 0.9, 7.4, z]);
  }
  return (
    <group>
      {segs.map((q, i) => (
        <Box key={i} p={q.p} s={q.s} m={M.wall} />
      ))}
      {merlons.map((q, i) => (
        <Box key={'m' + i} p={q} s={[0.8, 0.8, 0.6]} m={M.wall} cast={false} />
      ))}
      {[
        [-W, -W], [W, -W], [-W, W], [W, W],
      ].map(([x, z], i) => (
        <group key={'t' + i}>
          <Cyl p={[x, 5, z]} r0={3.0} r1={3.3} h={10} m={M.tower} seg={20} />
          <Cyl p={[x, 10.4, z]} r0={3.3} r1={3.1} h={0.8} m={M.tower} seg={20} />
        </group>
      ))}
      {/* the gate: two square towers faced with glazed brick, a lintel band, the passage */}
      {[-1, 1].map((sd) => (
        <group key={'g' + sd}>
          <Box p={[sd * (CITY.gateHalf + 1.6), 5.5, W + 0.4]} s={[3.2, 11, 4.2]} m={M.tower} />
          <Box p={[sd * (CITY.gateHalf + 1.6), 5.0, W + 2.52]} s={[3.2, 9, 0.06]} m={M.glaze} cast={false} />
          {Array.from({length: 3}).map((_, k) => (
            <Box key={k} p={[sd * (CITY.gateHalf + 0.6 + k * 1.0), 11.4, W + 2.1]} s={[0.7, 0.8, 0.6]} m={M.tower} cast={false} />
          ))}
          {torches > 0.01 && <Brazier p={[sd * (CITY.gateHalf + 0.7), 0, W + 3.4]} t={t} M={M} on={torches} seed={sd + 3} />}
        </group>
      ))}
      <Box p={[0, 8.6, W + 0.4]} s={[2 * CITY.gateHalf + 0.2, 4.8, 4.2]} m={M.tower} />
      <Box p={[0, 7.9, W + 2.52]} s={[2 * CITY.gateHalf + 0.2, 3.4, 0.06]} m={M.glaze} cast={false} />
      {/* the dark passage */}
      {[-1, 1].map((sd) => (
        <Box key={'pw' + sd} p={[sd * (CITY.gateHalf - 0.05), 3.1, W + 0.4]} s={[0.1, 6.2, 4.0]} m={M.tower} cast={false} />
      ))}
      <Box p={[0, 6.25, W + 0.4]} s={[2 * CITY.gateHalf, 0.1, 4.0]} m={M.dark} cast={false} />
      {/* open double doors pushed back against the passage walls */}
      {[-1, 1].map((sd) => (
        <Box key={'dr' + sd} p={[sd * (CITY.gateHalf - 0.12), 2.8, W - 0.8]} s={[0.12, 5.6, 2.4]} m={M.door} />
      ))}
    </group>
  );
};

/** the house blocks between the walls (kept off the main street, the square and the temple terrace) */
/** house lots around the square (pure: also used to keep crowds clear of the walls) */
export const cityLots = (() => {
  let memo: {p: V3; w: number; d: number; h: number; face: number; seed: number}[] | null = null;
  return () => {
    if (memo) return memo;
    const r = prng(1234);
    const lots: {p: V3; w: number; d: number; h: number; face: number; seed: number}[] = [];
    for (let gx = -30; gx <= 30; gx += 6.4)
      for (let gz = -30; gz <= 30; gz += 6.4) {
        if (Math.abs(gx) < 6.5 && gz > -6) continue; // main street + square
        if (Math.abs(gx) < 16 && gz > -14 && gz < 9) continue; // the square
        if (Math.abs(gx) < 15 && gz < -12) continue; // temple terrace
        if (r() < 0.12) continue; // a yard
        const w = 4.2 + r() * 1.6, d = 4.2 + r() * 1.6, h = 3.2 + r() * 2.6;
        const face = Math.abs(gx) < 12 ? (gx < 0 ? PI / 2 : -PI / 2) : 0;
        lots.push({p: [gx + (r() - 0.5) * 0.6, 0, gz + (r() - 0.5) * 0.6], w, d, h, face, seed: Math.floor(r() * 1e6)});
      }
    return (memo = lots);
  };
})();
const useLots = () => cityLots();

/** palms: river bank, groves outside the walls, a few in the yards */
export const cityPalms = (() => {
  let memo: {p: V3; h: number; lean: number; seed: number}[] | null = null;
  return () => {
    if (memo) return memo;
    const r = prng(77);
    const out: {p: V3; h: number; lean: number; seed: number}[] = [];
    for (let i = 0; i < 46; i++) out.push({p: [-160 + i * 7 + r() * 4, 0, CITY.river0 + 2 + r() * 6], h: 7 + r() * 5, lean: (r() - 0.5) * 0.5, seed: i});
    for (let i = 0; i < 70; i++) {
      const a = r() * PI * 2, d = 44 + r() * 70;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8 + 6;
      if (z > CITY.river0 - 2 && z < 34 + 4 && Math.abs(x) < 40) continue;
      if (Math.abs(x) < 9 && z > 34) continue; // keep the road clear
      if (z < CITY.river0 + 1 && z > CITY.river1) continue;
      out.push({p: [x, 0, z], h: 6 + r() * 6, lean: (r() - 0.5) * 0.4, seed: 100 + i});
    }
    for (const [x, z] of [[-11, 6], [11, 7], [-13, -8], [13, -9], [5, 22], [-5, 26]]) out.push({p: [x, 0, z], h: 7 + r() * 3, lean: (r() - 0.5) * 0.3, seed: 300 + x});
    return (memo = out);
  };
})();

export const CITY_STALLS: [number, number, number][] = [
  [-10.5, 3, PI / 2], [-10.5, -2, PI / 2], [10.5, 3, -PI / 2], [10.5, -2.5, -PI / 2], [-6.5, 12, PI / 2], [6.5, 15, -PI / 2], [-6.5, 20, PI / 2],
];
export const CITY_WELL = {x: -4, z: 4.5, r: 0.95};

/** solid things on the ground of the city, as circles and boxes in plan (x, z) */
export type Obstacle = {c: [number, number]; r: number} | {box: [number, number, number, number]};
export const cityObstacles = (opts: {stalls?: boolean; idol?: boolean} = {}): Obstacle[] => {
  const o: Obstacle[] = [{c: [CITY_WELL.x, CITY_WELL.z], r: CITY_WELL.r}];
  // the temple mound and its front stair
  o.push({box: [-13, CITY.templeZ - 10, 13, CITY.templeZ + 10]});
  o.push({box: [-2.1, CITY.templeZ + 5.4, 2.1, CITY.templeZ + 16.2]});
  // the south wall either side of the gate
  const gx = CITY.gateHalf + 3.2;
  o.push({box: [-CITY.wall, CITY.wall - 1.2, -gx, CITY.wall + 1.2]}, {box: [gx, CITY.wall - 1.2, CITY.wall, CITY.wall + 1.2]});
  if (opts.idol ?? true) {
    o.push({box: [-1.6, CITY.idolZ - 1.6, 1.6, CITY.idolZ + 1.6]});
    for (const x of [-2.4, 2.4]) o.push({c: [x, CITY.idolZ + 2.4], r: 0.55});
  }
  if (opts.stalls ?? true)
    for (const [x, z, r] of CITY_STALLS) {
      const hx = Math.abs(Math.cos(r)) * 1.3 + Math.abs(Math.sin(r)) * 0.9, hz = Math.abs(Math.sin(r)) * 1.3 + Math.abs(Math.cos(r)) * 0.9;
      o.push({box: [x - hx, z - hz, x + hx, z + hz]});
    }
  for (const l of cityLots()) {
    const sw = Math.abs(Math.sin(l.face)) > 0.5;
    const hx = (sw ? l.d : l.w) / 2, hz = (sw ? l.w : l.d) / 2;
    o.push({box: [l.p[0] - hx, l.p[2] - hz, l.p[0] + hx, l.p[2] + hz]});
  }
  for (const q of cityPalms()) o.push({c: [q.p[0], q.p[2]], r: 0.45});
  return o;
};

export const City: React.FC<{M: CityMats; t: number; lit: number; torches: number; stalls?: boolean; idol?: boolean}> = ({M, t, lit, torches, stalls = true, idol = true}) => {
  const lots = useLots();
  M.window.emissiveIntensity = lit * 1.6;
  const palms = cityPalms();
  return (
    <group>
      {/* ground: desert, the street, the square */}
      <Plane p={[0, -0.01, 0]} s={[1200, 1200]} m={M.ground} />
      <Plane p={[0, 0.003, 22]} s={[9, 26]} m={M.street} />
      <Plane p={[0, 0.003, 120]} s={[7, 160]} m={M.street} />
      <Plane p={[0, 0.004, -2]} s={[30, 22]} m={M.square} />
      {/* the river: banks and water */}
      <Plane p={[0, -0.6, (CITY.river0 + CITY.river1) / 2]} s={[1200, CITY.river0 - CITY.river1]} m={M.river} />
      <Box p={[0, -0.3, CITY.river0 - 0.5]} s={[1200, 0.6, 2]} m={M.bank} cast={false} />
      {Array.from({length: 90}).map((_, i) => {
        const r = prng(500 + i);
        const x = -200 + i * 4.6 + r() * 3;
        return (
          <group key={'rd' + i} position={[x, -0.3, CITY.river0 - 1.6 - r() * 1.4]}>
            {Array.from({length: 6}).map((_, k) => (
              <mesh key={k} material={M.reedGreen} position={[(k - 3) * 0.14, 0.8, 0]} rotation={[Math.sin(t * 1.2 + i + k) * 0.06, k * 0.9, (k - 3) * 0.06]}>
                <planeGeometry args={[0.08, 1.8]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* reed boats on the river */}
      {[[-30, -62, 0.3], [18, -70, -0.2], [55, -58, 0.1]].map(([x, z, r], i) => (
        <group key={'bt' + i} position={[x + Math.sin(t * 0.1 + i) * 2, -0.45 + Math.sin(t * 0.8 + i) * 0.04, z]} rotation={[0, r + PI / 2, Math.sin(t * 0.7 + i) * 0.03]}>
          <mesh material={M.reed} scale={[1, 0.35, 4]} castShadow>
            <sphereGeometry args={[0.9, 16, 8, 0, PI * 2, PI / 2, PI / 2]} />
          </mesh>
          <Cyl p={[0, 1.6, 0]} r0={0.04} r1={0.05} h={3.2} m={M.beam} seg={5} />
        </group>
      ))}
      <Walls M={M} t={t} torches={torches} />
      <Ziggurat M={M} />
      {idol && <Idol M={M} />}
      {idol && [-2.4, 2.4].map((x, i) => <Brazier key={'ib' + i} p={[x, 0, CITY.idolZ + 2.4]} t={t} M={M} on={torches > 0 ? 1 : 0.85} seed={i + 9} scale={1.2} />)}
      {lots.map((l, i) => (
        <House key={i} {...l} M={M} lit={lit} />
      ))}
      {stalls &&
        CITY_STALLS.map(([x, z, r], i) => <Stall key={'st' + i} p={[x, 0, z]} rot={r} seed={i * 7 + 1} M={M} />)}
      {/* a well in the square */}
      <Cyl p={[CITY_WELL.x, 0.45, CITY_WELL.z]} r0={0.9} r1={0.95} h={0.9} m={M.temple} seg={18} />
      <Cyl p={[CITY_WELL.x, 0.92, CITY_WELL.z]} r0={0.75} r1={0.75} h={0.04} m={M.dark} seg={18} cast={false} />
      {palms.map((q, i) => (
        <Palm key={'pm' + i} p={q.p} h={q.h} m={i % 3 ? M.leaf : M.leafDark} trunk={M.trunk} t={t} lean={q.lean} seed={q.seed} />
      ))}
    </group>
  );
};
