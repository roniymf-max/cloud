import React, {useEffect, useMemo} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {BokehPass} from 'three/examples/jsm/postprocessing/BokehPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Cinematic finish (same family as Ayat #07): depth of field focused on the camera's look-at point,
 * soft bloom, filmic tone mapping, then a display-space grade with split toning, vignette,
 * edge chromatic aberration and animated film grain.
 */
export type Grade = {
  /** overall saturation (1 = unchanged) */
  sat: number;
  /** shadow tint and highlight tint (added, display space) */
  shadow: [number, number, number];
  highlight: [number, number, number];
  contrast: number;
  /** black lift */
  lift: number;
  vignette: number;
  bloom: number;
  /** depth of field strength (aperture) */
  dof: number;
};

const GradeShader = {
  uniforms: {
    tDiffuse: {value: null as THREE.Texture | null},
    uSat: {value: 1},
    uShadow: {value: new THREE.Vector3()},
    uHigh: {value: new THREE.Vector3()},
    uContrast: {value: 1},
    uLift: {value: 0},
    uVig: {value: 0.3},
    uCA: {value: 0.0025},
    uGrain: {value: 0.045},
    uSeed: {value: 0},
    uRes: {value: new THREE.Vector2(1080, 1920)},
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat, uContrast, uLift, uVig, uCA, uGrain, uSeed;
    uniform vec3 uShadow, uHigh; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c * vec2(1.0, 1.25), c * vec2(1.0, 1.25));
      vec2 off = c * uCA * r2 * 4.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + off).b;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col = col * (1.0 - uLift) + uLift;
      float lw = smoothstep(0.0, 0.55, l), hw = smoothstep(0.45, 1.0, l);
      col += uShadow * (1.0 - lw) + uHigh * hw;
      col *= 1.0 - uVig * smoothstep(0.08, 0.55, r2);
      float g = hash(vUv * uRes + uSeed * 17.0) + hash(vUv * uRes * 0.5 + uSeed * 31.0) - 1.0;
      col += g * uGrain * (0.6 + 0.4 * (1.0 - l));
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

const W = 1080;
const H = 1920;

export const PostFX: React.FC<{grade: Grade}> = ({grade}) => {
  const frame = useCurrentFrame();
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  const fx = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType, samples: 4});
    const composer = new EffectComposer(gl, rt);
    composer.setPixelRatio(1);
    composer.setSize(W, H);
    const render = new RenderPass(scene, camera);
    const bokeh = new BokehPass(scene, camera, {focus: 2.0, aperture: 0.004, maxblur: 0.008});
    // the depth pass of the bokeh must ignore transparent things (glass, rain, light cone)
    const origRender = bokeh.render.bind(bokeh);
    bokeh.render = (...args: Parameters<typeof origRender>) => {
      const hidden: THREE.Object3D[] = [];
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (!m || !o.visible) return;
        const mm = Array.isArray(m) ? m[0] : m;
        if (mm.transparent) {
          o.visible = false;
          hidden.push(o);
        }
      });
      origRender(...args);
      hidden.forEach((o) => (o.visible = true));
    };
    const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.35, 0.55, 0.9);
    const output = new OutputPass();
    const gradePass = new ShaderPass(GradeShader);
    composer.addPass(render);
    composer.addPass(bokeh);
    composer.addPass(bloom);
    composer.addPass(output);
    composer.addPass(gradePass);
    return {composer, bokeh, bloom, gradePass, rt};
  }, [gl, scene, camera]);

  useEffect(() => () => {
    fx.composer.dispose();
    fx.rt.dispose();
  }, [fx]);

  // focus on the camera's look-at point (stored by CameraRig)
  const look = (camera.userData.look as THREE.Vector3 | undefined) ?? new THREE.Vector3(0, 1.2, 0);
  const dist = camera.position.distanceTo(look);
  const bu = fx.bokeh.uniforms as Record<string, THREE.IUniform>;
  bu.focus.value = dist;
  // a longer lens (small fov) gets a shallower depth of field, as with a real camera
  bu.aperture.value = grade.dof * (36 / Math.max(camera.fov, 10)) * 0.0045;
  bu.maxblur.value = 0.009;
  fx.bloom.strength = grade.bloom;
  const gu = fx.gradePass.uniforms as Record<string, THREE.IUniform>;
  gu.uSat.value = grade.sat;
  gu.uShadow.value.set(...grade.shadow);
  gu.uHigh.value.set(...grade.highlight);
  gu.uContrast.value = grade.contrast;
  gu.uLift.value = grade.lift;
  gu.uVig.value = grade.vignette;
  gu.uSeed.value = frame % 97;

  useFrame(() => {
    fx.composer.render();
  }, 1);
  return null;
};
