// Baitul Hikmah, the great hall: an arcaded nave of pointed arches, walls of book shelves, clerestory sun,
// hanging oil lamps, scholars' desks. States: grow (shelves rising, time-lapse), sun/lamps (day..night),
// fire (1258).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {prng, woodTexture} from '../warung/textures';
import {Box, LightCone, Motes, V3} from '../r10/common';
import {SPINE_COLORS, arabicPage, callPanel, carpet, lattice, limePlaster, smokePuff, softDot, starTiles, stoneFloor} from './tex12';
import {DESKS, HALL, HX} from '../../scenes/r12/layout';

export type HallState = {grow: number; sun: number; lamps: number; fire: number; s: number; dusk?: number};

/** two-centred pointed arch outline (span w, springing at hs), as a path from left foot to right foot */
export const archPath = (w: number, hs: number, c = 0.22) => {
  const half = w / 2;
  const cc = w * c;
  const R = half + cc;
  const pts: THREE.Vector2[] = [new THREE.Vector2(-half, 0), new THREE.Vector2(-half, hs)];
  const apexA = Math.acos(cc / R);
  for (let k = 1; k <= 14; k++) {
    const a = Math.PI - (Math.PI - apexA) * (k / 14);
    pts.push(new THREE.Vector2(cc + Math.cos(a) * R, hs + Math.sin(a) * R));
  }
  for (let k = 1; k <= 14; k++) {
    const a = apexA - apexA * (k / 14);
    pts.push(new THREE.Vector2(-cc + Math.cos(a) * R, hs + Math.sin(a) * R));
  }
  pts.push(new THREE.Vector2(half, 0));
  return {pts, apex: hs + Math.sqrt(R * R - cc * cc)};
};

/** a wall slab (width w, height h, thickness d) pierced by a pointed arch (span aw, springing ah) */
export const archWallGeo = (w: number, h: number, d: number, aw: number, ah: number) => {
  // one simple outline (no holes): left pier, up and over the arch, right pier, across the top
  const {pts} = archPath(aw, ah);
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0);
  pts.forEach((p) => sh.lineTo(p.x, p.y));
  sh.lineTo(w / 2, 0);
  sh.lineTo(w / 2, h);
  sh.lineTo(-w / 2, h);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {depth: d, bevelEnabled: false, curveSegments: 4});
  geo.translate(0, 0, -d / 2);
  return geo;
};

const Lamp: React.FC<{p: V3; on: number; t: number; i: number}> = ({p, on, t, i}) => {
  const flick = 0.85 + 0.15 * Math.sin(t * 13 + i * 2.1) * Math.sin(t * 7.3 + i);
  return (
    <group position={p}>
      <mesh position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 2.8, 4]} />
        <meshStandardMaterial color="#3a2a1a" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* brass ring and glass bowl */}
      <mesh>
        <torusGeometry args={[0.2, 0.012, 6, 24]} />
        <meshStandardMaterial color="#b0843c" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.12, 0]}>
        <sphereGeometry args={[0.13, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65]} />
        <meshStandardMaterial color="#ffd89a" emissive="#ffb060" emissiveIntensity={2.2 * on * flick} transparent opacity={0.82} roughness={0.2} />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.028, 8, 6]} />
        <meshBasicMaterial color="#fff1c8" toneMapped={false} transparent opacity={on} />
      </mesh>
    </group>
  );
};

export const HallWorld: React.FC<HallState> = ({grow, sun, lamps, fire, s, dusk = 0}) => {
  const scene = useThree((st) => st.scene);
  const T = useMemo(() => {
    const floor = stoneFloor();
    const plaster = limePlaster('#dcc8a2', 5);
    plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
    plaster.repeat.set(4, 2);
    const wood = woodTexture(4, 3);
    const tiles = starTiles();
    tiles.repeat.set(16, 1);
    return {
      floor: new THREE.MeshStandardMaterial({map: floor, roughness: 0.75}),
      plaster: new THREE.MeshStandardMaterial({map: plaster, roughness: 0.95}),
      plasterArch: new THREE.MeshStandardMaterial({map: plaster, roughness: 0.95, side: THREE.DoubleSide}),
      wood: new THREE.MeshStandardMaterial({map: wood, color: '#8a5a32', roughness: 0.75}),
      woodDark: new THREE.MeshStandardMaterial({map: wood, color: '#5a3820', roughness: 0.8}),
      tiles: new THREE.MeshStandardMaterial({map: tiles, roughness: 0.4}),
      lattice: new THREE.MeshStandardMaterial({map: lattice(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8}),
      sign: new THREE.MeshStandardMaterial({map: callPanel('بَيْتُ الحِكْمَة', 1024, 256, 140), roughness: 0.6, emissive: '#e6c174', emissiveIntensity: 0.06}),
      carpets: [1, 2, 3].map((k) => new THREE.MeshStandardMaterial({map: carpet(k, k === 2 ? '#26305a' : '#8a2a22', k === 2 ? '#8a2a22' : '#26305a'), roughness: 0.95})),
      page: new THREE.MeshStandardMaterial({map: arabicPage('بسم الله', 11), roughness: 0.9}),
      sky: new THREE.MeshBasicMaterial({color: '#fff3d6', toneMapped: false}),
      dot: softDot(),
      smoke: smokePuff(),
    };
  }, []);

  // ---- shelves: units along both side walls; books as one instanced mesh ----
  const shelves = useMemo(() => {
    const units: {x: number; z: number; side: number; th: number}[] = [];
    let k = 0;
    for (const side of [-1, 1])
      for (let z = HALL.z0 + 1.2; z < HALL.z1 - 1.0; z += 1.75) {
        units.push({x: HX + side * (HALL.half - 0.25), z, side, th: 0});
        k++;
      }
    // growth order: two old cabinets at the back first (Harun's library), then outward
    units.forEach((u) => (u.th = 0.1 + 0.85 * Math.min(1, Math.abs(u.z - (HALL.z0 + 3)) / (HALL.z1 - HALL.z0))));
    units.sort((a, b) => a.th - b.th);
    units[0].th = units[1].th = 0;
    const r = prng(17);
    const books: {u: number; p: V3; s: V3; c: string}[] = [];
    units.forEach((u, ui) => {
      for (let shelf = 0; shelf < 5; shelf++) {
        let off = -0.74;
        const y = 0.12 + shelf * 0.62;
        while (off < 0.7) {
          const w = 0.035 + r() * 0.05;
          const h = 0.3 + r() * 0.2;
          const lying = r() < 0.08;
          if (lying) {
            const n = 2 + Math.floor(r() * 3);
            for (let q = 0; q < n; q++) books.push({u: ui, p: [off + 0.14, y + 0.03 + q * 0.05, 0], s: [0.26, 0.045, 0.3], c: SPINE_COLORS[Math.floor(r() * SPINE_COLORS.length)]});
            off += 0.32;
          } else {
            books.push({u: ui, p: [off + w / 2, y + h / 2, (r() - 0.5) * 0.04], s: [w, h, 0.28 + r() * 0.05], c: SPINE_COLORS[Math.floor(r() * SPINE_COLORS.length)]});
            off += w + 0.004;
          }
          if (r() < 0.05) off += 0.08;
        }
      }
    });
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({roughness: 0.8});
    const inst = new THREE.InstancedMesh(geo, mat, books.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const col = new THREE.Color();
    books.forEach((b, i) => inst.setColorAt(i, col.set(b.c)));
    return {units, books, inst};
  }, []);

  // place books per frame (growth scales each unit from the floor; fire tips some off the shelves)
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const ch = new THREE.Color();
    shelves.books.forEach((b, i) => {
      const u = shelves.units[b.u];
      const g = Math.min(1, Math.max(0, (grow - u.th) / 0.1));
      const pop = Math.min(1, Math.max(0, (grow - u.th - 0.04 - (b.p[1] / 3.2) * 0.05) / 0.05));
      let fall = 0;
      if (fire > 0) {
        const fh = ((i * 7919) % 1000) / 1000;
        if (fh < 0.18) fall = Math.max(0, (fire - fh * 2) * 1.5);
      }
      const lx = b.p[0];
      const ly = b.p[1] * g - fall * fall * 2.2;
      const lz = b.p[2] + fall * 0.6;
      // the unit faces the nave: local x runs along the wall (z), local z points inward
      v.set(u.x + -u.side * (lz + 0.05), Math.max(0.03, ly), u.z + lx);
      e.set(fall * 2.5 * ((i % 2) * 2 - 1), u.side > 0 ? -Math.PI / 2 : Math.PI / 2, fall * 1.7);
      q.setFromEuler(e);
      sc.set(b.s[0] * pop, b.s[1] * pop * g, b.s[2] * pop);
      m.compose(v, q, sc);
      shelves.inst.setMatrixAt(i, m);
      if (fire > 0.3 && i % 5 === 0) {
        ch.set(SPINE_COLORS[i % SPINE_COLORS.length]).lerp(new THREE.Color('#1a0e08'), Math.min(1, (fire - 0.3) * 1.4));
        shelves.inst.setColorAt(i, ch);
      }
    });
    shelves.inst.instanceMatrix.needsUpdate = true;
    if (shelves.inst.instanceColor) shelves.inst.instanceColor.needsUpdate = true;
  }

  const arch = useMemo(() => archWallGeo(3.0, 5.4, 0.42, 2.3, 2.9), []);
  const backArch = useMemo(() => archWallGeo(11.2, 7.2, 0.6, 4.4, 3.8), []);
  const win = useMemo(() => archPath(1.0, 0.7), []);
  const winGeo = useMemo(() => {
    const sh = new THREE.Shape(win.pts);
    return new THREE.ShapeGeometry(sh);
  }, [win]);

  // fire sprites
  const fireData = useMemo(() => {
    const r = prng(41);
    const flames = Array.from({length: 90}, () => {
      const side = r() < 0.5 ? -1 : 1;
      return {p: [HX + side * (HALL.half - 0.5 - r() * 0.6), r() * 3.6, HALL.z0 + 1 + r() * (HALL.z1 - HALL.z0 - 2)] as V3, ph: r() * 6.28, sz: 0.5 + r() * 1.2, th: r()};
    });
    const embers = Array.from({length: 260}, () => ({x: HX + (r() - 0.5) * 10, z: HALL.z0 + r() * (HALL.z1 - HALL.z0), ph: r(), sp: 0.4 + r() * 0.8, sw: r() * 6.28}));
    const smoke = Array.from({length: 40}, () => ({x: HX + (r() - 0.5) * 9, z: HALL.z0 + r() * (HALL.z1 - HALL.z0), ph: r(), sz: 2 + r() * 3}));
    return {flames, embers, smoke};
  }, []);

  scene.fog = new THREE.Fog(fire > 0 ? '#2a1008' : dusk > 0 ? '#1a1420' : '#c9b38a', fire > 0 ? 6 : 14, fire > 0 ? 30 : 60);
  scene.background = new THREE.Color(fire > 0 ? '#1a0804' : '#2a2018');

  const flick = (k: number) => 0.8 + 0.2 * Math.sin(s * 11 + k) * Math.sin(s * 5.3 + k * 2);
  const sunI = sun * (1 - fire);
  const lampI = Math.max(lamps, fire > 0 ? 0.0 : 0);
  return (
    <group>
      {/* light */}
      <hemisphereLight args={[fire > 0 ? '#ff8a4a' : '#ffe9c6', fire > 0 ? '#3a1408' : '#6a5038', 0.35 + 0.35 * sunI + 0.12 * lampI + 0.25 * fire]} />
      <directionalLight
        position={[HX - 14, 15, -3]}
        target-position={[HX, 0, -6]}
        intensity={3.2 * sunI}
        color="#ffe2b0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <ambientLight intensity={0.12 + 0.1 * lampI} color="#ffcf9a" />
      {[-12, -6, 0].map((z, k) => (
        <pointLight key={k} position={[HX, 3.0, z]} intensity={lampI * 9 * flick(k)} distance={9} decay={1.6} color="#ffb766" />
      ))}
      {fire > 0 &&
        [-14, -9, -4, 1].map((z, k) => (
          <pointLight key={'f' + k} position={[HX + (k % 2 ? 3.5 : -3.5), 1.8, z]} intensity={fire * 26 * flick(k + 5)} distance={14} decay={1.5} color="#ff6a2a" />
        ))}

      {/* floor, carpets */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[HX, 0, (HALL.z0 + HALL.z1) / 2]} material={T.floor} receiveShadow>
        <planeGeometry args={[HALL.half * 2, HALL.z1 - HALL.z0]} />
      </mesh>
      {[-10.5, -6.2, -1.9].map((z, k) => (
        <mesh key={k} rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[HX, 0.006, z]} material={T.carpets[k]} receiveShadow>
          <planeGeometry args={[2.6, 3.9]} />
        </mesh>
      ))}

      {/* side walls (with clerestory windows) and ceiling */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[HX + side * HALL.half, HALL.h / 2, (HALL.z0 + HALL.z1) / 2]} rotation={[0, -side * Math.PI / 2, 0]} material={T.plaster} receiveShadow>
            <planeGeometry args={[HALL.z1 - HALL.z0, HALL.h]} />
          </mesh>
          {/* tile band */}
          <mesh position={[HX + side * (HALL.half - 0.02), 3.75, (HALL.z0 + HALL.z1) / 2]} rotation={[0, -side * Math.PI / 2, 0]} material={T.tiles}>
            <planeGeometry args={[HALL.z1 - HALL.z0, 0.4]} />
          </mesh>
          {/* clerestory windows: bright arches + lattice */}
          {Array.from({length: 7}, (_, k) => HALL.z0 + 2 + k * 3.3).map((z, k) => (
            <group key={k} position={[HX + side * (HALL.half - 0.03), 4.4, z]} rotation={[0, -side * Math.PI / 2, 0]}>
              <mesh geometry={winGeo} material={T.sky} scale={[1.05, 1.05, 1]} />
              <mesh geometry={winGeo} material={T.lattice} position={[0, 0, 0.01]} scale={[1.05, 1.05, 1]} />
            </group>
          ))}
        </group>
      ))}
      <mesh position={[HX, HALL.h, (HALL.z0 + HALL.z1) / 2]} rotation={[Math.PI / 2, 0, 0]} material={T.woodDark}>
        <planeGeometry args={[HALL.half * 2, HALL.z1 - HALL.z0]} />
      </mesh>
      {Array.from({length: 13}, (_, k) => HALL.z0 + 1 + k * 2).map((z, k) => (
        <Box key={k} p={[HX, HALL.h - 0.15, z]} s={[HALL.half * 2, 0.26, 0.22]} m={T.wood} />
      ))}

      {/* arcades: columns and pointed arches along the nave */}
      {[-1, 1].map((side) =>
        Array.from({length: 8}, (_, k) => HALL.z0 + 1.5 + k * 3).map((z, k) => (
          <group key={`${side}-${k}`}>
            <mesh position={[HX + side * HALL.arcade, 0, z + 1.5]} rotation={[0, Math.PI / 2, 0]} geometry={arch} material={T.plasterArch} castShadow receiveShadow />
            <mesh position={[HX + side * HALL.arcade, 1.45, z]} castShadow>
              <cylinderGeometry args={[0.17, 0.2, 2.9, 16]} />
              <meshStandardMaterial color="#d8c6a2" roughness={0.8} />
            </mesh>
            <Box p={[HX + side * HALL.arcade, 2.95, z]} s={[0.5, 0.14, 0.5]} c="#c9b48c" />
            <Box p={[HX + side * HALL.arcade, 0.08, z]} s={[0.46, 0.16, 0.46]} c="#c9b48c" />
          </group>
        ))
      )}
      {/* wall above the arcade up to the ceiling */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[HX + side * HALL.arcade, 6.2, (HALL.z0 + HALL.z1) / 2]} rotation={[0, Math.PI / 2, 0]} material={T.plasterArch}>
          <planeGeometry args={[HALL.z1 - HALL.z0, 1.6]} />
        </mesh>
      ))}

      {/* back wall: a great arch with a lattice window, the name panel above */}
      <mesh position={[HX, 0, HALL.z0]} geometry={backArch} material={T.plaster} receiveShadow />
      <mesh position={[HX, 0, HALL.z0 - 0.35]}>
        <planeGeometry args={[5, 7]} />
        <meshBasicMaterial color={fire > 0 ? '#ff7a3a' : '#fff0cc'} toneMapped={false} />
      </mesh>
      <mesh position={[HX, 2.8, HALL.z0 - 0.25]} material={T.lattice}>
        <planeGeometry args={[4.6, 5.6]} />
      </mesh>
      <mesh position={[HX, 6.55, HALL.z0 + 0.32]} material={T.sign}>
        <planeGeometry args={[3.6, 0.9]} />
      </mesh>
      <mesh position={[HX, HALL.h / 2, HALL.z1]} rotation={[0, Math.PI, 0]} material={T.plaster}>
        <planeGeometry args={[HALL.half * 2, HALL.h]} />
      </mesh>

      {/* shelves: frames (scaled by growth) and books */}
      {shelves.units.map((u, k) => {
        const g = Math.min(1, Math.max(0, (grow - u.th) / 0.1));
        if (g <= 0) return null;
        return (
          <group key={k} position={[u.x, 0, u.z]} rotation={[0, u.side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]} scale={[1, g, 1]}>
            <Box p={[0, 1.6, -0.2]} s={[1.6, 3.2, 0.04]} m={T.woodDark} />
            <Box p={[-0.79, 1.6, 0]} s={[0.04, 3.2, 0.42]} m={T.wood} />
            <Box p={[0.79, 1.6, 0]} s={[0.04, 3.2, 0.42]} m={T.wood} />
            {[0, 1, 2, 3, 4, 5].map((q) => (
              <Box key={q} p={[0, 0.1 + q * 0.62, 0]} s={[1.6, 0.04, 0.42]} m={T.wood} />
            ))}
            {/* arched crown */}
            <Box p={[0, 3.28, 0]} s={[1.7, 0.16, 0.48]} m={T.wood} />
          </group>
        );
      })}
      <primitive object={shelves.inst} />

      {/* desks: slanted lecterns with a manuscript, a stool for each scholar */}
      {DESKS.map((d, k) => (
        <group key={k} position={[d.x, 0, d.z]} rotation={[0, d.rot, 0]}>
          <Box p={[0, 0.36, 0.55]} s={[0.9, 0.72, 0.5]} m={T.wood} />
          <Box p={[0, 0.76, 0.55]} s={[0.94, 0.05, 0.56]} m={T.woodDark} r={[-0.18, 0, 0]} />
          <mesh position={[0, 0.8, 0.53]} rotation={[-Math.PI / 2 - 0.18, 0, 0]} material={T.page}>
            <planeGeometry args={[0.42, 0.3]} />
          </mesh>
          <mesh position={[0.36, 0.81, 0.42]}>
            <cylinderGeometry args={[0.03, 0.035, 0.06, 12]} />
            <meshStandardMaterial color="#2a2018" roughness={0.4} />
          </mesh>
          <Box p={[0, 0.21, -0.1]} s={[0.44, 0.42, 0.38]} m={T.woodDark} />
          <Box p={[0, 0.43, -0.1]} s={[0.46, 0.04, 0.4]} c="#7a2a22" rough={0.95} />
          {/* a stack of codices beside the desk */}
          {[0, 1, 2].map((q) => (
            <Box key={q} p={[-0.62, 0.025 + q * 0.05, 0.5]} s={[0.26, 0.045, 0.32]} c={SPINE_COLORS[(k * 3 + q) % SPINE_COLORS.length]} r={[0, q * 0.2, 0]} />
          ))}
        </group>
      ))}

      {/* hanging lamps */}
      {[-14, -10, -6, -2, 2].map((z, k) => (
        <Lamp key={k} p={[HX, 3.3, z]} on={Math.min(1, lampI + fire)} t={s} i={k} />
      ))}

      {/* sun beams from the clerestory (left wall) */}
      {sunI > 0.02 &&
        Array.from({length: 6}, (_, k) => HALL.z0 + 2 + k * 3.3).map((z, k) => (
          <LightCone key={k} p={[HX - 2.5, 2.8, z + 0.6]} r0={0.42} r1={0.9} h={6.4} color="#ffd9a0" strength={0.16 * sunI} rot={[0, 0, -0.85]} />
        ))}
      <Motes s={s} center={[HX, 2.5, -6]} size={[9, 5, 20]} n={420} color={fire > 0 ? '#ffb070' : '#ffe2b0'} opacity={0.35 + 0.3 * sunI} seed={12} px={7} />

      {/* fire: flames on the shelves, rising embers, smoke under the ceiling */}
      {fire > 0 && <Fire s={s} fire={fire} data={fireData} dot={T.dot} smoke={T.smoke} />}
    </group>
  );
};

const Fire: React.FC<{s: number; fire: number; data: {flames: {p: V3; ph: number; sz: number; th: number}[]; embers: {x: number; z: number; ph: number; sp: number; sw: number}[]; smoke: {x: number; z: number; ph: number; sz: number}[]}; dot: THREE.Texture; smoke: THREE.Texture}> = ({
  s, fire, data, dot, smoke,
}) => {
  const mats = useMemo(
    () => ({
      flame: new THREE.SpriteMaterial({map: dot, color: '#ff8a2a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
      core: new THREE.SpriteMaterial({map: dot, color: '#ffe0a0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
      ember: new THREE.SpriteMaterial({map: dot, color: '#ffb060', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
      smoke: new THREE.SpriteMaterial({map: smoke, color: '#120806', transparent: true, depthWrite: false, opacity: 0.8}),
    }),
    [dot, smoke]
  );
  mats.smoke.opacity = Math.min(0.85, fire);
  return (
    <group>
      {data.flames.map((f, i) => {
        const on = Math.min(1, Math.max(0, (fire - f.th * 0.7) / 0.2));
        if (on <= 0) return null;
        const fl = 0.75 + 0.25 * Math.sin(s * 17 + f.ph) * Math.sin(s * 9 + f.ph * 2);
        const sz = f.sz * on * fl;
        return (
          <group key={i} position={f.p}>
            <sprite material={mats.flame} scale={[sz * 0.7, sz * 1.3, 1]} position={[0, sz * 0.4, 0]} />
            <sprite material={mats.core} scale={[sz * 0.32, sz * 0.6, 1]} position={[0, sz * 0.25, 0]} />
          </group>
        );
      })}
      {data.embers.map((e, i) => {
        const t = (s * e.sp * 0.25 + e.ph) % 1;
        const y = t * 6;
        const a = Math.min(1, fire * 2) * (1 - t);
        if (a <= 0.02) return null;
        return <sprite key={'e' + i} material={mats.ember} position={[e.x + Math.sin(s * 2 + e.sw) * 0.3 * t, y, e.z + Math.cos(s * 1.7 + e.sw) * 0.3 * t]} scale={[0.05 * a + 0.01, 0.05 * a + 0.01, 1]} />;
      })}
      {data.smoke.map((m, i) => {
        const t = (s * 0.06 + m.ph) % 1;
        const sz = m.sz * (0.6 + t);
        return <sprite key={'s' + i} material={mats.smoke} position={[m.x, 4.5 + t * 2.4, m.z]} scale={[sz, sz, 1]} />;
      })}
    </group>
  );
};
