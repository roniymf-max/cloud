import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {
  asphaltTexture, awningTexture, clockTexture, money20Texture, money50Texture, noteTexture, plasterTexture,
  productTexture, sachetTexture, shutterTexture, signTexture, tileTexture2, woodTexture,
} from './textures';
import {
  BAG_ON_COUNTER, COUNTER_TOP_Y, DRAWER, MONEY_ON_COUNTER, STOOL, Tod,
  bagOnCounterAt, clockAt, drawerAt, moneyAt, noteInDrawerAt, rainAt, todAt,
} from '../../scenes/r09/timeline';

// ---------------------------------------------------------------------------
// Look per time of day
// ---------------------------------------------------------------------------
type Look = {
  skyTop: string; skyHorizon: string;
  hemi: [string, string, number];
  sun: {pos: [number, number, number]; color: string; intensity: number};
  bulb: number; kitchen: number; lamp: number;
  fog: [string, number, number] | null;
  wall: string; exposure: number;
};
const LOOKS: Record<Tod, Look> = {
  day: {
    skyTop: '#7fb2e6', skyHorizon: '#e6eef3', hemi: ['#e4f0ff', '#9b8670', 1.25],
    sun: {pos: [3.5, 7.5, 6.5], color: '#fff0d6', intensity: 2.9},
    bulb: 0.0, kitchen: 1.2, lamp: 0, fog: ['#d8d2c6', 10, 46], wall: '#eadfc4', exposure: 1.0,
  },
  sore: {
    skyTop: '#6f7b91', skyHorizon: '#aeb5bf', hemi: ['#b9c4d6', '#5a5046', 0.75],
    sun: {pos: [-4, 5, 6], color: '#efd4b6', intensity: 0.7},
    bulb: 6.0, kitchen: 4.0, lamp: 1.0, fog: ['#848d9d', 7, 24], wall: '#e3d6bb', exposure: 1.05,
  },
  maghrib: {
    skyTop: '#0f1630', skyHorizon: '#3b3e62', hemi: ['#3a4878', '#241d1a', 0.34],
    sun: {pos: [-3, 6, 5], color: '#8fa3d9', intensity: 0.25},
    bulb: 9.0, kitchen: 5.0, lamp: 6.0, fog: ['#1a2034', 6, 20], wall: '#e3d6bb', exposure: 1.1,
  },
};

const rnd = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------
type V3 = [number, number, number];
const Box: React.FC<{p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; shadow?: boolean}> = ({p, s, c = '#ccc', m, r = [0, 0, 0], shadow = true}) => (
  <mesh position={p} rotation={r} castShadow={shadow} receiveShadow material={m}>
    <boxGeometry args={s} />
    {!m && <meshStandardMaterial color={c} roughness={0.85} />}
  </mesh>
);

const SkyDome: React.FC<{top: string; horizon: string}> = ({top, horizon}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {top: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}},
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 top; uniform vec3 horizon; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(horizon, top, pow(h,0.8)),1.0); }',
      }),
    []
  );
  mat.uniforms.top.value.set(top);
  mat.uniforms.horizon.value.set(horizon);
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[40, 32, 16]} />
    </mesh>
  );
};

// ---------------------------------------------------------------------------
// Rain: instanced streaks, splashes and drips from the awning edge
// ---------------------------------------------------------------------------
const RAIN_N = 1100;
const SPLASH_N = 160;
const DRIP_N = 40;
const Rain: React.FC<{s: number; amount: number}> = ({s, amount}) => {
  const camera = useThree((st) => st.camera);
  const data = useMemo(() => {
    const r = rnd(4242);
    const drops = Array.from({length: RAIN_N}, () => ({x: r() * 8 - 4, z: 1.2 + r() * 6.5, y0: r() * 4, sp: 7 + r() * 2.5}));
    const splashes = Array.from({length: SPLASH_N}, () => ({x: r() * 7 - 3.5, z: 1.5 + r() * 5, ph: r(), per: 0.35 + r() * 0.3}));
    const drips = Array.from({length: DRIP_N}, (_, i) => ({x: -1.75 + (3.5 * i) / DRIP_N + r() * 0.05, ph: r(), per: 0.5 + r() * 0.4}));
    const streak = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.34, 0.006), new THREE.MeshBasicMaterial({color: '#d4deec', transparent: true, opacity: 0.38, depthWrite: false}), RAIN_N);
    const splash = new THREE.InstancedMesh(new THREE.RingGeometry(0.02, 0.032, 16), new THREE.MeshBasicMaterial({color: '#dfe7f2', transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide}), SPLASH_N);
    const drip = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({color: '#dbe5f2', transparent: true, opacity: 0.6}), DRIP_N);
    [streak, splash, drip].forEach((m) => (m.frustumCulled = false));
    return {drops, splashes, drips, streak, splash, drip};
  }, []);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.08));
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const one = new THREE.Vector3(1, 1, 1);
  const zero = new THREE.Vector3(0, 0, 0);
  const visibleDrops = Math.round(RAIN_N * amount);
  data.drops.forEach((d, i) => {
    const y = 4 - ((d.y0 + d.sp * s) % 4);
    m.compose(new THREE.Vector3(d.x + y * 0.08, y, d.z), q, i < visibleDrops ? one : zero);
    data.streak.setMatrixAt(i, m);
  });
  data.streak.instanceMatrix.needsUpdate = true;
  const visibleSplash = Math.round(SPLASH_N * amount);
  data.splashes.forEach((d, i) => {
    const p = ((s / d.per + d.ph) % 1);
    const k = i < visibleSplash ? 0.4 + p * 1.6 : 0;
    m.compose(new THREE.Vector3(d.x, 0.006, d.z), flat, new THREE.Vector3(k, k, k));
    data.splash.setMatrixAt(i, m);
  });
  data.splash.instanceMatrix.needsUpdate = true;
  (data.splash.material as THREE.MeshBasicMaterial).opacity = 0.45 * amount;
  data.drips.forEach((d, i) => {
    const p = ((s / d.per + d.ph) % 1);
    const y = 1.98 - p * p * 2.0;
    const dp = new THREE.Vector3(d.x, y, 1.76);
    // drips right in front of the lens become big bokeh blobs: skip those
    const nearCam = dp.distanceTo(camera.position) < 1.1;
    m.compose(dp, new THREE.Quaternion(), amount > 0.05 && !nearCam ? one : zero);
    data.drip.setMatrixAt(i, m);
  });
  data.drip.instanceMatrix.needsUpdate = true;
  return (
    <>
      <primitive object={data.streak} />
      <primitive object={data.splash} />
      <primitive object={data.drip} />
    </>
  );
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
let SHARED: {wood: THREE.Texture; shelfWood: THREE.MeshStandardMaterial} | null = null;
const shared = () => {
  if (!SHARED) {
    const wood = woodTexture(3, 3);
    SHARED = {wood, shelfWood: new THREE.MeshStandardMaterial({color: '#9a6c48', map: wood, roughness: 0.78})};
  }
  return SHARED;
};
const Gorengan: React.FC<{p: V3; seed: number}> = ({p, seed}) => {
  const items = useMemo(() => {
    const r = rnd(seed);
    return Array.from({length: 14}, (_, i) => ({
      x: -0.17 + (i % 5) * 0.085 + r() * 0.02,
      z: -0.1 + Math.floor(i / 5) * 0.095 + r() * 0.02,
      kind: Math.floor(r() * 3),
      rot: r() * Math.PI,
    }));
  }, [seed]);
  return (
    <group position={p}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={[0.46, 0.02, 0.32]} />
        <meshStandardMaterial color="#c9cdd2" metalness={0.6} roughness={0.35} />
      </mesh>
      {items.map((it, i) =>
        it.kind === 0 ? (
          <mesh key={i} position={[it.x, 0.022, it.z]} rotation={[0, it.rot, 0]} castShadow>
            <boxGeometry args={[0.075, 0.022, 0.05]} />
            <meshStandardMaterial color="#b9792f" roughness={0.7} />
          </mesh>
        ) : it.kind === 1 ? (
          <mesh key={i} position={[it.x, 0.026, it.z]} scale={[1, 0.45, 1]} rotation={[0, it.rot, 0]} castShadow>
            <sphereGeometry args={[0.038, 10, 8]} />
            <meshStandardMaterial color="#c88b3a" roughness={0.75} />
          </mesh>
        ) : (
          <mesh key={i} position={[it.x, 0.026, it.z]} rotation={[0, it.rot, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.018, 0.06, 4, 8]} />
            <meshStandardMaterial color="#d49a3e" roughness={0.6} />
          </mesh>
        )
      )}
    </group>
  );
};

const NasiBungkus: React.FC<{p: V3; r?: number}> = ({p, r = 0}) => (
  <group position={p} rotation={[0, r, 0]}>
    <mesh castShadow>
      <boxGeometry args={[0.12, 0.05, 0.09]} />
      <meshStandardMaterial color="#c8a978" roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.026, 0]}>
      <boxGeometry args={[0.07, 0.004, 0.09]} />
      <meshStandardMaterial color="#5f7d3a" roughness={0.8} />
    </mesh>
  </group>
);

const Shelves: React.FC = () => {
  const items = useMemo(() => {
    const r = rnd(99);
    const cols = ['#b5523a', '#d4b04a', '#3f6796', '#4d8a5a', '#e2dacb', '#7b4a2a', '#c87436', '#6e4a73', '#3b7f7f'];
    const out: {x: number; y: number; w: number; h: number; d: number; c: string; cyl: boolean; m: THREE.Material}[] = [];
    const matFor = new Map<string, THREE.Material>();
    let seedK = 1;
    for (const y of [0.92, 1.32, 1.72]) {
      let x = -1.6;
      while (x < 0.55) {
        const cyl = r() < 0.35;
        const w = cyl ? 0.07 : 0.08 + r() * 0.12;
        const h = 0.1 + r() * 0.18;
        const c = cols[Math.floor(r() * cols.length)];
        const variant = Math.floor(r() * 3);
        const key = `${c}-${variant}`;
        if (!matFor.has(key)) matFor.set(key, new THREE.MeshStandardMaterial({map: productTexture(c, seedK++ * 13), roughness: cyl ? 0.45 : 0.7}));
        out.push({x: x + w / 2, y, w, h, d: 0.12 + r() * 0.08, c, cyl, m: matFor.get(key)!});
        x += w + 0.015 + r() * 0.03;
      }
    }
    return out;
  }, []);
  return (
    <group>
      {[0.9, 1.3, 1.7].map((y) => (
        <Box key={y} p={[-0.52, y - 0.012, -1.42]} s={[2.25, 0.025, 0.3]} m={shared().shelfWood} />
      ))}
      {items.map((it, i) =>
        it.cyl ? (
          <mesh key={i} position={[it.x, it.y + it.h / 2, -1.42]} castShadow material={it.m}>
            <cylinderGeometry args={[it.w / 2, it.w / 2, it.h, 16]} />
          </mesh>
        ) : (
          <Box key={i} p={[it.x, it.y + it.h / 2, -1.42]} s={[it.w, it.h, it.d]} m={it.m} />
        )
      )}
    </group>
  );
};

const Sachets: React.FC<{tex: THREE.Texture[]}> = ({tex}) => {
  const strips = [-1.45, -1.3, -1.15, 0.55, 0.7, 0.85, 1.0];
  return (
    <group>
      {strips.map((x, si) =>
        Array.from({length: 7}, (_, k) => (
          <mesh key={`${si}-${k}`} position={[x, 2.12 - k * 0.1, 0.86]} rotation={[0, 0, (k % 2 ? 1 : -1) * 0.03]}>
            <planeGeometry args={[0.07, 0.095]} />
            <meshStandardMaterial map={tex[(si + k) % tex.length]} side={THREE.DoubleSide} roughness={0.5} />
          </mesh>
        ))
      )}
    </group>
  );
};

/** soft volumetric cone of light under the hanging bulb (additive, fades with height and at the rim) */
const LightCone: React.FC<{p: V3; strength: number}> = ({p, strength}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {uS: {value: 0.1}, uCol: {value: new THREE.Color('#ffcf8a')}},
        vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
          void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform float uS; uniform vec3 uCol; varying float vH; varying vec3 vN; varying vec3 vV;
          void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float h = smoothstep(0.0, 0.85, vH) * smoothstep(1.0, 0.9, vH);
            gl_FragColor = vec4(uCol * uS * edge * h, 1.0); }`,
      }),
    []
  );
  mat.uniforms.uS.value = strength;
  return (
    <mesh position={[p[0], p[1] - 1.0, p[2]]} material={mat} renderOrder={5}>
      <cylinderGeometry args={[0.03, 1.05, 2.0, 40, 1, true]} />
    </mesh>
  );
};

const Stool: React.FC<{p: V3}> = ({p}) => (
  <group position={p}>
    <mesh position={[0, 0.39, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.15, 0.15, 0.03, 20]} />
      <meshStandardMaterial color="#2f74b5" roughness={0.5} />
    </mesh>
    {[0, 1, 2, 3].map((i) => (
      <mesh key={i} position={[Math.cos(i * 1.57 + 0.78) * 0.11, 0.19, Math.sin(i * 1.57 + 0.78) * 0.11]} rotation={[Math.sin(i * 1.57 + 0.78) * 0.12, 0, -Math.cos(i * 1.57 + 0.78) * 0.12]} castShadow>
        <cylinderGeometry args={[0.014, 0.018, 0.39, 8]} />
        <meshStandardMaterial color="#2f74b5" roughness={0.5} />
      </mesh>
    ))}
  </group>
);

// ---------------------------------------------------------------------------
// World
// ---------------------------------------------------------------------------
export const WarungWorld: React.FC<{s: number}> = ({s}) => {
  const tod = todAt(s);
  const L = LOOKS[tod];
  const rain = rainAt(s);
  const scene = useThree((st) => st.scene);
  const gl = useThree((st) => st.gl);

  const tex = useMemo(() => {
    const tile = tileTexture2();
    tile.repeat.set(3, 2.1);
    const asphalt = asphaltTexture();
    asphalt.repeat.set(6, 6);
    return {
      sign: signTexture(), awning: awningTexture(), m20: money20Texture(), m50: money50Texture(), note: noteTexture(),
      sachets: Array.from({length: 6}, (_, i) => sachetTexture(i)), shutter: shutterTexture(), tile, asphalt,
      clocks: {} as Record<string, THREE.Texture>,
    };
  }, []);
  const clockKey = clockAt(s).toFixed(2);
  if (!tex.clocks[clockKey]) tex.clocks[clockKey] = clockTexture(clockAt(s));

  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({color: '#eadfc4', roughness: 0.9, map: plasterTexture()}),
      ceiling: new THREE.MeshStandardMaterial({color: '#c9b391', roughness: 0.85, map: woodTexture(7, 6)}),
      kitchen: new THREE.MeshStandardMaterial({color: '#d9c9a8', roughness: 0.9, map: plasterTexture()}),
      glass: new THREE.MeshStandardMaterial({color: '#e8f6ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false}),
      alu: new THREE.MeshStandardMaterial({color: '#c5c9ce', metalness: 0.7, roughness: 0.35}),
      wood: new THREE.MeshStandardMaterial({color: '#9a6a42', roughness: 0.72, map: woodTexture(1, 5)}),
      woodDark: new THREE.MeshStandardMaterial({color: '#6e472b', roughness: 0.78, map: woodTexture(2, 3)}),
      street: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.92}),
      terrace: new THREE.MeshStandardMaterial({color: '#a7a198', roughness: 0.9}),
    }),
    []
  );
  mats.wall.color.set(L.wall);
  mats.street.map = tex.asphalt;
  // wet street: darker and shinier with rain
  mats.street.color.setScalar(1 - 0.38 * rain);
  mats.street.roughness = 0.92 - 0.6 * rain;
  mats.terrace.color.set('#a7a198').multiplyScalar(1 - 0.25 * rain);
  mats.terrace.roughness = 0.9 - 0.45 * rain;

  // scene-wide settings
  scene.fog = L.fog ? new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]) : null;
  gl.toneMappingExposure = L.exposure;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;

  const open = drawerAt(s);
  const money = moneyAt(s);
  const bulbOn = L.bulb > 0;

  return (
    <>
      <SkyDome top={L.skyTop} horizon={L.skyHorizon} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <directionalLight
        position={L.sun.pos}
        color={L.sun.color}
        intensity={L.sun.intensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
      />
      {/* hanging bulb */}
      <mesh position={[-0.35, 2.32, 0.05]}>
        <cylinderGeometry args={[0.004, 0.004, 0.36, 4]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[-0.35, 2.1, 0.05]}>
        <sphereGeometry args={[0.045, 16, 12]} />
        <meshStandardMaterial color="#fff6dc" emissive="#ffd38a" emissiveIntensity={bulbOn ? 3.5 : 0.15} />
      </mesh>
      {bulbOn && <LightCone p={[-0.35, 2.06, 0.05]} strength={tod === 'maghrib' ? 0.16 : 0.09} />}
      {bulbOn && (
        <pointLight position={[-0.35, 2.02, 0.05]} color="#ffc983" intensity={L.bulb} distance={7} decay={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.025} />
      )}
      {/* kitchen light */}
      <pointLight position={[1.25, 2.2, -2.4]} color="#ffbf73" intensity={L.kitchen} distance={4} decay={1.5} />
      {/* street lamp */}
      <group position={[2.55, 0, 2.35]}>
        <mesh position={[0, 1.7, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.05, 3.4, 10]} />
          <meshStandardMaterial color="#4d5257" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[-0.3, 3.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
          <meshStandardMaterial color="#4d5257" />
        </mesh>
        <mesh position={[-0.58, 3.28, 0]}>
          <boxGeometry args={[0.22, 0.06, 0.12]} />
          <meshStandardMaterial color="#fff2d0" emissive="#ffd9a0" emissiveIntensity={L.lamp > 0 ? 2.5 : 0} />
        </mesh>
        {L.lamp > 0 && <pointLight position={[-0.58, 3.15, 0]} color="#ffd59a" intensity={L.lamp} distance={8} decay={1.4} />}
      </group>

      {/* ---------- street & terrace ---------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 5]} receiveShadow material={mats.street}>
        <planeGeometry args={[16, 9]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 1.15]} receiveShadow material={mats.terrace}>
        <planeGeometry args={[16, 0.6]} />
      </mesh>

      {/* ---------- warung shell ---------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, -0.35]} receiveShadow>
        <planeGeometry args={[3.6, 2.5]} />
        <meshStandardMaterial map={tex.tile} roughness={0.55 - 0.15 * rain} />
      </mesh>
      {/* back wall with kitchen doorway (x 0.9..1.6, h 1.95) */}
      <Box p={[-0.45, 1.3, -1.62]} s={[2.7, 2.6, 0.06]} m={mats.wall} />
      <Box p={[1.25, 2.28, -1.62]} s={[0.7, 0.64, 0.06]} m={mats.wall} />
      <Box p={[1.7, 1.3, -1.62]} s={[0.2, 2.6, 0.06]} m={mats.wall} />
      <Box p={[0.88, 1.0, -1.6]} s={[0.05, 2.0, 0.08]} m={mats.woodDark} />
      <Box p={[1.62, 1.0, -1.6]} s={[0.05, 2.0, 0.08]} m={mats.woodDark} />
      <Box p={[1.25, 1.98, -1.6]} s={[0.79, 0.05, 0.08]} m={mats.woodDark} />
      {/* side walls, ceiling */}
      <Box p={[-1.83, 1.3, -0.35]} s={[0.06, 2.6, 2.55]} m={mats.wall} />
      <Box p={[1.83, 1.3, -0.35]} s={[0.06, 2.6, 2.55]} m={mats.wall} />
      <Box p={[0, 2.62, -0.35]} s={[3.72, 0.05, 2.55]} m={mats.ceiling} />
      {/* front facade above the opening + pillars */}
      <Box p={[0, 2.62, 0.92]} s={[3.9, 0.85, 0.12]} m={mats.wall} />
      <Box p={[-1.86, 1.3, 0.92]} s={[0.16, 2.6, 0.14]} m={mats.wall} />
      <Box p={[1.86, 1.3, 0.92]} s={[0.16, 2.6, 0.14]} m={mats.wall} />
      {/* sign */}
      <mesh position={[0, 2.66, 0.99]}>
        <planeGeometry args={[2.9, 0.72]} />
        <meshStandardMaterial map={tex.sign} roughness={0.6} emissive="#ffffff" emissiveMap={tex.sign} emissiveIntensity={tod === 'maghrib' ? 0.35 : 0} />
      </mesh>
      {/* awning */}
      <mesh position={[0, 2.12, 1.33]} rotation={[-Math.PI / 2 + 0.3, 0, 0]} castShadow receiveShadow>
        <planeGeometry args={[3.9, 0.9]} />
        <meshStandardMaterial map={tex.awning} side={THREE.DoubleSide} roughness={0.7} />
      </mesh>
      <Sachets tex={tex.sachets} />
      {/* wall clock */}
      <mesh position={[-1.2, 2.15, -1.58]}>
        <circleGeometry args={[0.14, 32]} />
        <meshStandardMaterial map={tex.clocks[clockKey]} roughness={0.5} />
      </mesh>
      {/* calendar */}
      <mesh position={[0.45, 2.1, -1.58]}>
        <planeGeometry args={[0.28, 0.38]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.8} />
      </mesh>
      <mesh position={[0.45, 2.21, -1.575]}>
        <planeGeometry args={[0.28, 0.12]} />
        <meshStandardMaterial color="#2f6db3" roughness={0.8} />
      </mesh>
      <Shelves />

      {/* ---------- kitchen behind the doorway ---------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.25, 0.003, -2.5]} receiveShadow>
        <planeGeometry args={[1.6, 1.8]} />
        <meshStandardMaterial color="#b9a78c" roughness={0.8} />
      </mesh>
      <Box p={[1.25, 1.3, -3.42]} s={[1.6, 2.6, 0.06]} m={mats.kitchen} />
      <Box p={[0.45, 1.3, -2.5]} s={[0.06, 2.6, 1.8]} m={mats.kitchen} />
      <Box p={[2.05, 1.3, -2.5]} s={[0.06, 2.6, 1.8]} m={mats.kitchen} />
      <Box p={[1.25, 2.62, -2.5]} s={[1.6, 0.05, 1.8]} c="#cdbd9e" />
      <Box p={[1.25, 0.42, -3.1]} s={[1.3, 0.84, 0.5]} c="#7d6450" />
      <Box p={[1.1, 0.9, -3.1]} s={[0.45, 0.1, 0.32]} c="#2c2c2e" />
      <mesh position={[1.1, 1.02, -3.1]} castShadow>
        <cylinderGeometry args={[0.13, 0.11, 0.15, 20]} />
        <meshStandardMaterial color="#a8acb0" metalness={0.7} roughness={0.3} />
      </mesh>

      {/* ---------- neighbours ---------- */}
      <Box p={[-3.3, 1.6, 0.85]} s={[2.8, 3.2, 0.2]} c="#e7d9a6" />
      <mesh position={[-3.3, 1.15, 0.96]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshStandardMaterial map={tex.shutter} roughness={0.6} metalness={0.3} />
      </mesh>
      <Box p={[3.3, 1.6, 0.85]} s={[2.8, 3.2, 0.2]} c="#b9d3b0" />
      <Box p={[2.75, 1.0, 0.96]} s={[0.8, 2.0, 0.02]} c="#6b4a30" />
      <Box p={[3.85, 1.45, 0.96]} s={[0.8, 0.9, 0.02]} c="#2a3540" />
      <Box p={[0, 3.25, 0.4]} s={[9.6, 0.18, 1.6]} c="#8f5a3c" />

      {/* ---------- etalase (glass display counter) ---------- */}
      <group>
        <Box p={[-0.6, 0.3, 0.45]} s={[1.8, 0.6, 0.55]} m={mats.wood} />
        {/* drawer: sits in the base, slides toward Dani (-Z) */}
        <group position={[DRAWER.x, DRAWER.y, DRAWER.z + DRAWER.depth / 2 - open * DRAWER.travel]}>
          <Box p={[0, -DRAWER.h / 2 + 0.008, 0]} s={[DRAWER.w, 0.016, DRAWER.depth]} m={mats.woodDark} />
          <Box p={[-DRAWER.w / 2, 0, 0]} s={[0.014, DRAWER.h, DRAWER.depth]} m={mats.woodDark} />
          <Box p={[DRAWER.w / 2, 0, 0]} s={[0.014, DRAWER.h, DRAWER.depth]} m={mats.woodDark} />
          <Box p={[0, 0, -DRAWER.depth / 2]} s={[DRAWER.w + 0.03, DRAWER.h + 0.02, 0.018]} m={mats.wood} />
          <Box p={[0, 0.0, -DRAWER.depth / 2 - 0.018]} s={[0.08, 0.016, 0.016]} c="#c9b28a" />
          {/* contents: coins and older notes */}
          {[[-0.09, -0.08], [0.06, -0.12], [-0.02, 0.02]].map(([x, z], i) => (
            <mesh key={i} position={[x, -DRAWER.h / 2 + 0.018 + i * 0.002, z]} rotation={[-Math.PI / 2, 0, 0.3 * i]}>
              <planeGeometry args={[0.13, 0.06]} />
              <meshStandardMaterial map={i === 1 ? tex.m50 : tex.m20} roughness={0.8} />
            </mesh>
          ))}
          {Array.from({length: 9}, (_, i) => (
            <mesh key={`c${i}`} position={[0.1 - (i % 3) * 0.025, -DRAWER.h / 2 + 0.02, 0.09 + Math.floor(i / 3) * 0.025]}>
              <cylinderGeometry args={[0.011, 0.011, 0.004, 14]} />
              <meshStandardMaterial color={i % 2 ? '#c9a54a' : '#b8bcc0'} metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
          {money === 'drawer' && (
            <mesh position={[-0.02, -DRAWER.h / 2 + 0.026, -0.1]} rotation={[-Math.PI / 2, 0, Math.PI]}>
              <planeGeometry args={[0.143, 0.065]} />
              <meshStandardMaterial map={tex.m20} roughness={0.8} />
            </mesh>
          )}
          {noteInDrawerAt(s) && (
            <mesh position={[-0.01, -DRAWER.h / 2 + 0.03, -0.1]} rotation={[-Math.PI / 2, 0, Math.PI + 0.12]}>
              <planeGeometry args={[0.1, 0.075]} />
              <meshStandardMaterial map={tex.note} roughness={0.9} />
            </mesh>
          )}
        </group>
        {/* glass case */}
        <Box p={[-0.6, 0.605, 0.45]} s={[1.82, 0.012, 0.57]} m={mats.alu} />
        <Box p={[-0.6, COUNTER_TOP_Y - 0.006, 0.45]} s={[1.82, 0.012, 0.57]} m={mats.glass} shadow={false} />
        <Box p={[-0.6, 0.78, 0.73]} s={[1.8, 0.34, 0.006]} m={mats.glass} shadow={false} />
        <Box p={[-1.5, 0.78, 0.45]} s={[0.006, 0.34, 0.55]} m={mats.glass} shadow={false} />
        <Box p={[0.3, 0.78, 0.45]} s={[0.006, 0.34, 0.55]} m={mats.glass} shadow={false} />
        {[[-1.5, 0.73], [0.3, 0.73], [-1.5, 0.17], [0.3, 0.17]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.78, z]} s={[0.022, 0.36, 0.022]} m={mats.alu} />
        ))}
        <Box p={[-0.6, COUNTER_TOP_Y, 0.73]} s={[1.82, 0.02, 0.022]} m={mats.alu} />
        <Box p={[-0.6, COUNTER_TOP_Y, 0.17]} s={[1.82, 0.02, 0.022]} m={mats.alu} />
        {/* nasi bungkus inside the case */}
        {Array.from({length: 10}, (_, i) => (
          <NasiBungkus key={i} p={[-1.35 + (i % 5) * 0.14, 0.64 + Math.floor(i / 5) * 0.052, 0.38 + (i % 2) * 0.12]} r={(i % 3) * 0.2 - 0.2} />
        ))}
        {/* kerupuk jar */}
        <mesh position={[-1.38, 1.08, 0.45]}>
          <cylinderGeometry args={[0.1, 0.1, 0.26, 20]} />
          <meshStandardMaterial color="#eef7ff" transparent opacity={0.25} roughness={0.05} depthWrite={false} />
        </mesh>
        {Array.from({length: 6}, (_, i) => (
          <mesh key={i} position={[-1.38 + Math.sin(i) * 0.03, 0.99 + i * 0.03, 0.45 + Math.cos(i) * 0.03]} rotation={[0.2 * i, i, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.006, 16]} />
            <meshStandardMaterial color="#f1d58b" roughness={0.6} />
          </mesh>
        ))}
        <Gorengan p={[-0.98, COUNTER_TOP_Y + 0.012, 0.47]} seed={11} />
        <Gorengan p={[-0.5, COUNTER_TOP_Y + 0.012, 0.53]} seed={23} />
        {/* the forgotten change */}
        {money === 'counter' && (
          <mesh position={[MONEY_ON_COUNTER.x, COUNTER_TOP_Y + 0.002, MONEY_ON_COUNTER.z]} rotation={[-Math.PI / 2, 0, 0.35]}>
            <planeGeometry args={[0.143, 0.065]} />
            <meshStandardMaterial map={tex.m20} roughness={0.8} />
          </mesh>
        )}
        {/* bapak's nasi in a plastic bag */}
        {bagOnCounterAt(s) && (
          <group position={[BAG_ON_COUNTER.x, COUNTER_TOP_Y + 0.07, BAG_ON_COUNTER.z]}>
            <mesh castShadow>
              <boxGeometry args={[0.17, 0.13, 0.11]} />
              <meshStandardMaterial color="#efece4" transparent opacity={0.9} roughness={0.35} />
            </mesh>
          </group>
        )}
      </group>
      <Stool p={[STOOL.x, 0, STOOL.z]} />
      {/* thermos and glasses at the counter end */}
      <mesh position={[-1.2, COUNTER_TOP_Y + 0.13, 0.62]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.26, 18]} />
        <meshStandardMaterial color="#c0392b" roughness={0.4} />
      </mesh>
      {[0.05, -0.04].map((x, i) => (
        <mesh key={i} position={[x, COUNTER_TOP_Y + 0.05, 0.62]}>
          <cylinderGeometry args={[0.03, 0.026, 0.09, 14]} />
          <meshStandardMaterial color="#f2f6f8" transparent opacity={0.45} roughness={0.05} depthWrite={false} />
        </mesh>
      ))}

      {rain > 0 && <Rain s={s} amount={rain} />}
    </>
  );
};
