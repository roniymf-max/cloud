import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {Character, DrawOnMount, useCharacters} from '../components/Character';
import {CameraRig} from '../components/CameraRig';
import {Grade, PostFX} from '../components/PostFX';
import {WarungWorld} from '../components/warung/WarungWorld';
import {useFonts} from '../components/fonts';
import {FPS} from '../config';
import {
  AUDIO_END, AYAT_FROM, BAPAK, DANI, ENDCARD_FROM, IBU, PEMBELI, SHOTS, SUBTITLES, camKeysFor, f, rainAt, todAt,
} from './r09/timeline';

const W = 1080;
const H = 1920;

const GRADES: Record<'day' | 'sore' | 'maghrib', Grade> = {
  day: {sat: 0.88, shadow: [-0.012, 0.004, 0.022], highlight: [0.03, 0.016, -0.012], contrast: 1.07, lift: 0.025, vignette: 0.42, bloom: 0.28, dof: 1},
  sore: {sat: 0.8, shadow: [-0.015, 0.0, 0.03], highlight: [0.035, 0.014, -0.015], contrast: 1.06, lift: 0.03, vignette: 0.48, bloom: 0.42, dof: 1},
  maghrib: {sat: 0.9, shadow: [-0.006, -0.004, 0.035], highlight: [0.05, 0.022, -0.02], contrast: 1.08, lift: 0.022, vignette: 0.52, bloom: 0.6, dof: 1},
};

const visibleAt = (ranges: [number, number][] | undefined, frame: number) =>
  !ranges || ranges.some(([a, b]) => frame >= a && frame <= b);

export const Stage: React.FC<{chars: NonNullable<ReturnType<typeof useCharacters<'dani' | 'bapak' | 'ibu' | 'pembeli'>>>}> = ({chars}) => {
  const frame = useCurrentFrame();
  const s = frame / FPS;
  const shot = SHOTS.find((sh) => s >= sh.from && s < sh.to) ?? SHOTS[SHOTS.length - 1];
  const tracks = [
    {key: 'dani', t: DANI, seed: 0},
    {key: 'bapak', t: BAPAK, seed: 1},
    {key: 'ibu', t: IBU, seed: 2},
    {key: 'pembeli', t: PEMBELI, seed: 3},
  ] as const;
  return (
    <>
      <CameraRig keys={camKeysFor(shot)} shake={shot.shake ?? 0} />
      <WarungWorld s={s} />
      <PostFX grade={GRADES[todAt(s)]} />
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
          visible={visibleAt(t.visible, frame)}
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

const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const o = fadeInOut(frame, f(0.4), f(3.9), 14);
  const y = interpolate(frame, [f(0.4), f(1.2)], [18, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{opacity: o}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 520, background: 'linear-gradient(rgba(8,10,16,0.55), rgba(8,10,16,0))'}} />
      <div style={{position: 'absolute', top: 170, width: '100%', textAlign: 'center', transform: `translateY(${y}px)`}}>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 28, letterSpacing: 8, color: '#e8c47a'}}>RENUNGAN PEJUANG · #09</div>
        <div style={{fontFamily: 'Inter Display', fontWeight: 700, fontSize: 76, lineHeight: 1.06, color: '#fff8ea', marginTop: 16, textShadow: '0 4px 24px rgba(0,0,0,0.5)'}}>
          Kembalian
          <br />
          yang Terlupa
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
          إِنَّ اللَّهَ يَأْمُرُكُمْ أَنْ تُؤَدُّوا الْأَمَانَاتِ إِلَىٰ أَهْلِهَا
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 36, lineHeight: 1.32, marginTop: 14, padding: '0 40px'}}>
          “Sesungguhnya Allah menyuruh kamu menyampaikan amanat kepada yang berhak menerimanya.”
        </div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 24, marginTop: 18, letterSpacing: 3, color: '#e8c47a'}}>QS. AN-NISA [4]: 58</div>
      </div>
    </AbsoluteFill>
  );
};

// Brand end card: dip to black, then the Diyaul Islah logo on navy (as in previous episodes).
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
      <AbsoluteFill
        style={{
          opacity: card,
          background: 'radial-gradient(ellipse 70% 45% at 50% 46%, #14204a 0%, #0c1531 45%, #070c1c 80%, #04070f 100%)',
        }}
      >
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

// Watermark: series tag top-left, small logo top-right (same layout as previous episodes).
const Watermark: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(3.7), f(4.3), f(ENDCARD_FROM) - 14, f(ENDCARD_FROM) - 6], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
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
        Renungan ·&nbsp;<span style={{color: '#ec8a3c'}}>#09</span>
      </div>
      <Img
        src={staticFile('brand/logo-mark.png')}
        style={{position: 'absolute', right: 66, top: 238, width: 70, opacity: 0.62, filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.45))'}}
      />
    </AbsoluteFill>
  );
};

// Original SFX (scripts/make_sfx.py), kept well under the narration.
const SFX: [string, number, number][] = [
  ['title', 0.15, 0.42], // title card
  ['swish', 42.9, 0.3], // day -> rainy afternoon
  ['swish', 48.3, 0.3], // -> maghrib
  ['ayat', AYAT_FROM - 0.1, 0.34], // ayat card
  ['logo', ENDCARD_FROM - 0.45, 0.55], // logo end card
];

export const Renungan09: React.FC = () => {
  const fontsReady = useFonts();
  const chars = useCharacters({dani: 'models/dani.glb', bapak: 'models/bapak.glb', ibu: 'models/ibu.glb', pembeli: 'models/pembeli.glb'});
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <ThreeCanvas width={W} height={H} shadows camera={{fov: 36, near: 0.05, far: 80, position: [0, 1.5, 5]}}>
        {fontsReady && chars && (
          <>
            <Stage chars={chars} />
            <DrawOnMount />
          </>
        )}
      </ThreeCanvas>
      {fontsReady && (
        <>
          <TitleCard />
          <Subtitles />
          <AyatCard />
          <Watermark />
          <EndCard />
        </>
      )}
      <Audio src={staticFile('audio/renungan-09.wav')} />
      <Audio
        src={staticFile('audio/rain-loop.wav')}
        volume={(fr) =>
          0.55 * rainAt(fr / FPS) * (fr / FPS < AYAT_FROM - 1 ? 1 : 0.6) *
          interpolate(fr / FPS, [ENDCARD_FROM - 0.6, ENDCARD_FROM + 0.8], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
        }
        loop
      />
      {SFX.map(([name, at, vol], i) => (
        <Sequence key={i} from={f(at)} layout="none">
          <Audio src={staticFile(`audio/sfx/${name}.wav`)} volume={vol} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
