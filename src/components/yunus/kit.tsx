import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';

/** shared bits for the "Nabi Yunus" sets: primitives, materials, canvas textures */
export type V3 = [number, number, number];
export const PI = Math.PI;
export {canvasTex, prng};

export const Box: React.FC<{p: V3; s: V3; m: THREE.Material; r?: V3; cast?: boolean; recv?: boolean}> = ({p, s, m, r = [0, 0, 0], cast = true, recv = true}) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow={recv}>
    <boxGeometry args={s} />
  </mesh>
);
export const Cyl: React.FC<{p: V3; r0: number; r1: number; h: number; m: THREE.Material; seg?: number; cast?: boolean; r?: V3}> = ({p, r0, r1, h, m, seg = 16, cast = true, r = [0, 0, 0]}) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow>
    <cylinderGeometry args={[r0, r1, h, seg]} />
  </mesh>
);
export const Plane: React.FC<{p: V3; s: [number, number]; m: THREE.Material; r?: V3; recv?: boolean}> = ({p, s, m, r = [-PI / 2, 0, 0], recv = true}) => (
  <mesh position={p} rotation={r} material={m} receiveShadow={recv}>
    <planeGeometry args={s} />
  </mesh>
);
export const Ball: React.FC<{p: V3; r: number; m: THREE.Material; s?: V3; cast?: boolean}> = ({p, r, m, s = [1, 1, 1], cast = true}) => (
  <mesh position={p} scale={s} material={m} castShadow={cast} receiveShadow>
    <sphereGeometry args={[r, 20, 14]} />
  </mesh>
);

export const tex2 = (t: THREE.Texture, x: number, y: number) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};
export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.9, metalness: 0, ...o});

/** sun-baked mud brick: courses of bricks under a worn plaster skin */
export const mudTex = (base: string, seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    // plaster blotches
    for (let i = 0; i < 260; i++) {
      const x = r() * 512, y = r() * 512, rr = 10 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      const c = r() < 0.5 ? '255,240,215' : '90,60,35';
      gr.addColorStop(0, `rgba(${c},${0.05 + r() * 0.08})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // bricks showing through where the plaster fell
    for (let i = 0; i < 26; i++) {
      const cx = r() * 512, cy = r() * 512, w = 40 + r() * 120, h = 20 + r() * 60;
      for (let y = cy - h / 2; y < cy + h / 2; y += 16) {
        const off = (Math.floor(y / 16) % 2) * 18;
        for (let x = cx - w / 2 + off; x < cx + w / 2; x += 36) {
          g.fillStyle = `rgba(120,80,50,${0.12 + r() * 0.12})`;
          g.fillRect(x, y, 33, 13);
        }
      }
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '70,45,25' : '255,245,225'},${r() * 0.08})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    // rain streaks down the wall
    for (let i = 0; i < 40; i++) {
      const x = r() * 512;
      const gr = g.createLinearGradient(0, 0, 0, 512);
      gr.addColorStop(0, 'rgba(80,55,35,0.10)');
      gr.addColorStop(1, 'rgba(80,55,35,0)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 2 + r() * 5, 120 + r() * 300);
    }
  });

/** sand / desert ground with ripples and pebbles */
export const sandTex = (base: string, seed: number, ripples = true) =>
  canvasTex(1024, 1024, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 200; i++) {
      const x = r() * 1024, y = r() * 1024, rr = 40 + r() * 160;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      const c = r() < 0.5 ? '255,235,200' : '120,85,50';
      gr.addColorStop(0, `rgba(${c},${0.04 + r() * 0.06})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    if (ripples)
      for (let y = 0; y < 1024; y += 9) {
        g.strokeStyle = `rgba(${r() < 0.5 ? '110,80,45' : '255,240,210'},${0.05 + r() * 0.06})`;
        g.lineWidth = 2;
        g.beginPath();
        for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + y * 0.3) * 4);
        g.stroke();
      }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '80,55,30' : '255,250,235'},${r() * 0.18})`;
      const s = r() < 0.97 ? 1.5 : 4;
      g.fillRect(r() * 1024, r() * 1024, s, s);
    }
  });

/** ship planks */
export const plankTex = (base: string, seed: number, n = 16) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const h = 512 / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,230,200'},${0.03 + r() * 0.08})`;
      g.fillRect(0, i * h, 512, h);
      for (let k = 0; k < 30; k++) {
        g.fillStyle = `rgba(40,25,10,${r() * 0.12})`;
        g.fillRect(r() * 512, i * h + r() * h, 30 + r() * 120, 1);
      }
      g.fillStyle = 'rgba(25,15,8,0.55)';
      g.fillRect(0, i * h, 512, 2);
      const x = r() * 512;
      g.fillRect(x, i * h, 2, h);
      g.fillStyle = 'rgba(30,20,10,0.5)';
      g.beginPath();
      g.arc(x + 8, i * h + h / 2, 1.6, 0, PI * 2);
      g.fill();
    }
  });

/** the square sail: cloth with a broad stripe, sun-faded, patched */
export const sailTex = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(77);
    g.fillStyle = '#e8dcc0';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#9a3a2a';
    g.fillRect(0, 200, 512, 110);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, 200, 512, 8);
    for (let x = 0; x < 512; x += 64) {
      g.fillStyle = 'rgba(80,60,40,0.18)';
      g.fillRect(x, 0, 2, 512);
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(150,120,80,0.25)';
      g.fillRect(r() * 450, r() * 450, 30 + r() * 40, 30 + r() * 40);
    }
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '90,70,50' : '255,255,240'},${r() * 0.08})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

/** woven reed / palm mat */
export const reedTex = (base: string) =>
  canvasTex(256, 256, (g) => {
    const r = prng(5);
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8)
      for (let x = 0; x < 256; x += 16) {
        g.fillStyle = `rgba(${(x + y) % 32 ? '60,40,15' : '255,235,190'},${0.1 + r() * 0.12})`;
        g.fillRect(x + ((y / 8) % 2) * 8, y, 14, 7);
      }
  });

/** a soft radial sprite */
export const spriteTex = (inner = 1, mid = 0.4) =>
  canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(255,255,255,${inner})`);
    gr.addColorStop(0.35, `rgba(255,255,255,${mid})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });

/** a vertical beam texture (god rays): bright core fading to the sides and to the far end */
export const beamTex = () =>
  canvasTex(128, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 512);
    g.globalCompositeOperation = 'destination-in';
    const v = g.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, 'rgba(0,0,0,1)');
    v.addColorStop(0.6, 'rgba(0,0,0,0.5)');
    v.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 512);
  });

/** god rays: a fan of additive quads hanging from a point, swaying slowly */
export const Rays: React.FC<{p: V3; n: number; len: number; width: number; spread: number; color: string; opacity: number; t: number; tilt?: V3; seed?: number}> = ({
  p, n, len, width, spread, color, opacity, t, tilt = [0, 0, 0], seed = 1,
}) => {
  const tex = useMemo(() => beamTex(), []);
  const rr = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: n}, () => ({a: (r() - 0.5) * spread, b: (r() - 0.5) * spread, w: width * (0.5 + r()), o: 0.4 + r() * 0.6, ph: r() * 10}));
  }, [n, spread, width, seed]);
  if (opacity <= 0.001) return null;
  return (
    <group position={p} rotation={tilt}>
      {rr.map((q, i) => (
        <group key={i} rotation={[q.a + Math.sin(t * 0.2 + q.ph) * 0.02, i * 0.7, q.b]}>
          <mesh position={[0, -len / 2, 0]} renderOrder={8}>
            <planeGeometry args={[q.w, len]} />
            <meshBasicMaterial map={tex} color={color} transparent opacity={opacity * q.o * (0.75 + 0.25 * Math.sin(t * 0.5 + q.ph))} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** drifting motes (dust in light, marine snow, sparks): points around a center that wrap inside a box */
export const Motes: React.FC<{c: V3; size: V3; n: number; color: string; opacity: number; px: number; t: number; drift: V3; seed?: number; additive?: boolean}> = ({
  c, size, n, color, opacity, px, t, drift, seed = 3, additive = true,
}) => {
  const tex = useMemo(() => spriteTex(1, 0.5), []);
  const base = useMemo(() => {
    const r = prng(seed);
    return Float32Array.from({length: n * 4}, () => r());
  }, [n, seed]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
  const pos = geo.attributes.position.array as Float32Array;
  for (let i = 0; i < n; i++) {
    const w = (v: number) => ((v % 1) + 1) % 1 - 0.5;
    const ph = base[i * 4 + 3] * 6.28;
    pos[i * 3] = c[0] + w(base[i * 4] + (drift[0] * t) / size[0] + Math.sin(t * 0.3 + ph) * 0.01) * size[0];
    pos[i * 3 + 1] = c[1] + w(base[i * 4 + 1] + (drift[1] * t) / size[1]) * size[1];
    pos[i * 3 + 2] = c[2] + w(base[i * 4 + 2] + (drift[2] * t) / size[2] + Math.cos(t * 0.27 + ph) * 0.01) * size[2];
  }
  geo.attributes.position.needsUpdate = true;
  if (opacity <= 0.001) return null;
  return (
    <points geometry={geo} frustumCulled={false} renderOrder={9}>
      <pointsMaterial map={tex} color={color} size={px} sizeAttenuation transparent opacity={opacity} depthWrite={false} blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending} fog={false} toneMapped={false} />
    </points>
  );
};

/** a palm: curved trunk of rings and a crown of drooping fronds */
export const Palm: React.FC<{p: V3; h: number; m: THREE.Material; trunk: THREE.Material; t: number; lean?: number; seed?: number}> = ({p, h, m, trunk, t, lean = 0.1, seed = 1}) => {
  const fr = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: 11}, (_, i) => ({a: (i / 11) * PI * 2 + r() * 0.3, d: 0.5 + r() * 0.5, l: 2.6 + r() * 1.2}));
  }, [seed]);
  const frond = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.7, 1, 1, 8);
    const pa = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i) + 0.5;
      pa.setX(i, pa.getX(i) * Math.sin(y * PI) * 1.1);
      pa.setZ(i, -y * y * 0.9);
      pa.setY(i, y);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const segs = 9;
  const pts: V3[] = Array.from({length: segs + 1}, (_, i) => {
    const u = i / segs;
    return [Math.sin(lean) * h * u * u, h * u, 0];
  });
  const top = pts[segs];
  return (
    <group position={p}>
      {pts.slice(0, -1).map((q, i) => {
        const n = pts[i + 1];
        const len = Math.hypot(n[0] - q[0], n[1] - q[1]);
        const ang = Math.atan2(n[0] - q[0], n[1] - q[1]);
        return (
          <mesh key={i} material={trunk} position={[(q[0] + n[0]) / 2, (q[1] + n[1]) / 2, 0]} rotation={[0, 0, -ang]} castShadow>
            <cylinderGeometry args={[0.16 - i * 0.008, 0.2 - i * 0.008, len * 1.04, 8]} />
          </mesh>
        );
      })}
      <group position={top}>
        {fr.map((q, i) => (
          <group key={i} rotation={[0, q.a, 0]}>
            <mesh geometry={frond} material={m} rotation={[-0.4 - q.d * 0.8 + Math.sin(t * 1.1 + i) * 0.04, 0, 0]} scale={[1, q.l, q.l]} castShadow />
          </group>
        ))}
      </group>
    </group>
  );
};
