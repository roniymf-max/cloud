import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';

export type V3 = [number, number, number];

export const Box: React.FC<{p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; shadow?: boolean; rough?: number; metal?: number}> = ({
  p, s, c = '#ccc', m, r = [0, 0, 0], shadow = true, rough = 0.85, metal = 0,
}) => (
  <mesh position={p} rotation={r} castShadow={shadow} receiveShadow material={m}>
    <boxGeometry args={s} />
    {!m && <meshStandardMaterial color={c} roughness={rough} metalness={metal} />}
  </mesh>
);

export const SkyDome: React.FC<{top: string; horizon: string; sunDir?: V3; sunColor?: string; sunSize?: number; radius?: number; center?: V3}> = ({
  top, horizon, sunDir = [0, 0.2, -1], sunColor = '#ffffff', sunSize = 0, radius = 90, center = [0, 0, 0],
}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: {
          top: {value: new THREE.Color()}, horizon: {value: new THREE.Color()}, sunDir: {value: new THREE.Vector3()},
          sunColor: {value: new THREE.Color()}, sunSize: {value: 0},
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top, horizon, sunDir, sunColor; uniform float sunSize; varying vec3 vP;
          void main(){
            float h = clamp(vP.y*1.5+0.08,0.0,1.0);
            vec3 col = mix(horizon, top, pow(h,0.75));
            float d = max(dot(normalize(vP), normalize(sunDir)), 0.0);
            col += sunColor * (pow(d, 12.0) * 0.35 + pow(d, 200.0) * 0.8) * sunSize;
            col += sunColor * smoothstep(0.9993, 0.9997, d) * 3.0 * sunSize;
            gl_FragColor = vec4(col,1.0);
          }`,
      }),
    []
  );
  mat.uniforms.top.value.set(top);
  mat.uniforms.horizon.value.set(horizon);
  mat.uniforms.sunDir.value.set(...sunDir);
  mat.uniforms.sunColor.value.set(sunColor);
  mat.uniforms.sunSize.value = sunSize;
  return (
    <mesh material={mat} renderOrder={-1} position={center}>
      <sphereGeometry args={[radius, 32, 16]} />
    </mesh>
  );
};

/** additive volumetric-looking cone of light (no depth write; hidden from the DOF depth pass) */
export const LightCone: React.FC<{p: V3; r0: number; r1: number; h: number; color: string; strength: number; rot?: V3}> = ({p, r0, r1, h, color, strength, rot = [0, 0, 0]}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {color: {value: new THREE.Color()}, strength: {value: 1}},
        vertexShader:
          'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
        fragmentShader:
          'uniform vec3 color; uniform float strength; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float fall = pow(vUv.y, 1.4); gl_FragColor = vec4(color * strength * edge * fall, 1.0); }',
      }),
    []
  );
  mat.uniforms.color.value.set(color);
  mat.uniforms.strength.value = strength;
  return (
    <mesh position={p} rotation={rot} material={mat} renderOrder={5}>
      <cylinderGeometry args={[r0, r1, h, 32, 1, true]} />
    </mesh>
  );
};

/** soft floating dust motes (additive points) */
export const Motes: React.FC<{s: number; center: V3; size: V3; n?: number; color?: string; opacity?: number; seed?: number; px?: number}> = ({
  s, center, size, n = 260, color = '#ffe2b0', opacity = 0.6, seed = 7, px = 9,
}) => {
  const data = useMemo(() => {
    const r = prng(seed);
    const base = Array.from({length: n}, () => [r(), r(), r(), r() * 6.28, 0.3 + r() * 0.7]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const sprite = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const mat = new THREE.PointsMaterial({size: px, sizeAttenuation: false, map: sprite, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color});
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return {base, geo, pts, mat};
  }, [n, seed, px, color]);
  const arr = data.geo.attributes.position.array as Float32Array;
  data.base.forEach(([x, y, z, ph, sp], i) => {
    arr[i * 3] = center[0] + (x - 0.5) * size[0] + Math.sin(s * 0.3 * sp + ph) * 0.08;
    arr[i * 3 + 1] = center[1] + (((y + s * 0.012 * sp) % 1) - 0.5) * size[1];
    arr[i * 3 + 2] = center[2] + (z - 0.5) * size[2] + Math.cos(s * 0.25 * sp + ph) * 0.08;
  });
  data.geo.attributes.position.needsUpdate = true;
  data.mat.opacity = opacity;
  return <primitive object={data.pts} />;
};

/** office chair (seat height 0.44) facing +Z; place at the sitter's position + 0.12 behind */
export const OfficeChair: React.FC<{p: V3; rotY?: number; color?: string}> = ({p, rotY = 0, color = '#2a2e36'}) => (
  <group position={p} rotation={[0, rotY, 0]}>
    <Box p={[0, 0.41, 0]} s={[0.48, 0.07, 0.46]} c={color} rough={0.9} />
    <Box p={[0, 0.78, -0.24]} s={[0.46, 0.6, 0.06]} c={color} rough={0.9} r={[-0.08, 0, 0]} />
    <Box p={[0, 0.2, 0]} s={[0.05, 0.36, 0.05]} c="#888c94" metal={0.6} rough={0.4} />
    {[0, 1, 2, 3, 4].map((i) => (
      <Box key={i} p={[Math.sin((i / 5) * 6.28) * 0.15, 0.04, Math.cos((i / 5) * 6.28) * 0.15]} s={[0.05, 0.03, 0.3]} r={[0, (i / 5) * 6.28, 0]} c="#30333a" />
    ))}
    {[-0.24, 0.24].map((x, i) => (
      <Box key={i} p={[x, 0.6, -0.02]} s={[0.04, 0.03, 0.3]} c="#30333a" />
    ))}
  </group>
);

export const Plant: React.FC<{p: V3; scale?: number; seed?: number}> = ({p, scale = 1, seed = 3}) => {
  const leaves = useMemo(() => {
    const r = prng(seed);
    return Array.from({length: 14}, () => ({a: r() * 6.28, t: 0.3 + r() * 0.9, l: 0.25 + r() * 0.3, c: r()}));
  }, [seed]);
  return (
    <group position={p} scale={scale}>
      <mesh castShadow receiveShadow position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.14, 0.11, 0.3, 18]} />
        <meshStandardMaterial color="#d8d2c4" roughness={0.7} />
      </mesh>
      {leaves.map((lf, i) => (
        <mesh key={i} castShadow position={[Math.sin(lf.a) * 0.1 * lf.t, 0.3 + lf.l * 0.6, Math.cos(lf.a) * 0.1 * lf.t]} rotation={[Math.cos(lf.a) * lf.t, 0, -Math.sin(lf.a) * lf.t]}>
          <coneGeometry args={[0.05, lf.l * 1.4, 4]} />
          <meshStandardMaterial color={lf.c > 0.5 ? '#3f7a3c' : '#2f6633'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
};
