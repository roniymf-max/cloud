import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';
import {softSprite, Sky2, Ridge} from '../d01/common';

/**
 * The places of "Sejarah Ulama Andalusia" (floor y = 0, the camera usually looks toward -z):
 *  granada — the city below the red fortress at sunset, 1492 (the banner comes down)
 *  street  — a narrow whitewashed street; 'dusk' (hope) or 'night' (patrol torchlight, suspicion)
 *  plaza   — the square at night, 1500: a pyre of books, smoke into the stars
 *  hide    — a dim room: a lifted floor board, a pile of cloth, a thin false wall
 *  cellar  — the vaulted cellar, one candle, the scholar and three children
 *  kitchen — before dawn: the door, the bread, the small mushaf
 *  attic   — decades later, daylight through a small window: the chest and the yellowed book
 *  exodus  — 1609, the coast road to the ships at dawn
 *  sea     — the closing: sunrise over the sea
 */
export type AndalusPlace = 'granada' | 'street' | 'street_night' | 'plaza' | 'hide' | 'cellar' | 'kitchen' | 'attic' | 'exodus' | 'sea';
type V3 = [number, number, number];

// ---------- textures ----------
const speckle = (base: string, seed: number, n = 2200, w = 256, a = 0.06) =>
  canvasTex(w, w, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < 0.55 ? `rgba(0,0,0,${a * (0.4 + r())})` : `rgba(255,255,255,${a * 0.7 * (0.4 + r())})`;
      g.fillRect(r() * w, r() * w, 1 + r() * 3, 1 + r() * 3);
    }
  });
const whitewash = (seed: number) =>
  canvasTex(256, 256, (g) => {
    const r = prng(seed);
    g.fillStyle = '#e9e2d4';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(90,70,50,${0.02 + r() * 0.05})` : `rgba(255,255,255,${0.03 + r() * 0.05})`;
      g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4);
    }
    // grime rising from the street, a few patches of bare brick
    const gr = g.createLinearGradient(0, 256, 0, 150);
    gr.addColorStop(0, 'rgba(70,52,36,0.35)');
    gr.addColorStop(1, 'rgba(70,52,36,0)');
    g.fillStyle = gr;
    g.fillRect(0, 150, 256, 106);
    for (let i = 0; i < 5; i++) {
      const x = r() * 220, y = r() * 220;
      g.fillStyle = 'rgba(150,92,62,0.45)';
      for (let k = 0; k < 6; k++) g.fillRect(x + (k % 2) * 9, y + k * 6, 16, 4);
    }
  });
const stoneBlocks = (base: [number, number, number], seed: number, rows = 8, cols = 4) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = '#1a1410';
    g.fillRect(0, 0, 512, 512);
    const h = 512 / rows;
    for (let y = 0; y < rows; y++) {
      const w = 512 / cols;
      const off = y % 2 ? w / 2 : 0;
      for (let x = -1; x <= cols; x++) {
        const v = 0.75 + r() * 0.4;
        g.fillStyle = `rgb(${Math.round(base[0] * v)},${Math.round(base[1] * v)},${Math.round(base[2] * v)})`;
        g.fillRect(x * w + off + 3, y * h + 3, w - 6, h - 6);
      }
    }
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${0.05 + r() * 0.12})` : `rgba(255,240,220,${0.03 + r() * 0.05})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
    }
  });
const planks = (base: [number, number, number], seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    for (let x = 0; x < 512; x += 64) {
      const v = 0.75 + r() * 0.35;
      g.fillStyle = `rgb(${Math.round(base[0] * v)},${Math.round(base[1] * v)},${Math.round(base[2] * v)})`;
      g.fillRect(x, 0, 64, 512);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(x, 0, 2, 512);
      for (let k = 0; k < 40; k++) {
        g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
        g.fillRect(x + r() * 64, 0, 1, 512);
      }
      const j = r() * 512;
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x, j, 64, 2);
    }
  });
const cobbles = (seed: number, base = [110, 98, 86] as [number, number, number]) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = '#231d18';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 520; i++) {
      const x = r() * 512, y = r() * 512, rx = 9 + r() * 12, ry = 7 + r() * 9;
      const v = 0.6 + r() * 0.5;
      g.fillStyle = `rgb(${Math.round(base[0] * v)},${Math.round(base[1] * v)},${Math.round(base[2] * v)})`;
      g.beginPath();
      g.ellipse(x, y, rx, ry, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
const roofTiles = () =>
  canvasTex(256, 256, (g) => {
    const r = prng(9);
    g.fillStyle = '#5c2a1a';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16)
      for (let x = 0; x < 256; x += 16) {
        const v = 0.75 + r() * 0.4;
        g.fillStyle = `rgb(${Math.round(160 * v)},${Math.round(72 * v)},${Math.round(44 * v)})`;
        g.beginPath();
        g.ellipse(x + 8, y + 9, 7, 9, 0, 0, Math.PI * 2);
        g.fill();
      }
  });
const coverTex = (col: string, seed: number) =>
  canvasTex(128, 128, (g) => {
    const r = prng(seed);
    g.fillStyle = col;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(214,170,90,0.75)';
    g.lineWidth = 4;
    g.strokeRect(12, 12, 104, 104);
    g.beginPath();
    g.ellipse(64, 64, 22, 30, 0, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
      g.fillRect(r() * 128, r() * 128, 2, 2);
    }
  });
/** the aljamiado page: Arabic letters in lines, aged paper. The basmala heads the page (as aljamiado manuscripts did). */
const agedPage = () =>
  canvasTex(1024, 1400, (g) => {
    const r = prng(77);
    const gr = g.createRadialGradient(512, 650, 100, 512, 700, 900);
    gr.addColorStop(0, '#e7d3a4');
    gr.addColorStop(0.7, '#d2b47a');
    gr.addColorStop(1, '#8a6a3c');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1400);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(90,60,25,${0.02 + r() * 0.06})`;
      g.fillRect(r() * 1024, r() * 1400, 1 + r() * 3, 1 + r() * 3);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * 1024, y = r() * 1400, rr = 30 + r() * 110;
      const sg = g.createRadialGradient(x, y, 0, x, y, rr);
      sg.addColorStop(0, 'rgba(120,80,30,0.16)');
      sg.addColorStop(1, 'rgba(120,80,30,0)');
      g.fillStyle = sg;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    g.fillStyle = '#2a1608';
    g.textAlign = 'center';
    g.direction = 'rtl';
    g.font = '92px "Amiri Quran"';
    g.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', 512, 200);
    // the body is written as a hand of ink strokes with dots, read as script only from afar (no invented words)
    g.strokeStyle = 'rgba(40,22,10,0.9)';
    g.fillStyle = 'rgba(40,22,10,0.9)';
    g.lineCap = 'round';
    for (let line = 0; line < 13; line++) {
      const y = 330 + line * 80;
      let x = 900;
      while (x > 130) {
        const w = 40 + r() * 110;
        g.lineWidth = 5 + r() * 3;
        g.beginPath();
        g.moveTo(x, y);
        const k = 3 + Math.floor(r() * 4);
        for (let j = 1; j <= k; j++) {
          const xx = x - (w * j) / k;
          g.lineTo(xx, y - (j % 2 ? 6 + r() * 26 : 0));
          g.lineTo(xx - 3, y);
        }
        g.stroke();
        for (let d = 0; d < 2; d++) {
          if (r() < 0.6) {
            g.beginPath();
            g.arc(x - r() * w, y + (r() < 0.5 ? -40 : 16), 4.5, 0, Math.PI * 2);
            g.fill();
          }
        }
        x -= w + 18 + r() * 14;
      }
    }
    g.strokeStyle = 'rgba(120,70,30,0.45)';
    g.lineWidth = 6;
    g.strokeRect(70, 90, 884, 1240);
  });
const skyTex = (stops: [number, string][]) =>
  canvasTex(16, 256, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 256);
    stops.forEach(([o, c]) => grd.addColorStop(o, c));
    g.fillStyle = grd;
    g.fillRect(0, 0, 16, 256);
  });

// ---------- helpers ----------
const Box: React.FC<{p: V3; s: V3; m: THREE.Material; r?: V3; cast?: boolean; recv?: boolean}> = ({p, s, m, r = [0, 0, 0], cast = true, recv = true}) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow={recv}>
    <boxGeometry args={s} />
  </mesh>
);

const SpotTo: React.FC<{p: V3; at: V3; color: string; intensity: number; angle: number; distance: number; shadow?: boolean; penumbra?: number}> = ({p, at, color, intensity, angle, distance, shadow, penumbra = 0.6}) => {
  const target = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <primitive object={target} position={at} />
      <spotLight position={p} target={target} color={color} intensity={intensity} angle={angle} penumbra={penumbra} distance={distance} decay={1.6}
        castShadow={shadow} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.0006} shadow-normalBias={0.02} />
    </>
  );
};

const Shaft: React.FC<{a: V3; b: V3; r0: number; r1: number; color: string; opacity: number}> = ({a, b, r0, r1, color, opacity}) => {
  const {pos, quat, len} = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    return {pos: A.clone().add(B).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize()), len: d.length()};
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} renderOrder={5}>
      <cylinderGeometry args={[r0, r1, len, 24, 1, true]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  );
};

/** a living flame: stacked additive sprites that flicker, plus its light */
const Flame: React.FC<{p: V3; size: number; s: number; soft: THREE.Texture; seed?: number; light?: number; shadow?: boolean; reach?: number}> = ({p, size, s, soft, seed = 0, light = 0, shadow, reach = 6}) => {
  const fl = 0.82 + 0.1 * Math.sin(s * 17 + seed) + 0.08 * Math.sin(s * 29.7 + seed * 3);
  return (
    <group position={p}>
      {[0, 1, 2, 3].map((i) => {
        const h = size * (0.55 + i * 0.28);
        const sway = Math.sin(s * (6 + i) + seed + i) * size * 0.06;
        return (
          <sprite key={i} position={[sway, h * 0.42, 0]} scale={[size * (0.55 - i * 0.09) * fl, h * fl, 1]} renderOrder={7}>
            <spriteMaterial map={soft} color={['#ff6a1a', '#ff9a3a', '#ffc56a', '#fff0c8'][i]} transparent opacity={0.85 - i * 0.12} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
      <sprite position={[0, size * 0.4, 0]} scale={[size * (size < 0.2 ? 2.0 : 3.2), size * (size < 0.2 ? 2.0 : 3.2), 1]} renderOrder={6}>
        <spriteMaterial map={soft} color="#ff8a3a" transparent opacity={(size < 0.2 ? 0.12 : 0.22) * fl} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      {light > 0 && (
        <pointLight position={[0, size * 0.6, 0]} color="#ffa04a" intensity={light * fl} distance={reach} decay={1.6} castShadow={shadow}
          shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.002} shadow-normalBias={0.03} />
      )}
    </group>
  );
};

/** a book: cover, page block, spine */
const Book: React.FC<{p: V3; r?: V3; w?: number; h?: number; t?: number; cover: THREE.Material; page: THREE.Material}> = ({p, r = [0, 0, 0], w = 0.17, h = 0.24, t = 0.045, cover, page}) => (
  <group position={p} rotation={r}>
    <mesh material={cover} castShadow receiveShadow>
      <boxGeometry args={[w, t, h]} />
    </mesh>
    <mesh material={page} position={[0.006, 0, 0]}>
      <boxGeometry args={[w - 0.006, t * 0.78, h - 0.012]} />
    </mesh>
  </group>
);

/** a distant townsperson: robe, head cover, an optional bundle; dark against the light */
const Figure: React.FC<{p: V3; rotY?: number; h?: number; m: THREE.Material; walk?: number; bundle?: THREE.Material; child?: boolean}> = ({p, rotY = 0, h = 1.65, m, walk = -1, bundle, child}) => {
  const k = h / 1.65;
  const bob = walk >= 0 ? Math.abs(Math.sin(walk * 5.2)) * 0.03 * k : 0;
  const sway = walk >= 0 ? Math.sin(walk * 5.2) * 0.05 : 0;
  return (
    <group position={[p[0], p[1] + bob, p[2]]} rotation={[0, rotY, sway]}>
      <mesh material={m} position={[0, 0.62 * k, 0]} castShadow>
        <cylinderGeometry args={[0.13 * k, 0.27 * k, 1.24 * k, 10]} />
      </mesh>
      <mesh material={m} position={[0, 1.38 * k, 0]} castShadow>
        <sphereGeometry args={[(child ? 0.13 : 0.115) * k, 12, 10]} />
      </mesh>
      <mesh material={m} position={[0, 1.36 * k, -0.02]} castShadow>
        <coneGeometry args={[0.16 * k, 0.5 * k, 10]} />
      </mesh>
      {bundle && (
        <mesh material={bundle} position={[0.05 * k, 1.12 * k, -0.2 * k]} castShadow>
          <sphereGeometry args={[0.2 * k, 10, 8]} />
        </mesh>
      )}
    </group>
  );
};

/** a horseshoe arch outline (Moorish door / arcade) as an extruded ring segment */
const Arch: React.FC<{p: V3; r?: V3; w: number; h: number; d: number; t: number; m: THREE.Material}> = ({p, r = [0, 0, 0], w, h, d, t, m}) => {
  const geo = useMemo(() => {
    const R = w / 2;
    const cy = h - R;
    // a rectangular frame (alfiz) with a horseshoe opening
    const k = 0.35;
    const rb = R * Math.cos(k);
    const shape = new THREE.Shape();
    shape.moveTo(-R - t, 0);
    shape.lineTo(-R - t, h + t);
    shape.lineTo(R + t, h + t);
    shape.lineTo(R + t, 0);
    shape.lineTo(rb, 0);
    shape.lineTo(rb, cy - R * Math.sin(k));
    shape.absarc(0, cy, R, -k, Math.PI + k, false);
    shape.lineTo(-rb, 0);
    shape.lineTo(-R - t, 0);
    return new THREE.ExtrudeGeometry(shape, {depth: d, bevelEnabled: false, curveSegments: 24});
  }, [w, h, d, t]);
  return <mesh geometry={geo} position={p} rotation={r} material={m} castShadow receiveShadow />;
};

const Stars: React.FC<{soft: THREE.Texture; n?: number; y0?: number; opacity?: number}> = ({soft, n = 160, y0 = 0.15, opacity = 0.9}) => {
  const pts = useMemo(() => {
    const r = prng(303);
    return Array.from({length: n}, () => {
      const az = r() * Math.PI * 2, el = y0 + r() * (1.2 - y0);
      return [Math.cos(az) * Math.cos(el) * 240, Math.sin(el) * 240, Math.sin(az) * Math.cos(el) * 240, 0.5 + r() * 1.3, r()] as const;
    });
  }, [n, y0]);
  return (
    <group>
      {pts.map(([x, y, z, sz, a], i) => (
        <sprite key={i} position={[x, y, z]} scale={[sz, sz, 1]}>
          <spriteMaterial map={soft} color="#e8eeff" transparent opacity={opacity * (0.35 + 0.65 * a)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
};

/** rising smoke and embers above a fire at p */
const Smoke: React.FC<{p: V3; s: number; soft: THREE.Texture; n: number; height: number; spread: number; color: string; opacity: number; embers?: number}> = ({p, s, soft, n, height, spread, color, opacity, embers = 0}) => {
  const seeds = useMemo(() => {
    const r = prng(41);
    return Array.from({length: 120}, () => [r(), r(), r(), r()]);
  }, []);
  return (
    <group position={p}>
      {Array.from({length: n}).map((_, i) => {
        const [a, b, c, d] = seeds[i];
        const t = (s / 11 + a) % 1;
        const sc = spread * (0.6 + t * 3.2);
        return (
          <sprite key={'s' + i} position={[(b - 0.5) * spread + Math.sin(t * 4 + d * 9) * spread * 0.8 + t * height * 0.12, 0.8 + t * height, (c - 0.5) * spread]} scale={[sc, sc, 1]}>
            <spriteMaterial map={soft} color={color} transparent opacity={Math.sin(Math.PI * t) * opacity * (1 - 0.6 * t)} depthWrite={false} fog={false} />
          </sprite>
        );
      })}
      {Array.from({length: embers}).map((_, i) => {
        const [a, b, c, d] = seeds[(40 + i) % 120];
        const t = (s / 3.8 + a) % 1;
        const flick = 0.55 + 0.45 * Math.sin(s * 21 + d * 40);
        return (
          <sprite key={'e' + i} position={[(b - 0.5) * spread * 1.4 + Math.sin(t * 7 + d * 20) * 0.4, 0.4 + t * height * 0.45, (c - 0.5) * spread * 1.4]} scale={[0.05, 0.05, 1]}>
            <spriteMaterial map={soft} color="#ff9a40" transparent opacity={flick * (1 - t)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

const Dust: React.FC<{s: number; soft: THREE.Texture; box: [V3, V3]; n: number; color: string; opacity: number}> = ({s, soft, box, n, color, opacity}) => {
  const seeds = useMemo(() => {
    const r = prng(19);
    return Array.from({length: n}, () => [r(), r(), r(), r()]);
  }, [n]);
  const [lo, hi] = box;
  return (
    <group>
      {seeds.map(([a, b, c, d], i) => {
        const y = lo[1] + ((b + s * 0.012 * (0.4 + d)) % 1) * (hi[1] - lo[1]);
        const x = lo[0] + a * (hi[0] - lo[0]) + Math.sin(s * 0.4 + d * 9) * 0.06;
        const z = lo[2] + c * (hi[2] - lo[2]);
        return (
          <sprite key={i} position={[x, y, z]} scale={[0.014 + 0.01 * d, 0.014 + 0.01 * d, 1]}>
            <spriteMaterial map={soft} color={color} transparent opacity={opacity * (0.5 + 0.5 * Math.sin(s * 1.3 + d * 30))} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------- the sets ----------
export const AndalusSet: React.FC<{place: AndalusPlace; s: number; fontsReady: boolean}> = ({place, s, fontsReady}) => {
  const tex = useMemo(() => {
    const rep = (t: THREE.Texture, x: number, y: number) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(x, y);
      return t;
    };
    return {
      wash: rep(whitewash(3), 2, 2),
      washB: rep(whitewash(8), 1, 1),
      red: rep(stoneBlocks([168, 92, 62], 5, 10, 5), 4, 3),
      cellar: rep(stoneBlocks([120, 104, 86], 12, 7, 3), 2, 1.5),
      cellarFloor: rep(stoneBlocks([92, 82, 70], 13, 5, 5), 2, 2),
      planks: rep(planks([96, 66, 42], 4), 2, 2),
      darkPlanks: rep(planks([70, 48, 32], 6), 1, 1),
      cobble: rep(cobbles(2), 3, 10),
      plaza: rep(cobbles(6), 10, 10),
      roof: rep(roofTiles(), 1, 1),
      sand: rep(speckle('#a8916c', 4, 6000, 256, 0.08), 6, 30),
      soft: softSprite(1, 0.35),
      sea: skyTex([[0, '#f0a46a'], [0.15, '#8a6a7a'], [1, '#18253a']]),
      cover: [coverTex('#5a1e16', 1), coverTex('#1e3a2e', 2), coverTex('#2c2440', 3), coverTex('#6a4a22', 4)],
    };
  }, []);
  const page = useMemo(() => (fontsReady ? agedPage() : null), [fontsReady]);
  const M = useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.9, ...o});
    return {
      wash: std({map: tex.wash}),
      washB: std({map: tex.washB}),
      red: std({map: tex.red, roughness: 0.95}),
      cellar: std({map: tex.cellar, roughness: 0.95, side: THREE.DoubleSide}),
      cellarFloor: std({map: tex.cellarFloor}),
      planks: std({map: tex.planks}),
      darkPlanks: std({map: tex.darkPlanks}),
      wood: std({color: '#4a3220'}),
      darkWood: std({color: '#2a1c12'}),
      cobble: new THREE.MeshPhysicalMaterial({map: tex.cobble, roughness: 0.7, clearcoat: 0.25}),
      plaza: std({map: tex.plaza}),
      roof: std({map: tex.roof}),
      sand: std({map: tex.sand}),
      hill: std({color: '#3b3424'}),
      cypress: std({color: '#18261a'}),
      olive: std({color: '#4a5434'}),
      green: std({color: '#2f6a3e', side: THREE.DoubleSide, roughness: 0.8}),
      cloth: [std({color: '#7a2e24'}), std({color: '#c9b48a'}), std({color: '#3c5a6a'}), std({color: '#8a6a3a'})],
      page: std({color: '#e6d6ae'}),
      oldPage: std({color: '#c9ad78'}),
      cover: tex.cover.map((t) => std({map: t, roughness: 0.75})),
      crowd: std({color: '#15110e', roughness: 1}),
      crowdLit: std({color: '#2a211a', roughness: 1}),
      bundle: std({color: '#4a3c2c'}),
      bread: std({color: '#c88a48', roughness: 0.85}),
      clay: std({color: '#8a5032'}),
      iron: std({color: '#2a2622', metalness: 0.6, roughness: 0.5}),
      brass: std({color: '#a8823c', metalness: 0.7, roughness: 0.35}),
      candle: std({color: '#efe4c8', emissive: new THREE.Color('#5a3a10'), emissiveIntensity: 0.4}),
      sea: new THREE.MeshStandardMaterial({color: '#6a7a98', emissive: new THREE.Color('#4a4058'), emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.1}),
      hull: std({color: '#3a2a1e'}),
      sail: std({color: '#c8b89a', side: THREE.DoubleSide, roughness: 1}),
      void: new THREE.MeshBasicMaterial({color: '#050403'}),
      pageTex: page ? new THREE.MeshStandardMaterial({map: page, roughness: 0.95}) : std({color: '#d8c08a'}),
    };
  }, [tex, page]);

  // ---------------------------------------------------------------- GRANADA 1492, sunset
  if (place === 'granada') {
    // the banner on the tallest tower comes down between 6.5 s and 10 s
    const flagY = THREE.MathUtils.lerp(0, -2.6, THREE.MathUtils.smoothstep(s, 6.5, 10.0));
    const houses = (() => {
      const r = prng(101);
      return Array.from({length: 70}, () => {
        const x = (r() - 0.5) * 60, z = -12 - r() * 34, w = 2 + r() * 3.5, d = 2 + r() * 3, h = 2.2 + r() * 3;
        return {x, z, w, d, h, y: Math.max(0, (-z - 8) * 0.18), lit: r() < 0.35, rot: (r() - 0.5) * 0.3};
      });
    })();
    return (
      <group>
        <Sky2 zen="#2a2f5a" mid="#b45a52" hor="#ffb070" sunDir={[-0.55, 0.035, -1]} sunColor="#ffbe7a" sunDisc={1} sunGlow={1.1} line={0.6} lineColor="#ff8a4a" radius={700} />
        <fog attach="fog" args={['#c27a62', 30, 240]} />
        <ambientLight intensity={0.55} color="#c7a0a0" />
        <hemisphereLight args={['#ffb88a', '#3a2a30', 0.6]} />
        <directionalLight position={[-40, 14, -60]} color="#ffb070" intensity={2.6} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
          shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={40} shadow-camera-bottom={-20} shadow-camera-far={300} shadow-bias={-0.0008} />
        <Ridge z={-320} width={1400} base={40} height={70} color="#7d6a8a" seed={4} />
        <Ridge z={-200} width={900} base={30} height={34} color="#5d4a5e" seed={8} />
        {/* the hill and the red fortress */}
        <mesh material={M.hill} position={[6, -6, -58]} scale={[46, 20, 22]} receiveShadow>
          <sphereGeometry args={[1, 32, 16]} />
        </mesh>
        <group position={[6, 12, -58]} scale={[1.25, 1.25, 1.25]}>
          {[[-22, 0], [-12, 3], [0, 0], [12, 2], [22, -2]].map(([x, z], i) => (
            <Box key={'w' + i} p={[x, 2.2, z]} s={[11, 4.4, 1.4]} m={M.red} r={[0, (i - 2) * 0.12, 0]} />
          ))}
          {Array.from({length: 26}).map((_, i) => (
            <Box key={'c' + i} p={[-27 + i * 2.1, 4.8, (i % 7) * 0.3 - 0.5]} s={[1.0, 0.8, 1.4]} m={M.red} />
          ))}
          {[[-26, 0, 7], [-14, 2, 9], [-2, 0, 12], [9, 2, 8.5], [19, 0, 10], [27, -2, 7]].map(([x, z, h], i) => (
            <group key={'t' + i} position={[x, 0, z]}>
              <Box p={[0, h / 2, 0]} s={[3.6, h, 3.6]} m={M.red} />
              {[-1.2, 0, 1.2].map((cx) => <Box key={cx} p={[cx, h + 0.45, 1.6]} s={[0.8, 0.9, 0.4]} m={M.red} />)}
              <Box p={[0, h * 0.7, 1.82]} s={[0.5, 0.9, 0.05]} m={M.void} cast={false} />
            </group>
          ))}
          {/* the banner */}
          <Box p={[-2, 15.5, 0]} s={[0.12, 7, 0.12]} m={M.iron} />
          <mesh material={M.green} position={[-0.9, 18.2 + flagY, 0]} rotation={[0, 0, Math.sin(s * 2.3) * 0.05]}>
            <planeGeometry args={[2.2, 1.3, 8, 4]} />
          </mesh>
        </group>
        {/* the city: whitewashed houses with tiled roofs stepping up the slope */}
        {houses.map((h, i) => (
          <group key={'h' + i} position={[h.x, h.y, h.z]} rotation={[0, h.rot, 0]}>
            <Box p={[0, h.h / 2, 0]} s={[h.w, h.h, h.d]} m={M.wash} />
            <mesh material={M.roof} position={[0, h.h + 0.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[Math.max(h.w, h.d) * 0.75, 0.8, 4]} />
            </mesh>
            {h.lit && (
              <mesh position={[0.3, h.h * 0.5, h.d / 2 + 0.01]}>
                <planeGeometry args={[0.45, 0.6]} />
                <meshBasicMaterial color="#ffb860" toneMapped={false} />
              </mesh>
            )}
          </group>
        ))}
        {[[-14, -12], [-9, -20], [12, -16], [17, -28], [-20, -32], [4, -38], [-4, -9], [22, -10]].map(([x, z], i) => (
          <mesh key={'cy' + i} material={M.cypress} position={[x, 3.2 + Math.max(0, (-z - 8) * 0.18), z]} castShadow>
            <coneGeometry args={[0.8, 7 + (i % 3), 8]} />
          </mesh>
        ))}
        {/* a terrace parapet near the camera, two onlookers */}
        <Box p={[0, 0.5, 2.0]} s={[14, 1.0, 0.5]} m={M.wash} />
        <Box p={[0, -0.05, 4]} s={[16, 0.1, 6]} m={M.cobble} />
        <Figure p={[-1.4, 0, 2.6]} rotY={Math.PI} m={M.crowdLit} />
        <Figure p={[-0.7, 0, 2.7]} rotY={Math.PI} h={1.2} m={M.crowdLit} child />
      </group>
    );
  }

  // ---------------------------------------------------------------- STREET, dusk or night
  if (place === 'street' || place === 'street_night') {
    const night = place === 'street_night';
    // a patrol's torch passes the far crossing (night only)
    const torchZ = THREE.MathUtils.lerp(-16, -8.5, THREE.MathUtils.smoothstep(s, 17.4, 24.0));
    const torchX = Math.sin(s * 0.9) * 0.4;
    const doors = [[-1.6, -2.0], [1.6, -5.5], [-1.6, -9.0], [1.6, -12.5], [-1.6, -15.5]] as const;
    return (
      <group>
        {night ? (
          <>
            <mesh>
              <sphereGeometry args={[300, 16, 12]} />
              <meshBasicMaterial map={skyTex([[0, '#020309'], [0.55, '#0b1222'], [1, '#18223a']])} side={THREE.BackSide} fog={false} />
            </mesh>
            <Stars soft={tex.soft} n={90} y0={0.35} opacity={0.7} />
            <fog attach="fog" args={['#0a0f1c', 6, 34]} />
            <ambientLight intensity={0.28} color="#5a6a9a" />
            <directionalLight position={[6, 20, 8]} color="#8ea4d8" intensity={0.55} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
              shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={20} shadow-camera-bottom={-20} shadow-bias={-0.0008} />
            <Flame p={[torchX, 1.9, torchZ]} size={0.22} s={s} soft={tex.soft} seed={2} light={26} reach={11} shadow />
            <Figure p={[torchX + 0.25, 0, torchZ - 0.3]} rotY={0} m={M.crowd} />
          </>
        ) : (
          <>
            <Sky2 zen="#3c4270" mid="#c06a5a" hor="#f0b080" sunDir={[0.2, 0.12, -1]} sunColor="#ffc08a" sunGlow={0.4} line={0.15} radius={700} />
            <fog attach="fog" args={['#b88a78', 10, 60]} />
            <ambientLight intensity={0.6} color="#d8b0a0" />
            <hemisphereLight args={['#ffc8a0', '#3a2a28', 0.7]} />
            <directionalLight position={[4, 7, -30]} color="#ffb47a" intensity={2.3} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
              shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-far={80} shadow-bias={-0.0008} />
          </>
        )}
        <Box p={[0, -0.05, -8]} s={[3.4, 0.1, 30]} m={M.cobble} />
        {/* walls with doors, lattice windows, lanterns */}
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box p={[side * 2.0, 2.6, -8]} s={[0.8, 5.2, 30]} m={M.wash} />
            {[-1.0, -6.0, -11.5, -17.0].map((z, i) => (
              <group key={i}>
                <Box p={[side * 1.58, 3.2 + (i % 2) * 0.4, z]} s={[0.06, 0.8, 0.6]} m={M.darkWood} />
                {[-0.2, 0, 0.2].map((dz) => <Box key={dz} p={[side * 1.54, 3.2 + (i % 2) * 0.4, z + dz]} s={[0.04, 0.8, 0.03]} m={M.wood} cast={false} />)}
                {[-0.25, 0, 0.25].map((dy) => <Box key={'y' + dy} p={[side * 1.54, 3.2 + (i % 2) * 0.4 + dy, z]} s={[0.04, 0.03, 0.6]} m={M.wood} cast={false} />)}
                {night && i % 2 === 0 && (
                  <mesh position={[side * 1.555, 3.2, z]} rotation={[0, -side * Math.PI / 2, 0]}>
                    <planeGeometry args={[0.5, 0.7]} />
                    <meshBasicMaterial color="#ff9a40" transparent opacity={0.0} toneMapped={false} />
                  </mesh>
                )}
              </group>
            ))}
            {/* a flowerpot ledge */}
            <Box p={[side * 1.5, 0.22, -3.6]} s={[0.25, 0.44, 0.25]} m={M.clay} />
            <mesh material={M.olive} position={[side * 1.5, 0.6, -3.6]}>
              <sphereGeometry args={[0.24, 10, 8]} />
            </mesh>
          </group>
        ))}
        {doors.map(([x, z], i) => (
          <group key={'d' + i} position={[x * 0.985, 0, z]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
            <Box p={[0, 1.05, -0.02]} s={[1.0, 2.1, 0.06]} m={M.darkPlanks} />
            <Arch p={[0, 0, -0.05]} w={1.0} h={2.4} d={0.12} t={0.16} m={M.washB} />
            <Box p={[0.3, 1.0, 0.03]} s={[0.05, 0.05, 0.05]} m={M.brass} />
          </group>
        ))}
        {/* hanging lanterns */}
        {[-3.2, -10.6].map((z, i) => (
          <group key={'l' + i} position={[i % 2 ? 1.45 : -1.45, 2.75, z]}>
            <Box p={[0, 0.35, 0]} s={[0.02, 0.4, 0.02]} m={M.iron} cast={false} />
            <Box p={[0, 0, 0]} s={[0.18, 0.26, 0.18]} m={M.brass} cast={false} />
            {night ? <Flame p={[0, -0.06, 0]} size={0.09} s={s} soft={tex.soft} seed={i * 5} light={5} reach={5} /> : null}
          </group>
        ))}
      </group>
    );
  }

  // ---------------------------------------------------------------- PLAZA, 1500: the pyre of books
  if (place === 'plaza') {
    const burn = THREE.MathUtils.smoothstep(s, 29.4, 33.0);
    const pileBooks = (() => {
      const r = prng(55);
      return Array.from({length: 64}, (_, i) => {
        const a = r() * Math.PI * 2, rad = r() * 1.3 * (1 - i / 90);
        return {p: [Math.cos(a) * rad, 0.05 + (i / 64) * 0.9 * (1 - rad / 1.6), Math.sin(a) * rad] as V3, r: [r() * 0.8 - 0.4, r() * 6, r() * 0.8 - 0.4] as V3, c: Math.floor(r() * 4)};
      });
    })();
    // books thrown in from the left during the narration
    const thrown = [31.6, 33.1, 34.4, 35.6, 36.9, 38.0].map((t0, i) => {
      const k = (s - t0) / 0.9;
      if (k < 0 || k > 1) return null;
      const from: V3 = [-2.6, 1.6, -1.4 + i * 0.2];
      const to: V3 = [-0.2 + (i % 3) * 0.2, 0.7, -3 + (i % 2) * 0.3];
      const p: V3 = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + Math.sin(Math.PI * k) * 1.1, from[2] + (to[2] - from[2]) * k];
      return <Book key={'th' + i} p={p} r={[k * 7, k * 3, k * 5]} cover={M.cover[i % 4]} page={M.page} />;
    });
    return (
      <group>
        <mesh>
          <sphereGeometry args={[300, 16, 12]} />
          <meshBasicMaterial map={skyTex([[0, '#010207'], [0.6, '#0a1020'], [1, '#1c1a26']])} side={THREE.BackSide} fog={false} />
        </mesh>
        <Stars soft={tex.soft} n={220} y0={0.08} opacity={0.95} />
        <fog attach="fog" args={['#0e0c10', 8, 60]} />
        <ambientLight intensity={0.22} color="#5a5a7a" />
        <directionalLight position={[-8, 24, 10]} color="#7a8cc0" intensity={0.4} />
        <Box p={[0, -0.05, -4]} s={[30, 0.1, 30]} m={M.plaza} />
        {/* the arcade at the back and the houses around */}
        {Array.from({length: 7}).map((_, i) => (
          <group key={'a' + i} position={[-7.5 + i * 2.5, 0, -9]}>
            <Arch p={[0, 0, 0]} w={2.0} h={3.6} d={0.5} t={0.25} m={M.washB} />
          </group>
        ))}
        <Box p={[0, 4.6, -9.25]} s={[19, 2.0, 0.5]} m={M.wash} />
        <Box p={[0, 2.5, -11]} s={[19, 5.6, 0.3]} m={M.wash} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box p={[side * 9.5, 3, -2]} s={[1, 6, 16]} m={M.wash} />
            <mesh material={M.roof} position={[side * 9.5, 6.4, -2]} rotation={[0, 0, side * 0.9]}>
              <boxGeometry args={[1.6, 0.15, 16]} />
            </mesh>
          </group>
        ))}
        <Box p={[2, 11, -22]} s={[5, 22, 5]} m={M.red} />
        {/* the pyre */}
        <group position={[0, 0, -3]}>
          {pileBooks.map((b, i) => (
            <Book key={i} p={b.p} r={b.r} cover={burn > 0.5 && i % 3 === 0 ? M.crowd : M.cover[b.c]} page={M.page} />
          ))}
          <Box p={[0, 0.03, 0]} s={[2.8, 0.06, 2.8]} m={M.darkWood} r={[0, 0.4, 0]} />
          {burn > 0.01 &&
            [[0, 0], [0.45, 0.3], [-0.5, 0.2], [0.2, -0.45], [-0.25, -0.35], [0.7, -0.2], [-0.75, -0.25]].map(([x, z], i) => (
              <Flame key={i} p={[x, 0.25 + (i === 0 ? 0.35 : 0), z]} size={(i === 0 ? 1.5 : 0.9) * burn} s={s} soft={tex.soft} seed={i * 7} light={i === 0 ? 90 * burn : 0} shadow={i === 0} reach={22} />
            ))}
        </group>
        {thrown}
        <Smoke p={[0, 0.6, -3]} s={s} soft={tex.soft} n={Math.round(48 * burn)} height={13} spread={1.2} color="#d89a70" opacity={0.75} embers={Math.round(90 * burn)} />
        {/* the crowd, kept back by the heat; the scholar under the arcade */}
        {(() => {
          const r = prng(12);
          return Array.from({length: 26}, (_, i) => {
            const a = Math.PI * (0.15 + 0.7 * (i / 25)) + (r() - 0.5) * 0.12;
            const rad = 4.6 + r() * 2.2;
            const x = Math.cos(a) * rad * 1.3, z = -3 - Math.sin(a) * rad * 0.9;
            if (x < -3.0 && z < -6) return null;
            return <Figure key={i} p={[x, 0, z]} rotY={Math.atan2(-x, -3 - z)} h={1.5 + r() * 0.25} m={M.crowd} child={r() < 0.15} />;
          });
        })()}
      </group>
    );
  }

  // ---------------------------------------------------------------- HIDE: board, cloth, false wall
  if (place === 'hide') {
    const lift = THREE.MathUtils.smoothstep(s, 47.4, 48.6);
    const panel = THREE.MathUtils.smoothstep(s, 51.2, 52.4);
    return (
      <group>
        <fog attach="fog" args={['#0a0806', 4, 14]} />
        <ambientLight intensity={0.3} color="#6a5a7a" />
        <Flame p={[-0.9, 0.12, -0.3]} size={0.08} s={s} soft={tex.soft} seed={3} light={14} reach={7} shadow />
        <pointLight position={[-0.6, 1.4, -1.4]} color="#ffb070" intensity={4} distance={4} decay={1.6} />
        <Box p={[-0.9, 0.05, -0.3]} s={[0.14, 0.1, 0.14]} m={M.clay} />
        {/* moonlight from a high slit */}
        <SpotTo p={[1.6, 3.0, 1.2]} at={[0.2, 0, -0.8]} color="#8ea0d8" intensity={26} angle={0.35} distance={10} shadow />
        {/* floor of planks; one board lifted, books in the cavity */}
        {Array.from({length: 12}).map((_, i) => {
          const x = -2.2 + i * 0.4;
          if (Math.abs(x - 0.2) < 0.01) return null;
          return <Box key={i} p={[x, -0.02, -0.5]} s={[0.38, 0.04, 4]} m={M.planks} />;
        })}
        <group position={[0.2, 0, -0.6]}>
          <Box p={[0, -0.25, 0]} s={[0.36, 0.02, 1.1]} m={M.void} cast={false} />
          <Box p={[-0.17, -0.14, 0]} s={[0.02, 0.24, 1.1]} m={M.darkWood} cast={false} />
          <Box p={[0.17, -0.14, 0]} s={[0.02, 0.24, 1.1]} m={M.darkWood} cast={false} />
          <Book p={[0, -0.13, -0.18]} cover={M.cover[0]} page={M.oldPage} />
          <Book p={[0.01, -0.08, 0.15]} r={[0, 0.2, 0]} cover={M.cover[2]} page={M.oldPage} />
          <group position={[0.2, 0, 0]} rotation={[0, 0, lift * 1.1]}>
            <Box p={[-0.19, -0.02, 0]} s={[0.38, 0.04, 1.1]} m={M.planks} />
          </group>
          <Box p={[0, -0.02, -0.8]} s={[0.38, 0.04, 0.5]} m={M.planks} />
          <Box p={[0, -0.02, 0.8]} s={[0.38, 0.04, 0.5]} m={M.planks} />
        </group>
        {/* walls */}
        <Box p={[0, 1.5, -2.5]} s={[5, 3, 0.2]} m={M.wash} />
        <Box p={[-2.4, 1.5, -0.5]} s={[0.2, 3, 4]} m={M.wash} />
        <Box p={[2.4, 1.5, -0.5]} s={[0.2, 3, 4]} m={M.wash} />
        {/* the pile of cloth with a book's corner under it */}
        <group position={[1.55, 0, -1.7]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Box key={i} p={[0.02 * (i % 2), 0.07 + i * 0.12, 0]} s={[0.7 - i * 0.04, 0.12, 0.5]} m={M.cloth[i % 4]} r={[0, (i % 3) * 0.08, 0]} />
          ))}
          <Book p={[0.32, 0.18, 0.12]} r={[0, 0.5, 0]} cover={M.cover[3]} page={M.oldPage} />
        </group>
        {/* the thin false wall: a panel swings open on books */}
        <group position={[-1.2, 0.9, -2.38]}>
          <Box p={[0, 0, -0.06]} s={[0.9, 1.0, 0.08]} m={M.void} cast={false} />
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[-0.3 + i * 0.13, -0.28 + 0.01 * i, -0.02]} material={M.cover[i % 4]}>
              <boxGeometry args={[0.07, 0.34, 0.16]} />
            </mesh>
          ))}
          <group position={[-0.45, 0, 0.0]} rotation={[0, -panel * 1.2, 0]}>
            <Box p={[0.45, 0, 0.0]} s={[0.9, 1.0, 0.05]} m={M.wash} />
          </group>
        </group>
      </group>
    );
  }

  // ---------------------------------------------------------------- CELLAR: one candle
  if (place === 'cellar') {
    return (
      <group>
        <fog attach="fog" args={['#070504', 3, 11]} />
        <ambientLight intensity={0.1} color="#5a4a6a" />
        {/* the vault */}
        <mesh material={M.cellar} position={[0, 1.6, -1.2]} rotation={[0, 0, Math.PI / 2]} receiveShadow>
          <cylinderGeometry args={[2.6, 2.6, 6, 28, 1, true, 0, Math.PI]} />
        </mesh>
        <Box p={[0, 1.3, -4.1]} s={[5.4, 3.4, 0.3]} m={M.cellar} />
        <Box p={[0, -0.05, -1.2]} s={[5.4, 0.1, 6]} m={M.cellarFloor} />
        {/* stairs up to a closed hatch, a crack of light */}
        {[0, 1, 2, 3, 4].map((i) => <Box key={i} p={[1.9, 0.12 + i * 0.24, -3.4 + i * 0.3]} s={[0.9, 0.24, 0.3]} m={M.cellar} />)}
        <Box p={[1.9, 2.55, -2.0]} s={[1.0, 0.08, 1.0]} m={M.darkPlanks} />
        <Shaft a={[1.9, 2.55, -2.05]} b={[1.7, 0.1, -2.3]} r0={0.01} r1={0.06} color="#7a8ac8" opacity={0.07} />
        {/* low table, open book, books, the candle */}
        <Box p={[0, 0.36, -1.1]} s={[1.0, 0.06, 0.6]} m={M.wood} />
        {[[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]].map(([x, z]) => <Box key={x + '' + z} p={[x, 0.17, -1.1 + z]} s={[0.06, 0.34, 0.06]} m={M.darkWood} />)}
        <group position={[-0.05, 0.4, -1.05]}>
          <mesh material={M.pageTex} rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.012, 0]} receiveShadow>
            <planeGeometry args={[0.2, 0.27]} />
          </mesh>
          <mesh material={M.pageTex} rotation={[-Math.PI / 2, 0, 0]} position={[-0.1, 0.012, 0]} receiveShadow>
            <planeGeometry args={[0.2, 0.27]} />
          </mesh>
          <Box p={[0, 0, 0]} s={[0.42, 0.02, 0.29]} m={M.cover[0]} />
        </group>
        <Book p={[0.36, 0.42, -1.25]} r={[0, 0.3, 0]} cover={M.cover[1]} page={M.oldPage} />
        <Book p={[0.36, 0.465, -1.25]} r={[0, 0.1, 0]} cover={M.cover[2]} page={M.oldPage} />
        <mesh material={M.candle} position={[0.32, 0.47, -0.95]} castShadow>
          <cylinderGeometry args={[0.025, 0.028, 0.14, 12]} />
        </mesh>
        <Box p={[0.32, 0.4, -0.95]} s={[0.1, 0.012, 0.1]} m={M.brass} />
        <Flame p={[0.32, 0.545, -0.95]} size={0.05} s={s} soft={tex.soft} seed={1} light={3.6} reach={7} shadow />
        {/* stools: scholar behind the table, children in front */}
        <Box p={[0, 0.23, -1.85]} s={[0.42, 0.46, 0.36]} m={M.darkWood} />
        <Box p={[-0.85, 0.15, -0.55]} s={[0.34, 0.3, 0.3]} m={M.darkWood} />
        <Box p={[0.85, 0.15, -0.55]} s={[0.34, 0.3, 0.3]} m={M.darkWood} />
        <Box p={[0.0, 0.14, -0.25]} s={[0.34, 0.28, 0.3]} m={M.darkWood} />
        {/* jars and a shelf of hidden books */}
        <Box p={[-2.2, 1.2, -2.4]} s={[0.4, 0.04, 1.6]} m={M.darkWood} />
        {Array.from({length: 9}).map((_, i) => (
          <mesh key={i} position={[-2.2, 1.35, -3.1 + i * 0.17]} material={M.cover[i % 4]}>
            <boxGeometry args={[0.24, 0.3, 0.06]} />
          </mesh>
        ))}
        {[[-2.0, -0.2], [-2.2, 0.3], [2.1, 0.4]].map(([x, z], i) => (
          <mesh key={'j' + i} material={M.clay} position={[x, 0.3, z]} castShadow>
            <sphereGeometry args={[0.26, 12, 10]} />
          </mesh>
        ))}
        <Dust s={s} soft={tex.soft} box={[[-0.6, 0.4, -1.6], [0.8, 1.6, -0.4]]} n={30} color="#ffc890" opacity={0.35} />
      </group>
    );
  }

  // ---------------------------------------------------------------- KITCHEN: before dawn
  if (place === 'kitchen') {
    const door = 1 - THREE.MathUtils.smoothstep(s, 76.0, 77.6);
    const slide = THREE.MathUtils.smoothstep(s, 80.6, 82.4);
    return (
      <group>
        <fog attach="fog" args={['#0c0f18', 4, 14]} />
        <ambientLight intensity={0.22} color="#6a7aa8" />
        {/* blue first light through the window and the opening door */}
        <SpotTo p={[2.6, 2.2, -3.2]} at={[0.4, 0.8, -0.6]} color="#7f98d8" intensity={22} angle={0.45} distance={9} shadow />
        <Shaft a={[2.2, 1.9, -2.95]} b={[0.6, 0.0, -0.6]} r0={0.18} r1={0.55} color="#6f88c8" opacity={0.06} />
        <Box p={[0, 1.4, -3.0]} s={[6, 2.8, 0.2]} m={M.wash} />
        <Box p={[-3, 1.4, -0.5]} s={[0.2, 2.8, 5]} m={M.wash} />
        <Box p={[0, -0.05, -0.5]} s={[6, 0.1, 5]} m={M.cellarFloor} />
        {/* window with lattice */}
        <mesh position={[2.2, 1.9, -2.89]}>
          <planeGeometry args={[0.7, 0.8]} />
          <meshBasicMaterial color="#7a8ed0" toneMapped={false} />
        </mesh>
        {[-0.2, 0.0, 0.2].map((dx) => <Box key={dx} p={[2.2 + dx, 1.9, -2.87]} s={[0.03, 0.8, 0.03]} m={M.darkWood} cast={false} />)}
        {/* the door (hinged on the left) */}
        <group position={[-1.6, 0, -2.88]}>
          <mesh position={[0.5, 1.1, -0.02]}>
            <planeGeometry args={[1.0, 2.2]} />
            <meshBasicMaterial color="#56689a" toneMapped={false} />
          </mesh>
          <group rotation={[0, door * 1.3, 0]}>
            <Box p={[0.5, 1.1, 0.03]} s={[1.0, 2.2, 0.07]} m={M.darkPlanks} />
            <Box p={[0.88, 1.05, 0.08]} s={[0.05, 0.05, 0.05]} m={M.iron} />
          </group>
        </group>
        {/* clay oven with embers, shelf, hanging pot */}
        <mesh material={M.clay} position={[-2.3, 0.5, -2.3]} castShadow receiveShadow>
          <sphereGeometry args={[0.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <Box p={[-2.3, 0.25, -2.3]} s={[1.3, 0.5, 1.3]} m={M.clay} />
        <pointLight position={[-2.0, 0.5, -1.7]} color="#ff6a2a" intensity={1.4} distance={2.5} decay={1.6} />
        <Box p={[0.9, 1.75, -2.85]} s={[1.4, 0.04, 0.25]} m={M.darkWood} />
        {[0.4, 0.7, 1.0, 1.3].map((x, i) => (
          <mesh key={i} material={M.clay} position={[x, 1.88, -2.85]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.22 + (i % 2) * 0.08, 12]} />
          </mesh>
        ))}
        {/* table with bread; the mushaf slides under the loaves */}
        <Box p={[0.4, 0.74, -0.9]} s={[1.3, 0.06, 0.75]} m={M.wood} />
        {[[-0.18, -0.3], [0.98, -0.3], [-0.18, 0.3], [0.98, 0.3]].map(([x, z]) => <Box key={x + '' + z} p={[x, 0.36, -0.9 + z]} s={[0.07, 0.72, 0.07]} m={M.darkWood} />)}
        <group position={[0.55, 0.77, -0.95]}>
          <Book p={[0.32 - slide * 0.3, 0.02, 0.02]} w={0.12} h={0.16} t={0.03} cover={M.cover[1]} page={M.page} />
          {[[0, 0, 0], [0.14, 0.02, 0.08], [-0.12, 0.02, 0.06], [0.03, 0.09, 0.03], [0.02, 0.05, -0.12]].map(([x, y, z], i) => (
            <mesh key={i} material={M.bread} position={[x, 0.06 + y, z]} scale={[1, 0.55, 1]} castShadow>
              <sphereGeometry args={[0.1, 14, 10]} />
            </mesh>
          ))}
        </group>
        <Box p={[0.4, 0.75, -0.55]} s={[0.12, 0.0, 0.12]} m={M.clay} />
        <pointLight position={[0.5, 1.45, -0.9]} color="#ffc890" intensity={1.3} distance={2.5} decay={1.6} />
        <Flame p={[-0.05, 0.86, -0.75]} size={0.045} s={s} soft={tex.soft} seed={5} light={2.6} reach={5} shadow />
        <Box p={[-0.05, 0.78, -0.75]} s={[0.1, 0.06, 0.1]} m={M.clay} />
        {/* the child's stool */}
        <Box p={[1.92, 0.15, -0.62]} s={[0.3, 0.3, 0.32]} m={M.darkWood} />
      </group>
    );
  }

  // ---------------------------------------------------------------- ATTIC: decades later
  if (place === 'attic') {
    const lid = THREE.MathUtils.smoothstep(s, 90.6, 91.8);
    return (
      <group>
        <fog attach="fog" args={['#1a120c', 4, 14]} />
        <ambientLight intensity={0.38} color="#a08870" />
        <SpotTo p={[-2.6, 2.8, -1.4]} at={[0.2, 0.3, -0.6]} color="#ffd29a" intensity={30} angle={0.42} distance={10} shadow />
        <SpotTo p={[-2.3, 2.3, -0.4]} at={[-1.2, 0.8, 0.6]} color="#ffd29a" intensity={22} angle={0.35} distance={6} />
        <pointLight position={[1.4, 1.7, 1.9]} color="#ffdcaa" intensity={2.2} distance={3} decay={1.6} />
        <Shaft a={[-2.35, 2.2, -1.3]} b={[0.3, 0.0, -0.5]} r0={0.18} r1={0.6} color="#ffd49a" opacity={0.07} />
        <Box p={[0, -0.05, -0.5]} s={[6, 0.1, 5]} m={M.planks} />
        <Box p={[0, 1.3, -2.9]} s={[6, 2.6, 0.2]} m={M.wash} />
        <Box p={[-2.5, 1.3, -0.5]} s={[0.2, 2.6, 5]} m={M.wash} />
        <mesh position={[-2.39, 2.2, -1.3]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.6, 0.6]} />
          <meshBasicMaterial color="#fff0d0" toneMapped={false} />
        </mesh>
        {/* sloping roof beams */}
        {[-2, -1, 0, 1, 2].map((x) => <Box key={x} p={[x, 2.75, -0.8]} s={[0.12, 0.14, 5]} m={M.darkWood} r={[0.32, 0, 0]} />)}
        <Box p={[0, 2.95, -2.6]} s={[6, 0.16, 0.16]} m={M.darkWood} />
        {/* the chest */}
        <group position={[0.3, 0, -1.6]}>
          <Box p={[0, 0.25, 0]} s={[0.9, 0.5, 0.5]} m={M.wood} />
          {[-0.36, 0.36].map((x) => <Box key={x} p={[x, 0.25, 0.26]} s={[0.05, 0.5, 0.02]} m={M.iron} cast={false} />)}
          <group position={[0, 0.5, -0.25]} rotation={[-lid * 1.7, 0, 0]}>
            <Box p={[0, 0.03, 0.25]} s={[0.92, 0.06, 0.52]} m={M.wood} />
          </group>
          <Box p={[0, 0.44, 0]} s={[0.8, 0.06, 0.42]} m={M.cloth[1]} />
          <Book p={[0.1, 0.49, 0.02]} r={[0, 0.25, 0]} cover={M.cover[3]} page={M.oldPage} />
        </group>
        {/* bench under the window */}
        <Box p={[-1.75, 0.24, -1.1]} s={[0.5, 0.48, 1.3]} m={M.darkWood} />
        {/* the reading stand by the window: the open book in the closing */}
        <group position={[-1.2, 0, 0.6]}>
          <Box p={[0, 0.4, 0]} s={[0.5, 0.8, 0.4]} m={M.darkWood} />
          <mesh material={M.pageTex} position={[0.105, 0.815, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.2, 0.27]} />
          </mesh>
          <mesh material={M.pageTex} position={[-0.105, 0.815, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.2, 0.27]} />
          </mesh>
        </group>
        {/* the page close-up (only seen in its insert) */}
        <mesh material={M.pageTex} position={[1.6, 1.0, 1.2]} rotation={[-0.25, 0, 0]}>
          <planeGeometry args={[0.6, 0.82]} />
        </mesh>
        <Dust s={s} soft={tex.soft} box={[[-2.2, 0.2, -1.4], [0.4, 2.2, -0.2]]} n={70} color="#ffe2b0" opacity={0.6} />
        {[[1.8, -2.4], [2.2, -1.9], [-2.1, -2.5]].map(([x, z], i) => (
          <Box key={'s' + i} p={[x, 0.2, z]} s={[0.5, 0.4, 0.4]} m={M.cloth[(i + 1) % 4]} r={[0, i, 0]} />
        ))}
      </group>
    );
  }

  // ---------------------------------------------------------------- EXODUS 1609 / SEA closing
  const sea = place === 'sea';
  const walkers = (() => {
    const r = prng(66);
    return Array.from({length: 22}, (_, i) => ({x: (r() - 0.5) * 2.8, z0: -6 - i * 1.6 - r() * 0.8, h: 1.45 + r() * 0.3, child: r() < 0.25, bundle: r() < 0.7, ph: r() * 9}));
  })();
  return (
    <group>
      <Sky2 zen={sea ? '#4a5a8a' : '#3a4878'} mid={sea ? '#c88a7a' : '#a8707a'} hor={sea ? '#f0b890' : '#e8a888'} sunDir={[0.75, sea ? 0.07 : 0.04, -1]} sunColor="#ffd0a0" sunDisc={0.6} sunGlow={0.45} line={0.3} radius={700} />
      <fog attach="fog" args={[sea ? '#d8a890' : '#b08890', 30, 220]} />
      <ambientLight intensity={0.55} color="#c8a8b0" />
      <hemisphereLight args={['#ffd0a8', '#3a3040', 0.6]} />
      <directionalLight position={[45, 10, -60]} color="#ffc890" intensity={2.4} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={20} shadow-camera-bottom={-30} shadow-camera-far={120} shadow-bias={-0.0008} />
      <mesh material={M.sea} position={[0, -0.6, -165]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[800, 400]} />
      </mesh>
      {/* sun glitter on the water */}
      {Array.from({length: 60}).map((_, i) => {
        const r = (i * 9301 + 49297) % 233280 / 233280;
        const z = -40 - r * 260, x = 0.15 * -z * 0.18 + (((i * 7) % 11) - 5) * (-z * 0.01);
        return (
          <sprite key={i} position={[x * 0.2 + 6, -0.55, z]} scale={[1.6 + r * 3, 0.12, 1]}>
            <spriteMaterial map={tex.soft} color="#ffe0a8" transparent opacity={0.18 + 0.14 * Math.sin(s * 3 + i)} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        );
      })}
      <Ridge z={-300} x={-180} width={400} base={30} height={26} color="#8a7a92" seed={21} />
      {/* ships waiting off the coast */}
      {[[-20, -90, 1], [8, -120, 0.8], [30, -100, 0.9], [-45, -140, 0.7]].map(([x, z, k], i) => (
        <group key={i} position={[x, -0.6, z]} scale={[k * 3, k * 3, k * 3]} rotation={[0, 0.3 * i, 0]}>
          <Box p={[0, 0.6, 0]} s={[1.2, 0.8, 4]} m={M.hull} />
          <Box p={[0, 1.2, 1.6]} s={[1.0, 0.6, 0.8]} m={M.hull} />
          {[-0.8, 0.6].map((zz) => (
            <group key={zz}>
              <Box p={[0, 3.0, zz]} s={[0.08, 4.4, 0.08]} m={M.hull} />
              <mesh material={M.sail} position={[0, 3.2, zz]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[1.6, 2.2]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {!sea && (
        <>
          {/* the coast: earth and a pale road down to the harbour, the sea beyond */}
          <mesh material={M.hill} position={[0, -0.03, -20]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[120, 60]} />
          </mesh>
          <mesh material={M.sand} position={[0, -0.01, -20]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[6, 60]} />
          </mesh>
          {[[-5, -8], [-7, -18], [-6, -30], [-9, -12], [6, -14], [8, -26]].map(([x, z], i) => (
            <group key={'o' + i} position={[x, 0, z]}>
              <Box p={[0, 0.6, 0]} s={[0.18, 1.2, 0.18]} m={M.darkWood} />
              <mesh material={M.olive} position={[0, 1.6, 0]} castShadow>
                <sphereGeometry args={[1.0, 10, 8]} />
              </mesh>
            </group>
          ))}
          {walkers.map((w, i) => (
            <Figure key={i} p={[w.x, 0, w.z0 - Math.max(0, s - 107.6) * 0.55]} rotY={Math.PI} h={w.child ? 1.1 : w.h} m={M.crowdLit} walk={s + w.ph} bundle={w.bundle ? M.bundle : undefined} child={w.child} />
          ))}
        </>
      )}
    </group>
  );
};
