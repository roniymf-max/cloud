import * as THREE from 'three';
import type {PhoneState} from '../../scenes/r10/timeline';

// Generic chat app (not any real brand): light UI, blue outgoing bubbles.
export const PHONE_W = 540;
export const PHONE_H = 1144;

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
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
};

const statusBar = (g: CanvasRenderingContext2D, clock: string, light: boolean) => {
  g.fillStyle = light ? '#ffffff' : '#1d2230';
  g.font = '600 26px Inter';
  g.textBaseline = 'middle';
  g.fillText(clock, 36, 40);
  // signal + battery
  for (let i = 0; i < 4; i++) g.fillRect(408 + i * 11, 48 - i * 6, 7, 8 + i * 6);
  rr(g, 462, 28, 44, 22, 5);
  g.lineWidth = 2.5;
  g.strokeStyle = g.fillStyle as string;
  g.stroke();
  g.fillRect(466, 32, 30, 14);
};

export const makePhoneScreen = () => {
  const c = document.createElement('canvas');
  c.width = PHONE_W;
  c.height = PHONE_H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  const draw = (st: PhoneState) => {
    const key = JSON.stringify(st.msgs.map((m) => [m[1], Math.round(m[3] * 20)])) + st.mode + st.draft + st.caret + st.clock;
    if (key === last) return;
    last = key;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, PHONE_W, PHONE_H);
    if (st.mode === 'off') {
      g.fillStyle = '#05070b';
      g.fillRect(0, 0, PHONE_W, PHONE_H);
      tex.needsUpdate = true;
      return;
    }
    if (st.mode === 'lock') {
      const gr = g.createLinearGradient(0, 0, PHONE_W, PHONE_H);
      gr.addColorStop(0, '#2a3f6b');
      gr.addColorStop(0.55, '#6b5a8e');
      gr.addColorStop(1, '#e49a6b');
      g.fillStyle = gr;
      g.fillRect(0, 0, PHONE_W, PHONE_H);
      statusBar(g, '', true);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = '500 30px Inter';
      g.fillText('Rabu, 9 Desember', PHONE_W / 2, 190);
      g.font = '700 150px Inter';
      g.fillText(st.clock, PHONE_W / 2, 310);
      // notification card
      g.textAlign = 'left';
      rr(g, 28, 440, PHONE_W - 56, 210, 30);
      g.fillStyle = 'rgba(255,255,255,0.86)';
      g.fill();
      g.fillStyle = '#4b7bec';
      g.beginPath();
      g.arc(80, 492, 26, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '700 28px Inter';
      g.textAlign = 'center';
      g.fillText('Y', 80, 493);
      g.textAlign = 'left';
      g.fillStyle = '#1d2230';
      g.font = '700 28px Inter';
      g.fillText('Yusuf', 122, 482);
      g.fillStyle = '#6a7080';
      g.font = '500 22px Inter';
      g.fillText('sekarang', 122, 512);
      g.fillStyle = '#1d2230';
      g.font = '500 26px Inter';
      wrap(g, st.msgs[0][1], PHONE_W - 110).slice(0, 3).forEach((l, i) => g.fillText(l, 56, 565 + i * 34));
      tex.needsUpdate = true;
      return;
    }
    // chat
    g.fillStyle = '#e9edf3';
    g.fillRect(0, 0, PHONE_W, PHONE_H);
    // subtle dotted pattern
    g.fillStyle = 'rgba(120,135,160,0.10)';
    for (let y = 150; y < PHONE_H; y += 36) for (let x = (y / 36) % 2 ? 18 : 0; x < PHONE_W; x += 36) g.fillRect(x, y, 4, 4);
    // header
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PHONE_W, 150);
    g.fillStyle = 'rgba(0,0,0,0.06)';
    g.fillRect(0, 150, PHONE_W, 3);
    statusBar(g, st.clock, false);
    g.strokeStyle = '#2d6be4';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(44, 92);
    g.lineTo(28, 108);
    g.lineTo(44, 124);
    g.stroke();
    g.fillStyle = '#4b7bec';
    g.beginPath();
    g.arc(98, 108, 28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '700 28px Inter';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Y', 98, 109);
    g.textAlign = 'left';
    g.fillStyle = '#1d2230';
    g.font = '700 30px Inter';
    g.fillText('Yusuf', 142, 98);
    g.fillStyle = '#3aa76d';
    g.font = '500 21px Inter';
    g.fillText('online', 142, 126);
    // messages, bottom-up above the input bar
    const inputH = 110;
    const maxW = 360;
    g.font = '500 29px Inter';
    const blocks = st.msgs.map(([me, text, time, pop]) => ({me, time, pop, lines: wrap(g, text, maxW - 44)}));
    let y = PHONE_H - inputH - 26;
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i];
      if (b.pop <= 0) continue;
      const h = b.lines.length * 38 + 62;
      const w = Math.min(maxW, Math.max(...b.lines.map((l) => g.measureText(l).width)) + 44, maxW);
      const bw = Math.max(w, 170);
      y -= h;
      const x = b.me ? PHONE_W - 24 - bw : 24;
      g.save();
      const s = 0.85 + 0.15 * b.pop;
      g.globalAlpha = b.pop;
      g.translate(x + (b.me ? bw : 0), y + h);
      g.scale(s, s);
      g.translate(-(x + (b.me ? bw : 0)), -(y + h));
      rr(g, x, y, bw, h, 26);
      g.fillStyle = b.me ? '#2f6fe8' : '#ffffff';
      g.shadowColor = 'rgba(30,40,70,0.14)';
      g.shadowBlur = 8;
      g.shadowOffsetY = 2;
      g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = b.me ? '#ffffff' : '#1d2230';
      g.font = '500 29px Inter';
      g.textBaseline = 'alphabetic';
      b.lines.forEach((l, k) => g.fillText(l, x + 22, y + 44 + k * 38));
      g.font = '500 19px Inter';
      g.fillStyle = b.me ? 'rgba(255,255,255,0.8)' : '#8a90a0';
      const meta = b.me ? `${b.time}  ✓✓` : b.time;
      g.textAlign = 'right';
      g.fillText(meta, x + bw - 18, y + h - 16);
      g.textAlign = 'left';
      g.restore();
      y -= 18;
    }
    // input bar
    g.fillStyle = '#ffffff';
    g.fillRect(0, PHONE_H - inputH, PHONE_W, inputH);
    rr(g, 20, PHONE_H - inputH + 18, PHONE_W - 120, 74, 37);
    g.fillStyle = '#f0f2f6';
    g.fill();
    g.font = '500 27px Inter';
    g.textBaseline = 'middle';
    const fieldW = PHONE_W - 170;
    if (st.draft) {
      // show the tail of the draft (one line, scrolls left), plus caret
      g.fillStyle = '#1d2230';
      const lines = wrap(g, st.draft, fieldW);
      const shown = lines.length > 1 ? lines.slice(-2) : lines;
      if (shown.length === 2) {
        g.font = '500 24px Inter';
        g.fillText(shown[0], 46, PHONE_H - inputH + 40);
        g.fillText(shown[1], 46, PHONE_H - inputH + 70);
        if (st.caret) g.fillRect(46 + g.measureText(shown[1]).width + 3, PHONE_H - inputH + 56, 3, 28);
      } else {
        g.fillText(shown[0], 46, PHONE_H - inputH + 55);
        if (st.caret) g.fillRect(46 + g.measureText(shown[0]).width + 3, PHONE_H - inputH + 39, 3, 32);
      }
    } else {
      g.fillStyle = '#9aa0ae';
      g.fillText('Ketik pesan', 46, PHONE_H - inputH + 55);
      if (st.caret) {
        g.fillStyle = '#2f6fe8';
        g.fillRect(44, PHONE_H - inputH + 39, 3, 32);
      }
    }
    g.fillStyle = st.draft ? '#2f6fe8' : '#b8c2d6';
    g.beginPath();
    g.arc(PHONE_W - 54, PHONE_H - inputH + 55, 37, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(PHONE_W - 68, PHONE_H - inputH + 40);
    g.lineTo(PHONE_W - 36, PHONE_H - inputH + 55);
    g.lineTo(PHONE_W - 68, PHONE_H - inputH + 70);
    g.lineTo(PHONE_W - 62, PHONE_H - inputH + 55);
    g.closePath();
    g.fill();
    tex.needsUpdate = true;
  };
  return {tex, draw};
};

// Office monitor: a spreadsheet window and a taskbar with the clock.
export const makeMonitorScreen = () => {
  const W = 1024;
  const H = 576;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = '';
  const draw = (clock: string, rows: number) => {
    const key = clock + rows;
    if (key === last) return;
    last = key;
    const g = c.getContext('2d')!;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2b4a7a');
    bg.addColorStop(1, '#5a7fb0');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    // window
    g.fillStyle = '#f7f8fa';
    g.fillRect(40, 30, 760, 470);
    g.fillStyle = '#2e7d4f';
    g.fillRect(40, 30, 760, 38);
    g.fillStyle = '#fff';
    g.font = '600 18px Inter';
    g.textBaseline = 'middle';
    g.fillText('Laporan_Kuartal_IV.xlsx', 56, 49);
    g.strokeStyle = '#d5d9e0';
    g.lineWidth = 1;
    for (let r = 0; r <= 16; r++) {
      g.beginPath();
      g.moveTo(40, 96 + r * 25);
      g.lineTo(800, 96 + r * 25);
      g.stroke();
    }
    for (let k = 0; k <= 7; k++) {
      g.beginPath();
      g.moveTo(80 + k * 100, 96);
      g.lineTo(80 + k * 100, 496);
      g.stroke();
    }
    g.fillStyle = '#5a6272';
    g.font = '500 13px Inter';
    for (let r = 0; r < Math.min(rows, 16); r++)
      for (let k = 0; k < 7; k++) g.fillText(k === 0 ? `Item ${r + 1}` : String(((r * 37 + k * 91) % 900) + 100), 88 + k * 100, 109 + r * 25);
    // a second window (mail)
    g.fillStyle = '#ffffff';
    g.fillRect(620, 220, 360, 270);
    g.fillStyle = '#3b6fd8';
    g.fillRect(620, 220, 360, 34);
    g.fillStyle = '#fff';
    g.font = '600 16px Inter';
    g.fillText('Kotak Masuk (12)', 634, 237);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k < 3 ? '#1d2230' : '#7a8090';
      g.fillRect(636, 272 + k * 36, 150 + ((k * 53) % 120), 9);
      g.fillStyle = '#b0b6c2';
      g.fillRect(636, 286 + k * 36, 230 - ((k * 31) % 70), 6);
    }
    // taskbar
    g.fillStyle = 'rgba(16,20,30,0.92)';
    g.fillRect(0, H - 44, W, 44);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = ['#e8eef8', '#3b6fd8', '#2e7d4f', '#e0a030', '#c0392b', '#7a5ad8'][k];
      g.fillRect(24 + k * 46, H - 34, 26, 24);
    }
    g.fillStyle = '#ffffff';
    g.font = '700 26px Inter';
    g.textAlign = 'right';
    g.fillText(clock, W - 22, H - 22);
    g.textAlign = 'left';
    tex.needsUpdate = true;
  };
  return {tex, draw};
};

/** analog wall clock, redrawn when the time changes */
export const makeClockFace = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let last = -1;
  const draw = (hours: number) => {
    const k = Math.round(hours * 3600);
    if (k === last) return;
    last = k;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, 512, 512);
    g.fillStyle = '#fbfaf6';
    g.beginPath();
    g.arc(256, 256, 240, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#22252c';
    g.lineWidth = 22;
    g.stroke();
    g.fillStyle = '#22252c';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      g.save();
      g.translate(256, 256);
      g.rotate(a);
      g.fillRect(big ? -5 : -2, -215, big ? 10 : 4, big ? 34 : 14);
      g.restore();
    }
    g.font = '700 46px Inter';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    [12, 3, 6, 9].forEach((n, i) => {
      const a = (i / 4) * Math.PI * 2;
      g.fillText(String(n), 256 + Math.sin(a) * 150, 256 - Math.cos(a) * 150);
    });
    const hand = (ang: number, len: number, w: number, col: string) => {
      g.save();
      g.translate(256, 256);
      g.rotate(ang);
      g.fillStyle = col;
      g.fillRect(-w / 2, -len, w, len + 26);
      g.restore();
    };
    const h = hours % 12;
    const m = (hours % 1) * 60;
    const sec = (hours * 3600) % 60;
    hand((h / 12) * Math.PI * 2, 120, 16, '#22252c');
    hand((m / 60) * Math.PI * 2, 180, 10, '#22252c');
    hand((sec / 60) * Math.PI * 2, 195, 4, '#d0402a');
    g.fillStyle = '#d0402a';
    g.beginPath();
    g.arc(256, 256, 12, 0, Math.PI * 2);
    g.fill();
    tex.needsUpdate = true;
  };
  return {tex, draw};
};

/** a chat bubble texture for the inner-monologue void */
export const bubbleTexture = (text: string, me: boolean) => {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = '600 44px Inter';
  const w = Math.ceil(g.measureText(text).width) + 80;
  c.width = w + 20;
  c.height = 130;
  const g2 = c.getContext('2d')!;
  rr(g2, 10, 10, w, 100, 46);
  g2.fillStyle = me ? '#2f6fe8' : '#ffffff';
  g2.fill();
  g2.font = '600 44px Inter';
  g2.fillStyle = me ? '#ffffff' : '#1d2230';
  g2.textBaseline = 'middle';
  g2.fillText(text, 50, 62);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {tex, aspect: c.width / c.height};
};

/** CV page with red edit marks that appear line by line (0..1) */
export const makeCvPaper = () => {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 848;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  let last = -1;
  const draw = (edits: number) => {
    const k = Math.round(edits * 40);
    if (k === last) return;
    last = k;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, 600, 848);
    g.fillStyle = '#1d2230';
    g.font = '700 40px Inter';
    g.fillText('Yusuf Pratama', 50, 90);
    g.font = '500 18px Inter';
    g.fillStyle = '#5a6272';
    g.fillText('Curriculum Vitae', 52, 122);
    g.fillStyle = '#2f6fe8';
    g.fillRect(50, 140, 500, 4);
    const sections = ['Ringkasan', 'Pengalaman Kerja', 'Pendidikan', 'Keahlian'];
    let y = 190;
    const lineYs: number[] = [];
    sections.forEach((sname, si) => {
      g.fillStyle = '#1d2230';
      g.font = '700 22px Inter';
      g.fillText(sname, 50, y);
      y += 24;
      for (let l = 0; l < (si === 1 ? 6 : 3); l++) {
        g.fillStyle = '#9aa0ae';
        g.fillRect(50, y, 380 + ((l * 71 + si * 37) % 120), 8);
        lineYs.push(y);
        y += 26;
      }
      y += 26;
    });
    // red pen marks
    g.strokeStyle = '#d0302a';
    g.lineWidth = 4;
    g.lineCap = 'round';
    const n = Math.round(edits * lineYs.length);
    for (let i = 0; i < n; i++) {
      const ly = lineYs[i];
      if (i % 3 === 0) {
        g.beginPath();
        g.moveTo(46, ly + 4);
        g.lineTo(300 + ((i * 53) % 150), ly + 4);
        g.stroke();
        g.beginPath();
        g.moveTo(520, ly - 6);
        g.quadraticCurveTo(540, ly + 4, 522, ly + 14);
        g.stroke();
      } else if (i % 3 === 1) {
        g.beginPath();
        g.ellipse(200 + ((i * 41) % 160), ly + 4, 60, 14, 0, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(30, ly - 4);
        g.lineTo(38, ly + 10);
        g.lineTo(48, ly - 8);
        g.stroke();
      }
    }
    tex.needsUpdate = true;
  };
  return {tex, draw};
};
