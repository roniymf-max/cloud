import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {canvasTex, prng, plasterTexture, woodTexture, asphaltTexture} from '../warung/textures';
import {softSprite, Sky2, Ridge, Glow, MistBand} from '../d01/common';

/**
 * Renungan #13 "Jalan Keluar Itu Ada" — the places (floor y = 0):
 *  room — a small rented room: bed on the left, desk under the window (back wall, z = -2)
 *  town — one small town that carries the day: the mosque compound north of a street (gate at z = 2.2),
 *         shops and the warung on the south side (fronts at z = 13.8), the job-fair forecourt at x 26..48,
 *         and toward -x the street leaves the town between rice fields (the sunrise road).
 * Time of day (tod) sets the sky and the lights.
 */
export type R13Place = 'room' | 'town';
export type Tod = 'night' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'dawn';
type V3 = [number, number, number];
const PI = Math.PI;

// ---------------------------------------------------------------- layout constants (shared with the scene)
export const MASJID = {floorY: 0.525, edgeZ: -7.6, stepX: 3.0, gateZ: 2.2, gateHalf: 2.0, hallZ: -12.5};
export const STREET = {z0: 3.8, z1: 12.2, walkN: 3.0, walkS: 13.0, shopZ: 13.8};
export const WARUNG = {x0: 4.6, x1: 9.8, benchX0: 5.6, benchX1: 8.4, benchZ: 13.05, seat: 0.67, tableX: 8.95};
export const FAIR = {x0: 26, x1: 48, tentX: 37, tentZ: 18.6, tableZ: 17.2, faceZ: 25};
export const ROOM = {deskX: 0.62, deskZ: -1.68, deskTop: 0.76, chairZ: -1.02, bedX0: -1.98, bedX1: -1.06, bedTop: 0.52};

// ---------------------------------------------------------------- textures
const tex2 = (t: THREE.Texture, x: number, y: number) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};
const tiles = (base: string, line: string, n: number, seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    const s = 512 / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.05})`;
        g.fillRect(x * s, y * s, s, s);
      }
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '60,50,40' : '255,255,250'},${r() * 0.06})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
    g.strokeStyle = line;
    g.lineWidth = 3;
    for (let k = 0; k <= 512; k += s) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k, 512);
      g.moveTo(0, k);
      g.lineTo(512, k);
      g.stroke();
    }
  });
const paddy = () =>
  canvasTex(512, 512, (g) => {
    const r = prng(31);
    g.fillStyle = '#5f7a34';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 6) {
      g.fillStyle = `rgba(${r() < 0.5 ? '40,60,20' : '150,170,80'},${0.15 + r() * 0.2})`;
      g.fillRect(0, y, 512, 3);
    }
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '30,45,15' : '170,190,100'},${r() * 0.25})`;
      g.fillRect(r() * 512, r() * 512, 2, 4);
    }
    g.fillStyle = 'rgba(90,70,40,0.8)';
    g.fillRect(0, 0, 512, 8);
    g.fillRect(0, 0, 8, 512);
  });
/** a shop sign: coloured board with plain words */
const signTex = (text: string, bg: string, fg: string, sub = '') =>
  canvasTex(1024, 256, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 226, 1024, 30);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = `800 ${sub ? 104 : 120}px "Inter"`;
    g.fillText(text, 512, sub ? 130 : 168);
    if (sub) {
      g.font = '600 52px "Inter"';
      g.fillText(sub, 512, 205);
    }
  });
/** the job-fair banner */
const bannerTex = () =>
  canvasTex(1024, 300, (g) => {
    const gr = g.createLinearGradient(0, 0, 1024, 0);
    gr.addColorStop(0, '#1d4f8a');
    gr.addColorStop(1, '#2a6fb0');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 300);
    g.fillStyle = '#ffd25a';
    g.fillRect(0, 250, 1024, 50);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = '800 132px "Inter"';
    g.fillText('BURSA KERJA', 512, 170);
    g.fillStyle = '#1d3050';
    g.font = '700 38px "Inter"';
    g.fillText('PENDAFTARAN  ·  WAWANCARA  ·  INFORMASI', 512, 288);
  });
/** a facade with windows (shop houses): storefront below, windows above */
const facadeTex = (base: string, seed: number) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '60,50,40' : '255,255,255'},${r() * 0.06})`;
      g.fillRect(r() * 512, r() * 512, 3, 3);
    }
    const gr = g.createLinearGradient(0, 512, 0, 380);
    gr.addColorStop(0, 'rgba(50,40,30,0.25)');
    gr.addColorStop(1, 'rgba(50,40,30,0)');
    g.fillStyle = gr;
    g.fillRect(0, 380, 512, 132);
    // upper windows
    for (let k = 0; k < 2; k++) {
      const x = 60 + k * 230;
      g.fillStyle = '#2a3036';
      g.fillRect(x, 70, 160, 150);
      g.fillStyle = 'rgba(160,190,210,0.35)';
      g.fillRect(x + 8, 78, 70, 134);
      g.fillStyle = 'rgba(220,230,240,0.15)';
      g.fillRect(x + 86, 78, 66, 134);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(x - 8, 220, 176, 10);
    }
  });
/** pointed-arch window/door glyph for the hall walls */
const archDoorTex = (warm: boolean) =>
  canvasTex(256, 512, (g) => {
    g.fillStyle = warm ? '#ffcf86' : '#2a2418';
    g.beginPath();
    g.moveTo(20, 512);
    g.lineTo(20, 200);
    g.quadraticCurveTo(20, 60, 128, 12);
    g.quadraticCurveTo(236, 60, 236, 200);
    g.lineTo(236, 512);
    g.closePath();
    g.fill();
    g.strokeStyle = warm ? 'rgba(150,90,30,0.6)' : 'rgba(200,190,160,0.25)';
    g.lineWidth = 6;
    for (let x = 64; x < 236; x += 44) {
      g.beginPath();
      g.moveTo(x, 512);
      g.lineTo(x, 150);
      g.stroke();
    }
  });
/** a geometric band (the frieze under the roof): interlaced eight-point stars */
const friezeTex = () =>
  canvasTex(512, 64, (g) => {
    g.fillStyle = '#1f6b5c';
    g.fillRect(0, 0, 512, 64);
    g.strokeStyle = '#e6d39a';
    g.lineWidth = 3;
    for (let x = 32; x < 512; x += 64) {
      for (const a of [0, PI / 4]) {
        g.beginPath();
        for (let k = 0; k < 4; k++) {
          const t = a + (k * PI) / 2;
          const px = x + Math.cos(t) * 20, py = 32 + Math.sin(t) * 20;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
    }
    g.fillStyle = '#e6d39a';
    g.fillRect(0, 0, 512, 4);
    g.fillRect(0, 60, 512, 4);
  });

// ---------------------------------------------------------------- screens (laptop, phone, the folder page)
export type Screen = {tex: THREE.CanvasTexture; draw: (k: number) => void};
const mkScreen = (w: number, h: number, paint: (g: CanvasRenderingContext2D, k: number) => void): Screen => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = -1;
  return {
    tex,
    draw: (k) => {
      const q = Math.round(k * 60) / 60;
      if (q === last) return;
      last = q;
      g.clearRect(0, 0, w, h);
      paint(g, q);
      tex.needsUpdate = true;
    },
  };
};
const JOBS = ['Staf Administrasi', 'Operator Produksi', 'Kasir Toko', 'Admin Gudang', 'Staf Pemasaran', 'Teknisi Lapangan'];
/** laptop: the mail outbox; k in 0..1 types the "sent" line in and then shows it; mode 'cv' shows a CV being edited */
export const laptopScreen = () =>
  mkScreen(1024, 640, (g, k) => {
    const mode = k >= 2 ? 'cv' : 'mail';
    g.fillStyle = '#f3f5f8';
    g.fillRect(0, 0, 1024, 640);
    g.fillStyle = '#2b4f7e';
    g.fillRect(0, 0, 1024, 58);
    g.fillStyle = '#fff';
    g.font = '700 30px "Inter"';
    g.textAlign = 'left';
    if (mode === 'mail') {
      g.fillText('Kotak Keluar  ·  Terkirim', 28, 40);
      g.fillStyle = '#e4e9f0';
      g.fillRect(0, 58, 230, 582);
      g.fillStyle = '#3a4a60';
      g.font = '600 24px "Inter"';
      ['Kotak Masuk', 'Terkirim', 'Draf', 'Arsip'].forEach((t, i) => {
        if (i === 1) {
          g.fillStyle = '#c9d6e8';
          g.fillRect(0, 84 + i * 52, 230, 44);
          g.fillStyle = '#1d3a60';
        } else g.fillStyle = '#5a6a80';
        g.fillText(t, 26, 114 + i * 52);
      });
      const n = Math.min(JOBS.length, 5 + Math.floor(k * 1.999));
      for (let i = 0; i < n; i++) {
        const y = 84 + i * 88;
        const fresh = i === 0 && n > 5;
        g.fillStyle = fresh ? '#fff6d8' : '#ffffff';
        g.fillRect(246, y, 760, 78);
        g.fillStyle = '#1d2a3a';
        g.font = '700 26px "Inter"';
        g.fillText('Lamaran: ' + JOBS[fresh ? 5 : i - (n > 5 ? 1 : 0)], 266, y + 34);
        g.fillStyle = '#6a7686';
        g.font = '500 21px "Inter"';
        g.fillText('CV dan berkas terlampir  ·  menunggu balasan', 266, y + 64);
        g.fillStyle = '#8a96a6';
        g.textAlign = 'right';
        g.fillText(fresh ? 'Baru saja' : `${(i + 1) * 3} hari lalu`, 990, y + 34);
        g.textAlign = 'left';
      }
    } else {
      const kk = k - 2;
      g.fillText('CV_terbaru.doc', 28, 40);
      g.fillStyle = '#ffffff';
      g.fillRect(170, 84, 684, 556);
      g.fillStyle = '#1d2a3a';
      g.font = '800 40px "Inter"';
      g.fillText('Daftar Riwayat Hidup', 214, 150);
      g.fillStyle = '#2b4f7e';
      g.fillRect(214, 168, 596, 4);
      const lines = ['Pendidikan', 'Pengalaman Kerja', 'Keterampilan', 'Pelatihan'];
      lines.forEach((t, i) => {
        g.fillStyle = '#1d2a3a';
        g.font = '700 26px "Inter"';
        g.fillText(t, 214, 222 + i * 98);
        g.fillStyle = '#c7ced8';
        for (let j = 0; j < 2; j++) g.fillRect(214, 240 + i * 98 + j * 22, 460 - j * 120 - i * 20, 10);
      });
      // the new line being typed under "Pelatihan"
      const typed = 'Kursus komputer perkantoran (selesai)';
      const nn = Math.floor(Math.min(1, kk * 1.3) * typed.length);
      g.fillStyle = '#1d4f8a';
      g.font = '600 24px "Inter"';
      g.fillText(typed.slice(0, nn), 214, 584);
      if (Math.floor(kk * 30) % 2 === 0) {
        const w = g.measureText(typed.slice(0, nn)).width;
        g.fillRect(216 + w, 562, 3, 28);
      }
    }
  });
/** phone: lock screen (no messages), or the message from an old friend; mode = 0 lock, 1 message */
export const phoneScreen = () =>
  mkScreen(360, 760, (g, k) => {
    const msg = k >= 1;
    const gr = g.createLinearGradient(0, 0, 0, 760);
    gr.addColorStop(0, msg ? '#16324a' : '#101826');
    gr.addColorStop(1, msg ? '#0c1a28' : '#05080e');
    g.fillStyle = gr;
    g.fillRect(0, 0, 360, 760);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    if (!msg) {
      g.font = '300 96px "Inter"';
      g.fillText('23:47', 180, 210);
      g.font = '500 22px "Inter"';
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillText('Kamis', 180, 250);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.font = '500 20px "Inter"';
      g.fillText('Tidak ada notifikasi', 180, 470);
    } else {
      const a = Math.min(1, (k - 1) * 4);
      g.font = '300 64px "Inter"';
      g.fillText('16:12', 180, 120);
      g.globalAlpha = a;
      g.fillStyle = 'rgba(255,255,255,0.94)';
      const y = 200 - (1 - a) * 30;
      g.beginPath();
      g.roundRect(18, y, 324, 250, 22);
      g.fill();
      g.fillStyle = '#2a8a5a';
      g.beginPath();
      g.arc(52, y + 40, 18, 0, PI * 2);
      g.fill();
      g.textAlign = 'left';
      g.fillStyle = '#1a1a1a';
      g.font = '700 21px "Inter"';
      g.fillText('Teman lama', 82, y + 36);
      g.fillStyle = '#6a6a6a';
      g.font = '500 16px "Inter"';
      g.fillText('Pesan baru', 82, y + 58);
      g.fillStyle = '#222';
      g.font = '500 20px "Inter"';
      ["Assalamu'alaikum. Lama tidak", 'bertemu. Di tempat kerjaku ada', 'lowongan. Mau coba? Kirim', 'berkasmu ya.'].forEach((t, i) => g.fillText(t, 34, y + 104 + i * 32));
      g.globalAlpha = 1;
    }
  });
/** the folder's page: a list of vacancies with some marked */
export const folderPage = () =>
  canvasTex(512, 700, (g) => {
    g.fillStyle = '#f6f1e4';
    g.fillRect(0, 0, 512, 700);
    g.fillStyle = '#1d2a3a';
    g.font = '800 40px "Inter"';
    g.fillText('LOWONGAN', 40, 76);
    g.fillStyle = '#9a3a2a';
    g.fillRect(40, 92, 220, 5);
    const r = prng(5);
    ['Admin kantor', 'Operator pabrik', 'Kasir minimarket', 'Staf gudang', 'Kurir', 'Penjaga toko', 'Teknisi'].forEach((t, i) => {
      const y = 160 + i * 74;
      g.fillStyle = '#2a3340';
      g.font = '600 30px "Inter"';
      g.fillText(t, 92, y);
      g.fillStyle = '#b7b0a0';
      g.fillRect(92, y + 16, 300 - r() * 120, 6);
      g.strokeStyle = '#c0392b';
      g.lineWidth = 5;
      if (i % 3 !== 2) {
        g.beginPath();
        g.moveTo(44, y - 12);
        g.lineTo(56, y);
        g.lineTo(76, y - 28);
        g.stroke();
      } else {
        g.beginPath();
        g.ellipse(232, y - 10, 170, 32, -0.04, 0, PI * 2);
        g.stroke();
      }
    });
  });

// ---------------------------------------------------------------- helpers
const Box: React.FC<{p: V3; s: V3; m: THREE.Material; r?: V3; cast?: boolean; recv?: boolean}> = ({p, s, m, r = [0, 0, 0], cast = true, recv = true}) => (
  <mesh position={p} rotation={r} material={m} castShadow={cast} receiveShadow={recv}>
    <boxGeometry args={s} />
  </mesh>
);
const Cyl: React.FC<{p: V3; r0: number; r1: number; h: number; m: THREE.Material; seg?: number; cast?: boolean}> = ({p, r0, r1, h, m, seg = 16, cast = true}) => (
  <mesh position={p} material={m} castShadow={cast} receiveShadow>
    <cylinderGeometry args={[r0, r1, h, seg]} />
  </mesh>
);
const Plane: React.FC<{p: V3; s: [number, number]; m: THREE.Material; r?: V3; recv?: boolean}> = ({p, s, m, r = [-PI / 2, 0, 0], recv = true}) => (
  <mesh position={p} rotation={r} material={m} receiveShadow={recv}>
    <planeGeometry args={s} />
  </mesh>
);

/** a pointed arch frame: rectangle with a pointed opening, extruded */
const PointedArch: React.FC<{p: V3; r?: V3; w: number; h: number; d: number; t: number; m: THREE.Material}> = ({p, r = [0, 0, 0], w, h, d, t, m}) => {
  const geo = useMemo(() => {
    const R = w / 2;
    const spring = h - w * 0.75;
    const sh = new THREE.Shape();
    sh.moveTo(-R - t, 0);
    sh.lineTo(-R - t, h + t);
    sh.lineTo(R + t, h + t);
    sh.lineTo(R + t, 0);
    sh.lineTo(R, 0);
    sh.lineTo(R, spring);
    sh.quadraticCurveTo(R, h - w * 0.2, 0, h);
    sh.quadraticCurveTo(-R, h - w * 0.2, -R, spring);
    sh.lineTo(-R, 0);
    sh.lineTo(-R - t, 0);
    return new THREE.ExtrudeGeometry(sh, {depth: d, bevelEnabled: false, curveSegments: 16});
  }, [w, h, d, t]);
  return <mesh geometry={geo} position={p} rotation={r} material={m} castShadow receiveShadow />;
};

/** a crowd person (background): body, legs that swing when walking, head with an optional cap, an optional folder */
export type PersonLook = {shirt: string; pants: string; skin: string; cap?: string; hijab?: string; folder?: boolean; h?: number};
const matCache = new Map<string, THREE.Material>();
const mc = (c: string) => {
  if (!matCache.has(c)) matCache.set(c, new THREE.MeshStandardMaterial({color: c, roughness: 0.85}));
  return matCache.get(c)!;
};
export const Person: React.FC<{p: V3; rotY: number; look: PersonLook; walk?: number; sway?: number}> = ({p, rotY, look, walk = -1, sway = 0}) => {
  const k = (look.h ?? 1.68) / 1.68;
  const ph = walk >= 0 ? walk * 6.2 : 0;
  const swing = walk >= 0 ? Math.sin(ph) * 0.42 : 0;
  const bob = walk >= 0 ? Math.abs(Math.cos(ph)) * 0.025 : 0;
  const breathe = Math.sin(sway * 1.3) * 0.015;
  return (
    <group position={[p[0], p[1] + bob * k, p[2]]} rotation={[0, rotY, Math.sin(sway * 0.7) * 0.02]} scale={[k, k, k]}>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.09, 0.86, 0]} rotation={[sd * swing, 0, 0]}>
          <mesh material={mc(look.pants)} position={[0, -0.42, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.055, 0.84, 8]} />
          </mesh>
          <mesh material={mc('#2a2622')} position={[0, -0.84, 0.05]} castShadow>
            <boxGeometry args={[0.1, 0.06, 0.24]} />
          </mesh>
        </group>
      ))}
      <mesh material={mc(look.shirt)} position={[0, 1.13 + breathe, 0]} castShadow>
        <capsuleGeometry args={[0.17, 0.4, 4, 10]} />
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={'a' + sd} position={[sd * 0.215, 1.38, 0]} rotation={[-sd * swing * 0.8 - (look.folder && sd === 1 ? 0.35 : 0), 0, sd * 0.06]}>
          <mesh material={mc(look.shirt)} position={[0, -0.27, 0]} castShadow>
            <capsuleGeometry args={[0.05, 0.44, 4, 8]} />
          </mesh>
          <mesh material={mc(look.skin)} position={[0, -0.56, 0]}>
            <sphereGeometry args={[0.048, 8, 6]} />
          </mesh>
          {look.folder && sd === 1 && (
            <mesh material={mc('#a8763c')} position={[0.03, -0.5, 0.08]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.02, 0.32, 0.24]} />
            </mesh>
          )}
        </group>
      ))}
      <mesh material={mc(look.skin)} position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.115, 14, 10]} />
      </mesh>
      {look.hijab ? (
        <mesh material={mc(look.hijab)} position={[0, 1.55, -0.01]} castShadow>
          <sphereGeometry args={[0.15, 14, 10, 0, PI * 2, 0, PI * 0.72]} />
        </mesh>
      ) : (
        <mesh material={mc(look.cap ?? '#1a1410')} position={[0, look.cap ? 1.7 : 1.67, -0.01]} castShadow>
          {look.cap ? <cylinderGeometry args={[0.105, 0.11, 0.09, 14]} /> : <sphereGeometry args={[0.118, 12, 8, 0, PI * 2, 0, PI * 0.5]} />}
        </mesh>
      )}
    </group>
  );
};

/** a motorbike with rider: wheels, body, rider block */
const Motorbike: React.FC<{p: V3; dir: 1 | -1; color: string; rider: PersonLook}> = ({p, dir, color, rider}) => (
  <group position={p} rotation={[0, dir > 0 ? PI / 2 : -PI / 2, 0]}>
    {[-0.62, 0.62].map((z) => (
      <mesh key={z} material={mc('#151515')} position={[0, 0.3, z]} rotation={[0, 0, PI / 2]} castShadow>
        <torusGeometry args={[0.24, 0.07, 8, 16]} />
      </mesh>
    ))}
    <mesh material={mc(color)} position={[0, 0.58, 0.05]} castShadow>
      <boxGeometry args={[0.32, 0.34, 1.25]} />
    </mesh>
    <mesh material={mc('#202020')} position={[0, 0.78, -0.15]} castShadow>
      <boxGeometry args={[0.3, 0.1, 0.7]} />
    </mesh>
    <mesh material={mc('#c8c8c8')} position={[0, 1.02, 0.6]} castShadow>
      <boxGeometry args={[0.7, 0.05, 0.05]} />
    </mesh>
    <mesh material={mc(rider.shirt)} position={[0, 1.22, -0.12]} rotation={[0.25, 0, 0]} castShadow>
      <capsuleGeometry args={[0.18, 0.36, 4, 8]} />
    </mesh>
    <mesh material={mc(rider.pants)} position={[0, 0.88, 0.12]} rotation={[PI / 2.4, 0, 0]} castShadow>
      <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
    </mesh>
    <mesh material={mc(rider.cap ?? '#d8d8d8')} position={[0, 1.66, -0.04]} castShadow>
      <sphereGeometry args={[0.16, 12, 10]} />
    </mesh>
  </group>
);

/** a small car */
const Car: React.FC<{p: V3; dir: 1 | -1; color: string}> = ({p, dir, color}) => (
  <group position={p} rotation={[0, dir > 0 ? PI / 2 : -PI / 2, 0]}>
    <mesh material={mc(color)} position={[0, 0.62, 0]} castShadow>
      <boxGeometry args={[1.7, 0.7, 4.1]} />
    </mesh>
    <mesh material={mc('#1c2630')} position={[0, 1.18, -0.2]} castShadow>
      <boxGeometry args={[1.5, 0.5, 2.1]} />
    </mesh>
    {[-1.3, 1.3].map((z) =>
      [-0.82, 0.82].map((x) => (
        <mesh key={x + ':' + z} material={mc('#111')} position={[x, 0.32, z]} rotation={[0, 0, PI / 2]}>
          <cylinderGeometry args={[0.32, 0.32, 0.22, 14]} />
        </mesh>
      ))
    )}
  </group>
);

/** a tropical shade tree (ketapang: tiers of flat crowns) */
const Tree: React.FC<{p: V3; s?: number; m: THREE.Material; trunk: THREE.Material; t: number; seed?: number}> = ({p, s = 1, m, trunk, t, seed = 0}) => (
  <group position={p} scale={[s, s, s]}>
    <Cyl p={[0, 2.2, 0]} r0={0.16} r1={0.24} h={4.4} m={trunk} seg={8} />
    {[0, 1, 2].map((i) => (
      <mesh key={i} material={m} position={[Math.sin(seed + i) * 0.3, 3.2 + i * 1.05, Math.cos(seed + i) * 0.3]} rotation={[0, i + seed, Math.sin(t * 0.8 + i + seed) * 0.02]} scale={[1, 0.32, 1]} castShadow receiveShadow>
        <sphereGeometry args={[2.3 - i * 0.55, 12, 8]} />
      </mesh>
    ))}
  </group>
);
/** a coconut palm (silhouettes along the fields) */
const Palm: React.FC<{p: V3; h: number; m: THREE.Material; trunk: THREE.Material; t: number; lean?: number}> = ({p, h, m, trunk, t, lean = 0.08}) => (
  <group position={p} rotation={[0, 0, lean]}>
    <Cyl p={[0, h / 2, 0]} r0={0.12} r1={0.2} h={h} m={trunk} seg={7} />
    {Array.from({length: 8}).map((_, i) => (
      <mesh key={i} material={m} position={[0, h, 0]} rotation={[0.9 + Math.sin(t + i) * 0.04, (i * PI) / 4, 0]} castShadow>
        <boxGeometry args={[0.35, 0.04, 2.6]} />
      </mesh>
    ))}
  </group>
);

/** pigeons on the courtyard; they peck, and fly off after `flyAt` */
const Pigeons: React.FC<{s: number; spots: [number, number][]; flyAt: number; m: THREE.Material; wing: THREE.Material}> = ({s, spots, flyAt, m, wing}) => (
  <group>
    {spots.map(([x, z], i) => {
      const fly = Math.max(0, s - flyAt - i * 0.06);
      const peck = fly > 0 ? 0 : Math.max(0, Math.sin(s * (3 + i * 0.37) + i * 2)) * 0.5;
      const y = fly > 0 ? fly * 2.2 + fly * fly * 1.4 : 0;
      const dx = fly * (1.5 + (i % 3)) * (i % 2 ? 1 : -1);
      const flap = fly > 0 ? Math.sin(s * 38 + i) * 0.9 : 0;
      if (y > 30) return null;
      return (
        <group key={i} position={[x + dx, 0.12 + y, z - fly * 2]} rotation={[0, i * 1.7 + (fly > 0 ? 0.4 : Math.sin(s * 0.6 + i) * 0.5), 0]}>
          <mesh material={m} rotation={[peck - 0.15, 0, 0]} scale={[0.75, 0.7, 1.25]} castShadow>
            <sphereGeometry args={[0.1, 10, 8]} />
          </mesh>
          <mesh material={m} position={[0, 0.07 - peck * 0.08, 0.11 + peck * 0.04]} castShadow>
            <sphereGeometry args={[0.048, 8, 6]} />
          </mesh>
          {[-1, 1].map((sd) => (
            <mesh key={sd} material={wing} position={[sd * 0.07, 0.03, -0.02]} rotation={[0, 0, sd * (0.3 + flap)]}>
              <boxGeometry args={[0.16, 0.01, 0.14]} />
            </mesh>
          ))}
        </group>
      );
    })}
  </group>
);

/** a bird flock crossing the sky (dawn, dusk) */
const Flock: React.FC<{s: number; from: V3; dir: V3; n: number; m: THREE.Material; t0?: number}> = ({s, from, dir, n, m, t0 = 0}) => {
  const r = useMemo(() => {
    const rr = prng(77);
    return Array.from({length: n}, () => [rr() - 0.5, rr() - 0.5, rr()]);
  }, [n]);
  const t = s - t0;
  return (
    <group>
      {r.map(([a, b, c], i) => {
        const flap = Math.sin(s * 9 + c * 20) * 0.6;
        return (
          <group key={i} position={[from[0] + dir[0] * t + a * 6, from[1] + dir[1] * t + b * 3 + Math.sin(t + c * 9) * 0.3, from[2] + dir[2] * t + a * 4]}>
            {[-1, 1].map((sd) => (
              <mesh key={sd} material={m} position={[sd * 0.16, 0, 0]} rotation={[0, 0, sd * flap]}>
                <boxGeometry args={[0.32, 0.02, 0.1]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------- the light of each time of day
type Light = {
  zen: string; mid: string; hor: string; sunDir: V3; sun: string; sunI: number; sunDisc: number; glow: number; line: number;
  hemi: [string, string, number]; amb: number; fog: [string, number, number]; lamps: number; windows: number; bright?: number;
};
const LIGHT: Record<Tod, Light> = {
  night: {zen: '#05080f', mid: '#0d1424', hor: '#1c2638', sunDir: [0.3, 0.5, -1], sun: '#8ea4d8', sunI: 0.35, sunDisc: 0, glow: 0, line: 0, hemi: ['#3a4a70', '#0e0c10', 0.3], amb: 0.12, fog: ['#0c1220', 20, 160], lamps: 1, windows: 1},
  morning: {zen: '#4f86c8', mid: '#9cc2e4', hor: '#f0e2c8', sunDir: [-0.82, 0.42, -0.4], sun: '#ffe3b4', sunI: 2.7, sunDisc: 0, glow: 0.5, line: 0, hemi: ['#c4daf2', '#7a6a54', 0.85], amb: 0.25, fog: ['#c9d8e4', 50, 320], lamps: 0, windows: 0},
  noon: {zen: '#3f7fd0', mid: '#8fbde8', hor: '#dfe9f0', sunDir: [0.3, 1.0, -0.42], sun: '#fff3dc', sunI: 3.1, sunDisc: 0, glow: 0.3, line: 0, hemi: ['#cfe2f6', '#8a7a60', 0.95], amb: 0.25, fog: ['#d6e2ec', 70, 380], lamps: 0, windows: 0},
  afternoon: {zen: '#4a6aa8', mid: '#d8a878', hor: '#ffcf8e', sunDir: [0.86, 0.26, 0.42], sun: '#ffd6a8', sunI: 2.3, sunDisc: 1, glow: 1.0, line: 0.2, hemi: ['#f0cfa4', '#5a4a3a', 0.72], amb: 0.2, fog: ['#e4bc90', 50, 300], lamps: 0, windows: 0.1},
  dusk: {zen: '#1c2050', mid: '#8a4a6a', hor: '#ff9a5c', sunDir: [0.95, 0.015, 0.3], sun: '#ff8a5a', sunI: 0.55, sunDisc: 1, glow: 1.3, line: 0.8, hemi: ['#6a6a9a', '#2a2028', 0.5], amb: 0.14, fog: ['#5a4258', 30, 240], lamps: 1, windows: 0.9},
  dawn: {zen: '#24346a', mid: '#a06a7a', hor: '#ffbf7a', sunDir: [-1, 0.05, 0.08], sun: '#ffb46e', sunI: 2.0, sunDisc: 1, glow: 1.25, line: 0.7, hemi: ['#a0a8d0', '#3a3036', 0.6], amb: 0.18, fog: ['#c8a090', 40, 320], lamps: 0.25, windows: 0.3},
};

// ---------------------------------------------------------------- the sets
export type SetState = {
  /** where the sun's shadow box is centered (follow the action) */
  focus: V3;
  /** room: 0 night .. 1 morning */
  dayK?: number;
  laptop?: Screen;
  phone?: Screen;
  /** the phone on the desk is lit (room) */
  phoneLit?: number;
  /** show the folder on the desk (room) */
  deskFolder?: boolean;
  /** the tea glass on the warung table */
  tea?: boolean;
  /** pigeons fly off at this time */
  pigeonsFly?: number;
};

export const R13Set: React.FC<{place: R13Place; tod: Tod; s: number; st: SetState}> = ({place, tod, s, st}) => {
  const scene = useThree((x) => x.scene);
  const tex = useMemo(() => {
    const plaster = plasterTexture();
    return {
      plaster: tex2(plaster, 3, 2),
      plasterRoom: tex2(plasterTexture(), 1.5, 1),
      court: tex2(tiles('#cfc6b4', 'rgba(110,100,85,0.5)', 4, 3), 14, 5),
      ceramic: tex2(tiles('#e8e2d4', 'rgba(150,140,120,0.45)', 4, 4), 9, 3),
      walk: tex2(tiles('#9a948a', 'rgba(60,55,50,0.55)', 4, 5), 400, 1),
      asphalt: tex2(asphaltTexture(), 200, 4),
      paddy: tex2(paddy(), 40, 40),
      floorRoom: tex2(tiles('#cfc5b2', 'rgba(110,100,85,0.5)', 4, 8), 2, 2),
      wood: woodTexture(3, 4),
      soft: softSprite(1, 0.35),
      frieze: tex2(friezeTex(), 6, 1),
      archDark: archDoorTex(false),
      archWarm: archDoorTex(true),
      banner: bannerTex(),
      page: folderPage(),
      signs: [
        signTex('FOTOKOPI', '#1e5aa0', '#ffffff', 'ATK · JILID · PRINT'),
        signTex('SERVIS HP', '#c0392b', '#ffffff'),
        signTex('TOKO KELONTONG', '#2e7d4f', '#fff6d8'),
        signTex('PENJAHIT', '#6a3d8a', '#ffffff'),
        signTex('BENGKEL', '#333333', '#ffd25a', 'TAMBAL BAN'),
        signTex('APOTEK', '#1f8a6a', '#ffffff'),
      ],
      warungSign: signTex('WARUNG MAKAN', '#d9a23a', '#3a2010', 'KOPI · TEH · NASI'),
      facades: ['#e3d6be', '#c9d6cf', '#e8cfb4', '#d4c8d8', '#f0e6cf', '#c8bca8'].map((c, i) => facadeTex(c, 10 + i)),
    };
  }, []);
  const M = useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.9, ...o});
    return {
      white: std({map: tex.plaster, color: '#f4efe6'}),
      whiteTrim: std({color: '#e8e0d0'}),
      cream: std({color: '#efe4c8'}),
      court: std({map: tex.court}),
      ceramic: std({map: tex.ceramic, roughness: 0.45}),
      walk: std({map: tex.walk}),
      curb: std({color: '#8a8478'}),
      asphalt: std({map: tex.asphalt, color: '#77746f', roughness: 0.95}),
      lane: std({color: '#e8e4d8'}),
      dome: new THREE.MeshPhysicalMaterial({color: '#2f8a76', roughness: 0.35, metalness: 0.25, clearcoat: 0.6}),
      gold: std({color: '#d8aa48', metalness: 0.8, roughness: 0.3}),
      green: std({color: '#2f8a76'}),
      frieze: std({map: tex.frieze}),
      archDark: std({map: tex.archDark, transparent: true}),
      archWarm: new THREE.MeshBasicMaterial({map: tex.archWarm, transparent: true, toneMapped: false}),
      iron: std({color: '#2a2e2c', metalness: 0.5, roughness: 0.5}),
      wood: std({map: tex.wood, color: '#8a5a34'}),
      darkWood: std({map: tex.wood, color: '#4a301c'}),
      leaf: std({color: '#3f6a2c'}),
      leafDark: std({color: '#2c4a22'}),
      trunk: std({color: '#5a4434'}),
      palmLeaf: std({color: '#3a5a26', side: THREE.DoubleSide}),
      paddy: std({map: tex.paddy}),
      dike: std({color: '#6a5a3a'}),
      pole: std({color: '#6a6a66'}),
      cable: new THREE.LineBasicMaterial({color: '#202020'}),
      glass: std({color: '#2a3a48', roughness: 0.15, metalness: 0.3}),
      awningR: std({color: '#b8442e', side: THREE.DoubleSide}),
      awningB: std({color: '#2a5a8a', side: THREE.DoubleSide}),
      awningG: std({color: '#2e6a4a', side: THREE.DoubleSide}),
      tent: std({color: '#f2f0ea', side: THREE.DoubleSide}),
      cloth: std({color: '#2a5aa0'}),
      banner: std({map: tex.banner}),
      blue: std({color: '#2e6aa8'}),
      pigeon: std({color: '#8a8c92'}),
      pigeonWing: std({color: '#6a6c74'}),
      bird: std({color: '#1a1a1e'}),
      sandal: [std({color: '#2a2a2a'}), std({color: '#5a3a2a'}), std({color: '#2a4a6a'}), std({color: '#8a2a2a'})],
      glassTea: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.45}),
      tea: std({color: '#8a3a12', roughness: 0.2}),
      jar: new THREE.MeshPhysicalMaterial({color: '#e8f0f0', roughness: 0.1, transparent: true, opacity: 0.4}),
      snack: [std({color: '#e0a040'}), std({color: '#c86030'}), std({color: '#f0d890'})],
      signs: tex.signs.map((t) => std({map: t, roughness: 0.6})),
      warungSign: std({map: tex.warungSign, roughness: 0.6}),
      facades: tex.facades.map((t) => std({map: t})),
      lampGlow: new THREE.MeshBasicMaterial({color: '#ffd9a0', toneMapped: false}),
      lampOff: std({color: '#e8e4da', emissive: new THREE.Color('#3a3020')}),
      // room
      roomWall: std({map: tex.plasterRoom, color: '#d9d2c2'}),
      roomFloor: std({map: tex.floorRoom, roughness: 0.6}),
      sheet: std({color: '#9ab0c6'}),
      pillow: std({color: '#e8e2d4'}),
      blanket: std({color: '#5a6a4a'}),
      laptop: std({color: '#2a2c30', metalness: 0.5, roughness: 0.4}),
      folder: std({color: '#a8763c'}),
      paper: std({color: '#f2ede0'}),
      pageTex: std({map: tex.page}),
      mug: std({color: '#c84a3a', roughness: 0.4}),
      bookCols: ['#7a2a2a', '#2a4a6a', '#3a6a3a', '#8a6a2a', '#4a3a6a'].map((c) => std({color: c})),
      calendar: std({color: '#f4f0e6'}),
      shirt: std({color: '#b9c6cf'}),
      sajadah: std({color: '#7a2a3a'}),
      curtain: std({color: '#6a7f8f', side: THREE.DoubleSide}),
      void: new THREE.MeshBasicMaterial({color: '#050505'}),
    };
  }, [tex]);

  const L = LIGHT[tod];
  const sd = new THREE.Vector3(...L.sunDir).normalize();
  const focus = new THREE.Vector3(...st.focus);
  const sunPos = focus.clone().addScaledVector(sd, 90);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  sunTarget.position.copy(focus);
  sunTarget.updateMatrixWorld();
  scene.fog = place === 'room' ? null : new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);

  // ================================================================ ROOM
  if (place === 'room') {
    const k = st.dayK ?? 0;
    const sky = (a: string, b: string) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
    const lampOn = 1 - k;
    return (
      <group>
        <Sky2 zen={sky('#05080f', '#6a9ad0')} mid={sky('#0d1424', '#b8d2ea')} hor={sky('#1c2638', '#f6dcb8')} sunDir={[-0.5, 0.18, -1]} sunColor="#ffd8a0" sunGlow={k * 0.8} radius={300} />
        <hemisphereLight args={[sky('#3a4a78', '#c8d8ec'), sky('#151218', '#6a5a48'), 0.2 + k * 0.45]} />
        {/* window light: cool moon at night, warm low sun in the morning */}
        <directionalLight position={[ROOM.deskX - 1.2, 3.4, -6]} color={sky('#7a90d0', '#ffd6a0')} intensity={0.35 + k * 2.6} castShadow
          shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} shadow-normalBias={0.02} />
        {/* desk lamp */}
        <pointLight position={[1.2, 1.25, -1.55]} color="#ffc07a" intensity={3.2 * lampOn} distance={4.5} decay={1.5} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-bias={-0.001} />
        <pointLight position={[0.0, 2.2, 0.8]} color="#ffc890" intensity={0.5 * lampOn + 0.2} distance={5} decay={1.6} />
        {/* laptop glow on his face */}
        {st.laptop && <pointLight position={[ROOM.deskX, 1.02, ROOM.deskZ + 0.32]} color="#cfe0ff" intensity={0.9 * lampOn + 0.2} distance={1.6} decay={2} />}
        {(st.phoneLit ?? 0) > 0 && <pointLight position={[0.95, 0.95, -1.45]} color="#bcd2ff" intensity={0.6 * (st.phoneLit ?? 0)} distance={1.2} decay={2} />}
        {/* floor, ceiling, walls (the front wall z = 1.6 is left open for the camera) */}
        <Plane p={[0, 0, -0.2]} s={[4.2, 3.8]} m={M.roomFloor} />
        <Box p={[0, 2.82, -0.2]} s={[4.2, 0.06, 3.8]} m={M.roomWall} cast={false} />
        <Box p={[-2.08, 1.4, -0.2]} s={[0.1, 2.8, 3.8]} m={M.roomWall} />
        <Box p={[2.08, 1.4, -0.2]} s={[0.1, 2.8, 3.8]} m={M.roomWall} />
        {/* back wall with the window opening x -0.05..1.35, y 1.0..2.15 */}
        <Box p={[-1.06, 1.4, -2.05]} s={[2.0, 2.8, 0.1]} m={M.roomWall} />
        <Box p={[1.72, 1.4, -2.05]} s={[0.74, 2.8, 0.1]} m={M.roomWall} />
        <Box p={[0.65, 0.5, -2.05]} s={[1.4, 1.0, 0.1]} m={M.roomWall} />
        <Box p={[0.65, 2.48, -2.05]} s={[1.4, 0.66, 0.1]} m={M.roomWall} />
        {/* window frame, bars, curtain */}
        {[[0.65, 1.0], [0.65, 2.15]].map(([x, y], i) => <Box key={'wf' + i} p={[x, y, -2.0]} s={[1.46, 0.05, 0.12]} m={M.darkWood} />)}
        {[-0.05, 0.65, 1.35].map((x, i) => <Box key={'wv' + i} p={[x, 1.575, -2.0]} s={[0.05, 1.2, 0.12]} m={M.darkWood} />)}
        {[0.1, 0.3, 0.5, 0.8, 1.0, 1.2].map((x, i) => <Cyl key={'bar' + i} p={[x, 1.575, -2.02]} r0={0.008} r1={0.008} h={1.15} m={M.iron} seg={6} />)}
        <mesh material={M.curtain} position={[-0.25, 1.55, -1.92]} castShadow>
          <boxGeometry args={[0.42, 1.5, 0.04]} />
        </mesh>
        {/* the view: rooftops and lit windows (night), a few far towers */}
        {Array.from({length: 18}).map((_, i) => {
          const r = prng(200 + i);
          const x = -14 + i * 1.8 + r() * 0.6, z = -9 - r() * 14, h = 2 + r() * 6;
          return (
            <group key={'b' + i}>
              <Box p={[x, h / 2 - 1, z]} s={[1.6, h, 1.6]} m={M.facades[i % 6]} cast={false} recv={false} />
              {Array.from({length: 4}).map((__, j) =>
                r() < 0.5 ? (
                  <mesh key={j} position={[x - 0.4 + (j % 2) * 0.8, h - 1.6 - Math.floor(j / 2) * 1.1, z + 0.81]}>
                    <planeGeometry args={[0.36, 0.5]} />
                    <meshBasicMaterial color="#ffc47a" transparent opacity={lampOn * 0.95} toneMapped={false} />
                  </mesh>
                ) : null
              )}
            </group>
          );
        })}
        {/* bed */}
        <Box p={[(ROOM.bedX0 + ROOM.bedX1) / 2, 0.16, -1.0]} s={[0.94, 0.32, 1.95]} m={M.darkWood} />
        <Box p={[(ROOM.bedX0 + ROOM.bedX1) / 2, 0.42, -1.0]} s={[0.9, 0.2, 1.9]} m={M.sheet} />
        <Box p={[(ROOM.bedX0 + ROOM.bedX1) / 2, 0.58, -1.8]} s={[0.62, 0.14, 0.32]} m={M.pillow} />
        <mesh material={M.blanket} position={[(ROOM.bedX0 + ROOM.bedX1) / 2 + 0.05, 0.54, -0.55]} rotation={[0, 0.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.8, 0.08, 0.7]} />
        </mesh>
        {/* desk, chair */}
        <Box p={[ROOM.deskX, ROOM.deskTop - 0.02, ROOM.deskZ]} s={[1.4, 0.04, 0.62]} m={M.wood} />
        {[[-0.65, -0.27], [0.65, -0.27], [-0.65, 0.27], [0.65, 0.27]].map(([x, z], i) => <Box key={'dl' + i} p={[ROOM.deskX + x, (ROOM.deskTop - 0.04) / 2, ROOM.deskZ + z]} s={[0.04, ROOM.deskTop - 0.04, 0.04]} m={M.darkWood} />)}
        <Box p={[ROOM.deskX, 0.5, ROOM.chairZ]} s={[0.44, 0.04, 0.42]} m={M.darkWood} />
        {[[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].map(([x, z], i) => <Box key={'cl' + i} p={[ROOM.deskX + x, 0.24, ROOM.chairZ + z]} s={[0.035, 0.48, 0.035]} m={M.darkWood} />)}
        <Box p={[ROOM.deskX, 0.78, ROOM.chairZ + 0.2]} s={[0.44, 0.52, 0.04]} m={M.darkWood} />
        {/* laptop: base and the open lid with the screen */}
        <group position={[ROOM.deskX, ROOM.deskTop, ROOM.deskZ + 0.02]}>
          <Box p={[0, 0.01, 0.06]} s={[0.36, 0.02, 0.25]} m={M.laptop} />
          <group position={[0, 0.02, -0.065]} rotation={[-0.22, 0, 0]}>
            <Box p={[0, 0.12, 0]} s={[0.36, 0.24, 0.012]} m={M.laptop} />
            {st.laptop && (
              <mesh position={[0, 0.12, 0.0068]}>
                <planeGeometry args={[0.33, 0.206]} />
                <meshBasicMaterial map={st.laptop.tex} toneMapped={false} color="#8a8a8a" />
              </mesh>
            )}
          </group>
        </group>
        {/* the phone lying on the desk */}
        <group position={[0.98, ROOM.deskTop + 0.005, -1.55]} rotation={[0, -0.25, 0]}>
          <Box p={[0, 0, 0]} s={[0.074, 0.008, 0.152]} m={M.laptop} />
          {st.phone && (
            <mesh position={[0, 0.0045, 0]} rotation={[-PI / 2, 0, 0]}>
              <planeGeometry args={[0.068, 0.144]} />
              <meshBasicMaterial map={st.phone.tex} toneMapped={false} color={new THREE.Color().setScalar(0.08 + 0.92 * (st.phoneLit ?? 0))} />
            </mesh>
          )}
        </group>
        {/* folder and papers, mug, desk lamp, a few books */}
        {st.deskFolder !== false && (
          <group position={[0.06, ROOM.deskTop + 0.012, -1.62]} rotation={[0, 0.2, 0]}>
            <Box p={[0, 0, 0]} s={[0.25, 0.012, 0.33]} m={M.folder} />
            <Box p={[0.02, 0.012, 0.01]} s={[0.21, 0.004, 0.29]} m={M.paper} />
          </group>
        )}
        <Cyl p={[0.32, ROOM.deskTop + 0.05, -1.86]} r0={0.04} r1={0.035} h={0.1} m={M.mug} />
        <group position={[1.22, ROOM.deskTop, -1.82]}>
          <Cyl p={[0, 0.01, 0]} r0={0.07} r1={0.08} h={0.02} m={M.laptop} />
          <Cyl p={[0, 0.2, 0]} r0={0.01} r1={0.01} h={0.4} m={M.laptop} />
          <mesh position={[0.02, 0.42, 0.06]} rotation={[0.9, 0, 0]} material={M.laptop}>
            <coneGeometry args={[0.08, 0.12, 14, 1, true]} />
          </mesh>
          <mesh position={[0.02, 0.4, 0.08]}>
            <sphereGeometry args={[0.025, 8, 6]} />
            <meshBasicMaterial color="#ffe2b0" toneMapped={false} transparent opacity={lampOn} />
          </mesh>
        </group>
        {M.bookCols.map((m, i) => <Box key={'bk' + i} p={[1.25 - i * 0.045, ROOM.deskTop + 0.12, -1.95]} s={[0.04, 0.24 - (i % 2) * 0.03, 0.17]} m={m} />)}
        {/* shelf on the right wall with books */}
        <Box p={[1.88, 1.62, -0.9]} s={[0.28, 0.03, 0.9]} m={M.wood} />
        {Array.from({length: 12}).map((_, i) => <Box key={'sb' + i} p={[1.88, 1.75, -1.3 + i * 0.07]} s={[0.2, 0.22 - (i % 3) * 0.03, 0.05]} m={M.bookCols[i % 5]} />)}
        {/* calendar with crossed days, wall clock, the interview shirt on a hanger */}
        <group position={[-0.62, 1.65, -1.995]}>
          <Box p={[0, 0, 0]} s={[0.42, 0.56, 0.01]} m={M.calendar} cast={false} />
          {Array.from({length: 20}).map((_, i) => (
            <mesh key={i} position={[-0.16 + (i % 5) * 0.08, 0.1 - Math.floor(i / 5) * 0.07, 0.007]} rotation={[0, 0, 0.7]}>
              <planeGeometry args={[0.05, 0.006]} />
              <meshBasicMaterial color="#c0392b" />
            </mesh>
          ))}
          <mesh position={[0, 0.22, 0.007]}>
            <planeGeometry args={[0.42, 0.1]} />
            <meshBasicMaterial color="#c0392b" />
          </mesh>
        </group>
        <group position={[-2.02, 2.1, -0.4]} rotation={[0, PI / 2, 0]}>
          <Cyl p={[0, 0, 0]} r0={0.16} r1={0.16} h={0.03} m={M.calendar} seg={24} />
        </group>
        <group position={[1.98, 1.3, 0.55]} rotation={[0, -PI / 2, 0]}>
          <Box p={[0, 0.45, 0]} s={[0.5, 0.02, 0.02]} m={M.darkWood} />
          <mesh material={M.shirt} position={[0, 0.08, 0.02]} castShadow>
            <boxGeometry args={[0.5, 0.72, 0.04]} />
          </mesh>
        </group>
        {/* the prayer mat folded on the floor by the bed */}
        <Box p={[-0.7, 0.03, 0.4]} s={[0.6, 0.05, 0.4]} m={M.sajadah} />
        <Dust s={s} soft={tex.soft} k={k} />
      </group>
    );
  }

  // ================================================================ TOWN
  const lamps = L.lamps;
  const fairOn = tod === 'morning';
  // traffic: motorbikes and cars on loops along the street
  const traffic = Array.from({length: 9}).map((_, i) => {
    const r = prng(500 + i);
    const dir: 1 | -1 = i % 2 ? 1 : -1;
    const v = 7 + r() * 5;
    const span = 260;
    const x = (((r() * span + s * v * dir) % span) + span) % span - span / 2 - 40;
    return {x, dir, z: dir > 0 ? 9.6 : 6.4, car: i % 4 === 3, col: ['#b02a2a', '#1e3a6a', '#e8e8e8', '#2a2a2a', '#8a8a8a'][i % 5], rider: RIDERS[i % RIDERS.length]};
  });
  return (
    <group>
      <Sky2 zen={L.zen} mid={L.mid} hor={L.hor} sunDir={L.sunDir} sunColor={L.sun} sunDisc={L.sunDisc} sunGlow={L.glow} line={L.line} lineColor={L.sun} radius={700} />
      <primitive object={sunTarget} />
      <directionalLight position={sunPos.toArray()} target={sunTarget} color={L.sun} intensity={L.sunI} castShadow
        shadow-mapSize-width={4096} shadow-mapSize-height={4096} shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34}
        shadow-camera-near={1} shadow-camera-far={220} shadow-bias={-0.0004} shadow-normalBias={0.03} />
      <hemisphereLight args={L.hemi} />
      <ambientLight intensity={L.amb} />
      {(tod === 'dawn' || tod === 'dusk') && (
        <>
          <Flock s={s} from={tod === 'dawn' ? [-150, 30, 10] : [60, 28, -60]} dir={tod === 'dawn' ? [3.2, 0.2, -1] : [-2.6, 0.1, 1.2]} n={14} m={M.bird} t0={tod === 'dawn' ? 186 : 151} />
          <MistBand p={[tod === 'dawn' ? -160 : 80, 2.5, -40]} w={420} h={10} color={L.hor} opacity={0.35} />
        </>
      )}

      {/* ---- ground: street, sidewalks, curbs, courtyard */}
      <Plane p={[-40, -0.01, 8]} s={[800, 8.4]} m={M.asphalt} />
      {Array.from({length: 60}).map((_, i) => <Plane key={'ln' + i} p={[-240 + i * 8, 0.002, 8]} s={[3.2, 0.14]} m={M.lane} recv={false} />)}
      <Box p={[-40, 0.075, STREET.walkN]} s={[800, 0.15, 1.6]} m={M.walk} cast={false} />
      <Box p={[-40, 0.075, STREET.walkS + 0.0]} s={[800, 0.15, 1.6]} m={M.walk} cast={false} />
      <Box p={[-40, 0.08, STREET.z0 + 0.06]} s={[800, 0.16, 0.12]} m={M.curb} cast={false} />
      <Box p={[-40, 0.08, STREET.z1 - 0.06]} s={[800, 0.16, 0.12]} m={M.curb} cast={false} />
      <Plane p={[0, 0.01, -2.7]} s={[28, 9.8]} m={M.court} />

      {/* ---- the mosque */}
      <Masjid M={M} s={s} lamps={lamps} tod={tod} />
      <Pigeons s={s} spots={[[-7.2, -2.4], [-6.6, -1.2], [-8.0, -3.6], [-6.0, -4.2], [-8.6, -1.8], [-7.4, -5.0], [-9.2, -3.0]]} flyAt={st.pigeonsFly ?? 9999} m={M.pigeon} wing={M.pigeonWing} />
      <Tree p={[-10.5, 0, -1.6]} s={1.05} m={M.leaf} trunk={M.trunk} t={s} seed={1} />
      <Tree p={[10.4, 0, -1.0]} s={0.95} m={M.leafDark} trunk={M.trunk} t={s} seed={4} />
      {/* fence, gate and the gate lamps */}
      {[-1, 1].map((sdx) => (
        <group key={'f' + sdx}>
          <Box p={[sdx * 8.2, 0.3, MASJID.gateZ]} s={[12.4, 0.6, 0.3]} m={M.white} />
          {Array.from({length: 6}).map((_, i) => <Box key={i} p={[sdx * (2.6 + i * 2.3), 0.9, MASJID.gateZ]} s={[0.34, 1.8, 0.34]} m={M.white} />)}
          {Array.from({length: 46}).map((_, i) => <Cyl key={'r' + i} p={[sdx * (2.5 + i * 0.25), 1.1, MASJID.gateZ]} r0={0.012} r1={0.012} h={1.0} m={M.iron} seg={5} cast={false} />)}
          <Box p={[sdx * 8.2, 1.58, MASJID.gateZ]} s={[12.4, 0.05, 0.06]} m={M.iron} cast={false} />
          {/* gate pillar with a small cap dome and a lamp */}
          <Box p={[sdx * (MASJID.gateHalf + 0.25), 1.4, MASJID.gateZ]} s={[0.5, 2.8, 0.5]} m={M.white} />
          <mesh material={M.dome} position={[sdx * (MASJID.gateHalf + 0.25), 2.9, MASJID.gateZ]} castShadow>
            <sphereGeometry args={[0.28, 14, 10, 0, PI * 2, 0, PI / 2]} />
          </mesh>
          <mesh material={lamps > 0.2 ? M.lampGlow : M.lampOff} position={[sdx * (MASJID.gateHalf + 0.25), 2.55, MASJID.gateZ + 0.3]}>
            <sphereGeometry args={[0.1, 10, 8]} />
          </mesh>
          <Glow p={[sdx * (MASJID.gateHalf + 0.25), 2.55, MASJID.gateZ + 0.34]} size={1.2} color="#ffcf8a" opacity={0.6 * lamps} />
          {lamps > 0.2 && <pointLight position={[sdx * (MASJID.gateHalf + 0.25), 2.5, MASJID.gateZ + 0.6]} color="#ffc890" intensity={3 * lamps} distance={7} decay={1.6} />}
        </group>
      ))}
      <PointedArch p={[0, 2.6, MASJID.gateZ - 0.15]} w={4.4} h={1.6} d={0.3} t={0.25} m={M.white} />
      <Box p={[0, 4.35, MASJID.gateZ]} s={[4.9, 0.12, 0.34]} m={M.green} />

      {/* ---- north side beyond the compound: shop houses with their backs to the mosque */}
      {[-1, 1].map((sdx) =>
        Array.from({length: 9}).map((_, i) => {
          const x = sdx * (16.5 + i * 5.2);
          const h = 6 + ((i * 7 + (sdx > 0 ? 3 : 0)) % 4) * 1.3;
          return <Shop key={sdx + ':' + i} x={x} z={1.9} face={1} h={h} i={i + (sdx > 0 ? 2 : 0)} M={M} lamps={lamps} />;
        })
      )}
      {/* ---- south side: shops, the warung, the job fair, more shops */}
      {Array.from({length: 14}).map((_, i) => {
        const x = -60 + i * 5.2;
        if (x > WARUNG.x0 - 2.7 && x < WARUNG.x1 + 2.7) return null;
        if (x > FAIR.x0 - 2.6) return null;
        return <Shop key={'s' + i} x={x} z={STREET.shopZ} face={-1} h={6 + (i % 3) * 1.5} i={i + 1} M={M} lamps={lamps} />;
      })}
      {Array.from({length: 9}).map((_, i) => <Shop key={'s2' + i} x={FAIR.x1 + 2.6 + i * 5.2} z={STREET.shopZ} face={-1} h={6 + (i % 3) * 1.4} i={i + 3} M={M} lamps={lamps} />)}
      <Warung M={M} s={s} tea={!!st.tea} lamps={lamps} />
      <Fair M={M} on={fairOn} />

      {/* ---- poles and wires, street lamps, trees on the south walk */}
      {Array.from({length: 22}).map((_, i) => {
        const x = -60 + i * 9;
        if (Math.abs(x) < 3) return null;
        return (
          <group key={'pl' + i}>
            <Cyl p={[x, 3.6, 2.75]} r0={0.09} r1={0.12} h={7.2} m={M.pole} seg={8} />
            <Box p={[x, 6.6, 2.75]} s={[0.08, 0.08, 1.4]} m={M.pole} />
            <Box p={[x, 6.3, 3.6]} s={[0.06, 0.06, 1.8]} m={M.pole} cast={false} />
            <mesh material={lamps > 0.2 ? M.lampGlow : M.lampOff} position={[x, 6.18, 4.4]}>
              <boxGeometry args={[0.32, 0.08, 0.5]} />
            </mesh>
            <Glow p={[x, 6.0, 4.4]} size={2.2} color="#ffd29a" opacity={0.5 * lamps} />
          </group>
        );
      })}
      <Wires M={M} />
      {[-34, -22, -10, 15, 22].map((x, i) => <Tree key={'st' + i} p={[x, 0.15, 12.7]} s={0.7} m={i % 2 ? M.leaf : M.leafDark} trunk={M.trunk} t={s} seed={i * 3} />)}
      {lamps > 0.2 && [-8, 10, 28].map((x) => <pointLight key={'sl' + x} position={[x, 5.8, 5]} color="#ffcf8a" intensity={6 * lamps} distance={16} decay={1.5} />)}

      {/* ---- traffic */}
      {traffic.map((v, i) => (v.car ? <Car key={'v' + i} p={[v.x, 0, v.z]} dir={v.dir} color={v.col} /> : <Motorbike key={'v' + i} p={[v.x, 0, v.z]} dir={v.dir} color={v.col} rider={v.rider} />))}

      {/* ---- west: the road leaves the town between rice fields; palms, far hills */}
      <Plane p={[-260, -0.02, 8]} s={[400, 600]} m={M.paddy} />
      {Array.from({length: 40}).map((_, i) => {
        const r = prng(900 + i);
        const x = -80 - r() * 260, z = (r() < 0.5 ? -1 : 1) * (14 + r() * 120);
        return <Palm key={'pa' + i} p={[x, 0, z]} h={7 + r() * 6} m={M.palmLeaf} trunk={M.trunk} t={s + i} lean={(r() - 0.5) * 0.3} />;
      })}
      {Array.from({length: 18}).map((_, i) => <Box key={'dk' + i} p={[-90 - i * 14, 0.06, 8]} s={[0.4, 0.12, 300]} m={M.dike} cast={false} />)}
      <group rotation={[0, -PI / 2, 0]}>
        <Ridge z={-420} width={1400} base={30} height={55} color={tod === 'dawn' ? '#6a5a7a' : '#7a8a9a'} seed={3} />
        <Ridge z={-300} width={1100} base={18} height={26} color={tod === 'dawn' ? '#4a4256' : '#5a6a5a'} seed={7} />
      </group>
      <group rotation={[0, PI / 2, 0]}>
        <Ridge z={-420} width={1400} base={30} height={50} color="#7a8a9a" seed={5} />
      </group>
      <Ridge z={-420} width={1400} base={30} height={60} color="#8a96a6" seed={9} />
      <Ridge z={420} width={1400} base={30} height={50} color="#8a96a6" seed={11} />
    </group>
  );
};

const RIDERS: PersonLook[] = [
  {shirt: '#2a4a6a', pants: '#2a2a2a', skin: '#b07c56', cap: '#e0e0e0'},
  {shirt: '#6a2a2a', pants: '#3a3a3a', skin: '#a8714d', cap: '#202020'},
  {shirt: '#3a6a4a', pants: '#2a2a30', skin: '#c08a62', cap: '#b02a2a'},
  {shirt: '#d8d0c0', pants: '#3a3a3a', skin: '#b07c56', cap: '#2a4a8a'},
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Mats = Record<string, any>;
const m1 = (x: unknown) => x as THREE.Material;
const mA = (x: unknown) => x as THREE.Material[];

/** the mosque: raised hall with a front veranda, steps in the middle, a dome on a drum, four small domes, a minaret */
const Masjid: React.FC<{M: Mats; s: number; lamps: number; tod: Tod}> = ({M, s, lamps, tod}) => {
  const F = MASJID.floorY, E = MASJID.edgeZ, HZ = MASJID.hallZ;
  const cols = [-8.6, -6.0, -3.4, 3.4, 6.0, 8.6];
  const sandals = useMemo(() => {
    const r = prng(61);
    return Array.from({length: 26}, () => [(r() < 0.5 ? -1 : 1) * (3.4 + r() * 5), E + 0.5 + r() * 0.8, r() * PI * 2, Math.floor(r() * 4)] as const);
  }, []);
  const inside = tod === 'dusk' || tod === 'night' ? 1 : tod === 'dawn' ? 0.6 : 0;
  return (
    <group>
      {/* veranda floor and its front face, the two steps */}
      <Box p={[0, F / 2, (E + HZ) / 2 - 0.0]} s={[19, F, HZ - E < 0 ? E - HZ : HZ - E]} m={m1(M.ceramic)} />
      <Box p={[0, F - 0.01, E - 0.02]} s={[19, 0.04, 0.06]} m={m1(M.whiteTrim)} cast={false} />
      <Box p={[0, 0.35 / 2, E + 0.2]} s={[MASJID.stepX * 2, 0.35, 0.4]} m={m1(M.ceramic)} />
      <Box p={[0, 0.175 / 2, E + 0.6]} s={[MASJID.stepX * 2, 0.175, 0.4]} m={m1(M.ceramic)} />
      {/* sandals left at the edge (fewer later in the day) */}
      {sandals.slice(0, tod === 'noon' ? 26 : 8).map(([x, z, r, c], i) => (
        <group key={'sa' + i} position={[x, 0.03, z]} rotation={[0, r, 0]}>
          <Box p={[-0.06, 0, 0]} s={[0.1, 0.03, 0.26]} m={mA(M.sandal)[c]} cast={false} />
          <Box p={[0.06, 0, 0.03]} s={[0.1, 0.03, 0.26]} m={mA(M.sandal)[c]} cast={false} />
        </group>
      ))}
      {/* veranda columns, arches between them, the roof slab, the frieze */}
      {cols.map((x) => (
        <group key={'c' + x}>
          <Cyl p={[x, F + 1.8, E - 0.35]} r0={0.2} r1={0.22} h={3.6} m={m1(M.white)} />
          <Box p={[x, F + 0.12, E - 0.35]} s={[0.56, 0.24, 0.56]} m={m1(M.whiteTrim)} />
          <Box p={[x, F + 3.52, E - 0.35]} s={[0.5, 0.16, 0.5]} m={m1(M.whiteTrim)} />
        </group>
      ))}
      {[[-7.3, 2.6], [-4.7, 2.6], [0, 6.8], [4.7, 2.6], [7.3, 2.6]].map(([x, w]) => (
        <PointedArch key={'pa' + x} p={[x, F + 2.2, E - 0.5]} w={w - 0.46} h={1.4} d={0.3} t={0.01} m={m1(M.white)} />
      ))}
      <Box p={[0, F + 3.95, (E + HZ) / 2 - 0.2]} s={[19.6, 0.5, HZ - E < 0 ? E - HZ + 0.8 : 1]} m={m1(M.white)} />
      <mesh material={m1(M.frieze)} position={[0, F + 3.95, E - 0.39]}>
        <planeGeometry args={[19.6, 0.42]} />
      </mesh>
      {Array.from({length: 20}).map((_, i) => <Box key={'cr' + i} p={[-9.5 + i, F + 4.4, E - 0.5]} s={[0.5, 0.4, 0.2]} m={m1(M.white)} />)}
      {/* pendant lamps under the veranda */}
      {[-6, -1.5, 1.5, 6].map((x) => (
        <group key={'pl' + x}>
          <Cyl p={[x, F + 3.3, E - 1.6]} r0={0.005} r1={0.005} h={0.8} m={m1(M.iron)} seg={4} cast={false} />
          <mesh material={lamps > 0.2 ? m1(M.lampGlow) : m1(M.lampOff)} position={[x, F + 2.85, E - 1.6]}>
            <sphereGeometry args={[0.16, 12, 10]} />
          </mesh>
          <Glow p={[x, F + 2.85, E - 1.6]} size={1.6} color="#ffd29a" opacity={0.55 * lamps} />
        </group>
      ))}
      {lamps > 0.2 && <pointLight position={[0, F + 2.6, E - 1.8]} color="#ffcf8a" intensity={10 * lamps} distance={12} decay={1.5} />}
      {/* the hall: front wall with three arched doors, windows on the sides */}
      <Box p={[0, F + 3.4, (HZ - 24) / 2]} s={[18, 6.8, 24 + HZ]} m={m1(M.white)} />
      {[-4.2, 0, 4.2].map((x) => (
        <group key={'d' + x}>
          <mesh material={inside > 0 ? m1(M.archWarm) : m1(M.archDark)} position={[x, F + 1.75, HZ + 0.01]}>
            <planeGeometry args={[1.9, 3.5]} />
          </mesh>
          <PointedArch p={[x, F, HZ - 0.02]} w={1.9} h={3.5} d={0.14} t={0.14} m={m1(M.whiteTrim)} />
        </group>
      ))}
      {[-7.4, 7.4].map((x) => (
        <mesh key={'w' + x} material={inside > 0 ? m1(M.archWarm) : m1(M.archDark)} position={[x, F + 2.4, HZ + 0.01]}>
          <planeGeometry args={[1.0, 1.8]} />
        </mesh>
      ))}
      {inside > 0 && <pointLight position={[0, F + 2, HZ + 1.2]} color="#ffc070" intensity={8 * inside} distance={10} decay={1.5} />}
      <mesh material={m1(M.frieze)} position={[0, F + 6.5, HZ + 0.01]}>
        <planeGeometry args={[18, 0.5]} />
      </mesh>
      {/* drum, dome, finial with a crescent */}
      <Cyl p={[0, F + 7.6, -18.5]} r0={4.0} r1={4.1} h={1.6} m={m1(M.white)} seg={32} />
      {Array.from({length: 16}).map((_, i) => {
        const a = (i / 16) * PI * 2;
        return (
          <mesh key={'dw' + i} material={inside > 0 ? m1(M.archWarm) : m1(M.archDark)} position={[Math.sin(a) * 4.11, F + 7.6, -18.5 + Math.cos(a) * 4.11]} rotation={[0, a, 0]}>
            <planeGeometry args={[0.5, 0.9]} />
          </mesh>
        );
      })}
      <mesh material={m1(M.dome)} position={[0, F + 8.4, -18.5]} scale={[1, 1.18, 1]} castShadow>
        <sphereGeometry args={[4.3, 40, 24, 0, PI * 2, 0, PI / 2]} />
      </mesh>
      <Cyl p={[0, F + 13.7, -18.5]} r0={0.05} r1={0.12} h={1.2} m={m1(M.gold)} seg={10} />
      <mesh material={m1(M.gold)} position={[0, F + 14.3, -18.5]}>
        <sphereGeometry args={[0.2, 12, 10]} />
      </mesh>
      <mesh material={m1(M.gold)} position={[0, F + 14.95, -18.5]} rotation={[0, 0, 0.5]}>
        <torusGeometry args={[0.32, 0.06, 8, 20, PI * 1.25]} />
      </mesh>
      {[[-6.8, -14.2], [6.8, -14.2], [-6.8, -22.6], [6.8, -22.6]].map(([x, z]) => (
        <group key={'sd' + x + z}>
          <Cyl p={[x, F + 7.2, z]} r0={1.0} r1={1.0} h={0.8} m={m1(M.white)} seg={20} />
          <mesh material={m1(M.dome)} position={[x, F + 7.6, z]} scale={[1, 1.2, 1]} castShadow>
            <sphereGeometry args={[1.05, 20, 12, 0, PI * 2, 0, PI / 2]} />
          </mesh>
          <Cyl p={[x, F + 9.0, z]} r0={0.02} r1={0.05} h={0.6} m={m1(M.gold)} seg={6} />
        </group>
      ))}
      {/* the minaret */}
      <group position={[-12.2, 0, -11.5]}>
        <Box p={[0, 1.6, 0]} s={[2.0, 3.2, 2.0]} m={m1(M.white)} />
        <Cyl p={[0, 9.5, 0]} r0={0.72} r1={0.85} h={13} m={m1(M.white)} seg={8} />
        {[6, 10, 14].map((y) => (
          <mesh key={y} material={m1(M.frieze)} position={[0, y, 0]}>
            <cylinderGeometry args={[0.86, 0.86, 0.3, 8, 1, true]} />
          </mesh>
        ))}
        <Cyl p={[0, 16.2, 0]} r0={1.25} r1={0.9} h={0.5} m={m1(M.white)} seg={8} />
        {Array.from({length: 8}).map((_, i) => {
          const a = (i / 8) * PI * 2;
          return <Box key={'bp' + i} p={[Math.sin(a) * 1.1, 16.75, Math.cos(a) * 1.1]} s={[0.12, 0.6, 0.12]} m={m1(M.white)} />;
        })}
        <Cyl p={[0, 17.1, 0]} r0={1.2} r1={1.2} h={0.1} m={m1(M.white)} seg={8} />
        <Cyl p={[0, 18.4, 0]} r0={0.6} r1={0.65} h={2.6} m={m1(M.white)} seg={8} />
        <mesh material={m1(M.dome)} position={[0, 19.7, 0]} scale={[1, 1.5, 1]} castShadow>
          <sphereGeometry args={[0.72, 16, 10, 0, PI * 2, 0, PI / 2]} />
        </mesh>
        <Cyl p={[0, 21.3, 0]} r0={0.02} r1={0.06} h={1.0} m={m1(M.gold)} seg={6} />
        <mesh material={m1(M.gold)} position={[0, 21.95, 0]} rotation={[0, 0, 0.5]}>
          <torusGeometry args={[0.2, 0.04, 6, 16, PI * 1.25]} />
        </mesh>
        {/* loudspeakers on the balcony */}
        {[0, PI / 2, PI, -PI / 2].map((a) => (
          <mesh key={a} material={m1(M.lampOff)} position={[Math.sin(a) * 0.75, 18.9, Math.cos(a) * 0.75]} rotation={[PI / 2 - 0.25, 0, -a]}>
            <coneGeometry args={[0.16, 0.36, 10, 1, true]} />
          </mesh>
        ))}
        {lamps > 0.2 && <Glow p={[0, 17.5, 1.3]} size={2.4} color="#bff0d0" opacity={0.35 * lamps} />}
      </group>
      {/* the ablution place on the east side */}
      <group position={[12.2, 0, -5.4]}>
        <Box p={[0, 0.45, 0]} s={[0.6, 0.9, 4.0]} m={m1(M.ceramic)} />
        {Array.from({length: 6}).map((_, i) => <Cyl key={i} p={[-0.32, 0.95, -1.6 + i * 0.64]} r0={0.025} r1={0.025} h={0.14} m={m1(M.gold)} seg={6} />)}
        <Box p={[0, 2.6, 0]} s={[2.0, 0.12, 4.6]} m={m1(M.green)} />
        {[-1.6, 1.6].map((z) => <Cyl key={z} p={[0.8, 1.3, z]} r0={0.06} r1={0.06} h={2.6} m={m1(M.white)} seg={8} />)}
      </group>
      {/* a hint of the rear: a wall closing the compound */}
      <Box p={[0, 1.5, -26]} s={[30, 3, 0.4]} m={m1(M.white)} />
      <Box p={[-14.2, 1.2, -12]} s={[0.4, 2.4, 28]} m={m1(M.white)} />
      <Box p={[14.2, 1.2, -12]} s={[0.4, 2.4, 28]} m={m1(M.white)} />
      <Plane p={[0, 0.005, -17]} s={[28, 18]} m={m1(M.court)} />
    </group>
  );
};

/** a two-storey shop house; face = +1 fronts +z, -1 fronts -z */
const Shop: React.FC<{x: number; z: number; face: 1 | -1; h: number; i: number; M: Mats; lamps: number}> = ({x, z, face, h, i, M, lamps}) => {
  const d = 8;
  const awn = [M.awningR, M.awningB, M.awningG][i % 3];
  const signs = mA(M.signs);
  const fac = mA(M.facades);
  return (
    <group position={[x, 0, z - (face * d) / 2]}>
      <Box p={[0, h / 2, 0]} s={[5.0, h, d]} m={fac[i % fac.length]} />
      {/* storefront: dark interior or a rolling shutter */}
      <mesh material={i % 4 === 1 ? m1(M.lampOff) : m1(M.glass)} position={[0, 1.4, (face * d) / 2 + face * 0.01]} rotation={[0, face > 0 ? 0 : PI, 0]}>
        <planeGeometry args={[4.2, 2.6]} />
      </mesh>
      {lamps > 0.2 && i % 2 === 0 && (
        <mesh position={[0, 1.4, (face * d) / 2 + face * 0.02]} rotation={[0, face > 0 ? 0 : PI, 0]}>
          <planeGeometry args={[4.0, 2.4]} />
          <meshBasicMaterial color="#ffcf8a" transparent opacity={0.55 * lamps} toneMapped={false} />
        </mesh>
      )}
      <mesh material={m1(awn)} position={[0, 3.05, (face * d) / 2 + face * 0.7]} rotation={[face * 0.35, face > 0 ? 0 : PI, 0]} castShadow>
        <planeGeometry args={[5.0, 1.5]} />
      </mesh>
      <mesh material={signs[i % signs.length]} position={[0, 3.75, (face * d) / 2 + face * 0.05]} rotation={[0, face > 0 ? 0 : PI, 0]}>
        <planeGeometry args={[3.6, 0.9]} />
      </mesh>
      <Box p={[0, h + 0.2, 0]} s={[5.2, 0.4, d + 0.2]} m={m1(M.whiteTrim)} />
    </group>
  );
};

/** the warung: an open front with a counter, jars, a bench and a small table on the walk */
const Warung: React.FC<{M: Mats; s: number; tea: boolean; lamps: number}> = ({M, s, tea, lamps}) => {
  const W = WARUNG;
  const cx = (W.x0 + W.x1) / 2, w = W.x1 - W.x0;
  const Z = STREET.shopZ;
  return (
    <group>
      {/* the room behind: walls, back shelves, roof */}
      <Box p={[cx, 1.6, Z + 3.6]} s={[w, 3.2, 0.2]} m={m1(M.cream)} />
      <Box p={[W.x0, 1.6, Z + 1.8]} s={[0.2, 3.2, 3.8]} m={m1(M.cream)} />
      <Box p={[W.x1, 1.6, Z + 1.8]} s={[0.2, 3.2, 3.8]} m={m1(M.cream)} />
      <Box p={[cx, 3.25, Z + 1.8]} s={[w + 0.3, 0.12, 3.9]} m={m1(M.darkWood)} />
      <Box p={[cx, 4.6, Z + 1.8]} s={[w + 0.3, 2.6, 3.9]} m={mA(M.facades)[2]} />
      <Box p={[cx, 0.01, Z + 1.8]} s={[w, 0.02, 3.7]} m={m1(M.ceramic)} />
      {[1.0, 1.6, 2.2].map((y) => <Box key={y} p={[cx, y, Z + 3.35]} s={[w - 0.6, 0.04, 0.4]} m={m1(M.wood)} />)}
      {Array.from({length: 24}).map((_, i) => (
        <Box key={'g' + i} p={[W.x0 + 0.6 + (i % 8) * 0.55, 1.15 + Math.floor(i / 8) * 0.6, Z + 3.3]} s={[0.22, 0.26, 0.2]} m={mA(M.snack)[i % 3]} />
      ))}
      {/* counter with glass jars, a thermos, cups */}
      <Box p={[cx, 0.5, Z + 0.8]} s={[w - 0.8, 1.0, 0.6]} m={m1(M.wood)} />
      <Box p={[cx, 1.02, Z + 0.8]} s={[w - 0.7, 0.04, 0.7]} m={m1(M.darkWood)} />
      {Array.from({length: 6}).map((_, i) => (
        <group key={'j' + i} position={[W.x0 + 0.9 + i * 0.7, 1.04, Z + 0.72]}>
          <Cyl p={[0, 0.16, 0]} r0={0.12} r1={0.12} h={0.32} m={m1(M.jar)} seg={14} cast={false} />
          <Cyl p={[0, 0.1, 0]} r0={0.1} r1={0.1} h={0.18} m={mA(M.snack)[i % 3]} seg={10} />
          <Cyl p={[0, 0.34, 0]} r0={0.1} r1={0.1} h={0.04} m={m1(M.awningR)} seg={14} />
        </group>
      ))}
      <Cyl p={[W.x1 - 0.7, 1.24, Z + 0.95]} r0={0.1} r1={0.1} h={0.42} m={m1(M.awningR)} seg={12} />
      {/* awning over the walk, the sign */}
      <mesh material={m1(M.awningG)} position={[cx, 3.0, Z - 0.75]} rotation={[-0.32, PI, 0]} castShadow>
        <planeGeometry args={[w + 0.4, 1.8]} />
      </mesh>
      {[W.x0 + 0.15, W.x1 - 0.15].map((x) => <Cyl key={x} p={[x, 1.4, Z - 1.5]} r0={0.04} r1={0.04} h={2.8} m={m1(M.iron)} seg={6} />)}
      <mesh material={m1(M.warungSign)} position={[cx, 3.7, Z - 0.05]} rotation={[0, PI, 0]}>
        <planeGeometry args={[3.6, 0.9]} />
      </mesh>
      {/* the bench and the small table on the walk */}
      <Box p={[(W.benchX0 + W.benchX1) / 2, W.seat - 0.03, W.benchZ]} s={[W.benchX1 - W.benchX0, 0.06, 0.4]} m={m1(M.wood)} />
      {[W.benchX0 + 0.15, W.benchX1 - 0.15].map((x) => <Box key={x} p={[x, (W.seat - 0.06) / 2 + 0.15, W.benchZ]} s={[0.06, W.seat - 0.21, 0.36]} m={m1(M.darkWood)} />)}
      <Box p={[W.tableX, 0.71, W.benchZ - 0.05]} s={[0.6, 0.04, 0.6]} m={m1(M.wood)} />
      <Box p={[W.tableX, 0.43, W.benchZ - 0.05]} s={[0.06, 0.56, 0.06]} m={m1(M.darkWood)} />
      {tea && (
        <group position={[W.tableX - 0.12, 0.73, W.benchZ - 0.08]}>
          <Cyl p={[0, 0.06, 0]} r0={0.038} r1={0.032} h={0.12} m={m1(M.glassTea)} seg={14} cast={false} />
          <Cyl p={[0, 0.05, 0]} r0={0.034} r1={0.029} h={0.09} m={m1(M.tea)} seg={14} />
          {[0, 1, 2].map((i) => {
            const t = (s * 0.35 + i / 3) % 1;
            return (
              <mesh key={i} position={[Math.sin(s + i) * 0.01, 0.14 + t * 0.18, 0]}>
                <planeGeometry args={[0.04 + t * 0.06, 0.08]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={(1 - t) * 0.18} depthWrite={false} />
              </mesh>
            );
          })}
        </group>
      )}
      {lamps > 0.2 && <pointLight position={[cx, 2.9, Z + 1.0]} color="#ffd29a" intensity={5 * lamps} distance={8} decay={1.5} />}
    </group>
  );
};

/** the job fair: a hall set back behind a forecourt, a tent with tables and the banner (morning only) */
const Fair: React.FC<{M: Mats; on: boolean}> = ({M, on}) => {
  const cx = (FAIR.x0 + FAIR.x1) / 2, w = FAIR.x1 - FAIR.x0;
  return (
    <group>
      <Plane p={[cx, 0.02, (STREET.shopZ + FAIR.faceZ) / 2]} s={[w, FAIR.faceZ - STREET.shopZ]} m={m1(M.court)} />
      <Box p={[cx, 5, FAIR.faceZ + 5]} s={[w, 10, 10]} m={m1(M.white)} />
      {Array.from({length: 3}).map((_, fl) =>
        Array.from({length: 7}).map((__, i) => (
          <mesh key={fl + ':' + i} material={m1(M.glass)} position={[FAIR.x0 + 2 + i * 3, 2.2 + fl * 3, FAIR.faceZ - 0.01]} rotation={[0, PI, 0]}>
            <planeGeometry args={[2.2, 1.8]} />
          </mesh>
        ))
      )}
      <Box p={[cx, 9.6, FAIR.faceZ - 0.3]} s={[w + 0.4, 0.8, 0.6]} m={m1(M.blue)} />
      {/* low wall along the walk with an opening */}
      <Box p={[FAIR.x0 + 3, 0.4, STREET.shopZ + 0.2]} s={[6, 0.8, 0.25]} m={m1(M.white)} />
      <Box p={[FAIR.x1 - 6, 0.4, STREET.shopZ + 0.2]} s={[12, 0.8, 0.25]} m={m1(M.white)} />
      {on && (
        <group>
          {/* tent: four poles, a pitched white roof */}
          {[[-4, -2.2], [4, -2.2], [-4, 2.2], [4, 2.2]].map(([x, z], i) => <Cyl key={i} p={[FAIR.tentX + x, 1.4, FAIR.tentZ + z]} r0={0.05} r1={0.05} h={2.8} m={m1(M.iron)} seg={6} />)}
          <mesh material={m1(M.tent)} position={[FAIR.tentX, 3.25, FAIR.tentZ]} rotation={[0, PI / 4, 0]} scale={[1.6, 1, 0.9]} castShadow>
            <coneGeometry args={[4.4, 1.0, 4, 1, true]} />
          </mesh>
          <mesh material={m1(M.banner)} position={[FAIR.tentX, 2.45, FAIR.tentZ - 2.25]} rotation={[0, PI, 0]}>
            <planeGeometry args={[6.4, 1.0]} />
          </mesh>
          {/* the registration tables */}
          {[-2.2, 0, 2.2].map((x) => (
            <group key={x}>
              <Box p={[FAIR.tentX + x, 0.4, FAIR.tableZ]} s={[1.8, 0.8, 0.7]} m={m1(M.cloth)} />
              {[-0.5, 0.2].map((dx) => <Box key={dx} p={[FAIR.tentX + x + dx, 0.82, FAIR.tableZ]} s={[0.3, 0.03, 0.22]} m={m1(M.paper)} />)}
            </group>
          ))}
        </group>
      )}
    </group>
  );
};

/** sagging cables between the poles */
const Wires: React.FC<{M: Mats}> = ({M}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < 21; i++) {
        const x0 = -60 + i * 9, x1 = x0 + 9;
        for (let k = 0; k < 10; k++) {
          const a = k / 10, b = (k + 1) / 10;
          const y = (t: number) => 6.9 - c * 0.25 - Math.sin(t * PI) * 0.45;
          pts.push(new THREE.Vector3(x0 + (x1 - x0) * a, y(a), 2.75 + (c - 1) * 0.3), new THREE.Vector3(x0 + (x1 - x0) * b, y(b), 2.75 + (c - 1) * 0.3));
        }
      }
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  return <lineSegments geometry={geo} material={M.cable as unknown as THREE.LineBasicMaterial} />;
};

/** dust in the room's window light */
const Dust: React.FC<{s: number; soft: THREE.Texture; k: number}> = ({s, soft, k}) => {
  const seeds = useMemo(() => {
    const r = prng(19);
    return Array.from({length: 60}, () => [r(), r(), r(), r()]);
  }, []);
  return (
    <group>
      {seeds.map(([a, b, c, d], i) => (
        <sprite key={i} position={[-0.4 + a * 1.8, 0.4 + ((b + s * 0.01 * (0.4 + d)) % 1) * 2.0, -1.8 + c * 2.4]} scale={[0.012, 0.012, 1]}>
          <spriteMaterial map={soft} color="#fff2d8" transparent opacity={(0.2 + 0.5 * k) * (0.5 + 0.5 * Math.sin(s * 1.3 + d * 30))} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
};
