import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, plasterTexture, prng, woodTexture} from '../warung/textures';
import {Box, Motes, SkyDome, V3} from '../r10/common';
import {makeClockFace, makeMonitorScreen} from '../r10/screens';
import {Fan, HeroPhone, NightCity, Rain, Steam, dropletTexture, facadeTextures, rainShadowTexture} from './kamarParts';
import {
  BED, DESK, EDGE, HERO, HERO_BASIS, LAMP, Look, ROOM, ROOM_CLOCK, WINDOW, frozen, lightningAt, rainAmount, roomClock, thumbAt, worldTime,
} from '../../scenes/r11/timeline';

type KLook = {sky: [string, string]; hemi: [string, string, number]; moon: number; lamp: number; win: number; city: number; fog: [string, number, number]; facade: number; exposure: number};
const LOOKS: Partial<Record<Look, KLook>> = {
  exterior: {sky: ['#0b1224', '#2a3550'], hemi: ['#4a5a88', '#151218', 0.32], moon: 0.9, lamp: 1, win: 1, city: 1, fog: ['#1a2236', 8, 120], facade: 1, exposure: 1},
  nightRoom: {sky: ['#0b1224', '#2a3550'], hemi: ['#3a4a78', '#151218', 0.26], moon: 1, lamp: 1, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  nightRoomTense: {sky: ['#0b1224', '#2a3550'], hemi: ['#3a4a78', '#151218', 0.2], moon: 1.1, lamp: 0.7, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  freeze: {sky: ['#0b1224', '#2a3550'], hemi: ['#5a6a98', '#151218', 0.35], moon: 1.2, lamp: 0.6, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  warmRoom: {sky: ['#0b1224', '#2a3550'], hemi: ['#4a5070', '#1c1612', 0.3], moon: 0.8, lamp: 1.25, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  macro: {sky: ['#0b1224', '#2a3550'], hemi: ['#3a4a78', '#151218', 0.26], moon: 1, lamp: 1, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  macroTense: {sky: ['#0b1224', '#2a3550'], hemi: ['#3a4a78', '#151218', 0.2], moon: 1, lamp: 0.7, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  macroWarm: {sky: ['#0b1224', '#2a3550'], hemi: ['#4a5070', '#1c1612', 0.3], moon: 0.8, lamp: 1.25, win: 1, city: 1, fog: ['#1a2236', 20, 200], facade: 1, exposure: 1},
  ending: {sky: ['#0a1430', '#33456e'], hemi: ['#5a6a98', '#151218', 0.34], moon: 1.1, lamp: 1, win: 1, city: 1.2, fog: ['#22304e', 30, 260], facade: 1, exposure: 1},
  sky: {sky: ['#081232', '#3a4f80'], hemi: ['#5a6a98', '#151218', 0.34], moon: 1.3, lamp: 1, win: 1, city: 1.2, fog: ['#22304e', 30, 260], facade: 1, exposure: 1},
};

const rnd = prng;

type Mats = Record<'facadeGlow' | 'wall' | 'floor' | 'ceiling' | 'wood' | 'woodDark' | 'frame' | 'sheet' | 'blanket' | 'pillow' | 'rug' | 'facade' | 'facadeFar' | 'sajadah' | 'calendar' | 'poster', THREE.Material> & {
  glass: THREE.MeshStandardMaterial; drops: THREE.MeshBasicMaterial; shadowTex: THREE.Texture;
};

const useMats = (): Mats =>
  useMemo(() => {
    const plaster = plasterTexture();
    plaster.repeat.set(2, 1);
    const tiles = canvasTex(512, 512, (g) => {
      g.fillStyle = '#d8d2c6';
      g.fillRect(0, 0, 512, 512);
      const r = rnd(4);
      for (let i = 0; i < 4000; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '120,110,100' : '255,255,250'},${r() * 0.08})`;
        g.fillRect(r() * 512, r() * 512, 3, 3);
      }
      g.strokeStyle = 'rgba(90,85,78,0.55)';
      g.lineWidth = 3;
      for (let k = 0; k <= 512; k += 128) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, 512);
        g.moveTo(0, k);
        g.lineTo(512, k);
        g.stroke();
      }
    });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(4, 4);
    const sheet = canvasTex(256, 256, (g) => {
      g.fillStyle = '#c9d6e3';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 10, 256);
    });
    const blanket = canvasTex(256, 256, (g) => {
      g.fillStyle = '#5b6f8f';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(240,220,190,0.45)';
      g.lineWidth = 6;
      for (let y = 20; y < 256; y += 48) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(256, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(30,40,60,0.35)';
      g.lineWidth = 3;
      for (let x = 24; x < 256; x += 48) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, 256);
        g.stroke();
      }
    });
    const rug = canvasTex(256, 256, (g) => {
      g.fillStyle = '#7a3b34';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#d9b77a';
      g.lineWidth = 8;
      g.strokeRect(14, 14, 228, 228);
      g.strokeStyle = 'rgba(217,183,122,0.5)';
      g.lineWidth = 3;
      g.strokeRect(34, 34, 188, 188);
      g.beginPath();
      g.moveTo(128, 40);
      g.lineTo(216, 128);
      g.lineTo(128, 216);
      g.lineTo(40, 128);
      g.closePath();
      g.stroke();
    });
    const sajadah = canvasTex(128, 256, (g) => {
      g.fillStyle = '#2f5f4a';
      g.fillRect(0, 0, 128, 256);
      g.strokeStyle = '#d6b45e';
      g.lineWidth = 5;
      g.strokeRect(8, 8, 112, 240);
      g.beginPath();
      g.moveTo(20, 80);
      g.quadraticCurveTo(64, 20, 108, 80);
      g.stroke();
    });
    const calendar = canvasTex(256, 360, (g) => {
      g.fillStyle = '#fbfaf5';
      g.fillRect(0, 0, 256, 360);
      g.fillStyle = '#c8443a';
      g.fillRect(0, 0, 256, 70);
      g.fillStyle = '#fff';
      g.font = '700 30px Inter';
      g.textAlign = 'center';
      g.fillText('DESEMBER 2026', 128, 46);
      g.fillStyle = '#5a6272';
      g.font = '600 18px Inter';
      for (let i = 0; i < 31; i++) {
        const d = (i + 2) % 7;
        const w = Math.floor((i + 2) / 7);
        g.fillStyle = d === 0 ? '#c8443a' : '#3a4050';
        g.fillText(String(i + 1), 24 + d * 35, 200 + w * 30);
      }
      g.fillStyle = '#7a8aa0';
      g.fillRect(20, 84, 216, 80);
    });
    const poster = canvasTex(256, 340, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 340);
      gr.addColorStop(0, '#f3c88a');
      gr.addColorStop(0.6, '#d2786a');
      gr.addColorStop(1, '#3a3a5a');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 340);
      g.fillStyle = '#2a2a40';
      g.beginPath();
      g.moveTo(0, 260);
      g.lineTo(80, 170);
      g.lineTo(140, 230);
      g.lineTo(200, 150);
      g.lineTo(256, 220);
      g.lineTo(256, 340);
      g.lineTo(0, 340);
      g.fill();
      g.fillStyle = '#fff6e0';
      g.beginPath();
      g.arc(180, 90, 28, 0, Math.PI * 2);
      g.fill();
    });
    const fac = facadeTextures(true, 9);
    const far = facadeTextures(false, 13);
    [fac.map, fac.emissive].forEach((t) => (t.anisotropy = 8));
    const shadowTex = rainShadowTexture();
    const drops = dropletTexture(5, 512, 512, 600);
    drops.wrapS = drops.wrapT = THREE.RepeatWrapping;
    return {
      wall: new THREE.MeshStandardMaterial({color: '#cfd3c4', map: plaster, roughness: 0.95}),
      floor: new THREE.MeshStandardMaterial({color: '#ffffff', map: tiles, roughness: 0.35, metalness: 0.05}),
      ceiling: new THREE.MeshStandardMaterial({color: '#e9e7e2', roughness: 1}),
      wood: new THREE.MeshStandardMaterial({color: '#c79a6a', map: woodTexture(3, 4), roughness: 0.6}),
      woodDark: new THREE.MeshStandardMaterial({color: '#7a5236', map: woodTexture(8, 3), roughness: 0.6}),
      frame: new THREE.MeshStandardMaterial({color: '#4a4e55', metalness: 0.5, roughness: 0.35}),
      sheet: new THREE.MeshStandardMaterial({color: '#ffffff', map: sheet, roughness: 0.95}),
      blanket: new THREE.MeshStandardMaterial({color: '#ffffff', map: blanket, roughness: 0.95}),
      pillow: new THREE.MeshStandardMaterial({color: '#eef0f2', roughness: 0.95}),
      rug: new THREE.MeshStandardMaterial({color: '#ffffff', map: rug, roughness: 1}),
      facade: new THREE.MeshBasicMaterial({map: fac.map, color: '#5a6176', alphaTest: 0.5, side: THREE.DoubleSide}),
      facadeGlow: new THREE.MeshBasicMaterial({map: fac.emissive, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: '#d8c8b0'}),
      facadeFar: new THREE.MeshStandardMaterial({map: far.map, emissiveMap: far.emissive, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 1, roughness: 0.9}),
      sajadah: new THREE.MeshStandardMaterial({color: '#ffffff', map: sajadah, roughness: 1}),
      calendar: new THREE.MeshStandardMaterial({color: '#ffffff', map: calendar, roughness: 0.8}),
      poster: new THREE.MeshStandardMaterial({color: '#ffffff', map: poster, roughness: 0.6}),
      glass: new THREE.MeshStandardMaterial({color: '#9fb4d6', transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.2, depthWrite: false}),
      drops: new THREE.MeshBasicMaterial({map: drops, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, color: '#c8d8f8'}),
      shadowTex,
    };
  }, []);

// a draped curtain panel (folds along x)
const Curtain: React.FC<{p: V3; w: number; h: number; color: string; seed: number}> = ({p, w, h, color, seed}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, h, 40, 6);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const r = rnd(seed);
    const ph = r() * 6;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin((x / w) * Math.PI * 9 + ph) * 0.03 * (1 + 0.3 * Math.sin(y * 2)));
    }
    g.computeVertexNormals();
    return g;
  }, [w, h, seed]);
  return (
    <mesh geometry={geo} position={p} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
};

// rumpled blanket over the legs (displaced box top)
const Blanket: React.FC<{mats: Mats}> = ({mats}) => {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(1.04, 0.1, 1.45, 24, 2, 30);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        // two leg ridges + soft wrinkles
        const legs = Math.exp(-Math.pow((x + 0.1) / 0.12, 2)) + Math.exp(-Math.pow((x - 0.13) / 0.12, 2));
        const toward = Math.min(1, Math.max(0, (z + 0.72) / 0.4));
        pos.setY(i, y + legs * 0.09 * toward + Math.sin(x * 21 + z * 7) * 0.012 + Math.sin(z * 13) * 0.008);
      }
      if (Math.abs(x) > 0.5) pos.setY(i, pos.getY(i) - 0.05);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return <mesh geometry={geo} material={mats.blanket} position={[(BED.x0 + BED.x1) / 2, BED.top + 0.03, BED.z1 - 0.72]} castShadow receiveShadow />;
};

// laptop on the desk (screen facing -x)
const Laptop: React.FC<{p: V3; tex: THREE.Texture; dim: number}> = ({p, tex, dim}) => (
  <group position={p} rotation={[0, -Math.PI / 2, 0]}>
    <Box p={[0, 0.008, 0]} s={[0.34, 0.016, 0.24]} c="#3a3d44" metal={0.4} rough={0.4} />
    <group position={[0, 0.016, -0.12]} rotation={[-0.32, 0, 0]}>
      <Box p={[0, 0.115, 0]} s={[0.34, 0.23, 0.01]} c="#3a3d44" metal={0.4} rough={0.4} />
      <mesh position={[0, 0.115, 0.0055]}>
        <planeGeometry args={[0.31, 0.2]} />
        <meshBasicMaterial map={tex} toneMapped={false} color={new THREE.Color(dim, dim, dim)} />
      </mesh>
    </group>
  </group>
);

export const KamarWorld: React.FC<{
  s: number; look: Look; phoneTex: THREE.Texture; hero: boolean; phoneOnBed: boolean; phoneGlow: number; inBed: boolean; buzz: number;
}> = ({s, look, phoneTex, hero, phoneOnBed, phoneGlow, inBed, buzz}) => {
  const L = LOOKS[look] ?? LOOKS.nightRoom!;
  const mats = useMats();
  const scene = useThree((st) => st.scene);
  const gl = useThree((st) => st.gl);
  const t = worldTime(s);
  const fz = frozen(s);
  const flash = lightningAt(s);
  scene.background = null;
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  gl.toneMappingExposure = L.exposure;
  const clock = useMemo(() => makeClockFace(), []);
  clock.draw(roomClock(s));
  const laptop = useMemo(() => makeMonitorScreen(), []);
  laptop.draw('21.40', 12);
  const winTarget = useMemo(() => new THREE.Object3D(), []);
  const lampTarget = useMemo(() => new THREE.Object3D(), []);
  // rain shadow pattern slides down the window
  mats.shadowTex.offset.set(0, (t * 0.03) % 1);
  (mats.drops.map as THREE.Texture).offset.set(0, -((t * 0.01) % 1));
  const rain = rainAmount(s);
  const wcx = (WINDOW.x0 + WINDOW.x1) / 2;
  const wcy = (WINDOW.y0 + WINDOW.y1) / 2;
  const ww = WINDOW.x1 - WINDOW.x0;
  const wh = WINDOW.y1 - WINDOW.y0;
  const Z0 = ROOM.z0;
  const thumb = thumbAt(s);
  const phoneOnBedPos: V3 = [EDGE.x + 0.32, BED.top + 0.115, EDGE.z - 0.3];
  return (
    <group>
      <SkyDome top={L.sky[0]} horizon={L.sky[1]} sunDir={[-0.08, 0.42, -1]} sunColor="#dfe6ff" sunSize={L.moon * 0.6} radius={300} />
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2] + flash * 1.2]} />
      {/* cool city / moon light through the window, carrying the rain-shadow pattern */}
      <primitive object={winTarget} position={[BED.x0 + 0.5, 0.9, -0.7]} />
      <spotLight
        position={[wcx + 0.3, 2.9, Z0 - 2.6]}
        target={winTarget}
        angle={0.55}
        penumbra={0.5}
        intensity={22 * L.win + flash * 60}
        distance={9}
        decay={1.5}
        color="#8ea6ff"
        map={mats.shadowTex}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {/* lightning from outside */}
      {flash > 0 && <directionalLight position={[-6, 12, -20]} intensity={flash * 3.5} color="#e4eaff" />}
      {/* desk lamp: warm pool + soft fill */}
      <primitive object={lampTarget} position={[LAMP[0] - 0.1, LAMP[1], LAMP[2] + 0.2]} />
      <spotLight position={[LAMP[0] - 0.12, LAMP[1] + 0.42, LAMP[2] + 0.06]} target={lampTarget} angle={0.9} penumbra={0.7} intensity={6 * L.lamp} distance={3} decay={1.6} color="#ffc07a" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />
      <pointLight position={[LAMP[0] - 0.3, LAMP[1] + 0.5, LAMP[2] + 0.4]} intensity={2.4 * L.lamp} distance={5.5} decay={1.4} color="#ffb76e" />
      {/* phone glow on his face */}
      {phoneGlow > 0 && (
        <pointLight position={inBed ? [BED.x0 + 0.5, 1.12, -0.98] : [EDGE.x, 0.98, EDGE.z + 0.42]} intensity={0.9 * phoneGlow * (hero ? 0.04 : 1)} distance={1.4} decay={2} color="#bcd2ff" />
      )}

      {/* ---------------- room shell ---------------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mats.floor}>
        <planeGeometry args={[ROOM.x1 - ROOM.x0, ROOM.z1 - ROOM.z0]} />
      </mesh>
      <Box p={[0, ROOM.h + 0.05, 0]} s={[4.2, 0.1, 3.8]} m={mats.ceiling} />
      <mesh position={[0.3, ROOM.h - 0.01, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 32]} />
        <meshStandardMaterial color="#f4f2ee" emissive="#000000" />
      </mesh>
      <Box p={[ROOM.x0 - 0.06, ROOM.h / 2, 0]} s={[0.12, ROOM.h, 3.84]} m={mats.wall} />
      <Box p={[ROOM.x1 + 0.06, ROOM.h / 2, 0]} s={[0.12, ROOM.h, 3.84]} m={mats.wall} />
      <Box p={[0, ROOM.h / 2, ROOM.z1 + 0.06]} s={[4.24, ROOM.h, 0.12]} m={mats.wall} />
      {/* skirting */}
      <Box p={[ROOM.x0 + 0.005, 0.05, 0]} s={[0.012, 0.1, 3.6]} c="#8a7a66" />
      <Box p={[ROOM.x1 - 0.005, 0.05, 0]} s={[0.012, 0.1, 3.6]} c="#8a7a66" />
      {/* back wall with the window opening */}
      <Box p={[(ROOM.x0 + WINDOW.x0) / 2, ROOM.h / 2, Z0 - 0.06]} s={[WINDOW.x0 - ROOM.x0 + 0.12, ROOM.h, 0.12]} m={mats.wall} />
      <Box p={[(WINDOW.x1 + ROOM.x1) / 2, ROOM.h / 2, Z0 - 0.06]} s={[ROOM.x1 - WINDOW.x1 + 0.12, ROOM.h, 0.12]} m={mats.wall} />
      <Box p={[wcx, WINDOW.y0 / 2, Z0 - 0.06]} s={[ww, WINDOW.y0, 0.12]} m={mats.wall} />
      <Box p={[wcx, (WINDOW.y1 + ROOM.h) / 2, Z0 - 0.06]} s={[ww, ROOM.h - WINDOW.y1, 0.12]} m={mats.wall} />
      {/* window frame: two sliding panes */}
      <Box p={[wcx, WINDOW.y0 + 0.02, Z0 - 0.05]} s={[ww + 0.04, 0.04, 0.16]} m={mats.frame} />
      <Box p={[wcx, WINDOW.y1 - 0.02, Z0 - 0.06]} s={[ww + 0.04, 0.04, 0.1]} m={mats.frame} />
      <Box p={[WINDOW.x0 + 0.02, wcy, Z0 - 0.06]} s={[0.04, wh, 0.1]} m={mats.frame} />
      <Box p={[WINDOW.x1 - 0.02, wcy, Z0 - 0.06]} s={[0.04, wh, 0.1]} m={mats.frame} />
      <Box p={[wcx, wcy, Z0 - 0.04]} s={[0.05, wh, 0.05]} m={mats.frame} />
      <Box p={[wcx + 0.03, wcy, Z0 - 0.08]} s={[0.05, wh, 0.05]} m={mats.frame} />
      <mesh position={[wcx, wcy, Z0 - 0.07]} material={mats.glass}>
        <planeGeometry args={[ww, wh]} />
      </mesh>
      <mesh position={[wcx, wcy, Z0 - 0.065]} material={mats.drops}>
        <planeGeometry args={[ww, wh]} />
      </mesh>
      {/* outside sill */}
      <Box p={[wcx, WINDOW.y0 - 0.04, Z0 - 0.2]} s={[ww + 0.2, 0.06, 0.18]} c="#8d8f94" />
      {/* curtains + rod */}
      <Box p={[wcx, WINDOW.y1 + 0.12, Z0 + 0.06]} s={[ww + 0.5, 0.02, 0.02]} c="#3a3a3e" metal={0.6} rough={0.3} />
      <Curtain p={[WINDOW.x0 - 0.05, (WINDOW.y1 + 0.1 + 0.6) / 2, Z0 + 0.08]} w={0.55} h={WINDOW.y1 + 0.1 - 0.6} color="#3f6b74" seed={1} />
      <Curtain p={[WINDOW.x1 + 0.1, (WINDOW.y1 + 0.1 + 0.6) / 2, Z0 + 0.08]} w={0.5} h={WINDOW.y1 + 0.1 - 0.6} color="#3f6b74" seed={2} />

      {/* ---------------- bed ---------------- */}
      <group>
        <Box p={[(BED.x0 + BED.x1) / 2, 0.16, (BED.z0 + BED.z1) / 2]} s={[1.04, 0.2, 2.04]} m={mats.woodDark} />
        {[[BED.x0 + 0.04, BED.z1 - 0.04], [BED.x1 - 0.04, BED.z1 - 0.04]].map(([x, z], i) => (
          <Box key={i} p={[x, 0.04, z]} s={[0.06, 0.08, 0.06]} m={mats.woodDark} />
        ))}
        <Box p={[(BED.x0 + BED.x1) / 2, (0.26 + BED.top) / 2, (BED.z0 + BED.z1) / 2]} s={[1.0, BED.top - 0.26, 2.0]} m={mats.sheet} />
        {/* headboard */}
        <Box p={[(BED.x0 + BED.x1) / 2, 0.58, BED.z0 - 0.02]} s={[1.08, 1.0, 0.05]} m={mats.woodDark} />
        {/* pillows + bolster (guling) */}
        <mesh position={[BED.x0 + 0.5, BED.top + 0.1, BED.z0 + 0.2]} rotation={[0.9, 0, 0]} scale={[0.36, 0.1, 0.2]} castShadow receiveShadow material={mats.pillow}>
          <sphereGeometry args={[1, 24, 14]} />
        </mesh>
        <mesh position={[BED.x0 + 0.12, BED.top + 0.09, (BED.z0 + BED.z1) / 2 - 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow material={mats.pillow}>
          <capsuleGeometry args={[0.085, 0.6, 8, 16]} />
        </mesh>
        <Blanket mats={mats} />
      </group>
      {/* phone lying on the bed */}
      {phoneOnBed && (
        <group position={[phoneOnBedPos[0] + buzz, phoneOnBedPos[1], phoneOnBedPos[2]]} rotation={[0, 0.5, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.075, 0.0085, 0.156]} />
            <meshStandardMaterial color="#1a1c21" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0046, 0]}>
            <planeGeometry args={[0.0695, 0.1475]} />
            <meshBasicMaterial map={phoneTex} toneMapped={false} color="#9da0a6" />
          </mesh>
          <pointLight position={[0, 0.06, 0]} intensity={0.25 * phoneGlow + 0.02} distance={0.8} decay={2} color="#cfe0ff" />
        </group>
      )}

      {/* ---------------- desk corner ---------------- */}
      <group>
        <Box p={[(DESK.x0 + DESK.x1) / 2, DESK.top - 0.015, (DESK.z0 + DESK.z1) / 2]} s={[DESK.x1 - DESK.x0, 0.03, DESK.z1 - DESK.z0]} m={mats.wood} />
        {[[DESK.x0 + 0.04, DESK.z0 + 0.04], [DESK.x0 + 0.04, DESK.z1 - 0.04], [DESK.x1 - 0.04, DESK.z0 + 0.04], [DESK.x1 - 0.04, DESK.z1 - 0.04]].map(([x, z], i) => (
          <Box key={i} p={[x, DESK.top / 2, z]} s={[0.04, DESK.top, 0.04]} m={mats.woodDark} />
        ))}
        <Laptop p={[DESK.x0 + 0.3, DESK.top, -0.72]} tex={laptop.tex} dim={0.5} />
        {/* lamp */}
        <group position={LAMP}>
          <mesh position={[0, 0.012, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.024, 24]} />
            <meshStandardMaterial color="#2a2c30" metalness={0.4} roughness={0.4} />
          </mesh>
          <Box p={[0, 0.2, 0.02]} s={[0.014, 0.38, 0.014]} r={[0.12, 0, 0]} c="#2a2c30" metal={0.5} rough={0.3} />
          <group position={[-0.06, 0.42, 0.06]} rotation={[0, 0, 0.6]}>
            <mesh castShadow>
              <coneGeometry args={[0.07, 0.11, 24, 1, true]} />
              <meshStandardMaterial color="#2a2c30" side={THREE.DoubleSide} metalness={0.4} roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.03, 0]}>
              <sphereGeometry args={[0.025, 16, 10]} />
              <meshBasicMaterial color="#fff1d0" toneMapped={false} />
            </mesh>
          </group>
        </group>
        {/* mug with steam, books, notes */}
        <mesh position={[DESK.x0 + 0.18, DESK.top + 0.05, -0.28]} castShadow>
          <cylinderGeometry args={[0.04, 0.036, 0.1, 20]} />
          <meshStandardMaterial color="#e9e4d8" roughness={0.4} />
        </mesh>
        <Steam p={[DESK.x0 + 0.18, DESK.top + 0.11, -0.28]} t={t} />
        {[0, 1, 2, 3].map((k) => (
          <Box key={k} p={[DESK.x1 - 0.14, DESK.top + 0.02 + k * 0.035, -0.28 + (k % 2) * 0.01]} s={[0.2, 0.032, 0.27]} r={[0, 0.1 * (k - 1.5), 0]} c={['#2f5f8f', '#c8443a', '#e8d9b0', '#3a6a4a'][k]} rough={0.8} />
        ))}
        {[0, 1, 2].map((k) => (
          <Box key={k} p={[ROOM.x1 - 0.005, 1.15 + (k % 2) * 0.09, -1.0 + k * 0.12]} s={[0.004, 0.075, 0.075]} r={[0, 0, 0.05 * (k - 1)]} c={['#f3e27a', '#f0a8c0', '#9ad0f0'][k]} />
        ))}
        {/* shelf with books above the desk */}
        <Box p={[ROOM.x1 - 0.12, 1.62, -0.75]} s={[0.24, 0.025, 0.9]} m={mats.wood} />
        {Array.from({length: 14}, (_, i) => (
          <Box key={i} p={[ROOM.x1 - 0.13, 1.74 + ((i * 7) % 5) * 0.006, -1.13 + i * 0.05]} s={[0.17, 0.2 + ((i * 13) % 7) * 0.012, 0.035]} c={['#7a2f2a', '#2f4a6a', '#c9a24a', '#3a5a3a', '#d8d0c0', '#5a3a6a'][i % 6]} rough={0.8} />
        ))}
        {/* chair with a folded prayer mat over the back */}
        <group position={[DESK.x0 - 0.3, 0, -0.75]} rotation={[0, Math.PI / 2, 0]}>
          <Box p={[0, 0.45, 0]} s={[0.42, 0.04, 0.42]} m={mats.wood} />
          {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z], i) => (
            <Box key={i} p={[x, 0.22, z]} s={[0.035, 0.45, 0.035]} m={mats.woodDark} />
          ))}
          <Box p={[0, 0.72, -0.19]} s={[0.42, 0.5, 0.03]} m={mats.wood} />
          <Box p={[0, 0.88, -0.19]} s={[0.36, 0.3, 0.07]} m={mats.sajadah} />
        </group>
        {/* backpack on the floor */}
        <mesh position={[DESK.x0 - 0.1, 0.2, 0.15]} scale={[0.17, 0.22, 0.12]} castShadow receiveShadow>
          <sphereGeometry args={[1, 20, 14]} />
          <meshStandardMaterial color="#2a3442" roughness={0.9} />
        </mesh>
      </group>

      {/* wardrobe + office shirt on a hanger */}
      <group>
        <Box p={[1.62, 1.0, 1.25]} s={[0.62, 2.0, 1.0]} m={mats.woodDark} />
        <Box p={[1.305, 1.0, 1.25]} s={[0.01, 1.9, 0.005]} c="#3a2a1e" />
        {[1.1, 1.4].map((z, i) => (
          <Box key={i} p={[1.3, 1.05, z]} s={[0.02, 0.12, 0.02]} c="#c9b27a" metal={0.6} rough={0.3} />
        ))}
        <group position={[1.28, 1.55, 0.95]} rotation={[0, -Math.PI / 2, 0]}>
          <Box p={[0, 0.05, 0]} s={[0.38, 0.015, 0.01]} c="#3a3a3e" />
          <Box p={[0, -0.28, 0]} s={[0.44, 0.62, 0.02]} c="#a9c0d8" rough={0.9} />
          <Box p={[-0.27, -0.12, 0]} s={[0.12, 0.3, 0.02]} r={[0, 0, 0.25]} c="#a9c0d8" rough={0.9} />
          <Box p={[0.27, -0.12, 0]} s={[0.12, 0.3, 0.02]} r={[0, 0, -0.25]} c="#a9c0d8" rough={0.9} />
        </group>
      </group>
      {/* door with a towel */}
      <Box p={[-0.55, 1.02, ROOM.z1 - 0.01]} s={[0.84, 2.04, 0.04]} m={mats.wood} />
      <Box p={[-0.2, 1.0, ROOM.z1 - 0.04]} s={[0.1, 0.03, 0.04]} c="#c9b27a" metal={0.6} rough={0.3} />
      <Box p={[-0.7, 1.45, ROOM.z1 - 0.045]} s={[0.36, 0.6, 0.02]} c="#d36a4a" rough={1} />
      {/* wall clock, calendar, poster */}
      <group position={ROOM_CLOCK} rotation={[0, Math.PI / 2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.03, 40]} />
          <meshStandardMaterial color="#2a2c30" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <circleGeometry args={[0.138, 48]} />
          <meshStandardMaterial map={clock.tex} roughness={0.5} />
        </mesh>
      </group>
      <mesh position={[ROOM.x0 + 0.005, 1.45, 0.75]} rotation={[0, Math.PI / 2, 0]} material={mats.calendar}>
        <planeGeometry args={[0.32, 0.45]} />
      </mesh>
      <mesh position={[ROOM.x1 - 0.008, 1.55, 0.25]} rotation={[0, -Math.PI / 2, 0]} material={mats.poster}>
        <planeGeometry args={[0.42, 0.56]} />
      </mesh>
      {/* rug + fan */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.004, 0.25]} material={mats.rug} receiveShadow>
        <planeGeometry args={[1.4, 1.0]} />
      </mesh>
      <Fan p={[0.55, 0, 0.95]} rotY={-2.3} t={t} />
      <Motes s={t} center={[-0.6, 1.4, -0.6]} size={[2.2, 1.6, 1.6]} n={110} opacity={0.22} color="#c8d6ff" px={4} />

      {/* ---------------- outside ---------------- */}
      <mesh position={[0, 1.5, Z0 - 0.125]} material={mats.facade}>
        <planeGeometry args={[28, 21]} />
      </mesh>
      <mesh position={[0, 1.5, Z0 - 0.135]} rotation={[0, Math.PI, 0]} scale={[-1, 1, 1]} material={mats.facadeGlow}>
        <planeGeometry args={[28, 21]} />
      </mesh>
      {/* the kos across the alley */}
      <mesh position={[-3, 1.5, Z0 - 15]} material={mats.facadeFar}>
        <planeGeometry args={[28, 21]} />
      </mesh>
      <pointLight position={[1, -4, Z0 - 6]} intensity={14} distance={16} decay={1.4} color="#ffb070" />
      <Rain t={t} box={[[-6, -4, Z0 - 9], [6, 6, Z0 - 0.35]]} n={1600} amount={rain} />
      <Rain t={t} box={[[-30, -9, -60], [30, 25, -16]]} n={1200} amount={rain} len={1.0} opacity={0.25} seed={8} />
      <NightCity glow={L.city} />
      {/* clouds and the moon (seen at the end) */}
      <mesh position={[-25, 52, -170]}>
        <sphereGeometry args={[4.2, 24, 16]} />
        <meshBasicMaterial color="#f1f3ff" toneMapped={false} fog={false} />
      </mesh>

      {/* hero phone + thumb for macro inserts */}
      {hero && <HeroPhone pos={HERO.pos} basis={HERO_BASIS} screen={phoneTex} thumb={thumb} glow={fz ? 0.9 : 1} buzz={buzz} />}
    </group>
  );
};
