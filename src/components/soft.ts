import * as THREE from 'three';

/**
 * Feature-animation look for the MakeHuman characters (the alternative to the cel look in toon.ts):
 * physically based materials with a velvet sheen on skin and cloth, a warm rim that reads like
 * light scattering through skin at the silhouette, glossy wet eyes that catch the key light,
 * and no outline hulls. Meant to be lit by a key, a fill and a rim light plus an environment map.
 */

const SKINLIKE = /^(Skin|Lips)/;

const softMaterial = (src: THREE.MeshStandardMaterial, real = false) => {
  const name = src.name || '';
  const isSkin = SKINLIKE.test(name);
  const isEye = /^(Eye|Iris|Pupil|Cornea)/.test(name);
  const isHair = /^Hair/.test(name);
  const m = new THREE.MeshPhysicalMaterial({
    name,
    color: src.color.clone(),
    map: src.map,
    side: src.side,
    transparent: src.transparent,
    opacity: src.opacity,
    alphaTest: src.alphaTest,
    roughness: isEye ? 0.12 : isSkin ? 0.52 : isHair ? 0.42 : 0.82,
    metalness: 0,
  });
  if (isSkin) {
    // a touch warmer and deeper (sawo matang) with a soft red sheen at grazing angles
    m.color.multiply(real ? new THREE.Color(0.98, 0.9, 0.84) : new THREE.Color(0.93, 0.82, 0.74));
    m.sheen = real ? 0.12 : 0.35;
    m.sheenRoughness = 0.55;
    m.sheenColor = real ? new THREE.Color(1.0, 0.78, 0.68) : new THREE.Color(1.0, 0.55, 0.42);
    m.specularIntensity = real ? 0.5 : 0.45;
    if (real) m.roughness = 0.58;
  } else if (isEye) {
    m.clearcoat = 1;
    m.clearcoatRoughness = 0.04;
  } else if (isHair) {
    m.sheen = 0.25;
    m.sheenRoughness = 0.35;
    m.sheenColor = new THREE.Color(0.55, 0.45, 0.38);
    m.specularIntensity = 0.7;
  } else if (/^Lashes/.test(name)) {
    m.color.setRGB(0.02, 0.015, 0.012);
    m.roughness = 0.6;
  } else if (/^(Teeth|Tongue|MouthIn)/.test(name)) {
    m.roughness = 0.35;
  } else {
    // fabric: velvet-like sheen that lifts the folds facing away from the light
    m.sheen = real ? 0.25 : 0.6;
    m.sheenRoughness = 0.7;
    m.sheenColor = m.color.clone().lerp(new THREE.Color(1, 1, 1), 0.35);
    m.specularIntensity = 0.25;
  }
  // light scattering through skin: a warm, soft rim and a lifted terminator
  const scatter = isSkin ? (real ? 0.35 : 1) : 0;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uScatter = {value: scatter};
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uScatter;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 vN = normalize(normal);
          float fr = 1.0 - clamp(dot(vN, normalize(vViewPosition)), 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.42, 0.30) * pow(fr, 2.5) * 0.35 * uScatter;
          outgoingLight += diffuseColor.rgb * vec3(0.10, 0.035, 0.025) * uScatter;
        }
        #include <opaque_fragment>`
      );
  };
  m.customProgramCacheKey = () => `soft-${scatter}`;
  return m;
};

/** Convert a cloned GLTF character in place to the soft look. */
export const softify = (root: THREE.Object3D, real = false) => {
  const cache = new Map<THREE.Material, THREE.Material>();
  const conv = (mat: THREE.Material) => {
    if (!cache.has(mat)) cache.set(mat, (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ? softMaterial(mat as THREE.MeshStandardMaterial, real) : mat);
    return cache.get(mat)!;
  };
  const vcCache = new Map<THREE.Material, THREE.MeshPhysicalMaterial>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const srcName = ((Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material).name || '';
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(conv) : conv(mesh.material);
    // painted face detail (lips, nostrils, cheeks) and hair strands live in vertex colours
    if ((SKINLIKE.test(srcName) || /^Hair/.test(srcName)) && mesh.geometry.attributes.color && !Array.isArray(mesh.material)) {
      const base = mesh.material as THREE.MeshPhysicalMaterial;
      let vc = vcCache.get(base);
      if (!vc) {
        vc = base.clone();
        vc.vertexColors = true;
        vc.onBeforeCompile = base.onBeforeCompile;
        vc.customProgramCacheKey = () => base.customProgramCacheKey() + '-vc';
        vcCache.set(base, vc);
      }
      mesh.material = vc;
    }
    if (SKINLIKE.test(srcName)) mesh.receiveShadow = true;
  });
};
