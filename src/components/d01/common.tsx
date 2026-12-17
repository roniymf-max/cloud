// Shared pieces for the Ad-Duha sets: a three-band sky with sun and horizon line, mountain ridges
// with aerial perspective, an environment map for soft reflections, and simple soft sprites.
import React, {useEffect, useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {canvasTex, prng} from '../warung/textures';

export type V3 = [number, number, number];
export const lerpC = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, t))).getHexString();
/** piecewise colour ramp over t in 0..1 */
export const rampC = (stops: [number, string][], t: number) => {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i];
    const [b, cb] = stops[i + 1];
    if (t <= b) return lerpC(ca, cb, (t - a) / (b - a));
  }
  return stops[stops.length - 1][1];
};

/** sky dome: zenith / mid / horizon colours, a sun disc with glow, and a thin bright horizon line */
export const Sky2: React.FC<{
  zen: string; mid: string; hor: string; sunDir?: V3; sunColor?: string; sunDisc?: number; sunGlow?: number;
  line?: number; lineColor?: string; radius?: number; center?: V3; bright?: number;
}> = ({zen, mid, hor, sunDir = [0, 0.1, -1], sunColor = '#ffd9a0', sunDisc = 0, sunGlow = 0, line = 0, lineColor = '#ff8a3a', radius = 2500, center = [0, 0, 0], bright = 1}) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: {
          zen: {value: new THREE.Color()}, mid: {value: new THREE.Color()}, hor: {value: new THREE.Color()},
          sunDir: {value: new THREE.Vector3()}, sunColor: {value: new THREE.Color()}, lineColor: {value: new THREE.Color()},
          sunDisc: {value: 0}, sunGlow: {value: 0}, line: {value: 0}, bright: {value: 1},
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 zen, mid, hor, sunDir, sunColor, lineColor; uniform float sunDisc, sunGlow, line, bright; varying vec3 vP;
          void main(){
            vec3 p = normalize(vP);
            float h = p.y;
            vec3 col = h > 0.0 ? mix(mix(hor, mid, smoothstep(0.0, 0.18, h)), zen, smoothstep(0.12, 0.75, h)) : hor * (1.0 + h * 2.0);
            vec3 sd = normalize(sunDir);
            float d = max(dot(p, sd), 0.0);
            // glow around the sun, wider along the horizon
            float az = max(dot(normalize(vec3(p.x, 0.0, p.z)), normalize(vec3(sd.x, 0.0, sd.z))), 0.0);
            col += sunColor * (pow(d, 8.0) * 0.55 + pow(d, 60.0) * 0.6) * sunGlow;
            col += sunColor * pow(az, 6.0) * exp(-abs(h - sd.y) * 9.0) * 0.45 * sunGlow;
            col += sunColor * 4.0 * smoothstep(0.99955, 0.99975, d) * sunDisc;
            // a thin line of light along the horizon (first light), strongest toward the sun
            float ln = exp(-pow((h - 0.004) / 0.006, 2.0)) * (0.35 + 0.65 * pow(az, 3.0));
            col += lineColor * ln * line * 1.6;
            col += lineColor * exp(-max(h, 0.0) * 22.0) * pow(az, 2.0) * line * 0.35;
            gl_FragColor = vec4(col * bright, 1.0);
          }`,
      }),
    []
  );
  const u = mat.uniforms;
  u.zen.value.set(zen);
  u.mid.value.set(mid);
  u.hor.value.set(hor);
  u.sunDir.value.set(...sunDir);
  u.sunColor.value.set(sunColor);
  u.lineColor.value.set(lineColor);
  u.sunDisc.value = sunDisc;
  u.sunGlow.value = sunGlow;
  u.line.value = line;
  u.bright.value = bright;
  return (
    <mesh material={mat} renderOrder={-10} position={center} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 24]} />
    </mesh>
  );
};

/** a mountain ridge silhouette: a wide strip whose top follows layered noise */
export const Ridge: React.FC<{z: number; x?: number; width: number; base: number; height: number; color: string; seed: number; rough?: number; y?: number}> = ({
  z, x = 0, width, base, height, color, seed, rough = 1, y = 0,
}) => {
  const geo = useMemo(() => {
    const r = prng(seed);
    const ph = Array.from({length: 6}, () => r() * 100);
    const n = 240;
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, -base);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const xx = -width / 2 + u * width;
      let hh = 0;
      hh += 0.55 * Math.sin(u * 5.1 + ph[0]) + 0.35 * Math.sin(u * 11.3 + ph[1]) + 0.18 * Math.sin(u * 23.7 + ph[2]) * rough + 0.08 * Math.sin(u * 61 + ph[3]) * rough;
      hh = 0.5 + 0.5 * hh;
      // a few peaks
      hh += 0.5 * Math.exp(-Math.pow((u - 0.3 - 0.2 * Math.sin(ph[4])) * 7, 2)) + 0.35 * Math.exp(-Math.pow((u - 0.72) * 9, 2));
      shape.lineTo(xx, Math.max(0, hh) * height);
    }
    shape.lineTo(width / 2, -base);
    shape.lineTo(-width / 2, -base);
    return new THREE.ShapeGeometry(shape, 1);
  }, [width, base, height, seed, rough]);
  return (
    <mesh geometry={geo} position={[x, y, z]} renderOrder={-5}>
      <meshBasicMaterial color={color} fog={false} toneMapped={false} />
    </mesh>
  );
};

/** soft environment light for PBR materials (characters' sheen and eyes) */
export const Env: React.FC<{intensity: number}> = ({intensity}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const tex = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    return t;
  }, [gl]);
  useEffect(() => {
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl]);
  scene.environment = tex;
  scene.environmentIntensity = intensity;
  return null;
};

/** a radial soft sprite texture */
export const softSprite = (inner = 1, mid = 0.4) =>
  canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(255,255,255,${inner})`);
    gr.addColorStop(0.35, `rgba(255,255,255,${mid})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });

/** a glowing halo sprite (lamps, lanterns) */
export const Glow: React.FC<{p: V3; size: number; color: string; opacity: number}> = ({p, size, color, opacity}) => {
  const tex = useMemo(() => softSprite(1, 0.3), []);
  if (opacity <= 0.001) return null;
  return (
    <sprite position={p} scale={[size, size, 1]} renderOrder={6}>
      <spriteMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
};

/** horizontal fog/mist band (camera-facing soft quad) */
export const MistBand: React.FC<{p: V3; w: number; h: number; color: string; opacity: number}> = ({p, w, h, color, opacity}) => {
  const tex = useMemo(
    () =>
      canvasTex(256, 64, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.55, 'rgba(255,255,255,1)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 64);
        const hg = g.createLinearGradient(0, 0, 256, 0);
        hg.addColorStop(0, 'rgba(0,0,0,1)');
        hg.addColorStop(0.15, 'rgba(0,0,0,0)');
        hg.addColorStop(0.85, 'rgba(0,0,0,0)');
        hg.addColorStop(1, 'rgba(0,0,0,1)');
        g.globalCompositeOperation = 'destination-out';
        g.fillStyle = hg;
        g.fillRect(0, 0, 256, 64);
      }),
    []
  );
  return (
    <mesh position={p} renderOrder={-4}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  );
};

/** procedural noise texture (concrete, dirt) */
export const noiseTex = (base: string, seed: number, amp = 0.12, w = 512, spots = 900, stain = '#000000') =>
  canvasTex(w, w, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < spots; i++) {
      const x = r() * w;
      const y = r() * w;
      const rr = 2 + r() * r() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      const a = amp * (0.3 + r() * 0.7);
      const c = r() < 0.5 ? '255,255,255' : '0,0,0';
      gr.addColorStop(0, `rgba(${c},${a})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // water stains
    g.globalAlpha = 0.12;
    for (let i = 0; i < 12; i++) {
      g.fillStyle = stain;
      g.beginPath();
      g.ellipse(r() * w, r() * w, 20 + r() * 80, 8 + r() * 30, r() * 3, 0, 6.28);
      g.fill();
    }
    g.globalAlpha = 1;
  });
