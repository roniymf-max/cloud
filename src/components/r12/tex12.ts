// Procedural textures for Renungan #12 (Baghdad, Baitul Hikmah). All drawn on canvases at load time.
import * as THREE from 'three';
import {canvasTex, prng} from '../warung/textures';

const rep = (t: THREE.Texture, x: number, y: number) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};

/** worn limestone floor slabs */
export const stoneFloor = () =>
  rep(
    canvasTex(512, 512, (g) => {
      const r = prng(3);
      g.fillStyle = '#c9b48f';
      g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const v = 0.9 + r() * 0.16;
          g.fillStyle = `rgb(${Math.round(201 * v)},${Math.round(180 * v)},${Math.round(143 * v)})`;
          g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124);
        }
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '90,70,45' : '255,245,220'},${r() * 0.07})`;
        g.fillRect(r() * 512, r() * 512, 2 + r() * 4, 2 + r() * 4);
      }
      g.strokeStyle = 'rgba(80,60,40,0.55)';
      g.lineWidth = 3;
      for (let k = 0; k <= 512; k += 128) {
        g.beginPath();
        g.moveTo(k, 0);
        g.lineTo(k, 512);
        g.moveTo(0, k);
        g.lineTo(512, k);
        g.stroke();
      }
    }),
    6,
    12
  );

/** sand-coloured lime plaster with soft blotches */
export const limePlaster = (base = '#d9c7a4', seed = 5) =>
  canvasTex(512, 512, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 160; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? '120,95,60' : '255,248,230';
      gr.addColorStop(0, `rgba(${c},${0.05 + r() * 0.05})`);
      gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(90,70,50,${r() * 0.05})`;
      g.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });

/** a carpet: red field, indigo border, a central medallion and a lattice of small motifs */
export const carpet = (seed = 1, field = '#8a2a22', border = '#26305a', accent = '#d9b062') =>
  canvasTex(512, 768, (g) => {
    const r = prng(seed);
    g.fillStyle = border;
    g.fillRect(0, 0, 512, 768);
    g.fillStyle = accent;
    g.fillRect(28, 28, 456, 712);
    g.fillStyle = field;
    g.fillRect(40, 40, 432, 688);
    // border motif
    g.fillStyle = accent;
    for (let y = 60; y < 720; y += 36) {
      g.beginPath();
      g.arc(16, y, 6, 0, Math.PI * 2);
      g.arc(496, y, 6, 0, Math.PI * 2);
      g.fill();
    }
    // lattice
    g.strokeStyle = 'rgba(230,190,110,0.55)';
    g.lineWidth = 3;
    for (let y = 70; y < 710; y += 64)
      for (let x = 70; x < 450; x += 64) {
        g.beginPath();
        g.moveTo(x, y - 18);
        g.lineTo(x + 18, y);
        g.lineTo(x, y + 18);
        g.lineTo(x - 18, y);
        g.closePath();
        g.stroke();
      }
    // medallion
    g.fillStyle = border;
    g.beginPath();
    g.ellipse(256, 384, 120, 170, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = accent;
    g.beginPath();
    g.ellipse(256, 384, 70, 104, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = field;
    g.beginPath();
    g.ellipse(256, 384, 40, 60, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
      g.fillRect(r() * 512, r() * 768, 2, 2);
    }
  });

/** an eight-pointed star tile pattern (glazed blue / turquoise / white) for borders */
export const starTiles = () =>
  rep(
    canvasTex(256, 256, (g) => {
      g.fillStyle = '#1d4f7a';
      g.fillRect(0, 0, 256, 256);
      const star = (cx: number, cy: number, R: number, col: string) => {
        g.fillStyle = col;
        g.beginPath();
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const rr = k % 2 === 0 ? R : R * 0.62;
          g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      };
      for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) {
        star(x, y, 70, '#e9dfc6');
        star(x, y, 44, '#2c9aa0');
        star(x, y, 18, '#d8a84a');
      }
      for (const [x, y] of [[128, 0], [0, 128], [256, 128], [128, 256]]) star(x, y, 26, '#2c9aa0');
    }),
    1,
    1
  );

/** calligraphy panel: gold Arabic on deep blue with a thin border */
export const callPanel = (text: string, w = 1024, h = 256, size = 150, bg = '#14305a', fg = '#e6c174') =>
  canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.lineWidth = 2;
    g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = fg;
    g.font = `700 ${size}px Amiri`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'rtl';
    g.fillText(text, w / 2, h / 2 + size * 0.08);
  });

/** spines of a shelf of books (seeded): leather browns, reds, greens, gold bands */
export const SPINE_COLORS = ['#5a2d1c', '#6e3a22', '#7c2a22', '#3e4a2a', '#2c3a52', '#8a5a2a', '#4a2a2a', '#6b4b2a', '#9a6a36', '#3a2618'];

/** a manuscript page in a given script; rows of text, a rubric line, margins */
export const manuscript = (script: 'greek' | 'pahlavi' | 'sanskrit' | 'arabic', title: string, seed = 1, w = 512, h = 704) =>
  canvasTex(w, h, (g) => {
    const r = prng(seed);
    g.fillStyle = script === 'sanskrit' ? '#e8d6a8' : '#efe1bf';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 10 + r() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(150,110,60,${0.04 + r() * 0.05})`);
      gr.addColorStop(1, 'rgba(150,110,60,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = '#a5823f';
    g.lineWidth = 3;
    g.strokeRect(26, 26, w - 52, h - 52);
    const font =
      script === 'greek' ? 'Noto Serif' : script === 'sanskrit' ? 'Noto Serif Devanagari' : script === 'pahlavi' ? 'Noto Sans Inscriptional Pahlavi' : 'Amiri';
    const rtl = script === 'arabic' || script === 'pahlavi';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#8e2a1c';
    g.font = `700 ${script === 'arabic' ? 64 : 44}px ${font}`;
    g.direction = rtl ? 'rtl' : 'ltr';
    g.fillText(title, w / 2, 90);
    // body: pseudo-text in the script (glyph soup from its own alphabet)
    const alpha =
      script === 'greek' ? 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ' : script === 'sanskrit' ? 'कखगघचजटडतथदधनपबभमयरलवशसह' : script === 'pahlavi' ? '𐭠𐭡𐭢𐭣𐭤𐭥𐭦𐭧𐭨𐭩𐭪𐭫𐭬𐭭𐭮𐭯𐭰𐭱𐭲' : 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
    const chars = Array.from(alpha);
    g.fillStyle = '#2a1d14';
    g.font = `400 ${script === 'arabic' ? 34 : 26}px ${font}`;
    for (let row = 0; row < 13; row++) {
      let line = '';
      const n = 14 + Math.floor(r() * 6);
      for (let k = 0; k < n; k++) {
        line += chars[Math.floor(r() * chars.length)];
        if (r() < 0.22) line += ' ';
      }
      if (script === 'sanskrit') {
        // the headline (shirorekha) that joins Devanagari letters
        g.fillText(line, w / 2, 160 + row * 40);
        g.fillRect(70, 160 + row * 40 - 15, w - 140, 2);
      } else g.fillText(line, w / 2, 160 + row * 40);
    }
  });

/** a page of Arabic body text (naskh-like strokes from Amiri glyph soup) with a rubric heading */
export const arabicPage = (heading: string, seed = 2) => manuscript('arabic', heading, seed);

/** soft round sprite */
export const softDot = () =>
  canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });

/** smoke puff sprite (soft, uneven) */
export const smokePuff = (seed = 4) =>
  canvasTex(128, 128, (g) => {
    const r = prng(seed);
    for (let i = 0; i < 14; i++) {
      const x = 40 + r() * 48;
      const y = 40 + r() * 48;
      const rad = 18 + r() * 26;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 128, 128);
    }
  });

/** mashrabiya lattice (alpha: holes transparent) */
export const lattice = () =>
  rep(
    canvasTex(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.strokeStyle = '#3a2618';
      g.lineWidth = 9;
      g.beginPath();
      for (let k = -128; k <= 256; k += 32) {
        g.moveTo(k, 0);
        g.lineTo(k + 128, 128);
        g.moveTo(k, 128);
        g.lineTo(k + 128, 0);
      }
      g.stroke();
      g.fillStyle = '#3a2618';
      for (let y = 0; y <= 128; y += 32) for (let x = 0; x <= 128; x += 32) g.fillRect(x - 6, y - 6, 12, 12);
    }),
    3,
    5
  );
