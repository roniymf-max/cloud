import React, {useEffect, useMemo, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {FPS} from '../config';

export type ClipName = 'idle' | 'walk' | 'pray';

export type HumanoidAsset = {scene: THREE.Group; animations: THREE.AnimationClip[]};

// One load per file, shared by every caller in the same tab.
const cache = new Map<string, Promise<HumanoidAsset>>();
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

/**
 * Call this in the DOM tree (outside <ThreeCanvas>): delayRender only holds the frame there.
 * Pass the result to <Humanoid asset={...} />.
 */
export const useHumanoidAsset = (file = 'models/humanoid.glb') => {
  const [asset, setAsset] = useState<HumanoidAsset | null>(null);
  const [handle] = useState(() => delayRender(`Loading ${file}`));
  useEffect(() => {
    loadAsset(file)
      .then((a) => {
        setAsset(a);
        continueRender(handle);
      })
      .catch((err) => cancelRender(err));
  }, [file, handle]);
  return asset;
};

type Props = {
  asset: HumanoidAsset | null;
  clip: ClipName;
  /** frame (in the current Sequence) at which this clip starts */
  startFrame?: number;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
};

export const Humanoid: React.FC<Props> = ({asset, clip, startFrame = 0, position = [0, 0, 0], rotationY = Math.PI, scale = 1}) => {
  const frame = useCurrentFrame();

  // Each instance gets its own skeleton so several characters can share one GLB.
  const instance = useMemo(() => {
    if (!asset) return null;
    const root = cloneSkinned(asset.scene) as THREE.Group;
    return {root, mixer: new THREE.AnimationMixer(root)};
  }, [asset]);

  if (!asset || !instance) return null;

  const clipObj = asset.animations.find((a) => a.name === clip);
  if (clipObj) {
    instance.mixer.stopAllAction();
    instance.mixer.clipAction(clipObj).reset().play();
    // Deterministic seek: same pose for the same frame, every render.
    instance.mixer.setTime(Math.max(0, (frame - startFrame) / FPS));
  }

  return <primitive object={instance.root} position={position} rotation={[0, rotationY, 0]} scale={scale} />;
};
