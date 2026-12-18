import * as THREE from 'three';

/**
 * Anime look for the MakeHuman characters: cel shading with a warm shadow tone, a soft rim light,
 * and an inverted-hull outline of constant pixel width (skinned + morphs follow the source mesh).
 */

const ramp = (stops: [number, number, number][]) => {
  const data = new Uint8Array(stops.length * 4);
  stops.forEach(([r, g, b], i) => data.set([r * 255, g * 255, b * 255, 255], i * 4));
  const t = new THREE.DataTexture(data, stops.length, 1, THREE.RGBAFormat);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
};

// shadow tone is a warm, slightly purple red (like MToon shade colour); short soft terminator
const SH: [number, number, number] = [0.6, 0.47, 0.5];
const MID: [number, number, number] = [0.84, 0.76, 0.76];
const LIT: [number, number, number] = [0.95, 0.94, 0.93];
const RAMP_SKIN = ramp([SH, SH, SH, SH, SH, MID, LIT, LIT, LIT, LIT]);
const RAMP_CLOTH = ramp([[0.55, 0.5, 0.56], [0.55, 0.5, 0.56], [0.55, 0.5, 0.56], [0.55, 0.5, 0.56], [0.55, 0.5, 0.56], [0.8, 0.77, 0.8], LIT, LIT, LIT, LIT]);
const RAMP_EYE = ramp([[0.82, 0.8, 0.84], LIT, LIT]);

const NO_OUTLINE = /^(Eye|Lashes|Teeth|Tongue|MouthIn)/;
const SKINLIKE = /^(Skin|Lips)/;

const toonMaterial = (src: THREE.MeshStandardMaterial) => {
  const name = src.name || '';
  const gradientMap = /^Eye/.test(name) ? RAMP_EYE : SKINLIKE.test(name) ? RAMP_SKIN : RAMP_CLOTH;
  const m = new THREE.MeshToonMaterial({
    name,
    color: src.color.clone(),
    map: src.map,
    gradientMap,
    side: src.side,
    transparent: src.transparent,
    opacity: src.opacity,
    alphaTest: src.alphaTest,
  });
  if (/^Lashes/.test(name)) m.color.setRGB(0.02, 0.015, 0.012);
  // anime eyes: a readable warm-brown iris around the dark pupil (source iris is almost black)
  if (/^Iris/.test(name)) {
    m.color.setRGB(0.42, 0.2, 0.08);
    m.emissive.setRGB(0.13, 0.055, 0.02);
  }
  if (/^Pupil/.test(name)) m.color.setRGB(0.03, 0.012, 0.006);
  if (/^Sclera/.test(name)) m.color.setRGB(0.86, 0.82, 0.78);
  // warmer, slightly deeper skin (sawo matang), closer to the Ayat #07 look
  if (SKINLIKE.test(name)) m.color.multiply(new THREE.Color(0.9, 0.78, 0.7));
  const rim = /^Eye|^Lashes|^Teeth|^Tongue|^MouthIn/.test(name) ? 0 : SKINLIKE.test(name) ? 0.22 : 0.16;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = {value: rim};
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uRim;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 vN = normalize(normal);
          float fr = 1.0 - clamp(dot(vN, normalize(vViewPosition)), 0.0, 1.0);
          float rimT = smoothstep(0.55, 0.85, fr);
          outgoingLight += diffuseColor.rgb * rimT * uRim * vec3(1.0, 0.9, 0.8);
          // anime look: light never burns the base colour out (soft knee above ~1.15x albedo)
          vec3 cap = diffuseColor.rgb * 1.0 + 0.015;
          outgoingLight = min(outgoingLight, cap + (outgoingLight - cap) * 0.08);
          outgoingLight = max(outgoingLight, vec3(0.0));
        }
        #include <opaque_fragment>`
      );
  };
  m.customProgramCacheKey = () => `toon-rim-${rim}`;
  return m;
};

const OUTLINE_PX = 2.1;
const makeOutlineMaterial = (color: THREE.ColorRepresentation) => {
  const m = new THREE.MeshBasicMaterial({color, side: THREE.BackSide});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPx = {value: OUTLINE_PX};
    sh.uniforms.uRes = {value: new THREE.Vector2(1080, 1920)};
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'uniform float uPx;\nuniform vec2 uRes;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          #if defined( USE_ENVMAP ) || defined( USE_SKINNING )
          vec3 oN = objectNormal;
          #else
          vec3 oN = normal;
          #endif
          vec3 nV = normalize(normalMatrix * oN);
          vec4 nC = projectionMatrix * vec4(nV, 0.0);
          vec2 dir = nC.xy;
          float l = length(dir);
          dir = l > 1e-5 ? dir / l : vec2(0.0);
          // slightly thinner far away, never thicker than uPx
          float w = uPx * clamp(2.6 / gl_Position.w, 0.55, 1.0);
          gl_Position.xy += dir * (2.0 * w / uRes) * gl_Position.w;
        }`
      );
  };
  m.customProgramCacheKey = () => 'toon-outline';
  return m;
};
export const OUTLINE_MAT = makeOutlineMaterial('#24160f');

/** Convert a cloned GLTF character in place: toon materials and outline hulls. */
export const toonify = (root: THREE.Object3D) => {
  const cache = new Map<THREE.Material, THREE.Material>();
  const conv = (mat: THREE.Material) => {
    if (!cache.has(mat)) cache.set(mat, (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ? toonMaterial(mat as THREE.MeshStandardMaterial) : mat);
    return cache.get(mat)!;
  };
  const hulls: [THREE.SkinnedMesh, THREE.Object3D][] = [];
  const vcCache = new Map<THREE.Material, THREE.MeshToonMaterial>();
  const headHulls: THREE.Mesh[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const srcName = ((Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material).name || '';
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(conv) : conv(mesh.material);
    // painted face detail (lips, nostrils, cheeks) lives in the vertex colours of the skin
    if ((SKINLIKE.test(srcName) || (/^Hair/.test(srcName))) && mesh.geometry.attributes.color && !Array.isArray(mesh.material)) {
      const base = mesh.material as THREE.MeshToonMaterial;
      const key = base as THREE.Material;
      let vc = vcCache.get(key);
      if (!vc) {
        vc = base.clone();
        vc.vertexColors = true;
        vc.onBeforeCompile = base.onBeforeCompile;
        vc.customProgramCacheKey = () => base.customProgramCacheKey() + '-vc';
        vcCache.set(key, vc);
      }
      mesh.material = vc;
    }
    // the head is parented to a bone (not skinned): give it its own outline hull
    if (!(o as THREE.SkinnedMesh).isSkinnedMesh && ((SKINLIKE.test(srcName) && mesh.morphTargetDictionary) || /^Hair/.test(srcName))) headHulls.push(mesh);
    // no self cast-shadows on skin (they read as dirt/beards in cel shading)
    if (SKINLIKE.test(srcName)) mesh.receiveShadow = false;
    // the khimar self-shadows into stair-step rings under close shadow maps: keep it clean like skin
    if (/^Hijab/.test(srcName)) mesh.receiveShadow = false;
    const sk = o as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh && !NO_OUTLINE.test(srcName) && o.parent) hulls.push([sk, o.parent]);
  });
  for (const hm of headHulls) {
    const hull = new THREE.Mesh(hm.geometry, OUTLINE_MAT);
    hull.name = hm.name + '_outline';
    hull.castShadow = false;
    hull.receiveShadow = false;
    if (hm.morphTargetInfluences) {
      hull.morphTargetInfluences = hm.morphTargetInfluences;
      hull.morphTargetDictionary = hm.morphTargetDictionary;
    }
    hm.add(hull);
  }
  for (const [sk, parent] of hulls) {
    const hull = new THREE.SkinnedMesh(sk.geometry, OUTLINE_MAT);
    hull.name = sk.name + '_outline';
    hull.bind(sk.skeleton, sk.bindMatrix);
    hull.position.copy(sk.position);
    hull.quaternion.copy(sk.quaternion);
    hull.scale.copy(sk.scale);
    hull.frustumCulled = false;
    hull.castShadow = false;
    hull.receiveShadow = false;
    if (sk.morphTargetInfluences) {
      hull.morphTargetInfluences = sk.morphTargetInfluences; // shared array: morphs follow
      hull.morphTargetDictionary = sk.morphTargetDictionary;
    }
    parent.add(hull);
  }
};
