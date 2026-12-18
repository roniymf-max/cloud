import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';

/**
 * Sea for "Nabi Yunus": Gerstner waves (the same sum on the CPU for anything that floats),
 * Fresnel sky reflection, sun glitter, crest scattering and foam, distance fog; seen from below
 * it becomes the bright rippled ceiling with the sun's window.
 */
type W = [number, number, number, number, number]; // dirX, dirZ, steepness, wavelength, speed
const WAVES: W[] = [
  [1.0, 0.25, 0.42, 38, 1.0],
  [0.7, -0.62, 0.34, 22, 1.0],
  [0.25, 1.0, 0.3, 14, 1.0],
  [-0.5, 0.85, 0.22, 8.5, 1.0],
  [0.92, 0.5, 0.18, 5.2, 1.0],
];
const norm = WAVES.map(([x, z, q, l, sp]) => {
  const n = Math.hypot(x, z);
  return [x / n, z / n, q, l, sp] as W;
});

/** wave displacement at a world point (x, z) for time t and amplitude scale amp */
const SUMQ = norm.reduce((a, w) => a + w[2], 0);
/** horizontal (Gerstner) displacement is capped so big storm waves never fold over themselves */
export const chopOf = (amp: number) => Math.min(1, 0.7 / (SUMQ * Math.max(amp, 0.01)));
export const waveAt = (x: number, z: number, t: number, amp: number) => {
  let dx = 0, dy = 0, dz = 0;
  const ch = chopOf(amp);
  for (const [ux, uz, q, l, sp] of norm) {
    const k = (2 * Math.PI) / l;
    const c = Math.sqrt(9.8 / k) * sp;
    const ph = k * (ux * x + uz * z - c * t);
    const a = (q / k) * amp;
    dx += ux * a * Math.cos(ph) * ch;
    dz += uz * a * Math.cos(ph) * ch;
    dy += a * Math.sin(ph);
  }
  return {dx, dy, dz};
};
/** float pose for a hull centered at (x, z), heading rotY, length L and beam B */
export const floatPose = (x: number, z: number, rotY: number, L: number, B: number, t: number, amp: number) => {
  const fx = Math.sin(rotY), fz = Math.cos(rotY);
  const sx = Math.cos(rotY), sz = -Math.sin(rotY);
  const h = (u: number, v: number) => waveAt(x + fx * u + sx * v, z + fz * u + sz * v, t, amp).dy;
  const bow = h(L * 0.4, 0), stern = h(-L * 0.4, 0), port = h(0, -B * 0.5), star = h(0, B * 0.5), mid = h(0, 0);
  return {y: (bow + stern + port + star + mid * 2) / 6, pitch: -Math.atan2(bow - stern, L * 0.8), roll: Math.atan2(star - port, B)};
};

const glslWaves = norm.map(([x, z, q, l, sp]) => `vec4(${x.toFixed(5)}, ${z.toFixed(5)}, ${q.toFixed(3)}, ${l.toFixed(3)})`).join(',\n');

export type OceanLook = {
  deep: string; shallow: string; skyHor: string; skyZen: string; sun: string; sunDir: [number, number, number]; sunI: number;
  fog: string; fogNear: number; fogFar: number; foam: number; amp: number; under?: boolean; underCol?: string; gloss?: number;
};

const vert = `
uniform float uT, uAmp; uniform vec3 uOrigin;
varying vec3 vW; varying vec3 vN; varying float vH; varying float vCrest;
const vec4 WV[5] = vec4[5](${glslWaves});
void main(){
  vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 d = vec3(0.0); vec3 tx = vec3(1.0, 0.0, 0.0); vec3 tz = vec3(0.0, 0.0, 1.0);
  float crest = 0.0;
  float ch = min(1.0, 0.7 / (${SUMQ.toFixed(4)} * max(uAmp, 0.01)));
  float fade = 1.0 - smoothstep(260.0, 520.0, length(p.xz - uOrigin.xz));
  for (int i = 0; i < 5; i++){
    vec2 u = WV[i].xy; float q = WV[i].z; float k = 6.2831853 / WV[i].w; float c = sqrt(9.8 / k);
    float ph = k * (dot(u, p.xz) - c * uT); float a = q / k * uAmp * fade;
    float cs = cos(ph), sn = sin(ph);
    d.x += u.x * a * cs * ch; d.z += u.y * a * cs * ch; d.y += a * sn;
    float wa = k * a;
    tx += vec3(-u.x * u.x * wa * sn * ch, u.x * wa * cs, -u.x * u.y * wa * sn * ch);
    tz += vec3(-u.x * u.y * wa * sn * ch, u.y * wa * cs, -u.y * u.y * wa * sn * ch);
    crest += max(0.0, sn) * q * min(uAmp, 0.8) * fade;
  }
  vec3 w = p + d;
  vW = w; vH = d.y; vCrest = crest;
  vN = normalize(cross(tz, tx));
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const frag = `
uniform vec3 uDeep, uShallow, uHor, uZen, uSun, uSunDir, uFog, uUnder; uniform float uSunI, uFogN, uFogF, uFoam, uT, uAmp, uGloss;
varying vec3 vW; varying vec3 vN; varying float vH; varying float vCrest;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  // small ripples on top of the big waves
  vec2 q = vW.xz * 0.35;
  float e = 0.08;
  float r0 = fbm(q + uT * vec2(0.12, 0.07)), r1 = fbm(q + vec2(e, 0.0) + uT * vec2(0.12, 0.07)), r2 = fbm(q + vec2(0.0, e) + uT * vec2(0.12, 0.07));
  float rip = 0.55 * (1.0 - smoothstep(30.0, 160.0, dist));
  vec3 N = normalize(vN + vec3(-(r1 - r0) / e, 0.0, -(r2 - r0) / e) * rip * 0.35);
  if (!gl_FrontFacing) {
    // seen from below: the bright ceiling, the sun's window straight up
    vec3 Nb = -N;
    float up = max(dot(-V, vec3(0.0, 1.0, 0.0)), 0.0);
    float win = smoothstep(0.55, 0.95, up);
    vec3 col = mix(uUnder * 0.55, uUnder * 1.6 + uSun * 0.25, win);
    col += uSun * pow(max(dot(reflect(V, Nb), -uSunDir), 0.0), 30.0) * 0.6;
    col *= 0.8 + 0.4 * fbm(vW.xz * 0.6 + uT * 0.3);
    float fu = smoothstep(uFogN * 0.3, uFogF * 0.6, dist);
    gl_FragColor = vec4(mix(col, uFog, fu), 1.0);
    return;
  }
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  float ry = max(R.y, 0.0);
  vec3 sky = mix(uHor, uZen, smoothstep(0.0, 0.6, ry));
  // body colour: deep, lifted toward the shallow tint on the backs of the waves facing the sun
  float sss = pow(max(dot(V, -vec3(uSunDir.x, 0.0, uSunDir.z)), 0.0), 3.0) * clamp(vH / max(uAmp, 0.2) * 0.6 + 0.3, 0.0, 1.0);
  vec3 body = mix(uDeep, uShallow, clamp(0.25 * (1.0 - ndv) + sss * 0.6 + max(vH, 0.0) * 0.12, 0.0, 1.0));
  vec3 col = mix(body, sky, fres * 0.85);
  // sun glitter
  vec3 H = normalize(uSunDir + V);
  float sp = pow(max(dot(N, H), 0.0), uGloss);
  col += uSun * uSunI * (sp * 2.4 + pow(max(dot(N, H), 0.0), uGloss * 0.12) * 0.12);
  // foam on the crests, streaked by noise
  float fn = fbm(vW.xz * 0.9 + vec2(uT * 0.2, -uT * 0.13));
  float foam = smoothstep(0.55, 1.0, vCrest * 0.9 + fn * 0.55) * uFoam;
  foam += smoothstep(0.78, 0.95, fn) * 0.08 * uFoam;
  col = mix(col, vec3(0.92, 0.95, 0.97) * (0.55 + 0.45 * uSunI / 2.5), clamp(foam, 0.0, 1.0));
  float fg = smoothstep(uFogN, uFogF, dist);
  gl_FragColor = vec4(mix(col, uFog, fg), 1.0);
}`;

export const Ocean: React.FC<{look: OceanLook; t: number; size?: number; seg?: number; y?: number}> = ({look, t, size = 900, seg = 360, y = 0}) => {
  const camera = useThree((s) => s.camera);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uT: {value: 0}, uAmp: {value: 1}, uOrigin: {value: new THREE.Vector3()},
          uDeep: {value: new THREE.Color()}, uShallow: {value: new THREE.Color()}, uHor: {value: new THREE.Color()}, uZen: {value: new THREE.Color()},
          uSun: {value: new THREE.Color()}, uSunDir: {value: new THREE.Vector3()}, uFog: {value: new THREE.Color()}, uUnder: {value: new THREE.Color()},
          uSunI: {value: 1}, uFogN: {value: 50}, uFogF: {value: 400}, uFoam: {value: 0.5}, uGloss: {value: 300},
        },
        vertexShader: vert,
        fragmentShader: frag,
      }),
    []
  );
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size, seg]);
  const u = mat.uniforms;
  u.uT.value = t;
  u.uAmp.value = look.amp;
  u.uDeep.value.set(look.deep);
  u.uShallow.value.set(look.shallow);
  u.uHor.value.set(look.skyHor);
  u.uZen.value.set(look.skyZen);
  u.uSun.value.set(look.sun);
  u.uSunDir.value.set(...look.sunDir).normalize();
  u.uSunI.value = look.sunI;
  u.uFog.value.set(look.fog);
  u.uFogN.value = look.fogNear;
  u.uFogF.value = look.fogFar;
  u.uFoam.value = look.foam;
  u.uUnder.value.set(look.underCol ?? '#3a8aa0');
  u.uGloss.value = look.gloss ?? 300;
  // the dense grid follows the camera (snapped so the waves do not swim)
  const step = size / seg;
  const ox = Math.round(camera.position.x / step) * step;
  const oz = Math.round(camera.position.z / step) * step;
  u.uOrigin.value.set(ox, 0, oz);
  return (
    <group>
      <mesh geometry={geo} material={mat} position={[ox, y, oz]} frustumCulled={false} renderOrder={-2} />
      {/* far skirt to the horizon, flat */}
      <mesh material={mat} position={[ox, y - 0.02, oz]} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false} renderOrder={-3}>
        <ringGeometry args={[size * 0.49, 4000, 64, 1]} />
      </mesh>
    </group>
  );
};
