import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, PI, V3, plankTex, sailTex, std, tex2, spriteTex} from './kit';

/**
 * An old cargo ship (about 16 m): a planked hull with raised bow and stern, a deck with cargo,
 * one mast with a square sail on a yard, rigging, a stern lantern. Local frame: bow toward +z,
 * waterline y = 0, deck at y = SHIP.deck.
 */
export const SHIP = {L: 16, B: 4.6, deck: 1.35, mastZ: 1.2, mastH: 11};

const hullGeo = () => {
  const nu = 48, nv = 16;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1; // -1 stern .. 1 bow
    const z = (u * SHIP.L) / 2;
    const wHalf = (SHIP.B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.2 : 3.2)), 0.55);
    const top = SHIP.deck + 0.35 + 0.9 * Math.pow(Math.abs(u), 2.4) * (u > 0 ? 1.15 : 1.0);
    const keel = -1.15 * (1 - 0.55 * Math.pow(Math.abs(u), 3));
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1; // -1 port gunwale .. 1 starboard gunwale through the keel
      const a = v * PI * 0.5;
      const x = Math.sin(a) * wHalf * (1 + 0.06 * Math.cos(a));
      const y = keel + (top - keel) * Math.pow(Math.abs(Math.sin(a)), 1.6);
      pos.push(x, y, z);
      uv.push((u + 1) * 3, (y - keel) * 1.1);
    }
  }
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + nv + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
/** the deck outline at height y (inside the gunwales) */
const deckGeo = () => {
  const s = new THREE.Shape();
  const n = 40;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 1.9 - 0.95;
    const wHalf = (SHIP.B / 2 - 0.12) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.2 : 3.2)), 0.55);
    pts.push([wHalf, -(u * SHIP.L) / 2]);
  }
  s.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(([x, z]) => s.lineTo(x, z));
  [...pts].reverse().forEach(([x, z]) => s.lineTo(-x, z));
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-PI / 2);
  return g;
};
/** a sail that bellies in the wind; k = billow */
const sailGeo = (w: number, h: number) => {
  const g = new THREE.PlaneGeometry(w, h, 16, 12);
  return g;
};

export const Ship: React.FC<{t: number; wind: number; lantern: number; sail?: number; cargo?: boolean; wet?: number}> = ({t, wind, lantern, sail = 1, cargo = true, wet = 0}) => {
  const M = useMemo(() => {
    const hull = tex2(plankTex('#6a4a30', 11, 22), 2, 1);
    const deck = tex2(plankTex('#8a6a48', 13, 12), 1, 4);
    deck.rotation = PI / 2;
    return {
      hull: std({map: hull, roughness: 0.75, side: THREE.DoubleSide}),
      deck: std({map: deck, roughness: 0.8}),
      dark: std({color: '#3a2618', roughness: 0.8}),
      rail: std({color: '#5a3a22', roughness: 0.7}),
      rope: std({color: '#8a7650', roughness: 1}),
      sail: std({map: sailTex(), side: THREE.DoubleSide, roughness: 1}),
      crate: std({color: '#8a6a40', roughness: 0.9}),
      sack: std({color: '#b8a27a', roughness: 1}),
      jar: std({color: '#a8643a', roughness: 0.85}),
      metal: std({color: '#3a3430', metalness: 0.6, roughness: 0.4}),
      glass: new THREE.MeshBasicMaterial({color: '#ffcf80', toneMapped: false}),
      eye: std({color: '#e8e0c8', roughness: 0.6}),
    };
  }, []);
  const hg = useMemo(() => hullGeo(), []);
  const dg = useMemo(() => deckGeo(), []);
  const sg = useMemo(() => sailGeo(7.6, 5.4), []);
  const glow = useMemo(() => spriteTex(1, 0.3), []);
  // sail billow and flutter
  const pa = sg.attributes.position as THREE.BufferAttribute;
  const base = useMemo(() => Float32Array.from(pa.array as Float32Array), [pa]);
  for (let i = 0; i < pa.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    const u = x / 3.8, v = (y + 2.7) / 5.4;
    const belly = (1 - u * u) * Math.sin(v * PI) * 0.9 * sail;
    const flap = Math.sin(t * 7 + x * 1.4 + y * 0.9) * 0.08 * wind * (1 - v * 0.5);
    pa.setZ(i, belly * (0.6 + 0.4 * wind) + flap);
  }
  pa.needsUpdate = true;
  sg.computeVertexNormals();
  const yardY = SHIP.deck + SHIP.mastH - 1.2;
  const swing = Math.sin(t * 1.7) * 0.25 * wind;
  return (
    <group>
      <mesh geometry={hg} material={M.hull} castShadow receiveShadow />
      {/* wet darkening band and a dark waterline strake */}
      <mesh geometry={dg} material={M.deck} position={[0, SHIP.deck, 0]} receiveShadow castShadow />
      {/* gunwale rail along both sides */}
      {[-1, 1].map((sd) =>
        Array.from({length: 14}).map((_, i) => {
          const u = (i / 13) * 1.7 - 0.85;
          const w = (SHIP.B / 2 - 0.1) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 2.2 : 3.2)), 0.55);
          const top = SHIP.deck + 0.35 + 0.9 * Math.pow(Math.abs(u), 2.4);
          return <Box key={sd + ':' + i} p={[sd * w, top + 0.28, (u * SHIP.L) / 2]} s={[0.1, 0.56, 0.1]} m={M.rail} />;
        })
      )}
      {/* stern castle with a roof and the lantern */}
      <Box p={[0, SHIP.deck + 0.9, -5.4]} s={[2.8, 1.8, 2.4]} m={M.hull} />
      <Box p={[0, SHIP.deck + 1.86, -5.4]} s={[3.1, 0.12, 2.8]} m={M.dark} />
      <Box p={[0, SHIP.deck + 0.8, -4.18]} s={[0.8, 1.4, 0.06]} m={M.dark} />
      <group position={[0, SHIP.deck + 2.9, -6.6]} rotation={[0, 0, swing * 0.4]}>
        <Cyl p={[0, 0.5, 0]} r0={0.02} r1={0.02} h={1} m={M.metal} seg={6} />
        <Box p={[0, 0, 0]} s={[0.26, 0.36, 0.26]} m={M.metal} />
        <mesh material={M.glass} position={[0, 0, 0]}>
          <boxGeometry args={[0.2, 0.28, 0.2]} />
        </mesh>
        {lantern > 0.01 && (
          <>
            <sprite scale={[2.2, 2.2, 1]} renderOrder={7}>
              <spriteMaterial map={glow} color="#ffb860" transparent opacity={0.85 * lantern} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </sprite>
            <pointLight color="#ffb060" intensity={14 * lantern} distance={14} decay={1.6} />
          </>
        )}
      </group>
      <Cyl p={[0, SHIP.deck + 2.4, -6.6]} r0={0.05} r1={0.06} h={1.6} m={M.dark} seg={6} />
      {/* bow: stem post with a painted eye */}
      <Cyl p={[0, SHIP.deck + 1.3, 7.75]} r0={0.1} r1={0.14} h={2.0} m={M.dark} seg={8} r={[0.35, 0, 0]} />
      {[-1, 1].map((sd) => (
        <mesh key={'eye' + sd} material={M.eye} position={[sd * 1.05, SHIP.deck + 0.45, 6.6]} rotation={[0, sd * 1.2, 0]}>
          <circleGeometry args={[0.22, 20]} />
        </mesh>
      ))}
      {/* mast, yard and sail */}
      <Cyl p={[0, SHIP.deck + SHIP.mastH / 2, SHIP.mastZ]} r0={0.13} r1={0.2} h={SHIP.mastH} m={M.dark} seg={10} />
      <group position={[0, yardY, SHIP.mastZ + 0.25]} rotation={[0, swing * 0.15, 0]}>
        <Cyl p={[0, 0, 0]} r0={0.08} r1={0.08} h={8.4} m={M.dark} seg={8} r={[0, 0, PI / 2]} />
        {sail > 0.01 && <mesh geometry={sg} material={M.sail} position={[0, -2.75, 0.05]} castShadow />}
      </group>
      {/* rigging: stays to bow and stern, shrouds to the sides */}
      {(
        [
          [[0, yardY + 0.9, SHIP.mastZ], [0, SHIP.deck + 2.2, 7.7]],
          [[0, yardY + 0.9, SHIP.mastZ], [0, SHIP.deck + 2.0, -6.6]],
          [[0, yardY, SHIP.mastZ], [-2.1, SHIP.deck + 0.4, SHIP.mastZ - 0.6]],
          [[0, yardY, SHIP.mastZ], [2.1, SHIP.deck + 0.4, SHIP.mastZ - 0.6]],
          [[0, yardY, SHIP.mastZ], [-2.0, SHIP.deck + 0.4, SHIP.mastZ + 1.6]],
          [[0, yardY, SHIP.mastZ], [2.0, SHIP.deck + 0.4, SHIP.mastZ + 1.6]],
        ] as [V3, V3][]
      ).map(([a, b], i) => {
        const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const len = d.length();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        return (
          <mesh key={'r' + i} material={M.rope} position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={q}>
            <cylinderGeometry args={[0.018, 0.018, len, 4]} />
          </mesh>
        );
      })}
      {/* cargo */}
      {cargo && (
        <group position={[0, SHIP.deck, 0]}>
          {(
            [
              [-1.1, 3.4, 0.2], [-0.25, 3.5, -0.1], [-1.0, 4.4, 0.15], [0.9, 3.3, 0.3], [0.85, 4.3, -0.2],
              // aft cargo stands clear of the crew's places (x -1.5..1.5, z -1.2..-3.9) and stays inside the rails
              [-1.5, 0.95, 0.1], [1.5, 1.65, -0.2], [-1.35, -3.75, 0.25],
            ] as V3[]
          ).map(([x, z, r], i) => (
            <Box key={'c' + i} p={[x, 0.36, z]} s={[0.8, 0.72, 0.8]} m={M.crate} r={[0, r, 0]} />
          ))}
          <Box p={[-1.05, 1.06, 3.9]} s={[0.7, 0.66, 0.7]} m={M.crate} r={[0, 0.5, 0]} />
          {(
            [
              [1.75, -2.65], [1.65, -3.3], [1.15, -3.85], [-1.72, -2.65], [0.65, -4.0],
            ] as [number, number][]
          ).map(([x, z], i) => (
            <group key={'j' + i} position={[x, 0, z]}>
              <mesh material={M.jar} position={[0, 0.38, 0]} scale={[1, 1.35, 1]} castShadow>
                <sphereGeometry args={[0.28, 14, 10]} />
              </mesh>
              <Cyl p={[0, 0.78, 0]} r0={0.08} r1={0.11} h={0.16} m={M.jar} seg={10} />
            </group>
          ))}
          {(
            [
              [1.2, 0.2], [1.25, -0.5], [-1.25, -0.4],
            ] as [number, number][]
          ).map(([x, z], i) => (
            <mesh key={'s' + i} material={M.sack} position={[x, 0.26, z]} scale={[1, 0.62, 1.3]} castShadow>
              <sphereGeometry args={[0.38, 12, 8]} />
            </mesh>
          ))}
          {/* coils of rope */}
          <mesh material={M.rope} position={[0.6, 0.06, 5.4]} rotation={[PI / 2, 0, 0]}>
            <torusGeometry args={[0.32, 0.06, 6, 18]} />
          </mesh>
        </group>
      )}
      {/* oars stowed along the rail */}
      {[-1, 1].map((sd) => (
        <Cyl key={'o' + sd} p={[sd * 1.95, SHIP.deck + 0.75, 0]} r0={0.04} r1={0.04} h={6.5} m={M.rail} seg={6} r={[PI / 2, 0, 0]} />
      ))}
      {wet > 0 && null}
    </group>
  );
};
