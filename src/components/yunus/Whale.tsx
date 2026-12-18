import React, {useMemo} from 'react';
import * as THREE from 'three';
import {PI, canvasTex, prng} from './kit';

/**
 * The great fish: a whale-like body about 20 m long (head toward +z, tail at -z), long pectoral fins,
 * broad flukes, pale throat with grooves, knobbly head. The whole body undulates up and down
 * (shader bend), and `mouth` opens a dark maw at the front.
 */
const LEN = 20;
const radius = (u: number) => 2.3 * Math.pow(Math.sin(PI * Math.pow(u, 0.62)), 0.75) * (0.16 + 0.84 * THREE.MathUtils.smoothstep(u, 0, 0.5));

const skinTex = () =>
  canvasTex(1024, 512, (g) => {
    const r = prng(41);
    // u along the body (x), v around it (y: 0 top .. 1 bottom on both halves mirrored)
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#1d2733');
    gr.addColorStop(0.36, '#26323f');
    gr.addColorStop(0.5, '#8a96a0');
    gr.addColorStop(0.64, '#26323f');
    gr.addColorStop(1, '#1d2733');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 512);
    // throat grooves on the belly (front half)
    for (let y = 220; y < 292; y += 7) {
      g.strokeStyle = 'rgba(40,50,60,0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(1024, y);
      g.quadraticCurveTo(700, y + (y - 256) * 0.4, 430, 256 + (y - 256) * 0.2);
      g.stroke();
    }
    // mottling and pale scars
    for (let i = 0; i < 1400; i++) {
      const x = r() * 1024, y = r() * 512, rr = 2 + r() * 10;
      g.fillStyle = `rgba(${r() < 0.6 ? '200,210,215' : '10,15,20'},${r() * 0.12})`;
      g.beginPath();
      g.ellipse(x, y, rr * 1.6, rr * 0.6, r() * PI, 0, PI * 2);
      g.fill();
    }
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(220,225,230,${0.08 + r() * 0.12})`;
      g.lineWidth = 1.5;
      const x = r() * 1024, y = r() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 20 + r() * 50, y + (r() - 0.5) * 12);
      g.stroke();
    }
    // barnacle clusters near the head
    for (let i = 0; i < 500; i++) {
      const x = 820 + r() * 200, y = 100 + r() * 312;
      g.fillStyle = `rgba(230,228,220,${0.25 + r() * 0.4})`;
      g.fillRect(x, y, 2 + r() * 3, 2 + r() * 3);
    }
  });

const bend = (mat: THREE.MeshStandardMaterial, uT: {value: number}, uSwim: {value: number}) => {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.uniforms.uSwim = uSwim;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT; uniform float uSwim;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float bu = clamp((${(LEN / 2).toFixed(1)} - position.z) / ${LEN.toFixed(1)}, 0.0, 1.3);
        float wv = sin(uT * 1.35 - bu * 3.4);
        transformed.y += uSwim * pow(bu, 2.2) * 1.5 * wv;
        transformed.x += uSwim * pow(bu, 2.0) * 0.25 * sin(uT * 0.7 - bu * 2.0);
        transformed.z += uSwim * pow(bu, 2.2) * 0.12 * cos(uT * 1.35 - bu * 3.4);`
      );
  };
  mat.customProgramCacheKey = () => 'whale-bend';
};

export const Whale: React.FC<{t: number; swim?: number; mouth?: number; eye?: number}> = ({t, swim = 1, mouth = 0, eye = 0}) => {
  const res = useMemo(() => {
    const uT = {value: 0}, uSwim = {value: 1};
    const pts: THREE.Vector2[] = [];
    const n = 80;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push(new THREE.Vector2(Math.max(0.001, radius(u)), -LEN / 2 + u * LEN));
    }
    const body = new THREE.LatheGeometry(pts, 48);
    body.rotateX(PI / 2);
    body.scale(0.86, 1, 1);
    // a slightly flattened, wider head; a deeper jaw line
    const pa = body.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const z = pa.getZ(i), y = pa.getY(i);
      const u = (z + LEN / 2) / LEN;
      const head = THREE.MathUtils.smoothstep(u, 0.62, 0.95);
      pa.setY(i, y * (1 - 0.12 * head) - 0.25 * head * (y < 0 ? 1 : 0));
      pa.setX(i, pa.getX(i) * (1 + 0.1 * head));
    }
    body.computeVertexNormals();
    const tex = skinTex();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.offset.set(0, 0.5); // the lathe seam runs along the belly: put the pale band there
    const skin = new THREE.MeshStandardMaterial({map: tex, roughness: 0.42, metalness: 0.0, color: '#ffffff'});
    // lathe uv: u around (0..1), v along; rotate the map so the gradient wraps around
    const uv = body.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i), b = uv.getY(i);
      uv.setXY(i, b, a);
    }
    bend(skin, uT, uSwim);
    const dark = new THREE.MeshStandardMaterial({color: '#1a222c', roughness: 0.5, side: THREE.DoubleSide});
    bend(dark, uT, uSwim);
    const pale = new THREE.MeshStandardMaterial({color: '#c8ccd0', roughness: 0.6, side: THREE.DoubleSide});
    bend(pale, uT, uSwim);
    // flukes: a broad crescent in the xz plane at the tail
    const fs = new THREE.Shape();
    fs.moveTo(0, 0.6);
    fs.bezierCurveTo(1.6, 0.3, 3.2, -0.4, 4.0, -1.9);
    fs.bezierCurveTo(3.0, -1.3, 1.6, -1.2, 0.35, -1.5);
    fs.lineTo(0, -1.15);
    fs.lineTo(-0.35, -1.5);
    fs.bezierCurveTo(-1.6, -1.2, -3.0, -1.3, -4.0, -1.9);
    fs.bezierCurveTo(-3.2, -0.4, -1.6, 0.3, 0, 0.6);
    const fluke = new THREE.ExtrudeGeometry(fs, {depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 18});
    fluke.rotateX(PI / 2);
    fluke.translate(0, 0.07, -LEN / 2 + 0.3);
    // pectoral fin: long, scalloped front edge
    const ps = new THREE.Shape();
    ps.moveTo(0, 0);
    ps.bezierCurveTo(0.6, 0.15, 2.5, 0.2, 5.2, -0.35);
    ps.bezierCurveTo(4.2, -0.6, 2.0, -0.75, 0, -0.9);
    ps.lineTo(0, 0);
    const fin = new THREE.ExtrudeGeometry(ps, {depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 16});
    const fins = [-1, 1].map((sd) => {
      const g = fin.clone();
      g.rotateX(PI / 2);
      g.rotateZ(sd > 0 ? -0.55 : PI + 0.55);
      g.rotateY(sd * 0.5);
      g.translate(sd * 1.55, -0.9, 3.6);
      return g;
    });
    // knobs on the head
    const knobs = new THREE.BufferGeometry();
    const r = prng(9);
    const kg: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 34; i++) {
      const z = 6.2 + r() * 3.4, a = (r() - 0.5) * 1.6;
      const u = (z + LEN / 2) / LEN;
      const rr = radius(u) * 0.86 * (1 + 0.1);
      const s = new THREE.SphereGeometry(0.09 + r() * 0.06, 8, 6);
      s.translate(Math.sin(a) * rr, Math.cos(a) * rr * 0.9, z);
      kg.push(s);
    }
    void knobs;
    return {body, skin, dark, pale, fluke, fins, kg, uT, uSwim};
  }, []);
  res.uT.value = t;
  res.uSwim.value = swim;
  const m = Math.max(0, Math.min(1, mouth));
  return (
    <group>
      <mesh geometry={res.body} material={res.skin} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={res.fluke} material={res.dark} castShadow frustumCulled={false} />
      {res.fins.map((g, i) => (
        <mesh key={i} geometry={g} material={i ? res.pale : res.pale} castShadow frustumCulled={false} />
      ))}
      {res.kg.map((g, i) => (
        <mesh key={'k' + i} geometry={g} material={res.dark} frustumCulled={false} />
      ))}
      {/* eyes */}
      {[-1, 1].map((sd) => (
        <mesh key={'e' + sd} position={[sd * 1.62, -0.55, 6.4]} rotation={[0, sd * 1.25, 0]}>
          <sphereGeometry args={[0.13, 12, 8]} />
          <meshStandardMaterial color="#0a0c10" roughness={0.15} emissive="#2a4a5a" emissiveIntensity={eye} />
        </mesh>
      ))}
      {/* the maw: a black cavity opening at the front */}
      {m > 0.001 && (
        <group position={[0, -0.55, LEN / 2 - 0.55]}>
          <mesh scale={[1.35 * m + 0.05, 0.95 * m + 0.02, 1]}>
            <circleGeometry args={[1, 40]} />
            <meshBasicMaterial color="#020203" />
          </mesh>
          <mesh scale={[1.35 * m + 0.05, 0.95 * m + 0.02, 1.0]} position={[0, 0, -0.02]}>
            <torusGeometry args={[1, 0.08, 8, 40]} />
            <meshStandardMaterial color="#5a3a3e" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, -1.6]} scale={[1.3 * m + 0.05, 0.95 * m + 0.02, 1.6]}>
            <sphereGeometry args={[1, 24, 16]} />
            <meshBasicMaterial color="#020203" side={THREE.BackSide} />
          </mesh>
        </group>
      )}
    </group>
  );
};
