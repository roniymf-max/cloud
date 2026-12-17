import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {CameraRig2} from '../components/CameraRig2';
import {Grade, PostFX} from '../components/PostFX';
import {CityWorld} from '../components/r12/CityWorld';
import {HallWorld} from '../components/r12/HallWorld';
import {VoidWorld12} from '../components/r12/VoidWorld12';
import {PaperWorld} from '../components/r12/PaperWorld';
import {DunesWorld} from '../components/r12/DunesWorld';
import {RoomWorld} from '../components/r12/RoomWorld';
import {makeFeed12} from '../components/r12/screens12';
import {useFonts} from '../components/fonts';
import {FPS} from '../config';
import {
  AUDIO_END, AYAT_LINES, AYAT_REF, ENDCARD_FROM, KERTAS, KHAW, Look, MUDA, NARR_B_AT, PENYALIN, QARI_AT, RAKA, SHOTS, SUBTITLES, TRANSLATION_SUBS, TUA, Track,
  camKeys, clipFor, f, feedScroll, setOfX, shotAt,
} from './r12/timeline';
import {RAKA_EDGE} from './r12/layout';

const W = 1080;
const H = 1920;

export const GRADES12: Record<Look, Grade> = {
  dusk: {sat: 1.0, shadow: [-0.02, -0.005, 0.05], highlight: [0.05, 0.025, -0.01], contrast: 1.08, lift: 0.015, vignette: 0.55, bloom: 0.8, dof: 0.35},
  night: {sat: 0.9, shadow: [-0.02, 0.0, 0.06], highlight: [0.04, 0.025, 0.0], contrast: 1.1, lift: 0.012, vignette: 0.6, bloom: 0.9, dof: 0.35},
  siege: {sat: 1.05, shadow: [0.02, -0.01, 0.0], highlight: [0.06, 0.0, -0.03], contrast: 1.18, lift: 0.008, vignette: 0.72, bloom: 0.9, dof: 0.35},
  ink: {sat: 0.85, shadow: [-0.02, -0.005, 0.04], highlight: [0.04, 0.015, -0.01], contrast: 1.12, lift: 0.01, vignette: 0.65, bloom: 0.6, dof: 0.5},
  hallDay: {sat: 0.98, shadow: [-0.012, -0.004, 0.035], highlight: [0.05, 0.03, -0.01], contrast: 1.06, lift: 0.02, vignette: 0.5, bloom: 0.75, dof: 0.8},
  hallWarm: {sat: 0.98, shadow: [-0.01, -0.006, 0.03], highlight: [0.06, 0.03, -0.015], contrast: 1.06, lift: 0.02, vignette: 0.58, bloom: 0.7, dof: 0.9},
  hallNight: {sat: 0.95, shadow: [-0.02, -0.004, 0.05], highlight: [0.06, 0.03, -0.01], contrast: 1.1, lift: 0.01, vignette: 0.62, bloom: 0.9, dof: 1.0},
  hallFire: {sat: 1.05, shadow: [0.01, -0.01, 0.01], highlight: [0.07, 0.01, -0.03], contrast: 1.16, lift: 0.005, vignette: 0.72, bloom: 1.0, dof: 0.8},
  voidGold: {sat: 1.0, shadow: [-0.01, -0.006, 0.03], highlight: [0.06, 0.035, -0.01], contrast: 1.08, lift: 0.015, vignette: 0.6, bloom: 1.0, dof: 0.8},
  voidRed: {sat: 1.0, shadow: [0.02, -0.01, 0.0], highlight: [0.05, 0.0, -0.02], contrast: 1.18, lift: 0.008, vignette: 0.72, bloom: 0.85, dof: 1.0},
  paper: {sat: 0.98, shadow: [-0.012, 0.0, 0.03], highlight: [0.05, 0.03, 0.0], contrast: 1.05, lift: 0.025, vignette: 0.45, bloom: 0.6, dof: 0.9},
  dunes: {sat: 1.05, shadow: [-0.01, -0.01, 0.04], highlight: [0.07, 0.03, -0.02], contrast: 1.1, lift: 0.01, vignette: 0.55, bloom: 0.45, dof: 0.6},
  room: {sat: 0.88, shadow: [-0.02, 0.0, 0.05], highlight: [0.03, 0.02, 0.01], contrast: 1.1, lift: 0.015, vignette: 0.6, bloom: 0.6, dof: 1.1},
  roomWarm: {sat: 0.98, shadow: [-0.012, -0.004, 0.035], highlight: [0.06, 0.03, -0.01], contrast: 1.06, lift: 0.02, vignette: 0.55, bloom: 0.85, dof: 1.0},
  desk: {sat: 0.95, shadow: [-0.012, -0.004, 0.035], highlight: [0.05, 0.03, -0.01], contrast: 1.04, lift: 0.02, vignette: 0.6, bloom: 0.6, dof: 1.4},
};

const Clip: React.FC<{near: number; far: number}> = ({near, far}) => {
  const cam = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  if (cam.near !== near || cam.far !== far) {
    cam.near = near;
    cam.far = far;
    cam.updateProjectionMatrix();
  }
  return null;
};

const xAt = (t: Track, frame: number) => {
  let i = 0;
  while (i < t.path.length - 1 && t.path[i + 1].at <= frame) i++;
  return t.path[i].x;
};

type Chars = NonNullable<ReturnType<typeof useCharacters<'khawarizmi' | 'tua' | 'muda' | 'penyalin' | 'kertas' | 'raka'>>>;

export const Stage12: React.FC<{chars: Chars}> = ({chars}) => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  const feed = useMemo(() => makeFeed12(), []);
  if (shot.set === 'room') feed.draw(feedScroll(s), s > 80.0 ? 0.6 : 0);
  const [near, far] = clipFor(shot.set);
  const tracks = [
    {key: 'khawarizmi', t: KHAW, seed: 0},
    {key: 'tua', t: TUA, seed: 1},
    {key: 'muda', t: MUDA, seed: 2},
    {key: 'penyalin', t: PENYALIN, seed: 3},
    {key: 'kertas', t: KERTAS, seed: 4},
    {key: 'raka', t: RAKA, seed: 5},
  ] as const;
  const room = shot.room?.(s);
  return (
    <>
      <Clip near={near} far={far} />
      <CameraRig2 keys={camKeys(shot)} drift={shot.drift ?? 0} shake={(shot.shake ?? []).map((k) => ({at: f(k.s), amp: k.amp, dur: k.dur}))} />
      {shot.set === 'city' && <CityWorld s={s} {...shot.city!(s)} />}
      {shot.set === 'hall' && <HallWorld s={s} {...shot.hall!(s)} />}
      {shot.set === 'void' && <VoidWorld12 s={s} tone={shot.voidTone ?? 'gold'} scale={shot.scale !== undefined ? s - shot.scale : -1} ms={shot.ms ? Math.min(1, Math.max(0, (s - shot.ms[0]) / (shot.ms[1] - shot.ms[0]))) : -1} />}
      {shot.set === 'paper' && <PaperWorld s={s} lift={shot.paper ? shot.paper(s) : 0} />}
      {shot.set === 'dunes' && <DunesWorld s={s} />}
      {shot.set === 'room' && room && <RoomWorld s={s} {...room} phoneAt={[RAKA_EDGE.x, 0.98, RAKA_EDGE.z + 0.36]} />}
      <PostFX grade={GRADES12[shot.look]} />
      {tracks.map(({key, t, seed}) => {
        const hidden = (t.hide ?? []).some(([a, b]) => s >= a && s < b);
        return (
          <Character
            key={key}
            asset={chars[key]}
            clips={t.clips}
            path={t.path}
            holds={t.holds}
            blinkSeed={seed}
            phoneTex={feed.tex}
            visible={!hidden && setOfX(xAt(t, frame)) === shot.set}
          />
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const win = (frame: number, a: number, b: number, d = 8) =>
  interpolate(frame, [f(a), f(a) + d, f(b) - d, f(b)], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const up = (frame: number, a: number, d = 10, px = 16) => interpolate(frame, [f(a), f(a) + d], [px, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
const GOLD = '#e8c47a';
const SHADOW = '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)';

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 0.25, 2.45, 10);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 640, background: 'linear-gradient(rgba(6,8,14,0.7), rgba(6,8,14,0))'}} />
      <div style={{position: 'absolute', top: 175, width: '100%', textAlign: 'center', transform: `translateY(${up(frame, 0.25, 24, 18)}px)`}}>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: GOLD}}>SEJARAH ISLAM</div>
        <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 70, lineHeight: 1.08, color: '#fff8ea', marginTop: 16, textShadow: '0 4px 24px rgba(0,0,0,0.55)'}}>
          Rumah Hikmah yang
          <br />
          Tenggelam di Sungai Tigris
        </div>
      </div>
    </AbsoluteFill>
  );
};

const LocationCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 5.0, 7.4, 10);
  if (o <= 0) return null;
  const line = interpolate(frame, [f(5.1), f(5.8)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 560}}>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 92, letterSpacing: 18, color: '#fff6e4', textShadow: SHADOW, transform: `translateY(${up(frame, 5.0, 16, 20)}px)`}}>BAGHDAD</div>
      <div style={{width: 520 * line, height: 2, background: GOLD, margin: '18px 0'}} />
      <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 32, letterSpacing: 10, color: GOLD, textShadow: SHADOW}}>ABAD KE-9 MASEHI</div>
    </AbsoluteFill>
  );
};

const BHCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 8.6, 11.6, 10);
  if (o <= 0) return null;
  const sub = interpolate(frame, [f(10.0), f(10.4)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 470}}>
      <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 124, color: '#ffe6b0', direction: 'rtl', textShadow: `${SHADOW}, 0 0 40px rgba(255,190,90,0.45)`, transform: `translateY(${up(frame, 8.6, 18, 20)}px)`}}>بَيْتُ الحِكْمَة</div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 50, letterSpacing: 10, color: '#fff6e4', textShadow: SHADOW, marginTop: 4}}>BAITUL HIKMAH</div>
      <div style={{opacity: sub, fontFamily: 'Inter', fontWeight: 500, fontSize: 32, letterSpacing: 2, color: GOLD, textShadow: SHADOW, marginTop: 14}}>“Rumah Kebijaksanaan”</div>
    </AbsoluteFill>
  );
};

/** a round medallion for a khalifah (named, never depicted) */
const Medallion: React.FC<{a: number; b: number; title: string; ar: string; years: string}> = ({a, b, title, ar, years}) => {
  const frame = useCurrentFrame();
  const o = win(frame, a, b, 10);
  if (o <= 0) return null;
  const sc = interpolate(frame, [f(a), f(a) + 16], [0.85, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(1.4))});
  const rot = (frame - f(a)) * 0.15;
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 300}}>
      <div style={{position: 'relative', width: 330, height: 330, transform: `scale(${sc})`}}>
        <svg width={330} height={330} style={{position: 'absolute', transform: `rotate(${rot}deg)`}}>
          <circle cx={165} cy={165} r={158} fill="rgba(14,16,26,0.72)" stroke={GOLD} strokeWidth={3} />
          <circle cx={165} cy={165} r={146} fill="none" stroke={GOLD} strokeWidth={1} strokeDasharray="4 7" />
          {Array.from({length: 16}, (_, k) => {
            const an = (k / 16) * Math.PI * 2;
            return <circle key={k} cx={165 + Math.cos(an) * 152} cy={165 + Math.sin(an) * 152} r={3} fill={GOLD} />;
          })}
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 58, color: '#ffe6b0', direction: 'rtl', lineHeight: 1.2}}>{ar}</div>
          <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 19, letterSpacing: 4, color: GOLD, marginTop: 6}}>KHALIFAH</div>
        </div>
      </div>
      <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 46, color: '#fff6e4', textShadow: SHADOW, marginTop: 20}}>{title}</div>
      <div style={{fontFamily: 'Inter', fontWeight: 500, fontSize: 28, color: GOLD, textShadow: SHADOW, marginTop: 6}}>{years}</div>
    </AbsoluteFill>
  );
};

const ScriptLabels: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 22.6, 27.6, 8);
  if (o <= 0) return null;
  const items: [string, number][] = [['YUNANI', 22.76], ['PERSIA', 23.46], ['INDIA', 24.1]];
  const arab = interpolate(frame, [f(26.85), f(27.1)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 330}}>
      <div style={{display: 'flex', gap: 22}}>
        {items.map(([t, a]) => {
          const k = interpolate(frame, [f(a), f(a) + 6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return (
            <div key={t} style={{opacity: k * (1 - 0.55 * arab), transform: `translateY(${(1 - k) * 12}px)`, padding: '10px 22px', border: `2px solid ${GOLD}`, borderRadius: 40, background: 'rgba(12,10,8,0.55)', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, letterSpacing: 5, color: '#fff3dc'}}>
              {t}
            </div>
          );
        })}
      </div>
      <div style={{opacity: arab, marginTop: 24, padding: '10px 30px', borderRadius: 40, background: 'rgba(200,150,60,0.85)', fontFamily: 'Inter', fontWeight: 800, fontSize: 34, letterSpacing: 6, color: '#1a1206', transform: `scale(${0.9 + 0.1 * arab})`}}>
        → ARAB
      </div>
    </AbsoluteFill>
  );
};

const NameCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 36.4, 38.95, 9);
  if (o <= 0) return null;
  const bar = interpolate(frame, [f(36.4), f(37.0)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', left: 70, top: 1080, transform: `translateX(${(1 - bar) * -40}px)`}}>
        <div style={{width: 8, height: 150, background: GOLD, position: 'absolute', left: 0, top: 0, transform: `scaleY(${bar})`, transformOrigin: 'top'}} />
        <div style={{marginLeft: 30}}>
          <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 46, color: '#ffe6b0', textShadow: SHADOW, direction: 'rtl', textAlign: 'left'}}>مُحَمَّد بْن مُوسَى الْخَوَارِزْمِي</div>
          <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 44, color: '#fff6e4', textShadow: SHADOW, lineHeight: 1.1}}>Muhammad bin Musa al-Khawarizmi</div>
          <div style={{fontFamily: 'Inter', fontWeight: 500, fontSize: 27, color: GOLD, textShadow: SHADOW, marginTop: 8}}>± 780–850 M · matematikawan & astronom</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** al-jabr: completing the square, x² + 10x = 39 */
const AlJabr: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 38.95, 42.4, 8);
  if (o <= 0) return null;
  const k = (a: number, d = 8) => interpolate(frame, [f(a), f(a) + d], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const word = k(39.0);
  const geo = k(39.55, 10);
  const split = k(40.15, 12);
  const fill = k(40.95, 8);
  const ans = k(41.4, 8);
  const S = 190; // x
  const B = 95; // 5
  const x0 = 540 - (S + B) / 2;
  const y0 = 720;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 55% at 50% 42%, rgba(10,8,6,0.78), rgba(10,8,6,0.35))'}} />
      <div style={{position: 'absolute', top: 330, width: '100%', textAlign: 'center', opacity: word}}>
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 120, color: '#ffe6b0', direction: 'rtl', textShadow: '0 0 30px rgba(255,190,90,0.4)'}}>الْجَبْر</div>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 400, fontStyle: 'italic', fontSize: 40, color: GOLD, marginTop: -8}}>al-jabr</div>
      </div>
      <svg width={W} height={H} style={{position: 'absolute', opacity: geo}}>
        {/* x² */}
        <rect x={x0} y={y0} width={S} height={S} fill="rgba(120,170,255,0.35)" stroke="#cfe0ff" strokeWidth={3} />
        <text x={x0 + S / 2} y={y0 + S / 2 + 14} textAnchor="middle" fontFamily="Noto Serif" fontStyle="italic" fontSize={42} fill="#fff">x²</text>
        {/* 10x as one strip, splitting into two 5x strips */}
        <rect x={x0 + S + (1 - split) * 12} y={y0} width={B * (1 + (1 - split))} height={S} fill="rgba(255,190,90,0.35)" stroke={GOLD} strokeWidth={3} />
        <text x={x0 + S + B / 2 + (1 - split) * 60} y={y0 + S / 2 + 12} textAnchor="middle" fontFamily="Noto Serif" fontStyle="italic" fontSize={34} fill="#fff">{split < 0.5 ? '10x' : '5x'}</text>
        <g opacity={split}>
          <rect x={x0} y={y0 + S} width={S} height={B} fill="rgba(255,190,90,0.35)" stroke={GOLD} strokeWidth={3} />
          <text x={x0 + S / 2} y={y0 + S + B / 2 + 12} textAnchor="middle" fontFamily="Noto Serif" fontStyle="italic" fontSize={34} fill="#fff">5x</text>
        </g>
        {/* the missing corner: 5 × 5 = 25 */}
        <rect x={x0 + S} y={y0 + S} width={B} height={B} fill={`rgba(255,215,120,${0.85 * fill})`} stroke={GOLD} strokeWidth={3} strokeDasharray={fill > 0.5 ? undefined : '8 6'} opacity={split} />
        <text x={x0 + S + B / 2} y={y0 + S + B / 2 + 12} textAnchor="middle" fontFamily="Inter" fontWeight={700} fontSize={30} fill="#2a1a06" opacity={fill}>25</text>
        <text x={540} y={y0 + S + B + 90} textAnchor="middle" fontFamily="Noto Serif" fontSize={52} fill="#fff">x² + 10x = 39</text>
        <g opacity={ans}>
          <text x={540} y={y0 + S + B + 165} textAnchor="middle" fontFamily="Noto Serif" fontSize={52} fill="#ffe6b0">(x + 5)² = 39 + 25 = 64</text>
          <text x={540} y={y0 + S + B + 240} textAnchor="middle" fontFamily="Noto Serif" fontWeight={700} fontSize={60} fill={GOLD}>x = 3</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/** الخوارزمي → Algoritmi → algoritma */
const AlgoMorph: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 42.35, 45.4, 8);
  if (o <= 0) return null;
  const st = (a: number, b: number) => win(frame, a, b, 6);
  const row = (a: number, b: number): React.CSSProperties => ({position: 'absolute', width: '100%', textAlign: 'center', opacity: st(a, b), transform: `translateY(${up(frame, a, 8, 14)}px)`});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 40% at 50% 38%, rgba(8,8,12,0.7), rgba(8,8,12,0))'}} />
      <div style={{...row(42.35, 43.4), top: 560}}>
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 110, color: '#ffe6b0', direction: 'rtl'}}>الْخَوَارِزْمِي</div>
        <div style={{fontFamily: 'Inter', fontWeight: 500, fontSize: 28, color: GOLD}}>al-Khawārizmī</div>
      </div>
      <div style={{...row(43.3, 44.45), top: 590}}>
        <div style={{fontFamily: 'Noto Serif', fontWeight: 700, fontStyle: 'italic', fontSize: 96, color: '#f3ead8'}}>Algoritmi</div>
        <div style={{fontFamily: 'Inter', fontWeight: 500, fontSize: 28, color: GOLD}}>terjemahan Latin abad ke-12</div>
      </div>
      <div style={{...row(44.35, 45.4), top: 600}}>
        <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 104, color: '#ffffff', letterSpacing: 2, textShadow: '0 0 30px rgba(120,170,255,0.6)'}}>algoritma</div>
      </div>
    </AbsoluteFill>
  );
};

const Iqra: React.FC = () => {
  const frame = useCurrentFrame();
  const o = win(frame, 55.05, 57.45, 6);
  if (o <= 0) return null;
  const reveal = interpolate(frame, [f(55.1), f(55.95)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic)});
  const sub = interpolate(frame, [f(56.1), f(56.4)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const glow = 0.6 + 0.4 * Math.sin(frame * 0.2);
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 470}}>
      <div style={{clipPath: `inset(0 0 0 ${(1 - reveal) * 100}%)`, fontFamily: 'Amiri Quran', fontSize: 230, lineHeight: 1.5, color: '#fff2cc', direction: 'rtl', textShadow: `0 0 ${30 * glow}px rgba(255,200,100,0.9), 0 0 80px rgba(255,170,60,0.55)`}}>اقْرَأْ</div>
      <div style={{opacity: sub, fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 54, color: '#fff6e4', textShadow: SHADOW, marginTop: -10}}>Iqra’ — Bacalah.</div>
      <div style={{opacity: sub, fontFamily: 'Inter', fontWeight: 600, fontSize: 24, letterSpacing: 3, color: GOLD, textShadow: SHADOW, marginTop: 12}}>QS. AL-‘ALAQ [96]: 1</div>
    </AbsoluteFill>
  );
};

const Slam1258: React.FC = () => {
  const frame = useCurrentFrame();
  const a = f(57.9);
  if (frame < a - 1 || frame > f(59.75)) return null;
  const d = frame - a;
  const sc = interpolate(d, [0, 5, 9], [2.4, 0.94, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const o = interpolate(frame, [a, a + 2, f(59.4), f(59.75)], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: o, alignItems: 'center', top: 600}}>
      <div style={{transform: `scale(${sc})`, fontFamily: 'Noto Serif', fontWeight: 700, fontSize: 210, color: '#fff0e0', letterSpacing: 6, textShadow: '0 0 40px rgba(255,60,20,0.8), 0 6px 20px rgba(0,0,0,0.7)'}}>1258</div>
      <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 32, letterSpacing: 10, color: '#ffb08a', textShadow: SHADOW, marginTop: -10}}>MASEHI</div>
    </AbsoluteFill>
  );
};

const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  let o = 0;
  for (const sh of SHOTS) {
    if (sh.flash === undefined) continue;
    const d = frame - f(sh.flash);
    if (d >= 0 && d < 10) o = Math.max(o, d < 2 ? 0.85 : 0.85 * Math.pow(1 - (d - 2) / 8, 2));
  }
  if (o <= 0) return null;
  return <AbsoluteFill style={{background: '#fff1e6', opacity: o}} />;
};

export const WHIPS = [4.85, 21.45, 44.4, 70.0];
const whipAt = (frame: number) => {
  for (const w of WHIPS) {
    const d = frame - f(w);
    if (d >= -3 && d <= 3) return 1 - Math.abs(d) / 4;
  }
  return 0;
};

const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const subs = frame < f(NARR_B_AT - 1) ? SUBTITLES : TRANSLATION_SUBS;
  const sub = subs.find((x) => frame >= x.from && frame < x.to);
  if (!sub) return null;
  const o = interpolate(frame, [sub.from, sub.from + 4, sub.to - 3, sub.to], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const lift = interpolate(frame, [sub.from, sub.from + 6], [10, 0], {extrapolateRight: 'clamp'});
  const tr = subs === TRANSLATION_SUBS;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: tr ? 520 : 440}}>
      <div
        style={{
          opacity: o, transform: `translateY(${lift}px)`, maxWidth: tr ? 880 : 820, textAlign: 'center', fontFamily: tr ? 'Noto Serif' : 'Inter', fontWeight: tr ? 700 : 600,
          fontSize: tr ? 44 : 36, lineHeight: 1.3, color: sub.hi ? '#ffe2a0' : '#ffffff',
          textShadow: sub.hi ? `${SHADOW}, 0 0 26px rgba(255,190,90,0.55)` : '0 0 2px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.65), 0 0 22px rgba(0,0,0,0.35)',
        }}
      >
        {sub.text}
      </div>
    </AbsoluteFill>
  );
};

/** the recitation: the ayat word by word, the current word lit in gold */
const AyatCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const line = AYAT_LINES.find((l) => s >= l.from && s < l.to);
  if (!line) return null;
  const o = interpolate(frame, [f(line.from), f(line.from) + 14, f(line.to) - 10, f(line.to)], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 380, opacity: o}}>
      <div style={{width: 960, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', direction: 'rtl', columnGap: 22, rowGap: 0}}>
        {line.words.map((w, i) => {
          const on = s >= w.a - 0.05 && s < w.b + 0.1;
          const past = s >= w.b + 0.1;
          const k = clamp01((s - w.a + 0.05) / 0.15);
          return (
            <span
              key={i}
              style={{
                fontFamily: 'Amiri Quran', fontSize: 70, lineHeight: 1.85, color: on ? '#ffd98a' : past ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.5)',
                textShadow: on ? `0 0 ${18 * k}px rgba(255,190,90,0.85), ${SHADOW}` : SHADOW,
              }}
            >
              {w.w}
            </span>
          );
        })}
      </div>
      <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, marginTop: 8, letterSpacing: 3, color: GOLD, textShadow: SHADOW}}>{AYAT_REF.toUpperCase()}</div>
    </AbsoluteFill>
  );
};

/** during the translation, the ayat reference stays small at the top of the subtitles */
const TranslationRef: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(NARR_B_AT + 0.2), f(NARR_B_AT + 0.8), f(AUDIO_END + 0.2), f(AUDIO_END + 0.8)], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 760, opacity: o}}>
      <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, letterSpacing: 3, color: GOLD, textShadow: SHADOW}}>{AYAT_REF.toUpperCase()}</div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const e = f(ENDCARD_FROM);
  const dip = interpolate(frame, [e - 12, e], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (frame < e - 12) return null;
  const k = frame - e;
  const card = interpolate(k, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const mark = interpolate(k, [4, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const scale = interpolate(k, [4, 40], [0.92, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const text = interpolate(k, [16, 32], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const textY = interpolate(k, [16, 32], [14, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const glow = 0.55 + 0.45 * interpolate(k, [18, 40, 80], [0, 1, 0.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <AbsoluteFill style={{background: '#000', opacity: dip}} />
      <AbsoluteFill style={{opacity: card, background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)'}}>
        <div style={{position: 'absolute', left: 540 - 220, top: 760 - 240, width: 440, height: 440, borderRadius: '50%', background: 'radial-gradient(circle, rgba(214,170,80,0.16) 0%, rgba(214,170,80,0) 65%)', opacity: glow * mark}} />
        <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', left: 540 - 144, top: 606, width: 288, opacity: mark, transform: `scale(${scale})`, filter: `drop-shadow(0 0 ${10 * glow}px rgba(230,180,90,0.45))`}} />
        <Img src={staticFile('brand/logo-text.png')} style={{position: 'absolute', left: 540 - 281, top: 934, width: 562, opacity: text, transform: `translateY(${textY}px)`, filter: 'drop-shadow(0 0 8px rgba(230,180,90,0.35))'}} />
      </AbsoluteFill>
    </>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(2.4), f(3.0), f(ENDCARD_FROM) - 14, f(ENDCARD_FROM) - 6], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div style={{position: 'absolute', left: 45, top: 239, width: 238, height: 48, boxSizing: 'border-box', borderRadius: 11, background: 'rgb(22, 20, 26)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 27, letterSpacing: 0.2, color: '#f4efe6'}}>
        Sejarah&nbsp;<span style={{color: '#ec8a3c'}}>Islam</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Sound (original SFX from scripts/make_sfx12.py)
// ---------------------------------------------------------------------------
type Cue = [string, number, number];
export const SFX12: Cue[] = [
  ['title', 0.15, 0.35],
  ['coins', 2.55, 0.4],
  ['scale_clank', 3.45, 0.5],
  ['whoosh', 4.8, 0.4],
  ['door', 9.55, 0.3],
  ['timelapse', 14.6, 0.3],
  ['timelapse', 18.6, 0.25],
  ['page', 22.76, 0.35],
  ['page', 23.46, 0.35],
  ['page', 24.1, 0.35],
  ['sparkle', 25.2, 0.4],
  ['splash_small', 28.3, 0.25],
  ['flutter', 30.7, 0.45],
  ['whoosh_small', 33.65, 0.3],
  ['quill', 36.3, 0.3],
  ['chalk', 39.6, 0.3],
  ['chalk', 40.2, 0.3],
  ['ding', 41.45, 0.35],
  ['morph', 43.3, 0.35],
  ['morph', 44.35, 0.35],
  ['phone_swipe', 44.9, 0.3],
  ['phone_swipe', 46.3, 0.3],
  ['phone_swipe', 47.7, 0.3],
  ['lamp', 51.4, 0.35],
  ['rise', 52.4, 0.4],
  ['iqra', 55.05, 0.45],
  ['impact', 57.9, 0.75],
  ['drums', 59.75, 0.55],
  ['fire_whoosh', 61.8, 0.5],
  ['splash', 65.6, 0.4],
  ['splash', 66.3, 0.35],
  ['splash', 66.9, 0.3],
  ['ink', 67.7, 0.35],
  ['whoosh', 69.95, 0.35],
  ['swirl', 73.75, 0.4],
  ['phone_swipe', 72.95, 0.25],
  ['phone_swipe', 74.25, 0.25],
  ['phone_swipe', 75.55, 0.25],
  ['phone_swipe', 76.6, 0.22],
  ['phone_swipe', 77.15, 0.22],
  ['phone_swipe', 77.7, 0.22],
  ['phone_swipe', 78.25, 0.22],
  ['phone_swipe', 78.8, 0.22],
  ['phone_swipe', 79.35, 0.22],
  ['dust', 80.3, 0.4],
  ['book_open', 82.0, 0.4],
  ['blow', 82.5, 0.35],
  ['rise', 84.3, 0.35],
  ['page', 85.1, 0.3],
  ['ayat', QARI_AT - 0.3, 0.28],
  ['rise', NARR_B_AT + 14.6, 0.3],
  ['logo', ENDCARD_FROM - 0.45, 0.5],
];

const bedVolume = (match: (s: number) => boolean, gain: number, duck = 1) => (fr: number) => {
  const s = fr / FPS;
  const v = ((match(s) ? 1 : 0) * 2 + (match(s - 0.07) ? 1 : 0) + (match(s + 0.07) ? 1 : 0)) / 4;
  const end = interpolate(s, [ENDCARD_FROM - 0.6, ENDCARD_FROM + 0.6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  // softer under the recitation
  const q = s >= QARI_AT - 0.5 && s < QARI_AT + 36 ? duck : 1;
  return gain * v * end * q;
};
const isSet = (set: string, look?: (l: Look) => boolean) => (s: number) => {
  const sh = shotAt(s);
  return sh.set === set && (!look || look(sh.look));
};

export const Renungan12: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    khawarizmi: 'models/r12/khawarizmi.glb', tua: 'models/r12/tua.glb', muda: 'models/r12/muda.glb',
    penyalin: 'models/r12/penyalin.glb', kertas: 'models/r12/kertas.glb', raka: 'models/r12/raka.glb',
  });
  const whip = whipAt(frame);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="whip12">
          <feGaussianBlur stdDeviation={`${whip * 40} 0`} />
        </filter>
      </svg>
      <AbsoluteFill style={{filter: whip > 0 ? 'url(#whip12)' : undefined}}>
        <ThreeCanvas width={W} height={H} shadows camera={{fov: 36, near: 0.02, far: 300, position: [0, 1.5, 5]}}>
          {fontsReady && chars && (
            <>
              <Stage12 chars={chars} />
              <DrawOnMount />
            </>
          )}
        </ThreeCanvas>
      </AbsoluteFill>
      {whip > 0 && <AbsoluteFill style={{background: 'rgba(255,255,255,1)', opacity: whip * 0.14}} />}
      <Flash />
      {fontsReady && (
        <>
          <TitleCard />
          <LocationCard />
          <BHCard />
          <Medallion a={12.3} b={14.45} ar="هَارُون الرَّشِيد" title="Harun ar-Rasyid" years="memerintah 786–809 M" />
          <Medallion a={15.9} b={17.95} ar="الْمَأْمُون" title="al-Ma’mun" years="memerintah 813–833 M" />
          <ScriptLabels />
          <NameCard />
          <AlJabr />
          <AlgoMorph />
          <Iqra />
          <Slam1258 />
          <Subtitles />
          <AyatCard />
          <TranslationRef />
          <Watermark />
          <EndCard />
        </>
      )}
      <Audio src={staticFile('audio/renungan-12.wav')} />
      <Audio src={staticFile('audio/sfx12/bed_city.wav')} volume={bedVolume(isSet('city', (l) => l === 'dusk' || l === 'night'), 0.12, 0.5)} loop />
      <Audio src={staticFile('audio/sfx12/bed_hall.wav')} volume={bedVolume(isSet('hall', (l) => l !== 'hallFire'), 0.12, 0.5)} loop />
      <Audio src={staticFile('audio/sfx12/bed_fire.wav')} volume={bedVolume((s) => isSet('hall', (l) => l === 'hallFire')(s) || isSet('city', (l) => l === 'siege')(s), 0.2)} loop />
      <Audio src={staticFile('audio/sfx12/bed_river.wav')} volume={bedVolume(isSet('city', (l) => l === 'ink'), 0.16)} loop />
      <Audio src={staticFile('audio/sfx12/bed_void.wav')} volume={bedVolume(isSet('void'), 0.1)} loop />
      <Audio src={staticFile('audio/sfx12/bed_paper.wav')} volume={bedVolume(isSet('paper'), 0.12)} loop />
      <Audio src={staticFile('audio/sfx12/bed_wind.wav')} volume={bedVolume(isSet('dunes'), 0.16)} loop />
      <Audio src={staticFile('audio/sfx12/bed_room.wav')} volume={bedVolume(isSet('room'), 0.1, 0.6)} loop />
      {SFX12.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/sfx12/${name}.wav`)} volume={vol * 0.8} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
