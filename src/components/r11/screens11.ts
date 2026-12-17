import * as THREE from 'three';

// Generic chat app (not any real brand). Group chat with coloured sender names, a direct chat,
// a chat list, and an on-screen keyboard with key pop-ups.
export const PW = 540;
export const PHH = 1144;
const FONT = (w: number, px: number) => `${w} ${px}px Inter, "Noto Color Emoji"`;

export type Msg = {who: string; text: string; time: string; pop: number; reacts?: string};
export type Screen11 = {
  mode: 'off' | 'group' | 'list' | 'dm' | 'lock';
  /** chat title + subtitle */
  title: string;
  sub: string;
  msgs: Msg[];
  draft: string;
  caret: boolean;
  keyboard: boolean;
  /** key currently pressed ('⌫' backspace, ' ' space) */
  key: string | null;
  /** send button glow 0..1 */
  send: number;
  clock: string;
  /** list mode: highlighted row */
  tapRow?: number;
  /** dim 0..1 (screen brightness) */
  dim?: number;
};

export const NAME_COLORS: Record<string, string> = {
  'Pak Wahyu': '#d0661c', Nadia: '#9b4fc0', Rudi: '#169a7c', Andi: '#2f78c4', Sinta: '#c8443a', Bayu: '#3a9a4a', Dimas: '#2f6fe8', Fajar: '#b0602a',
};

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

const wrap = (g: CanvasRenderingContext2D, text: string, maxW: number) => {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = t;
    }
    out.push(line);
  }
  return out;
};

const statusBar = (g: CanvasRenderingContext2D, clock: string, light: boolean) => {
  g.fillStyle = light ? '#ffffff' : '#1d2230';
  g.font = FONT(600, 26);
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(clock, 36, 40);
  for (let i = 0; i < 4; i++) g.fillRect(408 + i * 11, 48 - i * 6, 7, 8 + i * 6);
  rr(g, 462, 28, 44, 22, 5);
  g.lineWidth = 2.5;
  g.strokeStyle = g.fillStyle as string;
  g.stroke();
  g.fillRect(466, 32, 22, 14);
};

const avatar = (g: CanvasRenderingContext2D, x: number, y: number, r: number, label: string, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff';
  g.font = FONT(700, Math.round(r * 0.9));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, x, y + 1);
  g.textAlign = 'left';
};

// keyboard geometry (canvas px) — shared with the 3D thumb so it can aim at keys
export const KB_TOP = PHH - 420;
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const KW = 48;
const KH = 66;
export const keyCenter = (ch: string): [number, number] | null => {
  const c = ch.toLowerCase();
  if (c === '⌫') return [PW - 50, KB_TOP + 36 + 2 * 82 + KH / 2];
  if (c === ' ' || c === ',' || c === '.' || c === '…' || c === '-') return [PW / 2 + (c === ' ' ? 0 : c === ',' ? -150 : 150), KB_TOP + 36 + 3 * 82 + KH / 2];
  for (let r = 0; r < 3; r++) {
    const i = ROWS[r].indexOf(c);
    if (i >= 0) {
      const x0 = (PW - ROWS[r].length * (KW + 5)) / 2;
      return [x0 + i * (KW + 5) + KW / 2, KB_TOP + 36 + r * 82 + KH / 2];
    }
  }
  return null;
};
export const SEND_CENTER: [number, number] = [PW - 54, 0]; // y is set per layout (input bar)

const drawKeyboard = (g: CanvasRenderingContext2D, key: string | null) => {
  g.fillStyle = '#d4d8df';
  g.fillRect(0, KB_TOP, PW, PHH - KB_TOP);
  const keyBox = (x: number, y: number, w: number, label: string, dark = false) => {
    rr(g, x, y, w, KH, 9);
    g.fillStyle = dark ? '#adb3bd' : '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.25)';
    g.shadowOffsetY = 2;
    g.fill();
    g.shadowColor = 'transparent';
    g.shadowOffsetY = 0;
    g.fillStyle = '#1d2230';
    g.font = FONT(500, label.length > 2 ? 20 : 30);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x + w / 2, y + KH / 2 + 1);
  };
  for (let r = 0; r < 3; r++) {
    const x0 = (PW - ROWS[r].length * (KW + 5)) / 2;
    for (let i = 0; i < ROWS[r].length; i++) keyBox(x0 + i * (KW + 5), KB_TOP + 36 + r * 82, KW, ROWS[r][i]);
  }
  keyBox(8, KB_TOP + 36 + 2 * 82, 62, '⇧', true);
  keyBox(PW - 78, KB_TOP + 36 + 2 * 82, 62, '⌫', true);
  keyBox(8, KB_TOP + 36 + 3 * 82, 100, '123', true);
  keyBox(116, KB_TOP + 36 + 3 * 82, 56, ',', false);
  keyBox(180, KB_TOP + 36 + 3 * 82, 200, 'spasi', false);
  keyBox(388, KB_TOP + 36 + 3 * 82, 56, '.', false);
  keyBox(452, KB_TOP + 36 + 3 * 82, 80, '↵', true);
  // key pop-up
  if (key && key !== ' ' && key !== '⌫') {
    const c = keyCenter(key);
    if (c) {
      const [x, y] = c;
      rr(g, x - 38, y - 130, 76, 104, 14);
      g.fillStyle = '#ffffff';
      g.shadowColor = 'rgba(0,0,0,0.3)';
      g.shadowBlur = 10;
      g.fill();
      g.shadowColor = 'transparent';
      g.shadowBlur = 0;
      g.fillStyle = '#1d2230';
      g.font = FONT(500, 46);
      g.textAlign = 'center';
      g.fillText(key.toLowerCase(), x, y - 80);
    }
  } else if (key === '⌫' || key === ' ') {
    const c = keyCenter(key)!;
    rr(g, c[0] - (key === ' ' ? 100 : 31), c[1] - KH / 2, key === ' ' ? 200 : 62, KH, 9);
    g.fillStyle = 'rgba(60,70,90,0.35)';
    g.fill();
  }
  g.textAlign = 'left';
};

export const makePhone11 = () => {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PHH;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  const draw = (st: Screen11) => {
    const key = JSON.stringify([st.mode, st.title, st.msgs.map((m) => [m.who, m.text, Math.round(m.pop * 20), m.reacts]), st.draft, st.caret, st.keyboard, st.key, Math.round(st.send * 20), st.clock, st.tapRow, st.dim]);
    if (key === last) return;
    last = key;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, PW, PHH);
    if (st.mode === 'off') {
      g.fillStyle = '#05070b';
      g.fillRect(0, 0, PW, PHH);
      tex.needsUpdate = true;
      return;
    }
    if (st.mode === 'lock') {
      const gr = g.createLinearGradient(0, 0, PW, PHH);
      gr.addColorStop(0, '#1d2b4a');
      gr.addColorStop(0.6, '#3b3466');
      gr.addColorStop(1, '#6a4a6e');
      g.fillStyle = gr;
      g.fillRect(0, 0, PW, PHH);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.font = FONT(700, 150);
      g.textBaseline = 'middle';
      g.fillText(st.clock, PW / 2, 300);
      g.textAlign = 'left';
      tex.needsUpdate = true;
      return;
    }
    // chat background
    g.fillStyle = '#e9edf3';
    g.fillRect(0, 0, PW, PHH);
    g.fillStyle = 'rgba(120,135,160,0.10)';
    for (let y = 150; y < PHH; y += 36) for (let x = (y / 36) % 2 ? 18 : 0; x < PW; x += 36) g.fillRect(x, y, 4, 4);
    // header
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PW, 150);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    g.fillRect(0, 150, PW, 3);
    statusBar(g, st.clock, false);
    if (st.mode === 'list') {
      g.fillStyle = '#1d2230';
      g.font = FONT(700, 40);
      g.textBaseline = 'middle';
      g.fillText('Chat', 30, 108);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 153, PW, PHH - 153);
      const rows: [string, string, string, string, number][] = [
        ['Tim Operasional', 'Bayu: HAHAHA iya traktir 😄', '21.46', '#3b6fd8', 38],
        ['Fajar Ramadhan', 'Oke Mas, siap 👍', 'Kemarin', NAME_COLORS.Fajar, 0],
        ['Ibu', 'Jangan lupa makan ya, Nak', 'Kemarin', '#5aa06a', 0],
        ['Alumni SMA 3', 'Andi: foto reuni sudah dikirim', 'Senin', '#8a6ad0', 4],
        ['Kos Melati', 'Pak Kos: air mati jam 10', 'Minggu', '#c88a3a', 0],
      ];
      rows.forEach(([name, last2, time, col, unread], i) => {
        const y = 160 + i * 120;
        if (st.tapRow === i) {
          g.fillStyle = '#e4ebf7';
          g.fillRect(0, y, PW, 120);
        }
        avatar(g, 70, y + 60, 40, name === 'Tim Operasional' ? 'TO' : name[0], col);
        g.fillStyle = '#1d2230';
        g.font = FONT(700, 28);
        g.textBaseline = 'middle';
        g.fillText(name, 128, y + 44);
        g.fillStyle = '#6a7080';
        g.font = FONT(500, 23);
        g.fillText(last2.length > 26 ? last2.slice(0, 26) + '…' : last2, 128, y + 82);
        g.font = FONT(500, 20);
        g.textAlign = 'right';
        g.fillText(time, PW - 26, y + 44);
        if (unread) {
          g.fillStyle = '#2f6fe8';
          rr(g, PW - 70, y + 66, 46, 32, 16);
          g.fill();
          g.fillStyle = '#fff';
          g.font = FONT(700, 20);
          g.textAlign = 'center';
          g.fillText(String(unread), PW - 47, y + 83);
        }
        g.textAlign = 'left';
        g.fillStyle = 'rgba(0,0,0,0.06)';
        g.fillRect(128, y + 119, PW, 1);
      });
      tex.needsUpdate = true;
      return;
    }
    // chat header (group or dm)
    g.strokeStyle = '#2d6be4';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(44, 92);
    g.lineTo(28, 108);
    g.lineTo(44, 124);
    g.stroke();
    const isGroup = st.mode === 'group';
    avatar(g, 98, 108, 28, isGroup ? 'TO' : st.title[0], isGroup ? '#3b6fd8' : NAME_COLORS.Fajar);
    g.fillStyle = '#1d2230';
    g.font = FONT(700, 30);
    g.textBaseline = 'middle';
    g.fillText(st.title, 142, 98);
    g.fillStyle = isGroup ? '#6a7080' : '#3aa76d';
    g.font = FONT(500, 21);
    g.fillText(st.sub, 142, 126);
    // layout bottom area
    const inputH = 110;
    const kbH = st.keyboard ? PHH - KB_TOP : 0;
    const inputY = PHH - kbH - inputH;
    const maxW = 380;
    g.font = FONT(500, 29);
    let y = inputY - 22;
    for (let i = st.msgs.length - 1; i >= 0; i--) {
      const m = st.msgs[i];
      if (m.pop <= 0) continue;
      const me = m.who === 'me';
      const showName = isGroup && !me;
      g.font = FONT(500, 29);
      const lines = wrap(g, m.text, maxW - 44);
      const h = lines.length * 38 + 62 + (showName ? 32 : 0) + (m.reacts ? 26 : 0);
      g.font = FONT(500, 29);
      let w = Math.max(...lines.map((l) => g.measureText(l).width)) + 44;
      if (showName) {
        g.font = FONT(700, 23);
        w = Math.max(w, g.measureText(m.who).width + 44);
      }
      const bw = Math.min(maxW, Math.max(w, 170));
      y -= h;
      const ax = me ? 0 : isGroup ? 54 : 0;
      const x = me ? PW - 24 - bw : 24 + ax;
      g.save();
      const s = 0.82 + 0.18 * m.pop;
      g.globalAlpha = Math.min(1, m.pop * 1.4);
      g.translate(x + (me ? bw : 0), y + h);
      g.scale(s, s);
      g.translate(-(x + (me ? bw : 0)), -(y + h));
      if (isGroup && !me) avatar(g, 46, y + h - 26 - (m.reacts ? 26 : 0), 21, m.who === 'Pak Wahyu' ? 'W' : m.who[0], NAME_COLORS[m.who] ?? '#888');
      rr(g, x, y, bw, h - (m.reacts ? 26 : 0), 26);
      g.fillStyle = me ? '#2f6fe8' : '#ffffff';
      g.shadowColor = 'rgba(30,40,70,0.14)';
      g.shadowBlur = 8;
      g.shadowOffsetY = 2;
      g.fill();
      g.shadowColor = 'transparent';
      let ty = y + 44;
      if (showName) {
        g.fillStyle = NAME_COLORS[m.who] ?? '#555';
        g.font = FONT(700, 23);
        g.textBaseline = 'alphabetic';
        g.fillText(m.who, x + 22, y + 36);
        ty += 32;
      }
      g.fillStyle = me ? '#ffffff' : '#1d2230';
      g.font = FONT(500, 29);
      g.textBaseline = 'alphabetic';
      lines.forEach((l, k) => g.fillText(l, x + 22, ty + k * 38));
      g.font = FONT(500, 19);
      g.fillStyle = me ? 'rgba(255,255,255,0.8)' : '#8a90a0';
      g.textAlign = 'right';
      g.fillText(me ? `${m.time}  ✓✓` : m.time, x + bw - 18, y + h - 16 - (m.reacts ? 26 : 0));
      g.textAlign = 'left';
      if (m.reacts) {
        g.font = FONT(500, 26);
        const rw = g.measureText(m.reacts).width + 24;
        rr(g, x + bw - rw - 10, y + h - 40, rw, 40, 20);
        g.fillStyle = '#ffffff';
        g.shadowColor = 'rgba(30,40,70,0.2)';
        g.shadowBlur = 6;
        g.fill();
        g.shadowColor = 'transparent';
        g.fillStyle = '#1d2230';
        g.fillText(m.reacts, x + bw - rw + 2, y + h - 11);
      }
      g.restore();
      y -= 16;
      if (y < 160) break;
    }
    // header drawn over scrolled messages
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PW, 1);
    // input bar
    g.fillStyle = '#ffffff';
    g.fillRect(0, inputY, PW, inputH);
    rr(g, 20, inputY + 18, PW - 120, 74, 37);
    g.fillStyle = '#f0f2f6';
    g.fill();
    g.font = FONT(500, 27);
    g.textBaseline = 'middle';
    const fieldW = PW - 170;
    if (st.draft) {
      g.fillStyle = '#1d2230';
      const lines = wrap(g, st.draft, fieldW);
      const shown = lines.length > 1 ? lines.slice(-2) : lines;
      if (shown.length === 2) {
        g.font = FONT(500, 24);
        g.fillText(shown[0], 46, inputY + 40);
        g.fillText(shown[1], 46, inputY + 70);
        if (st.caret) g.fillRect(46 + g.measureText(shown[1]).width + 3, inputY + 56, 3, 28);
      } else {
        g.fillText(shown[0], 46, inputY + 55);
        if (st.caret) g.fillRect(46 + g.measureText(shown[0]).width + 3, inputY + 39, 3, 32);
      }
    } else {
      g.fillStyle = '#9aa0ae';
      g.fillText('Ketik pesan', 46, inputY + 55);
      if (st.caret) {
        g.fillStyle = '#2f6fe8';
        g.fillRect(44, inputY + 39, 3, 32);
      }
    }
    // send button (+ glow ring when the thumb hovers)
    const sx = PW - 54;
    const sy = inputY + 55;
    if (st.send > 0) {
      g.strokeStyle = `rgba(47,111,232,${0.55 * st.send})`;
      g.lineWidth = 10;
      g.beginPath();
      g.arc(sx, sy, 37 + 10 * st.send, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = st.draft ? '#2f6fe8' : '#b8c2d6';
    g.beginPath();
    g.arc(sx, sy, 37, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(sx - 14, sy - 15);
    g.lineTo(sx + 18, sy);
    g.lineTo(sx - 14, sy + 15);
    g.lineTo(sx - 8, sy);
    g.closePath();
    g.fill();
    if (st.keyboard) drawKeyboard(g, st.key);
    if (st.dim) {
      g.fillStyle = `rgba(0,0,0,${st.dim})`;
      g.fillRect(0, 0, PW, PHH);
    }
    tex.needsUpdate = true;
  };
  return {tex, draw};
};

/** canvas px on the screen -> phone-local metres (screen 0.068 x 0.144, centred) */
export const pxToLocal = (px: number, py: number): [number, number] => [(px / PW - 0.5) * 0.068, (0.5 - py / PHH) * 0.144];
export const sendPos = (keyboard: boolean): [number, number] => pxToLocal(PW - 54, PHH - (keyboard ? PHH - KB_TOP : 0) - 110 + 55);

/** a glowing word for the void (red-orange or gold), transparent background */
export const glowWordTexture = (text: string, color: string, glow: string) => {
  const c = document.createElement('canvas');
  const g0 = c.getContext('2d')!;
  g0.font = FONT(800, 120);
  const w = Math.ceil(g0.measureText(text).width) + 80;
  c.width = w;
  c.height = 190;
  const g = c.getContext('2d')!;
  g.font = FONT(800, 120);
  g.textBaseline = 'middle';
  g.shadowColor = glow;
  g.shadowBlur = 26;
  g.fillStyle = color;
  g.fillText(text, 40, 98);
  g.shadowBlur = 0;
  g.fillText(text, 40, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {tex, aspect: c.width / c.height};
};

/** a chat bubble texture (used for floating bubbles in the void) */
export const bubble11 = (who: string, text: string, me: boolean) => {
  const c = document.createElement('canvas');
  const g0 = c.getContext('2d')!;
  g0.font = FONT(600, 44);
  const tw = g0.measureText(text).width;
  g0.font = FONT(700, 32);
  const nw = who ? g0.measureText(who).width : 0;
  const w = Math.ceil(Math.max(tw, nw)) + 80;
  const h = who ? 150 : 110;
  c.width = w + 20;
  c.height = h + 20;
  const g = c.getContext('2d')!;
  rr(g, 10, 10, w, h, 44);
  g.fillStyle = me ? '#2f6fe8' : '#ffffff';
  g.fill();
  g.textBaseline = 'middle';
  if (who) {
    g.font = FONT(700, 32);
    g.fillStyle = NAME_COLORS[who] ?? '#555';
    g.fillText(who, 46, 52);
  }
  g.font = FONT(600, 44);
  g.fillStyle = me ? '#ffffff' : '#1d2230';
  g.fillText(text, 46, who ? 106 : 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {tex, aspect: c.width / c.height};
};
