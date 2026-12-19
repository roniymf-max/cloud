import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {Sky2, Ridge, Glow, MistBand} from '../d01/common';
import {Box, Cyl, PI, V3, Motes, Rays, prng, canvasTex, spriteTex, std, tex2, mudTex, plankTex} from './kit';
import {Ocean, OceanLook, floatPose} from './Ocean';
import {Ship, SHIP} from './Ship';
import {Whale} from './Whale';
import {City, CITY, useCityMats, Brazier} from './City';
import {Shore} from './Shore';
import {Home, HOME} from './Home';

/**
 * Nabi Yunus — the places and the light.
 *  city    Ninawa (see City.tsx)            tods: gold, dusk, doom, clear, morning
 *  harbor  a quay with the ship moored, sunset (sea toward -z, quay along x at z = 0, ship at z = -4 heading +x)
 *  storm   the ship at sea at night in the storm (ship at the origin heading +z)
 *  deep    under the sea (surface at y = 0), the great fish
 *  belly   darkness inside the fish
 *  shore   the barren beach at dawn (see Shore.tsx)
 *  home    today: the fisherman's stilt house (see Home.tsx), night or dawn
 */
export type YPlace = 'city' | 'harbor' | 'storm' | 'deep' | 'belly' | 'shore' | 'home';
export type YTod = 'gold' | 'dusk' | 'doom' | 'clear' | 'morning' | 'evening' | 'storm' | 'deep' | 'belly' | 'dawn' | 'night';

type Light = {
  zen: string; mid: string; hor: string; sunDir: V3; sun: string; sunI: number; disc: number; glow: number; line: number;
  hemi: [string, string, number]; amb: number; fog: [string, number, number]; bright?: number;
};
export const LIGHT: Record<YTod, Light> = {
  gold: {zen: '#4a78b8', mid: '#e0b07a', hor: '#ffd8a0', sunDir: [-0.72, 0.3, 0.6], sun: '#ffd09a', sunI: 3.0, disc: 1, glow: 0.9, line: 0.2, hemi: ['#f4d8b0', '#6a5038', 0.8], amb: 0.2, fog: ['#e8c89a', 60, 420]},
  dusk: {zen: '#25305e', mid: '#b06a6a', hor: '#ffa060', sunDir: [-0.85, 0.05, 0.5], sun: '#ff9a5a', sunI: 1.4, disc: 1, glow: 1.2, line: 0.7, hemi: ['#8a7aa0', '#3a2a28', 0.55], amb: 0.14, fog: ['#a07070', 50, 320]},
  doom: {zen: '#1a0c0c', mid: '#5a2016', hor: '#a8481e', sunDir: [-0.6, 0.12, 0.6], sun: '#ff6a3a', sunI: 1.4, disc: 0, glow: 0.6, line: 0.4, hemi: ['#b0705a', '#2a1610', 0.85], amb: 0.2, fog: ['#5a2a1e', 30, 260]},
  clear: {zen: '#3a6aa8', mid: '#e8c08a', hor: '#fff0c8', sunDir: [-0.4, 0.55, 0.6], sun: '#fff0d0', sunI: 3.4, disc: 0, glow: 0.8, line: 0.1, hemi: ['#f8e8c8', '#7a6a50', 0.9], amb: 0.24, fog: ['#f0dcb4', 80, 480]},
  morning: {zen: '#4a86c8', mid: '#a8cce8', hor: '#f4e6cc', sunDir: [0.75, 0.38, 0.45], sun: '#ffe8c0', sunI: 3.0, disc: 0, glow: 0.5, line: 0, hemi: ['#cfe0f4', '#8a7458', 0.9], amb: 0.24, fog: ['#dce6ec', 80, 520]},
  evening: {zen: '#2e3a6a', mid: '#c87a6a', hor: '#ffb070', sunDir: [0.2, 0.06, -1], sun: '#ffa868', sunI: 2.0, disc: 1, glow: 1.3, line: 0.8, hemi: ['#a08aa8', '#3a2a2a', 0.55], amb: 0.16, fog: ['#c09088', 60, 520]},
  storm: {zen: '#05070c', mid: '#0e1420', hor: '#1c2432', sunDir: [0.3, 0.6, -0.6], sun: '#8a9ab8', sunI: 0.6, disc: 0, glow: 0, line: 0, hemi: ['#4a5a78', '#0a0c12', 0.6], amb: 0.14, fog: ['#141a24', 20, 160]},
  deep: {zen: '#2a8aa8', mid: '#0e3a58', hor: '#06182a', sunDir: [0.25, 1, -0.3], sun: '#a8e0f0', sunI: 1.6, disc: 0, glow: 0, line: 0, hemi: ['#4ab0c8', '#020a14', 0.7], amb: 0.12, fog: ['#0a3048', 4, 70]},
  belly: {zen: '#020203', mid: '#020203', hor: '#030304', sunDir: [0, 1, 0], sun: '#000000', sunI: 0, disc: 0, glow: 0, line: 0, hemi: ['#7a3632', '#1a0808', 0.55], amb: 0.05, fog: ['#0a0304', 4, 40]},
  dawn: {zen: '#2a3a72', mid: '#b07a8a', hor: '#ffc488', sunDir: [0.15, 0.05, -1], sun: '#ffb878', sunI: 2.2, disc: 1, glow: 1.3, line: 0.8, hemi: ['#aab0d8', '#3a3036', 0.6], amb: 0.18, fog: ['#d0a8a0', 50, 480]},
  night: {zen: '#04060c', mid: '#0a101c', hor: '#141c2a', sunDir: [0.3, 0.5, -1], sun: '#6a7ab0', sunI: 0.3, disc: 0, glow: 0, line: 0, hemi: ['#2a3a5a', '#08080c', 0.3], amb: 0.08, fog: ['#0c121c', 10, 120]},
};

export const oceanLook = (tod: YTod, amp: number): OceanLook => {
  const L = LIGHT[tod];
  const base = {skyHor: L.hor, skyZen: L.mid, sun: L.sun, sunDir: L.sunDir, sunI: L.sunI, fog: L.fog[0], fogNear: L.fog[1], fogFar: L.fog[2], amp};
  switch (tod) {
    case 'storm':
      return {...base, deep: '#05101a', shallow: '#18404a', skyHor: '#2a3442', skyZen: '#141c28', sunI: 0.25, foam: 0.22, gloss: 120};
    case 'deep':
      return {...base, deep: '#0a3048', shallow: '#2a7a90', foam: 0, under: true, underCol: '#5ab8c8', fog: '#0a3048', fogNear: 4, fogFar: 90};
    case 'evening':
      return {...base, deep: '#16243a', shallow: '#3a6a78', foam: 0.25};
    case 'dawn':
      return {...base, deep: '#1a2a44', shallow: '#4a7a8a', foam: 0.3};
    case 'night':
      return {...base, deep: '#060c16', shallow: '#142a3a', skyHor: '#1a2230', skyZen: '#0a101a', sunI: 0.2, foam: 0.35, gloss: 160};
    default:
      return {...base, deep: '#1a4058', shallow: '#3a8a90', foam: 0.3};
  }
};

// ---------------------------------------------------------------- weather
/** a deck of clouds overhead: fbm noise, darkening, a hole that opens (the lifting) */
const CloudDeck: React.FC<{y: number; t: number; col: string; dark: string; cover: number; opacity: number; hole?: [number, number, number]; speed?: number}> = ({y, t, col, dark, cover, opacity, hole = [0, 0, 0], speed = 1}) => {
  const camera = useThree((s) => s.camera);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {uT: {value: 0}, uCol: {value: new THREE.Color()}, uDark: {value: new THREE.Color()}, uCover: {value: 0.5}, uOp: {value: 1}, uHole: {value: new THREE.Vector3()}, uCam: {value: new THREE.Vector3()}},
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform float uT, uCover, uOp; uniform vec3 uCol, uDark, uHole, uCam; varying vec3 vW;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * noise(p); p = p * 2.02 + vec2(1.7, 9.2); a *= 0.5; } return v; }
          void main(){
            vec2 p = vW.xz * 0.012;
            vec2 sw = vec2(fbm(p + uT * 0.02), fbm(p + 4.0 - uT * 0.015));
            float n = fbm(p * 1.6 + sw * 1.4 + vec2(uT * 0.03, uT * 0.01));
            float d = smoothstep(1.0 - uCover, 1.0 - uCover + 0.35, n);
            float h = uHole.z > 0.0 ? smoothstep(uHole.z * 0.7, uHole.z * 1.15, length(vW.xz - uHole.xy) + (n - 0.5) * uHole.z * 0.6) : 1.0;
            float a = d * h * uOp;
            float shade = smoothstep(0.3, 0.95, n);
            vec3 c = mix(uCol, uDark, shade);
            float far = 1.0 - smoothstep(300.0, 900.0, length(vW.xz - uCam.xz));
            gl_FragColor = vec4(c, a * far);
          }`,
      }),
    []
  );
  const u = mat.uniforms;
  u.uT.value = t * speed;
  u.uCol.value.set(col);
  u.uDark.value.set(dark);
  u.uCover.value = cover;
  u.uOp.value = opacity;
  u.uHole.value.set(...hole);
  u.uCam.value.copy(camera.position);
  if (opacity <= 0.001) return null;
  return (
    <mesh material={mat} position={[camera.position.x, y, camera.position.z]} rotation={[-PI / 2, 0, 0]} renderOrder={-6} frustumCulled={false}>
      <planeGeometry args={[2000, 2000]} />
    </mesh>
  );
};

/** rain: streaks around the camera */
const Rain: React.FC<{t: number; n: number; amount: number; wind: number; color?: string}> = ({t, n, amount, wind, color = '#b8c4d4'}) => {
  const camera = useThree((s) => s.camera);
  const base = useMemo(() => {
    const r = prng(55);
    return Float32Array.from({length: n * 4}, () => r());
  }, [n]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    return g;
  }, [n]);
  const pa = geo.attributes.position.array as Float32Array;
  const S = 24, Hh = 18;
  const c = camera.position;
  for (let i = 0; i < n; i++) {
    const w = (v: number) => ((v % 1) + 1) % 1;
    const x = c.x + (w(base[i * 4] + wind * t * 0.02) - 0.5) * S;
    const z = c.z + (w(base[i * 4 + 1]) - 0.5) * S;
    const y = c.y + (1 - w(base[i * 4 + 2] + t * (0.9 + base[i * 4 + 3] * 0.3))) * Hh - Hh * 0.45;
    const l = 0.55 + base[i * 4 + 3] * 0.4;
    pa[i * 6] = x;
    pa[i * 6 + 1] = y;
    pa[i * 6 + 2] = z;
    pa[i * 6 + 3] = x - wind * 0.06 * l;
    pa[i * 6 + 4] = y - l;
    pa[i * 6 + 5] = z;
  }
  geo.attributes.position.needsUpdate = true;
  if (amount <= 0.01) return null;
  return (
    <lineSegments geometry={geo} frustumCulled={false} renderOrder={9}>
      <lineBasicMaterial color={color} transparent opacity={0.35 * amount} depthWrite={false} fog={false} toneMapped={false} />
    </lineSegments>
  );
};

/** a lightning bolt drawn in the sky at (x, z), visible while flash > 0 */
const Bolt: React.FC<{p: V3; flash: number; seed: number}> = ({p, flash, seed}) => {
  const geo = useMemo(() => {
    const r = prng(seed);
    const pts: number[] = [];
    let x = 0, y = 0;
    const main: [number, number][] = [[0, 0]];
    for (let i = 0; i < 18; i++) {
      x += (r() - 0.5) * 9;
      y -= 4 + r() * 4;
      main.push([x, y]);
    }
    for (let i = 0; i < main.length - 1; i++) pts.push(main[i][0], main[i][1], 0, main[i + 1][0], main[i + 1][1], 0);
    for (let b = 0; b < 4; b++) {
      const k = 2 + Math.floor(r() * 12);
      let [bx, by] = main[k];
      for (let i = 0; i < 5; i++) {
        const nx = bx + (r() - 0.3) * 8, ny = by - 3 - r() * 3;
        pts.push(bx, by, 0, nx, ny, 0);
        bx = nx;
        by = ny;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [seed]);
  if (flash <= 0.02) return null;
  return (
    <lineSegments geometry={geo} position={p} frustumCulled={false} renderOrder={-4}>
      <lineBasicMaterial color="#eef2ff" transparent opacity={Math.min(1, flash * 1.4)} fog={false} toneMapped={false} />
    </lineSegments>
  );
};

/** lightning strikes as [time, x, z, seed]; flash envelope with a double flicker */
export const flashAt = (s: number, strikes: [number, number, number, number][]) => {
  let best = 0, which = -1;
  strikes.forEach(([t0], i) => {
    const d = s - t0;
    if (d < 0 || d > 0.7) return;
    const v = Math.exp(-d * 9) + 0.6 * Math.exp(-Math.pow((d - 0.18) * 22, 2)) + 0.3 * Math.exp(-Math.pow((d - 0.36) * 26, 2));
    if (v > best) {
      best = v;
      which = i;
    }
  });
  return {flash: Math.min(1.4, best), which};
};

// ---------------------------------------------------------------- the harbor
/** cargo waiting on the quay (pure, so the scene can keep people clear of it) */
export const QUAY_CARGO: {x: number; z: number; box: boolean; rot: number}[] = (() => {
  const out: {x: number; z: number; box: boolean; rot: number}[] = [];
  for (let i = 0; i < 18; i++) {
    const r = prng(300 + i);
    const x = -14 + r() * 26, z = 2 + r() * 5;
    if (Math.abs(x + 6) < 2.2 && z < 4) continue;
    const box = r() < 0.6;
    out.push({x, z, box, rot: box ? r() * 1.5 : 0});
  }
  return out;
})();
export const QUAY_BOLLARDS = [-10, 6, 14];
const Harbor: React.FC<{t: number; M: ReturnType<typeof useCityMats>}> = ({t, M}) => {
  const mats = useMemo(
    () => ({
      quay: std({map: tex2(mudTex('#8a7a64', 41), 30, 1), roughness: 0.95}),
      top: std({map: tex2(mudTex('#9a8a72', 42), 30, 4), roughness: 0.95}),
      plank: std({map: tex2(plankTex('#6a5038', 43, 8), 1, 4), roughness: 0.9}),
      post: std({color: '#3a2818', roughness: 0.9}),
      rope: std({color: '#8a7650', roughness: 1}),
    }),
    []
  );
  return (
    <group>
      {/* the stone quay: a long wall along x with its top at y = 1.2 */}
      <Box p={[0, -0.6, 5]} s={[160, 3.6, 10]} m={mats.quay} />
      <Box p={[0, 1.21, 5]} s={[160, 0.02, 10]} m={mats.top} cast={false} />
      {/* a wooden jetty out to the ship */}
      <Box p={[-6, 1.0, -1.6]} s={[3, 0.14, 3.4]} m={mats.plank} />
      {[-7.3, -4.7].flatMap((x) => [-3.1, -0.3].map((z) => <Cyl key={x + ':' + z} p={[x, -0.4, z]} r0={0.12} r1={0.14} h={3} m={mats.post} seg={7} />))}
      {/* bollards with ropes to the ship */}
      {QUAY_BOLLARDS.map((x, i) => (
        <group key={'bo' + i}>
          <Cyl p={[x, 1.5, 0.6]} r0={0.2} r1={0.24} h={0.6} m={mats.post} seg={10} />
        </group>
      ))}
      {/* cargo waiting on the quay */}
      {QUAY_CARGO.map(({x, z, box, rot}, i) => {
        return box ? (
          <Box key={i} p={[x, 1.2 + 0.36, z]} s={[0.8, 0.72, 0.8]} m={M.beam} r={[0, rot, 0]} />
        ) : (
          <group key={i} position={[x, 1.2, z]}>
            <mesh material={M.pot} position={[0, 0.38, 0]} scale={[1, 1.35, 1]} castShadow>
              <sphereGeometry args={[0.28, 12, 9]} />
            </mesh>
          </group>
        );
      })}
      {/* warehouses behind the quay */}
      {Array.from({length: 12}).map((_, i) => {
        const r = prng(700 + i);
        const w = 6 + r() * 4, h = 4 + r() * 3;
        return (
          <group key={'wh' + i} position={[-40 + i * 7.5, 1.2, 13 + r() * 2]}>
            <Box p={[0, h / 2, 0]} s={[w, h, 6]} m={M.mud[i % 4]} />
            <Box p={[0, 1.2, 3.01]} s={[1.6, 2.4, 0.06]} m={M.door} cast={false} />
            <Box p={[0, h + 0.25, 0]} s={[w, 0.5, 6]} m={M.mud[(i + 1) % 4]} />
          </group>
        );
      })}
      {[-22, -16, 20, 27].map((x, i) => (
        <Brazier key={'hb' + i} p={[x, 1.2, 1.2]} t={t} M={M} on={1} seed={i + 20} scale={0.9} />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- under the sea and inside the fish
const FishSchool: React.FC<{c: V3; t: number; n: number; r: number; color: string}> = ({c, t, n, r, color}) => {
  const m = useMemo(() => std({color, roughness: 0.4, metalness: 0.5}), [color]);
  const ph = useMemo(() => {
    const rr = prng(17);
    return Array.from({length: n}, () => [rr(), rr(), rr()]);
  }, [n]);
  return (
    <group position={c}>
      {ph.map(([a, b, d], i) => {
        const ang = t * (0.35 + a * 0.1) + a * 6.28;
        const rad = r * (0.5 + b * 0.5);
        const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad, y = (d - 0.5) * r * 0.6 + Math.sin(t + i) * 0.3;
        return (
          <mesh key={i} material={m} position={[x, y, z]} rotation={[0, -ang, 0]} scale={[0.07, 0.12, 0.34]}>
            <sphereGeometry args={[1, 6, 4]} />
          </mesh>
        );
      })}
    </group>
  );
};

const Belly: React.FC<{t: number; glow: number}> = ({t, glow}) => {
  const m = useMemo(() => std({color: '#6a2a2a', roughness: 0.45, metalness: 0.05}), []);
  const wet = useMemo(() => std({color: '#7a3030', roughness: 0.18, metalness: 0.1}), []);
  const skin = useMemo(() => {
    const m2 = std({color: '#5a2224', roughness: 0.28, metalness: 0.05, side: THREE.BackSide});
    m2.normalMap = canvasTex(256, 256, (g) => {
      g.fillStyle = 'rgb(128,128,255)';
      g.fillRect(0, 0, 256, 256);
      const r = prng(77);
      for (let i = 0; i < 260; i++) {
        const x = r() * 256, y = r() * 256, w = 6 + r() * 26;
        const gr = g.createRadialGradient(x, y, 0, x, y, w);
        gr.addColorStop(0, `rgb(${110 + r() * 40},${110 + r() * 40},255)`);
        gr.addColorStop(1, 'rgba(128,128,255,0)');
        g.fillStyle = gr;
        g.fillRect(x - w, y - w, w * 2, w * 2);
      }
    });
    m2.normalMap.wrapS = m2.normalMap.wrapT = THREE.RepeatWrapping;
    m2.normalMap.repeat.set(3, 8);
    return m2;
  }, []);
  const breathe = 1 + Math.sin(t * 0.5) * 0.025;
  return (
    <group scale={[breathe, breathe, 1]}>
      {Array.from({length: 16}).map((_, i) => (
        <mesh key={i} material={i % 2 ? m : wet} position={[0, 0.2, -i * 1.6 + 6]} rotation={[0, 0, Math.sin(i * 1.3) * 0.15]} scale={[1.3, 1, 1]}>
          <torusGeometry args={[3.0 + Math.sin(i * 0.7) * 0.3, 0.35, 10, 40]} />
        </mesh>
      ))}
      <mesh material={wet} position={[0, -2.2, -6]} rotation={[-PI / 2, 0, 0]}>
        <planeGeometry args={[8, 30, 20, 40]} />
      </mesh>
      {/* the wall of flesh between the ribs */}
      <mesh material={skin} position={[0, 0.2, -6]} rotation={[PI / 2, 0, 0]} scale={[1.3, 1, 1]}>
        <cylinderGeometry args={[3.25, 3.25, 34, 40, 1, true]} />
      </mesh>
      {/* a faint deep-red glow down the throat, always; the warm light of the du'a grows */}
      <pointLight position={[0, 1.0, -12]} color="#8a3028" intensity={40} distance={34} decay={1.4} />
      <pointLight position={[0.8, 1.6, 2.6]} color="#5a2a2a" intensity={1.2} distance={9} decay={1.6} />
      {glow > 0.01 && <pointLight position={[0, 0.6, 0.4]} color="#ffb070" intensity={5 * glow} distance={14} decay={1.6} />}
    </group>
  );
};

// ---------------------------------------------------------------- the set for one frame
export type YState = {
  focus: V3;
  t: number;
  storm: number; // 0..1 rain, wind, wave height
  doom: number; // 0..1 the dark clouds over Ninawa
  lift: number; // 0..1 the clouds part
  torches: number;
  lit: number; // city windows
  strikes?: [number, number, number, number][];
  ship?: {x: number; z: number; rotY: number; speed: number; y?: number};
  whale?: {p: V3; rot: V3; swim: number; mouth: number; scale?: number};
  bellyGlow?: number;
  grow?: number;
  steps?: number;
  home?: {bulb: number; phone?: THREE.Texture; phoneLit: number; door: number; tablePhone?: boolean};
  rays?: number;
};

const mixHex = (a: string, b: string, k: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k))).getHexString();

export const shipPose = (st: YState) => {
  const sh = st.ship!;
  const amp = 0.25 + st.storm * 0.8;
  const f = floatPose(sh.x, sh.z, sh.rotY, SHIP.L, SHIP.B, st.t, amp);
  return {pos: [sh.x, f.y - 0.15 + (sh.y ?? 0), sh.z] as V3, rot: [f.pitch, sh.rotY, f.roll] as V3};
};

export const YunusSet: React.FC<{place: YPlace; tod: YTod; s: number; st: YState}> = ({place, tod, s, st}) => {
  const L = LIGHT[tod];
  const CM = useCityMats();
  const sunPos = useMemo(() => new THREE.Vector3(), []);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  sunTarget.position.set(...st.focus);
  sunTarget.updateMatrixWorld();
  const sd = new THREE.Vector3(...L.sunDir).normalize();
  sunPos.copy(sunTarget.position).addScaledVector(sd, 120);
  const {flash, which} = flashAt(s, st.strikes ?? []);
  const fl = place === 'storm' || place === 'city' || place === 'home' ? flash : 0;
  const sea = place === 'harbor' || place === 'storm' || place === 'deep' || place === 'shore' || place === 'home';
  const amp = place === 'storm' || (place === 'deep' && st.ship) ? 0.25 + st.storm * 0.8 : place === 'deep' ? 0.6 : place === 'harbor' ? 0.25 : place === 'shore' ? 0.22 : place === 'home' ? (tod === 'night' ? 0.35 : 0.18) : 0.3;
  const seaY = place === 'shore' ? -0.5 : place === 'home' ? -0.2 : place === 'harbor' ? -0.4 : 0;
  const pose = st.ship ? shipPose(st) : null;
  const skyBright = 1 + fl * (tod === 'doom' ? 1.2 : 3);
  return (
    <group>
      {place !== 'belly' && (
        <Sky2 zen={L.zen} mid={L.mid} hor={L.hor} sunDir={L.sunDir} sunColor={L.sun} sunDisc={L.disc} sunGlow={L.glow} line={L.line} lineColor={L.sun} radius={1500} bright={skyBright} />
      )}
      <fog attach="fog" args={L.fog} />
      <primitive object={sunTarget} />
      {L.sunI > 0 && (
        <directionalLight position={sunPos.toArray()} target={sunTarget} color={L.sun} intensity={L.sunI} castShadow
          shadow-mapSize-width={4096} shadow-mapSize-height={4096} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40}
          shadow-camera-near={1} shadow-camera-far={300} shadow-bias={-0.0004} shadow-normalBias={0.03} />
      )}
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2] * (1 + fl * 2.5)]} />
      <ambientLight intensity={L.amb} />
      {fl > 0.01 && <directionalLight position={[st.focus[0] + 30, 80, st.focus[2] - 60]} color="#c8d4ff" intensity={4 * fl} />}

      {/* distant hills for the land places */}
      {(place === 'city' || place === 'shore') && (
        <>
          <Ridge z={-700} width={2600} base={40} height={70} color={tod === 'doom' ? '#3a1a14' : tod === 'dusk' ? '#5a4a6a' : tod === 'dawn' ? '#6a5a7a' : '#a89a8a'} seed={3} />
          <group rotation={[0, PI, 0]}>
            <Ridge z={-700} width={2600} base={40} height={55} color={tod === 'doom' ? '#3a1a14' : '#b0a090'} seed={8} />
          </group>
          <group rotation={[0, PI / 2, 0]}>
            <Ridge z={-650} width={2600} base={40} height={50} color={tod === 'doom' ? '#40201a' : '#a89a8a'} seed={12} />
          </group>
          <group rotation={[0, -PI / 2, 0]}>
            <Ridge z={-650} width={2600} base={40} height={60} color={tod === 'doom' ? '#40201a' : '#a89a8a'} seed={14} />
          </group>
        </>
      )}

      {place === 'city' && (
        <>
          <City M={CM} t={s} lit={st.lit} torches={st.torches} />
          <CloudDeck y={140} t={s} col={mixHex('#e8d8c8', '#5a2a20', st.doom)} dark={mixHex('#a89a8a', '#120808', st.doom)} cover={0.35 + st.doom * 0.6} opacity={0.25 + st.doom * 0.75} hole={st.lift > 0 ? [st.focus[0], st.focus[2], st.lift * 260] : [0, 0, 0]} speed={1 + st.doom * 2} />
          {st.strikes?.map(([t0, x, z, seed], i) => i === which && <Bolt key={i} p={[x, 135, z]} flash={fl} seed={seed} />)}
          <Rays p={[st.focus[0] - 10, 150, st.focus[2] - 30]} n={10} len={190} width={14} spread={0.5} color="#ffe2a8" opacity={(st.rays ?? 0) * 0.16} t={s} tilt={[0.15, 0, 0.25]} />
          {(tod === 'doom' || st.doom > 0.3) && <Motes c={[st.focus[0], 4, st.focus[2]]} size={[60, 10, 60]} n={500} color="#c88a5a" opacity={0.35 * st.doom} px={0.12} t={s} drift={[3.5, 0.2, 1.2]} additive={false} />}
          {tod === 'gold' && <Motes c={[st.focus[0], 2.5, st.focus[2]]} size={[20, 5, 20]} n={260} color="#ffe2b0" opacity={0.5} px={0.05} t={s} drift={[0.2, 0.08, 0.1]} />}
        </>
      )}

      {sea && <Ocean look={oceanLook(tod, amp)} t={st.t} y={seaY} />}

      {place === 'harbor' && <Harbor t={s} M={CM} />}

      {pose && (place === 'harbor' || place === 'storm' || place === 'deep') && (
        <group position={pose.pos} rotation={new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2], 'YXZ')}>
          <Ship t={s} wind={place === 'harbor' ? 0.15 : 1} lantern={tod === 'storm' || tod === 'evening' || tod === 'night' || tod === 'deep' ? 1 : 0} sail={place === 'harbor' ? 0.25 : 0.6} />
        </group>
      )}

      {place === 'storm' && (
        <>
          <CloudDeck y={90} t={s} col="#2a3040" dark="#06080c" cover={0.95} opacity={1} speed={3} />
          {st.strikes?.map(([t0, x, z, seed], i) => i === which && <Bolt key={i} p={[x, 88, z]} flash={fl} seed={seed} />)}
          <Rain t={s} n={3200} amount={st.storm} wind={6} />
          <Motes c={[st.focus[0], 1.5, st.focus[2]]} size={[20, 4, 20]} n={400} color="#d8e4f0" opacity={0.35 * st.storm} px={0.06} t={s} drift={[7, -1, 2]} additive={false} />
        </>
      )}

      {place === 'deep' && (
        <>
          <Rays p={[st.focus[0], -0.5, st.focus[2]]} n={14} len={70} width={5} spread={0.9} color="#a8e8f0" opacity={0.22} t={s} tilt={[0.12, 0, 0.1]} seed={5} />
          <Motes c={st.focus} size={[30, 20, 30]} n={1400} color="#c8eef0" opacity={0.5} px={0.06} t={s} drift={[0.15, -0.25, 0.1]} />
          <FishSchool c={[st.focus[0] + 8, st.focus[1] + 3, st.focus[2] - 10]} t={s} n={90} r={4} color="#9ab8c8" />
          <mesh position={[0, -70, 0]} rotation={[-PI / 2, 0, 0]}>
            <planeGeometry args={[2000, 2000]} />
            <meshStandardMaterial color="#1a2a2a" roughness={1} />
          </mesh>
        </>
      )}

      {st.whale && (place === 'deep' || place === 'storm' || place === 'shore') && (
        <group position={st.whale.p} rotation={st.whale.rot} scale={st.whale.scale ?? 1}>
          <Whale t={s} swim={st.whale.swim} mouth={st.whale.mouth} />
        </group>
      )}

      {place === 'belly' && (
        <>
          <Belly t={s} glow={st.bellyGlow ?? 0} />
          <Motes c={[0, 0.4, -2]} size={[6, 4, 14]} n={500} color="#ffcf9a" opacity={0.25 + 0.5 * (st.bellyGlow ?? 0)} px={0.035} t={s} drift={[0.05, 0.06, 0.02]} />
          <Glow p={[0, 0.6, -3.5]} size={2 + 3 * (st.bellyGlow ?? 0)} color="#ffb870" opacity={0.3 * (st.bellyGlow ?? 0)} />
        </>
      )}

      {place === 'shore' && (
        <>
          <Shore t={s} grow={st.grow ?? 0} steps={st.steps ?? 0} />
          <MistBand p={[0, 3, -220]} w={900} h={14} color={L.hor} opacity={0.35} />
          <Motes c={[st.focus[0], 2, st.focus[2]]} size={[24, 5, 24]} n={200} color="#ffe2c0" opacity={0.4} px={0.05} t={s} drift={[0.3, 0.05, 0.1]} />
        </>
      )}

      {place === 'home' && st.home && (
        <>
          <Home t={s} bulb={st.home.bulb} dawn={tod === 'dawn' ? 1 : 0} phone={st.home.phone} phoneLit={st.home.phoneLit} doorOpen={st.home.door} tablePhone={st.home.tablePhone ?? true} flash={fl} />
          {tod === 'night' && (
            <>
              <CloudDeck y={70} t={s} col="#1a2230" dark="#05070a" cover={0.9} opacity={0.95} speed={1.5} />
              <Rain t={s} n={2400} amount={st.storm} wind={2} color="#8a9ab0" />
            </>
          )}
          {tod === 'dawn' && <Motes c={[3, HOME.floor + 1.5, 0]} size={[8, 3, 8]} n={160} color="#ffe0b8" opacity={0.45} px={0.03} t={s} drift={[0.1, 0.04, 0.05]} />}
        </>
      )}
    </group>
  );
};
