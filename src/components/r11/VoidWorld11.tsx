import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng} from '../warung/textures';
import {Box, LightCone, Motes, V3} from '../r10/common';
import {bubble11, glowWordTexture} from './screens11';
import {ALT_BUBBLES, Look, SARC, SARC_WORDS, SET_X, SMIRK, wordLife} from '../../scenes/r11/timeline';

const V = SET_X.void;
const rnd = prng;

type VLook = {bg: string; key: string; rim: string; floor: string; fog: [number, number]};
const VLOOKS: Partial<Record<Look, VLook>> = {
  voidRed: {bg: '#0c0405', key: '#ff6a55', rim: '#ff2a2a', floor: '#ff4a3a', fog: [5, 16]},
  voidGold: {bg: '#07060a', key: '#ffd28a', rim: '#ffb84a', floor: '#ffcf7a', fog: [6, 18]},
  void: {bg: '#05070d', key: '#9fb6ff', rim: '#6f8cff', floor: '#8fb2ff', fog: [5, 15]},
  voidAlt: {bg: '#07040d', key: '#c78cff', rim: '#ff4aa8', floor: '#b07aff', fog: [5, 15]},
};

/** the open book of light (no figure: only light, pages and the sentence) */
export const BOOK: V3 = [V, 3.0, -1.35];
const PAGE_W = 0.5;
const PAGE_H = 0.68;

const spriteTex = () =>
  canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.3, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });

const makePage = (right: boolean) => {
  const W = 512;
  const H = 700;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = -1;
  const draw = (chars: number) => {
    if (chars === last) return;
    last = chars;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(right ? 120 : 392, 350, 40, right ? 160 : 352, 350, 520);
    gr.addColorStop(0, '#fff8e4');
    gr.addColorStop(1, '#f1d9a6');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // gilded border
    g.strokeStyle = 'rgba(196,140,50,0.75)';
    g.lineWidth = 5;
    g.strokeRect(26, 26, W - 52, H - 52);
    g.lineWidth = 2;
    g.strokeRect(38, 38, W - 76, H - 76);
    // gutter shade
    const sh = g.createLinearGradient(right ? 0 : W, 0, right ? 70 : W - 70, 0);
    sh.addColorStop(0, 'rgba(150,100,40,0.35)');
    sh.addColorStop(1, 'rgba(150,100,40,0)');
    g.fillStyle = sh;
    g.fillRect(0, 0, W, H);
    if (!right) {
      // already-written lines, abstract (unreadable strokes of light)
      const r = rnd(12);
      for (let y = 90; y < H - 70; y += 38) {
        let x = 70;
        while (x < W - 90) {
          const w = 20 + r() * 70;
          g.fillStyle = `rgba(170,115,40,${0.25 + r() * 0.2})`;
          g.fillRect(x, y, Math.min(w, W - 70 - x), 5);
          x += w + 12;
        }
      }
      return;
    }
    // the sentence, inscribed letter by letter
    const text = (SARC + SMIRK).slice(0, chars);
    g.font = 'italic 600 40px Inter, "Noto Color Emoji"';
    g.textBaseline = 'alphabetic';
    const words = text.split(' ');
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > W - 150 && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    if (line) lines.push(line);
    g.shadowColor = 'rgba(255,170,40,0.9)';
    g.shadowBlur = 14;
    g.fillStyle = '#7a4a12';
    lines.forEach((l, i) => g.fillText(l, 76, 150 + i * 62));
    g.shadowBlur = 0;
    lines.forEach((l, i) => g.fillText(l, 76, 150 + i * 62));
    tex.needsUpdate = true;
  };
  return {tex, draw};
};

const LAUGH_LINES = [
  ['wkwkwk 😂', 'parah 🤣'],
  ['😂😂😂'],
  ['HAHAHA 🤣', 'kena banget'],
  ['ngakak 😂😂'],
  ['🤭🤭', 'pedes juga'],
  ['wkwk sindiran 😂'],
  ['😆😆', 'mantul'],
  ['🤣🤣🤣'],
];
const laughScreen = (lines: string[], seed: number) =>
  canvasTex(270, 572, (g) => {
    g.fillStyle = '#10141c';
    g.fillRect(0, 0, 270, 572);
    g.fillStyle = '#1b2230';
    g.fillRect(0, 0, 270, 70);
    const r = rnd(seed);
    g.font = '600 24px Inter, "Noto Color Emoji"';
    let y = 130 + r() * 60;
    lines.forEach((l, i) => {
      const w = Math.min(230, g.measureText(l).width + 36);
      const x = i % 2 ? 270 - w - 14 : 14;
      g.fillStyle = i % 2 ? '#2f6fe8' : '#f4f4f0';
      g.beginPath();
      g.roundRect(x, y, w, 52, 20);
      g.fill();
      g.fillStyle = i % 2 ? '#fff' : '#1d2230';
      g.fillText(l, x + 18, y + 34);
      y += 76;
    });
    // big laughing emoji glow
    g.font = '120px "Noto Color Emoji"';
    g.fillText(['😂', '🤣', '😆'][seed % 3], 70, 470);
  });

export const VoidWorld11: React.FC<{s: number; look: Look; book: boolean; laugh: boolean; alt: boolean; altTex: THREE.Texture}> = ({s, look, book, laugh, alt, altTex}) => {
  const L = VLOOKS[look] ?? VLOOKS.void!;
  const scene = useThree((st) => st.scene);
  const camera = useThree((st) => st.camera);
  scene.fog = new THREE.Fog(L.bg, L.fog[0], L.fog[1]);
  scene.background = new THREE.Color(L.bg);
  const target = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(() => {
    const sprite = spriteTex();
    const words = SARC_WORDS.map((w) => {
      const red = glowWordTexture(w, '#fff4f0', '#ff3a2a');
      const gold = glowWordTexture(w, '#fff8e8', '#ffb43a');
      const ash = glowWordTexture(w, '#b9b4ae', '#3a3a40');
      const mk = (t: THREE.Texture) => new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
      return {w, aspect: red.aspect, red: mk(red.tex), gold: mk(gold.tex), ash: mk(ash.tex)};
    });
    const floorTex = canvasTex(512, 512, (g) => {
      const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.3)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, 512);
    });
    // particles: dust (crumble) + streams into the book + book sparkles
    const NW = SARC_WORDS.length;
    const PER = 46;
    const mkPts = (n: number, color: string, px: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const mat = new THREE.PointsMaterial({size: px, sizeAttenuation: false, map: sprite, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color, toneMapped: false});
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      return {geo, mat, pts};
    };
    const r = rnd(21);
    const seeds = Array.from({length: NW * PER}, () => [r(), r(), r(), r()]);
    const dust = mkPts(NW * PER, '#d8cfc4', 5);
    const stream = mkPts(NW * 30, '#ffd38a', 6);
    const spark = mkPts(160, '#ffe7b0', 5);
    const left = makePage(false);
    const right = makePage(true);
    const leftMat = new THREE.MeshBasicMaterial({map: left.tex, toneMapped: false, side: THREE.DoubleSide});
    const rightMat = new THREE.MeshBasicMaterial({map: right.tex, toneMapped: false, side: THREE.DoubleSide});
    const halo = new THREE.SpriteMaterial({map: sprite, color: '#ffcf80', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false});
    const phones = LAUGH_LINES.map((l, i) => new THREE.MeshBasicMaterial({map: laughScreen(l, i + 3), toneMapped: false}));
    const altB = ALT_BUBBLES.filter(([w]) => w !== 'me').map(([who, text, , at], i) => {
      const b = bubble11(who, text, false);
      return {at, aspect: b.aspect, mat: new THREE.MeshBasicMaterial({map: b.tex, transparent: true, depthWrite: false, toneMapped: false}), i};
    });
    return {words, floorTex, seeds, dust, stream, spark, PER, left, right, leftMat, rightMat, halo, phones, altB};
  }, []);
  const t = s;
  const n = data.words.length;
  // ring position of word i
  const ringPos = (i: number): V3 => {
    const a = -1.3 + (i / (n - 1)) * 2.6 + Math.sin(t * 0.25) * 0.08;
    const rr = 0.95 + 0.08 * Math.sin(i * 1.7);
    return [V + Math.sin(a) * rr, 1.55 + 0.42 * Math.sin(i * 1.3 + 0.6) + Math.sin(t * 0.9 + i) * 0.03, Math.cos(a) * rr * 0.7 + 0.15];
  };
  const HAND: V3 = [V + 0.05, 1.12, 0.32];
  const wordPos = (i: number): V3 => {
    const life = wordLife(s, i);
    const k = Math.min(1, Math.max(0, (s - life.born) / 1.1));
    const e = 1 - Math.pow(1 - k, 3);
    const p = ringPos(i);
    return [HAND[0] + (p[0] - HAND[0]) * e, HAND[1] + (p[1] - HAND[1]) * e, HAND[2] + (p[2] - HAND[2]) * e];
  };
  const gold = look === 'voidGold';
  const ashy = s >= 54.9;
  // book state
  const open = Math.min(1, Math.max(0, (s - 42.3) / 1.6));
  const openE = 1 - Math.pow(1 - open, 3);
  const written = Math.round(Math.min(1, Math.max(0, (s - 46.95) / 2.2)) * (SARC + SMIRK).length);
  data.left.draw(0);
  data.right.draw(written);
  // dust + streams
  const dArr = data.dust.geo.attributes.position.array as Float32Array;
  const sArr = data.stream.geo.attributes.position.array as Float32Array;
  let anyDust = false;
  data.words.forEach((_, i) => {
    const life = wordLife(s, i);
    const p = wordPos(i);
    const h = 0.12;
    const wdt = h * data.words[i].aspect;
    for (let j = 0; j < data.PER; j++) {
      const [a, b, c, d] = data.seeds[i * data.PER + j];
      const k = life.dying;
      const o = (i * data.PER + j) * 3;
      if (k <= 0 || k > 1.2) {
        dArr[o] = dArr[o + 1] = dArr[o + 2] = 9999;
        continue;
      }
      anyDust = true;
      const delay = a * 0.35;
      const kk = Math.max(0, k - delay);
      dArr[o] = p[0] + (a - 0.5) * wdt + kk * (0.25 + b * 0.3);
      dArr[o + 1] = p[1] + (b - 0.5) * h - kk * kk * (0.5 + c * 0.6) + kk * 0.1;
      dArr[o + 2] = p[2] + (c - 0.5) * 0.05 + kk * (d - 0.5) * 0.3;
    }
    for (let j = 0; j < 30; j++) {
      const o = (i * 30 + j) * 3;
      if (!(book && s >= 46.8 && s < 50.5)) {
        sArr[o] = sArr[o + 1] = sArr[o + 2] = 9999;
        continue;
      }
      const u = (s * 0.7 + j / 30 + i * 0.13) % 1;
      const tgt: V3 = [BOOK[0] + 0.06 + (i % 4) * 0.08, BOOK[1] + 0.12 - Math.floor(i / 4) * 0.06, BOOK[2] + 0.08];
      const curl = Math.sin(u * Math.PI) * 0.25;
      sArr[o] = p[0] + (tgt[0] - p[0]) * u + Math.sin(j * 2.1 + s * 3) * curl * 0.3;
      sArr[o + 1] = p[1] + (tgt[1] - p[1]) * u * u + curl * 0.4;
      sArr[o + 2] = p[2] + (tgt[2] - p[2]) * u + Math.cos(j * 1.7 + s * 2) * curl * 0.3;
    }
  });
  data.dust.geo.attributes.position.needsUpdate = true;
  data.stream.geo.attributes.position.needsUpdate = true;
  data.dust.mat.opacity = 0.9;
  data.stream.mat.opacity = Math.min(1, (s - 46.8) / 0.4) * 0.9;
  // book sparkles
  const spArr = data.spark.geo.attributes.position.array as Float32Array;
  const sr = rnd(77);
  for (let i = 0; i < 160; i++) {
    const a = sr() * Math.PI * 2;
    const rad = 0.3 + sr() * 1.1;
    const sp = 0.1 + sr() * 0.2;
    const y = ((sr() + s * sp) % 1) * 1.6 - 0.6;
    spArr[i * 3] = BOOK[0] + Math.cos(a + s * 0.2) * rad;
    spArr[i * 3 + 1] = BOOK[1] + y;
    spArr[i * 3 + 2] = BOOK[2] + Math.sin(a + s * 0.2) * rad * 0.5;
  }
  data.spark.geo.attributes.position.needsUpdate = true;
  data.spark.mat.opacity = openE * 0.8;
  data.halo.opacity = 0.75 * openE;
  const showWords = s >= 29.3 && s < 57 && !alt;

  return (
    <group>
      <primitive object={target} position={[V, 0.7, 0]} />
      <hemisphereLight args={[L.key, '#050505', 0.22]} />
      <spotLight position={[V + 0.4, 4.4, 1.3]} angle={0.42} penumbra={0.65} intensity={34} distance={10} decay={1.6} color={L.key} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} target={target} />
      {/* rim from behind */}
      <pointLight position={[V - 0.6, 2.0, -1.1]} intensity={6} distance={4} decay={1.8} color={L.rim} />
      {/* phone light on the face */}
      <pointLight position={[V + 0.1, 1.1, 0.75]} intensity={1.3} distance={1.6} decay={2} color="#b9ccff" />
      {gold && <pointLight position={[BOOK[0], BOOK[1] - 0.3, BOOK[2] + 0.5]} intensity={14 * openE} distance={6} decay={1.5} color="#ffcf80" />}
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[V, 0, 0]} receiveShadow>
        <circleGeometry args={[16, 48]} />
        <meshStandardMaterial color="#0b0c12" roughness={0.3} metalness={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[V, 0.003, 0.2]}>
        <planeGeometry args={[3.8, 3.8]} />
        <meshBasicMaterial map={data.floorTex} color={L.floor} transparent opacity={0.17} depthWrite={false} toneMapped={false} />
      </mesh>
      <LightCone p={[V + 0.2, 2.2, 0.5]} r0={0.12} r1={1.4} h={4.4} color={L.key} strength={0.09} />
      <Motes s={s} center={[V, 1.6, 0.2]} size={[3, 3.2, 3]} n={200} opacity={0.45} color={L.key} px={5} />

      {/* the sentence, floating around him */}
      {showWords &&
        data.words.map((w, i) => {
          const life = wordLife(s, i);
          if (life.a <= 0) return null;
          const p = wordPos(i);
          const mat = ashy ? w.ash : gold ? w.gold : w.red;
          const flick = look === 'voidRed' ? 0.85 + 0.15 * Math.sin(s * 17 + i * 3) : 1;
          mat.opacity = life.a * flick;
          const h = 0.12;
          const shake = s > 37 && s < 40 ? Math.sin(s * 60 + i) * 0.004 : 0;
          return (
            <mesh key={i} material={mat} position={[p[0] + shake, p[1], p[2]]} quaternion={camera.quaternion}>
              <planeGeometry args={[h * w.aspect, h]} />
            </mesh>
          );
        })}
      {anyDust && <primitive object={data.dust.pts} />}
      {book && <primitive object={data.stream.pts} />}

      {/* the book of light */}
      {book && (
        <group position={BOOK}>
          <sprite material={data.halo} scale={[3.4, 3.4, 1]} position={[0, 0, -0.2]} />
          <primitive object={data.spark.pts} position={[-BOOK[0], -BOOK[1], -BOOK[2]]} />
          <group rotation={[0.12, 0, 0]} scale={[0.6 + 0.4 * openE, 0.6 + 0.4 * openE, 0.6 + 0.4 * openE]} position={[0, (1 - openE) * 0.6, 0]}>
            {/* cover */}
            <group rotation={[0, 0.5 * (1 - openE) + 0.22, 0]}>
              <Box p={[-PAGE_W / 2 - 0.01, 0, -0.02]} s={[PAGE_W + 0.05, PAGE_H + 0.05, 0.02]} c="#5a3a1a" metal={0.3} rough={0.5} />
              <mesh position={[-PAGE_W / 2, 0, 0.002]} material={data.leftMat}>
                <planeGeometry args={[PAGE_W, PAGE_H]} />
              </mesh>
            </group>
            <group rotation={[0, -0.5 * (1 - openE) - 0.22, 0]}>
              <Box p={[PAGE_W / 2 + 0.01, 0, -0.02]} s={[PAGE_W + 0.05, PAGE_H + 0.05, 0.02]} c="#5a3a1a" metal={0.3} rough={0.5} />
              <mesh position={[PAGE_W / 2, 0, 0.002]} material={data.rightMat}>
                <planeGeometry args={[PAGE_W, PAGE_H]} />
              </mesh>
            </group>
          </group>
          <LightCone p={[0, -1.55, 0.3]} r0={0.35} r1={1.3} h={3.0} color="#ffcf80" strength={0.12 * openE} rot={[Math.PI, 0, 0]} />
        </group>
      )}

      {/* a ring of phones laughing */}
      {laugh &&
        data.phones.map((m, i) => {
          const a = (i / data.phones.length) * Math.PI * 2 + 0.4 + s * 0.12;
          const pop = Math.min(1, Math.max(0, (s - 34.95 - i * 0.14) / 0.25));
          if (pop <= 0) return null;
          const rr = 1.75;
          const px = V + Math.sin(a) * rr;
          const pz = Math.cos(a) * rr;
          const py = 1.1 + (i % 3) * 0.45 + Math.sin(s * 2 + i) * 0.04;
          const jit = Math.sin(s * 47 + i * 5) * 0.05;
          const sc = pop * (1 + 0.06 * Math.sin(s * 31 + i));
          return (
            <group key={i} position={[px, py, pz]} rotation={[0, a + Math.PI + jit, jit * 0.6]} scale={[sc * 2.2, sc * 2.2, sc * 2.2]}>
              <mesh>
                <boxGeometry args={[0.075, 0.156, 0.008]} />
                <meshStandardMaterial color="#14161b" roughness={0.3} metalness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.0042]} material={m}>
                <planeGeometry args={[0.0695, 0.1475]} />
              </mesh>
            </group>
          );
        })}
      {laugh && <pointLight position={[V, 1.6, 0]} intensity={3} distance={4} decay={2} color="#ff8a6a" />}

      {/* "what if": the group chat, huge, and the laughter popping out of it */}
      {alt && (
        <group>
          <group position={[V, 1.55, -0.35]}>
            <mesh>
              <boxGeometry args={[1.02, 2.12, 0.05]} />
              <meshStandardMaterial color="#14161b" roughness={0.3} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0, 0.026]}>
              <planeGeometry args={[0.96, 2.03]} />
              <meshBasicMaterial map={altTex} toneMapped={false} color="#9a9ca4" />
            </mesh>
          </group>
          <pointLight position={[V, 1.5, 0.6]} intensity={2.5} distance={4} decay={2} color="#c8d8ff" />
          {data.altB.map((b, i) => {
            const k = Math.min(1, Math.max(0, (s - b.at) / 0.3));
            if (k <= 0) return null;
            const side = i % 2 ? 1 : -1;
            const up = (s - b.at) * 0.08;
            const sc = (k < 1 ? 0.6 + 0.55 * Math.sin(k * Math.PI * 0.75) : 1) * 1.0;
            b.mat.opacity = Math.min(1, k * 2);
            const h = 0.2;
            return (
              <mesh key={i} material={b.mat} position={[V + side * (0.78 + (i % 3) * 0.12), 1.2 + i * 0.32 + up, 0.15 + i * 0.05]} rotation={[0, -side * 0.25, side * 0.06]} scale={[sc, sc, sc]}>
                <planeGeometry args={[h * b.aspect, h]} />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
};
