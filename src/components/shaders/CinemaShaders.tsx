import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';
import {FPS} from '../../config';

/**
 * Reusable Top-Quality Custom GLSL Shaders for Diyaul Islah 3D Cinema:
 *  1) AtmosphericSkyDome — Rayleigh/Mie night-to-dawn sky + FBM backlit clouds + stars + sun halo
 *  2) DistantFireworksPlane — Subtle, melancholic distant New Year's Eve bokeh fireworks in the rainy night sky
 *  3) RainRippleOverlay — Animated concentric raindrop ripples on wet asphalt / veranda puddles
 *  4) VolumetricGodRay — Smooth, shimmering golden dawn light shafts with soft edge falloff
 */

// ---------------------------------------------------------------------------
// 1. Atmospheric Sky Dome (GLSL FBM Clouds + Stars + Dawn Scattering)
// ---------------------------------------------------------------------------
const SKY_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uDawn; // 0.0 = deep rainy midnight, 1.0 = golden Jan 1st sunrise
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, 0.0, 1.0);

    // Night palette vs Golden Dawn palette
    vec3 nightZenith = vec3(0.018, 0.032, 0.075);
    vec3 nightHoriz  = vec3(0.065, 0.095, 0.175);
    vec3 dawnZenith  = vec3(0.085, 0.165, 0.340);
    vec3 dawnMid     = vec3(0.450, 0.310, 0.390);
    vec3 dawnHoriz   = vec3(0.980, 0.650, 0.360);

    vec3 nightCol = mix(nightHoriz, nightZenith, pow(h, 0.55));
    vec3 dawnCol  = mix(dawnHoriz, mix(dawnMid, dawnZenith, smoothstep(0.18, 0.65, h)), smoothstep(0.0, 0.42, h));
    vec3 sky = mix(nightCol, dawnCol, uDawn);

    // Sun glow near -Z horizon at dawn
    vec3 sunDir = normalize(vec3(0.12, 0.10 + 0.10 * uDawn, -1.0));
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunHalo = pow(sunDot, 10.0) * 0.45 + pow(sunDot, 90.0) * 1.15;
    sky += vec3(1.0, 0.78, 0.44) * sunHalo * uDawn;

    // Procedural FBM drifting cumulus/cirrus clouds
    if (dir.y > 0.01) {
      vec2 uv = dir.xz / (dir.y + 0.24) * 1.45;
      float c1 = fbm(uv + vec2(uTime * 0.014, uTime * 0.008));
      float c2 = fbm(uv * 2.2 - vec2(uTime * 0.022, 0.0));
      float cloud = smoothstep(0.44, 0.78, c1 * 0.75 + c2 * 0.35);
      cloud *= smoothstep(0.01, 0.16, dir.y) * smoothstep(0.92, 0.35, dir.y);

      vec3 cloudNight = vec3(0.11, 0.14, 0.22);
      vec3 cloudDawnBase = vec3(0.36, 0.28, 0.38);
      vec3 cloudDawnRim  = vec3(1.0, 0.78, 0.52);
      vec3 cloudDawn = mix(cloudDawnBase, cloudDawnRim, pow(sunDot, 2.5) * 0.75 + (1.0 - c1) * 0.35);
      vec3 cloudCol = mix(cloudNight, cloudDawn, uDawn);
      sky = mix(sky, cloudCol, cloud * (0.58 + 0.22 * uDawn));
    }

    // Twinkling stars visible when uDawn < 0.7
    float starVis = (1.0 - smoothstep(0.15, 0.75, uDawn)) * smoothstep(0.12, 0.45, h);
    if (starVis > 0.01) {
      vec2 suv = floor(dir.xz / (dir.y + 0.35) * 95.0);
      float sh = hash(suv);
      if (sh > 0.992) {
        float tw = 0.6 + 0.4 * sin(uTime * 3.0 + sh * 100.0);
        sky += vec3(0.92, 0.95, 1.0) * tw * starVis * 0.85;
      }
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export const AtmosphericSkyDome: React.FC<{dawn: number; radius?: number}> = ({dawn, radius = 65}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: {
          uTime: {value: 0},
          uDawn: {value: 0},
        },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );
  mat.uniforms.uTime.value = t;
  mat.uniforms.uDawn.value = dawn;

  return (
    <mesh>
      <sphereGeometry args={[radius, 32, 20]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};

// ---------------------------------------------------------------------------
// 2. Distant New Year's Eve Soft Bokeh Fireworks (GLSL)
// ---------------------------------------------------------------------------
const FW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FW_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  float hash(float n) { return fract(sin(n) * 43758.5453); }

  vec3 burst(vec2 uv, vec2 center, float phase, vec3 col) {
    float p = fract(phase);
    float rad = 0.015 + p * 0.14;
    float fade = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.45, 0.98, p));
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 18; i++) {
      float fi = float(i);
      float ang = fi * 6.28318 / 18.0 + hash(fi + center.x * 13.0) * 0.25;
      float spd = 0.65 + 0.45 * hash(fi * 3.1 + center.y * 7.0);
      vec2 pt = center + vec2(cos(ang), sin(ang)) * rad * spd;
      pt.y -= p * p * 0.055; // gentle gravity droop
      float d = length(uv - pt);
      acc += col * (0.00055 / (d * d + 0.00045)) * fade;
    }
    return acc;
  }

  void main() {
    vec2 uv = vUv;
    vec3 c = vec3(0.0);
    c += burst(uv, vec2(0.28, 0.66), uTime * 0.24 + 0.1, vec3(1.0, 0.72, 0.34));
    c += burst(uv, vec2(0.68, 0.72), uTime * 0.21 + 0.55, vec3(1.0, 0.48, 0.58));
    c += burst(uv, vec2(0.48, 0.58), uTime * 0.19 + 0.82, vec3(0.55, 0.82, 1.0));
    c *= uIntensity;
    float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 0.92);
    gl_FragColor = vec4(c, a);
  }
`;

export const DistantFireworksPlane: React.FC<{
  position: [number, number, number];
  size: [number, number];
  intensity?: number;
}> = ({position, size, intensity = 0.85}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FW_VERT,
        fragmentShader: FW_FRAG,
        uniforms: {uTime: {value: 0}, uIntensity: {value: 0.85}},
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );
  mat.uniforms.uTime.value = t;
  mat.uniforms.uIntensity.value = intensity;

  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};

// ---------------------------------------------------------------------------
// 3. Animated Raindrop Ripples on Wet Ground / Puddles (GLSL)
// ---------------------------------------------------------------------------
const RIPPLE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec2 gv = fract(vUv * 12.0) - 0.5;
    vec2 id = floor(vUv * 12.0);
    float h = hash21(id);
    float t = fract(uTime * (0.55 + 0.35 * h) + h * 6.0);
    float r = length(gv);
    float ring = smoothstep(0.035, 0.0, abs(r - t * 0.44)) * (1.0 - t);
    vec3 col = mix(vec3(0.55, 0.72, 0.95), vec3(1.0, 0.82, 0.54), h);
    gl_FragColor = vec4(col, ring * uOpacity);
  }
`;

export const RainRippleOverlay: React.FC<{
  position: [number, number, number];
  size: [number, number];
  opacity?: number;
}> = ({position, size, opacity = 0.32}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FW_VERT,
        fragmentShader: RIPPLE_FRAG,
        uniforms: {uTime: {value: 0}, uOpacity: {value: 0.32}},
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );
  mat.uniforms.uTime.value = t;
  mat.uniforms.uOpacity.value = opacity;

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={size} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};

// ---------------------------------------------------------------------------
// 4. Volumetric Shimmering Dawn God-Ray Shaft (GLSL)
// ---------------------------------------------------------------------------
const RAY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    float xFade = sin(vUv.x * 3.14159);
    xFade = pow(max(xFade, 0.0), 1.8);
    float yFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.9) * cos(vUv.y * 6.0 - uTime * 0.5);
    float a = xFade * yFade * shimmer * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

export const VolumetricGodRay: React.FC<{
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];
  opacity: number;
  color?: string;
}> = ({position, rotation, size, opacity, color = '#ffd27f'}) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FW_VERT,
        fragmentShader: RAY_FRAG,
        uniforms: {
          uTime: {value: 0},
          uOpacity: {value: 0.25},
          uColor: {value: new THREE.Color(color)},
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color]
  );
  mat.uniforms.uTime.value = t;
  mat.uniforms.uOpacity.value = opacity;

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
};
