import React from 'react';
import {AbsoluteFill, Audio, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters, ClipKey, PathKey, FaceKey} from '../components/Character';
import {useFonts} from '../components/fonts';
import {R14Set, R14Place} from '../components/r14/R14Sets';
import {PostFX, Grade} from '../components/PostFX';
import {FPS} from '../config';

/**
 * Kisah Renungan #14 — "Akhir Tahun, Tapi Belum Jadi Apa-Apa" (9:16, 30 fps, 144.0 s).
 * Voiceover: Gemini TTS "Puck" (public/audio/r14/narration.mp3).
 * Self-composed lived-in SFX & maqam bayati ambient score (public/audio/r14/bg_mix.mp3).
 * Worlds: Blender 3D lived-in Indonesian room (Dec 31), rainy corrugated-roof veranda with planar mirror
 * reflections & GLSL rain ripples, prayer corner with carved rehal & Mushaf, and GLSL golden Jan 1st dawn.
 */

const f = (s: number) => Math.round(s * FPS);
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.88), 0 2px 10px rgba(0,0,0,0.75), 0 0 32px rgba(0,0,0,0.5)';
const cl = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const win = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], cl);

export const DURATION14 = f(144.0);
const ENDCARD_FROM = 138.0;

type V3 = [number, number, number];
type Shot = {from: number; place: R14Place; p0: V3; p1: V3; l0: V3; l1: V3; fov: number};

const SHOTS: Shot[] = [
  // Act 1 (0 - 31s): Lived-in December 31 room — wide & medium-wide, never tight zoom
  {from: 0.0, place: 'room', p0: [1.55, 1.58, 1.55], p1: [1.22, 1.52, 1.05], l0: [-0.25, 1.25, -1.85], l1: [-0.20, 1.22, -1.85], fov: 44},
  {from: 15.0, place: 'room', p0: [-1.45, 1.48, 0.85], p1: [-1.18, 1.44, 0.55], l0: [0.15, 1.15, -1.80], l1: [0.12, 1.12, -1.80], fov: 42},
  // Act 2 (31 - 55s): Empty resolution list & distant GLSL New Year's fireworks outside window
  {from: 31.0, place: 'room', p0: [0.95, 1.42, 0.85], p1: [0.75, 1.40, 0.55], l0: [-0.15, 1.38, -2.10], l1: [-0.15, 1.42, -2.15], fov: 42},
  {from: 44.5, place: 'room', p0: [0.55, 1.46, 0.65], p1: [1.15, 1.62, 1.65], l0: [-0.10, 1.25, -1.85], l1: [-0.15, 1.35, -1.95], fov: 46},
  // Act 3 (55 - 86s): Lived-in rainy Indonesian veranda — corrugated zinc roof, hanging bulb, wet mirror yard
  {from: 55.0, place: 'veranda', p0: [1.25, 1.48, 3.65], p1: [0.95, 1.46, 2.75], l0: [-0.10, 1.38, -1.35], l1: [-0.10, 1.35, -1.35], fov: 46},
  {from: 70.0, place: 'veranda', p0: [-1.35, 1.42, 2.45], p1: [-1.05, 1.44, 1.95], l0: [0.15, 1.42, -1.55], l1: [0.15, 1.45, -1.65], fov: 42},
  // Act 4 (86 - 114s): Quiet night prayer corner — sajadah, carved rehal + Mushaf, hanging brass lantern
  {from: 86.0, place: 'prayer', p0: [1.25, 1.46, 2.25], p1: [0.92, 1.42, 1.65], l0: [0.0, 1.28, -1.10], l1: [0.0, 1.32, -1.15], fov: 44},
  {from: 101.5, place: 'prayer', p0: [-1.10, 1.42, 1.85], p1: [-0.85, 1.45, 1.45], l0: [0.05, 1.38, -1.15], l1: [0.05, 1.44, -1.25], fov: 42},
  // Act 5 (114 - 144s): Golden January 1st GLSL Dawn pouring through tall window + volumetric god-rays
  {from: 114.0, place: 'dawn', p0: [0.95, 1.42, 1.95], p1: [0.65, 1.48, 1.55], l0: [0.0, 1.52, -1.35], l1: [0.0, 1.60, -1.45], fov: 44},
  {from: 127.0, place: 'dawn', p0: [-0.65, 1.48, 1.65], p1: [-1.05, 1.66, 2.75], l0: [0.0, 1.58, -1.40], l1: [0.0, 1.72, -1.60], fov: 48},
];

const shotIdx = (s: number) => {
  let i = 0;
  while (i < SHOTS.length - 1 && SHOTS[i + 1].from <= s) i++;
  return i;
};
const shotEnd = (i: number) => (i < SHOTS.length - 1 ? SHOTS[i + 1].from : 144.0);
const mixV = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const smooth = (t: number) => t * t * (3 - 2 * t);

const GRADES: Record<R14Place, Grade> = {
  room: {sat: 0.96, shadow: [-0.04, 0.0, 0.06], highlight: [0.09, 0.05, -0.02], contrast: 1.22, lift: 0.0, vignette: 0.78, bloom: 0.28, dof: 0.22},
  veranda: {sat: 0.94, shadow: [-0.05, 0.01, 0.07], highlight: [0.10, 0.05, -0.02], contrast: 1.24, lift: 0.0, vignette: 0.80, bloom: 0.34, dof: 0.22},
  prayer: {sat: 0.96, shadow: [-0.04, 0.0, 0.06], highlight: [0.09, 0.05, -0.02], contrast: 1.20, lift: 0.0, vignette: 0.76, bloom: 0.32, dof: 0.22},
  dawn: {sat: 1.02, shadow: [-0.02, 0.0, 0.03], highlight: [0.13, 0.08, -0.03], contrast: 1.18, lift: 0.01, vignette: 0.68, bloom: 0.38, dof: 0.20},
};

// ---------- Character Skeletal Clips, World Path & Expressions ----------

const CLIPS: ClipKey[] = [
  {at: f(0.0), clip: 'sit_phone_still', fade: 0},
  {at: f(15.5), clip: 'sit_read', fade: 0.6},
  {at: f(32.0), clip: 'sit_slump', fade: 0.8},
  {at: f(55.0), clip: 'walk', fade: 0.2},
  {at: f(58.4), clip: 'idle', fade: 0.5},
  {at: f(64.0), clip: 'look_down', fade: 0.6},
  {at: f(74.5), clip: 'idle', fade: 0.6},
  {at: f(86.0), clip: 'idle', fade: 0.2},
  {at: f(92.0), clip: 'dua_in', loop: false, fade: 0.5},
  {at: f(94.0), clip: 'dua', fade: 0.5},
  {at: f(114.0), clip: 'idle', fade: 0.8},
];

const PATH: PathKey[] = [
  // Acts 1-2: Seated at the wooden study desk facing the desk/window (-z)
  {at: f(0.0), x: -0.05, z: -1.25, rotY: Math.PI},
  {at: f(54.95), x: -0.05, z: -1.25, rotY: Math.PI},
  // Act 3: Steps out from the warm doorway onto the rainy veranda (55.0s -> 58.4s), then pauses in the rain
  {at: f(55.0), x: 0.15, z: -1.85, rotY: 0.12, y: 0.10},
  {at: f(58.4), x: -0.25, z: -0.52, rotY: 0.22, y: 0.10, lin: true},
  {at: f(85.95), x: -0.25, z: -0.52, rotY: 0.22, y: 0.10},
  // Acts 4-5: Standing on the maroon-gold sajadah in the prayer corner
  {at: f(86.0), x: 0.0, z: -0.45, rotY: 0.16, y: 0.0},
  {at: f(144.0), x: 0.0, z: -0.45, rotY: 0.16, y: 0.0},
];

const FACE: FaceKey[] = [
  {at: f(0.0), sad: 0.40, smile: 0.0},
  {at: f(32.0), sad: 0.78, smile: 0.0},
  {at: f(55.0), sad: 0.55, smile: 0.0},
  {at: f(75.0), sad: 0.25, smile: 0.05},
  {at: f(86.0), sad: 0.65, smile: 0.0},
  {at: f(105.0), sad: 0.30, smile: 0.10},
  {at: f(115.0), sad: 0.05, smile: 0.28},
  {at: f(136.0), sad: 0.0, smile: 0.35},
];

// ---------- Exact Subtitle Cues synced 1:1 with public/audio/r14/cues.json ----------

const CUES = [
  {from: 3.0, to: 6.39, text: 'Desember tinggal menyisakan satu lembar terakhir.'},
  {from: 6.39, to: 13.8, text: 'Di luar, orang-orang mulai menghitung mundur. Lampu kota menyala, dan layar ponsel penuh dengan ringkasan pencapaian:'},
  {from: 13.8, to: 21.27, text: 'ada yang baru membeli rumah, ada yang naik jabatan, ada yang akhirnya menuntaskan mimpi besarnya.'},
  {from: 21.27, to: 29.85, text: 'Sementara kamu… duduk di meja yang sama, di ruangan yang sama, memandangi buku catatan yang kamu tulis di awal Januari lalu.'},
  {from: 32.05, to: 34.77, text: 'Sebagian besar daftar itu belum tercentang.'},
  {from: 34.77, to: 44.37, text: 'Ada rencana yang terpaksa berhenti di tengah jalan karena keadaan. Ada usaha yang sudah kamu perjuangkan habis-habisan, tapi hasilnya belum juga datang.'},
  {from: 44.37, to: 53.35, text: 'Lalu pelan-pelan, satu kalimat yang paling menyakitkan mulai berbisik di kepalamu: “Setahun penuh sudah berlalu… tapi aku belum jadi apa-apa.”'},
  {from: 55.75, to: 63.23, text: 'Tunggu sebentar. Sebelum kamu menghakimi dirimu sendiri sekejam itu… coba lihat lagi setahun ke belakang dengan mata yang lebih jujur.'},
  {from: 63.23, to: 70.16, text: 'Bukankah ada hari-hari di mana hatimu nyaris hancur, tapi kamu tetap memilih bangun pagi dan bekerja dengan cara yang halal?'},
  {from: 70.16, to: 77.41, text: 'Bukankah ada malam-malam ketika doa terasa lama dijawab, tapi kamu tetap membentangkan sajadah dan tidak pergi meninggalkan Allah?'},
  {from: 77.41, to: 84.56, text: 'Bukankah ada saat-saat ketika kamu punya alasan untuk menyerah, tapi kamu tetap bertahan demi keluarga yang menunggumu di rumah?'},
  {from: 86.96, to: 92.33, text: 'Dunia memang hanya menghitung apa yang terlihat di permukaan: angka, gelar, dan tepuk tangan.'},
  {from: 92.33, to: 101.73, text: 'Tapi di sisi Allah, yang paling mahal bukanlah seberapa cepat kamu sampai ke garis finis—melainkan seberapa setia kamu menjaga langkahmu tetap bersih di jalan-Nya.'},
  {from: 101.73, to: 112.17, text: '“Dan orang-orang yang bersungguh-sungguh di jalan Kami, sungguh akan Kami tunjukkan kepada mereka jalan-jalan Kami.” (QS. Al-‘Ankabut: 69)'},
  {from: 114.57, to: 120.28, text: 'Jadi, kalau akhir tahun ini kamu merasa belum jadi apa-apa di mata manusia… tidak apa-apa.'},
  {from: 120.28, to: 128.15, text: 'Selama kamu masih menjaga imanmu, masih memilih jalan yang halal, dan masih mau bangkit meski pelan—kamu tidak pernah gagal.'},
  {from: 128.15, to: 136.33, text: 'Tutup tahun ini dengan syukur. Karena Allah tidak pernah menyia-nyiakan satu langkah pun dari hamba yang tidak berhenti berusaha.'},
];

const Director: React.FC = () => {
  const frame = useCurrentFrame();
  const {camera} = useThree();
  const s = frame / FPS;
  const idx = shotIdx(s);
  const sh = SHOTS[idx];
  const span = Math.max(0.01, shotEnd(idx) - sh.from);
  const k = smooth(Math.min(1, Math.max(0, (s - sh.from) / span)));
  const p = mixV(sh.p0, sh.p1, k);
  const l = mixV(sh.l0, sh.l1, k);
  // Subtle handheld breathing
  camera.position.set(p[0] + 0.008 * Math.sin(s * 0.9), p[1] + 0.005 * Math.sin(s * 0.7), p[2]);
  camera.lookAt(l[0], l[1], l[2]);
  if (camera instanceof THREE.PerspectiveCamera && camera.fov !== sh.fov) {
    camera.fov = sh.fov;
    camera.updateProjectionMatrix();
  }
  return null;
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.2, 2.9, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none', justifyContent: 'center', alignItems: 'center'}}>
      <div style={{textAlign: 'center', padding: '44px 58px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(6,10,20,0.72) 0%, rgba(6,10,20,0) 76%)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 25, letterSpacing: 8, color: GOLD, textShadow: SHADOW}}>
          KISAH RENUNGAN · #14
        </div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 54, color: '#fff8ea', textShadow: SHADOW, marginTop: 14, lineHeight: 1.28, maxWidth: 840}}>
          Akhir Tahun, Tapi Belum Jadi Apa-Apa
        </div>
        <div style={{width: 110, height: 2, background: GOLD, margin: '20px auto 0', opacity: 0.8}} />
      </div>
    </AbsoluteFill>
  );
};

const AyahCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 101.6, 112.4, 14);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          top: 320,
          padding: '28px 36px',
          borderRadius: 18,
          background: 'rgba(8, 12, 24, 0.74)',
          border: '1px solid rgba(232,196,122,0.38)',
          textAlign: 'center',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 58, lineHeight: 1.42, color: '#fff8ea', textShadow: SHADOW, direction: 'rtl'}}>
          وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 20, letterSpacing: 4, color: GOLD, marginTop: 10}}>
          QS. AL-‘ANKABUT [29]: 69
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const cur = CUES.find((c) => s >= c.from && s < c.to);
  if (!cur) return null;
  const o = win(frame, cur.from, cur.to, 8);
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 480,
          background: 'linear-gradient(to top, rgba(4,7,15,0.88) 0%, rgba(4,7,15,0.46) 55%, rgba(4,7,15,0) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          padding: '0 72px 175px',
          textAlign: 'center',
        }}
      >
        <div style={{width: 96, height: 2, background: 'rgba(232,196,122,0.68)', marginBottom: 18}} />
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontSize: 34, lineHeight: 1.44, color: '#f7f3eb', textShadow: SHADOW, maxWidth: 910}}>
          {cur.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 2.9, ENDCARD_FROM - 0.3, 12);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute',
          left: 48,
          top: 120,
          height: 48,
          padding: '0 22px',
          borderRadius: 12,
          background: 'rgba(14, 18, 28, 0.78)',
          border: '1px solid rgba(232,196,122,0.28)',
          display: 'flex',
          alignItems: 'center',
          fontFamily: 'Inter',
          fontWeight: 700,
          fontSize: 25,
          color: '#f4efe6',
        }}
      >
        Kisah Renungan&nbsp;<span style={{color: GOLD}}>· #14</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 62, top: 112, width: 68, opacity: 0.72}} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  if (frame < e - 12) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 14], [0, 1], cl);
  const mark = interpolate(k, [6, 26], [0, 1], cl);
  const text = interpolate(k, [18, 36], [0, 1], cl);
  return (
    <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 610, width: 288, opacity: mark}} />
      <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 938, width: 562, opacity: text}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 130, textAlign: 'center', fontFamily: 'Inter', fontSize: 18, color: 'rgba(232,220,200,0.52)', opacity: text}}>
        Visual 3D & audio diproduksi berbantuan AI · Diyaul Islah
      </div>
    </AbsoluteFill>
  );
};

// ---------- Main Composition ----------

export const Renungan14: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    v6: 'models/r14/raka_r14_mh.glb',
    room: 'models/r14/room_props.glb',
    veranda: 'models/r14/veranda_hero.glb',
    prayer: 'models/r14/prayer_hero.glb',
  });
  const s = frame / FPS;
  const idx = shotIdx(s);
  const place = SHOTS[idx].place;
  const dawn =
    place === 'prayer'
      ? interpolate(s, [86.0, 114.0], [0.06, 0.35], cl)
      : place === 'dawn'
      ? interpolate(s, [114.0, 134.0], [0.55, 1.0], cl)
      : 0.04;

  const fadeIn = interpolate(frame, [0, 18], [1, 0], cl);
  const fadeOut = interpolate(frame, [DURATION14 - 18, DURATION14], [0, 1], cl);
  const cutDip = Math.max(
    interpolate(s, [54.7, 55.0, 55.3], [0, 0.88, 0], cl),
    interpolate(s, [85.7, 86.0, 86.3], [0, 0.88, 0], cl),
    interpolate(s, [113.7, 114.0, 114.3], [0, 0.85, 0], cl)
  );

  return (
    <AbsoluteFill style={{background: '#04070f'}}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{fov: 44, near: 0.05, far: 160, position: [1.55, 1.58, 1.55]}}>
        <Director />
        <PostFX grade={GRADES[place]} />
        {fontsReady && chars && (
          <>
            <R14Set
              place={place}
              dawn={dawn}
              models={{
                room: chars.room.scene,
                veranda: chars.veranda.scene,
                prayer: chars.prayer.scene,
              }}
            />
            <Character
              asset={chars.v6}
              clips={CLIPS}
              path={PATH}
              face={FACE}
              shading="toon"
              blinkSeed={14}
            />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>

      {fontsReady && (
        <>
          <TitleCard />
          <AyahCard />
          <Captions />
          <Watermark />
          <EndCard />
        </>
      )}

      <AbsoluteFill style={{background: '#000', opacity: Math.min(1, fadeIn + fadeOut + cutDip), pointerEvents: 'none'}} />

      <Audio src={staticFile('audio/r14/narration.mp3')} volume={1.0} />
      <Audio src={staticFile('audio/r14/bg_mix.mp3')} volume={0.88} />
    </AbsoluteFill>
  );
};
