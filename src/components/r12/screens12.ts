// Raka's phone: an endless short-video feed (scrolling), drawn on a canvas texture.
import * as THREE from 'three';

const W = 360;
const H = 760;
const CARD = 560;

const FEED = [
  {bg: ['#ff6a8a', '#5a2a8a'], title: 'Tren joget terbaru 💃', likes: '1,2 jt'},
  {bg: ['#2ad2c9', '#1a4a8a'], title: 'Prank paling kocak 😂', likes: '842 rb'},
  {bg: ['#ffb34a', '#8a3a1a'], title: 'Mukbang level 10 🌶️', likes: '2,4 jt'},
  {bg: ['#7a8aff', '#2a1a5a'], title: 'Game rank naik! 🎮', likes: '615 rb'},
  {bg: ['#5adf8a', '#1a5a4a'], title: 'Unboxing gadget 📦', likes: '903 rb'},
  {bg: ['#ff8a4a', '#5a1a3a'], title: 'Drama artis hari ini 😱', likes: '3,1 jt'},
];

export const makeFeed12 = () => {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  /** scroll: in cards (fractional), dim 0..1 */
  const draw = (scroll: number, dim = 0) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const first = Math.floor(scroll);
    const off = (scroll - first) * CARD;
    for (let k = -1; k < 3; k++) {
      const i = first + k;
      const it = FEED[((i % FEED.length) + FEED.length) % FEED.length];
      const y = 40 + k * CARD - off;
      const gr = g.createLinearGradient(0, y, W, y + CARD);
      gr.addColorStop(0, it.bg[0]);
      gr.addColorStop(1, it.bg[1]);
      g.fillStyle = gr;
      g.fillRect(0, y, W, CARD - 6);
      // a person-ish silhouette and sparkles
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.beginPath();
      g.arc(W / 2, y + 220, 60, 0, Math.PI * 2);
      g.fill();
      g.fillRect(W / 2 - 80, y + 290, 160, 200);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.font = '700 26px Inter';
      g.fillText(it.title, 18, y + CARD - 70);
      g.font = '500 20px Inter';
      g.fillText(`♥ ${it.likes}`, W - 120, y + CARD - 130);
      g.fillText('💬 ↗', W - 120, y + CARD - 100);
    }
    // top bar
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, 0, W, 40);
    g.fillStyle = '#fff';
    g.font = '600 18px Inter';
    g.fillText('Untukmu', W / 2 - 34, 27);
    g.fillText('23.48', 12, 27);
    if (dim > 0) {
      g.fillStyle = `rgba(0,0,0,${dim})`;
      g.fillRect(0, 0, W, H);
    }
    tex.needsUpdate = true;
  };
  draw(0);
  return {tex, draw};
};
