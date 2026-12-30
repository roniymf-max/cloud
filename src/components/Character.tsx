import React, {useEffect, useLayoutEffect, useMemo, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {cancelRender, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {FPS} from '../config';
import {toonify} from './toon';
import {softify} from './soft';

export type CharAsset = {scene: THREE.Group; animations: THREE.AnimationClip[]};

const cache = new Map<string, Promise<CharAsset>>();
const loadAsset = (file: string) => {
  if (!cache.has(file)) {
    cache.set(
      file,
      new Promise((resolve, reject) => {
        new GLTFLoader().load(staticFile(file), (g) => resolve({scene: g.scene, animations: g.animations}), undefined, reject);
      })
    );
  }
  return cache.get(file)!;
};

/** Load GLBs in the DOM tree (outside <ThreeCanvas>) so delayRender holds the frame. */
export const useCharacters = <K extends string>(files: Record<K, string>) => {
  const [assets, setAssets] = useState<Record<K, CharAsset> | null>(null);
  const [handle] = useState(() => delayRender('Loading characters'));
  useEffect(() => {
    const keys = Object.keys(files) as K[];
    Promise.all(keys.map((k) => loadAsset(files[k])))
      .then((list) => {
        const out = {} as Record<K, CharAsset>;
        keys.forEach((k, i) => (out[k] = list[i]));
        setAssets(out);
        requestAnimationFrame(() => continueRender(handle));
      })
      .catch((e) => cancelRender(e));
    // files is a literal object per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle]);
  return assets;
};

// ---------------------------------------------------------------------------
// Timelines. All frames are local to the enclosing <Sequence>.
// ---------------------------------------------------------------------------
export type ClipKey = {at: number; clip: string; loop?: boolean; fade?: number};
export type PathKey = {at: number; x: number; z: number; rotY?: number; y?: number; /** reach this key at constant speed (no ease) */ lin?: boolean};
export type FaceKey = {at: number; smile?: number; sad?: number; open?: number};
export type HoldKey = {from: number; to: number; item: PropItem; hand?: 'L' | 'R'};
export type PropItem = 'money50' | 'money20' | 'change' | 'note' | 'bag' | 'plastic' | 'phone' | 'box' | 'pen' | 'book' | 'qalam' | 'sheet' | 'bowl' | 'cbook' | 'folder' | 'folder_open' | 'glass';

/** optional per-prop screen texture (phone), set by the scene */
export const PROP_TEX: {phone?: THREE.Texture; folderPage?: THREE.Texture} = {};

const LOOPING = new Set(['idle', 'walk', 'walk_fast', 'talk', 'arrange', 'worried', 'wave', 'sit_idle', 'sit_type', 'sit_phone', 'sit_phone_still', 'stand_phone', 'stand_phone_still', 'sit_write', 'sit_point', 'sit_talk', 'sit_wait', 'lean_talk', 'run', 'walk_box', 'bed_phone', 'bed_phone_still', 'sit_hunch_phone', 'sit_hunch_still', 'sit_phone_lap', 'clap', 'sit_slump', 'sit_tired', 'stand_read', 'sit_read', 'walk_book', 'run_book', 'hurry_book', 'sit_write_qalam', 'ground_hug', 'ground_hug_sky', 'stand_open', 'kneel_hug_loop', 'kneel_pat', 'child_sad', 'child_hug', 'ask', 'dua', 'sit_dua']);

const smooth = (t: number) => t * t * (3 - 2 * t);

const lerpKeys = <T extends {at: number}>(keys: T[], frame: number, fields: (keyof T)[], defaults: Record<string, number>) => {
  const out: Record<string, number> = {...defaults};
  if (keys.length === 0) return out;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].at <= frame) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.at - a.at;
  const raw = Math.min(1, (frame - a.at) / span);
  const t = span > 0 && frame > a.at ? ((b as {lin?: boolean}).lin ? raw : smooth(raw)) : 0;
  for (const f of fields) {
    const va = (a[f] as unknown as number | undefined) ?? defaults[f as string];
    const vb = (b[f] as unknown as number | undefined) ?? va;
    out[f as string] = frame <= a.at && i === 0 ? va : va + (vb - va) * t;
  }
  return out;
};

/** how the hand closes around each prop: finger curl (0 relaxed .. 1 fist), thumb (flex, across), both hands */
type Grip = {curl: number; thumb: [number, number]; both?: boolean};
const GRIP: Record<PropItem, Grip> = {
  money50: {curl: 0.62, thumb: [0.8, 0.45]}, money20: {curl: 0.62, thumb: [0.8, 0.45]}, change: {curl: 0.7, thumb: [0.8, 0.5]}, note: {curl: 0.6, thumb: [0.8, 0.45]},
  bag: {curl: 0.95, thumb: [0.9, 0.35]}, plastic: {curl: 0.95, thumb: [0.9, 0.35]},
  phone: {curl: 0.55, thumb: [0.45, 0.35], both: true}, box: {curl: 0.5, thumb: [0.35, 0.15], both: true},
  pen: {curl: 0.8, thumb: [0.75, 0.55]}, qalam: {curl: 0.82, thumb: [0.75, 0.55]},
  book: {curl: 0.45, thumb: [0.55, 0.2], both: true}, cbook: {curl: 0.62, thumb: [0.6, 0.3]}, sheet: {curl: 0.42, thumb: [0.6, 0.2], both: true},
  bowl: {curl: 0.32, thumb: [0.25, 0.1]}, folder: {curl: 0.68, thumb: [0.65, 0.3]}, folder_open: {curl: 0.42, thumb: [0.55, 0.2], both: true},
  glass: {curl: 0.72, thumb: [0.55, 0.6]},
};

const MONEY_COLORS: Record<string, string> = {money50: '#3d6fb5', money20: '#4f9a6a', change: '#4f9a6a'};

let PAGE_TEX: THREE.Texture | null = null;
/** a page of Arabic-looking script: wavy ink strokes with dots, a red rubric line */
const pageTexture = () => {
  if (PAGE_TEX) return PAGE_TEX;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const x = c.getContext('2d')!;
  x.fillStyle = '#efe3c4';
  x.fillRect(0, 0, 256, 384);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row < 15; row++) {
    const y = 34 + row * 22;
    x.strokeStyle = row === 0 ? '#9b2f1f' : '#2a1d14';
    x.lineWidth = 2.2;
    let px = 226;
    while (px > 30) {
      const w = 10 + rnd() * 26;
      x.beginPath();
      x.moveTo(px, y);
      x.bezierCurveTo(px - w * 0.3, y - 6 - rnd() * 6, px - w * 0.6, y + 3, px - w, y);
      x.stroke();
      if (rnd() < 0.5) {
        x.fillStyle = x.strokeStyle;
        x.fillRect(px - w * 0.5, y - 10 - rnd() * 3, 2.5, 2.5);
      }
      px -= w + 6 + rnd() * 6;
    }
  }
  x.strokeStyle = '#b08a4a';
  x.lineWidth = 2;
  x.strokeRect(16, 14, 224, 356);
  PAGE_TEX = new THREE.CanvasTexture(c);
  PAGE_TEX.colorSpace = THREE.SRGBColorSpace;
  return PAGE_TEX;
};

const makeProp = (item: PropItem): THREE.Object3D => {
  const g = new THREE.Group();
  if (item === 'money50' || item === 'money20' || item === 'change') {
    const mat = new THREE.MeshStandardMaterial({color: MONEY_COLORS[item], roughness: 0.8, side: THREE.DoubleSide});
    const n = item === 'change' ? 3 : 1;
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.065), mat);
      m.rotation.set(0, k * 0.25, Math.PI / 2);
      m.position.set(0, -0.045 - k * 0.004, k * 0.003);
      g.add(m);
    }
  } else if (item === 'note') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.05), new THREE.MeshStandardMaterial({color: '#f4efe0', side: THREE.DoubleSide}));
    m.rotation.set(0, 0, Math.PI / 2);
    m.position.set(0, -0.04, 0);
    g.add(m);
  } else if (item === 'bag') {
    // two nasi bungkus in a plastic bag
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.1), new THREE.MeshStandardMaterial({color: '#e9e4d6', roughness: 0.4, transparent: true, opacity: 0.92}));
    bag.position.set(0, -0.11, 0);
    g.add(bag);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 16, Math.PI), bag.material);
    handle.position.set(0, -0.04, 0);
    g.add(handle);
  } else if (item === 'plastic') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.08), new THREE.MeshStandardMaterial({color: '#f2f2f2', roughness: 0.35, transparent: true, opacity: 0.85}));
    bag.position.set(0, -0.09, 0);
    g.add(bag);
  }
  if (item === 'phone') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.008, 0.152), new THREE.MeshStandardMaterial({color: '#1b1d22', roughness: 0.35, metalness: 0.4}));
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, 0.144),
      PROP_TEX.phone ? new THREE.MeshBasicMaterial({map: PROP_TEX.phone, toneMapped: false}) : new THREE.MeshStandardMaterial({color: '#0d1420', roughness: 0.15})
    );
    scr.rotation.x = -Math.PI / 2;
    scr.position.y = 0.0042;
    scr.name = 'phone_screen';
    g.add(body, scr);
    // in the palm, screen facing up/back toward the eyes
    g.rotation.set(0.0, 0, Math.PI);
    g.position.set(0.0, -0.07, 0.02);
    g.userData.palmGroup = true;
  } else if (item === 'box') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.3), new THREE.MeshStandardMaterial({color: '#b88b57', roughness: 0.9}));
    box.position.set(0, -0.1, 0.12);
    g.add(box);
  } else if (item === 'book') {
    // an open codex: two page blocks in a shallow V, leather cover, script on the pages
    const cover = new THREE.MeshStandardMaterial({color: '#5a3320', roughness: 0.8});
    const page = new THREE.MeshStandardMaterial({map: pageTexture(), roughness: 0.9});
    const edge = new THREE.MeshStandardMaterial({color: '#e8dcc0', roughness: 0.9});
    for (const sd of [-1, 1]) {
      const half = new THREE.Group();
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.012, 0.19), [edge, edge, page, cover, edge, edge]);
      blk.position.set(sd * 0.066, 0.006, 0);
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.004, 0.196), cover);
      cv.position.set(sd * 0.068, -0.002, 0);
      half.add(blk, cv);
      half.rotation.z = -sd * 0.16;
      g.add(half);
    }
    g.userData.palmGroup = true;
  } else if (item === 'sheet') {
    // a fresh sheet of paper held up in both hands
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.002, 0.38), new THREE.MeshStandardMaterial({color: '#f1e7cf', roughness: 0.95}));
    sh.position.set(0, 0, -0.10);
    g.add(sh);
    g.userData.palmGroup = true;
  } else if (item === 'bowl') {
    // a bowl of white rice carried on the palm
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({color: '#e9e2d2', roughness: 0.35, side: THREE.DoubleSide}));
    const rice = new THREE.Mesh(new THREE.SphereGeometry(0.078, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({color: '#fbf8f0', roughness: 0.9}));
    rice.position.y = -0.004;
    const b = new THREE.Group();
    b.add(bowl, rice);
    b.name = 'bowl_body';
    g.add(b);
  } else if (item === 'cbook') {
    // a closed children's book, bright cover
    const cover = new THREE.MeshStandardMaterial({color: '#2f8a7a', roughness: 0.6});
    const edge = new THREE.MeshStandardMaterial({color: '#f1e8d4', roughness: 0.9});
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.022, 0.22), [edge, cover, cover, cover, edge, edge]);
    bk.name = 'cbook_body';
    g.add(bk);
  } else if (item === 'folder') {
    // a closed job-application folder (brown card) with papers inside, carried in one hand
    const card = new THREE.MeshStandardMaterial({color: '#a8763c', roughness: 0.85});
    const edge = new THREE.MeshStandardMaterial({color: '#f2ede0', roughness: 0.9});
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.016, 0.33), [edge, card, card, card, edge, edge]);
    bk.name = 'folder_body';
    g.add(bk);
  } else if (item === 'folder_open') {
    // the folder opened in both hands: the left flap is the brown card, the right shows the vacancy list
    const card = new THREE.MeshStandardMaterial({color: '#a8763c', roughness: 0.85});
    const page = PROP_TEX.folderPage ? new THREE.MeshStandardMaterial({map: PROP_TEX.folderPage, roughness: 0.9}) : new THREE.MeshStandardMaterial({color: '#f2ede0'});
    const plain = new THREE.MeshStandardMaterial({color: '#f2ede0', roughness: 0.9});
    for (const sd of [-1, 1]) {
      const half = new THREE.Group();
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.27), sd > 0 ? [plain, plain, page, card, plain, plain] : [card, card, card, card, card, card]);
      blk.position.set(sd * 0.102, 0.003, 0);
      half.add(blk);
      half.rotation.z = -sd * 0.12;
      g.add(half);
    }
    g.userData.palmGroup = true;
  } else if (item === 'glass') {
    // a glass of tea
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.12, 14), new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.45}));
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.029, 0.09, 14), new THREE.MeshStandardMaterial({color: '#8a3a12', roughness: 0.2}));
    gl.position.set(0, -0.06, 0.04);
    tea.position.set(0, -0.07, 0.04);
    g.add(gl, tea);
  } else if (item === 'qalam') {
    // a reed stick (a lot / a reed pen) lying across the palm; placed at runtime, along its local y
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.2, 8), new THREE.MeshStandardMaterial({color: '#a07a4a', roughness: 0.7}));
    g.add(pen);
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.035, 8), new THREE.MeshStandardMaterial({color: '#4a1e14', roughness: 0.6}));
    mark.position.set(0, 0.085, 0);
    g.add(mark);
  } else if (item === 'pen') {
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 8), new THREE.MeshStandardMaterial({color: '#1f3f8a', roughness: 0.4}));
    pen.position.set(0, -0.08, 0.02);
    pen.rotation.x = 0.5;
    g.add(pen);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
};

type Props = {
  asset: CharAsset | null;
  clips: ClipKey[];
  path: PathKey[];
  face?: FaceKey[];
  holds?: HoldKey[];
  /** frame ranges where the mouth flaps (speech) */
  speech?: [number, number][];
  /** offset so blinks differ between characters */
  blinkSeed?: number;
  visible?: boolean;
  /** screen texture for this character's phone (overrides PROP_TEX.phone) */
  phoneTex?: THREE.Texture;
  /** 'toon' (cel + outline, default) or 'soft' (feature-animation PBR look) */
  shading?: 'toon' | 'soft' | 'real';
  /** per-frame tweak after the pose is applied (extra bone rotations, etc.) */
  onPose?: (root: THREE.Object3D, frame: number) => void;
};

export const Character: React.FC<Props> = ({asset, clips, path, face = [], holds = [], speech = [], blinkSeed = 0, visible = true, phoneTex, shading = 'toon', onPose}) => {
  const frame = useCurrentFrame();

  const inst = useMemo(() => {
    if (!asset) return null;
    const root = cloneSkinned(asset.scene) as THREE.Group;
    const faceMeshes: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        if (m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length) faceMeshes.push(m);
      }
    });
    if (shading === 'soft' || shading === 'real') softify(root, shading === 'real');
    else toonify(root);
    const hands: Record<'L' | 'R', THREE.Object3D | undefined> = {
      L: root.getObjectByName('Hand_L'),
      R: root.getObjectByName('Hand_R'),
    };
    const propObjs = new Map<string, THREE.Object3D>();
    for (const h of holds) {
      const key = `${h.item}-${h.hand ?? 'R'}-${h.from}`;
      const p = makeProp(h.item);
      p.visible = false;
      hands[h.hand ?? 'R']?.add(p);
      propObjs.set(key, p);
    }
    const life = (['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Shoulder_L', 'Shoulder_R', 'UpperArm_L', 'UpperArm_R', 'Forearm_L', 'Forearm_R', 'Hand_L', 'Hand_R'] as const).map((n) => root.getObjectByName(n));
    // finger bones with their rest rotation, for the grip
    const fingers: Record<'L' | 'R', {o: THREE.Object3D; rest: THREE.Quaternion; f: string; j: number}[]> = {L: [], R: []};
    for (const side of ['L', 'R'] as const)
      for (const fn of 'IMRPT')
        for (let j = 1; j <= 3; j++) {
          const o = root.getObjectByName(`Hand${fn}${j}_${side}`);
          if (o) fingers[side].push({o, rest: o.quaternion.clone(), f: fn, j});
        }
    return {root, mixer: new THREE.AnimationMixer(root), faceMeshes, propObjs, hands, head: root.getObjectByName('Head'), chest: root.getObjectByName('Chest'), life, fingers};
    // holds are static per scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset]);

  if (!asset || !inst) return null;

  // ---- body clips with smoothstep crossfade ----
  const mixer = inst.mixer;
  mixer.stopAllAction();
  let cur = 0;
  while (cur < clips.length - 1 && clips[cur + 1].at <= frame) cur++;
  const apply = (k: ClipKey, weight: number) => {
    const clip = asset.animations.find((a) => a.name === k.clip);
    if (!clip || weight <= 0) return;
    const action = mixer.clipAction(clip);
    action.enabled = true;
    action.setEffectiveTimeScale(1);
    action.setEffectiveWeight(weight);
    action.play();
    const t = Math.max(0, (frame - k.at) / FPS);
    const loop = k.loop ?? LOOPING.has(k.clip);
    action.time = loop ? t % clip.duration : Math.min(t, clip.duration - 1e-4);
  };
  const k = clips[cur];
  const fade = k.fade ?? 12;
  const rawInto = fade > 0 ? Math.min(1, Math.max(0, (frame - k.at) / fade)) : 1;
  const into = smooth(rawInto);
  if (cur > 0 && into < 1) {
    apply(clips[cur - 1], 1 - into);
    apply(k, into);
  } else {
    apply(k, 1);
  }
  mixer.update(0);

  // gaze: when the head and neck bow, the eyes look down with them (upper lids lower)
  let gazeDown = 0;
  {
    const [, , chest0, neck0, head0] = inst.life;
    const ex = (o: THREE.Object3D | undefined) => (o ? new THREE.Euler().setFromQuaternion(o.quaternion).x : 0);
    gazeDown = Math.min(1, Math.max(0, (ex(neck0) + ex(head0) + 0.5 * ex(chest0) - 0.06) / 0.26));
  }

  // ---- supple secondary motion: breathing, shoulder/forearm/wrist follow-through, and natural walk hip sway ----
  {
    const t = frame / FPS + blinkSeed * 1.37;
    const breath = Math.sin((t / 3.6) * Math.PI * 2);
    const breathLag = Math.sin(((t - 0.24) / 3.6) * Math.PI * 2);
    const n1 = Math.sin(t * 0.73) * 0.6 + Math.sin(t * 1.31 + 1.2) * 0.4;
    const n2 = Math.sin(t * 0.57 + 2.1) * 0.6 + Math.sin(t * 1.07 + 0.4) * 0.4;
    const n1Lag = Math.sin((t - 0.18) * 0.73) * 0.6 + Math.sin((t - 0.18) * 1.31 + 1.2) * 0.4;
    const [hips, spine, chest, neck, head, shL, shR, uaL, uaR, faL, faR, hL, hR] = inst.life;
    const add = (o: THREE.Object3D | undefined, x: number, y: number, z: number) => {
      if (!o) return;
      o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
    };
    const isWalk = k.clip.startsWith('walk') || k.clip.startsWith('run') || k.clip === 'hurry_book';
    if (isWalk) {
      // Natural stride pelvis sway + counter-rotating upper torso + stabilized head
      const stride = Math.sin(t * Math.PI * 2 * 0.92);
      const strideCos = Math.cos(t * Math.PI * 2 * 0.92);
      add(hips, 0.015 * strideCos, 0.055 * stride, 0.028 * stride);
      add(spine, 0.008 * breath, -0.032 * stride, -0.016 * stride);
      add(chest, 0.014 * breath, -0.026 * stride, -0.010 * stride);
      add(neck, -0.006 * breath, 0.015 * stride, 0.0);
      add(head, 0.008 * n2, 0.022 * n1, 0.008 * n2);
      add(shL, 0.0, 0.0, 0.016 * breath + 0.018 * stride);
      add(shR, 0.0, 0.0, -0.016 * breath + 0.018 * stride);
      add(faL, 0.025 * strideCos, 0.0, 0.0);
      add(faR, -0.025 * strideCos, 0.0, 0.0);
      add(hL, 0.028 * Math.sin(t * Math.PI * 2 * 0.92 - 0.35), 0.0, 0.015 * n1Lag);
      add(hR, -0.028 * Math.sin(t * Math.PI * 2 * 0.92 - 0.35), 0.0, -0.015 * n1Lag);
    } else {
      add(spine, 0.008 * breath, 0.015 * n2, 0.010 * n1);
      add(chest, 0.018 * breath, 0.006 * n1, 0.0);
      add(neck, -0.008 * breath, 0.024 * n1, 0.006 * n2);
      add(head, 0.016 * n2, 0.042 * n1, 0.016 * n2);
      add(shL, 0.0, 0.0, 0.014 * breath);
      add(shR, 0.0, 0.0, -0.014 * breath);
      add(uaL, 0.008 * breathLag, 0.0, 0.014 * breathLag);
      add(uaR, 0.008 * breathLag, 0.0, -0.014 * breathLag);
      // Delayed forearm & soft wrist follow-through for fluid, un-stiff arms
      add(faL, 0.014 * breathLag + 0.012 * n1Lag, 0.0, 0.008 * n2);
      add(faR, 0.014 * breathLag - 0.012 * n1Lag, 0.0, -0.008 * n2);
      add(hL, 0.022 * n1Lag, 0.012 * n2, 0.016 * breathLag);
      add(hR, -0.022 * n1Lag, -0.012 * n2, -0.016 * breathLag);
    }
  }

  // ---- grip & natural relaxed finger curl (eliminates stiff splayed hands even when empty) ----
  const isDua = k.clip.includes('dua');
  for (const side of (getInputProps() as {nogrip?: boolean}).nogrip ? [] : (['L', 'R'] as const)) {
    let target: Grip | null = null;
    let w = 0;
    for (const h of holds) {
      const g = GRIP[h.item];
      const mine = (h.hand ?? 'R') === side || g.both;
      if (!mine) continue;
      const kw = Math.min(smooth(Math.min(1, Math.max(0, (frame - h.from + 5) / 8))), smooth(Math.min(1, Math.max(0, (h.to + 5 - frame) / 8))));
      if (kw > w) {
        w = kw;
        target = g;
      }
    }
    const sg = side === 'L' ? -1 : 1;
    const AMT = [0.85, 1.05, 0.75];
    // Natural cascade curl when hand is empty (slightly gentler during open-palm dua)
    const restBase = isDua ? 0.14 : 0.30;
    const cascade: Record<string, number> = {I: 0.72, M: 0.92, R: 1.12, P: 1.28, T: 0.45};
    for (const b of inst.fingers[side]) {
      const d = b.rest.clone().invert().multiply(b.o.quaternion);
      const e = new THREE.Euler().setFromQuaternion(d, 'XYZ');
      const ex = e.x;
      let want: number;
      if (target && w > 0) {
        if (b.f === 'T') {
          if (b.j === 1) continue;
          want = target.thumb[0] * [0.5, 0.7, 0.6][b.j - 1];
        } else want = target.curl * AMT[b.j - 1] * (b.f === 'P' ? 1.08 : b.f === 'I' ? 0.92 : 1);
        want *= 1 + 0.04 * Math.sin(frame / 11 + b.j + (b.f.charCodeAt(0) % 7));
        const curCurl = sg * e.z;
        const z = sg * (curCurl + (Math.max(curCurl, want) - curCurl) * w);
        d.setFromEuler(new THREE.Euler(ex, e.y, z, 'XYZ'));
        b.o.quaternion.copy(b.rest).multiply(d);
      } else {
        if (b.f === 'T' && b.j === 1) continue;
        const wave = 1 + 0.10 * Math.sin(frame / 18 + b.j * 0.7 + (b.f.charCodeAt(0) % 5));
        want = restBase * (cascade[b.f] ?? 1.0) * AMT[b.j - 1] * wave;
        const curCurl = sg * e.z;
        const z = sg * Math.max(curCurl, want);
        d.setFromEuler(new THREE.Euler(ex, e.y, z, 'XYZ'));
        b.o.quaternion.copy(b.rest).multiply(d);
      }
    }
  }

  // ---- position along path ----
  const pos = lerpKeys(path, frame, ['x', 'z', 'rotY', 'y'], {x: 0, z: 0, rotY: 0, y: 0});

  // ---- face ----
  if (inst.faceMeshes.length) {
    const f = lerpKeys(face, frame, ['smile', 'sad', 'open'], {smile: 0, sad: 0, open: 0});
    // speech: deterministic mouth flap
    let talk = 0;
    for (const [a, b] of speech) {
      if (frame >= a && frame <= b) {
        const t = (frame - a) / FPS;
        talk = 0.25 + 0.55 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 4.3 + 1));
      }
    }
    // blink every ~3.4 s, lasting 5 frames
    const period = Math.round(3.4 * FPS);
    const ph = (frame + blinkSeed * 37) % period;
    const blink = ph < 5 ? Math.sin((ph / 5) * Math.PI) : 0;
    const vals: Record<string, number> = {smile: f.smile, sad: f.sad, open: Math.max(f.open, talk), blink, down: gazeDown * (1 - blink)};
    for (const m of inst.faceMeshes) {
      const d = m.morphTargetDictionary!;
      const inf = m.morphTargetInfluences!;
      for (const [name, v] of Object.entries(vals)) if (name in d) inf[d[name]] = v;
    }
  }

  // ---- held props ----
  inst.root.position.set(pos.x, pos.y, pos.z);
  inst.root.rotation.set(0, pos.rotY, 0);
  inst.propObjs.forEach((obj, key) => {
    const [item, hand, from] = key.split('-');
    const h = holds.find((x) => x.item === item && (x.hand ?? 'R') === hand && String(x.from) === from);
    obj.visible = !!h && frame >= h.from && frame <= h.to;
    if (item === 'bowl' && obj.visible && inst.hands[hand as 'L' | 'R']) {
      // a bowl stays upright, resting on the palm (whatever the wrist does)
      inst.root.updateMatrixWorld(true);
      const side = hand as 'L' | 'R';
      const w = new THREE.Vector3().setFromMatrixPosition(inst.hands[side]!.matrixWorld);
      const k = inst.root.getObjectByName(`HandM1_${side}`);
      const palm = k ? w.lerp(new THREE.Vector3().setFromMatrixPosition(k.matrixWorld), 0.6) : w;
      const m = new THREE.Matrix4().makeRotationY(pos.rotY).setPosition(palm.add(new THREE.Vector3(0, 0.075, 0)));
      const local = new THREE.Matrix4().copy(obj.parent!.matrixWorld).invert().multiply(m);
      local.decompose(obj.position, obj.quaternion, obj.scale);
    }
    if (item === 'folder' && obj.visible && inst.hands[hand as 'L' | 'R']) {
      // held by its edge in the curled fingers; the folder hangs on from the fist (not through the wrist)
      inst.root.updateMatrixWorld(true);
      const side = hand as 'L' | 'R';
      const wp = (n: string) => {
        const o = inst.root.getObjectByName(`${n}_${side}`);
        return o ? new THREE.Vector3().setFromMatrixPosition(o.matrixWorld) : null;
      };
      const m1 = wp('HandM1'), m2 = wp('HandM2'), i1 = wp('HandI1'), p1 = wp('HandP1'), w0 = wp('Hand');
      if (m1 && m2 && i1 && p1 && w0) {
        const Fd = m1.clone().sub(w0).normalize();
        const A = i1.clone().sub(p1).normalize();
        const N = new THREE.Vector3().crossVectors(A, Fd).normalize();
        const X = A.clone();
        const Z = Fd.clone().sub(X.clone().multiplyScalar(Fd.dot(X))).normalize();
        const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
        const c = m1.clone().lerp(m2, 0.5).addScaledVector(Z, 0.165 - 0.04).addScaledVector(A, 0.02);
        // keep the card on the palm side of the knuckles (the curled fingers close over its edge)
        const curl = m2.clone().sub(m1).normalize();
        c.addScaledVector(N, Math.sign(curl.dot(N) || 1) * 0.008);
        const mm = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(c);
        const local = new THREE.Matrix4().copy(obj.parent!.matrixWorld).invert().multiply(mm);
        local.decompose(obj.position, obj.quaternion, obj.scale);
      }
    }
    if (item === 'qalam' && obj.visible && inst.hands[hand as 'L' | 'R']) {
      // across the palm, under the curled fingers, sticking out on both sides of the fist
      inst.root.updateMatrixWorld(true);
      const side = hand as 'L' | 'R';
      const wp = (n: string) => {
        const o = inst.root.getObjectByName(`${n}_${side}`);
        return o ? new THREE.Vector3().setFromMatrixPosition(o.matrixWorld) : null;
      };
      const m1 = wp('HandM1'), m2 = wp('HandM2'), i1 = wp('HandI1'), p1 = wp('HandP1'), w0 = wp('Hand');
      if (m1 && m2 && i1 && p1 && w0) {
        const c = m1.clone().lerp(m2, 0.45);
        // a little toward the palm (the side the fingers curl to)
        const curlDir = m2.clone().sub(m1).normalize().sub(m1.clone().sub(w0).normalize()).normalize();
        if (Number.isFinite(curlDir.x)) c.addScaledVector(curlDir, 0.012);
        const Y = i1.clone().sub(p1).normalize();
        const Xa = m1.clone().sub(w0).normalize();
        const Z = new THREE.Vector3().crossVectors(Xa, Y).normalize();
        const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
        c.addScaledVector(Y, 0.035);
        const mm = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(c);
        const local = new THREE.Matrix4().copy(obj.parent!.matrixWorld).invert().multiply(mm);
        local.decompose(obj.position, obj.quaternion, obj.scale);
      }
    }
    if (item === 'box' && obj.visible && inst.hands.L && inst.hands.R) {
      // held by its sides between the palms: the crate fits the hands exactly, so it neither floats nor cuts through them
      inst.root.updateMatrixWorld(true);
      const palmAt = (side: 'L' | 'R') => {
        const w = new THREE.Vector3().setFromMatrixPosition(inst.hands[side]!.matrixWorld);
        const k = inst.root.getObjectByName(`HandM1_${side}`);
        return k ? w.lerp(new THREE.Vector3().setFromMatrixPosition(k.matrixWorld), 0.55) : w;
      };
      const hl = palmAt('L'), hr = palmAt('R');
      const c = hl.clone().add(hr).multiplyScalar(0.5);
      const across = hr.clone().sub(hl);
      across.y = 0;
      const width = Math.max(0.26, Math.min(0.52, across.length() - 0.045));
      const yaw = Math.atan2(-across.z, across.x) + (across.x < 0 ? Math.PI : 0);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Number.isFinite(yaw) ? yaw : pos.rotY, 0, 'YXZ'));
      // the crate's mesh is its first child: centre it between the palms, a touch above them (fingers under the edge)
      const child = obj.children[0] as THREE.Mesh | undefined;
      if (child) {
        child.position.set(0, 0, 0);
        child.scale.set(width / 0.4, 1, 1);
      }
      c.y += 0.04;
      const m = new THREE.Matrix4().compose(c, q, new THREE.Vector3(1, 1, 1));
      const local = new THREE.Matrix4().copy(obj.parent!.matrixWorld).invert().multiply(m);
      local.decompose(obj.position, obj.quaternion, obj.scale);
    }
    if ((item === 'phone' || item === 'book' || item === 'sheet' || item === 'folder_open') && obj.visible && inst.hands.L && inst.hands.R && inst.head) {
      // two-handed hold: put the phone between the palms, screen turned to the eyes
      inst.root.updateMatrixWorld(true);
      // palm centres (wrist .. middle-finger knuckle), so the phone rests on the palms, not the wrists
      const palm = (side: 'L' | 'R') => {
        const w = new THREE.Vector3().setFromMatrixPosition(inst.hands[side]!.matrixWorld);
        const k = inst.root.getObjectByName(`HandM1_${side}`);
        return k ? w.lerp(new THREE.Vector3().setFromMatrixPosition(k.matrixWorld), 0.8) : w;
      };
      const hl = palm('L');
      const hr = palm('R');
      if (hl.distanceTo(hr) < 0.4) {
        const fwd = new THREE.Vector3(Math.sin(pos.rotY), 0, Math.cos(pos.rotY));
        const head = new THREE.Vector3().setFromMatrixPosition(inst.head.matrixWorld);
        const eye = head.clone().add(new THREE.Vector3(0, 0.075, 0)).addScaledVector(fwd, 0.085);
        const mid = hl.clone().add(hr).multiplyScalar(0.5);
        const toEye = eye.clone().sub(mid).normalize();
        const p0 = item === 'book' || item === 'sheet' || item === 'folder_open' ? mid.addScaledVector(toEye, 0.03).add(new THREE.Vector3(0, 0.02, 0)) : mid.addScaledVector(toEye, 0.022).add(new THREE.Vector3(0, 0.010, 0));
        const Y = eye.clone().sub(p0).normalize();
        const up = new THREE.Vector3(0, 1, 0);
        const mZ = up.clone().addScaledVector(Y, -up.dot(Y)).normalize(); // screen top
        const Z = mZ.clone().negate();
        const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
        const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(p0);
        const local = new THREE.Matrix4().copy(obj.parent!.matrixWorld).invert().multiply(m);
        local.decompose(obj.position, obj.quaternion, obj.scale);
        obj.rotation.setFromQuaternion(obj.quaternion);
      }
    }
    if (phoneTex && item === 'phone') {
      const scr = obj.getObjectByName('phone_screen') as THREE.Mesh | undefined;
      if (scr && (scr.material as THREE.MeshBasicMaterial).map !== phoneTex) scr.material = new THREE.MeshBasicMaterial({map: phoneTex, toneMapped: false, color: '#a4a7ad'});
    }
  });

  // ---- Layered Micro-Acting Engine (non-periodic human life, head-lead anticipation & breathing) ----
  {
    const tSec = frame / FPS;
    const ph = blinkSeed * 1.73;
    const addBone = (name: string, rx: number, ry: number, rz: number) => {
      const o = inst.root.getObjectByName(name);
      if (o) o.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)));
    };
    // 1. Non-periodic organic breathing + subtle torso micro-drift (3 incommensurate frequencies)
    const breath = Math.sin(tSec * 1.35 + ph) * 0.65 + Math.sin(tSec * 0.58 + ph * 1.4) * 0.35;
    const driftY = Math.sin(tSec * 0.41 + ph) * 0.55 + Math.sin(tSec * 0.73 + ph * 0.7) * 0.45;
    const driftZ = Math.sin(tSec * 0.31 + ph * 1.9) * 0.6 + Math.cos(tSec * 0.67 + ph) * 0.4;
    addBone('Spine', 0.012 * breath, 0.018 * driftY, 0.012 * driftZ);
    addBone('Chest', 0.018 * breath, 0.014 * driftY, -0.008 * driftZ);

    // 2. Head-turn anticipation (head & neck look ahead 10 frames before hips finish turning!)
    const posAhead = lerpKeys(path, frame + 10, ['rotY'], {rotY: pos.rotY});
    let dYaw = posAhead.rotY - pos.rotY;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const leadYaw = Math.max(-0.28, Math.min(0.28, dYaw * 0.65));
    const microHeadY = 0.032 * Math.sin(tSec * 0.52 + ph * 2.1) + 0.018 * Math.sin(tSec * 1.13 + ph);
    const microHeadX = -0.014 * breath + 0.012 * Math.cos(tSec * 0.39 + ph);
    addBone('Neck', microHeadX * 0.45, leadYaw * 0.42 + microHeadY * 0.45, 0.008 * driftZ);
    addBone('Head', microHeadX * 0.55, leadYaw * 0.58 + microHeadY * 0.55, 0.014 * Math.sin(tSec * 0.47 + ph * 1.2));

    // 3. Subtle asymmetric arm & wrist relaxation so limbs never freeze identically
    addBone('UpperArm_L', 0.012 * breath, 0, 0.010 * breath);
    addBone('UpperArm_R', 0.010 * Math.sin(tSec * 1.35 + ph + 0.4), 0, -0.008 * breath);
    addBone('LowerArm_L', 0.018 * Math.sin(tSec * 0.85 + ph), 0, 0);
    addBone('LowerArm_R', 0.016 * Math.cos(tSec * 0.79 + ph), 0, 0);
    addBone('Hand_L', 0.025 * Math.sin(tSec * 0.92 + ph - 0.6), 0, 0.015 * driftZ);
    addBone('Hand_R', -0.022 * Math.cos(tSec * 0.88 + ph - 0.4), 0, -0.015 * driftZ);
  }

  if (onPose) {
    inst.root.updateMatrixWorld(true);
    onPose(inst.root, frame);
  }

  return <primitive object={inst.root} position={[pos.x, pos.y, pos.z]} rotation={[0, pos.rotY, 0]} visible={visible} />;
};

/**
 * Remotion's ThreeCanvas only redraws when the frame number changes. Content that mounts later
 * (after assets load) must force one draw; this holds the render until it has happened.
 */
export const DrawOnMount: React.FC = () => {
  const advance = useThree((st) => st.advance);
  const [handle] = useState(() => delayRender('Draw newly mounted 3D content'));
  useLayoutEffect(() => {
    advance(performance.now());
    requestAnimationFrame(() => {
      advance(performance.now());
      continueRender(handle);
    });
  }, [advance, handle]);
  return null;
};
