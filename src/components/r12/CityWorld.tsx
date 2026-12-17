// Baghdad, 9th century: the Round City (double wall, four gates, the green dome at the centre), houses
// spreading beyond the walls, the Tigris with palms on both banks, lanterns at dusk.
// Looks: dusk (golden), night (lanterns, stars), siege (1258: red sky, smoke, fires; Mongol standards on a ridge).
// Extras: the Baitul Hikmah facade, pages flying out over the world, books falling into the river and the ink.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng} from '../warung/textures';
import {SkyDome, V3} from '../r10/common';
import {archWallGeo} from './HallWorld';
import {callPanel, limePlaster, smokePuff, softDot, starTiles} from './tex12';
import {BH, CITY, RIVER} from '../../scenes/r12/layout';

export type CityLook = 'dusk' | 'night' | 'siege' | 'inkDusk';
export type CityState = {
  s: number;
  look: CityLook;
  /** pages flying out from the Baitul Hikmah (0..1 progress) */
  pages?: number;
  /** ink in the river (0..1 spreading) */
  ink?: number;
  /** books falling into the river near the bank (seconds since the first) */
  fall?: number;
  /** 1258: fires and smoke (0..1) */
  siege?: number;
};

type Look = {top: string; horizon: string; sun: V3; sunColor: string; sunSize: number; hemi: [string, string, number]; dir: number; fog: [string, number, number]; lanterns: number; stars: number};
const LOOKS: Record<CityLook, Look> = {
  dusk: {top: '#2c3f72', horizon: '#f2a766', sun: [-0.45, 0.10, 0.88], sunColor: '#ffcf8a', sunSize: 1.2, hemi: ['#ffd9b0', '#5a4030', 0.75], dir: 2.4, fog: ['#d9a77a', 600, 3800], lanterns: 0.7, stars: 0},
  night: {top: '#060b22', horizon: '#243258', sun: [0.4, 0.5, -0.7], sunColor: '#c8d6ff', sunSize: 0.25, hemi: ['#3a4a78', '#141018', 0.45], dir: 0.35, fog: ['#141c34', 500, 3600], lanterns: 1.2, stars: 1},
  siege: {top: '#1c0806', horizon: '#c2421a', sun: [-0.8, 0.04, -0.6], sunColor: '#ff7a3a', sunSize: 0.9, hemi: ['#ff8a5a', '#2a0c06', 0.55], dir: 1.1, fog: ['#5a1c0e', 400, 3200], lanterns: 0.2, stars: 0},
  inkDusk: {top: '#232a40', horizon: '#b0745a', sun: [-0.8, 0.05, -0.6], sunColor: '#ffb07a', sunSize: 0.7, hemi: ['#c9a890', '#2a2420', 0.6], dir: 1.3, fog: ['#7a5a4a', 500, 3400], lanterns: 0.3, stars: 0},
};

const WaterMat = () =>
  new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: {value: 0}, uDeep: {value: new THREE.Color('#1e3c4a')}, uSky: {value: new THREE.Color('#f2a766')}, uSun: {value: new THREE.Color('#ffcf8a')},
        uSunDir: {value: new THREE.Vector3(-0.8, 0.06, -0.6)}, uInk: {value: 0}, uInkOrigin: {value: new THREE.Vector2(0, 0)}, uCam: {value: new THREE.Vector3()},
      },
    ]),
    vertexShader: `varying vec3 vW;
#include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
 }`,
    fragmentShader: `uniform float uTime, uInk; uniform vec3 uDeep, uSky, uSun, uSunDir, uCam; uniform vec2 uInkOrigin; varying vec3 vW;
#include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 p = vW.xz;
        float r = n(p*0.35 + vec2(0.0, uTime*0.4)) * 0.6 + n(p*1.3 - vec2(uTime*0.2, uTime*0.7)) * 0.4;
        vec3 nrm = normalize(vec3((r-0.5)*0.25, 1.0, (n(p*0.9+3.0+uTime*0.3)-0.5)*0.25));
        vec3 v = normalize(uCam - vW);
        float fres = pow(1.0 - max(dot(v, nrm), 0.0), 3.0);
        vec3 col = mix(uDeep, uSky, 0.25 + 0.6*fres);
        vec3 refl = reflect(-v, nrm);
        float sp = pow(max(dot(refl, normalize(uSunDir)), 0.0), 120.0);
        col += uSun * sp * 2.0;
        // ink: spreads downstream (+z) from the origin with a ragged front
        float d = length((p - uInkOrigin) * vec2(1.6, 0.35));
        float front = uInk * 900.0;
        float ink = 1.0 - smoothstep(front - 40.0, front + 40.0, d + (n(p*0.08)*90.0 - 45.0));
        ink *= smoothstep(0.0, 0.05, uInk);
        float swirl = n(p*0.25 + uTime*0.15);
        col = mix(col, vec3(0.012, 0.009, 0.010) + uSun*sp*0.35 + vec3(0.03,0.025,0.02)*swirl*swirl, ink * 0.97);
        gl_FragColor = vec4(col, 1.0);
#include <fog_fragment>
      }`,
  });

export const CityWorld: React.FC<CityState> = ({s, look, pages = 0, ink = 0, fall = -1, siege = 0}) => {
  const scene = useThree((st) => st.scene);
  const camera = useThree((st) => st.camera);
  const L = LOOKS[look];

  const D = useMemo(() => {
    const r = prng(91);
    // ---- houses: instanced boxes inside the ring and in the suburbs, avoiding the river and the plaza ----
    const houses: {p: V3; s: V3; ry: number; c: number}[] = [];
    const tryHouse = (x: number, z: number) => {
      const rr = Math.hypot(x - CITY.x, z - CITY.z);
      if (rr < CITY.plaza + 4) return;
      if (rr > CITY.inner - 4 && rr < CITY.outer + 8) return; // between the walls: the ring road
      if (Math.abs(x - RIVER.x) < RIVER.w / 2 + 14) return;
      if (Math.abs(x - BH.x) < 34 && z > BH.z - 50 && z < BH.z + 70) return;
      const w = 5 + r() * 7;
      const d = 5 + r() * 7;
      const h = 3 + r() * 5 + (rr < CITY.inner ? 1 : 0);
      houses.push({p: [x, h / 2, z], s: [w, h, d], ry: rr < CITY.outer ? Math.atan2(x - CITY.x, z - CITY.z) : (r() - 0.5) * 0.3, c: r()});
    };
    for (let k = 0; k < 3400; k++) {
      const a = r() * Math.PI * 2;
      const rr = CITY.plaza + r() * (CITY.inner - CITY.plaza);
      tryHouse(CITY.x + Math.cos(a) * rr, CITY.z + Math.sin(a) * rr);
    }
    for (let k = 0; k < 7000; k++) {
      // suburbs: Karkh (south-west), Rusafa (across the river), along the banks
      const x = CITY.x - 650 + r() * 1400;
      const z = CITY.z - 700 + r() * 1400;
      if (Math.hypot(x - CITY.x, z - CITY.z) < CITY.outer + 20) continue;
      if (r() < Math.min(1, Math.hypot(x - CITY.x, z - CITY.z) / 750)) continue; // thinner far out
      tryHouse(x, z);
    }
    // ---- palms along both banks and in gardens ----
    const palms: {p: V3; h: number; lean: number; ry: number}[] = [];
    for (let k = 0; k < 900; k++) {
      const side = r() < 0.5 ? -1 : 1;
      const x = RIVER.x + side * (RIVER.w / 2 + 3 + r() * 22);
      const z = -900 + r() * 1800;
      palms.push({p: [x, 0, z], h: 7 + r() * 6, lean: (r() - 0.5) * 0.25, ry: r() * 6.28});
    }
    for (let k = 0; k < 120; k++) {
      const a = r() * Math.PI * 2;
      const rr = CITY.plaza - 6 + r() * 6;
      palms.push({p: [CITY.x + Math.cos(a) * rr, 0, CITY.z + Math.sin(a) * rr], h: 6 + r() * 4, lean: (r() - 0.5) * 0.2, ry: r() * 6.28});
    }
    // ---- lanterns: on houses and along the ring road ----
    const lights: V3[] = houses.filter(() => r() < 0.35).map((h) => [h.p[0] + (r() - 0.5) * h.s[0], h.s[1] * 0.6, h.p[2] + (r() - 0.5) * h.s[2]]);
    for (let k = 0; k < 220; k++) {
      const a = (k / 220) * Math.PI * 2;
      lights.push([CITY.x + Math.cos(a) * (CITY.inner + 6), 2.5, CITY.z + Math.sin(a) * (CITY.inner + 6)]);
    }
    // ---- stars ----
    const stars: number[] = [];
    for (let k = 0; k < 1400; k++) {
      const a = r() * Math.PI * 2;
      const e = Math.asin(0.05 + r() * 0.95);
      stars.push(Math.cos(a) * Math.cos(e) * 1800, Math.sin(e) * 1800, Math.sin(a) * Math.cos(e) * 1800);
    }
    // ---- fires and smoke (siege) ----
    const fires: {p: V3; sz: number; ph: number}[] = [];
    for (let k = 0; k < 60; k++) {
      const a = r() * Math.PI * 2;
      const rr = 10 + r() * 480;
      const x = CITY.x + Math.cos(a) * rr;
      const z = CITY.z + Math.sin(a) * rr;
      if (Math.abs(x - RIVER.x) < RIVER.w / 2 + 6) continue;
      fires.push({p: [x, 2, z], sz: 10 + r() * 26, ph: r() * 6.28});
    }
    // ---- Mongol standards (tug) on the ridge to the north-east, with torches ----
    const standards: {p: V3; h: number}[] = [];
    const torches: V3[] = [];
    for (let k = 0; k < 90; k++) {
      const x = CITY.x - 500 + r() * 1000;
      const z = CITY.z + 860 + r() * 140 + Math.sin(x * 0.02) * 20;
      standards.push({p: [x, ridgeY(x, z), z], h: 7 + r() * 5});
    }
    for (let k = 0; k < 700; k++) {
      const x = CITY.x - 600 + r() * 1200;
      const z = CITY.z + 840 + r() * 220;
      torches.push([x, ridgeY(x, z) + 2.2, z]);
    }
    return {houses, palms, lights, stars, fires, standards, torches};
  }, []);

  const M = useMemo(() => {
    const facade = canvasTex(256, 256, (g) => {
      const r = prng(5);
      g.fillStyle = '#d8c39a';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '110,85,55' : '255,240,210'},${r() * 0.08})`;
        g.fillRect(r() * 256, r() * 256, 3, 3);
      }
      g.fillStyle = '#4a3420';
      for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) if (r() < 0.7) g.fillRect(30 + x * 80, 60 + y * 100, 22, 34);
    });
    const glow = canvasTex(256, 256, (g) => {
      const r = prng(5);
      g.fillStyle = '#000';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1500; i++) r();
      g.fillStyle = '#ffb860';
      for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) if (r() < 0.7 && r() < 0.6) g.fillRect(30 + x * 80, 60 + y * 100, 22, 34);
    });
    const plaster = limePlaster('#d6bf93', 9);
    const tiles = starTiles();
    const houseMat = new THREE.MeshStandardMaterial({map: facade, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.95});
    const houseGeo = new THREE.BoxGeometry(1, 1, 1);
    const houses = new THREE.InstancedMesh(houseGeo, houseMat, D.houses.length);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    D.houses.forEach((h, i) => {
      m4.compose(new THREE.Vector3(...h.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h.ry, 0)), new THREE.Vector3(...h.s));
      houses.setMatrixAt(i, m4);
      houses.setColorAt(i, col.setHSL(0.09 + h.c * 0.03, 0.25 + h.c * 0.2, 0.62 + h.c * 0.18));
    });
    houses.castShadow = true;
    houses.receiveShadow = true;
    // palms: trunk + crown of drooping fronds, merged per part
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 1, 6);
    trunkGeo.translate(0, 0.5, 0);
    const frondGeo = (() => {
      const parts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 9; k++) {
        const g = new THREE.PlaneGeometry(0.9, 3.4, 1, 4);
        const pos = g.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) + 1.7;
          const wdt = Math.sin((y / 3.4) * Math.PI) * 0.45;
          pos.setX(i, Math.sign(pos.getX(i)) * wdt);
          pos.setY(i, y);
          pos.setZ(i, -0.18 * y * y);
        }
        g.rotateX(-Math.PI / 2 + 0.55);
        g.rotateY((k / 9) * Math.PI * 2);
        parts.push(g);
      }
      const out = mergeGeos(parts);
      return out;
    })();
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({color: '#6a4a2e', roughness: 0.95}), D.palms.length);
    const crowns = new THREE.InstancedMesh(frondGeo, new THREE.MeshStandardMaterial({color: '#3e5a2a', roughness: 0.9, side: THREE.DoubleSide}), D.palms.length);
    D.palms.forEach((p, i) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean, p.ry, 0));
      m4.compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(1, p.h, 1));
      trunks.setMatrixAt(i, m4);
      const top = new THREE.Vector3(0, p.h, 0).applyQuaternion(q).add(new THREE.Vector3(...p.p));
      m4.compose(top, q, new THREE.Vector3(1.3, 1.3, 1.3));
      crowns.setMatrixAt(i, m4);
    });
    trunks.castShadow = crowns.castShadow = true;
    const dot = softDot();
    const lightGeo = new THREE.BufferGeometry();
    lightGeo.setAttribute('position', new THREE.Float32BufferAttribute(D.lights.flat(), 3));
    const lightMat = new THREE.PointsMaterial({map: dot, size: 2.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffb35a', toneMapped: false});
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(D.stars, 3));
    const starMat = new THREE.PointsMaterial({map: dot, size: 2.4, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#dfe6ff', fog: false, toneMapped: false});
    const torchGeo = new THREE.BufferGeometry();
    torchGeo.setAttribute('position', new THREE.Float32BufferAttribute(D.torches.flat(), 3));
    const torchMat = new THREE.PointsMaterial({map: dot, size: 3.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ff9a3a', toneMapped: false});
    return {
      houses, trunks, crowns,
      lights: new THREE.Points(lightGeo, lightMat), lightMat,
      stars: new THREE.Points(starGeo, starMat), starMat,
      torches: new THREE.Points(torchGeo, torchMat), torchMat,
      water: WaterMat(),
      sand: new THREE.MeshStandardMaterial({map: sandTex(), color: '#d8b98a', roughness: 1}),
      wall: new THREE.MeshStandardMaterial({map: plaster, color: '#cdb084', roughness: 0.95}),
      plaster: new THREE.MeshStandardMaterial({map: plaster, roughness: 0.95}),
      green: new THREE.MeshStandardMaterial({color: '#2f7a5a', roughness: 0.45, metalness: 0.15}),
      tiles: new THREE.MeshStandardMaterial({map: tiles, roughness: 0.4}),
      sign: new THREE.MeshStandardMaterial({map: callPanel('بَيْتُ الحِكْمَة', 1024, 256, 140), roughness: 0.6, emissive: '#e6c174', emissiveIntensity: 0.1}),
      dark: new THREE.MeshStandardMaterial({color: '#140c08', roughness: 1}),
      dot,
      smoke: smokePuff(7),
    };
  }, [D]);

  // per-frame look
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  scene.background = null;
  (M.houses.material as THREE.MeshStandardMaterial).emissiveIntensity = L.lanterns * 1.1;
  M.lightMat.opacity = Math.min(1, L.lanterns);
  M.starMat.opacity = L.stars;
  M.torchMat.opacity = look === 'siege' ? 1 : 0;
  const wu = M.water.uniforms;
  wu.uTime.value = s;
  wu.uSky.value.set(L.horizon);
  wu.uSun.value.set(L.sunColor);
  wu.uSunDir.value.set(...L.sun);
  wu.uDeep.value.set(look === 'siege' ? '#2a1410' : look === 'night' ? '#0c1626' : '#1e3c4a');
  wu.uInk.value = ink;
  wu.uInkOrigin.value.set(RIVER.x, BH.z - 40);
  wu.uCam.value.copy(camera.position);
  wu.fogColor.value.set(L.fog[0]);
  wu.fogNear.value = L.fog[1];
  wu.fogFar.value = L.fog[2];

  const gates = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
  return (
    <group>
      <SkyDome top={L.top} horizon={L.horizon} sunDir={L.sun} sunColor={L.sunColor} sunSize={L.sunSize} radius={2400} center={[camera.position.x, 0, camera.position.z]} />
      <primitive object={M.stars} position={[camera.position.x, 0, camera.position.z]} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <directionalLight
        position={[CITY.x + L.sun[0] * 400, Math.max(40, L.sun[1] * 400 + 60), CITY.z + L.sun[2] * 400]}
        target-position={[CITY.x, 0, CITY.z]}
        intensity={L.dir}
        color={L.sunColor}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-260}
        shadow-camera-right={260}
        shadow-camera-top={260}
        shadow-camera-bottom={-260}
        shadow-camera-far={1400}
        shadow-bias={-0.0006}
        shadow-normalBias={0.4}
      />

      {/* ground and river */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[CITY.x, -0.02, CITY.z]} material={M.sand} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[RIVER.x, 0.15, 0]} material={M.water}>
        <planeGeometry args={[RIVER.w, 5000, 1, 1]} />
      </mesh>
      {/* banks */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} rotation={[-Math.PI / 2, 0, 0]} position={[RIVER.x + sd * (RIVER.w / 2 + 2), 0.05, 0]}>
          <planeGeometry args={[4, 5000]} />
          <meshStandardMaterial color="#8a7a5a" roughness={1} />
        </mesh>
      ))}

      {/* the Round City: two walls, four gates with domed chambers, the green dome at the centre */}
      <RingWall r={CITY.outer} h={11} t={4} mat={M.wall} gates={gates} />
      <RingWall r={CITY.inner} h={8} t={3} mat={M.wall} gates={gates} />
      {gates.map((a, k) => (
        <group key={k} position={[CITY.x + Math.cos(a) * (CITY.outer + 1), 0, CITY.z + Math.sin(a) * (CITY.outer + 1)]} rotation={[0, -a + Math.PI / 2, 0]}>
          <mesh geometry={GATE_GEO} material={M.wall} castShadow receiveShadow />
          <mesh position={[0, 15, 0]} material={M.green} castShadow>
            <sphereGeometry args={[5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh position={[0, 13, 0]} material={M.wall}>
            <cylinderGeometry args={[5.2, 5.2, 4, 20]} />
          </mesh>
        </group>
      ))}
      <group position={[CITY.x, 0, CITY.z]}>
        <mesh position={[0, 9, 0]} material={M.wall} castShadow receiveShadow>
          <boxGeometry args={[34, 18, 34]} />
        </mesh>
        <mesh position={[0, 22, 0]} material={M.wall} castShadow>
          <cylinderGeometry args={[12.5, 13, 8, 32]} />
        </mesh>
        <mesh position={[0, 26, 0]} material={M.green} castShadow>
          <sphereGeometry args={[12.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position={[0, 39.5, 0]} material={M.green}>
          <coneGeometry args={[0.8, 3, 8]} />
        </mesh>
        {/* the mosque beside the palace */}
        <mesh position={[-30, 6, 0]} material={M.plaster} castShadow receiveShadow>
          <boxGeometry args={[22, 12, 26]} />
        </mesh>
        <mesh position={[-30, 14, 0]} material={M.green} castShadow>
          <sphereGeometry args={[6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <primitive object={M.houses} />
      <primitive object={M.trunks} />
      <primitive object={M.crowns} />
      <primitive object={M.lights} />

      {/* the Baitul Hikmah facade (great iwan, tile frame, the name) */}
      <BaitulHikmah mats={M} />

      {/* pages flying out over the world */}
      {pages > 0 && <Pages p={pages} s={s} dot={M.dot} />}
      {/* books falling into the river by the bank */}
      {fall >= 0 && <RiverFall t={fall} dot={M.dot} />}

      {/* 1258 */}
      {look === 'siege' && (
        <>
          <Ridge mat={M.dark} />
          {D.standards.map((st, k) => (
            <group key={k} position={st.p}>
              <mesh position={[0, st.h / 2, 0]} material={M.dark}>
                <cylinderGeometry args={[0.08, 0.1, st.h, 5]} />
              </mesh>
              <mesh position={[0, st.h - 1.2, 0]} material={M.dark}>
                <coneGeometry args={[0.7, 2.6, 7]} />
              </mesh>
              <mesh position={[0, st.h + 0.3, 0]} material={M.dark}>
                <coneGeometry args={[0.12, 0.9, 4]} />
              </mesh>
            </group>
          ))}
          <primitive object={M.torches} />
          <Siege fires={D.fires} s={s} k={siege} dot={M.dot} smoke={M.smoke} />
        </>
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
const mergeGeos = (gs: THREE.BufferGeometry[]) => {
  const pos: number[] = [];
  const nrm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const g of gs) {
    const gg = g.index ? g : g;
    const p = gg.attributes.position.array;
    const n = gg.attributes.normal.array;
    const u = gg.attributes.uv.array;
    pos.push(...p);
    nrm.push(...n);
    uv.push(...u);
    const ii = gg.index!.array;
    for (let i = 0; i < ii.length; i++) idx.push(ii[i] + base);
    base += gg.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  out.computeVertexNormals();
  return out;
};

const sandTex = () => {
  const t = canvasTex(512, 512, (g) => {
    const r = prng(21);
    g.fillStyle = '#d9bd8e';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 20 + r() * 80;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? '150,115,70' : '250,235,200';
      gr.addColorStop(0, `rgba(${c},0.12)`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(120, 120);
  return t;
};

/** the ridge height north-east of the city (where the standards stand) */
const ridgeY = (x: number, z: number) => Math.max(0, 22 * Math.exp(-(((z - (CITY.z + 950)) / 130) ** 2)) * (0.8 + 0.2 * Math.sin(x * 0.01)));

const Ridge: React.FC<{mat: THREE.Material}> = ({mat}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(2600, 800, 160, 50);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + CITY.x;
      const z = p.getZ(i) + CITY.z + 950;
      p.setY(i, ridgeY(x, z));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return <mesh geometry={geo} position={[CITY.x, 0, CITY.z + 950]} material={mat} />;
};

const GATE_GEO = archWallGeo(14, 12, 10, 5, 5);

const RingWall: React.FC<{r: number; h: number; t: number; mat: THREE.Material; gates: number[]}> = ({r, h, t, mat, gates}) => {
  const geo = useMemo(() => {
    // a thick ring with gaps at the gates; crenellations as small boxes on top (merged)
    const shape = new THREE.Shape();
    shape.absarc(0, 0, r + t / 2, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, r - t / 2, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, {depth: h, bevelEnabled: false, curveSegments: 96});
    g.rotateX(-Math.PI / 2);
    return g;
  }, [r, h, t]);
  const towers = useMemo(() => {
    const out: V3[] = [];
    const n = Math.round((2 * Math.PI * r) / 16);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      if (gates.some((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.08)) continue;
      out.push([Math.cos(a) * (r + t * 0.3), 0, Math.sin(a) * (r + t * 0.3)]);
    }
    return out;
  }, [r, t, gates]);
  return (
    <group position={[CITY.x, 0, CITY.z]}>
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
      {towers.map((p, k) => (
        <mesh key={k} position={[p[0], h / 2 + 1, p[2]]} material={mat} castShadow>
          <cylinderGeometry args={[t * 0.75, t * 0.85, h + 2, 10]} />
        </mesh>
      ))}
    </group>
  );
};

const BaitulHikmah: React.FC<{mats: {plaster: THREE.Material; tiles: THREE.Material; sign: THREE.Material; green: THREE.Material; wall: THREE.Material}}> = ({mats}) => {
  const iwan = useMemo(() => archWallGeo(26, 22, 3, 11, 10), []);
  const inner = useMemo(() => archWallGeo(11, 16, 0.6, 4.2, 3.6), []);
  return (
    <group position={[BH.x, 0, BH.z]}>
      {/* the hall block behind */}
      <mesh position={[0, 11, -24]} material={mats.plaster} castShadow receiveShadow>
        <boxGeometry args={[40, 22, 44]} />
      </mesh>
      <mesh position={[0, 22, -26]} material={mats.green} castShadow>
        <sphereGeometry args={[10, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {/* flanking towers with small domes */}
      {[-1, 1].map((sd) => (
        <group key={'t' + sd} position={[sd * 15, 0, -1]}>
          <mesh position={[0, 14, 0]} material={mats.plaster} castShadow>
            <cylinderGeometry args={[2.2, 2.6, 28, 16]} />
          </mesh>
          <mesh position={[0, 26, 0]} material={mats.tiles}>
            <cylinderGeometry args={[2.25, 2.25, 1.6, 16, 1, true]} />
          </mesh>
          <mesh position={[0, 28, 0]} material={mats.green} castShadow>
            <sphereGeometry args={[2.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3, -6]} intensity={60} distance={30} decay={1.6} color="#ffb766" />
      {/* great iwan */}
      <mesh geometry={iwan} material={mats.plaster} castShadow receiveShadow />
      <mesh position={[0, 0, -9]} geometry={inner} material={mats.plaster} />
      {/* recess (dark inside) and the doorway glow */}
      <mesh position={[0, 8, -9.3]}>
        <planeGeometry args={[11, 16]} />
        <meshStandardMaterial color="#3a2a1c" roughness={1} />
      </mesh>
      <mesh position={[0, 1.9, -8.9]}>
        <planeGeometry args={[4.2, 3.8]} />
        <meshBasicMaterial color="#ffcf8a" toneMapped={false} />
      </mesh>
      {/* tile frame around the iwan */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 6.4, 9, 1.52]} material={mats.tiles}>
          <planeGeometry args={[1.2, 18]} />
        </mesh>
      ))}
      <mesh position={[0, 18.6, 1.52]} material={mats.tiles}>
        <planeGeometry args={[14, 1.2]} />
      </mesh>
      <mesh position={[0, 20.5, 1.53]} material={mats.sign}>
        <planeGeometry args={[10, 2.5]} />
      </mesh>
      {/* steps */}
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[0, 0.15 + k * 0.3, 3.6 - k * 0.8]} material={mats.wall} receiveShadow>
          <boxGeometry args={[14 - k * 1.2, 0.3, 1.2]} />
        </mesh>
      ))}
      {/* two lamps on posts */}
      {[-1, 1].map((sd) => (
        <group key={'l' + sd} position={[sd * 5, 0, 4.5]}>
          <mesh position={[0, 1.6, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 3.2, 6]} />
            <meshStandardMaterial color="#3a2a1a" />
          </mesh>
          <mesh position={[0, 3.35, 0]}>
            <sphereGeometry args={[0.28, 12, 8]} />
            <meshBasicMaterial color="#ffc070" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** pages lift off the roof, spiral up and stream out to the horizon with gold trails */
const Pages: React.FC<{p: number; s: number; dot: THREE.Texture}> = ({p, s, dot}) => {
  const data = useMemo(() => {
    const r = prng(77);
    return Array.from({length: 160}, () => ({a: r() * Math.PI * 2, d: 0.2 + r() * 0.8, delay: r() * 0.45, sp: 0.6 + r() * 0.8, tw: r() * 6.28, h: 30 + r() * 80}));
  }, []);
  const mats = useMemo(
    () => ({
      page: new THREE.MeshStandardMaterial({color: '#f4e6c4', emissive: '#ffdca0', emissiveIntensity: 0.4, side: THREE.DoubleSide, roughness: 0.8}),
      trail: new THREE.SpriteMaterial({map: dot, color: '#ffc870', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
    }),
    [dot]
  );
  return (
    <group>
      {data.map((d, i) => {
        const k = Math.min(1, Math.max(0, (p - d.delay) / 0.55));
        if (k <= 0) return null;
        const e = k * k;
        const dist = e * 900 * d.d;
        const x = BH.x + Math.cos(d.a) * dist;
        const z = BH.z - 24 + Math.sin(d.a) * dist;
        const y = 24 + Math.sin(k * Math.PI) * d.h + k * 20;
        const rot = s * 3 * d.sp + d.tw;
        const trail = [] as React.ReactNode[];
        for (let q = 1; q <= 5; q++) {
          const kk = Math.max(0, k - q * 0.012);
          const ee = kk * kk;
          const dd = ee * 900 * d.d;
          trail.push(
            <sprite key={q} material={mats.trail} position={[BH.x + Math.cos(d.a) * dd, 24 + Math.sin(kk * Math.PI) * d.h + kk * 20, BH.z - 24 + Math.sin(d.a) * dd]} scale={[3.2 - q * 0.45, 3.2 - q * 0.45, 1]} />
          );
        }
        return (
          <group key={i}>
            <mesh position={[x, y, z]} rotation={[rot, rot * 0.7, rot * 0.3]} material={mats.page}>
              <planeGeometry args={[1.6, 2.2]} />
            </mesh>
            {trail}
          </group>
        );
      })}
    </group>
  );
};

/** books tumbling into the river near the camera bank; rings and ink plumes on the water */
const RiverFall: React.FC<{t: number; dot: THREE.Texture}> = ({t, dot}) => {
  const data = useMemo(() => {
    const r = prng(55);
    return Array.from({length: 26}, (_, i) => ({
      x: RIVER.x - RIVER.w / 2 + 6 + r() * 14, z: RIVER.fallZ - 4 + r() * 10, at: i * 0.16 + r() * 0.1, vx: 1 + r() * 2, spin: (r() - 0.5) * 8,
      c: ['#5a2d1c', '#7c2a22', '#3e4a2a', '#2c3a52', '#8a5a2a'][i % 5], w: 0.6 + r() * 0.3,
    }));
  }, []);
  const ink = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: canvasTex(128, 128, (g) => {
          const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
          gr.addColorStop(0, 'rgba(0,0,0,0.95)');
          gr.addColorStop(0.6, 'rgba(0,0,0,0.6)');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr;
          g.fillRect(0, 0, 128, 128);
        }),
        transparent: true,
        depthWrite: false,
      }),
    []
  );
  const ring = useMemo(() => new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, depthWrite: false}), []);
  return (
    <group>
      {data.map((b, i) => {
        const tt = t - b.at;
        if (tt < 0) return null;
        const y0 = 9;
        const ty = Math.sqrt((2 * y0) / 9.8);
        const inAir = tt < ty;
        const y = inAir ? y0 - 0.5 * 9.8 * tt * tt : Math.max(-1.2, 0.15 - (tt - ty) * 0.6);
        const x = b.x - 6 + b.vx * Math.min(tt, ty) * 3;
        const sunk = Math.max(0, tt - ty);
        return (
          <group key={i}>
            {y > -1.0 && (
              <mesh position={[x, y, b.z]} rotation={[tt * b.spin, tt * b.spin * 0.5, 0.3]}>
                <boxGeometry args={[b.w, 0.18, 0.8]} />
                <meshStandardMaterial color={b.c} roughness={0.8} />
              </mesh>
            )}
            {sunk > 0 && (
              <>
                <mesh position={[x, 0.17 + i * 0.001, b.z]} rotation={[-Math.PI / 2, 0, 0]} material={ring} scale={[1 + sunk * 3, 1 + sunk * 3, 1]}>
                  <ringGeometry args={[0.9, 1.0, 32]} />
                </mesh>
                <mesh position={[x + sunk * 0.6, 0.16 + i * 0.001, b.z + sunk * 1.2]} rotation={[-Math.PI / 2, 0, i]} material={ink} scale={[0.8 + sunk * 2.2, 0.8 + sunk * 3.2, 1]}>
                  <planeGeometry args={[2, 2]} />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};

const Siege: React.FC<{fires: {p: V3; sz: number; ph: number}[]; s: number; k: number; dot: THREE.Texture; smoke: THREE.Texture}> = ({fires, s, k, dot, smoke}) => {
  const mats = useMemo(
    () => ({
      fire: new THREE.SpriteMaterial({map: dot, color: '#ff7a2a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false}),
      smoke: new THREE.SpriteMaterial({map: smoke, color: '#24100a', transparent: true, depthWrite: false, opacity: 0.55}),
    }),
    [dot, smoke]
  );
  return (
    <group>
      {fires.map((f, i) => {
        const on = Math.min(1, Math.max(0, k * 1.6 - (i / fires.length) * 0.6));
        if (on <= 0) return null;
        const fl = 0.8 + 0.2 * Math.sin(s * 9 + f.ph);
        const col: React.ReactNode[] = [];
        for (let q = 0; q < 14; q++) {
          const t = (s * 0.04 + q / 14 + f.ph) % 1;
          const sz = f.sz * (0.8 + t * 3.4) * on;
          const wob = Math.sin(q * 2.3 + f.ph * 3) * f.sz * 0.35 * (0.3 + t);
          col.push(<sprite key={q} material={mats.smoke} position={[f.p[0] + t * t * 140 + wob, f.p[1] + 4 + t * 190, f.p[2] - t * 30 + wob * 0.5]} scale={[sz * 1.2, sz, 1]} />);
        }
        return (
          <group key={i}>
            <sprite material={mats.fire} position={[f.p[0], f.p[1] + f.sz * 0.3, f.p[2]]} scale={[f.sz * 1.4 * on * fl, f.sz * 1.1 * on * fl, 1]} />
            {col}
          </group>
        );
      })}
    </group>
  );
};
