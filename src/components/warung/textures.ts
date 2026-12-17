import * as THREE from 'three';

// Canvas textures. Call only after fonts are loaded (see useFonts).
export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

export const signTexture = () =>
  canvasTex(1600, 400, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 400);
    grad.addColorStop(0, '#c2402a');
    grad.addColorStop(1, '#9b2f1f');
    g.fillStyle = grad;
    g.fillRect(0, 0, 1600, 400);
    g.strokeStyle = '#f3d27a';
    g.lineWidth = 14;
    g.strokeRect(22, 22, 1556, 356);
    g.fillStyle = '#fff6e0';
    g.textAlign = 'center';
    g.font = '800 168px "Inter Display"';
    g.fillText('WARUNG BAROKAH', 800, 225);
    g.fillStyle = '#f3d27a';
    g.font = '600 62px "Inter"';
    g.fillText('Nasi Bungkus  •  Gorengan  •  Kopi', 800, 330);
  });

export const awningTexture = () =>
  canvasTex(512, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f1ece0' : '#2f7a63';
      g.fillRect(i * 64, 0, 64, 64);
    }
  });

const moneyTex = (value: string, base: string, dark: string) =>
  canvasTex(572, 260, (g) => {
    const grad = g.createLinearGradient(0, 0, 572, 260);
    grad.addColorStop(0, base);
    grad.addColorStop(1, dark);
    g.fillStyle = grad;
    g.fillRect(0, 0, 572, 260);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 6;
    g.strokeRect(14, 14, 544, 232);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.ellipse(150, 130, 90, 90, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'right';
    g.font = '800 92px "Inter Display"';
    g.fillText(value, 540, 110);
    g.font = '600 34px "Inter"';
    g.fillText('RIBU RUPIAH', 540, 160);
  });
export const money20Texture = () => moneyTex('20.000', '#5fae7a', '#2f7449');
export const money50Texture = () => moneyTex('50.000', '#4f86c9', '#2b5592');

export const noteTexture = () =>
  canvasTex(400, 300, (g) => {
    g.fillStyle = '#f7f1df';
    g.fillRect(0, 0, 400, 300);
    g.strokeStyle = 'rgba(80,110,170,0.35)';
    g.lineWidth = 3;
    for (let y = 70; y < 300; y += 52) {
      g.beginPath();
      g.moveTo(16, y);
      g.lineTo(384, y);
      g.stroke();
    }
    g.fillStyle = '#23345c';
    g.font = '600 40px "Inter"';
    g.fillText('Jam 7.15', 24, 58);
    g.font = '600 34px "Inter"';
    g.fillText('Bapak peci hitam,', 24, 112);
    g.fillText('baju biru, kumis.', 24, 164);
    g.fillText('Kembalian 20rb', 24, 216);
    g.fillText('ketinggalan.', 24, 268);
  });

export const clockTexture = (hours: number) =>
  canvasTex(256, 256, (g) => {
    g.fillStyle = '#fbf8ef';
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3a3a3a';
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = '#333';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillRect(128 + Math.sin(a) * 96 - 3, 128 - Math.cos(a) * 96 - 8, 6, 16);
    }
    const hand = (ang: number, len: number, w: number) => {
      g.save();
      g.translate(128, 128);
      g.rotate(ang);
      g.fillRect(-w / 2, -len, w, len + 12);
      g.restore();
    };
    const h = hours % 12;
    const m = (hours % 1) * 60;
    hand((h / 12) * Math.PI * 2, 58, 9);
    hand((m / 60) * Math.PI * 2, 88, 6);
    g.beginPath();
    g.arc(128, 128, 9, 0, Math.PI * 2);
    g.fill();
  });

const SACHET = [
  ['#c8312b', '#f6d34a'],
  ['#5a3a22', '#e9c07a'],
  ['#1f6b3a', '#f2f2f2'],
  ['#f2b632', '#9b2a1f'],
  ['#20488f', '#f4f4f4'],
  ['#e8e0cf', '#7a3b22'],
];
export const sachetTexture = (i: number) =>
  canvasTex(64, 96, (g) => {
    const [a, b] = SACHET[i % SACHET.length];
    g.fillStyle = a;
    g.fillRect(0, 0, 64, 96);
    g.fillStyle = b;
    g.fillRect(6, 30, 52, 30);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 0, 64, 8);
    g.fillRect(0, 88, 64, 8);
  });

export const shutterTexture = () =>
  canvasTex(256, 512, (g) => {
    g.fillStyle = '#9aa1a6';
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 16) {
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, y, 256, 3);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, y + 3, 256, 2);
    }
  });

export const tileTexture = () => {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#cbbda4';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(90,70,50,0.25)';
    g.lineWidth = 3;
    for (let i = 0; i <= 256; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 256);
      g.moveTo(0, i);
      g.lineTo(256, i);
      g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

export const asphaltTexture = () => {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = '#5b5a58';
    g.fillRect(0, 0, 512, 512);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 9000; i++) {
      const v = 70 + rnd() * 40;
      g.fillStyle = `rgba(${v},${v},${v - 3},0.5)`;
      g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

// ---------------------------------------------------------------------------
// Cinematic surface textures (procedural, deterministic)
// ---------------------------------------------------------------------------
export const prng = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
export const blotches = (g: CanvasRenderingContext2D, w: number, h: number, n: number, rmin: number, rmax: number, rgb: string, amin: number, amax: number, seed: number) => {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = rmin + r() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const a = amin + r() * (amax - amin);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
};
export const speckle = (g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, amp = 0.06) => {
  const r = prng(seed);
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? '0,0,0' : '255,255,255';
    g.fillStyle = `rgba(${v},${r() * amp})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
};

/** warm painted plaster: mottled, darker grime near the floor (v=0 is the bottom of the map). */
export const plasterTexture = () => {
  const t = canvasTex(1024, 1024, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 1024);
    blotches(g, 1024, 1024, 260, 30, 160, '120,96,70', 0.03, 0.08, 3);
    blotches(g, 1024, 1024, 120, 10, 50, '90,70,50', 0.03, 0.09, 5);
    blotches(g, 1024, 1024, 80, 40, 120, '255,250,240', 0.05, 0.12, 9);
    const grime = g.createLinearGradient(0, 1024, 0, 700);
    grime.addColorStop(0, 'rgba(70,52,36,0.30)');
    grime.addColorStop(1, 'rgba(70,52,36,0)');
    g.fillStyle = grime;
    g.fillRect(0, 0, 1024, 1024);
    // faint cracks
    const r = prng(17);
    g.strokeStyle = 'rgba(80,60,45,0.22)';
    g.lineWidth = 1.2;
    for (let k = 0; k < 7; k++) {
      let x = r() * 1024;
      let y = r() * 1024;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 12; j++) {
        x += (r() - 0.5) * 40;
        y += 10 + r() * 22;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, 1024, 1024, 40000, 21, 0.05);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** wood grain (white-based, tinted by material colour). */
export const woodTexture = (seed = 1, planks = 4) => {
  const t = canvasTex(512, 1024, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 512, 1024);
    const r = prng(seed);
    const pw = 512 / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 0.82 + r() * 0.18;
      g.fillStyle = `rgba(0,0,0,${1 - tone})`;
      g.fillRect(p * pw, 0, pw, 1024);
      for (let k = 0; k < 26; k++) {
        const x0 = p * pw + r() * pw;
        const amp = 2 + r() * 6;
        const fr = 0.004 + r() * 0.01;
        g.strokeStyle = `rgba(60,35,15,${0.06 + r() * 0.14})`;
        g.lineWidth = 0.6 + r() * 1.8;
        g.beginPath();
        for (let y = 0; y <= 1024; y += 16) {
          const x = x0 + Math.sin(y * fr + k) * amp;
          if (y === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(30,18,8,0.45)';
      g.fillRect(p * pw, 0, 2, 1024);
    }
    blotches(g, 512, 1024, 40, 20, 90, '40,25,12', 0.04, 0.1, seed + 5);
    speckle(g, 512, 1024, 12000, seed + 9, 0.05);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** ceramic floor tiles with per-tile variation, grout and wear. */
export const tileTexture2 = () => {
  const t = canvasTex(1024, 1024, (g) => {
    const r = prng(41);
    const n = 4;
    const s = 1024 / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = 196 + r() * 22;
        g.fillStyle = `rgb(${v},${v - 12},${v - 30})`;
        g.fillRect(i * s, j * s, s, s);
        const gr = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s);
        gr.addColorStop(0, 'rgba(255,255,255,0.06)');
        gr.addColorStop(1, 'rgba(0,0,0,0.06)');
        g.fillStyle = gr;
        g.fillRect(i * s, j * s, s, s);
      }
    }
    blotches(g, 1024, 1024, 160, 20, 120, '90,70,50', 0.03, 0.09, 43);
    g.strokeStyle = 'rgba(70,55,40,0.55)';
    g.lineWidth = 5;
    for (let k = 0; k <= n; k++) {
      g.beginPath();
      g.moveTo(k * s, 0);
      g.lineTo(k * s, 1024);
      g.moveTo(0, k * s);
      g.lineTo(1024, k * s);
      g.stroke();
    }
    speckle(g, 1024, 1024, 30000, 47, 0.06);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/** product label for shelf goods: muted base colour, stripes, logo blob and text lines. */
export const productTexture = (base: string, seed: number) =>
  canvasTex(128, 192, (g) => {
    const r = prng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 192);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    const by = 50 + r() * 50;
    g.fillRect(0, by, 128, 34 + r() * 20);
    g.fillStyle = r() < 0.5 ? 'rgba(200,40,30,0.9)' : 'rgba(30,60,140,0.9)';
    g.beginPath();
    g.ellipse(64, by + 22, 30, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let k = 0; k < 4; k++) g.fillRect(20, 150 + k * 9, 60 + r() * 30, 3);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(8, 0, 10, 192);
    const sh = g.createLinearGradient(0, 0, 128, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.2)');
    sh.addColorStop(0.3, 'rgba(0,0,0,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = sh;
    g.fillRect(0, 0, 128, 192);
  });
