// Real model assets imported from the original project
// (poxiao-12138/dafeiyu-room, MIT) and its Polyfork furniture library
// (CC BY 4.0). The character/pet GLBs are the author's own files,
// re-encoded locally: unused animation clips trimmed, embedded PNG
// textures downscaled and re-encoded as WebP (Dafeiyu 25.4MB → 2.3MB,
// baize 16.7MB → 1.5MB, fish-bowl 22.1MB → 1.5MB). Loading is lazy:
// pets and Polyfork furniture are only fetched when first needed.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import dafeiyuUrl from "../assets/models/dafeiyu.glb";
import baizeUrl from "../assets/models/baize.glb";
import fishBowlUrl from "../assets/models/fish-bowl.glb";
import pfBedUrl from "../assets/pf/bed.glb";
import pfArmchairUrl from "../assets/pf/armchair.glb";
import pfRoundtableUrl from "../assets/pf/roundtable.glb";
import pfDiningtableUrl from "../assets/pf/diningtable.glb";
import pfFloorlampUrl from "../assets/pf/floorlamp.glb";
import pfPlantbigUrl from "../assets/pf/plantbig.glb";
import pfPlantsmallUrl from "../assets/pf/plantsmall.glb";
import pfStorageboxUrl from "../assets/pf/storagebox.glb";
import thumbBed from "../assets/thumbs/bed.webp";
import thumbArmchair from "../assets/thumbs/armchair.webp";
import thumbRoundtable from "../assets/thumbs/roundtable.webp";
import thumbDiningtable from "../assets/thumbs/diningtable.webp";
import thumbFloorlamp from "../assets/thumbs/floorlamp.webp";
import thumbPlantbig from "../assets/thumbs/plantbig.webp";
import thumbPlantsmall from "../assets/thumbs/plantsmall.webp";
import thumbStoragebox from "../assets/thumbs/storagebox.webp";

/* ------------------------- animated model rigs ------------------------- */

export interface AnimatedRig {
  /** Attach this to the mover group; the model inside is height-normalised
      with its feet at y=0 and its centre over the origin. */
  group: THREE.Group;
  /** Crossfade to a clip by its glTF name. No-op if already playing. */
  play(name: string, fade?: number): void;
  /** Freeze/unfreeze the mixer (used for the sleeping pose). */
  setFrozen(frozen: boolean): void;
  /** Playback speed of the current clip (1 = authored speed). */
  setTimeScale(scale: number): void;
  update(dt: number): void;
  has(name: string): boolean;
}

/** The scene carries a faint room environment for believable ambient
    light; imported models default to full env response, which washes
    them out, so pull them back to match the procedural cast. */
function tuneEnv(mesh: THREE.Mesh): void {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    if (m instanceof THREE.MeshStandardMaterial) m.envMapIntensity = 0.5;
  }
}

const loader = new GLTFLoader();

function normalizeHeight(obj: THREE.Object3D, targetHeight: number): THREE.Group {
  const wrap = new THREE.Group();
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const scale = size.y > 0 ? targetHeight / size.y : 1;
  obj.scale.setScalar(scale);
  const box2 = new THREE.Box3().setFromObject(obj);
  const center = box2.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box2.min.y;
  wrap.add(obj);
  return wrap;
}

async function loadAnimated(url: string, targetHeight: number): Promise<AnimatedRig> {
  const gltf = await loader.loadAsync(url);
  const scene = gltf.scene;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      tuneEnv(o);
    }
  });
  const group = normalizeHeight(scene, targetHeight);
  const mixer = new THREE.AnimationMixer(scene);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    actions.set(clip.name, mixer.clipAction(clip));
  }
  let current: THREE.AnimationAction | null = null;
  let currentName: string | null = null;
  let frozen = false;
  return {
    group,
    has: (name) => actions.has(name),
    play(name, fade = 0.25) {
      if (name === currentName) return;
      const next = actions.get(name);
      if (!next) return;
      next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
      if (current) current.fadeOut(fade);
      current = next;
      currentName = name;
    },
    setFrozen(f) {
      frozen = f;
    },
    setTimeScale(scale) {
      if (current) current.timeScale = scale;
    },
    update(dt) {
      if (!frozen) mixer.update(dt);
    },
  };
}

/** 傻妞 herself: the original project's Dafeiyu.glb (MIT), ~1.72 tall
    to sit naturally against the room's furniture. */
export function loadDafeiyu(): Promise<AnimatedRig> {
  return loadAnimated(dafeiyuUrl, 1.72);
}

/** 白泽: the original baize.glb (MIT), canine clips. */
export function loadBaize(): Promise<AnimatedRig> {
  return loadAnimated(baizeUrl, 0.62);
}

/** 缸盆小鱼: the original fish-bowl.glb (MIT) — in the original game this
    pet really is a tiny bowl-carried figure, played at mini scale. */
export function loadFishBowl(): Promise<AnimatedRig> {
  return loadAnimated(fishBowlUrl, 0.78);
}

/* --------------------------- Polyfork furniture -------------------------- */

interface PfDef {
  url: string;
  thumb: string;
  /** Fit the model so its footprint width (x) matches this, or… */
  targetW?: number;
  /** …so its height matches this. Exactly one is set per type. */
  targetH?: number;
  /** Extra yaw (radians) so the piece faces the same way as the
      procedural piece it replaces. */
  yaw?: number;
  credit: string;
}

/** Catalog types backed by a real Polyfork model (CC BY 4.0). All other
    catalog types keep their procedural build. */
export const PF_MODELS: Record<string, PfDef> = {
  bed: {
    url: pfBedUrl, thumb: thumbBed, targetW: 2.0,
    credit: "Hotel King Bed by Polyfork (https://polyfork.dev/asset/hotel-king-bed-c15761), CC BY 4.0",
  },
  armchair: {
    url: pfArmchairUrl, thumb: thumbArmchair, targetW: 1.05,
    credit: "Velvet Tub Chair by Polyfork (https://polyfork.dev/asset/velvet-tub-chair-b0b5f8), CC BY 4.0",
  },
  roundtable: {
    url: pfRoundtableUrl, thumb: thumbRoundtable, targetW: 1.3,
    credit: "Cantina Table by Polyfork (https://polyfork.dev/asset/cantina-table-ef03e3), CC BY 4.0",
  },
  diningtable: {
    url: pfDiningtableUrl, thumb: thumbDiningtable, targetW: 1.6,
    credit: "Draped Banquet Table by Polyfork (https://polyfork.dev/asset/draped-banquet-table-0f0b81), CC BY 4.0",
  },
  floorlamp: {
    url: pfFloorlampUrl, thumb: thumbFloorlamp, targetH: 1.9,
    credit: "Arc Street Lamp by Polyfork (https://polyfork.dev/asset/arc-street-lamp-bd9eab), CC BY 4.0",
  },
  plantbig: {
    url: pfPlantbigUrl, thumb: thumbPlantbig, targetW: 1.0,
    credit: "Agave by Polyfork (https://polyfork.dev/asset/agave-faf53a), CC BY 4.0",
  },
  plantsmall: {
    url: pfPlantsmallUrl, thumb: thumbPlantsmall, targetW: 0.55,
    credit: "Faceted Shrub Blob by Polyfork (https://polyfork.dev/asset/faceted-shrub-blob-04ce6b), CC BY 4.0",
  },
  storagebox: {
    url: pfStorageboxUrl, thumb: thumbStoragebox, targetW: 0.95,
    credit: "Bear-Proof Food Locker by Polyfork (https://polyfork.dev/asset/bear-proof-food-locker-9144bb), CC BY 4.0",
  },
};

export const PF_THUMBS: Record<string, string> = Object.fromEntries(
  Object.entries(PF_MODELS).map(([type, def]) => [type, def.thumb]),
);

const pfCache = new Map<string, Promise<THREE.Group | null>>();

function normalizeFurniture(obj: THREE.Object3D, def: PfDef): THREE.Group {
  const wrap = new THREE.Group();
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  let scale = 1;
  if (def.targetW && size.x > 0) scale = def.targetW / size.x;
  else if (def.targetH && size.y > 0) scale = def.targetH / size.y;
  obj.scale.setScalar(scale);
  if (def.yaw) obj.rotation.y = def.yaw;
  const box2 = new THREE.Box3().setFromObject(obj);
  const center = box2.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box2.min.y;
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      tuneEnv(o);
    }
  });
  wrap.add(obj);
  return wrap;
}

/** Loads (once) and returns a fresh clone of the Polyfork model for a
    catalog type, or null when the type has no Polyfork counterpart or the
    load failed — callers then fall back to the procedural build. */
export function loadPfFurniture(type: string): Promise<THREE.Group | null> {
  const def = PF_MODELS[type];
  if (!def) return Promise.resolve(null);
  let cached = pfCache.get(type);
  if (!cached) {
    cached = loader
      .loadAsync(def.url)
      .then((gltf) => normalizeFurniture(gltf.scene, def))
      .catch(() => null);
    pfCache.set(type, cached);
  }
  return cached.then((template) => (template ? template.clone(true) : null));
}
