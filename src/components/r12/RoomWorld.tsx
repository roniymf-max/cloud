// Raka's room tonight: a small rented room, bed along the left wall, a desk with a lamp, a low shelf,
// the window onto the city. A book on the nightstand under a film of dust. When he starts to read,
// golden arches and shelves of the old hall rise around him (ghost).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng, woodTexture} from '../warung/textures';
import {Box, Motes, V3} from '../r10/common';
import {NightCity} from '../r11/kamarParts';
import {archPath} from './HallWorld';
import {SPINE_COLORS, limePlaster, softDot} from './tex12';
import {RBED, RDESK, RROOM, RX, NIGHTSTAND} from '../../scenes/r12/layout';

export type RoomState = {s: number; lamp: number; ghost: number; dust: number; bookOnStand: boolean; phoneGlow: number; exterior?: boolean; swirl?: number; phoneAt?: V3};

export const RoomWorld: React.FC<RoomState> = ({s, lamp, ghost, dust, bookOnStand, phoneGlow, exterior = false, swirl = 0, phoneAt = [RX - 1.55, 0.98, 0.38]}) => {
  const scene = useThree((st) => st.scene);
  const M = useMemo(() => {
    const wall = limePlaster('#cdbfa6', 13);
    wall.wrapS = wall.wrapT = THREE.RepeatWrapping;
    wall.repeat.set(2, 1);
    const floor = woodTexture(7, 6);
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(2, 2);
    const blanket = canvasTex(256, 256, (g) => {
      g.fillStyle = '#3f5a48';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(230,220,190,0.35)';
      g.lineWidth = 4;
      for (let k = 0; k < 256; k += 32) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, 256);
        g.stroke();
      }
    });
    const cover = canvasTex(256, 360, (g) => {
      g.fillStyle = '#6a3a24';
      g.fillRect(0, 0, 256, 360);
      g.strokeStyle = '#d8b46a';
      g.lineWidth = 6;
      g.strokeRect(18, 18, 220, 324);
      g.fillStyle = '#d8b46a';
      g.font = '700 40px "Inter"';
      g.textAlign = 'center';
      g.fillText('SEJARAH', 128, 150);
      g.font = '600 26px "Inter"';
      g.fillText('ILMUWAN', 128, 192);
      g.fillText('MUSLIM', 128, 224);
    });
    const ghostMat = new THREE.MeshBasicMaterial({color: '#ffbf62', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false});
    const dustMat = new THREE.MeshBasicMaterial({
      map: canvasTex(512, 512, (g) => {
        const r = prng(9);
        // a soft grey film, thicker toward the edges, with fine specks
        const gr = g.createRadialGradient(256, 256, 60, 256, 256, 330);
        gr.addColorStop(0, 'rgba(190,182,166,0.10)');
        gr.addColorStop(1, 'rgba(190,182,166,0.30)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 5000; i++) {
          g.fillStyle = `rgba(215,205,185,${r() * 0.22})`;
          g.fillRect(r() * 512, r() * 512, 1, 1);
        }
      }),
      transparent: true,
      depthWrite: false,
    });
    return {
      wall: new THREE.MeshStandardMaterial({map: wall, roughness: 0.95}),
      floor: new THREE.MeshStandardMaterial({map: floor, color: '#9a6a44', roughness: 0.7}),
      wood: new THREE.MeshStandardMaterial({map: woodTexture(3, 3), color: '#8a6040', roughness: 0.7}),
      blanket: new THREE.MeshStandardMaterial({map: blanket, roughness: 0.95}),
      sheet: new THREE.MeshStandardMaterial({color: '#dfe4ea', roughness: 0.95}),
      cover: new THREE.MeshStandardMaterial({map: cover, roughness: 0.8}),
      ghost: ghostMat,
      dust: dustMat,
      glass: new THREE.MeshStandardMaterial({color: '#0e1626', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.25}),
      dot: softDot(),
    };
  }, []);
  // the ghost arches are drawn as glowing gold outlines (a thin tube along a pointed arch, plus an inner one)
  const arch = useMemo(() => {
    const tube = (span: number, spring: number) => {
      const {pts} = archPath(span, spring);
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q.x, q.y, 0)), false, 'centripetal');
      return new THREE.TubeGeometry(curve, 120, 0.012, 6, false);
    };
    return [tube(1.35, 1.9), tube(1.15, 1.75)];
  }, []);
  const shelfBooks = useMemo(() => {
    const r = prng(31);
    const out: {p: V3; s: V3; c: string}[] = [];
    for (let row = 0; row < 3; row++) {
      let x = -0.36;
      while (x < 0.34) {
        const w = 0.03 + r() * 0.03;
        const h = 0.18 + r() * 0.08;
        if (r() < 0.75) out.push({p: [x + w / 2, 0.05 + row * 0.34 + h / 2, 0], s: [w, h, 0.18], c: SPINE_COLORS[Math.floor(r() * SPINE_COLORS.length)]});
        x += w + 0.004 + (r() < 0.1 ? 0.06 : 0);
      }
    }
    return out;
  }, []);
  scene.fog = new THREE.Fog('#141a2a', 30, 300);
  scene.background = new THREE.Color('#0a0e18');
  M.ghost.opacity = ghost * 0.34;
  M.dust.opacity = 0.5 + 0.5 * Math.min(1, dust);
  const {x0, x1, z0, z1, h} = RROOM;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const flick = 1;
  return (
    <group>
      <hemisphereLight args={['#5a6a98', '#1a1410', 0.28 + 0.2 * ghost]} />
      {/* moonlight through the window */}
      <directionalLight position={[RX - 3, 6, -10]} target-position={[RX, 0, 0]} intensity={0.5} color="#a8b8ff" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
      {/* desk lamp */}
      <pointLight position={[RDESK.x0 + 0.25, 1.15, RDESK.z0 + 0.35]} intensity={lamp * 3.2 * flick} distance={6} decay={1.7} color="#ffbf73" castShadow shadow-bias={-0.002} />
      {/* phone glow on his face */}
      <pointLight position={[RX - 1.5, 1.0, 0.35]} intensity={phoneGlow * 0.5} distance={1.2} decay={2} color="#9fc0ff" />
      {/* the old hall's warmth while he reads */}
      <pointLight position={[RX - 1.2, 1.9, 0.8]} intensity={ghost * 2.4} distance={5} decay={1.6} color="#ffcf7a" />

      {/* shell */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} material={M.floor} receiveShadow>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, h, cz]} material={M.wall}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
      </mesh>
      <mesh position={[x0, h / 2, cz]} rotation={[0, Math.PI / 2, 0]} material={M.wall} receiveShadow>
        <planeGeometry args={[z1 - z0, h]} />
      </mesh>
      <mesh position={[x1, h / 2, cz]} rotation={[0, -Math.PI / 2, 0]} material={M.wall} receiveShadow>
        <planeGeometry args={[z1 - z0, h]} />
      </mesh>
      {!exterior && (
        <mesh position={[cx, h / 2, z1]} rotation={[0, Math.PI, 0]} material={M.wall}>
          <planeGeometry args={[x1 - x0, h]} />
        </mesh>
      )}
      {/* back wall with a window opening (x RX-0.7..RX+0.7, y 1.0..2.2) */}
      {[
        [x0, RX - 0.7, 0, h],
        [RX + 0.7, x1, 0, h],
        [RX - 0.7, RX + 0.7, 0, 1.0],
        [RX - 0.7, RX + 0.7, 2.2, h],
      ].map(([a, b, y0, y1], k) => (
        <mesh key={k} position={[(a + b) / 2, (y0 + y1) / 2, z0]} material={M.wall} receiveShadow>
          <planeGeometry args={[b - a, y1 - y0]} />
        </mesh>
      ))}
      <mesh position={[RX, 1.6, z0 - 0.02]} material={M.glass}>
        <planeGeometry args={[1.4, 1.2]} />
      </mesh>
      {[[RX, 1.0], [RX, 2.2], [RX, 1.6]].map(([x, y], k) => (
        <Box key={'h' + k} p={[x, y, z0 + 0.02]} s={[1.46, 0.05, 0.06]} c="#e8e2d6" />
      ))}
      {[RX - 0.72, RX, RX + 0.72].map((x, k) => (
        <Box key={'v' + k} p={[x, 1.6, z0 + 0.02]} s={[0.05, 1.25, 0.06]} c="#e8e2d6" />
      ))}
      {/* curtain */}
      <Box p={[RX - 0.95, 1.55, z0 + 0.1]} s={[0.4, 1.6, 0.05]} c="#7a5a3a" rough={1} />
      {!exterior && (
        <group position={[RX, 0, 0]}>
          <NightCity glow={1} groundY={-9} />
        </group>
      )}

      {/* bed */}
      <Box p={[(RBED.x0 + RBED.x1) / 2, 0.15, (RBED.z0 + RBED.z1) / 2]} s={[RBED.x1 - RBED.x0, 0.3, RBED.z1 - RBED.z0]} m={M.wood} />
      <Box p={[(RBED.x0 + RBED.x1) / 2, 0.4, (RBED.z0 + RBED.z1) / 2]} s={[RBED.x1 - RBED.x0 - 0.04, 0.2, RBED.z1 - RBED.z0 - 0.04]} m={M.sheet} />
      <Box p={[(RBED.x0 + RBED.x1) / 2, 0.515, (RBED.z0 + RBED.z1) / 2 - 0.3]} s={[RBED.x1 - RBED.x0 - 0.02, 0.05, (RBED.z1 - RBED.z0) * 0.62]} m={M.blanket} />
      <Box p={[(RBED.x0 + RBED.x1) / 2, 0.56, RBED.z0 + 0.25]} s={[0.6, 0.12, 0.34]} c="#e8ecf0" rough={1} />
      <Box p={[(RBED.x0 + RBED.x1) / 2, 0.75, RBED.z0 + 0.03]} s={[RBED.x1 - RBED.x0, 0.6, 0.06]} m={M.wood} />

      {/* nightstand with the book (and dust) */}
      <Box p={[NIGHTSTAND.x, 0.25, NIGHTSTAND.z]} s={[0.42, 0.5, 0.38]} m={M.wood} />
      {bookOnStand && (
        <group position={[NIGHTSTAND.x, 0.52, NIGHTSTAND.z]} rotation={[0, 0.25, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.17, 0.035, 0.24]} />
            <meshStandardMaterial color="#e8dcc0" />
          </mesh>
          <mesh position={[0, 0.0185, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.cover}>
            <planeGeometry args={[0.175, 0.245]} />
          </mesh>
          <mesh position={[0, 0.0195, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.dust} visible={dust > 0.01}>
            <planeGeometry args={[0.18, 0.25]} />
          </mesh>
        </group>
      )}
      {/* a charger cable and a mug */}
      <mesh position={[NIGHTSTAND.x + 0.12, 0.55, NIGHTSTAND.z - 0.1]}>
        <cylinderGeometry args={[0.04, 0.035, 0.09, 16]} />
        <meshStandardMaterial color="#c9503a" roughness={0.5} />
      </mesh>

      {/* desk, chair, lamp, closed laptop */}
      <Box p={[(RDESK.x0 + RDESK.x1) / 2, RDESK.top - 0.02, (RDESK.z0 + RDESK.z1) / 2]} s={[RDESK.x1 - RDESK.x0, 0.04, RDESK.z1 - RDESK.z0]} m={M.wood} />
      {[[RDESK.x0 + 0.04, RDESK.z0 + 0.04], [RDESK.x1 - 0.04, RDESK.z0 + 0.04], [RDESK.x0 + 0.04, RDESK.z1 - 0.04], [RDESK.x1 - 0.04, RDESK.z1 - 0.04]].map(([x, z], k) => (
        <Box key={k} p={[x, (RDESK.top - 0.04) / 2, z]} s={[0.04, RDESK.top - 0.04, 0.04]} m={M.wood} />
      ))}
      <Box p={[RDESK.x0 + 0.45, RDESK.top + 0.012, RDESK.z0 + 0.75]} s={[0.34, 0.02, 0.24]} c="#9aa0a8" metal={0.6} rough={0.35} />
      <group position={[RDESK.x0 + 0.25, RDESK.top, RDESK.z0 + 0.3]}>
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.07, 0.08, 0.02, 16]} />
          <meshStandardMaterial color="#2a2a2a" />
        </mesh>
        <mesh position={[0.02, 0.2, 0]} rotation={[0, 0, -0.2]}>
          <cylinderGeometry args={[0.008, 0.008, 0.4, 6]} />
          <meshStandardMaterial color="#2a2a2a" />
        </mesh>
        <mesh position={[0.08, 0.38, 0]} rotation={[0, 0, 0.6]}>
          <coneGeometry args={[0.08, 0.12, 16, 1, true]} />
          <meshStandardMaterial color="#e8d8b0" emissive="#ffbf73" emissiveIntensity={lamp * 0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {/* low shelf on the back wall right of the window */}
      <group position={[RX + 1.35, 0, z0 + 0.18]}>
        <Box p={[0, 0.5, -0.08]} s={[0.8, 1.0, 0.03]} m={M.wood} />
        {[0, 1, 2, 3].map((q) => (
          <Box key={q} p={[0, 0.02 + q * 0.34 - (q === 3 ? 0.04 : 0), 0]} s={[0.8, 0.03, 0.2]} m={M.wood} />
        ))}
        <Box p={[-0.39, 0.5, 0]} s={[0.03, 1.0, 0.2]} m={M.wood} />
        <Box p={[0.39, 0.5, 0]} s={[0.03, 1.0, 0.2]} m={M.wood} />
        {shelfBooks.map((b, k) => (
          <Box key={'b' + k} p={b.p} s={b.s} c={b.c} />
        ))}
      </group>
      {dust > 0 && <Motes s={s} center={[NIGHTSTAND.x, 0.9, NIGHTSTAND.z]} size={[0.8, 0.8, 0.8]} n={70} color="#ffe2b8" opacity={0.5 * dust} seed={3} px={4} />}

      {/* outside: the building's facade around the window (seen when the camera leaves the room) */}
      {exterior && (
        <group>
          {[
            [RX - 9, RX - 0.7, -12, 14],
            [RX + 0.7, RX + 9, -12, 14],
            [RX - 0.7, RX + 0.7, -12, 1.0],
            [RX - 0.7, RX + 0.7, 2.2, 14],
          ].map(([a, b, y0, y1], k) => (
            <Box key={'f' + k} p={[(a + b) / 2, (y0 + y1) / 2, z0 - 0.13]} s={[b - a, y1 - y0, 0.22]} c="#8d8a86" rough={0.95} />
          ))}
          {FACADE_WINDOWS.map((w, k) => (
            <mesh key={'w' + k} position={[RX + w[0], w[1], z0 - 0.25]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[1.3, 1.1]} />
              <meshBasicMaterial color={w[2]} toneMapped={false} />
            </mesh>
          ))}
          <mesh position={[RX, 1.6, z0 - 0.03]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.4, 1.2]} />
            <meshStandardMaterial color="#0e1626" roughness={0.05} metalness={0.3} transparent opacity={0.18} />
          </mesh>
        </group>
      )}
      {/* books spiralling out of the phone (the whole world's library in one hand) */}
      {swirl > 0 && <BookSwirl t={swirl} s={s} at={phoneAt} dot={M.dot} />}

      {/* ghost of the old hall: golden arches along the walls, rising */}
      {ghost > 0 && (
        <group>
          {[-1.2, 0, 1.2].map((z, k) => (
            <group key={k} position={[x0 + 0.05, -2.4 * (1 - ghost), z]} rotation={[0, Math.PI / 2, 0]} scale={[1, 0.8, 1]}>
              <mesh geometry={arch[0]} material={M.ghost} />
              <mesh geometry={arch[1]} material={M.ghost} />
            </group>
          ))}
          {[-0.4, 0.9].map((x, k) => (
            <group key={'b' + k} position={[RX + x, -2.4 * (1 - ghost), z0 + 0.05]} scale={[1, 0.8, 1]}>
              <mesh geometry={arch[0]} material={M.ghost} />
              <mesh geometry={arch[1]} material={M.ghost} />
            </group>
          ))}
          <Motes s={s} center={[RX - 0.8, 1.4, 0]} size={[3, 2.4, 3]} n={260} color="#ffd38a" opacity={0.8 * ghost} seed={21} px={6} />
        </group>
      )}
    </group>
  );
};

/** other windows on the facade: [x offset, y, colour] (lit or dark) */
const FACADE_WINDOWS: [number, number, string][] = [
  [-3.6, 1.6, '#3a2f22'], [3.6, 1.6, '#e6b874'], [-7.2, 1.6, '#c99a5a'], [7.2, 1.6, '#2a2620'],
  [0, -1.6, '#d9a865'], [-3.6, -1.6, '#2a2620'], [3.6, -1.6, '#2a2620'], [-7.2, -1.6, '#e8c27e'], [7.2, -1.6, '#b98a50'],
  [0, -4.8, '#2a2620'], [-3.6, -4.8, '#cf9e5e'], [3.6, -4.8, '#2a2620'], [7.2, -4.8, '#e0b070'],
  [0, 4.8, '#2a2620'], [-3.6, 4.8, '#c48e50'], [3.6, 4.8, '#2a2620'], [-7.2, 4.8, '#2a2620'], [7.2, 4.8, '#d6a462'],
  [0, -8.0, '#d39f60'], [-3.6, -8.0, '#2a2620'], [3.6, -8.0, '#c7955a'],
];

const BookSwirl: React.FC<{t: number; s: number; at: V3; dot: THREE.Texture}> = ({t, s, at, dot}) => {
  const books = useMemo(() => {
    const r = prng(77);
    return Array.from({length: 34}, (_, i) => ({
      d: (i / 34) * 0.7, // launch delay (fraction of t)
      a0: r() * Math.PI * 2,
      rad: 0.25 + r() * 0.7,
      h: 0.3 + r() * 1.1,
      spin: 1.5 + r() * 2,
      c: SPINE_COLORS[i % SPINE_COLORS.length],
      sz: 0.6 + r() * 0.5,
    }));
  }, []);
  return (
    <group>
      {books.map((b, i) => {
        const k = Math.min(1, Math.max(0, (t - b.d) / 0.3));
        if (k <= 0) return null;
        const e = 1 - Math.pow(1 - k, 2);
        const a = b.a0 + s * b.spin * 0.6;
        const r = b.rad * e;
        const p: V3 = [at[0] + Math.cos(a) * r, at[1] + 0.05 + b.h * e, at[2] + Math.sin(a) * r];
        return (
          <group key={i} position={p} rotation={[s * b.spin, a, s * 0.7]} scale={b.sz * (0.3 + 0.7 * e)}>
            <mesh>
              <boxGeometry args={[0.1, 0.03, 0.14]} />
              <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={0.25} roughness={0.7} />
            </mesh>
            <mesh position={[0.008, 0, 0]}>
              <boxGeometry args={[0.096, 0.022, 0.132]} />
              <meshStandardMaterial color="#efe4c8" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
      <pointLight position={[at[0], at[1] + 0.3, at[2]]} intensity={1.2 * t} distance={2} decay={2} color="#cfe0ff" />
      <Motes s={s} center={[at[0], at[1] + 0.6, at[2]]} size={[1.4, 1.4, 1.4]} n={120} color="#d8e6ff" opacity={0.6 * Math.min(1, t * 3)} seed={12} px={5} />
      <mesh visible={false}>
        <planeGeometry args={[0.01, 0.01]} />
        <meshBasicMaterial map={dot} />
      </mesh>
    </group>
  );
};
