import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';

const FONTS: [string, string, string][] = [
  ['Inter', 'fonts/Inter-SemiBold.otf', '600'],
  ['Inter', 'fonts/Inter-Bold.otf', '700'],
  ['Inter Display', 'fonts/InterDisplay-Bold.otf', '700'],
  ['Inter Display', 'fonts/InterDisplay-ExtraBold.otf', '800'],
  ['Amiri', 'fonts/Amiri-Regular.ttf', '400'],
  ['Amiri', 'fonts/Amiri-Bold.ttf', '700'],
  ['Amiri Quran', 'fonts/AmiriQuran.ttf', '400'],
  ['Noto Serif', 'fonts/NotoSerif-Regular.ttf', '400'],
  ['Noto Serif', 'fonts/NotoSerif-Bold.ttf', '700'],
  ['Noto Serif Devanagari', 'fonts/NotoSerifDevanagari-Regular.ttf', '400'],
  ['Noto Sans Inscriptional Pahlavi', 'fonts/NotoSansInscriptionalPahlavi-Regular.ttf', '400'],
];

let loading: Promise<void> | null = null;
const loadAll = () => {
  if (!loading) {
    loading = Promise.all(
      FONTS.map(async ([family, file, weight]) => {
        const face = new FontFace(family, `url(${staticFile(file)})`, {weight});
        await face.load();
        document.fonts.add(face);
      })
    ).then(() => undefined);
  }
  return loading;
};

/** Bundled fonts, loaded before any frame renders (DOM text and canvas textures). */
export const useFonts = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Loading fonts'));
  useEffect(() => {
    loadAll()
      .then(() => {
        setReady(true);
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return ready;
};
