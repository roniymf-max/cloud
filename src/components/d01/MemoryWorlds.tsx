// Ayat 6-8: three memories, drawn like a dream (soft light, haze; the grade and the frame blur
// are added by the scene). 6: a wooden house at dusk. 7: a crossroads in fog at night, then a warm
// light. 8: a small room, a low table, an empty plate, then a bowl of warm rice.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng, woodTexture} from '../warung/textures';
import {Box, Motes} from '../r10/common';
import {Steam} from '../r11/kamarParts';
import {Glow, Sky2, V3, lerpC, noiseTex} from './common';

const useMats = () =>
  useMemo(() => {
    const plank = woodTexture(11, 7);
    plank.wrapS = plank.wrapT = THREE.RepeatWrapping;
    plank.repeat.set(3, 1);
    const earth = noiseTex('#6a5440', 31, 0.18, 512, 1500, '#2a2018');
    earth.wrapS = earth.wrapT = THREE.RepeatWrapping;
    earth.repeat.set(6, 6);
    const plaster = noiseTex('#d6c7ad', 17, 0.09, 512, 800, '#7a6648');
    plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
    plaster.repeat.set(2, 1);
    const mat = canvasTex(512, 512, (g) => {
      // woven pandan mat (tikar)
      g.fillStyle = '#c9a86a';
      g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 16)
        for (let x = 0; x < 512; x += 16) {
          g.fillStyle = (x / 16 + y / 16) % 2 ? 'rgba(120,80,40,0.18)' : 'rgba(255,240,200,0.12)';
          g.fillRect(x, y, 16, 16);
        }
      g.strokeStyle = '#8a3a2a';
      g.lineWidth = 10;
      g.strokeRect(24, 24, 464, 464);
      g.strokeStyle = '#2f5a4a';
      g.lineWidth = 6;
      g.strokeRect(44, 44, 424, 424);
    });
    const asphalt = noiseTex('#2e3034', 41, 0.12, 512, 1600, '#101012');
    asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
    asphalt.repeat.set(8, 8);
    return {
      plank: new THREE.MeshStandardMaterial({map: plank, color: '#a07a56', roughness: 0.85}),
      earth: new THREE.MeshStandardMaterial({map: earth, roughness: 1}),
      plaster: new THREE.MeshStandardMaterial({map: plaster, roughness: 0.95}),
      mat: new THREE.MeshStandardMaterial({map: mat, roughness: 0.9}),
      asphalt: new THREE.MeshStandardMaterial({map: asphalt, roughness: 0.75}),
    };
  }, []);

/** a warm doorway: the opening glows from inside */
const LitOpening: React.FC<{p: V3; w: number; h: number; color: string; level: number}> = ({p, w, h, color, level}) => (
  <mesh position={p}>
    <planeGeometry args={[w, h]} />
    <meshBasicMaterial color={lerpC('#1a1208', color, level)} toneMapped={false} />
  </mesh>
);

// ---------------------------------------------------------------------------
// 6. dusk at a wooden house
// ---------------------------------------------------------------------------
export const Mem6World: React.FC<{s: number; cx: number; warm: number}> = ({s, cx, warm}) => {
  const M = useMats();
  return (
    <>
      <Sky2 zen="#2a2a4a" mid="#8a6a8a" hor="#f0a070" sunDir={[0.6, 0.02, -1]} sunColor="#ff9a60" sunGlow={0.9} center={[cx, 0, 0]} radius={900} />
      <hemisphereLight args={['#8a84b8', '#3a2a24', 0.55]} />
      <directionalLight position={[cx + 30, 6, -40]} target-position={[cx, 0, 0]} intensity={0.9} color="#ff9a6a" castShadow shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5} />
      {/* warm light from the doorway, growing as she comes to him */}
      <pointLight position={[cx - 2.2, 1.6, -0.6]} intensity={2.2 + 3 * warm} distance={7} decay={1.5} color="#ffb766" />
      <pointLight position={[cx + 0.6, 1.6, 1.6]} intensity={0.9 * warm} distance={4} decay={1.6} color="#ffcf9a" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, 0]} material={M.earth} receiveShadow>
        <planeGeometry args={[40, 40]} />
      </mesh>
      {/* house front (plank wall) with a doorway and a window */}
      <group position={[cx - 1.2, 0, -1.3]}>
        <mesh position={[-2.05, 1.4, 0]} material={M.plank} castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.8, 0.1]} />
        </mesh>
        <mesh position={[0.95, 1.4, 0]} material={M.plank} castShadow receiveShadow>
          <boxGeometry args={[3.7, 2.8, 0.1]} />
        </mesh>
        <mesh position={[-1.0, 2.45, 0]} material={M.plank}>
          <boxGeometry args={[0.65, 0.7, 0.1]} />
        </mesh>
        <LitOpening p={[-1.0, 1.05, -0.04]} w={0.65} h={2.1} color="#ffb36a" level={0.55 + 0.45 * warm} />
        <LitOpening p={[1.3, 1.5, 0.056]} w={0.9} h={0.7} color="#ffc27a" level={0.5 + 0.5 * warm} />
        {[-0.45, 0, 0.45].map((x, i) => (
          <Box key={i} p={[1.3 + x, 1.5, 0.07]} s={[0.03, 0.72, 0.02]} c="#4a3424" />
        ))}
        {/* roof eave */}
        <mesh position={[0, 2.95, 0.45]} rotation={[0.35, 0, 0]} castShadow>
          <boxGeometry args={[6.4, 0.06, 1.3]} />
          <meshStandardMaterial color="#6a3a2a" roughness={0.85} />
        </mesh>
        {/* porch step and a bench */}
        <Box p={[-1.0, 0.08, 0.35]} s={[1.0, 0.16, 0.5]} c="#7a6a58" />
        <Box p={[1.2, 0.42, 0.45]} s={[1.4, 0.06, 0.38]} c="#7a5a3a" />
        {[[0.6, 0.3], [1.8, 0.3], [0.6, 0.6], [1.8, 0.6]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.2, z]} s={[0.05, 0.4, 0.05]} c="#5a4028" />
        ))}
        {/* a hanging oil lamp */}
        <Box p={[-0.35, 2.35, 0.3]} s={[0.01, 0.3, 0.01]} c="#222" />
        <Glow p={[-0.35, 2.15, 0.3]} size={0.9} color="#ffb060" opacity={0.6 + 0.3 * warm} />
        <mesh position={[-0.35, 2.15, 0.3]}>
          <sphereGeometry args={[0.06, 12, 8]} />
          <meshBasicMaterial color="#ffd08a" toneMapped={false} />
        </mesh>
      </group>
      {/* banana plants and a fence */}
      {[-4.5, 3.6].map((x, i) => (
        <group key={i} position={[cx + x, 0, -0.4 - i]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 2.0, 8]} />
            <meshStandardMaterial color="#6a7a3a" roughness={0.8} />
          </mesh>
          {Array.from({length: 6}, (_, k) => (
            <mesh key={k} position={[0, 2.0, 0]} rotation={[0.9 + Math.sin(s + k) * 0.03, (k / 6) * 6.28, 0]}>
              <planeGeometry args={[0.5, 1.8]} />
              <meshStandardMaterial color="#4f7a2e" roughness={0.7} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
      <Motes s={s} center={[cx, 1.2, 0.4]} size={[4, 2, 3]} n={120} color="#ffd9a0" opacity={0.5} px={5} seed={13} />
    </>
  );
};

// ---------------------------------------------------------------------------
// 7. a crossroads in fog at night; a warm light appears down one road
// ---------------------------------------------------------------------------
export const Mem7World: React.FC<{s: number; cx: number; light: number}> = ({s, cx, light}) => {
  const M = useMats();
  const scene = useThree((st) => st.scene);
  const fog = useMemo(() => new THREE.FogExp2('#3a4558', 0.11), []);
  fog.color.set(lerpC('#3a4558', '#6a5a50', light * 0.5));
  fog.density = 0.12 - 0.03 * light;
  scene.fog = fog;
  const lamps: V3[] = [[cx - 3.2, 0, 2.2], [cx + 3.4, 0, -2.6], [cx - 3.0, 0, -7.5], [cx + 3.2, 0, 6.5]];
  return (
    <>
      <Sky2 zen="#1a2230" mid="#2a3444" hor="#3a4558" center={[cx, 0, 0]} radius={600} />
      <hemisphereLight args={['#5a6a88', '#1a1a20', 0.45]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, 0]} material={M.asphalt} receiveShadow>
        <planeGeometry args={[60, 60]} />
      </mesh>
      {/* the crossing: lane markings */}
      {Array.from({length: 10}, (_, i) => (
        <Box key={i} p={[cx, 0.005, -12 + i * 2.6]} s={[0.12, 0.01, 1.2]} c="#cfcabd" shadow={false} />
      ))}
      {Array.from({length: 10}, (_, i) => (
        <Box key={`h${i}`} p={[cx - 12 + i * 2.6, 0.005, 0.0]} s={[1.2, 0.01, 0.12]} c="#cfcabd" shadow={false} />
      ))}
      {/* dark houses at the corners */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <group key={i}>
          <Box p={[cx + sx * 7.5, 2.0, sz * 7.5]} s={[8, 4, 8]} c="#3a3a40" />
          <mesh position={[cx + sx * 7.5, 4.6, sz * 7.5]}>
            <coneGeometry args={[6.2, 1.6, 4]} />
            <meshStandardMaterial color="#2a2a30" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {/* street lamps: dim, haloed in the fog */}
      {lamps.map((p, i) => (
        <group key={i}>
          <Box p={[p[0], 2.0, p[2]]} s={[0.08, 4.0, 0.08]} c="#4a4e54" metal={0.4} rough={0.5} />
          <pointLight position={[p[0], 3.9, p[2]]} intensity={1.6} distance={7} decay={1.6} color="#d6e0ff" />
          <Glow p={[p[0], 3.9, p[2]]} size={2.2} color="#c8d6ff" opacity={0.55} />
        </group>
      ))}
      {/* a signpost at the corner, its arms pointing every way */}
      <group position={[cx + 1.4, 0, 1.2]}>
        <Box p={[0, 1.2, 0]} s={[0.06, 2.4, 0.06]} c="#5a5a5a" />
        {[0.3, 1.9, 3.4, 5.0].map((a, i) => (
          <Box key={i} p={[Math.sin(a) * 0.3, 2.1 - i * 0.16, Math.cos(a) * 0.3]} s={[0.6, 0.12, 0.02]} r={[0, a + Math.PI / 2, 0]} c="#e8e2d0" />
        ))}
      </group>
      {/* the guiding light: a lit doorway of a small mosque far down the road (-z) */}
      <group position={[cx, 0, -11]}>
        <Box p={[0, 2.0, -0.6]} s={[5, 4, 1]} c="#b8b0a0" />
        <mesh position={[0, 4.0, -0.6]}>
          <sphereGeometry args={[1.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#6a8a7a" roughness={0.5} />
        </mesh>
        <LitOpening p={[0, 1.2, -0.09]} w={1.2} h={2.2} color="#ffc070" level={0.08 + 0.92 * light} />
        <pointLight position={[0, 1.4, 0.6]} intensity={14 * light} distance={16} decay={1.3} color="#ffb766" />
        <Glow p={[0, 1.3, 0.2]} size={6 * (0.4 + light)} color="#ffb766" opacity={0.75 * light} />
        <Glow p={[-1.2, 2.6, 0.2]} size={1.4} color="#ffcf8a" opacity={0.8 * light} />
        <Glow p={[1.2, 2.6, 0.2]} size={1.4} color="#ffcf8a" opacity={0.8 * light} />
      </group>
      <Motes s={s} center={[cx, 1.5, -2]} size={[8, 3, 10]} n={200} color="#c8d6ff" opacity={0.35} px={4} seed={17} />
    </>
  );
};

// ---------------------------------------------------------------------------
// 8. a small room, a low table; an empty plate, then a bowl of warm rice
// ---------------------------------------------------------------------------
export const BOWL_AT = (cx: number): V3 => [cx + 0.13, 0.428, 0.0];
export const Mem8World: React.FC<{s: number; cx: number; warm: number; bowl: boolean}> = ({s, cx, warm, bowl}) => {
  const M = useMats();
  const flick = 0.92 + 0.08 * Math.sin(s * 9.1) * Math.sin(s * 3.7 + 1);
  const b = BOWL_AT(cx);
  return (
    <>
      <hemisphereLight args={['#6a6080', '#2a2018', 0.35 + 0.15 * warm]} />
      {/* the oil lamp on the table: low at first, then warm and full */}
      <pointLight position={[cx - 0.35, 0.62, -0.25]} intensity={(0.9 + 1.5 * warm) * flick} distance={5} decay={1.5} color="#ffb060" castShadow shadow-bias={-0.002} shadow-mapSize={[1024, 1024]} />
      <pointLight position={[cx + 1.2, 1.9, 1.4]} intensity={0.8 + 1.6 * warm} distance={6} decay={1.6} color="#ffd8a8" />
      {/* floor, mat, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, 0]} material={M.plank} receiveShadow>
        <planeGeometry args={[8, 8]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.004, 0]} material={M.mat} receiveShadow>
        <planeGeometry args={[2.4, 2.0]} />
      </mesh>
      <mesh position={[cx, 1.4, -1.6]} material={M.plaster} receiveShadow>
        <boxGeometry args={[6, 2.8, 0.1]} />
      </mesh>
      <mesh position={[cx - 2.2, 1.4, 0]} rotation={[0, Math.PI / 2, 0]} material={M.plaster} receiveShadow>
        <boxGeometry args={[6, 2.8, 0.1]} />
      </mesh>
      {/* a small window onto the night */}
      <mesh position={[cx + 0.9, 1.6, -1.54]}>
        <planeGeometry args={[0.8, 0.6]} />
        <meshBasicMaterial color="#1a2438" />
      </mesh>
      {[-0.4, 0, 0.4].map((x, i) => (
        <Box key={i} p={[cx + 0.9 + x, 1.6, -1.52]} s={[0.04, 0.64, 0.03]} c="#5a4028" />
      ))}
      {/* low table */}
      <group position={[cx + 0.05, 0, -0.05]}>
        <Box p={[0, 0.32, 0]} s={[0.9, 0.04, 0.6]} c="#7a5236" rough={0.6} />
        {[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.15, z]} s={[0.05, 0.3, 0.05]} c="#6a4428" />
        ))}
      </group>
      {/* an empty plate and a glass of water */}
      <mesh position={[cx - 0.08, 0.35, 0.08]} receiveShadow>
        <cylinderGeometry args={[0.11, 0.09, 0.015, 24]} />
        <meshStandardMaterial color="#efeae0" roughness={0.3} />
      </mesh>
      <mesh position={[cx - 0.28, 0.395, -0.12]}>
        <cylinderGeometry args={[0.032, 0.028, 0.1, 16]} />
        <meshPhysicalMaterial color="#dfefff" roughness={0.05} transmission={0.6} transparent opacity={0.6} />
      </mesh>
      {/* the oil lamp */}
      <group position={[cx - 0.35, 0.34, -0.25]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.1, 16]} />
          <meshStandardMaterial color="#8a6a3a" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <sphereGeometry args={[0.05, 16, 12]} />
          <meshPhysicalMaterial color="#fff4e0" roughness={0.1} transmission={0.5} transparent opacity={0.45} />
        </mesh>
        <Glow p={[0, 0.17, 0]} size={0.5 + 0.4 * warm} color="#ffb060" opacity={0.75 * flick} />
      </group>
      {/* the bowl of rice once it is set down, steaming */}
      {bowl && (
        <group position={b}>
          <mesh>
            <sphereGeometry args={[0.085, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#e9e2d2" roughness={0.35} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.004, 0]}>
            <sphereGeometry args={[0.078, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
            <meshStandardMaterial color="#fbf8f0" roughness={0.9} />
          </mesh>
          <Steam p={[0, 0.05, 0]} t={s} n={8} scale={1.6} />
        </group>
      )}
      <Motes s={s} center={[cx, 1.0, 0]} size={[3, 1.6, 2.5]} n={90} color="#ffd9a0" opacity={0.35 + 0.3 * warm} px={4} seed={19} />
    </>
  );
};
