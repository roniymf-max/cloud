// Ayat 5: a footpath through green fields at sunrise. Grass sways (vertex shader), the sun is low
// behind him (a warm rim), soft fill from the sky; trees, a far ridge and morning mist.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';
import {Glow, MistBand, Ridge, Sky2, V3, noiseTex} from './common';

const Grass: React.FC<{cx: number; s: number}> = ({cx, s}) => {
  const data = useMemo(() => {
    const r = prng(5);
    const blade = new THREE.BufferGeometry();
    // a tapered blade (two triangles), 1 m tall in local units, pivot at the base
    blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.02, 0, 0, 0.02, 0, 0, -0.008, 0.6, 0, 0.008, 0.6, 0, 0, 1, 0]), 3));
    blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    blade.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide});
    const uni = {uTime: {value: 0}};
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uni.uTime;
      sh.vertexShader = sh.vertexShader
        .replace('void main() {', 'uniform float uTime;\nvoid main() {')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          {
            vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
            float w = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.22) * 0.6 + sin(uTime * 3.1 + ip.x * 1.3) * 0.25;
            float k = position.y * position.y;
            transformed.x += w * 0.18 * k;
            transformed.z += w * 0.08 * k;
          }`
        );
      // normals facing up-ish so the blades read soft in back light
      sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.3);');
    };
    const n = 14000;
    const im = new THREE.InstancedMesh(blade, mat, n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      let x = (r() - 0.5) * 30;
      const z = -45 + r() * 60;
      if (Math.abs(x) < 0.62) x = Math.sign(x || 1) * (0.62 + r() * 0.4);
      const h = 0.35 + r() * 0.5 + (Math.abs(x) > 3 ? 0.25 : 0);
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4));
      m.compose(new THREE.Vector3(cx + x, 0, z), q, new THREE.Vector3(1.2, h, 1.2));
      im.setMatrixAt(i, m);
      c.setHSL(0.2 + r() * 0.07, 0.5 + r() * 0.2, 0.22 + r() * 0.16);
      im.setColorAt(i, c);
    }
    im.frustumCulled = false;
    im.receiveShadow = true;
    return {im, uni};
  }, [cx]);
  data.uni.uTime.value = s;
  return <primitive object={data.im} />;
};

export const Tree: React.FC<{p: V3; s: number; scale?: number; seed: number}> = ({p, s, scale = 1, seed}) => {
  const blobs = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: 7}, () => [(r() - 0.5) * 2.2, 3.2 + r() * 1.8, (r() - 0.5) * 2.2, 1.2 + r() * 0.8] as [number, number, number, number]);
  }, [seed]);
  return (
    <group position={p} scale={scale} rotation={[0, 0, Math.sin(s * 0.8 + seed) * 0.01]}>
      <mesh position={[0, 1.6, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 3.2, 10]} />
        <meshStandardMaterial color="#5a4030" roughness={0.9} />
      </mesh>
      {blobs.map(([x, y, z, rr], i) => (
        <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
          <icosahedronGeometry args={[rr, 2]} />
          <meshStandardMaterial color={i % 2 ? '#3f6a2e' : '#4a7a34'} roughness={0.85} flatShading={false} />
        </mesh>
      ))}
    </group>
  );
};

const Palm: React.FC<{p: V3; s: number; h?: number; seed: number}> = ({p, s, h = 7, seed}) => {
  const fronds = useMemo(() => Array.from({length: 9}, (_, i) => ({a: (i / 9) * 6.28 + seed, d: 0.55 + (i % 3) * 0.15})), [seed]);
  return (
    <group position={p}>
      <mesh position={[0.15, h / 2, 0]} rotation={[0, 0, -0.04]} castShadow>
        <cylinderGeometry args={[0.12, 0.2, h, 8]} />
        <meshStandardMaterial color="#6a5a48" roughness={0.9} />
      </mesh>
      {fronds.map((fr, i) => (
        <group key={i} position={[0.3, h, 0]} rotation={[0, fr.a + Math.sin(s + i) * 0.03, 0]}>
          <mesh position={[1.1, -0.35, 0]} rotation={[0, 0, -fr.d]} castShadow>
            <boxGeometry args={[2.4, 0.02, 0.45]} />
            <meshStandardMaterial color="#4f7a34" roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

export const FieldWorld: React.FC<{s: number; cx: number}> = ({s, cx}) => {
  const M = useMemo(() => {
    const ground = noiseTex('#4b6a2e', 12, 0.16, 512, 1400, '#2a3a1a');
    ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
    ground.repeat.set(40, 40);
    const dirt = canvasTex(256, 1024, (g) => {
      const r = prng(4);
      g.fillStyle = '#8a6e4e';
      g.fillRect(0, 0, 256, 1024);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(60,40,25,0.25)' : 'rgba(200,170,130,0.22)';
        g.beginPath();
        g.arc(r() * 256, r() * 1024, 1 + r() * 4, 0, 6.28);
        g.fill();
      }
      // grassy edges
      const gr = g.createLinearGradient(0, 0, 256, 0);
      gr.addColorStop(0, 'rgba(75,106,46,1)');
      gr.addColorStop(0.2, 'rgba(75,106,46,0)');
      gr.addColorStop(0.8, 'rgba(75,106,46,0)');
      gr.addColorStop(1, 'rgba(75,106,46,1)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 1024);
    });
    dirt.wrapT = THREE.RepeatWrapping;
    dirt.repeat.set(1, 8);
    return {ground, dirt};
  }, []);
  const sunDir: V3 = [-0.32, 0.085, -1];
  return (
    <>
      <Sky2 zen="#5a86c0" mid="#c8b8b0" hor="#ffcf96" sunDir={sunDir} sunColor="#ffc884" sunDisc={1} sunGlow={1.1} center={[cx, 0, 0]} radius={1800} />
      <Ridge z={-1100} x={cx} width={3800} base={40} height={60} color="#9a92a6" seed={51} rough={0.6} y={-10} />
      <MistBand p={[cx, 4, -900]} w={2800} h={36} color="#ffe0bc" opacity={0.5} />
      <Ridge z={-600} x={cx} width={2400} base={30} height={30} color="#6f7a72" seed={63} y={-6} />
      <MistBand p={[cx, 1, -420]} w={2000} h={20} color="#ffe6c8" opacity={0.45} />
      <hemisphereLight args={['#c8dcf0', '#5a6a3a', 0.85]} />
      <directionalLight position={[cx + sunDir[0] * 80, sunDir[1] * 80 + 4, sunDir[2] * 80]} target-position={[cx, 0, 0]} intensity={3.4} color="#ffcf90"
        castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-bias={-0.0006} />
      {/* soft warm fill from the camera side (bounce off the fields) */}
      <directionalLight position={[cx + 6, 3, 20]} target-position={[cx, 1, 0]} intensity={0.9} color="#ffe2c0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, -200]} receiveShadow>
        <planeGeometry args={[1200, 600]} />
        <meshStandardMaterial map={M.ground} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.005, -10]} receiveShadow>
        <planeGeometry args={[1.25, 80]} />
        <meshStandardMaterial map={M.dirt} roughness={1} />
      </mesh>
      <Grass cx={cx} s={s} />
      <Tree p={[cx - 6.5, 0, -14]} s={s} seed={2} />
      <Tree p={[cx + 9, 0, -26]} s={s} seed={5} scale={1.3} />
      <Tree p={[cx - 14, 0, -40]} s={s} seed={8} scale={1.5} />
      <Palm p={[cx + 4.5, 0, -9]} s={s} seed={1} />
      <Palm p={[cx + 6, 0, -18]} s={s} h={8.5} seed={4} />
      <Palm p={[cx - 3.8, 0, -30]} s={s} h={9} seed={7} />
      <Glow p={[cx + sunDir[0] * 900, sunDir[1] * 900 + 6, sunDir[2] * 900]} size={420} color="#ffb060" opacity={0.45} />
    </>
  );
};
