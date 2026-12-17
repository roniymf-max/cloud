import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {CameraRig2} from '../components/CameraRig2';
import {Grade, PostFX} from '../components/PostFX';
import {OLook, OfficeWorld} from '../components/r10/OfficeWorld';
import {KamarWorld} from '../components/r11/KamarWorld';
import {VoidWorld11} from '../components/r11/VoidWorld11';
import {TerasWorld} from '../components/r11/TerasWorld';
import {makePhone11} from '../components/r11/screens11';
import {useFonts} from '../components/fonts';
import {FPS} from '../config';
import {
  AUDIO_END, AYAT_FROM, DEL_TIMES, DIMAS, DIMAS_K, ENDCARD_FROM, FAJAR, FAJAR_K, FREEZE, LIGHTNING, Look, NADIA, RUDI, SET_X, SHOTS, SUBTITLES, SetName,
  TAP_TIMES, Track, WAHYU, camKeys, f, phoneAlt, phoneD, phoneF, shotAt,
} from './r11/timeline';

const W = 1080;
const H = 1920;

export const GRADES: Record<Look, Grade> = {
  exterior: {sat: 0.9, shadow: [-0.02, 0.0, 0.05], highlight: [0.04, 0.02, -0.01], contrast: 1.1, lift: 0.015, vignette: 0.6, bloom: 0.85, dof: 0.8},
  nightRoom: {sat: 0.88, shadow: [-0.02, 0.0, 0.05], highlight: [0.02, 0.02, 0.02], contrast: 1.1, lift: 0.015, vignette: 0.58, bloom: 0.6, dof: 1.1},
  nightRoomTense: {sat: 0.78, shadow: [-0.02, 0.0, 0.06], highlight: [0.01, 0.02, 0.03], contrast: 1.18, lift: 0.008, vignette: 0.7, bloom: 0.6, dof: 1.2},
  freeze: {sat: 0.35, shadow: [-0.02, 0.0, 0.06], highlight: [0.0, 0.02, 0.05], contrast: 1.12, lift: 0.02, vignette: 0.65, bloom: 0.7, dof: 1},
  warmRoom: {sat: 0.95, shadow: [-0.012, -0.004, 0.035], highlight: [0.05, 0.025, -0.01], contrast: 1.06, lift: 0.02, vignette: 0.5, bloom: 0.6, dof: 1.1},
  ending: {sat: 0.92, shadow: [-0.015, 0.0, 0.05], highlight: [0.04, 0.025, 0.0], contrast: 1.06, lift: 0.02, vignette: 0.5, bloom: 0.8, dof: 0.7},
  sky: {sat: 0.95, shadow: [-0.015, 0.0, 0.05], highlight: [0.03, 0.025, 0.01], contrast: 1.05, lift: 0.02, vignette: 0.5, bloom: 0.9, dof: 0.6},
  officeNight: {sat: 0.82, shadow: [-0.015, 0.0, 0.05], highlight: [0.02, 0.02, 0.02], contrast: 1.1, lift: 0.012, vignette: 0.62, bloom: 0.55, dof: 1},
  officeDay: {sat: 0.94, shadow: [-0.012, 0.004, 0.024], highlight: [0.03, 0.016, -0.01], contrast: 1.06, lift: 0.022, vignette: 0.45, bloom: 0.35, dof: 1.1},
  void: {sat: 0.8, shadow: [-0.015, -0.004, 0.05], highlight: [0.0, 0.01, 0.03], contrast: 1.12, lift: 0.012, vignette: 0.62, bloom: 0.6, dof: 1.1},
  voidRed: {sat: 1.0, shadow: [0.02, -0.01, 0.0], highlight: [0.05, 0.0, -0.02], contrast: 1.18, lift: 0.008, vignette: 0.72, bloom: 0.85, dof: 1.1},
  voidGold: {sat: 1.0, shadow: [-0.01, -0.006, 0.03], highlight: [0.06, 0.035, -0.01], contrast: 1.08, lift: 0.015, vignette: 0.6, bloom: 1.0, dof: 1},
  voidAlt: {sat: 0.95, shadow: [0.0, -0.01, 0.05], highlight: [0.04, 0.0, 0.04], contrast: 1.15, lift: 0.01, vignette: 0.68, bloom: 0.8, dof: 0.9},
  teras: {sat: 0.95, shadow: [-0.015, 0.0, 0.05], highlight: [0.05, 0.025, -0.01], contrast: 1.08, lift: 0.015, vignette: 0.55, bloom: 0.7, dof: 1.1},
  terasAlt: {sat: 0.55, shadow: [-0.02, 0.0, 0.06], highlight: [0.0, 0.01, 0.03], contrast: 1.14, lift: 0.01, vignette: 0.75, bloom: 0.5, dof: 1.1},
  macro: {sat: 0.95, shadow: [-0.02, 0.0, 0.05], highlight: [0.02, 0.02, 0.02], contrast: 1.08, lift: 0.0, vignette: 0.6, bloom: 0.22, dof: 0.35},
  macroTense: {sat: 0.85, shadow: [-0.02, 0.0, 0.06], highlight: [0.03, 0.0, 0.0], contrast: 1.16, lift: 0.0, vignette: 0.72, bloom: 0.25, dof: 0.35},
  macroWarm: {sat: 1.0, shadow: [-0.01, -0.004, 0.035], highlight: [0.05, 0.025, -0.01], contrast: 1.06, lift: 0.005, vignette: 0.55, bloom: 0.25, dof: 0.35},
};

const OFFICE_NIGHT: OLook = {
  skyTop: '#0a1024', skyHorizon: '#2a3352', sunColor: '#8ea6ff', sunPos: [-6, 6, -9], sunI: 0.25, sunDisc: 0,
  hemi: ['#3a4a78', '#151218', 0.3], ceiling: 0.12, city: 1.0, cityTint: '#4f5a88', fog: ['#1a2236', 40, 260], beam: 0, screen: 1.0,
};
const OFFICE_DAY: OLook = {
  skyTop: '#86bdf0', skyHorizon: '#fbeedb', sunColor: '#fff0d8', sunPos: [-5, 4.6, -9], sunI: 3.1, sunDisc: 1,
  hemi: ['#eaf2fb', '#93846f', 1.1], ceiling: 0.6, city: 0.0, cityTint: '#d4e2f0', fog: ['#d0dded', 30, 170], beam: 0.12, screen: 0.92,
};

const SETS: SetName[] = ['kamar', 'office', 'void', 'teras'];
const setOfX = (x: number): SetName | null => {
  for (const k of SETS) if (Math.abs(x - SET_X[k]) < 12) return k;
  return null;
};
const xAt = (t: Track, frame: number) => {
  let i = 0;
  while (i < t.path.length - 1 && t.path[i + 1].at <= frame) i++;
  return t.path[i].x;
};

type Chars = NonNullable<ReturnType<typeof useCharacters<'dimas' | 'dimas_k' | 'fajar' | 'fajar_k' | 'wahyu' | 'nadia' | 'rudi'>>>;

export const Stage: React.FC<{chars: Chars}> = ({chars}) => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  const phD = useMemo(() => makePhone11(), []);
  const phF = useMemo(() => makePhone11(), []);
  const phA = useMemo(() => makePhone11(), []);
  if (shot.set === 'kamar' || shot.set === 'void') phD.draw(phoneD(s));
  if (shot.set === 'teras') phF.draw(phoneF(s));
  if (shot.alt) phA.draw(phoneAlt(s));
  const tracks = [
    {key: 'dimas', t: DIMAS, seed: 0},
    {key: 'dimas_k', t: DIMAS_K, seed: 1},
    {key: 'fajar', t: FAJAR, seed: 2},
    {key: 'fajar_k', t: FAJAR_K, seed: 3},
    {key: 'wahyu', t: WAHYU, seed: 4},
    {key: 'nadia', t: NADIA, seed: 5},
    {key: 'rudi', t: RUDI, seed: 6},
  ] as const;
  const phoneOnBed = (s >= 64.6 && s < 73.7) || s >= 89.9;
  const buzz = (a: number) => (s >= a && s < a + 0.7 ? Math.sin(s * 120) * 0.003 * (1 - (s - a) / 0.7) : 0);
  const bedBuzz = buzz(66.52) + buzz(71.28);
  const phoneGlow = s < 89.9 ? 1 : Math.max(0, 1 - (s - 89.9) / 2);
  return (
    <>
      <CameraRig2 keys={camKeys(shot)} drift={shot.drift ?? 0} shake={(shot.shake ?? []).map((k) => ({at: f(k.s), amp: k.amp, dur: k.dur}))} />
      {shot.set === 'kamar' && (
        <KamarWorld s={s} look={shot.look} phoneTex={phD.tex} hero={!!shot.hero} phoneOnBed={phoneOnBed && !shot.hero} phoneGlow={phoneGlow} inBed={s < 56.6} buzz={bedBuzz} />
      )}
      {shot.set === 'office' && (
        <OfficeWorld
          s={s}
          look={'officeAfternoon'}
          lookOverride={shot.look === 'officeNight' ? OFFICE_NIGHT : OFFICE_DAY}
          clockH={shot.look === 'officeNight' ? 21.3 + s / 600 : 9.25 + s / 600}
          offsetX={SET_X.office}
          phoneTex={phD.tex}
          phoneOnDesk={false}
          phoneBuzz={0}
          arifStanding={false}
        />
      )}
      {shot.set === 'office' && shot.look === 'officeNight' && <pointLight position={[SET_X.office - 2.1, 1.05, 0.12]} intensity={1.4} distance={1.6} decay={2} color="#a9c4ff" />}
      {shot.set === 'void' && <VoidWorld11 s={s} look={shot.look} book={!!shot.book} laugh={!!shot.laugh} alt={!!shot.alt} altTex={phA.tex} />}
      {shot.set === 'teras' && <TerasWorld s={s} look={shot.look} phoneOnBench={s >= 79.3} phoneTex={phF.tex} />}
      <PostFX grade={GRADES[shot.look]} />
      {tracks.map(({key, t, seed}) => (
        <Character
          key={key}
          asset={chars[key]}
          clips={t.clips}
          path={t.path}
          face={t.face}
          holds={t.holds}
          speech={t.speech}
          blinkSeed={seed}
          phoneTex={key === 'fajar' ? phF.tex : phD.tex}
          visible={setOfX(xAt(t, frame)) === shot.set && !(key === 'dimas' && shot.hero)}
        />
      ))}
    </>
  );
};

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
const fadeInOut = (frame: number, a: number, b: number, d = 10) =>
  interpolate(frame, [a, a + d, b - d, b], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** anime speed lines (radial focus) */
const SpeedLines: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  if (!shot.speed || s < shot.speed[0] || s > shot.speed[1]) return null;
  const k = (s - shot.speed[0]) / (shot.speed[1] - shot.speed[0]);
  const o = Math.min(1, k * 6) * Math.min(1, (1 - k) * 3);
  const lines: React.ReactNode[] = [];
  const seed = Math.floor(frame / 2);
  const cx = W / 2;
  const cy = H / 2;
  for (let i = 0; i < 110; i++) {
    const a = hash(seed * 17 + i) * Math.PI * 2;
    const r0 = 300 + hash(seed * 5 + i) * 380;
    const r1 = 1400;
    const wdt = 0.003 + hash(seed * 9 + i) * 0.012;
    const p = (r: number, da: number) => `${cx + Math.cos(a + da) * r},${cy + Math.sin(a + da) * r}`;
    lines.push(<polygon key={i} points={`${p(r0, 0)} ${p(r1, wdt)} ${p(r1, -wdt)}`} fill="white" opacity={0.3 + hash(i + seed) * 0.5} />);
  }
  return (
    <AbsoluteFill style={{opacity: o * 0.85, mixBlendMode: 'screen', pointerEvents: 'none'}}>
      <svg width={W} height={H}>{lines}</svg>
    </AbsoluteFill>
  );
};

const Flash: React.FC = () => {
  const frame = useCurrentFrame();
  const flashes = SHOTS.filter((x) => x.flash !== undefined).map((x) => f(x.flash!));
  let o = 0;
  for (const a of flashes) {
    const d = frame - a;
    if (d >= 0 && d < 10) o = Math.max(o, d < 2 ? 0.9 : 0.9 * Math.pow(1 - (d - 2) / 8, 2));
  }
  // lightning seen in the window adds a faint cold flash
  for (const l of LIGHTNING) {
    const d = frame - f(l);
    if (d >= 0 && d < 6) o = Math.max(o, (d % 3 === 0 ? 0.22 : 0.08) * (1 - d / 6));
  }
  if (o <= 0) return null;
  return <AbsoluteFill style={{background: '#eef2ff', opacity: o}} />;
};

// whip cuts
export const WHIPS = [7.4, 17.85, 29.3, 42.15, 56.6, 67.4, 74.95, 83.2];
const whipAt = (frame: number) => {
  for (const w of WHIPS) {
    const d = frame - f(w);
    if (d >= -3 && d <= 3) return 1 - Math.abs(d) / 4;
  }
  return 0;
};

/** time stop: a ring of light expanding from the thumb + a frozen hush */
const TimeStop: React.FC = () => {
  const frame = useCurrentFrame();
  const a = f(FREEZE[0]);
  const d = frame - a;
  if (d < 0 || d > 26) return null;
  const k = d / 26;
  const r = 40 + Math.pow(k, 0.6) * 1500;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <svg width={W} height={H}>
        <circle cx={W / 2} cy={H / 2} r={r} fill="none" stroke="#e8f0ff" strokeWidth={10 * (1 - k) + 1} opacity={(1 - k) * 0.85} />
        <circle cx={W / 2} cy={H / 2} r={r * 0.82} fill="none" stroke="#9fb6ff" strokeWidth={3} opacity={(1 - k) * 0.5} />
      </svg>
      <AbsoluteFill style={{background: '#dfe8ff', opacity: d < 3 ? 0.45 * (1 - d / 3) : 0}} />
    </AbsoluteFill>
  );
};

/** "what if": digital glitch */
const Glitch: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  if (!shot.glitch) return null;
  const burst = (frame % 23 < 4) || (s - shot.from < 0.25) || (frame % 41 < 2);
  if (!burst) {
    return <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.13) 0px, rgba(0,0,0,0.13) 2px, transparent 2px, transparent 5px)', pointerEvents: 'none'}} />;
  }
  const bars: React.ReactNode[] = [];
  for (let i = 0; i < 9; i++) {
    const y = hash(frame * 3 + i) * H;
    const h = 6 + hash(frame * 7 + i) * 60;
    const dx = (hash(frame * 11 + i) - 0.5) * 120;
    bars.push(<div key={i} style={{position: 'absolute', left: dx, top: y, width: W, height: h, background: i % 3 === 0 ? 'rgba(255,40,120,0.28)' : i % 3 === 1 ? 'rgba(40,220,255,0.25)' : 'rgba(255,255,255,0.12)', mixBlendMode: 'screen'}} />);
  }
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {bars}
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 2px, transparent 2px, transparent 5px)'}} />
    </AbsoluteFill>
  );
};

/** cracked glass, drawn in fast strokes from a point (the wound) */
const CRACKS = (() => {
  const out: {pts: [number, number][]; w: number; delay: number}[] = [];
  const cx = 600;
  const cy = 860;
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + hash(i) * 0.4;
    const pts: [number, number][] = [[cx, cy]];
    let x = cx;
    let y = cy;
    const len = 260 + hash(i * 3) * 700;
    const steps = 7;
    for (let k = 1; k <= steps; k++) {
      const aa = a + (hash(i * 17 + k) - 0.5) * 0.5;
      x += Math.cos(aa) * (len / steps);
      y += Math.sin(aa) * (len / steps);
      pts.push([x, y]);
    }
    out.push({pts, w: 2.5 + hash(i * 5) * 3, delay: hash(i * 9) * 4});
  }
  // rings
  for (let r = 0; r < 2; r++) {
    const rad = 70 + r * 90;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 13; k++) {
      const a = (k / 13) * Math.PI * 2;
      const rr = rad * (0.85 + hash(k + r * 50) * 0.3);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    out.push({pts, w: 1.8, delay: 3 + r * 2});
  }
  return out;
})();
const Crack: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  if (shot.crack === undefined || s < shot.crack) return null;
  const d = frame - f(shot.crack);
  const out = interpolate(s, [shot.to - 0.5, shot.to], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{pointerEvents: 'none', opacity: out}}>
      <svg width={W} height={H}>
        {CRACKS.map((c, i) => {
          const k = clamp01((d - c.delay) / 5);
          if (k <= 0) return null;
          const n = Math.max(2, Math.ceil(c.pts.length * k));
          const pts = c.pts.slice(0, n).map((p) => p.join(',')).join(' ');
          return (
            <g key={i}>
              <polyline points={pts} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth={c.w + 3} strokeLinejoin="round" />
              <polyline points={pts} fill="none" stroke="rgba(235,242,255,0.9)" strokeWidth={c.w} strokeLinejoin="round" />
            </g>
          );
        })}
      </svg>
      <AbsoluteFill style={{background: '#ffffff', opacity: d < 3 ? 0.35 * (1 - d / 3) : 0}} />
    </AbsoluteFill>
  );
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = fadeInOut(frame, f(0.3), f(2.5), 12);
  const y = interpolate(frame, [f(0.3), f(1.1)], [18, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 600, background: 'linear-gradient(rgba(6,8,14,0.65), rgba(6,8,14,0))'}} />
      <div style={{position: 'absolute', top: 170, width: '100%', textAlign: 'center', transform: `translateY(${y}px)`}}>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: '#e8c47a'}}>RENUNGAN PEJUANG · #11</div>
        <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 74, lineHeight: 1.08, color: '#fff8ea', marginTop: 16, textShadow: '0 4px 24px rgba(0,0,0,0.55)'}}>
          Komentar yang
          <br />
          Tidak Jadi Dikirim
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const sub = SUBTITLES.find((x) => frame >= x.from && frame < x.to);
  if (!sub || frame >= f(AYAT_FROM) || frame < f(2.5)) return null;
  const o = interpolate(frame, [sub.from, sub.from + 4], [0, 1], {extrapolateRight: 'clamp'});
  const lift = interpolate(frame, [sub.from, sub.from + 6], [10, 0], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 440}}>
      <div
        style={{
          opacity: o, transform: `translateY(${lift}px)`, maxWidth: 820, textAlign: 'center', fontFamily: 'Inter', fontWeight: 600, fontSize: 36, lineHeight: 1.3, color: '#ffffff',
          textShadow: '0 0 2px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.65), 0 0 22px rgba(0,0,0,0.35)',
        }}
      >
        {sub.text}
      </div>
    </AbsoluteFill>
  );
};

/** the opening line sits under the title, so show it lower and smaller */
const FirstLine: React.FC = () => {
  const frame = useCurrentFrame();
  const sub = SUBTITLES[0];
  if (frame >= f(2.5) || frame >= sub.to) return null;
  const o = interpolate(frame, [sub.from + 4, sub.from + 10, sub.to - 6, sub.to], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 440}}>
      <div style={{opacity: o, fontFamily: 'Inter', fontWeight: 600, fontSize: 36, color: '#fff', textShadow: '0 0 2px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.65)'}}>{sub.text}</div>
    </AbsoluteFill>
  );
};

const AyatCard: React.FC = () => {
  const frame = useCurrentFrame();
  const a = f(AYAT_FROM);
  if (frame < a) return null;
  const o = interpolate(frame, [a, a + 18], [0, 1], {extrapolateRight: 'clamp'});
  const y = interpolate(frame, [a, a + 18], [24, 0], {extrapolateRight: 'clamp'});
  const out = interpolate(frame, [f(AUDIO_END + 0.2), f(AUDIO_END + 0.8)], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 400, opacity: o * out}}>
      <div style={{transform: `translateY(${y}px)`, width: 900, color: '#ffffff', textAlign: 'center', textShadow: '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)'}}>
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 70, lineHeight: 1.55, direction: 'rtl'}}>مَا يَلْفِظُ مِنْ قَوْلٍ إِلَّا لَدَيْهِ رَقِيبٌ عَتِيدٌ</div>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 35, lineHeight: 1.32, marginTop: 14, padding: '0 36px'}}>
          “Tidak ada suatu kata yang diucapkannya melainkan ada di sisinya malaikat pengawas yang selalu siap (mencatat).”
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, marginTop: 18, letterSpacing: 3, color: '#e8c47a'}}>QS. QAF [50]: 18</div>
      </div>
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
        <div
          style={{
            position: 'absolute', left: 540 - 220, top: 760 - 240, width: 440, height: 440, borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(214,170,80,0.16) 0%, rgba(214,170,80,0) 65%)', opacity: glow * mark,
          }}
        />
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
      <div
        style={{
          position: 'absolute', left: 45, top: 239, height: 48, padding: '0 16px', borderRadius: 11, background: 'rgba(22, 20, 26, 0.78)', display: 'flex', alignItems: 'center',
          fontFamily: 'Inter', fontWeight: 700, fontSize: 27, letterSpacing: 0.2, color: '#f4efe6',
        }}
      >
        Renungan ·&nbsp;<span style={{color: '#ec8a3c'}}>#11</span>
      </div>
      <Img src={staticFile('brand/logo-mark.png')} style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Sound: original SFX (scripts/make_sfx11.py); beds per set, hushed while time stops
// ---------------------------------------------------------------------------
type Cue = [string, number, number];
const SFX: Cue[] = [
  ['title', 0.15, 0.35],
  ['thunder_far', 0.5, 0.5],
  ['notif', 2.6, 0.45],
  ['crash_zoom', 4.18, 0.5],
  ['thunder_near', 4.9, 0.55],
  ['heartbeat', 5.4, 0.28],
  ['whoosh_small', 7.35, 0.35],
  ['keys_office', 7.45, 0.3],
  ['applause', 10.45, 0.4],
  ['pop', 10.5, 0.3],
  ['pop', 11.3, 0.3],
  ['pop', 13.68, 0.35],
  ['pop', 14.94, 0.35],
  ['pop', 16.1, 0.35],
  ['drone_low', 17.8, 0.16],
  ['emoji', 28.22, 0.45],
  ['crash_zoom', 28.3, 0.45],
  ['whoosh', 29.25, 0.5],
  ['drone_red', 29.3, 0.2],
  ['word_hiss', 29.4, 0.35],
  ['laugh_pops', 34.95, 0.4],
  ['heartbeat', 37.2, 0.36],
  ['crash_zoom', 38.95, 0.5],
  ['thunder_near', 38.9, 0.4],
  ['timestop', 40.1, 0.55],
  ['glow', 42.2, 0.4],
  ['page', 43.0, 0.45],
  ['inscribe', 46.85, 0.4],
  ['page', 49.0, 0.35],
  ['heartbeat_slow', 50.4, 0.38],
  ['impact', 52.94, 0.7],
  ['timestart', 55.25, 0.4],
  ['dust', 54.95, 0.5],
  ['whoosh_small', 56.55, 0.3],
  ['send', 64.22, 0.45],
  ['notif', 66.5, 0.4],
  ['buzz', 66.52, 0.4],
  ['whoosh_small', 67.35, 0.3],
  ['notif', 71.26, 0.35],
  ['glitch', 74.92, 0.4],
  ['laugh_pops', 75.6, 0.3],
  ['crack', 80.42, 0.55],
  ['drone_low', 79.4, 0.15],
  ['whoosh', 83.15, 0.35],
  ['phone_down', 89.95, 0.35],
  ['ayat', AYAT_FROM - 0.1, 0.32],
  ['logo', ENDCARD_FROM - 0.45, 0.5],
];

const inFreeze = (s: number) => s >= FREEZE[0] && s < FREEZE[1];
const bedVolume = (match: (s: number) => boolean, gain: number) => (fr: number) => {
  const s = fr / FPS;
  const v = ((match(s) ? 1 : 0) * 2 + (match(s - 0.07) ? 1 : 0) + (match(s + 0.07) ? 1 : 0)) / 4;
  const end = interpolate(s, [ENDCARD_FROM - 0.6, ENDCARD_FROM + 0.6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const hush = inFreeze(s) ? 0.08 : 1;
  return gain * v * end * hush;
};
const isSet = (set: SetName, look?: (l: Look) => boolean) => (s: number) => {
  const sh = shotAt(s);
  return sh.set === set && (!look || look(sh.look));
};

export const Renungan11: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    dimas: 'models/r11/dimas.glb', dimas_k: 'models/r11/dimas_k.glb', fajar: 'models/r11/fajar.glb', fajar_k: 'models/r11/fajar_k.glb',
    wahyu: 'models/r11/wahyu.glb', nadia: 'models/r11/nadia.glb', rudi: 'models/r11/rudi.glb',
  });
  const whip = whipAt(frame);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <svg width={0} height={0} style={{position: 'absolute'}}>
        <filter id="whip">
          <feGaussianBlur stdDeviation={`${whip * 40} 0`} />
        </filter>
      </svg>
      <AbsoluteFill style={{filter: whip > 0 ? 'url(#whip)' : undefined}}>
        <ThreeCanvas width={W} height={H} shadows camera={{fov: 36, near: 0.004, far: 500, position: [0, 1.5, 5]}}>
          {fontsReady && chars && (
            <>
              <Stage chars={chars} />
              <DrawOnMount />
            </>
          )}
        </ThreeCanvas>
      </AbsoluteFill>
      {whip > 0 && <AbsoluteFill style={{background: 'rgba(255,255,255,1)', opacity: whip * 0.16}} />}
      <SpeedLines />
      <Glitch />
      <Crack />
      <TimeStop />
      <Flash />
      {fontsReady && (
        <>
          <TitleCard />
          <FirstLine />
          <Subtitles />
          <AyatCard />
          <Watermark />
          <EndCard />
        </>
      )}
      <Audio src={staticFile('audio/renungan-11.wav')} />
      <Audio src={staticFile('audio/sfx11/bed_rain_room.wav')} volume={bedVolume((s) => isSet('kamar', (l) => l !== 'exterior' && l !== 'ending' && l !== 'sky')(s), 0.13)} loop />
      <Audio src={staticFile('audio/sfx11/bed_rain_out.wav')} volume={bedVolume((s) => isSet('kamar', (l) => l === 'exterior')(s), 0.16)} loop />
      <Audio src={staticFile('audio/sfx11/bed_city.wav')} volume={bedVolume((s) => isSet('kamar', (l) => l === 'ending' || l === 'sky')(s), 0.1)} loop />
      <Audio src={staticFile('audio/sfx11/bed_office.wav')} volume={bedVolume(isSet('office'), 0.08)} loop />
      <Audio src={staticFile('audio/sfx11/bed_void.wav')} volume={bedVolume(isSet('void'), 0.09)} loop />
      <Audio src={staticFile('audio/sfx11/bed_teras.wav')} volume={bedVolume(isSet('teras'), 0.14)} loop />
      {TAP_TIMES.map((t, i) => (
        <Sequence key={`t${i}`} from={f(t)} layout="none">
          <Audio src={staticFile(`audio/sfx11/tap${i % 4}.wav`)} volume={0.16} />
        </Sequence>
      ))}
      {DEL_TIMES.map((t, i) => (
        <Sequence key={`d${i}`} from={f(t)} layout="none">
          <Audio src={staticFile(`audio/sfx11/tap${(i + 2) % 4}.wav`)} volume={0.13} />
        </Sequence>
      ))}
      {SFX.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/sfx11/${name}.wav`)} volume={vol * 0.8} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
