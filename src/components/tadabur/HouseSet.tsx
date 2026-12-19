import React, {useMemo} from 'react';
import * as THREE from 'three';
import {RectAreaLightUniformsLib} from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {canvasTex, prng, woodTexture, plasterTexture, blotches, speckle} from '../warung/textures';
import {Sky2, Env, softSprite, rampC, Ridge, Glow, V3} from '../d01/common';

/**
 * Tadabbur QS. Al-Mu'minun [23]: 111-114 — Kakek Hasan's house in a village, one set seen two ways:
 *  room — his small room: the prayer mat facing the qibla window (west, -z), a low table with an hourglass and a lamp,
 *         a wall clock. Real sunlight through the windows (east window behind the camera in the morning,
 *         the west window in the afternoon), shadow-mapped, with light shafts and dust in them.
 *  yard — outside at the side of the house: the frangipani tree and, later, his grave beneath it.
 * Everything is driven by `hour` (5 = before dawn ... 19 = after dusk). Floor y = 0.
 */
export type HouseMode = 'room' | 'yard';

// ---------------------------------------------------------------- time of day
export type Sun = {dir: THREE.Vector3; color: string; sun: number; day: number; zen: string; mid: string; hor: string; amb: string};
export const sunAt = (hour: number): Sun => {
  const th = (Math.PI * (hour - 6.05)) / 12.2;
  const y = Math.sin(th) * 0.9;
  const dir = new THREE.Vector3(0.32 * Math.sin(th) - 0.12, y, Math.cos(th)).normalize();
  const sunUp = THREE.MathUtils.clamp((Math.min(hour - 5.95, 18.3 - hour)) / 0.45, 0, 1);
  const day = THREE.MathUtils.clamp((Math.min(hour - 5.0, 19.2 - hour)) / 1.4, 0, 1);
  const at = (stops: [number, string][]) => rampC(stops.map(([h, c]) => [(h - 4.5) / 15.5, c] as [number, string]), (hour - 4.5) / 15.5);
  return {
    dir,
    sun: sunUp * (0.55 + 0.45 * Math.min(1, Math.max(0, y) * 2.5)),
    day,
    color: at([[5.9, '#ff9a5a'], [6.6, '#ffc488'], [8.0, '#fff0dc'], [15.5, '#fff2e0'], [17.2, '#ffcf92'], [18.0, '#ff9e5c'], [18.4, '#ff7a44']]),
    zen: at([[4.5, '#070b18'], [5.4, '#16203f'], [6.0, '#33406e'], [7.0, '#5a86c0'], [12, '#3f78c2'], [16.5, '#4c7cbc'], [17.8, '#4f5f94'], [18.5, '#2a2f5c'], [19.2, '#0d1226'], [20, '#060912']]),
    mid: at([[4.5, '#0d1326'], [5.4, '#3a3d68'], [6.0, '#a8879a'], [7.0, '#9cbde0'], [12, '#8fb6e2'], [16.5, '#a9c0dc'], [17.8, '#d9a58a'], [18.5, '#a8607a'], [19.2, '#252546'], [20, '#0a0e1c']]),
    hor: at([[4.5, '#141a30'], [5.4, '#7a6680'], [6.0, '#f2a780'], [7.0, '#e8e4dc'], [12, '#dfe9f2'], [16.5, '#ecdcc4'], [17.8, '#ffb878'], [18.5, '#f08250'], [19.2, '#5a3a4a'], [20, '#141626']]),
    amb: at([[4.5, '#2a3456'], [5.6, '#5a5f86'], [6.4, '#b09aa0'], [8, '#c8c4bc'], [16, '#d0c6b6'], [18, '#b38a76'], [18.8, '#5a4e6a'], [20, '#20263c']]),
  };
};

// ---------------------------------------------------------------- textures
const matTex = () =>
  canvasTex(512, 896, (g) => {
    const r = prng(23);
    g.fillStyle = '#6e1f22';
    g.fillRect(0, 0, 512, 896);
    // border bands
    const band = (m: number, w: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.strokeRect(m, m, 512 - 2 * m, 896 - 2 * m);
    };
    band(14, 10, '#d8b56a');
    band(34, 18, '#2c3e5a');
    band(52, 4, '#d8b56a');
    // the mihrab arch at the top (toward the qibla)
    g.fillStyle = '#8c2c2c';
    g.beginPath();
    g.moveTo(96, 760);
    g.lineTo(96, 300);
    g.quadraticCurveTo(96, 150, 256, 110);
    g.quadraticCurveTo(416, 150, 416, 300);
    g.lineTo(416, 760);
    g.closePath();
    g.fill();
    g.strokeStyle = '#e1c27a';
    g.lineWidth = 6;
    g.stroke();
    // a hanging lamp motif and a small geometric field
    g.fillStyle = '#e1c27a';
    g.beginPath();
    g.ellipse(256, 300, 26, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(254, 180, 4, 90);
    for (let y = 420; y < 740; y += 46)
      for (let x = 126; x < 400; x += 46) {
        g.save();
        g.translate(x + 14, y + 14);
        g.rotate(Math.PI / 4);
        g.strokeStyle = 'rgba(225,194,122,0.55)';
        g.lineWidth = 3;
        g.strokeRect(-9, -9, 18, 18);
        g.restore();
      }
    // pile wear where knees and forehead rest
    blotches(g, 512, 896, 40, 20, 80, '30,10,10', 0.05, 0.12, 31);
    const wear = (x: number, y: number, rx: number, ry: number, a: number) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rx);
      gr.addColorStop(0, `rgba(190,140,120,${a})`);
      gr.addColorStop(1, 'rgba(190,140,120,0)');
      g.save();
      g.scale(1, ry / rx);
      g.fillStyle = gr;
      g.fillRect(x - rx, y * (rx / ry) - rx, rx * 2, rx * 2);
      g.restore();
    };
    void r;
    wear(256, 250, 70, 50, 0.22);
    wear(180, 700, 60, 60, 0.18);
    wear(332, 700, 60, 60, 0.18);
    speckle(g, 512, 896, 26000, 33, 0.09);
  });

const plankWallTex = () => {
  const t = canvasTex(1024, 512, (g) => {
    const r = prng(51);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 512; y += 32) {
      const tone = 0.8 + r() * 0.2;
      g.fillStyle = `rgba(0,0,0,${1 - tone})`;
      g.fillRect(0, y, 1024, 32);
      g.fillStyle = 'rgba(20,12,6,0.55)';
      g.fillRect(0, y, 1024, 2);
      g.fillStyle = 'rgba(255,240,220,0.12)';
      g.fillRect(0, y + 2, 1024, 1);
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = `rgba(60,35,15,${0.05 + r() * 0.1})`;
        g.lineWidth = 0.8 + r();
        g.beginPath();
        const y0 = y + 4 + r() * 24;
        for (let x = 0; x <= 1024; x += 32) g[x ? 'lineTo' : 'moveTo'](x, y0 + Math.sin(x * 0.01 + k) * 2);
        g.stroke();
      }
    }
    blotches(g, 1024, 512, 50, 20, 90, '40,25,12', 0.04, 0.12, 52);
    speckle(g, 1024, 512, 16000, 53, 0.06);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const roofTex = () => {
  const t = canvasTex(512, 512, (g) => {
    const r = prng(61);
    g.fillStyle = '#7a3e28';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32)
      for (let x = 0; x < 512; x += 42) {
        const v = 0.75 + r() * 0.35;
        g.fillStyle = `rgb(${Math.round(132 * v)},${Math.round(66 * v)},${Math.round(40 * v)})`;
        g.fillRect(x + (y / 32) % 2 * 21, y, 40, 30);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + (y / 32) % 2 * 21, y + 26, 40, 4);
      }
    blotches(g, 512, 512, 60, 20, 80, '30,40,20', 0.06, 0.2, 62); // moss
    speckle(g, 512, 512, 12000, 63, 0.08);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const groundTex = () => {
  const t = canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#6b5a3e';
    g.fillRect(0, 0, 1024, 1024);
    blotches(g, 1024, 1024, 260, 20, 120, '70,92,40', 0.15, 0.45, 71); // grass patches
    blotches(g, 1024, 1024, 120, 10, 60, '120,100,70', 0.1, 0.25, 72);
    const r = prng(73);
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = `rgba(${60 + r() * 50},${90 + r() * 60},${30 + r() * 30},${0.25 + r() * 0.4})`;
      g.lineWidth = 1;
      const x = r() * 1024, y = r() * 1024;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 7);
      g.stroke();
    }
    speckle(g, 1024, 1024, 30000, 74, 0.1);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const treeSil = (seed: number, kind: 'palm' | 'bush') =>
  canvasTex(256, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = '#ffffff';
    if (kind === 'palm') {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(128, 512);
      g.quadraticCurveTo(110 + r() * 30, 300, 128 + (r() - 0.5) * 40, 120);
      g.stroke();
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(128, 120);
        const ex = 128 + Math.cos(a) * 110, ey = 120 + Math.sin(a) * 40 + 40;
        g.quadraticCurveTo(128 + Math.cos(a) * 60, 90, ex, ey);
        g.stroke();
        for (let j = 1; j < 12; j++) {
          const u = j / 12;
          const px = 128 + (ex - 128) * u, py = 120 + (ey - 120) * u - Math.sin(u * Math.PI) * 30;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + 6, py + 16);
          g.stroke();
        }
      }
    } else {
      for (let k = 0; k < 40; k++) {
        g.beginPath();
        g.arc(40 + r() * 176, 200 + r() * 300, 20 + r() * 40, 0, Math.PI * 2);
        g.fill();
      }
      g.fillRect(118, 380, 20, 132);
    }
  });

// ---------------------------------------------------------------- helpers
const Box: React.FC<{p: V3; s: V3; m: THREE.Material; r?: V3; cast?: boolean}> = ({p, s, m, r = [0, 0, 0], cast = true}) => (
  <mesh position={p} rotation={r} castShadow={cast} receiveShadow material={m}>
    <boxGeometry args={s} />
  </mesh>
);

/** a light shaft: the window rectangle swept away from the sun, fading with distance */
const Beam: React.FC<{corners: THREE.Vector3[]; dir: THREE.Vector3; len: number; color: string; opacity: number; seed: number}> = ({corners, dir, len, color, opacity, seed}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {col: {value: new THREE.Color()}, op: {value: 0}, seed: {value: seed}},
        vertexShader: 'attribute float tt; attribute float ss; varying float vT; varying float vS; varying vec3 vW; void main(){ vT = tt; vS = ss; vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `uniform vec3 col; uniform float op, seed; varying float vT; varying float vS; varying vec3 vW;
          float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
          void main(){
            float edge = smoothstep(0.0, 0.18, vS) * smoothstep(1.0, 0.82, vS);
            float streak = 0.75 + 0.25 * sin(vS * 23.0 + seed) * sin(vS * 7.0 + seed * 3.0);
            float a = op * pow(1.0 - vT, 1.6) * edge * streak;
            gl_FragColor = vec4(col * a, a);
          }`,
      }),
    [seed]
  );
  mat.uniforms.col.value.set(color);
  mat.uniforms.op.value = opacity;
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  // 4 side quads (window edge i -> i+1, swept along -dir), each with s across 0..1 and t along 0..1
  const pos: number[] = [];
  const tt: number[] = [];
  const ss: number[] = [];
  const off = dir.clone().multiplyScalar(-len);
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    const a2 = a.clone().add(off), b2 = b.clone().add(off);
    const quad = [[a, 0, 0], [b, 0, 1], [b2, 1, 1], [a, 0, 0], [b2, 1, 1], [a2, 1, 0]] as [THREE.Vector3, number, number][];
    quad.forEach(([v, t, s]) => {
      pos.push(v.x, v.y, v.z);
      tt.push(t);
      ss.push(s);
    });
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1));
  geo.setAttribute('ss', new THREE.Float32BufferAttribute(ss, 1));
  if (opacity <= 0.001) return null;
  return <mesh geometry={geo} material={mat} renderOrder={5} frustumCulled={false} />;
};

/** dust motes drifting inside a beam (only lit where the beam is) */
const Motes: React.FC<{corners: THREE.Vector3[]; dir: THREE.Vector3; len: number; color: string; opacity: number; s: number; seed: number; n?: number}> = ({corners, dir, len, color, opacity, s, seed, n = 90}) => {
  const tex = useMemo(() => softSprite(1, 0.35), []);
  const seeds = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: n}, () => [r(), r(), r(), r()]);
  }, [seed, n]);
  if (opacity <= 0.01) return null;
  const [c0, c1, , c3] = corners;
  const u = c1.clone().sub(c0), v = c3.clone().sub(c0);
  return (
    <group>
      {seeds.map(([a, b, c, d], i) => {
        const k = (a + s * 0.012 * (0.4 + d)) % 1;
        const p = c0.clone().addScaledVector(u, (b + 0.04 * Math.sin(s * 0.4 + d * 9)) % 1).addScaledVector(v, (c + 0.03 * Math.sin(s * 0.3 + a * 7)) % 1).addScaledVector(dir, -len * 0.85 * k);
        const tw = 0.55 + 0.45 * Math.sin(s * (1.5 + d * 2) + a * 20);
        const sc = 0.006 + 0.008 * c;
        return (
          <sprite key={i} position={p} scale={[sc, sc, 1]}>
            <spriteMaterial map={tex} color={color} transparent opacity={opacity * tw * (1 - k * 0.7)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------- the hourglass (its sand runs out as `sand` goes 1 -> 0)
export const Hourglass: React.FC<{p: V3; sand: number; s: number; sunCol: string}> = ({p, sand, s, sunCol}) => {
  const R = (y: number) => 0.0045 + 0.05 * Math.pow(Math.abs(Math.sin(Math.PI * 2 * y)), 0.8) * (y < 0.04 || y > 0.96 ? 0.6 : 1);
  const glass = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const y = i / 40;
      pts.push(new THREE.Vector2(R(y), y * 0.2 - 0.1));
    }
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const M = useMemo(() => ({
    glass: new THREE.MeshPhysicalMaterial({color: '#f4efe6', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, side: THREE.DoubleSide}),
    wood: new THREE.MeshStandardMaterial({color: '#4a2c18', roughness: 0.55}),
    sand: new THREE.MeshStandardMaterial({color: '#d9b47a', roughness: 0.95}),
  }), []);
  const top = Math.max(0, sand);
  const bot = 1 - top;
  const flowing = top > 0.004;
  // heights are in the glass's 0..1 range (x 0.2 m); profiles hug the inside of the glass
  const lathe = (y0: number, y1: number, cap: number) => {
    const pts = [new THREE.Vector2(0.0004, y0 * 0.2)];
    for (let i = 0; i <= 12; i++) {
      const y = y0 + ((y1 - y0) * i) / 12;
      pts.push(new THREE.Vector2(R(y) * 0.92, y * 0.2));
    }
    pts.push(new THREE.Vector2(0.0004, cap * 0.2));
    return new THREE.LatheGeometry(pts, 32);
  };
  const yl = 0.5 + 0.43 * Math.pow(top, 0.7);
  const sandTop = lathe(0.5, yl, Math.max(0.5, yl - 0.07 * Math.min(1, (yl - 0.5) / 0.12)));
  const yb = 0.045 + 0.36 * Math.pow(bot, 0.75);
  const sandBot = lathe(0.03, yb, yb + 0.06 * Math.sqrt(bot));
  return (
    <group position={p}>
      <mesh geometry={glass} position={[0, 0.112, 0]} material={M.glass} renderOrder={4} />
      {[0.004, 0.22].map((y) => (
        <mesh key={y} position={[0, y + 0.004, 0]} castShadow receiveShadow material={M.wood}>
          <cylinderGeometry args={[0.072, 0.072, 0.016, 32]} />
        </mesh>
      ))}
      {[0, 2.094, 4.189].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 0.062, 0.115, Math.sin(a) * 0.062]} castShadow material={M.wood}>
          <cylinderGeometry args={[0.006, 0.006, 0.21, 10]} />
        </mesh>
      ))}
      {/* sand that fills the bulbs' own shape: a funnel dip on top, a mound below */}
      {top > 0.003 && <mesh geometry={sandTop} position={[0, 0.012, 0]} material={M.sand} />}
      <mesh geometry={sandBot} position={[0, 0.012, 0]} castShadow material={M.sand} />
      {/* the falling thread (a few last grains when nearly empty) */}
      {flowing && (
        <mesh position={[0, 0.072, 0]} material={M.sand}>
          <cylinderGeometry args={[0.0012, 0.0012, 0.085 - 0.024 * Math.sqrt(bot), 6]} />
        </mesh>
      )}
      {!flowing && sand > -0.1 &&
        [0, 1, 2].map((k) => {
          const ph = (s * 2.2 + k * 0.33) % 1;
          return (
            <mesh key={k} position={[0.0008 * k, 0.112 - ph * 0.07, 0]} material={M.sand} visible={ph < 0.8 && sand > -0.06 + k * 0.02}>
              <sphereGeometry args={[0.0014, 6, 4]} />
            </mesh>
          );
        })}
      <Glow p={[0.03, 0.15, 0.04]} size={0.06} color={sunCol} opacity={0.12} />
    </group>
  );
};

// ---------------------------------------------------------------- the frangipani tree
const Frangipani: React.FC<{p: V3; s: number; bloom: number; seed: number}> = ({p, s, bloom, seed}) => {
  const data = useMemo(() => {
    const r = prng(seed);
    const tubes: {geo: THREE.TubeGeometry}[] = [];
    const tips: THREE.Vector3[] = [];
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
      const pts = [from.clone()];
      let cur = from.clone();
      let d = dir.clone();
      for (let i = 0; i < 4; i++) {
        d = d.clone().add(new THREE.Vector3((r() - 0.5) * 0.35, 0.12, (r() - 0.5) * 0.35)).normalize();
        cur = cur.clone().addScaledVector(d, len / 4);
        pts.push(cur);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      tubes.push({geo: new THREE.TubeGeometry(curve, 10, rad, 8, false)});
      if (depth === 0) {
        tips.push(cur);
        return;
      }
      const n = depth === 2 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = r() * Math.PI * 2;
        const nd = d.clone().add(new THREE.Vector3(Math.cos(a) * 0.9, 0.35, Math.sin(a) * 0.9)).normalize();
        grow(cur, nd, len * (0.62 + r() * 0.15), rad * 0.62, depth - 1);
      }
    };
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 1, 0.05).normalize(), 1.4, 0.14, 3);
    const leaves: {p: THREE.Vector3; ry: number; rx: number; sc: number}[] = [];
    const flowers: {p: THREE.Vector3; ry: number; sc: number}[] = [];
    tips.forEach((t) => {
      for (let k = 0; k < 11; k++) leaves.push({p: t.clone(), ry: (k / 11) * Math.PI * 2 + r() * 0.4, rx: 0.45 + r() * 0.6, sc: 0.85 + r() * 0.4});
      for (let k = 0; k < 9; k++) flowers.push({p: t.clone().add(new THREE.Vector3((r() - 0.5) * 0.14, 0.05 + r() * 0.08, (r() - 0.5) * 0.14)), ry: r() * 6, sc: 0.8 + r() * 0.4});
    });
    return {tubes, leaves, flowers};
  }, [seed]);
  const M = useMemo(() => {
    const leafGeo = new THREE.PlaneGeometry(0.11, 0.42, 1, 3);
    leafGeo.translate(0, 0.21, 0);
    {
      // a leaf: pointed at both ends, a little cupped
      const pa = leafGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i) / 0.42;
        pa.setX(i, pa.getX(i) * Math.sin(Math.PI * Math.min(1, y * 1.05 + 0.02)) ** 0.7);
        pa.setZ(i, Math.abs(pa.getX(i)) * 0.4);
      }
      leafGeo.computeVertexNormals();
    }
    const petal = canvasTex(128, 128, (g) => {
      g.translate(64, 64);
      for (let k = 0; k < 5; k++) {
        g.rotate((Math.PI * 2) / 5);
        const gr = g.createLinearGradient(0, 0, 0, -60);
        gr.addColorStop(0, '#f5c84a');
        gr.addColorStop(0.45, '#fff6e6');
        gr.addColorStop(1, '#fffaf2');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(10, -30, 16, 30, 0.35, 0, Math.PI * 2);
        g.fill();
      }
    });
    return {
      bark: new THREE.MeshStandardMaterial({color: '#615a50', roughness: 0.92}),
      leaf: new THREE.MeshStandardMaterial({color: '#3f6b2c', roughness: 0.6, side: THREE.DoubleSide}),
      flower: new THREE.MeshStandardMaterial({map: petal, transparent: true, alphaTest: 0.3, roughness: 0.7, side: THREE.DoubleSide}),
      leafGeo,
      flowerGeo: new THREE.PlaneGeometry(0.1, 0.1),
    };
  }, []);
  const sway = Math.sin(s * 1.1) * 0.02;
  return (
    <group position={p} rotation={[0, 0, sway * 0.3]}>
      {data.tubes.map((t, i) => (
        <mesh key={'t' + i} geometry={t.geo} material={M.bark} castShadow receiveShadow />
      ))}
      {data.leaves.map((l, i) => (
        <mesh key={'l' + i} geometry={M.leafGeo} material={M.leaf} position={l.p} rotation={[l.rx + sway, l.ry, 0]} scale={l.sc * 1.25} castShadow />
      ))}
      {data.flowers.map((f, i) => (
        <mesh key={'f' + i} geometry={M.flowerGeo} material={M.flower} position={f.p} rotation={[-1.2, f.ry, 0]} scale={f.sc * (i / data.flowers.length < bloom ? 1 : 0.001)} castShadow />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- yard plants
const Banana: React.FC<{p: V3; h: number; seed: number; s: number}> = ({p, h, seed, s}) => {
  const M = useMemo(() => {
    const tex = canvasTex(128, 512, (g) => {
      const r = prng(seed);
      g.fillStyle = '#4f7a30';
      g.fillRect(0, 0, 128, 512);
      g.fillStyle = '#6f9a42';
      g.fillRect(60, 0, 8, 512);
      for (let y = 0; y < 512; y += 6) {
        g.strokeStyle = `rgba(30,50,15,${0.15 + r() * 0.15})`;
        g.beginPath();
        g.moveTo(64, y);
        g.lineTo(0, y + 22);
        g.moveTo(64, y);
        g.lineTo(128, y + 22);
        g.stroke();
      }
      // wind tears and brown edges
      g.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 9; k++) {
        const y = 40 + r() * 440;
        const side = r() < 0.5 ? 0 : 1;
        g.fillRect(side ? 70 + r() * 6 : 0, y, side ? 64 : 58 - r() * 6, 2);
      }
      g.globalCompositeOperation = 'source-over';
      blotches(g, 128, 512, 14, 6, 26, '120,90,40', 0.2, 0.5, seed + 1);
    });
    const geo = new THREE.PlaneGeometry(0.42, 1.5, 2, 8);
    geo.translate(0, 0.75, 0);
    const pa = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i) / 1.5;
      pa.setX(i, pa.getX(i) * Math.sin(Math.PI * Math.min(1, y * 0.95 + 0.06)) ** 0.5);
      pa.setZ(i, -y * y * 0.55 + Math.abs(pa.getX(i)) * 0.25);
    }
    geo.computeVertexNormals();
    return {leaf: new THREE.MeshStandardMaterial({map: tex, roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.5, transparent: true}), stem: new THREE.MeshStandardMaterial({color: '#6a7a46', roughness: 0.8}), geo};
  }, [seed]);
  const r = prng(seed);
  return (
    <group position={p}>
      <mesh position={[0, h / 2, 0]} castShadow material={M.stem}>
        <cylinderGeometry args={[0.07, 0.1, h, 10]} />
      </mesh>
      {Array.from({length: 7}).map((_, i) => {
        const ry = (i / 7) * Math.PI * 2 + r();
        const rx = 0.35 + r() * 0.5;
        return <mesh key={i} geometry={M.geo} material={M.leaf} position={[0, h - 0.05, 0]} rotation={[rx + 0.03 * Math.sin(s * 1.3 + i), ry, 0]} scale={0.9 + r() * 0.35} castShadow />;
      })}
    </group>
  );
};

const Bush: React.FC<{p: V3; r0: number; seed: number; color?: string}> = ({p, r0, seed, color = '#3f6230'}) => {
  const parts = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: 9}, () => [(r() - 0.5) * r0 * 1.6, r() * r0 * 0.9, (r() - 0.5) * r0 * 1.6, r0 * (0.45 + r() * 0.4), r()]);
  }, [r0, seed]);
  return (
    <group position={p}>
      {parts.map(([x, y, z, rr, t], i) => (
        <mesh key={i} position={[x, y + rr * 0.6, z]} castShadow receiveShadow>
          <icosahedronGeometry args={[rr, 2]} />
          <meshStandardMaterial color={rampC([[0, color], [1, '#5c7d38']], t)} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
};

/** grass tufts: crossed alpha cards scattered over the yard, kept off the grave and the path */
const Grass: React.FC<{n: number; area: [number, number, number, number]; avoid: [number, number, number][]; seed: number}> = ({n, area, avoid, seed}) => {
  const M = useMemo(() => {
    const tex = canvasTex(128, 128, (g) => {
      const r = prng(seed);
      for (let k = 0; k < 26; k++) {
        const x = 20 + r() * 88;
        g.strokeStyle = `rgb(${60 + r() * 40},${95 + r() * 50},${35 + r() * 20})`;
        g.lineWidth = 2 + r() * 2;
        g.beginPath();
        g.moveTo(x, 128);
        g.quadraticCurveTo(x + (r() - 0.5) * 20, 80, x + (r() - 0.5) * 40, 20 + r() * 50);
        g.stroke();
      }
    });
    return new THREE.MeshStandardMaterial({map: tex, alphaTest: 0.5, transparent: true, side: THREE.DoubleSide, roughness: 0.9});
  }, [seed]);
  const pts = useMemo(() => {
    const r = prng(seed + 3);
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < n * 3 && out.length < n; i++) {
      const x = area[0] + r() * (area[2] - area[0]);
      const z = area[1] + r() * (area[3] - area[1]);
      if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) continue;
      out.push([x, z, r() * 3, 0.18 + r() * 0.22]);
    }
    return out;
  }, [n, area, avoid, seed]);
  return (
    <group>
      {pts.map(([x, z, ry, h], i) => (
        <group key={i} position={[x, h / 2, z]} rotation={[0, ry, 0]}>
          <mesh material={M}>
            <planeGeometry args={[h * 1.1, h]} />
          </mesh>
          <mesh material={M} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[h * 1.1, h]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- the set
export type HouseProps = {mode: HouseMode; hour: number; s: number; lamp?: number; empty?: boolean; grave?: number; sand?: number; petals?: number; clouds?: number};

const WIN_W: [V3, number, number] = [[0, 1.55, -2.6], 1.3, 1.15]; // west window centre, width, height (qibla wall)
const WIN_E: [V3, number, number] = [[-0.4, 1.5, 2.0], 1.2, 1.1]; // east window behind the camera
const winCorners = ([c, w, h]: [V3, number, number]) => [
  new THREE.Vector3(c[0] - w / 2, c[1] - h / 2, c[2]),
  new THREE.Vector3(c[0] + w / 2, c[1] - h / 2, c[2]),
  new THREE.Vector3(c[0] + w / 2, c[1] + h / 2, c[2]),
  new THREE.Vector3(c[0] - w / 2, c[1] + h / 2, c[2]),
];

export const HouseSet: React.FC<HouseProps> = ({mode, hour, s, lamp = 0, empty = false, grave = 0, sand = 1, petals = 0, clouds = 0}) => {
  useMemo(() => RectAreaLightUniformsLib.init(), []);
  const sun = sunAt(hour);
  const tex = useMemo(() => {
    const plaster = plasterTexture();
    plaster.repeat.set(2, 1);
    const floor = woodTexture(7, 6);
    floor.repeat.set(3, 2);
    floor.rotation = Math.PI / 2;
    const ceil = woodTexture(9, 8);
    ceil.repeat.set(2, 2);
    const planks = plankWallTex();
    planks.repeat.set(2, 2);
    const roof = roofTex();
    roof.repeat.set(4, 3);
    const ground = groundTex();
    ground.repeat.set(6, 6);
    const stone = canvasTex(256, 256, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 256, 256);
      blotches(g, 256, 256, 60, 8, 40, '70,70,50', 0.06, 0.2, 401);
      blotches(g, 256, 256, 20, 10, 50, '60,80,40', 0.05, 0.18, 402);
      speckle(g, 256, 256, 9000, 403, 0.12);
    });
    const soil = canvasTex(256, 256, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 256, 256);
      blotches(g, 256, 256, 160, 3, 12, '40,28,16', 0.2, 0.4, 411);
      blotches(g, 256, 256, 40, 6, 20, '60,80,30', 0.15, 0.3, 413);
      speckle(g, 256, 256, 20000, 412, 0.3);
    });
    soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
    soil.repeat.set(3, 3);
    const petal = canvasTex(128, 128, (g) => {
      g.translate(64, 64);
      for (let k = 0; k < 5; k++) {
        g.rotate((Math.PI * 2) / 5);
        const gr = g.createLinearGradient(0, 0, 0, -60);
        gr.addColorStop(0, '#f2c040');
        gr.addColorStop(0.4, '#fff4e2');
        gr.addColorStop(1, '#f6eee0');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(10, -30, 16, 30, 0.35, 0, Math.PI * 2);
        g.fill();
      }
    });
    return {plaster, floor, ceil, planks, roof, ground, stone, soil, petal, mat: matTex(), palm: treeSil(81, 'palm'), palm2: treeSil(82, 'palm'), bush: treeSil(83, 'bush'), soft: softSprite(1, 0.35)};
  }, []);
  const M = useMemo(() => ({
    wall: new THREE.MeshStandardMaterial({map: tex.plaster, color: '#ece2cf', roughness: 0.92}),
    dado: new THREE.MeshStandardMaterial({map: tex.plaster, color: '#8fae9c', roughness: 0.85}),
    floor: new THREE.MeshStandardMaterial({map: tex.floor, color: '#9a7350', roughness: 0.62}),
    ceil: new THREE.MeshStandardMaterial({map: tex.ceil, color: '#6b5038', roughness: 0.9}),
    beam: new THREE.MeshStandardMaterial({map: tex.ceil, color: '#4a3424', roughness: 0.85}),
    frame: new THREE.MeshStandardMaterial({map: tex.ceil, color: '#5a3c26', roughness: 0.7}),
    shutter: new THREE.MeshStandardMaterial({map: tex.planks, color: '#6f8f86', roughness: 0.8}),
    iron: new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.5, metalness: 0.6}),
    teak: new THREE.MeshStandardMaterial({map: tex.floor, color: '#6a4426', roughness: 0.5}),
    mat: new THREE.MeshStandardMaterial({map: tex.mat, roughness: 0.95}),
    paper: new THREE.MeshStandardMaterial({color: '#efe6d2', roughness: 0.9}),
    cover: new THREE.MeshStandardMaterial({color: '#1f3a2c', roughness: 0.6}),
    gold: new THREE.MeshStandardMaterial({color: '#c9a45a', roughness: 0.35, metalness: 0.8}),
    brass: new THREE.MeshStandardMaterial({color: '#b08a4a', roughness: 0.3, metalness: 0.9}),
    lampGlass: new THREE.MeshPhysicalMaterial({color: '#fff2dc', roughness: 0.05, transparent: true, opacity: 0.25, clearcoat: 1}),
    water: new THREE.MeshPhysicalMaterial({color: '#dfeff2', roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1}),
    cloth: new THREE.MeshStandardMaterial({color: '#e8e0cf', roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide}),
    peci: new THREE.MeshPhysicalMaterial({color: '#22201e', roughness: 0.75, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#6a6660')}),
    bead: new THREE.MeshStandardMaterial({color: '#5a3a22', roughness: 0.35}),
    extWall: new THREE.MeshStandardMaterial({map: tex.planks, color: '#c9b08a', roughness: 0.88}),
    roof: new THREE.MeshStandardMaterial({map: tex.roof, roughness: 0.8}),
    ground: new THREE.MeshStandardMaterial({map: tex.ground, roughness: 0.95}),
    stone: new THREE.MeshStandardMaterial({map: tex.stone, color: '#d9d4c8', roughness: 0.85}),
    kerb: new THREE.MeshStandardMaterial({map: tex.stone, color: '#bdb6a6', roughness: 0.9}),
    soil: new THREE.MeshStandardMaterial({map: tex.soil, color: '#8a6a48', roughness: 1}),
    clay: new THREE.MeshStandardMaterial({color: '#9a5232', roughness: 0.7}),
    fallen: new THREE.MeshStandardMaterial({map: tex.petal, transparent: true, alphaTest: 0.3, roughness: 0.7, side: THREE.DoubleSide}),
    dryLeaf: new THREE.MeshStandardMaterial({color: '#7a5a2e', roughness: 0.9, side: THREE.DoubleSide}),
    clockFace: new THREE.MeshStandardMaterial({color: '#f2ead8', roughness: 0.5}),
    dark: new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.5}),
  }), [tex]);

  const room = mode === 'room';
  const sunPos = sun.dir.clone().multiplyScalar(14);
  const tgt = useMemo(() => new THREE.Object3D(), []);
  const sunI = sun.sun * (room ? 3.0 : 2.6);
  const westLit = sun.dir.z < -0.05 && sun.sun > 0;
  const eastLit = sun.dir.z > 0.05 && sun.sun > 0;
  const beamOp = (lit: boolean, d: THREE.Vector3) => (lit ? sun.sun * 0.07 * THREE.MathUtils.clamp(1.3 - d.y, 0.25, 1) : 0);
  const flick = 0.85 + 0.1 * Math.sin(s * 13.1) + 0.05 * Math.sin(s * 31.7);

  // things seen through the west window and around the yard: palms and bushes as layered silhouettes
  const far = useMemo(() => {
    const r = prng(91);
    return Array.from({length: 12}, (_, i) => ({x: -14 + i * 2.5 + r() * 1.2, z: -14 - r() * 10, h: 6 + r() * 4, palm: true, alt: r() < 0.5}));
  }, []);
  const cloudSeeds = useMemo(() => {
    const r = prng(101);
    return Array.from({length: 16}, () => [r(), r(), r(), r()]);
  }, []);
  const silCol = rampC([[0, '#0c1020'], [0.3, '#2a3048'], [0.6, '#3c4a3a'], [1, '#55684a']], sun.day * (0.4 + 0.6 * sun.sun));

  return (
    <group>
      <Env intensity={room ? 0.03 + 0.22 * sun.day : 0.08 + 0.45 * sun.day} />
      <Sky2 zen={sun.zen} mid={sun.mid} hor={sun.hor} sunDir={[sun.dir.x, sun.dir.y, sun.dir.z]} sunColor={sun.color} sunDisc={sun.sun > 0 ? 1 : 0} sunGlow={0.6 + sun.sun * 0.6} line={hour < 6.3 ? 0.4 : 0} lineColor="#ff9a6a" radius={600} />
      <fog attach="fog" args={[sun.hor, room ? 18 : 30, room ? 60 : 140]} />
      {/* clouds: soft sprites high up, racing during the time-lapse */}
      {cloudSeeds.map(([a, b, c, d], i) => {
        const x = ((a * 160 + clouds * (8 + d * 6)) % 160) - 80;
        return (
          <sprite key={'c' + i} position={[x, 24 + b * 30, -60 - c * 80]} scale={[26 + d * 30, 7 + d * 6, 1]}>
            <spriteMaterial map={tex.soft} color={rampC([[0, '#1a2038'], [0.35, sun.hor], [1, '#ffffff']], sun.day)} transparent opacity={0.35 + 0.3 * d} depthWrite={false} fog={false} />
          </sprite>
        );
      })}
      {/* far trees */}
      {far.map((f, i) => (
        <mesh key={'f' + i} position={[f.x, f.h / 2 - 0.2, f.z]} renderOrder={-4}>
          <planeGeometry args={[f.h * 0.5, f.h]} />
          <meshBasicMaterial map={f.palm ? (f.alt ? tex.palm : tex.palm2) : tex.bush} color={silCol} transparent alphaTest={0.4} fog />
        </mesh>
      ))}
      <Ridge z={-120} width={420} base={10} height={22} color={rampC([[0, '#0b0f1e'], [1, '#7c94a8']], sun.day * 0.9)} seed={7} y={-2} />

      {/* --- the sun --- */}
      <primitive object={tgt} position={[0, 0.6, room ? -0.6 : -1]} />
      <directionalLight
        position={[sunPos.x, sunPos.y + 0.6, sunPos.z + (room ? -0.6 : -1)]}
        target={tgt}
        color={sun.color}
        intensity={sunI}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={0.5}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <hemisphereLight args={[sun.amb, '#4a3424', room ? 0.03 + 0.16 * sun.day : 0.12 + 0.5 * sun.day]} />

      {room ? (
        <group>
          {/* window sky light filling the room */}
          <rectAreaLight position={[WIN_W[0][0], WIN_W[0][1], WIN_W[0][2] + 0.02]} rotation={[0, 0, 0]} width={WIN_W[1]} height={WIN_W[2]} intensity={0.25 + 1.6 * sun.day} color={sun.hor} />
          <rectAreaLight position={[WIN_E[0][0], WIN_E[0][1], WIN_E[0][2] - 0.02]} rotation={[0, Math.PI, 0]} width={WIN_E[1]} height={WIN_E[2]} intensity={0.12 + 1.1 * sun.day} color={sun.hor} />
          {/* the oil lamp on the table */}
          {lamp > 0.01 && <pointLight position={[-1.3, 0.78, -2.15]} color="#ffa04f" intensity={lamp * 1.1 * flick} distance={4.5} decay={1.8} castShadow shadow-mapSize-width={512} shadow-mapSize-height={512} shadow-bias={-0.002} />}

          {/* floor, ceiling, beams */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.3]} receiveShadow material={M.floor}>
            <planeGeometry args={[4.8, 4.8]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.9, -0.3]} material={M.ceil} receiveShadow>
            <planeGeometry args={[4.8, 4.8]} />
          </mesh>
          {[-1.6, -0.4, 0.8].map((z) => (
            <Box key={'bm' + z} p={[0, 2.82, z]} s={[4.8, 0.14, 0.12]} m={M.beam} />
          ))}
          {/* west wall (qibla) with the window hole */}
          {(() => {
            const [c, w, h] = WIN_W;
            const x0 = c[0] - w / 2, x1 = c[0] + w / 2, y0 = c[1] - h / 2, y1 = c[1] + h / 2;
            return (
              <group>
                <Box p={[(-2.4 + x0) / 2, 1.45, -2.68]} s={[x0 + 2.4, 2.9, 0.16]} m={M.wall} />
                <Box p={[(x1 + 2.4) / 2, 1.45, -2.68]} s={[2.4 - x1, 2.9, 0.16]} m={M.wall} />
                <Box p={[c[0], y0 / 2, -2.68]} s={[w, y0, 0.16]} m={M.wall} />
                <Box p={[c[0], (y1 + 2.9) / 2, -2.68]} s={[w, 2.9 - y1, 0.16]} m={M.wall} />
              </group>
            );
          })()}
          {/* east wall (behind the camera) with its window */}
          {(() => {
            const [c, w, h] = WIN_E;
            const x0 = c[0] - w / 2, x1 = c[0] + w / 2, y0 = c[1] - h / 2, y1 = c[1] + h / 2;
            return (
              <group>
                <Box p={[(-2.4 + x0) / 2, 1.45, 2.08]} s={[x0 + 2.4, 2.9, 0.16]} m={M.wall} />
                <Box p={[(x1 + 2.4) / 2, 1.45, 2.08]} s={[2.4 - x1, 2.9, 0.16]} m={M.wall} />
                <Box p={[c[0], y0 / 2, 2.08]} s={[w, y0, 0.16]} m={M.wall} />
                <Box p={[c[0], (y1 + 2.9) / 2, 2.08]} s={[w, 2.9 - y1, 0.16]} m={M.wall} />
              </group>
            );
          })()}
          {/* side walls; a door in the north wall */}
          <Box p={[-2.48, 1.45, -0.3]} s={[0.16, 2.9, 4.9]} m={M.wall} />
          <Box p={[2.48, 1.45, -1.5]} s={[0.16, 2.9, 2.5]} m={M.wall} />
          <Box p={[2.48, 1.45, 1.55]} s={[0.16, 2.9, 1.1]} m={M.wall} />
          <Box p={[2.48, 2.5, 0.4]} s={[0.16, 0.8, 1.2]} m={M.wall} />
          <Box p={[2.44, 1.05, 0.15]} s={[0.05, 2.1, 0.75]} r={[0, 0.9, 0]} m={M.shutter} />
          {/* a painted dado along the walls */}
          <Box p={[0, 0.45, -2.59]} s={[4.8, 0.9, 0.02]} m={M.dado} cast={false} />
          <Box p={[-2.39, 0.45, -0.3]} s={[0.02, 0.9, 4.8]} m={M.dado} cast={false} />
          <Box p={[2.39, 0.45, -1.5]} s={[0.02, 0.9, 2.5]} m={M.dado} cast={false} />

          {/* the west window: frame, iron bars, open shutters, a thin curtain */}
          {(() => {
            const [c, w, h] = WIN_W;
            return (
              <group>
                <Box p={[c[0], c[1] - h / 2 - 0.04, c[2] + 0.02]} s={[w + 0.2, 0.08, 0.24]} m={M.frame} />
                <Box p={[c[0], c[1] + h / 2 + 0.04, c[2] + 0.02]} s={[w + 0.2, 0.08, 0.22]} m={M.frame} />
                <Box p={[c[0] - w / 2 - 0.04, c[1], c[2] + 0.02]} s={[0.08, h + 0.16, 0.22]} m={M.frame} />
                <Box p={[c[0] + w / 2 + 0.04, c[1], c[2] + 0.02]} s={[0.08, h + 0.16, 0.22]} m={M.frame} />
                {[-0.4, -0.2, 0, 0.2, 0.4].map((k) => (
                  <mesh key={'bar' + k} position={[c[0] + k * w, c[1], c[2]]} castShadow material={M.iron}>
                    <cylinderGeometry args={[0.011, 0.011, h, 8]} />
                  </mesh>
                ))}
                <Box p={[c[0] - w / 2 - 0.3, c[1], c[2] - 0.32]} s={[0.62, h, 0.03]} r={[0, 0.95, 0]} m={M.shutter} />
                <Box p={[c[0] + w / 2 + 0.3, c[1], c[2] - 0.32]} s={[0.62, h, 0.03]} r={[0, -0.95, 0]} m={M.shutter} />
                <mesh position={[c[0] + w / 2 - 0.12, c[1] + 0.02, c[2] + 0.12]} rotation={[0, 0.1 * Math.sin(s * 0.7), 0.012 * Math.sin(s * 1.3)]} castShadow material={M.cloth}>
                  <planeGeometry args={[0.36, h + 0.2, 6, 1]} />
                </mesh>
                <Box p={[c[0], c[1] + h / 2 + 0.12, c[2] + 0.14]} s={[w + 0.5, 0.02, 0.02]} m={M.iron} />
              </group>
            );
          })()}
          {/* the east window frame (casts the morning bars) */}
          {[-0.36, -0.12, 0.12, 0.36].map((k) => (
            <mesh key={'eb' + k} position={[WIN_E[0][0] + k * WIN_E[1], WIN_E[0][1], WIN_E[0][2]]} castShadow material={M.iron}>
              <cylinderGeometry args={[0.011, 0.011, WIN_E[2], 8]} />
            </mesh>
          ))}
          <Box p={[WIN_E[0][0], WIN_E[0][1] + WIN_E[2] / 2 + 0.04, WIN_E[0][2]]} s={[WIN_E[1] + 0.2, 0.08, 0.2]} m={M.frame} />
          <Box p={[WIN_E[0][0], WIN_E[0][1] - WIN_E[2] / 2 - 0.04, WIN_E[0][2]]} s={[WIN_E[1] + 0.2, 0.08, 0.2]} m={M.frame} />
          <Box p={[WIN_E[0][0], WIN_E[0][1], WIN_E[0][2]]} s={[0.05, WIN_E[2], 0.06]} m={M.frame} />

          {/* the prayer mat toward the qibla */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -1.2]} receiveShadow material={M.mat}>
            <planeGeometry args={[0.68, 1.18]} />
          </mesh>
          {/* the Qur'an on its folding stand (open while he reads, closed on the stand when the room is empty) */}
          <group position={[0, 0, -1.98]}>
            {[-1, 1].map((k) => (
              <mesh key={'rh' + k} position={[0, 0.12, 0]} rotation={[k * 0.62, 0, 0]} castShadow receiveShadow material={M.teak}>
                <boxGeometry args={[0.3, 0.3, 0.012]} />
              </mesh>
            ))}
            {empty ? (
              <Box p={[0, 0.24, 0.07]} s={[0.21, 0.03, 0.29]} r={[0.62, 0, 0]} m={M.cover} />
            ) : (
              <group position={[0, 0.25, 0.06]} rotation={[0.95, 0, 0]}>
                <Box p={[-0.078, 0, 0]} s={[0.15, 0.012, 0.21]} r={[0, 0, 0.12]} m={M.paper} />
                <Box p={[0.078, 0, 0]} s={[0.15, 0.012, 0.21]} r={[0, 0, -0.12]} m={M.paper} />
                <Box p={[0, -0.01, 0]} s={[0.32, 0.006, 0.22]} m={M.cover} />
              </group>
            )}
          </group>
          {/* when he is gone: his peci and tasbih left on the mat */}
          {empty && (
            <group>
              {Array.from({length: 33}).map((_, i) => {
                const a = (i / 33) * Math.PI * 2;
                return (
                  <mesh key={'bd' + i} position={[0.02 + Math.cos(a) * 0.085 * (1 + 0.15 * Math.sin(a * 2)), 0.012, -1.12 + Math.sin(a) * 0.13]} castShadow material={M.bead}>
                    <sphereGeometry args={[0.011, 10, 8]} />
                  </mesh>
                );
              })}
              {/* the tassel of the tasbih */}
              <mesh position={[0.02, 0.008, -0.94]} rotation={[-Math.PI / 2, 0, 0.3]} castShadow material={M.bead}>
                <coneGeometry args={[0.014, 0.06, 10]} />
              </mesh>
            </group>
          )}
          {/* the low table by the window: hourglass, oil lamp, a glass of water */}
          <group position={[-1.5, 0, -2.2]}>
            <Box p={[0, 0.5, 0]} s={[0.7, 0.04, 0.5]} m={M.teak} />
            {[[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]].map(([x, z]) => (
              <Box key={'tl' + x + z} p={[x, 0.24, z]} s={[0.04, 0.48, 0.04]} m={M.teak} />
            ))}
          </group>
          <Hourglass p={[-1.68, 0.52, -2.18]} sand={sand} s={s} sunCol={sun.color} />
          <group position={[-1.3, 0.52, -2.24]}>
            <mesh position={[0, 0.03, 0]} castShadow material={M.brass}>
              <cylinderGeometry args={[0.05, 0.06, 0.06, 20]} />
            </mesh>
            <mesh position={[0, 0.13, 0]} material={M.lampGlass}>
              <sphereGeometry args={[0.05, 20, 14]} />
            </mesh>
            {lamp > 0.01 && (
              <>
                <mesh position={[0, 0.125, 0]} scale={[1, 1.8 + 0.2 * Math.sin(s * 17), 1]}>
                  <sphereGeometry args={[0.009, 10, 8]} />
                  <meshBasicMaterial color="#ffd08a" toneMapped={false} />
                </mesh>
                <Glow p={[0, 0.13, 0.01]} size={0.38 * lamp} color="#ffae5c" opacity={0.55 * lamp * flick} />
              </>
            )}
          </group>
          <mesh position={[-1.5, 0.57, -2.05]} material={M.water}>
            <cylinderGeometry args={[0.03, 0.026, 0.1, 16]} />
          </mesh>
          {/* the wall clock (hands follow the hour) */}
          <group position={[1.35, 2.05, -2.585]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow material={M.teak}>
              <cylinderGeometry args={[0.19, 0.19, 0.04, 40]} />
            </mesh>
            <mesh position={[0, 0, 0.022]} material={M.clockFace}>
              <circleGeometry args={[0.16, 40]} />
            </mesh>
            {Array.from({length: 12}).map((_, i) => (
              <mesh key={'tk' + i} position={[Math.sin((i / 12) * Math.PI * 2) * 0.135, Math.cos((i / 12) * Math.PI * 2) * 0.135, 0.024]} material={M.dark}>
                <boxGeometry args={[0.008, 0.008, 0.002]} />
              </mesh>
            ))}
            <mesh position={[0, 0, 0.028]} rotation={[0, 0, -((hour % 12) / 12) * Math.PI * 2]} material={M.dark}>
              <boxGeometry args={[0.012, 0.16, 0.003]} />
            </mesh>
            <mesh position={[0, 0, 0.03]} rotation={[0, 0, -(hour % 1) * Math.PI * 2]} material={M.dark}>
              <boxGeometry args={[0.008, 0.24, 0.003]} />
            </mesh>
          </group>
          {/* a cupboard and a framed photograph */}
          <Box p={[2.05, 0.9, -1.95]} s={[0.55, 1.8, 0.95]} m={M.teak} />
          <Box p={[1.77, 0.9, -1.95]} s={[0.02, 1.6, 0.02]} m={M.frame} />
          <Box p={[2.39, 1.75, -0.9]} s={[0.02, 0.36, 0.28]} m={M.frame} />
          <mesh position={[2.375, 1.75, -0.9]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.22, 0.3]} />
            <meshStandardMaterial color="#8a7a66" roughness={0.6} />
          </mesh>
          {/* a low bench (dipan) with a folded sarong along the south wall */}
          <Box p={[-2.0, 0.22, 0.6]} s={[0.7, 0.06, 1.9]} m={M.teak} />
          {[[-2.3, -0.3], [-1.7, -0.3], [-2.3, 1.5], [-1.7, 1.5]].map(([x, z]) => (
            <Box key={'dl' + x + z} p={[x, 0.1, z]} s={[0.06, 0.2, 0.06]} m={M.teak} />
          ))}
          <Box p={[-2.0, 0.29, 0.1]} s={[0.4, 0.08, 0.32]} m={new THREE.MeshStandardMaterial({color: '#3e5a48', roughness: 1})} />

          {/* light shafts and dust: through the west window in the afternoon, the east window in the morning */}
          <Beam corners={winCorners(WIN_W)} dir={sun.dir} len={6} color={sun.color} opacity={beamOp(westLit, sun.dir)} seed={1} />
          <Beam corners={winCorners(WIN_E)} dir={sun.dir} len={6} color={sun.color} opacity={beamOp(eastLit, sun.dir)} seed={2} />
          <Motes corners={winCorners(westLit ? WIN_W : WIN_E)} dir={sun.dir} len={4.5} color={sun.color} opacity={(westLit || eastLit ? sun.sun : 0) * 0.9} s={s} seed={5} />
          {/* outside the west window: the yard wall and the frangipani */}
          <Frangipani p={[1.6, 0, -6.5]} s={s} bloom={1} seed={3} />
          <Banana p={[-1.1, 0, -5.4]} h={1.8} seed={505} s={s} />
          <Banana p={[-2.6, 0, -7.2]} h={2.2} seed={506} s={s} />
          <Bush p={[0.2, 0, -5.0]} r0={0.5} seed={515} />
          <Bush p={[-0.6, 0, -8.5]} r0={0.8} seed={516} color="#355a2a" />
          <Box p={[0, 0.5, -9.5]} s={[14, 1.0, 0.15]} m={M.kerb} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, -10]} receiveShadow material={M.ground}>
            <planeGeometry args={[60, 16]} />
          </mesh>
        </group>
      ) : (
        <group>
          {/* --- the yard --- */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -6]} receiveShadow material={M.ground}>
            <planeGeometry args={[80, 60]} />
          </mesh>
          {/* the house: plank walls, a clay-tile roof, the west window */}
          <group position={[-4.2, 0, -3.2]}>
            <Box p={[0, 1.45, 0]} s={[5.2, 2.9, 4.8]} m={M.extWall} />
            <mesh position={[0, 3.55, 0]} rotation={[0, 0, 0]} castShadow receiveShadow material={M.roof}>
              <cylinderGeometry args={[0.001, 3.6, 1.5, 4, 1]} />
            </mesh>
            <mesh position={[2.61, 1.55, 0.2]} material={M.dark}>
              <boxGeometry args={[0.02, 1.1, 1.2]} />
            </mesh>
            <Glow p={[2.7, 1.55, 0.2]} size={1.4} color="#ffb060" opacity={lamp * 0.5} />
            <Box p={[2.64, 1.55, 0.2]} s={[0.06, 1.25, 1.35]} m={M.frame} />
            {[-1.6, 0.6].map((z) => (
              <Box key={'sw' + z} p={[2.66, 1.55, 0.2 + (z < 0 ? -0.95 : 0.95)]} s={[0.04, 1.15, 0.6]} r={[0, 0, 0]} m={M.shutter} />
            ))}
            {/* front porch (east side faces the yard here) */}
            <Box p={[0, 0.08, 3.1]} s={[5.4, 0.16, 1.4]} m={M.kerb} />
            {[-2.5, -0.8, 0.8, 2.5].map((x) => (
              <Box key={'po' + x} p={[x, 1.4, 3.65]} s={[0.12, 2.6, 0.12]} m={M.frame} />
            ))}
            <mesh position={[0, 2.78, 3.2]} rotation={[0.25, 0, 0]} castShadow receiveShadow material={M.roof}>
              <boxGeometry args={[5.8, 0.06, 1.7]} />
            </mesh>
            <Box p={[0.9, 1.05, 2.41]} s={[0.9, 2.1, 0.05]} m={M.shutter} />
            <Box p={[-1.3, 1.5, 2.41]} s={[1.0, 1.0, 0.04]} m={M.dark} />
            <Box p={[-1.3, 1.5, 2.43]} s={[1.1, 1.1, 0.02]} m={M.frame} />
          </group>
          {/* the frangipani and, beneath it, his grave */}
          <Frangipani p={[0.9, 0, -2.6]} s={s} bloom={0.6 + 0.4 * Math.sin(s * 0.3) ** 2} seed={3} />
          {grave > 0.01 && (
            <group position={[0.2, 0, -1.6]} rotation={[0, 0.06, 0]}>
              {/* a low weathered kerb (kijing) around the grave */}
              <Box p={[0, 0.045, -0.95]} s={[0.78, 0.09, 0.06]} m={M.kerb} />
              <Box p={[0, 0.045, 0.95]} s={[0.78, 0.09, 0.06]} m={M.kerb} />
              <Box p={[-0.36, 0.045, 0]} s={[0.06, 0.09, 1.96]} m={M.kerb} />
              <Box p={[0.36, 0.045, 0]} s={[0.06, 0.09, 1.96]} m={M.kerb} />
              <mesh position={[0, 0.05, 0]} scale={[0.31, 0.1, 0.86]} castShadow receiveShadow material={M.soil}>
                <sphereGeometry args={[1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
              </mesh>
              {/* two plain, unmarked headstones (nisan), a little worn and leaning */}
              {[-0.84, 0.84].map((z, i) => (
                <group key={'n' + z} position={[0, 0.1, z]} rotation={[i ? -0.05 : 0.04, 0, i ? 0.03 : -0.02]}>
                  <Box p={[0, 0.13, 0]} s={[0.15, 0.26, 0.055]} m={M.stone} />
                  <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={M.stone}>
                    <cylinderGeometry args={[0.075, 0.075, 0.055, 20, 1, false, -Math.PI / 2, Math.PI]} />
                  </mesh>
                </group>
              ))}
              {/* fallen frangipani flowers and a few dry leaves on the mound */}
              {Array.from({length: 18}).map((_, i) => {
                const r = prng(200 + i);
                const x = (r() - 0.5) * 0.42, z = (r() - 0.5) * 1.35;
                const y = 0.05 + 0.1 * Math.sqrt(Math.max(0, 1 - (x / 0.31) ** 2 - (z / 0.86) ** 2)) + 0.004;
                return (
                  <mesh key={'pf' + i} position={[x, y, z]} rotation={[-Math.PI / 2 + (r() - 0.5) * 0.5, 0, r() * 6]} material={i % 4 === 3 ? M.dryLeaf : M.fallen}>
                    <planeGeometry args={i % 4 === 3 ? [0.05, 0.14] : [0.075, 0.075]} />
                  </mesh>
                );
              })}
              {/* a clay water jug (kendi) by the head of the grave */}
              <group position={[0.3, 0, -1.22]}>
                <mesh position={[0, 0.07, 0]} castShadow material={M.clay}>
                  <sphereGeometry args={[0.075, 20, 14]} />
                </mesh>
                <mesh position={[0, 0.16, 0]} castShadow material={M.clay}>
                  <cylinderGeometry args={[0.022, 0.03, 0.07, 14]} />
                </mesh>
              </group>
            </group>
          )}
          {/* flowers falling from the tree */}
          {Array.from({length: Math.round(petals * 10)}).map((_, i) => {
            const r = prng(300 + i);
            const ph = (s * (0.12 + r() * 0.06) + r()) % 1;
            return (
              <mesh key={'fp' + i} position={[0.9 + (r() - 0.5) * 2.4 + Math.sin(ph * 6 + i) * 0.2, 3.2 * (1 - ph), -2.4 + (r() - 0.5) * 2]} rotation={[ph * 9 + i, ph * 5, 0]}>
                <circleGeometry args={[0.03, 5]} />
                <meshStandardMaterial color="#fff6e8" roughness={0.7} side={THREE.DoubleSide} />
              </mesh>
            );
          })}
          {/* a bamboo fence and banana plants at the edge of the yard */}
          {Array.from({length: 26}).map((_, i) => (
            <mesh key={'fe' + i} position={[-1.5 + i * 0.35, 0.45, -6.2]} castShadow material={M.frame}>
              <cylinderGeometry args={[0.025, 0.025, 0.9, 8]} />
            </mesh>
          ))}
          <Box p={[3.0, 0.7, -6.2]} s={[9.2, 0.04, 0.04]} m={M.frame} />
          <Box p={[3.0, 0.35, -6.2]} s={[9.2, 0.04, 0.04]} m={M.frame} />
          <Banana p={[3.6, 0, -5.2]} h={1.7} seed={501} s={s} />
          <Banana p={[4.6, 0, -4.4]} h={2.1} seed={502} s={s} />
          <Banana p={[-1.2, 0, -6.6]} h={1.9} seed={503} s={s} />
          <Banana p={[6.5, 0, -2.0]} h={1.8} seed={504} s={s} />
          <Bush p={[-1.4, 0, -0.6]} r0={0.45} seed={511} />
          <Bush p={[2.6, 0, -4.6]} r0={0.55} seed={512} color="#355a2a" />
          <Bush p={[5.2, 0, 0.4]} r0={0.5} seed={513} />
          <Bush p={[-1.5, 0, 1.6]} r0={0.35} seed={514} color="#4a6a2e" />
          {/* stepping stones from the porch */}
          {[[-1.2, 2.2], [-0.6, 2.9], [0.1, 3.4], [0.9, 3.8]].map(([x, z], i) => (
            <mesh key={'ss' + i} rotation={[-Math.PI / 2, 0, i]} position={[x, 0.012, z]} receiveShadow material={M.kerb}>
              <circleGeometry args={[0.22, 9]} />
            </mesh>
          ))}
          <Grass n={620} area={[-1.6, -6.0, 7.5, 6.0]} avoid={[[0.2, -1.6, 1.1], [0.9, -2.6, 0.3]]} seed={521} />
        </group>
      )}
    </group>
  );
};
