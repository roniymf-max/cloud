import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';
import {Box, V3} from '../r10/common';
import {OUTLINE_MAT} from '../toon';

const rnd = prng;

// ---------------------------------------------------------------------------
// Rain: falling streaks (instanced crossed quads). time = world time (freezes)
// ---------------------------------------------------------------------------
export const Rain: React.FC<{t: number; box: [V3, V3]; n?: number; amount?: number; color?: string; len?: number; speed?: number; seed?: number; opacity?: number}> = ({
  t, box, n = 1400, amount = 1, color = '#b9cdf0', len = 0.42, speed = 9, seed = 3, opacity = 0.42,
}) => {
  const data = useMemo(() => {
    const r = rnd(seed);
    const geo = new THREE.PlaneGeometry(0.006, 1, 1, 1);
    const geo2 = geo.clone().rotateY(Math.PI / 2);
    const merged = new THREE.BufferGeometry();
    const pos = new Float32Array([...(geo.attributes.position.array as Float32Array), ...(geo2.attributes.position.array as Float32Array)]);
    const uv = new Float32Array([...(geo.attributes.uv.array as Float32Array), ...(geo2.attributes.uv.array as Float32Array)]);
    const idx = [...Array.from(geo.index!.array), ...Array.from(geo2.index!.array).map((i) => i + 4)];
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setIndex(idx);
    const tex = canvasTex(8, 64, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.7, 'rgba(255,255,255,0.8)');
      gr.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 8, 64);
    });
    const mat = new THREE.MeshBasicMaterial({map: tex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: true});
    const im = new THREE.InstancedMesh(merged, mat, n);
    im.frustumCulled = false;
    const base = Array.from({length: n}, () => [r(), r(), r(), 0.7 + r() * 0.6]);
    return {im, base, mat};
  }, [n, seed, color, opacity]);
  const [a, b] = box;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const H = b[1] - a[1];
  const shown = Math.round(n * Math.max(0, Math.min(1, amount)));
  data.base.forEach(([x, y, z, sp], i) => {
    const yy = a[1] + ((((y * H - t * speed * sp) % H) + H) % H);
    p.set(a[0] + x * (b[0] - a[0]), yy, a[2] + z * (b[2] - a[2]));
    sc.set(1, i < shown ? len * sp : 0.0001, 1);
    m.compose(p, q, sc);
    data.im.setMatrixAt(i, m);
  });
  data.im.instanceMatrix.needsUpdate = true;
  return <primitive object={data.im} />;
};

// ---------------------------------------------------------------------------
// Droplets on glass (alpha texture) and the projected rain-shadow pattern
// ---------------------------------------------------------------------------
export const dropletTexture = (seed = 5, w = 512, h = 512, n = 520) =>
  canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    const r = rnd(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 1.5 + r() * r() * 7;
      const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(0.5, 'rgba(210,225,255,0.35)');
      gr.addColorStop(1, 'rgba(160,180,220,0.05)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, rad, rad * 1.15, 0, 0, Math.PI * 2);
      g.fill();
    }
    // a few trails
    g.strokeStyle = 'rgba(220,232,255,0.28)';
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y0 = r() * h * 0.6;
      g.lineWidth = 1.5 + r() * 2.5;
      g.beginPath();
      g.moveTo(x, y0);
      let xx = x;
      for (let y = y0; y < y0 + 60 + r() * 220; y += 12) {
        xx += (r() - 0.5) * 3;
        g.lineTo(xx, y);
      }
      g.stroke();
    }
  });

/** grey pattern for the light projected through a rainy window (white = light) */
export const rainShadowTexture = () => {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 512);
    const r = rnd(21);
    for (let i = 0; i < 700; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 2 + r() * r() * 9;
      g.fillStyle = `rgba(30,40,70,${0.25 + r() * 0.4})`;
      g.beginPath();
      g.ellipse(x, y, rad, rad * 1.2, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(30,40,70,0.35)';
    for (let i = 0; i < 40; i++) {
      const x = r() * 512;
      g.lineWidth = 2 + r() * 3;
      g.beginPath();
      g.moveTo(x, r() * 300);
      g.lineTo(x + (r() - 0.5) * 8, 512);
      g.stroke();
    }
    // window frame: a mullion and a transom in shadow
    g.fillStyle = 'rgba(0,0,0,0.92)';
    g.fillRect(0, 0, 512, 22);
    g.fillRect(0, 490, 512, 22);
    g.fillRect(0, 0, 22, 512);
    g.fillRect(490, 0, 22, 512);
    g.fillRect(250, 0, 14, 512);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
};

// ---------------------------------------------------------------------------
// The kos facade seen from outside (our window cut out with alpha)
// bays 4 m wide (aligned at x = -2 + 4k), floors 3 m high (our floor y = 0..3)
// ---------------------------------------------------------------------------
export const facadeTextures = (cutOurs: boolean, seed = 9) => {
  const BAYS = 7;
  const FLOORS = 7;
  const PX = 160; // px per bay
  const PY = 120; // px per floor (3 m)
  const W = BAYS * PX;
  const H = FLOORS * PY;
  const r = rnd(seed);
  const lit: {x: number; y: number; w: number; h: number; kind: number}[] = [];
  const map = canvasTex(W, H, (g) => {
    g.fillStyle = '#7c7f86';
    g.fillRect(0, 0, W, H);
    // stains and rain streaks on the paint
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '30,34,40' : '160,160,155'},${r() * 0.08})`;
      g.fillRect(r() * W, r() * H, 2 + r() * 10, 6 + r() * 60);
    }
    for (let fl = 0; fl < FLOORS; fl++) {
      const y0 = H - (fl + 1) * PY;
      g.fillStyle = '#5d6068';
      g.fillRect(0, y0 + PY - 8, W, 8); // slab line
      for (let b = 0; b < BAYS; b++) {
        const x0 = b * PX;
        // window: 2 m wide (0.4 .. 2.4 m from the bay's left), sill 0.95 .. 2.3 m
        const wx = x0 + (0.4 / 4) * PX;
        const ww = (2.0 / 4) * PX;
        const wy = y0 + PY - (2.3 / 3) * PY;
        const wh = (1.35 / 3) * PY;
        const ours = fl === 3 && b === 3;
        g.fillStyle = '#3a3c42';
        g.fillRect(wx - 3, wy - 3, ww + 6, wh + 8);
        if (ours && cutOurs) {
          g.clearRect(wx, wy, ww, wh);
          continue;
        }
        const kind = r() < 0.32 ? (r() < 0.25 ? 2 : 1) : 0;
        g.fillStyle = kind === 1 ? '#e8b878' : kind === 2 ? '#6f8fd0' : '#151820';
        g.fillRect(wx, wy, ww, wh);
        if (kind) {
          lit.push({x: wx, y: wy, w: ww, h: wh, kind});
          // curtains
          g.fillStyle = kind === 1 ? 'rgba(120,70,40,0.55)' : 'rgba(30,40,80,0.5)';
          g.fillRect(wx, wy, ww * (0.2 + r() * 0.25), wh);
          g.fillRect(wx + ww * (0.7 + r() * 0.1), wy, ww * 0.3, wh);
        }
        g.fillStyle = '#2a2c30';
        g.fillRect(wx + ww / 2 - 1, wy, 3, wh);
        // AC unit under some windows
        if (r() < 0.35) {
          g.fillStyle = '#c9cac6';
          g.fillRect(wx + ww + 6, wy + wh * 0.55, 22, 16);
        }
      }
    }
    // a drain pipe
    g.fillStyle = '#4a4c50';
    g.fillRect(PX * 3 - 6, 0, 5, H);
  });
  const emissive = canvasTex(W, H, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    for (const l of lit) {
      g.fillStyle = l.kind === 1 ? '#ffc98a' : '#7ea2ff';
      g.fillRect(l.x, l.y, l.w, l.h);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(l.x, l.y, l.w * 0.3, l.h);
    }
  });
  return {map, emissive, size: [BAYS * 4, FLOORS * 3] as [number, number]};
};

// ---------------------------------------------------------------------------
// City at night (instanced blocks with lit windows; many glow blue like screens)
// ---------------------------------------------------------------------------
export const NightCity: React.FC<{glow: number; groundY?: number}> = ({glow, groundY = -9}) => {
  const data = useMemo(() => {
    const winTex = (lit: boolean, seed: number) =>
      canvasTex(256, 512, (g) => {
        const r = rnd(seed);
        g.fillStyle = lit ? '#000000' : '#5a6070';
        g.fillRect(0, 0, 256, 512);
        for (let y = 6; y < 512; y += 16)
          for (let x = 6; x < 256; x += 16) {
            if (lit) {
              const v = r();
              g.fillStyle = v < 0.1 ? `rgba(255,${200 + Math.floor(r() * 40)},${130 + Math.floor(r() * 60)},1)` : v < 0.16 ? '#8fb0ff' : '#000';
            } else g.fillStyle = r() < 0.5 ? '#2a3040' : '#222838';
            g.fillRect(x, y, 10, 9);
          }
      });
    const r = rnd(77);
    const mats = [0, 1, 2].map((k) => {
      const map = winTex(false, 30 + k);
      const em = winTex(true, 40 + k);
      [map, em].forEach((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(2 + k, 4 + k);
      });
      return new THREE.MeshStandardMaterial({map, emissiveMap: em, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1, roughness: 0.8, color: '#3a4256'});
    });
    const list = mats.map(() => [] as THREE.Matrix4[]);
    for (let i = 0; i < 520; i++) {
      const x = (r() - 0.5) * 300;
      const z = -22 - r() * 230;
      const w = 6 + r() * 12;
      const d = 6 + r() * 12;
      const dist = Math.hypot(x, z);
      const h = Math.min(dist < 50 ? 18 : dist < 110 ? 40 : 90, 8 + r() * r() * 90);
      list[i % 3].push(new THREE.Matrix4().compose(new THREE.Vector3(x, groundY + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
    }
    const meshes = mats.map((mat, k) => {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list[k].length);
      list[k].forEach((m, i) => im.setMatrixAt(i, m));
      im.frustumCulled = false;
      return im;
    });
    // street lights (glow points)
    const n = 700;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(r() * 14);
      const along = r();
      if (r() < 0.5) {
        pos.set([(along - 0.5) * 300, groundY + 0.6, -24 - row * 16], i * 3);
      } else pos.set([-150 + row * 22, groundY + 0.6, -22 - along * 230], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sprite = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const pm = new THREE.PointsMaterial({size: 10, sizeAttenuation: false, map: sprite, color: '#ffb366', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
    const pts = new THREE.Points(geo, pm);
    pts.frustumCulled = false;
    return {mats, meshes, pts};
  }, [groundY]);
  data.mats.forEach((m) => (m.emissiveIntensity = glow));
  return (
    <>
      {data.meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <primitive object={data.pts} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY, -130]}>
        <planeGeometry args={[700, 400]} />
        <meshStandardMaterial color="#14161c" roughness={0.6} metalness={0.3} />
      </mesh>
    </>
  );
};

// ---------------------------------------------------------------------------
// Standing fan (oscillating head, spinning blades)
// ---------------------------------------------------------------------------
export const Fan: React.FC<{p: V3; rotY: number; t: number}> = ({p, rotY, t}) => {
  const osc = Math.sin(t * 0.5) * 0.6;
  const spin = t * 28;
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.19, 0.04, 28]} />
        <meshStandardMaterial color="#e8e6e0" roughness={0.5} />
      </mesh>
      <Box p={[0, 0.55, 0]} s={[0.035, 1.05, 0.035]} c="#d8d6d0" metal={0.3} rough={0.4} />
      <group position={[0, 1.12, 0]} rotation={[0, osc, 0]}>
        <Box p={[0, 0, -0.08]} s={[0.12, 0.12, 0.14]} c="#e8e6e0" rough={0.5} />
        <group position={[0, 0, 0.04]}>
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[0.2, 0.006, 6, 40]} />
            <meshStandardMaterial color="#cfcfcf" metalness={0.5} roughness={0.4} />
          </mesh>
          {Array.from({length: 12}, (_, i) => (
            <Box key={i} p={[0, 0, 0.0]} s={[0.003, 0.4, 0.003]} r={[0, 0, (i / 12) * Math.PI]} c="#cfcfcf" shadow={false} />
          ))}
          <group rotation={[0, 0, spin]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i} rotation={[0.25, 0, (i / 3) * Math.PI * 2]} position={[0, 0, -0.02]}>
                <boxGeometry args={[0.07, 0.17, 0.004]} />
                <meshStandardMaterial color="#8fc4e8" transparent opacity={0.55} roughness={0.3} />
              </mesh>
            ))}
          </group>
          <mesh position={[0, 0, 0.01]}>
            <cylinderGeometry args={[0.03, 0.03, 0.02, 16]} />
            <meshStandardMaterial color="#e8e6e0" />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// ---------------------------------------------------------------------------
// Steam from a mug (soft sprites rising; freezes with the world time)
// ---------------------------------------------------------------------------
export const Steam: React.FC<{p: V3; t: number; n?: number; scale?: number}> = ({p, t, n = 7, scale = 1}) => {
  const tex = useMemo(
    () =>
      canvasTex(64, 64, (g) => {
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,255,255,0.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      }),
    []
  );
  return (
    <group position={p}>
      {Array.from({length: n}, (_, i) => {
        const k = ((t * 0.35 + i / n) % 1 + 1) % 1;
        const x = Math.sin(t * 1.3 + i * 2.1) * 0.012 * (1 + k * 2);
        return (
          <sprite key={i} position={[x, k * 0.18 * scale, Math.cos(t + i) * 0.008]} scale={[0.05 * (0.6 + k) * scale, 0.05 * (0.6 + k) * scale, 1]}>
            <spriteMaterial map={tex} transparent opacity={0.35 * Math.sin(Math.PI * k)} depthWrite={false} />
          </sprite>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Hero phone + right hand for macro inserts. Phone-local frame: X right, Y up the screen, Z out of it.
// The screen surface is at local z = 0.0045.
// ---------------------------------------------------------------------------
const toonRamp = (() => {
  let t: THREE.DataTexture | null = null;
  return () => {
    if (t) return t;
    const stops = [0.62, 0.62, 0.62, 0.62, 0.84, 0.96, 0.96, 0.96];
    const d = new Uint8Array(stops.length * 4);
    stops.forEach((v, i) => d.set([v * 255, v * 248, v * 250, 255], i * 4));
    t = new THREE.DataTexture(d, stops.length, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
})();

const Seg: React.FC<{a: THREE.Vector3; b: THREE.Vector3; r: number; mat: THREE.Material}> = ({a, b, r, mat}) => {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  return (
    <group position={mid} quaternion={q}>
      <mesh material={mat}>
        <capsuleGeometry args={[r, Math.max(0.0001, len), 8, 20]} />
      </mesh>
      <mesh material={OUTLINE_MAT}>
        <capsuleGeometry args={[r, Math.max(0.0001, len), 8, 20]} />
      </mesh>
    </group>
  );
};

export const HeroPhone: React.FC<{
  pos: V3; basis: {X: V3; Y: V3; Z: V3}; screen: THREE.Texture; thumb: {x: number; y: number; h: number}; skin?: string; glow?: number; buzz?: number;
}> = ({pos, basis, screen, thumb, skin = '#a8724c', glow = 1, buzz = 0}) => {
  const mats = useMemo(() => {
    const sk = new THREE.MeshToonMaterial({color: skin, gradientMap: toonRamp()});
    const nail = new THREE.MeshToonMaterial({color: '#e6bba2', gradientMap: toonRamp()});
    return {sk, nail};
  }, [skin]);
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...basis.X), new THREE.Vector3(...basis.Y), new THREE.Vector3(...basis.Z));
  const quat = new THREE.Quaternion().setFromRotationMatrix(m);
  const SZ = 0.0045;
  const tipR = 0.0088;
  const tip = new THREE.Vector3(thumb.x, thumb.y, SZ + tipR + thumb.h);
  // the hand follows the thumb a little (base slides toward the target)
  const base0 = new THREE.Vector3(0.05, -0.088, -0.01);
  const toBase = new THREE.Vector3().subVectors(base0, tip);
  const reach = 0.072;
  const base = toBase.length() > reach ? tip.clone().add(toBase.normalize().multiplyScalar(reach)) : base0.clone();
  base.z = -0.01;
  const mid = new THREE.Vector3().addVectors(base, tip).multiplyScalar(0.5);
  const side = new THREE.Vector3().subVectors(tip, base).normalize();
  const out = new THREE.Vector3(side.y, -side.x, 0).multiplyScalar(0.006);
  const joint = mid.clone().add(new THREE.Vector3(0, 0, 0.016)).add(out);
  // nail sits on the back of the distal segment
  const dir = new THREE.Vector3().subVectors(tip, joint).normalize();
  const nailPos = tip.clone().addScaledVector(dir, -0.006).add(new THREE.Vector3(0, 0, tipR * 0.78));
  const nq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const palm = new THREE.Vector3(base.x - 0.01, base.y + 0.02, -0.03);
  const fingers: [number, number][] = [[-0.039, -0.005], [-0.04, -0.028], [-0.039, -0.05]];
  return (
    <group position={pos} quaternion={quat}>
      <group position={[buzz, buzz * 0.5, 0]}>
        {/* phone */}
        <mesh position={[0, 0, 0.0005]} castShadow>
          <boxGeometry args={[0.074, 0.152, 0.008]} />
          <meshStandardMaterial color="#1b1d22" roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0, SZ + 0.0001]}>
          <planeGeometry args={[0.068, 0.144]} />
          <meshBasicMaterial map={screen} toneMapped={false} color={new THREE.Color(glow * 0.62, glow * 0.62, glow * 0.64)} />
        </mesh>
        {/* glass reflection strip */}
        <mesh position={[0.012, 0.03, SZ + 0.0003]} rotation={[0, 0, -0.5]}>
          <planeGeometry args={[0.012, 0.2]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.05} depthWrite={false} />
        </mesh>
      </group>
      {/* fingers wrapping the left edge */}
      {fingers.map(([x, y], i) => (
        <Seg key={i} a={new THREE.Vector3(x + 0.03, y - 0.004, -0.014)} b={new THREE.Vector3(x, y, 0.0)} r={0.0078} mat={mats.sk} />
      ))}
      {/* palm, wrist and forearm */}
      <Seg a={palm} b={new THREE.Vector3(base.x + 0.015, base.y - 0.03, -0.035)} r={0.026} mat={mats.sk} />
      <Seg a={new THREE.Vector3(base.x + 0.015, base.y - 0.03, -0.035)} b={new THREE.Vector3(base.x + 0.06, base.y - 0.26, -0.09)} r={0.027} mat={mats.sk} />
      {/* thumb */}
      <Seg a={base} b={joint} r={0.0112} mat={mats.sk} />
      <Seg a={joint} b={tip} r={tipR} mat={mats.sk} />
      <mesh position={nailPos} quaternion={nq} scale={[0.0062, 0.0078, 0.0016]} material={mats.nail}>
        <sphereGeometry args={[1, 16, 10]} />
      </mesh>
      {/* screen light on the thumb */}
      <pointLight position={[0, 0, 0.12]} intensity={0.006 * glow} distance={0.4} decay={2} color="#cfe0ff" />
    </group>
  );
};
