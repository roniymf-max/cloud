import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Box, Cyl, PI, V3, canvasTex, prng, sandTex, std, tex2} from './kit';

/**
 * The barren shore: a beach that rises from the waterline (z = 0, sea toward -z) to low dunes,
 * dark rocks, a bleached driftwood log. The gourd vine grows over the log and spreads broad leaves
 * into a shade (grow 0..1). Footprints come up from the water to the shade (steps 0..1).
 */
export const SHORE = {shadeX: 1.2, shadeZ: 9.0, logX: 0.4, logZ: 9.6};

const beachHeight = (x: number, z: number) => {
  const up = Math.max(0, z) * 0.055 + Math.max(0, z - 14) * 0.08 + Math.min(0, z) * 0.12;
  const dune = Math.max(0, z - 10) / 20;
  return -0.6 + up + dune * (0.8 * Math.sin(x * 0.11 + 1.3) + 0.5 * Math.sin(x * 0.27 + z * 0.08) + 0.25 * Math.sin(x * 0.6 - z * 0.3)) + 0.04 * Math.sin(x * 1.7) * Math.sin(z * 1.3);
};
export const shoreY = beachHeight;

const leafTex = () =>
  canvasTex(256, 256, (g) => {
    // a broad, five-lobed gourd leaf with veins
    g.clearRect(0, 0, 256, 256);
    g.translate(128, 150);
    const gr = g.createRadialGradient(0, 0, 10, 0, -20, 130);
    gr.addColorStop(0, '#7aa83a');
    gr.addColorStop(1, '#3f6a1f');
    g.fillStyle = gr;
    g.beginPath();
    for (let i = 0; i <= 200; i++) {
      const a = -PI / 2 + ((i / 200) * 2 - 1) * PI * 0.92;
      const lobes = 0.78 + 0.22 * Math.pow(Math.abs(Math.cos(a * 2.5 + PI / 2)), 0.6);
      const rr = 112 * lobes * (0.86 + 0.14 * Math.cos(a + PI / 2));
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.95;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(200,230,140,0.55)';
    g.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      const a = -PI / 2 + k * 0.55;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(Math.cos(a) * 50, Math.sin(a) * 50, Math.cos(a) * 100, Math.sin(a) * 95);
      g.stroke();
    }
  });
const printTex = () =>
  canvasTex(128, 256, (g) => {
    const gr = g.createRadialGradient(64, 90, 4, 64, 90, 46);
    gr.addColorStop(0, 'rgba(60,40,20,0.55)');
    gr.addColorStop(1, 'rgba(60,40,20,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(64, 90, 34, 56, 0, 0, PI * 2);
    g.fill();
    const g2 = g.createRadialGradient(64, 190, 4, 64, 190, 34);
    g2.addColorStop(0, 'rgba(60,40,20,0.5)');
    g2.addColorStop(1, 'rgba(60,40,20,0)');
    g.fillStyle = g2;
    g.beginPath();
    g.ellipse(64, 190, 26, 34, 0, 0, PI * 2);
    g.fill();
  });

/** the vine: a stem that climbs over the log and then a frame of sticks, with leaves opening along it */
const VINE: V3[] = [
  [-0.6, 0.02, 9.2], [-0.2, 0.25, 9.5], [0.3, 0.55, 9.6], [0.9, 0.75, 9.55], [1.4, 1.2, 9.3], [1.6, 1.7, 8.9], [1.5, 1.95, 8.3], [1.1, 2.0, 7.8],
  [0.5, 1.9, 7.9], [0.2, 1.95, 8.5], [0.6, 2.05, 9.0], [1.4, 2.05, 9.2], [2.1, 1.95, 8.8], [2.4, 1.8, 8.1], [2.0, 1.95, 7.6],
];
export const Gourd: React.FC<{grow: number; t: number}> = ({grow, t}) => {
  const res = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(VINE.map((p) => new THREE.Vector3(...p)));
    const r = prng(61);
    const leaves = Array.from({length: 120}, (_, i) => {
      const u = 0.04 + (i / 120) * 0.96;
      const p = curve.getPointAt(u);
      const top = p.y > 1.6;
      const sp = top ? 0.75 : 0.4;
      return {u, p: [p.x + (r() - 0.5) * sp, p.y + 0.05 + r() * 0.14, p.z + (r() - 0.5) * sp] as V3, rot: [-PI / 2 + (r() - 0.5) * (top ? 0.5 : 1.0), r() * PI * 2, (r() - 0.5) * 0.6] as V3, s: 0.4 + r() * 0.28};
    });
    const fruits = [0.55, 0.72, 0.86].map((u) => {
      const p = curve.getPointAt(u);
      return {u, p: [p.x, p.y - 0.25, p.z] as V3};
    });
    const lt = leafTex();
    return {
      curve, leaves, fruits,
      leaf: new THREE.MeshStandardMaterial({map: lt, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7}),
      stem: std({color: '#5a7a2a', roughness: 0.8}),
      gourd: std({color: '#9ab858', roughness: 0.55}),
      stick: std({color: '#9a8a70', roughness: 1}),
    };
  }, []);
  const g = Math.max(0, Math.min(1, grow));
  const tube = useMemo(() => {
    if (g < 0.01) return null;
    const pts = Array.from({length: 40}, (_, i) => res.curve.getPointAt((i / 39) * g));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.045, 7, false);
  }, [g, res]);
  return (
    <group>
      {/* a rough frame of driftwood sticks the vine climbs */}
      {(
        [
          [[1.55, 0, 8.6], 2.0, [0.1, 0, -0.08]], [[2.3, 0, 8.0], 1.9, [-0.05, 0, 0.1]], [[0.35, 0, 7.8], 1.95, [0.06, 0, 0.12]],
        ] as [V3, number, V3][]
      ).map(([p, h, r], i) => (
        <Cyl key={i} p={[p[0], p[1] + h / 2, p[2]]} r0={0.04} r1={0.05} h={h} m={res.stick} seg={5} r={r} />
      ))}
      {tube && <mesh geometry={tube} material={res.stem} castShadow />}
      {res.leaves.map((l, i) => {
        const k = THREE.MathUtils.smoothstep(g, l.u - 0.02, l.u + 0.12);
        if (k <= 0.001) return null;
        const sway = Math.sin(t * 1.3 + i) * 0.05;
        return (
          <mesh key={i} material={res.leaf} position={l.p} rotation={[l.rot[0] + sway, l.rot[1], l.rot[2]]} scale={[l.s * k, l.s * k, l.s * k]} castShadow>
            <planeGeometry args={[1, 1]} />
          </mesh>
        );
      })}
      {res.fruits.map((f, i) => {
        const k = THREE.MathUtils.smoothstep(g, f.u + 0.05, f.u + 0.14);
        if (k <= 0.001) return null;
        return (
          <mesh key={'f' + i} material={res.gourd} position={f.p} scale={[0.14 * k, 0.24 * k, 0.14 * k]} castShadow>
            <sphereGeometry args={[1, 12, 10]} />
          </mesh>
        );
      })}
    </group>
  );
};

const STEPS: V3[] = Array.from({length: 16}, (_, i) => {
  const z = -0.4 + i * 0.6;
  const x = 0.2 + Math.sin(i * 0.4) * 0.35 + (i % 2 ? 0.14 : -0.14);
  return [x, 0, z];
});

export const Shore: React.FC<{t: number; grow: number; steps: number; wet?: number}> = ({t, grow, steps}) => {
  const M = useMemo(
    () => ({
      sand: std({map: tex2(sandTex('#d2b48a', 51), 40, 40), roughness: 1}),
      wet: std({map: tex2(sandTex('#8a7458', 52, false), 40, 4), roughness: 0.25, metalness: 0.1}),
      rock: std({color: '#3e3a38', roughness: 0.75}),
      rock2: std({color: '#56504a', roughness: 0.9}),
      drift: std({color: '#b8ac98', roughness: 1}),
      kelp: std({color: '#4a4a2a', roughness: 0.9}),
      print: new THREE.MeshBasicMaterial({map: printTex(), transparent: true, depthWrite: false}),
      shell: std({color: '#e8dccc', roughness: 0.5}),
    }),
    []
  );
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(400, 160, 260, 120);
    g.rotateX(-PI / 2);
    g.translate(0, 0, 70);
    const pa = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) pa.setY(i, beachHeight(pa.getX(i), pa.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const rocks = useMemo(() => {
    const r = prng(8);
    return Array.from({length: 34}, (_, i) => {
      const x = (r() - 0.5) * 120, z = -3 + r() * 9;
      if (Math.abs(x) < 6) return null;
      return {p: [x, beachHeight(x, z) - 0.2, z] as V3, s: [1 + r() * 2.6, 0.6 + r() * 1.6, 1 + r() * 2] as V3, rot: r() * PI, m: i % 3};
    }).filter(Boolean) as {p: V3; s: V3; rot: number; m: number}[];
  }, []);
  const ns = Math.floor(steps * STEPS.length);
  return (
    <group>
      <mesh geometry={geo} material={M.sand} receiveShadow />
      {/* the wet strip at the waterline */}
      <mesh material={M.wet} position={[0, -0.585, 0.6]} rotation={[-PI / 2 + 0.055, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 4.5]} />
      </mesh>
      {rocks.map((q, i) => (
        <mesh key={i} material={q.m ? M.rock : M.rock2} position={q.p} scale={q.s} rotation={[0.3, q.rot, 0.2]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {/* the driftwood log */}
      <group position={[SHORE.logX, shoreY(SHORE.logX, SHORE.logZ) + 0.2, SHORE.logZ]} rotation={[0, 0.35, 0]}>
        <Cyl p={[0, 0, 0]} r0={0.22} r1={0.3} h={3.6} m={M.drift} seg={10} r={[0, 0, PI / 2]} />
        <Cyl p={[1.5, 0.3, 0.3]} r0={0.06} r1={0.09} h={1.2} m={M.drift} seg={6} r={[0.6, 0, -0.6]} />
        <Cyl p={[-1.2, 0.35, -0.2]} r0={0.05} r1={0.08} h={1.0} m={M.drift} seg={6} r={[-0.5, 0, 0.4]} />
      </group>
      <group position={[0, shoreY(1.2, 8.6), 0]}>
        <Gourd grow={grow} t={t} />
      </group>
      {/* strands of kelp and shells at the tide line */}
      {Array.from({length: 26}).map((_, i) => {
        const r = prng(90 + i);
        const x = (r() - 0.5) * 40, z = 1.6 + r() * 1.2;
        return (
          <mesh key={'k' + i} material={i % 4 ? M.kelp : M.shell} position={[x, beachHeight(x, z) + 0.02, z]} rotation={[-PI / 2, 0, r() * PI]} scale={i % 4 ? [0.8 + r(), 0.12, 1] : [0.08, 0.06, 0.08]}>
            {i % 4 ? <planeGeometry args={[1, 1]} /> : <sphereGeometry args={[1, 8, 6]} />}
          </mesh>
        );
      })}
      {STEPS.slice(0, ns).map((p, i) => (
        <mesh key={'fp' + i} material={M.print} position={[p[0], beachHeight(p[0], p[2]) + 0.015, p[2]]} rotation={[-PI / 2, 0, (i % 2 ? 0.08 : -0.08) + PI]} scale={[0.16, 0.3, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
      {/* a shallow hollow in the sand under the shade, where someone lay */}
      {grow > 0.3 && (
        <mesh material={M.print} position={[1.2, shoreY(1.2, 8.6) + 0.02, 8.6]} rotation={[-PI / 2, 0, 0.3]} scale={[0.9, 2.0, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      )}
      <Box p={[0, -50, 0]} s={[1, 1, 1]} m={M.rock} cast={false} />
    </group>
  );
};
