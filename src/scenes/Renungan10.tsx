import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, PROP_TEX, useCharacters} from '../components/Character';
import {CameraRig2} from '../components/CameraRig2';
import {Grade, PostFX} from '../components/PostFX';
import {OfficeWorld, MeetingRoom} from '../components/r10/OfficeWorld';
import {KopiWorld} from '../components/r10/KopiWorld';
import {VoidWorld} from '../components/r10/VoidWorld';
import {makePhoneScreen} from '../components/r10/screens';
import {useFonts} from '../components/fonts';
import {FPS} from '../config';
import {
  ARIF, AUDIO_END, AYAT_FROM, DARTO, ENDCARD_FROM, HENDRA, Look, SARI, SET_X, SHOTS, SUBTITLES, SetName, Track, YUSUF,
  camKeys, f, phoneAt, shotAt,
} from './r10/timeline';

const W = 1080;
const H = 1920;

export const GRADES: Record<Look, Grade> = {
  officeMorning: {sat: 0.94, shadow: [-0.012, 0.004, 0.024], highlight: [0.03, 0.016, -0.01], contrast: 1.06, lift: 0.022, vignette: 0.4, bloom: 0.32, dof: 1},
  officeNoon: {sat: 0.9, shadow: [-0.01, 0.004, 0.02], highlight: [0.02, 0.014, 0.0], contrast: 1.05, lift: 0.025, vignette: 0.38, bloom: 0.28, dof: 1},
  officeAfternoon: {sat: 0.92, shadow: [-0.014, 0.0, 0.03], highlight: [0.045, 0.02, -0.018], contrast: 1.08, lift: 0.02, vignette: 0.45, bloom: 0.4, dof: 1},
  officeTense: {sat: 0.7, shadow: [-0.02, 0.0, 0.04], highlight: [0.05, 0.015, -0.02], contrast: 1.16, lift: 0.008, vignette: 0.66, bloom: 0.38, dof: 1.2},
  officeDusk: {sat: 0.98, shadow: [-0.01, -0.006, 0.04], highlight: [0.05, 0.02, -0.01], contrast: 1.08, lift: 0.02, vignette: 0.5, bloom: 0.75, dof: 1},
  meeting: {sat: 0.8, shadow: [-0.01, 0.004, 0.025], highlight: [0.02, 0.012, 0.0], contrast: 1.05, lift: 0.025, vignette: 0.45, bloom: 0.3, dof: 1},
  void: {sat: 0.85, shadow: [-0.015, -0.004, 0.05], highlight: [0.0, 0.01, 0.03], contrast: 1.12, lift: 0.012, vignette: 0.62, bloom: 0.6, dof: 1.1},
  voidBubbles: {sat: 0.9, shadow: [-0.01, -0.006, 0.05], highlight: [0.01, 0.01, 0.03], contrast: 1.1, lift: 0.012, vignette: 0.6, bloom: 0.7, dof: 1.2},
  kopiGolden: {sat: 1.02, shadow: [-0.01, 0.0, 0.03], highlight: [0.06, 0.025, -0.02], contrast: 1.08, lift: 0.02, vignette: 0.45, bloom: 0.55, dof: 1.1},
  kopiDusk: {sat: 0.98, shadow: [-0.006, -0.008, 0.045], highlight: [0.06, 0.02, -0.01], contrast: 1.08, lift: 0.02, vignette: 0.5, bloom: 0.7, dof: 1},
  monthMorning: {sat: 0.98, shadow: [-0.01, 0.006, 0.02], highlight: [0.03, 0.02, 0.0], contrast: 1.05, lift: 0.03, vignette: 0.35, bloom: 0.4, dof: 1},
};

const SETS: SetName[] = ['office', 'meet', 'kopi', 'void'];
const setOfX = (x: number): SetName | null => {
  for (const k of SETS) if (Math.abs(x - SET_X[k]) < 12) return k;
  return null;
};

/** where is a track at frame (last path key at or before) */
const xAt = (t: Track, frame: number) => {
  let i = 0;
  while (i < t.path.length - 1 && t.path[i + 1].at <= frame) i++;
  return t.path[i].x;
};
const holdingPhone = (t: Track, frame: number) => (t.holds ?? []).some((h) => h.item === 'phone' && frame >= h.from && frame <= h.to);

type Chars = NonNullable<ReturnType<typeof useCharacters<'arif' | 'yusuf' | 'hendra' | 'sari' | 'darto'>>>;

export const Stage: React.FC<{chars: Chars}> = ({chars}) => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  const phone = useMemo(() => makePhoneScreen(), []);
  PROP_TEX.phone = phone.tex;
  const ps = phoneAt(s);
  phone.draw(ps);
  const tracks = [
    {key: 'arif', t: ARIF, seed: 0},
    {key: 'yusuf', t: YUSUF, seed: 1},
    {key: 'hendra', t: HENDRA, seed: 2},
    {key: 'sari', t: SARI, seed: 3},
    {key: 'darto', t: DARTO, seed: 4},
  ] as const;
  const phoneOnDesk = shot.macroPhone || !holdingPhone(ARIF, frame) || setOfX(xAt(ARIF, frame)) !== 'office';
  return (
    <>
      <CameraRig2 keys={camKeys(shot)} drift={shot.drift ?? 0} shake={(shot.shake ?? []).map((k) => ({at: f(k.s), amp: k.amp, dur: k.dur}))} />
      {shot.set === 'office' && (
        <OfficeWorld s={s} look={shot.look} phoneTex={phone.tex} phoneOnDesk={phoneOnDesk} phoneBuzz={ps.buzz} arifStanding={s >= 53.5 && s < 60} />
      )}
      {shot.set === 'meet' && <MeetingRoom s={s} />}
      {shot.set === 'kopi' && <KopiWorld s={s} look={shot.look} cvEdits={Math.min(1, Math.max(0, (s - 68.6) / 4.4))} />}
      {shot.set === 'void' && <VoidWorld s={s} bubbles={!!shot.bubbles} boxVisible={s < 20} tint={shot.bubbles ? 'violet' : 'blue'} />}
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
          visible={setOfX(xAt(t, frame)) === shot.set}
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

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** anime speed lines: radial (focus) or horizontal (motion) */
const SpeedLines: React.FC = () => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = shotAt(s);
  if (!shot.speed || s < shot.speed[0] || s > shot.speed[1]) return null;
  const k = (s - shot.speed[0]) / (shot.speed[1] - shot.speed[0]);
  const o = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4);
  const horizontal = shot.set === 'kopi';
  const lines: React.ReactNode[] = [];
  const seed = Math.floor(frame / 2);
  if (horizontal) {
    for (let i = 0; i < 46; i++) {
      const y = hash(seed * 13 + i) * H;
      const len = 300 + hash(seed * 7 + i) * 700;
      const x = hash(seed * 3 + i) * (W + len) - len;
      const w = 1.5 + hash(i * 5 + seed) * 4;
      lines.push(<rect key={i} x={x} y={y} width={len} height={w} fill="white" opacity={0.25 + hash(i + seed * 11) * 0.45} />);
    }
  } else {
    const cx = W / 2;
    const cy = H / 2;
    for (let i = 0; i < 90; i++) {
      const a = hash(seed * 17 + i) * Math.PI * 2;
      const r0 = 330 + hash(seed * 5 + i) * 360;
      const r1 = 1300;
      const wdt = 0.004 + hash(seed * 9 + i) * 0.012;
      const p = (r: number, da: number) => `${cx + Math.cos(a + da) * r},${cy + Math.sin(a + da) * r}`;
      lines.push(<polygon key={i} points={`${p(r0, 0)} ${p(r1, wdt)} ${p(r1, -wdt)}`} fill="white" opacity={0.35 + hash(i + seed) * 0.5} />);
    }
  }
  return (
    <AbsoluteFill style={{opacity: o, mixBlendMode: 'screen', pointerEvents: 'none'}}>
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
    if (d >= 0 && d < 10) o = Math.max(o, d < 2 ? 0.95 : 0.95 * Math.pow(1 - (d - 2) / 8, 2));
  }
  if (o <= 0) return null;
  return <AbsoluteFill style={{background: '#ffffff', opacity: o}} />;
};

// whip cuts: horizontal smear for a few frames around the cut
export const WHIPS = [18.5, 42.3, 56.95, 73.2, 79.6];
const whipAt = (frame: number) => {
  for (const w of WHIPS) {
    const d = frame - f(w);
    if (d >= -3 && d <= 3) return 1 - Math.abs(d) / 4;
  }
  return 0;
};

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = fadeInOut(frame, f(0.3), f(3.5), 14);
  const y = interpolate(frame, [f(0.3), f(1.1)], [18, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 560, background: 'linear-gradient(rgba(8,10,16,0.6), rgba(8,10,16,0))'}} />
      <div style={{position: 'absolute', top: 170, width: '100%', textAlign: 'center', transform: `translateY(${y}px)`}}>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: '#e8c47a'}}>RENUNGAN PEJUANG · #10</div>
        <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 80, lineHeight: 1.06, color: '#fff8ea', marginTop: 16, textShadow: '0 4px 24px rgba(0,0,0,0.5)'}}>
          Janji
          <br />
          Jam Empat
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const sub = SUBTITLES.find((x) => frame >= x.from && frame < x.to);
  if (!sub || frame >= f(AYAT_FROM)) return null;
  const o = interpolate(frame, [sub.from, sub.from + 4], [0, 1], {extrapolateRight: 'clamp'});
  const lift = interpolate(frame, [sub.from, sub.from + 6], [10, 0], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 440}}>
      <div
        style={{
          opacity: o,
          transform: `translateY(${lift}px)`,
          maxWidth: 800,
          textAlign: 'center',
          fontFamily: 'Inter',
          fontWeight: 600,
          fontSize: 36,
          lineHeight: 1.3,
          color: '#ffffff',
          textShadow: '0 0 2px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.65), 0 0 22px rgba(0,0,0,0.35)',
        }}
      >
        {sub.text}
      </div>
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
      <div
        style={{
          transform: `translateY(${y}px)`,
          width: 900,
          color: '#ffffff',
          textAlign: 'center',
          textShadow: '0 0 2px rgba(0,0,0,0.85), 0 2px 10px rgba(0,0,0,0.7), 0 0 30px rgba(0,0,0,0.45)',
        }}
      >
        <div style={{fontFamily: 'Amiri', fontWeight: 700, fontSize: 70, lineHeight: 1.55, direction: 'rtl'}}>
          وَأَوْفُوا بِالْعَهْدِ ۖ إِنَّ الْعَهْدَ كَانَ مَسْئُولًا
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 36, lineHeight: 1.32, marginTop: 14, padding: '0 40px'}}>
          “…dan penuhilah janji, karena sesungguhnya janji itu pasti dimintai pertanggungjawabannya.”
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, marginTop: 18, letterSpacing: 3, color: '#e8c47a'}}>QS. AL-ISRA [17]: 34</div>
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
        <Img
          src={staticFile('brand/logo-mark.png')}
          style={{position: 'absolute', left: 540 - 144, top: 606, width: 288, opacity: mark, transform: `scale(${scale})`, filter: `drop-shadow(0 0 ${10 * glow}px rgba(230,180,90,0.45))`}}
        />
        <Img
          src={staticFile('brand/logo-text.png')}
          style={{position: 'absolute', left: 540 - 281, top: 934, width: 562, opacity: text, transform: `translateY(${textY}px)`, filter: 'drop-shadow(0 0 8px rgba(230,180,90,0.35))'}}
        />
      </AbsoluteFill>
    </>
  );
};

const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(3.4), f(4.0), f(ENDCARD_FROM) - 14, f(ENDCARD_FROM) - 6], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{opacity: o, pointerEvents: 'none'}}>
      <div
        style={{
          position: 'absolute', left: 45, top: 239, height: 48, padding: '0 16px', borderRadius: 11,
          background: 'rgba(22, 20, 26, 0.78)', display: 'flex', alignItems: 'center',
          fontFamily: 'Inter', fontWeight: 700, fontSize: 27, letterSpacing: 0.2, color: '#f4efe6',
        }}
      >
        Renungan ·&nbsp;<span style={{color: '#ec8a3c'}}>#10</span>
      </div>
      <Img
        src={staticFile('brand/logo-mark.png')}
        style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}}
      />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Sound: original SFX (scripts/make_sfx10.py), ambience beds per set
// ---------------------------------------------------------------------------
type Cue = [string, number, number];
const SFX: Cue[] = [
  ['title', 0.15, 0.4],
  ['vibrate', 2.0, 0.55],
  ['ding', 2.05, 0.35],
  ['drone_low', 3.5, 0.15],
  ['ding', 9.2, 0.3],
  ['vibrate', 9.25, 0.35],
  ['taps_short', 16.9, 0.5],
  ['send', 17.82, 0.45],
  ['whoosh', 18.38, 0.5],
  ['clock_spin', 18.5, 0.42],
  ['whoosh_small', 19.55, 0.4],
  ['clock_spin', 21.0, 0.28],
  ['paper', 22.75, 0.55],
  ['typing_fast', 22.75, 0.4],
  ['steps', 24.45, 0.5],
  ['sting_low', 26.0, 0.3],
  ['sparkle', 31.5, 0.42],
  ['tick', 33.6, 0.45],
  ['riser_short', 34.6, 0.4],
  ['crash_zoom', 35.15, 0.6],
  ['heartbeat', 35.4, 0.32],
  ['tick_tense', 36.7, 0.5],
  ['typing', 39.1, 0.55],
  ['whoosh', 42.2, 0.5],
  ['drone_void', 42.3, 0.17],
  ['bubble_pop', 42.4, 0.4],
  ['bubble_pop', 43.1, 0.3],
  ['bubble_pop', 43.7, 0.3],
  ['bubble_pop', 44.3, 0.3],
  ['bubble_pop', 45.55, 0.4],
  ['bubble_pop', 46.85, 0.4],
  ['dissolve', 48.45, 0.5],
  ['heartbeat_slow', 49.9, 0.38],
  ['reverse_riser', 51.75, 0.5],
  ['impact', 52.96, 0.75],
  ['delete', 52.98, 0.5],
  ['chair', 53.55, 0.55],
  ['whoosh_small', 53.6, 0.35],
  ['swell', 55.3, 0.32],
  ['whoosh', 56.85, 0.55],
  ['run_steps', 56.95, 0.45],
  ['motorbike', 58.2, 0.3],
  ['cup', 61.0, 0.35],
  ['run_steps_stop', 63.95, 0.4],
  ['chime_soft', 65.0, 0.25],
  ['paper', 68.5, 0.4],
  ['scribble', 70.7, 0.5],
  ['chime_month', 73.15, 0.45],
  ['ding', 76.9, 0.3],
  ['pad', 76.4, 0.38],
  ['whoosh_small', 79.55, 0.3],
  ['ayat', AYAT_FROM - 0.1, 0.34],
  ['logo', ENDCARD_FROM - 0.45, 0.55],
];

const bedVolume = (set: SetName, gain: number) => (fr: number) => {
  const s = fr / FPS;
  // crossfade over 4 frames around shot changes
  const near = (t: number) => {
    const sh = shotAt(t);
    return sh.set === set ? 1 : 0;
  };
  const v = (near(s) * 2 + near(s - 0.07) + near(s + 0.07)) / 4;
  const end = interpolate(s, [ENDCARD_FROM - 0.6, ENDCARD_FROM + 0.6], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const duck = s > 84 ? 0.6 : 1;
  return gain * v * end * duck;
};

export const Renungan10: React.FC = () => {
  const fontsReady = useFonts();
  const frame = useCurrentFrame();
  const chars = useCharacters({
    arif: 'models/r10/arif.glb', yusuf: 'models/r10/yusuf.glb', hendra: 'models/r10/hendra.glb', sari: 'models/r10/sari.glb', darto: 'models/r10/darto.glb',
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
        <ThreeCanvas width={W} height={H} shadows camera={{fov: 36, near: 0.02, far: 400, position: [0, 1.5, 5]}}>
          {fontsReady && chars && (
            <>
              <Stage chars={chars} />
              <DrawOnMount />
            </>
          )}
        </ThreeCanvas>
      </AbsoluteFill>
      {whip > 0 && <AbsoluteFill style={{background: 'rgba(255,255,255,1)', opacity: whip * 0.18}} />}
      <SpeedLines />
      <Flash />
      {fontsReady && (
        <>
          <TitleCard />
          <Subtitles />
          <AyatCard />
          <Watermark />
          <EndCard />
        </>
      )}
      <Audio src={staticFile('audio/renungan-10.wav')} />
      <Audio src={staticFile('audio/sfx10/bed_office.wav')} volume={bedVolume('office', 0.1)} loop />
      <Audio src={staticFile('audio/sfx10/bed_office.wav')} volume={bedVolume('meet', 0.075)} loop />
      <Audio src={staticFile('audio/sfx10/bed_kopi.wav')} volume={bedVolume('kopi', 0.14)} loop />
      <Audio src={staticFile('audio/sfx10/bed_void.wav')} volume={bedVolume('void', 0.08)} loop />
      {SFX.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/sfx10/${name}.wav`)} volume={vol * 0.8} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
