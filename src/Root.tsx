import React from 'react';
import {Composition, Sequence} from 'remotion';

/** the render workflow covers at most 5 x 900 frames per run: longer episodes render their rest as a "tail" composition */
const TAIL_FROM = 4500;
const tail = (C: React.FC): React.FC => () => (
  <Sequence from={-TAIL_FROM} layout="none">
    <C />
  </Sequence>
);
const Renungan13B = tail(Renungan13);
const YunusB = tail(Yunus);
import {Renungan13, DURATION13} from './scenes/Renungan13';
import {Tadabur23, DURATION_TADABUR23} from './scenes/Tadabur23';
import {Yunus, DURATION_YUNUS} from './scenes/Yunus';
import {Ashoituka, DURATION_ASHOITUKA} from './scenes/Ashoituka';
import {Renungan14, DURATION14} from './scenes/Renungan14';
import {SejarahKisai, DURATION_KISAI} from './scenes/SejarahKisai';
import {TadaburNajm39, DURATION_NAJM39} from './scenes/TadaburNajm39';
import {Renungan15, DURATION15} from './scenes/Renungan15';
import {SejarahShuhaib, DURATION_SHUHAIB} from './scenes/SejarahShuhaib';
import {TadaburInsyirah, DURATION_INSYIRAH} from './scenes/TadaburInsyirah';
import {Andalus, DURATION_ANDALUS} from './scenes/Andalus';
import {Ayat07} from './scenes/Ayat07';
import {Renungan09} from './scenes/Renungan09';
import {Renungan10} from './scenes/Renungan10';
import {DURATION as DURATION10} from './scenes/r10/timeline';
import {DURATION as R09_DURATION} from './scenes/r09/timeline';
import {FPS} from './config';
import {Lineup, LINEUP_CLIPS} from './scenes/Lineup';
import {Lineup10, LINEUP10_CLIPS} from './scenes/Lineup10';
import {Lineup11, LINEUP11_CLIPS} from './scenes/Lineup11';
import {Renungan11} from './scenes/Renungan11';
import {Renungan12} from './scenes/Renungan12';
import {Poster12} from './scenes/Poster12';
import {DURATION as DURATION12} from './scenes/r12/timeline';
import {Lineup12, LINEUP12_CLIPS} from './scenes/Lineup12';
import {Probe12} from './scenes/Probe12';
import {Duha} from './scenes/Duha';
import {PosterDuha} from './scenes/PosterDuha';
import {ToonTest} from './scenes/ToonTest';
import {NightTest} from './scenes/NightTest';
import {Sabar, DURATION_SABAR} from './scenes/Sabar';
import {PosterSabar} from './scenes/PosterSabar';
import {Tadabur155, DURATION_TADABUR155} from './scenes/Tadabur155';
import {DURATION as DURATION_D} from './scenes/d01/timeline';
import {DURATION as DURATION11} from './scenes/r11/timeline';
import {Poster09} from './scenes/Poster09';
import {Poster10} from './scenes/Poster10';
import {Poster11} from './scenes/Poster11';

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="Ayat07"
        component={Ayat07}
        durationInFrames={Math.round(40.6 * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="Renungan09"
        component={Renungan09}
        durationInFrames={R09_DURATION}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition id="Renungan10" component={Renungan10} durationInFrames={DURATION10} fps={FPS} width={1080} height={1920} />
      <Composition id="Poster11" component={Poster11} durationInFrames={DURATION11} fps={FPS} width={1080} height={1920} />
      <Composition id="Poster10" component={Poster10} durationInFrames={DURATION10} fps={FPS} width={1080} height={1920} />
      <Composition id="Poster09" component={Poster09} durationInFrames={1} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup" component={Lineup} durationInFrames={LINEUP_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Poster12" component={Poster12} durationInFrames={DURATION12} fps={FPS} width={1080} height={1920} />
      <Composition id="Duha" component={Duha} durationInFrames={DURATION_D} fps={FPS} width={1080} height={1920} />
      <Composition id="Tadabur155" component={Tadabur155} durationInFrames={DURATION_TADABUR155} fps={FPS} width={1080} height={1920} />
      <Composition id="PosterSabar" component={PosterSabar} durationInFrames={1} fps={FPS} width={1080} height={1920} />
      <Composition id="Tadabur23" component={Tadabur23} durationInFrames={DURATION_TADABUR23} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan13" component={Renungan13} durationInFrames={DURATION13} fps={FPS} width={1080} height={1920} />
      <Composition id="Yunus" component={Yunus} durationInFrames={DURATION_YUNUS} fps={FPS} width={1080} height={1920} />
      <Composition id="Ashoituka" component={Ashoituka} durationInFrames={DURATION_ASHOITUKA} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan14" component={Renungan14} durationInFrames={DURATION14} fps={FPS} width={1080} height={1920} />
      <Composition id="SejarahKisai" component={SejarahKisai} durationInFrames={DURATION_KISAI} fps={FPS} width={1080} height={1920} />
      <Composition id="TadaburNajm39" component={TadaburNajm39} durationInFrames={DURATION_NAJM39} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan15" component={Renungan15} durationInFrames={DURATION15} fps={FPS} width={1080} height={1920} />
      <Composition id="SejarahShuhaib" component={SejarahShuhaib} durationInFrames={DURATION_SHUHAIB} fps={FPS} width={1080} height={1920} />
      <Composition id="TadaburInsyirah" component={TadaburInsyirah} durationInFrames={DURATION_INSYIRAH} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan13B" component={Renungan13B} durationInFrames={DURATION13 - TAIL_FROM} fps={FPS} width={1080} height={1920} />
      <Composition id="YunusB" component={YunusB} durationInFrames={DURATION_YUNUS - TAIL_FROM} fps={FPS} width={1080} height={1920} />
      <Composition id="Andalus" component={Andalus} durationInFrames={DURATION_ANDALUS} fps={FPS} width={1080} height={1920} />
      <Composition id="Sabar" component={Sabar} durationInFrames={DURATION_SABAR} fps={FPS} width={1080} height={1920} />
      <Composition id="NightTest" component={NightTest} durationInFrames={144} fps={FPS} width={1080} height={1920} />
      <Composition id="ToonToon" component={() => <ToonTest shading="toon" />} durationInFrames={1} fps={FPS} width={1080} height={1920} />
      <Composition id="ToonSoft" component={() => <ToonTest shading="soft" />} durationInFrames={1} fps={FPS} width={1080} height={1920} />
      <Composition id="PosterDuha" component={PosterDuha} durationInFrames={DURATION_D} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan12" component={Renungan12} durationInFrames={DURATION12} fps={FPS} width={1080} height={1920} />
      <Composition id="Renungan11" component={Renungan11} durationInFrames={DURATION11} fps={FPS} width={1080} height={1920} />
      <Composition id="Probe12" component={Probe12} durationInFrames={300} fps={FPS} width={1080} height={1920} defaultProps={{cam: [3000.5, 2.2, 3.5], look: [3000, 1.3, -8], fov: 40, grow: 1, sun: 1, lamps: 0.3, fire: 0}} />
      <Composition id="Lineup12" component={Lineup12} durationInFrames={LINEUP12_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup12Q" component={Lineup12} defaultProps={{view: 'q'}} durationInFrames={LINEUP12_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup12Face" component={Lineup12} defaultProps={{view: 'face'}} durationInFrames={LINEUP12_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11" component={Lineup11} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11Side" component={Lineup11} defaultProps={{view: 'side'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11Hand" component={Lineup11} defaultProps={{view: 'hand'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11Solo" component={Lineup11} defaultProps={{view: 'solo'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11SoloQ" component={Lineup11} defaultProps={{view: 'soloq'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11SoloFull" component={Lineup11} defaultProps={{view: 'solofull'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup11Face" component={Lineup11} defaultProps={{view: 'face'}} durationInFrames={LINEUP11_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup10" component={Lineup10} durationInFrames={LINEUP10_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="Lineup10Side" component={Lineup10} defaultProps={{side: true}} durationInFrames={LINEUP10_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
      <Composition id="LineupSide" component={Lineup} defaultProps={{side: true}} durationInFrames={LINEUP_CLIPS.length * 90} fps={FPS} width={1080} height={1920} />
    </>
  );
};
