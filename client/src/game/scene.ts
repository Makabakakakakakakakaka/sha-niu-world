// The 2.5D scene engine for 傻妞的小世界: an orthographic isometric
// diorama (bedroom / living room / yard) rendered with three.js. Owns the
// render loop, the day/night cycle (Asia/Shanghai), 傻妞's animation
// state machine and autonomous routine, the pet, and all canvas pointer
// interaction (tap her / bed / pool / dummy / chest, editor drag & pinch
// zoom). React talks to it through createScene's handle and event hooks;
// server state changes (feeding, sleeping records, hatching) flow back in
// through the handle.

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
buildCharacter,
buildChristmasDecor,
buildWinterDecor,
buildFurniture,
buildHerScarf,
buildNightCap,
buildPetScarf,
buildSantaHat,
buildSwimRing,
buildShell,
buildWhale,
buildBaize,
buildFishPet,
buildOrangeCat,
type CharacterRig,
type ChristmasDecor,
type WinterDecor,
type PetRig,
type CatRig,
type WhaleRig,
} from "./builders";
import {
loadBaize,
loadDafeiyu,
loadFishBowl,
loadPfFurniture,
PF_MODELS,
type AnimatedRig,
} from "./models";
import {
CATALOG_BY_TYPE,
LINES,
pick,
type DishId,
type FurnitureActionId,
type OutfitId,
type PetStage,
type PlacedItem,
type RoomId,
type StickyNote,
} from "./types";
import {
CHAR_RADIUS,
PET_RADIUS,
ROOM_HALF,
WALK_HALF,
aabbHalf,
circleCollides,
distToObb,
findFreeSpot,
findPath,
itemObb,
placementValidity,
resolveFreePoint,
segmentBlocked,
setChristmasCollision,
type Vec,
} from "./collision";

export type CompanionState =
  | "idle"
  | "walk"
  | "sleep"
  | "swim"
  | "practice"
  | "work"
  | "make"
  | "wait"
  | "celebrate"
  | "care"
  | "task"
  | "sit"
  | "lie"
  | "cook"
  | "eat"
  | "dress";

/** The assistant's real-world presence, mirrored from the server. */
export type PresenceMode = "idle" | "working" | "making" | "waiting" | "milestone" | "sleeping";
export interface PresenceState {
  mode: PresenceMode;
  label: string;
  updatedAt: number;
  expiresAt: number;
}

export type IdleTaskId = "read" | "tea" | "water" | "playPet" | "playCat" | "yard";

export interface SceneEvents {
  onPat(): void;
  onSleepStart(): void;
  onWake(): void;
  onSwimStart(): void;
  onPracticeStart(): void;
  onPracticeHit(damage: number): void;
  onChest(): void;
  onSay(text: string): void;
  /** She just started an autonomous idle small task (record it server-side). */
  onIdleTask(task: IdleTaskId): void;
  /** A small winter seasonal moment happened in-scene (pet romping in
      the yard snow / her watching the snowfall); record it server-side. */
  onWinterEvent(kind: "petSnowPlay" | "snowWatch"): void;
  /** She walked to her hungry pet and is feeding it herself. */
  onPetCare(): void;
  /** Kun tapped the pet: open its growth panel (and pat it). */
  onPetTap(): void;
  /** She walked to hungry 大橘 and is feeding it herself. */
  onCatCare(): void;
  /** Kun tapped 大橘: open its panel (and pat it). */
  onCatTap(): void;
  /** The pet reached the feeder and started eating a portion. */
  onFeederDispense(manual: boolean): void;
  /** She finished refilling the feeder stock. */
  onFeederRefill(): void;
  /** The original Dafeiyu.glb finished loading (ok) or failed and the
      procedural stand-in took over (not ok). Fires exactly once. */
  onCharacterReady(ok: boolean): void;
  onStateChange(state: CompanionState): void;
  /** She crossed rooms / stopped / was placed: persist where she is.
      Fires only on meaningful stops and room crossings, not per frame. */
  onLocationChange(loc: CharacterLocation): void;
  onSelect(uid: string | null): void;
  onDragStart(uid: string): void;
  onMove(uid: string, x: number, z: number): void;
  onRotate(uid: string, rot: number): void;
  onDelete(uid: string): void;
  /** Kun tapped a piece of furniture / yard fixture outside the editor:
      show the small interaction menu for it. */
  onFurnitureTap(target: InteractTarget): void;
  /** She started using furniture: record diary/stats (and lamp/TV
      overrides, by uid) server-side. Kinds mirror the server enum. */
  onFurnitureAction(kind: string, uid?: string): void;
  /** She finished reading a sticky note at the board: record it. */
  onNoteRead(id: string): void;
  /** She cooked and ate a dish in the kitchen: record stats/diary. */
  onCooked(dish: DishId, autonomous: boolean): void;
  /** She finished changing at the wardrobe: persist the outfit. */
  onOutfitChanged(outfit: OutfitId): void;
  /** Editor feedback that must not cover the room (invalid placement…). */
  onEditorNotice(text: string): void;
  /** Live placement legality of the selected piece while dragging. */
  onPlacementValidity(valid: boolean, reason: string | null): void;
}

/** A tappable thing: a placed furniture item, or a yard fixture. */
export interface InteractTarget {
  kind: "furniture" | "fixture";
  room: RoomId;
  uid: string;
  type: string;
}

/** Where 傻妞 (and her pet) actually are — independent of the viewed room. */
export interface CharacterLocation {
  room: RoomId;
  x: number;
  z: number;
  facing: number;
  activity: CompanionState;
  petRoom: RoomId;
  petX: number;
  petZ: number;
  catRoom: RoomId;
  catX: number;
  catZ: number;
}

export interface SceneHandle {
  /** Switch only the viewed room (camera). Never moves 傻妞. */
  setRoom(room: RoomId): void;
  /** Seed her actual room/position/activity from the saved world. */
  setCharacterLocation(loc: CharacterLocation): void;
  /** Explicit summon: she walks into the given (viewed) room. */
  summonTo(room: RoomId): void;
  setLayout(room: RoomId, items: PlacedItem[]): void;
  /** Seasonal Christmas decorations in all three rooms (default on). */
  setChristmasDecor(on: boolean): void;
  /** Winter theme: star-pattern snow, frost, warm star lanterns and
      winter-night lighting in all four rooms (default off, purely
      visual — no layout, collision or position changes). */
  setWinterTheme(on: boolean): void;
  setEditor(on: boolean): void;
  /** Adds a piece at the nearest legal free spot; null when room is full. */
  addItem(type: string): PlacedItem | null;
  duplicateSelected(): PlacedItem | null;
  /** Rotate the selection by dir * 15 degrees (invalid turns revert). */
  rotateSelected(dir?: number): void;
  deleteSelected(): void;
  deselect(): void;
  /** She walks to the tapped furniture/fixture and uses it. */
  interactWith(target: InteractTarget, action: FurnitureActionId): void;
  /** Lamp/TV manual overrides persisted server-side, by furniture uid. */
  setDevices(devices: Record<string, boolean>): void;
  /** Pin Kun's sticky notes onto the living-room message board. */
  setNotes(notes: StickyNote[]): void;
  /** She walks to the message board and reads the latest unread note. */
  readLatestNote(): void;
  /** She goes to the kitchen, cooks the dish, serves and eats it. */
  cookDish(dish: DishId): void;
  /** Mirror the persisted outfit (visual only; no walk, no diary). */
  setOutfit(outfit: OutfitId): void;
  /** She walks to the bedroom wardrobe, spins, and changes outfit. */
  changeOutfit(outfit: OutfitId): void;
  /** Reset camera pan + zoom (mobile editor view recovery). */
  resetView(): void;
  feedAnim(): void;
  commandSleep(): void;
  wakeUp(): void;
  setStatsHint(hint: "hungry" | "tired" | null): void;
  setPet(kind: "baize" | "fish" | null, mode: "follow" | "stay"): void;
  /** Mirror pet growth (level/stage): scale + level-up celebration. */
  setPetGrowth(level: number, stage: PetStage): void;
  /** Mirror feeder stock for the hopper level + status light. */
  setFeeder(stock: number, capacity: number): void;
  /** She walks to the feeder and refills it (user command). */
  refillFeeder(): void;
  /** Send the pet to the feeder for a portion now (user command). */
  sendPetToFeeder(): void;
  /** Mirror 大橘 from the server (first call seeds its room/position;
      later calls only refresh satiety/bond, never teleport it). */
  setCat(info: { room: RoomId; x: number; z: number; satiety: number; bond: number }): void;
  /** Kun fed 大橘 from its panel: bowl appears, it eats where it is. */
  feedCatAnim(): void;
  /** Kun patted 大橘 from its panel: hearts + purr. */
  patCatAnim(): void;
  /** Call 大橘 back to its cat bed for a nap. */
  callCatToNest(): void;
  /** Mirror the assistant's real presence; she acts it out in-world. */
  setPresence(presence: PresenceState): void;
  /** Pet satiety + autonomous-care bookkeeping from the server world. */
  setAutonomy(info: {
    petSatiety: number;
    satiety: number;
    lastPetCareAt: number | null;
    lastIdleTaskAt: number | null;
    lastIdleTaskId: IdleTaskId | null;
    lastCookAt: number | null;
  }): void;
  zoomBy(factor: number): void;
  dispose(): void;
}

interface RoomScene {
  root: THREE.Group;
  furniture: THREE.Group;
  christmas: ChristmasDecor;
  winter: WinterDecor;
  skyMat: THREE.MeshStandardMaterial | null;
  glowMats: THREE.MeshStandardMaterial[];
  screenMats: THREE.MeshStandardMaterial[];
  warmLights: THREE.PointLight[];
  /** Materials that only appear after dark (stars, moon, night window):
      opacity = night × userData.nightOpacity, so they vanish by day. */
  nightMats: THREE.Material[];
  /** Pool water + underwater lights: blue shimmer deepens at night. */
  poolMats: THREE.MeshStandardMaterial[];
}

const ROOMS: RoomId[] = ["bedroom", "living", "kitchen", "yard"];
const PET_HOME: Record<RoomId, [number, number]> = {
  bedroom: [3.1, 3.1],
  living: [3.5, 2.9],
  kitchen: [-3.3, 1.9],
  yard: [-2.1, -1.4],
};

function shanghaiHour(): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return (h % 24) + m / 60;
}

function heartTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f2789f";
  ctx.beginPath();
  ctx.moveTo(32, 56);
  ctx.bezierCurveTo(4, 34, 6, 8, 20, 8);
  ctx.bezierCurveTo(27, 8, 31, 13, 32, 18);
  ctx.bezierCurveTo(33, 13, 37, 8, 44, 8);
  ctx.bezierCurveTo(58, 8, 60, 34, 32, 56);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Floating hunger badge shown over the pet before satiety is critical. */
function hungerTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(255,180,94,0.95)";
  ctx.beginPath();
  ctx.arc(48, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(38, 72);
  ctx.lineTo(58, 72);
  ctx.lineTo(48, 90);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#5a3410";
  ctx.font = "700 38px 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("饿", 48, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Floating Zzz shown over 大橘 while it sleeps. */
function zzzTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#a9c6f5";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 30px 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText("z", 34, 62);
  ctx.font = "700 42px 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.fillText("Z", 62, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createScene(canvas: HTMLCanvasElement, events: SceneEvents): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Khronos Neutral tone mapping: colours stay closer to how the eye
  // reads a room than the filmic ACES curve, which candy-coats highlights.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // a warm studio backdrop instead of the navy game void: the diorama
  // sits in soft photographic darkness, brightening a little by day
  // (applyDaylight drives backgroundIntensity).
  {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#453e34");
    grad.addColorStop(0.55, "#2b2620");
    grad.addColorStop(1, "#171410");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    const bgTex = new THREE.CanvasTexture(c);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = bgTex;
    scene.backgroundIntensity = 0.8;
  }
  // image-based light from a neutral room: gives every surface a
  // believable ambient response so nothing reads as flat-shaded plastic.
  // Kept faint, and dimmed further after dark in applyDaylight.
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.32;
    pmrem.dispose();
  }

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(11.5, 10.5, 11.5);
  camera.lookAt(0, 0.1, 0);

  // Bloom is now barely-there (strength 0.1, threshold 1.15): only true
  // lamp cores bloom, the way a camera sees them — no neon halo on
  // everything bright, which was the strongest "AI render" tell.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.1, 0.55, 1.15));
  composer.addPass(new OutputPass());
  // a whisper of desaturation at the very end of the chain: real rooms
  // photographed on a phone are never as saturated as a game render,
  // and that last few percent of candy colour is an "AI look" tell
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uSaturation: { value: 0.9 } },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse;
      uniform float uSaturation;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float luma = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = mix(vec3(luma), c.rgb, uSaturation);
        gl_FragColor = c;
      }
    `,
  }));

  const hemi = new THREE.HemisphereLight(0xf5efe4, 0x59504a, 0.65);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0da, 1.5);
  sun.position.set(7, 8, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9db4c8, 0.28);
  rim.position.set(-7, 5, -6);
  scene.add(rim);

  // rooms
  const rooms = {} as Record<RoomId, RoomScene>;
  for (const room of ROOMS) {
    const shell = buildShell(room);
    const furniture = new THREE.Group();
    shell.group.add(furniture);
    const christmas = buildChristmasDecor(room);
    shell.group.add(christmas.group);
    const winter = buildWinterDecor(room);
    shell.group.add(winter.group);
    shell.group.visible = false;
    scene.add(shell.group);
    const glowMats: THREE.MeshStandardMaterial[] = [];
    const screenMats: THREE.MeshStandardMaterial[] = [];
    const warmLights: THREE.PointLight[] = [];
    shell.group.traverse((o) => {
      if (o instanceof THREE.PointLight && o.userData.warmLight) warmLights.push(o);
    });
    rooms[room] = {
      root: shell.group, furniture, christmas, winter, skyMat: shell.skyMat, glowMats, screenMats, warmLights,
      nightMats: [], poolMats: [],
    };
  }

  function collectMats(room: RoomId) {
    const rs = rooms[room];
    rs.glowMats.length = 0;
    rs.screenMats.length = 0;
    rs.warmLights.length = 0;
    rs.nightMats.length = 0;
    rs.poolMats.length = 0;
    rs.root.traverse((o) => {
      if (o instanceof THREE.PointLight && o.userData.warmLight) rs.warmLights.push(o);
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        const m = o.material as THREE.MeshStandardMaterial;
        if (m?.userData?.glow) rs.glowMats.push(m);
        if (m?.userData?.screen) rs.screenMats.push(m);
        if (typeof m?.userData?.nightOpacity === "number") rs.nightMats.push(m);
        if (m?.userData?.poolGlow) rs.poolMats.push(m);
      }
    });
  }
  for (const room of ROOMS) collectMats(room);

  // character, whale, pets live at scene level (shared coordinates).
  // charRoot is the mover: every position/rotation the state machine sets
  // lands here, and it carries either the real Dafeiyu.glb model (once
  // loaded) or — only if that load fails — the procedural stand-in rig.
  // While the model is in flight nothing of her is shown, so the first
  // thing the user ever sees is the real model, never a stand-in flash.
  const charRoot = new THREE.Group();
  scene.add(charRoot);
  const rig: CharacterRig = buildCharacter();
  rig.group.visible = false;
  charRoot.add(rig.group);
  let charModel: AnimatedRig | null = null;
  loadDafeiyu()
    .then((model) => {
      if (disposed) return;
      charModel = model;
      charRoot.add(model.group);
      model.play("HumanSpIdle", 0);
      updateOutfitVisual();
      events.onCharacterReady(true);
    })
    .catch(() => {
      if (disposed) return;
      rig.group.visible = true;
      updateOutfitVisual();
      events.onCharacterReady(false);
    });
  const whale: WhaleRig = buildWhale();
  whale.group.visible = false;
  scene.add(whale.group);
  const pets: Record<"baize" | "fish", PetRig> = { baize: buildBaize(), fish: buildFishPet() };
  pets.baize.group.visible = false;
  pets.fish.group.visible = false;
  scene.add(pets.baize.group);
  scene.add(pets.fish.group);

  // Real pet models (the original baize.glb / fish-bowl.glb), fetched the
  // first time setPet names that kind; the procedural pets above stay as
  // the fallback if a load fails.
  const petModels: Partial<Record<"baize" | "fish", AnimatedRig>> = {};
  const petLoading = new Set<string>();
  function ensurePetModel(kind: "baize" | "fish") {
    if (petModels[kind] || petLoading.has(kind)) return;
    petLoading.add(kind);
    const p = kind === "baize" ? loadBaize() : loadFishBowl();
    p.then((m) => {
      petModels[kind] = m;
      m.group.visible = false;
      scene.add(m.group);
      m.play(kind === "baize" ? "CanineIdle" : "HumanSpIdle4", 0);
    })
      .catch(() => undefined)
      .finally(() => petLoading.delete(kind));
  }

  // fat invisible cylinder so taps on her are easy on a phone
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.1, 10), hitMat);
  hitMesh.position.y = 1.0;
  hitMesh.name = "char-hit";
  charRoot.add(hitMesh);

  // Christmas touches worn by the cast: her Santa hat rides the mover
  // (so it follows walks, sits and sleep), 白泽's scarf is positioned
  // per-frame beside the pet model. Both hide with the decor toggle.
  const santaHat = buildSantaHat(0.92);
  santaHat.position.set(0.15, 1.56, 0.03);
  santaHat.rotation.z = -0.16;
  santaHat.rotation.x = 0.06;
  charRoot.add(santaHat);
  const petScarf = buildPetScarf();
  petScarf.scale.setScalar(0.85);
  petScarf.visible = false;
  scene.add(petScarf);
  // fat invisible cylinder so tapping the pet is easy on a phone
  const petHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.0, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  petHitMesh.position.y = 0.45;
  petHitMesh.visible = false;
  scene.add(petHitMesh);
  // hunger badge floating over the pet when satiety runs low
  const hungerSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: hungerTexture(), transparent: true, depthWrite: false }),
  );
  hungerSprite.scale.set(0.42, 0.42, 1);
  hungerSprite.visible = false;
  scene.add(hungerSprite);
  // level-up sparkles orbiting the pet
  const petSparkleGroup = new THREE.Group();
  petSparkleGroup.visible = false;
  scene.add(petSparkleGroup);
  const petSparkles: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045),
      new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb45e, emissiveIntensity: 1.8, roughness: 0.3 }),
    );
    star.castShadow = false;
    petSparkleGroup.add(star);
    petSparkles.push(star);
  }
  // fetch ball for a youth-or-older pet playing in the yard
  const ballProp = new THREE.Group();
  ballProp.visible = false;
  {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xe86a8a, roughness: 0.55 }),
    );
    ball.position.y = 0.14;
    ball.castShadow = true;
    ballProp.add(ball);
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.025, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    );
    stripe.position.y = 0.14;
    stripe.rotation.x = Math.PI / 2.4;
    ballProp.add(stripe);
  }
  scene.add(ballProp);

  /* 大橘 the orange tabby: an independent household member. It wanders
     the indoor rooms, naps in its cat bed, grooms, sometimes trails
     傻妞 — never tied to the viewed room, like everyone else. */
  const cat: CatRig = buildOrangeCat();
  cat.group.visible = false;
  scene.add(cat.group);
  const catHitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 0.85, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  catHitMesh.position.y = 0.4;
  catHitMesh.visible = false;
  scene.add(catHitMesh);
  const catHungerSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: hungerTexture(), transparent: true, depthWrite: false }),
  );
  catHungerSprite.scale.set(0.4, 0.4, 1);
  catHungerSprite.visible = false;
  scene.add(catHungerSprite);
  const zzzSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: zzzTexture(), transparent: true, depthWrite: false }),
  );
  zzzSprite.scale.set(0.44, 0.44, 1);
  zzzSprite.visible = false;
  scene.add(zzzSprite);
  // the bowl that appears in front of 大橘 when it is fed
  const catBowl = new THREE.Group();
  catBowl.visible = false;
  {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.12, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: 0xe86a8a, roughness: 0.5 }),
    );
    bowl.position.y = 0.05;
    bowl.castShadow = true;
    catBowl.add(bowl);
    const food = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xa86a34, roughness: 0.95 }),
    );
    food.scale.set(1, 0.42, 1);
    food.position.y = 0.1;
    catBowl.add(food);
  }
  scene.add(catBowl);
  let christmasOn = true;
  // Winter theme (off until the saved world says otherwise): the decor
  // groups show/hide with it, and winterMix eases the lighting toward
  // the winter-night grade so toggling never pops.
  let winterOn = false;
  let winterMix = 0;
  let petRompUntil = 0; // perfNow the pet's snow romp ends
  let petRompNextAt = 0; // perfNow the pet may romp again
  let winterWatchNextAt = 0; // perfNow she may next pause to watch the snow
  // outfit accessories ride the mover like the Santa hat
  const nightCap = buildNightCap();
  nightCap.position.set(0.12, 1.56, 0.03);
  nightCap.rotation.z = -0.12;
  nightCap.visible = false;
  charRoot.add(nightCap);
  const herScarf = buildHerScarf();
  herScarf.position.set(0, 1.3, 0.03);
  herScarf.visible = false;
  charRoot.add(herScarf);
  const swimRing = buildSwimRing();
  swimRing.position.set(0, 0.84, 0);
  swimRing.visible = false;
  charRoot.add(swimRing);
  let chosenOutfit: OutfitId = "daily";
  let pendingOutfit: OutfitId | null = null; // being changed into at the wardrobe

  /* Editor visuals — all flat on the floor and purely visual: nothing
     here intercepts touches, so the selection can never block dragging
     the piece itself (the old complaint). Every piece shows its real
     collision footprint as a pad; the selected piece gets a brighter
     pad, edge lines and corner handles; invalid overlaps turn red. */
  const editorGroup = new THREE.Group();
  editorGroup.visible = false;
  scene.add(editorGroup);
  const gridLines = (() => {
    const pts: number[] = [];
    for (let v = -5; v <= 5.01; v += 0.5) {
      pts.push(v, 0, -5, v, 0, 5, -5, 0, v, 5, 0, v);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x7fb2f0, transparent: true, opacity: 0.13, depthWrite: false }),
    );
    lines.position.y = 0.015;
    lines.renderOrder = 2;
    return lines;
  })();
  editorGroup.add(gridLines);
  const padsGroup = new THREE.Group();
  editorGroup.add(padsGroup);
  const padMeshes = new Map<string, THREE.Mesh>();
  // alignment guides (wall / neighbour snap), shown only while snapping
  const guideMat = new THREE.MeshBasicMaterial({
    color: 0xffb45e, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide,
  });
  const guideX = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 10.4), guideMat);
  guideX.rotation.x = -Math.PI / 2;
  guideX.position.y = 0.03;
  guideX.renderOrder = 4;
  guideX.visible = false;
  editorGroup.add(guideX);
  const guideZ = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.035), guideMat);
  guideZ.rotation.x = -Math.PI / 2;
  guideZ.position.y = 0.03;
  guideZ.renderOrder = 4;
  guideZ.visible = false;
  editorGroup.add(guideZ);
  // selected piece: footprint fill + edges + corner handles
  const selGroup = new THREE.Group();
  selGroup.visible = false;
  editorGroup.add(selGroup);
  const selFillMat = new THREE.MeshBasicMaterial({
    color: 0xffb45e, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide,
  });
  const selFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), selFillMat);
  selFill.rotation.x = -Math.PI / 2;
  selFill.position.y = 0.035;
  selFill.renderOrder = 5;
  selGroup.add(selFill);
  const selEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xffb45e, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide,
  });
  const selEdges: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), selEdgeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.04;
    edge.renderOrder = 6;
    selGroup.add(edge);
    selEdges.push(edge);
  }
  const selHandles: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe9bb, depthWrite: false }),
    );
    handle.position.y = 0.09;
    handle.renderOrder = 7;
    selGroup.add(handle);
    selHandles.push(handle);
  }
  // her own body footprint while furnishing (placement must not cover her)
  const charRing = new THREE.Mesh(
    new THREE.RingGeometry(CHAR_RADIUS - 0.045, CHAR_RADIUS, 36),
    new THREE.MeshBasicMaterial({ color: 0x7fb5a8, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }),
  );
  charRing.rotation.x = -Math.PI / 2;
  charRing.position.y = 0.04;
  charRing.renderOrder = 5;
  charRing.visible = false;
  editorGroup.add(charRing);
  // drop marker while carrying her: green = can stand here, red = furniture
  const dropRingMat = new THREE.MeshBasicMaterial({
    color: 0x7fe8a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false,
  });
  const dropRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 36), dropRingMat);
  dropRing.rotation.x = -Math.PI / 2;
  dropRing.position.y = 0.05;
  dropRing.renderOrder = 6;
  dropRing.visible = false;
  scene.add(dropRing);

  // floating hearts (pat / feed feedback); hidden while she is in a
  // room other than the one being viewed
  const heartsRoot = new THREE.Group();
  scene.add(heartsRoot);
  const heartTex = heartTexture();
  interface Heart { sprite: THREE.Sprite; born: number; life: number; vx: number }
  const hearts: Heart[] = [];
  function spawnHearts(origin: THREE.Vector3, n = 3) {
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.28, 0.28, 1);
      sprite.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, i * 0.16, 0.25));
      heartsRoot.add(sprite);
      hearts.push({ sprite, born: perfNow(), life: 1.15 + Math.random() * 0.3, vx: (Math.random() - 0.5) * 0.25 });
    }
  }

  /* ------- presence / autonomous-behaviour props (all procedural) ------- */
  // Floating holo screens + stars that orbit her while she is "making".
  const makeGroup = new THREE.Group();
  makeGroup.visible = false;
  scene.add(makeGroup);
  const makeScreens: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.36),
      new THREE.MeshStandardMaterial({
        color: 0x9fd0ff, emissive: 0x4a8fe8, emissiveIntensity: 1.1,
        transparent: true, opacity: 0.72, side: THREE.DoubleSide, roughness: 0.2,
      }),
    );
    scr.castShadow = false;
    makeGroup.add(scr);
    makeScreens.push(scr);
  }
  const makeStars: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055),
      new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb45e, emissiveIntensity: 1.6, roughness: 0.3 }),
    );
    star.castShadow = false;
    makeGroup.add(star);
    makeStars.push(star);
  }
  // Phone she checks while waiting.
  const phoneGroup = new THREE.Group();
  phoneGroup.visible = false;
  scene.add(phoneGroup);
  {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.36, 0.035),
      new THREE.MeshStandardMaterial({ color: 0x232838, roughness: 0.35, metalness: 0.4 }),
    );
    body.castShadow = false;
    phoneGroup.add(body);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0x7fb2f0, emissiveIntensity: 1.2, roughness: 0.2 }),
    );
    screen.position.z = 0.02;
    screen.castShadow = false;
    phoneGroup.add(screen);
  }
  // Glowing peace-sign (two fingers in a V) for milestone celebrations —
  // as close to the approved jump + ✌ pose as the model allows.
  const peaceGroup = new THREE.Group();
  peaceGroup.visible = false;
  scene.add(peaceGroup);
  {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffe9bb, emissive: 0xffb45e, emissiveIntensity: 1.4, roughness: 0.35,
    });
    for (const side of [-1, 1]) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 10), mat);
      finger.position.set(0.11 * side, 0.2, 0);
      finger.rotation.z = -0.38 * side;
      finger.castShadow = false;
      peaceGroup.add(finger);
    }
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), mat);
    palm.scale.set(1, 0.85, 0.7);
    palm.castShadow = false;
    peaceGroup.add(palm);
  }
  // Small task props: book / tea cup / watering can / pet food bowl.
  function taskProp(build: (g: THREE.Group) => void): THREE.Group {
    const g = new THREE.Group();
    g.visible = false;
    build(g);
    scene.add(g);
    return g;
  }
  const propMat = (color: number, rough = 0.7) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough });
  const bookProp = taskProp((g) => {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.3), propMat(0x5a7fc9));
    cover.castShadow = false;
    g.add(cover);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.27), propMat(0xf7ecda, 0.95));
    pages.position.y = 0.035;
    pages.castShadow = false;
    g.add(pages);
    g.rotation.x = -0.5;
  });
  const cupProp = taskProp((g) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.12, 16), propMat(0xe86a8a, 0.5));
    cup.castShadow = false;
    g.add(cup);
    const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.012, 16), propMat(0xb5763a, 0.3));
    tea.position.y = 0.055;
    tea.castShadow = false;
    g.add(tea);
  });
  const canProp = taskProp((g) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 16), propMat(0x7fb5a8, 0.5));
    body.castShadow = false;
    g.add(body);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.34, 10), propMat(0x7fb5a8, 0.5));
    spout.position.set(0.2, 0.02, 0);
    spout.rotation.z = -1.0;
    spout.castShadow = false;
    g.add(spout);
    g.rotation.z = -0.35;
  });
  const bowlProp = taskProp((g) => {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.13, 18), propMat(0xf2a65a, 0.5));
    bowl.castShadow = false;
    g.add(bowl);
    const food = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), propMat(0x9a6a34, 0.9));
    food.scale.y = 0.45;
    food.position.y = 0.06;
    food.castShadow = false;
    g.add(food);
  });
  const panProp = taskProp((g) => {
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.055, 22), propMat(0x2b2b33, 0.4));
    pan.castShadow = false;
    g.add(pan);
    const food = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 22), propMat(0xf2c894, 0.8));
    food.position.y = 0.035;
    food.name = "pan-food";
    food.castShadow = false;
    g.add(food);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.05), propMat(0x5a4632, 0.7));
    handle.position.set(0.32, 0.01, 0);
    handle.castShadow = false;
    g.add(handle);
  });
  const plateProp = taskProp((g) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.035, 24), propMat(0xffffff, 0.45));
    plate.castShadow = false;
    g.add(plate);
    const food = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), propMat(0xf2c894, 0.8));
    food.scale.y = 0.55;
    food.position.y = 0.05;
    food.name = "plate-food";
    food.castShadow = false;
    g.add(food);
    const garnish = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), propMat(0xe86a8a, 0.6));
    garnish.position.set(0.05, 0.12, 0.03);
    garnish.name = "plate-garnish";
    garnish.castShadow = false;
    g.add(garnish);
  });
  const allProps = [makeGroup, phoneGroup, peaceGroup, bookProp, cupProp, canProp, bowlProp, panProp, plateProp];
  // steam puffs over the stove while she cooks (scene-level, at the stove)
  const steamGroup = new THREE.Group();
  steamGroup.visible = false;
  scene.add(steamGroup);
  const steamSprites: THREE.Sprite[] = [];
  {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0.5, depthWrite: false,
      }));
      sp.scale.set(0.22, 0.22, 1);
      steamGroup.add(sp);
      steamSprites.push(sp);
    }
  }
  // sparkles orbiting her during a wardrobe change
  const sparkleGroup = new THREE.Group();
  sparkleGroup.visible = false;
  scene.add(sparkleGroup);
  const sparkles: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.05),
      new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb45e, emissiveIntensity: 1.7, roughness: 0.3 }),
    );
    star.castShadow = false;
    sparkleGroup.add(star);
    sparkles.push(star);
  }
  // props belong to her, so they are only shown in her actual room
  const propsRoot = new THREE.Group();
  scene.add(propsRoot);
  for (const prop of allProps) propsRoot.add(prop);
  function hideProps() {
    for (const p of allProps) p.visible = false;
  }

  /* ------------------------------ outfits ------------------------------
     The GLB is a single mesh with one painted texture, so an outfit
     change is a selective recolour, not a new model: a shader patch
     recolours only the dark-navy dress and the white apron below
     shoulder height in bind pose (hair, face and skin keep their
     painted colours), plus a worn accessory per outfit. Sleeping
     temporarily overrides the chosen outfit with pajamas. */
  const OUTFIT_TINT: Record<OutfitId, { dark: number; light: number; strength: number }> = {
    daily: { dark: 0x2c3a68, light: 0xfbf7ee, strength: 0 },
    christmas: { dark: 0xb02a30, light: 0xfdf0d8, strength: 1 },
    pajama: { dark: 0xb794cc, light: 0xf6d9e8, strength: 1 },
    swim: { dark: 0x1f9db8, light: 0xd8f4f8, strength: 1 },
  };

  function effectiveOutfit(): OutfitId {
    return state === "sleep" ? "pajama" : chosenOutfit;
  }

  function patchOutfitShader(mat: THREE.MeshStandardMaterial) {
    if (mat.userData.outfitUniforms) return;
    const uniforms = {
      uOutfitDark: { value: new THREE.Color(0x2c3a68) },
      uOutfitLight: { value: new THREE.Color(0xfbf7ee) },
      uOutfitStrength: { value: 0 },
    };
    mat.userData.outfitUniforms = uniforms;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader =
        "varying float vBindY;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vBindY = position.y;",
        );
      shader.fragmentShader =
        "uniform vec3 uOutfitDark;\nuniform vec3 uOutfitLight;\nuniform float uOutfitStrength;\nvarying float vBindY;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec3 oc = diffuseColor.rgb;
            float olum = dot(oc, vec3(0.299, 0.587, 0.114));
            float belowHead = 1.0 - smoothstep(1.5, 1.62, vBindY);
            float darkMask = (1.0 - smoothstep(0.03, 0.13, olum))
              * smoothstep(0.0, 0.025, oc.b - oc.r) * belowHead;
            float osat = max(max(oc.r, oc.g), oc.b) - min(min(oc.r, oc.g), oc.b);
            float lightMask = smoothstep(0.42, 0.62, olum)
              * (1.0 - smoothstep(0.1, 0.24, osat)) * belowHead;
            vec3 recoloured = mix(oc, uOutfitDark * (0.42 + 3.2 * olum), darkMask);
            recoloured = mix(recoloured, uOutfitLight * (0.7 + 0.4 * olum), lightMask);
            diffuseColor.rgb = mix(oc, recoloured, uOutfitStrength);
          }`,
        );
    };
    mat.customProgramCacheKey = () => "shaniu-outfit";
    mat.needsUpdate = true;
  }

  function updateOutfitVisual() {
    const outfit = effectiveOutfit();
    const tint = OUTFIT_TINT[outfit];
    santaHat.visible = christmasOn || outfit === "christmas";
    nightCap.visible = outfit === "pajama";
    herScarf.visible = outfit === "christmas";
    swimRing.visible = outfit === "swim" && state !== "swim";
    if (charModel) {
      charModel.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial && m.map) {
              patchOutfitShader(m);
              const u = m.userData.outfitUniforms as {
                uOutfitDark: { value: THREE.Color };
                uOutfitLight: { value: THREE.Color };
                uOutfitStrength: { value: number };
              };
              u.uOutfitDark.value.set(tint.dark);
              u.uOutfitLight.value.set(tint.light);
              u.uOutfitStrength.value = tint.strength;
            }
          }
        }
      });
    }
    // procedural fallback rig: recolour the dress material only
    rig.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshStandardMaterial;
        if (m?.isMeshStandardMaterial) {
          if (m.userData.origColor === undefined) m.userData.origColor = m.color.getHex();
          if (m.userData.origColor === 0x2c3a68) m.color.set(tint.dark);
        }
      }
    });
  }



  /* ------------------------------ state ------------------------------ */
  // The viewed room (camera/tab) and her actual room are separate:
  // switching tabs only changes viewRoom and must never move her.
  // She crosses rooms only on her own (presence / idle tasks / pet
  // care / night routine) or when Kun explicitly summons her.
  let viewRoom: RoomId = "bedroom";
  let charRoom: RoomId = "bedroom";
  let petRoom: RoomId = "bedroom";
  let locationSeeded = false; // true once the saved location is applied
  let lastEmittedLocation = "";
  let layouts: Record<RoomId, PlacedItem[]> = { bedroom: [], living: [], kitchen: [], yard: [] };
  let state: CompanionState = "idle";
  let pos = new THREE.Vector3(0.2, 0, 0.9);
  let target: THREE.Vector3 | null = null;
  let facing = 0.8; // toward the camera, so her face is the first thing seen
  type Pending = "sleep" | "swim" | "practice" | "chest" | "activity" | "exit" | "summon" | null;
  let pending: Pending = null;
  // A cross-room trip in progress: walk to this room's doorway, step
  // into destRoom at its doorway, then walk on to destPos.
  let journey: { destRoom: RoomId; destPos: THREE.Vector3; then: Pending } | null = null;
  let idleSince = perfNow();
  let lastRoutine = perfNow();
  let stateT = 0;
  let practiceHitAt = 0;
  let eatT = -1;
  let blinkAt = 2 + Math.random() * 2;
  let blinkPhase = 0;
  let editor = false;
  let selectedUid: string | null = null;
  let charDrag = false; // the user is carrying her with a held pointer
  let liftY = 0; // how high she hovers while carried (animated)
  let waypoints: Vec[] = []; // remaining path around furniture footprints
  let walkExemptUid: string | null = null; // piece she is leaving (sit/lie)
  let panOffset = { x: 0, z: 0 }; // camera pan (one-finger drag on empty floor)
  let devices: Record<string, boolean> = {}; // lamp/TV manual overrides
  let sleepBedUid: string | null = null; // which bed she is sleeping in
  let petWaypoints: Vec[] = [];
  let petPathAt = 0; // perfNow of last pet path computation
  let petPathGoal: Vec | null = null;
  let petKind: "baize" | "fish" | null = null;
  let petMode: "follow" | "stay" = "follow";
  let petStage: PetStage = "juvenile";
  let petLevel = 1;
  let petGrowthSeeded = false;
  let feederStock = 80;
  let feederCapacity = 100;
  // pet trip to the feeder (independent of her activity/presence)
  let petTrip: { room: RoomId; at: THREE.Vector3; phase: "go" | "eat"; until: number; manual: boolean } | null = null;
  let petEatingUntil = 0;
  let lastFeederAttempt = 0;
  let petJumpUntil = 0;
  let petSparkleUntil = 0;
  let petPlayUntil = 0;
  let petPlayAt: THREE.Vector3 | null = null;
  let petPos = new THREE.Vector3(2.6, 0, 2.6);
  let petDrag = false; // the user is carrying the pet with a held pointer
  let petLiftY = 0; // how high the pet hovers while carried (animated)
  let petHoldPos: THREE.Vector3 | null = null; // where the user put it down
  let petHoldUntil = 0; // it stays near there until then (perfNow seconds)
  /* 大橘 state: its own little routine, independent of hers */
  type CatMode = "sleep" | "sit" | "groom" | "wander" | "follow" | "eat" | "stretch";
  let catRoom: RoomId = "living";
  let catPos = new THREE.Vector3(3.35, 0, -0.75);
  let catFacing = 0.8;
  let catMode: CatMode = "sleep";
  let catUntil = 0; // perfNow when the current mode ends
  let catTarget: THREE.Vector3 | null = null; // wander destination
  let catWaypoints: Vec[] = [];
  let catPathAt = 0;
  let catPathGoal: Vec | null = null;
  let catSatiety = 78;
  let catSeeded = false;
  let catEatUntil = 0;
  let catZoomUntil = 0; // the zoomies: a brief undignified sprint
  let catDrag = false; // the user is carrying 大橘 with a held pointer
  let catLiftY = 0; // how high 大橘 hovers while carried (animated)
  let catPurrUntil = 0;
  let catBlinkAt = 2;
  let lastCatCareAttempt = 0;
  let catNestUid: string | null = null; // catbed it is heading to / in
  let zoomFactor = 1; // user zoom on top of the aspect-fitted base view
  let baseView = 10.6;
  let nightSleepDone = false;
  let autoSleep = false; // true only when the night routine sent her to bed
  let statsHint: "hungry" | "tired" | null = null;
  let currentHour = shanghaiHour();
  let nightFactor = 0; // 0 = midday, 1 = deep night (from applyDaylight)
  let disposed = false;

  /* presence + autonomous behaviour */
  let presence: PresenceState = { mode: "idle", label: "", updatedAt: 0, expiresAt: 0 };
  let presenceSeenKey = ""; // mode+label+updatedAt last announced
  let milestoneDoneKey = ""; // updatedAt of the celebration already played
  let petSatiety = 100;
  let lastIdleTaskAt: number | null = null;
  let lastIdleTaskId: IdleTaskId | null = null;
  let userHoldUntil = 0; // perfNow() until which user interaction wins
  let schedulerAt = 0; // next presence/autonomy decision (perfNow)
  let nextIdleTaskAt = perfNow() + 12; // first wander-task shortly after open
  let lastPetCareAttempt = 0; // perfNow of last autonomous feeding attempt
  let sitY = 0; // charRoot height while seated at the desk
  let celebrateSpin = 0;

  /* sticky notes pinned on the living-room board (scene mirrors server) */
  let stickyNotes: StickyNote[] = [];
  let nextNoteReadAt = 0; // perfNow when she may wander over and read
  let satietyValue = 100;
  let lastCookAt: number | null = null;
  let lastCookAttempt = 0;

  function noteTexture(note: StickyNote, fresh: boolean): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 192; c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = fresh ? "#fff3a6" : "#f3e7c8";
    ctx.fillRect(0, 0, 192, 160);
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fillRect(0, 146, 192, 14);
    ctx.fillStyle = "#5a4632";
    ctx.font = "600 25px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.textBaseline = "top";
    // wrap by character (Chinese-friendly), at most 4 lines on the paper
    const chars = [...note.text];
    const lines: string[] = [];
    let line = "";
    for (const ch of chars) {
      if (ctx.measureText(line + ch).width > 162 && line) {
        lines.push(line);
        line = ch;
        if (lines.length >= 4) break;
      } else line += ch;
    }
    if (lines.length < 4 && line) lines.push(line);
    lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, 15, 16 + i * 33));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function renderNotes() {
    const holder = rooms.living.root.getObjectByName("message-notes");
    if (!holder) return;
    while (holder.children.length) {
      const child = holder.children[0]!;
      holder.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const m = o.material as THREE.MeshStandardMaterial;
          m.map?.dispose();
          m.dispose();
        }
      });
    }
    const shown = stickyNotes.slice(-9);
    const pinColors = [0xe86a8a, 0x5a8fd8, 0xf2a65a, 0x7ba872];
    shown.forEach((note, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const fresh = note.readAt == null;
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.4, 0.33),
        new THREE.MeshStandardMaterial({ map: noteTexture(note, fresh), roughness: 0.95 }),
      );
      paper.position.set(-0.46 + col * 0.46, 0.18 - row * 0.37, 0.01 + i * 0.0015);
      paper.rotation.z = ((i * 37) % 7 - 3) * 0.022;
      paper.castShadow = false;
      holder.add(paper);
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 12, 10),
        new THREE.MeshStandardMaterial({ color: pinColors[i % pinColors.length], roughness: 0.45 }),
      );
      pin.position.set(paper.position.x, paper.position.y + 0.15, 0.035);
      pin.castShadow = false;
      holder.add(pin);
    });
  }

  interface Activity {
    kind: "presence" | "petCare" | "catCare" | "idleTask" | "furniture" | "cook" | "note" | "dress" | "photos" | "feederRefill";
    mode: PresenceMode; // for presence activities
    task: IdleTaskId | null; // for idle tasks
    phase: "walk" | "perform";
    until: number; // perfNow when the perform phase ends (Infinity = held)
    face: number; // facing while performing
    sit: THREE.Vector3 | null; // exact seated/lying anchor (inside footprint)
    recorded: boolean;
    freezePet: boolean; // pet waits in place while she comes to it
    freezeCat: boolean; // 大橘 waits in place while she comes to it
    // furniture interactions (Kun tapped a piece and picked an action)
    action: FurnitureActionId | null;
    uid: string | null; // furniture uid being used (collision exemption)
    pose: "stand" | "sit" | "lie";
    poseY: number; // mover height while seated/lying on the piece
    standAt: THREE.Vector3 | null; // where to stand back up afterwards
    duration: number; // perform seconds
    serverKind: string | null; // diary/stat kind to record on perform
    say: string | null; // line when the perform starts
    // multi-stage activities (cook / pet care via kitchen / dress)
    stage: number;
    dish: DishId | null;
    outfit: OutfitId | null;
    noteId: string | null;
    autonomous: boolean;
    startedAt: number; // perfNow the perform phase began
    applied: boolean; // dress: outfit already swapped mid-spin
  }
  let activity: Activity | null = null;

  function perfNow(): number {
    return performance.now() / 1000;
  }

  function setState(next: CompanionState) {
    if (state === next) return;
    state = next;
    stateT = 0;
    updateOutfitVisual(); // sleeping -> pajamas, swimming -> ring off
    events.onStateChange(next);
    // every stop / start is a chance to persist where she is, so a
    // reload finds her in the same room doing the same kind of thing
    emitLocation();
    updateVisibility();
  }

  const ROOM_LABEL: Record<RoomId, string> = { bedroom: "卧室", living: "客厅", kitchen: "厨房", yard: "院子" };

  /** Persist her actual room/position/activity (deduped, seeded only). */
  function emitLocation() {
    if (!locationSeeded) return;
    const loc: CharacterLocation = {
      room: charRoom,
      x: Math.round(pos.x * 100) / 100,
      z: Math.round(pos.z * 100) / 100,
      facing: Math.round(facing * 100) / 100,
      activity: state,
      petRoom,
      petX: Math.round(petPos.x * 100) / 100,
      petZ: Math.round(petPos.z * 100) / 100,
      catRoom,
      catX: Math.round(catPos.x * 100) / 100,
      catZ: Math.round(catPos.z * 100) / 100,
    };
    const key = JSON.stringify(loc);
    if (key === lastEmittedLocation) return;
    lastEmittedLocation = key;
    events.onLocationChange(loc);
  }

  /** She (and her props/hearts/whale form) show only in her own room. */
  function updateVisibility() {
    const here = charRoom === viewRoom;
    charRoot.visible = here && state !== "swim";
    whale.group.visible = here && state === "swim";
    propsRoot.visible = here;
    heartsRoot.visible = here;
  }

  /** Doorway point she exits/enters a room through. */
  function doorway(room: RoomId): THREE.Vector3 {
    return room === "yard" ? new THREE.Vector3(-3.6, 0, 3.4) : new THREE.Vector3(-3.4, 0, 3.0);
  }

  function findItem(room: RoomId, type: string): PlacedItem | undefined {
    return layouts[room].find((i) => i.type === type);
  }

  function bedSpot(bedItem?: PlacedItem): { on: THREE.Vector3; front: THREE.Vector3; rotRad: number; uid: string } | null {
    const bed = bedItem ?? findItem("bedroom", "bed");
    if (!bed) return null;
    const rad = (bed.rot * Math.PI) / 180;
    const up = new THREE.Vector3(0, 1, 0);
    const center = new THREE.Vector3(bed.x, 0, bed.z);
    // lying down, her feet start toward the foot end so her head lands on
    // the pillow (offsets fit both the Polyfork hotel bed and the
    // procedural fallback bed)
    const on = center.clone().add(new THREE.Vector3(0, 0, 0.6).applyAxisAngle(up, rad));
    // stand-up point clear of the bed's collision footprint (half-depth
    // 1.45 + her radius), nudged aside if other furniture is in the way
    const frontRaw = center.clone().add(new THREE.Vector3(0, 0, 2.0).applyAxisAngle(up, rad));
    const free = resolveFreePoint("bedroom", layouts.bedroom, frontRaw, CHAR_RADIUS, bed.uid);
    const front = new THREE.Vector3(free.x, 0, free.z);
    return { on, front, rotRad: rad, uid: bed.uid };
  }

  /**
   * Walk to a point, routing around every furniture collision volume
   * (grid A* + line-of-sight smoothing). A destination inside a
   * footprint resolves to the nearest standable spot beside it, so she
   * never ends up standing inside a model. Returns false when the spot
   * is boxed in and unreachable.
   */
  function walkTo(
    p: THREE.Vector3,
    then: Pending = null,
    opts: { keepJourney?: boolean; exemptUid?: string | null } = {},
  ): boolean {
    if (!opts.keepJourney) journey = null;
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    sitY = 0;
    charRoot.rotation.x = 0;
    charRoot.rotation.z = 0;
    const exempt = opts.exemptUid ?? null;
    const path = findPath(charRoom, layouts[charRoom], pos, p, CHAR_RADIUS, exempt);
    if (path === null) {
      target = null;
      waypoints = [];
      pending = null;
      if (activity?.phase === "walk") activity = null;
      setState("idle");
      idleSince = perfNow();
      events.onSay("那边被家具挡住了，我过不去。");
      return false;
    }
    waypoints = path;
    walkExemptUid = exempt;
    const first = path[0];
    target = first ? new THREE.Vector3(first.x, 0, first.z) : p.clone().setY(0);
    pending = then;
    setState("walk");
    return true;
  }

  /**
   * Go to a spot that may be in another room: walk to this room's
   * doorway, step into the destination room at its doorway, then walk
   * on. The viewed room is never changed — if Kun is looking elsewhere
   * she simply leaves/enters off-screen; if he is watching her room she
   * walks out, and if he is watching the destination she walks in.
   * Only autonomous behaviour and explicit summons call this.
   */
  function travelTo(room: RoomId, at: THREE.Vector3, then: Pending = null) {
    if (room === charRoom) {
      walkTo(at, then);
      return;
    }
    journey = { destRoom: room, destPos: at.clone(), then };
    const door = doorway(charRoom);
    const freeDoor = resolveFreePoint(charRoom, layouts[charRoom], door, CHAR_RADIUS);
    if (!walkTo(new THREE.Vector3(freeDoor.x, 0, freeDoor.z), "exit", { keepJourney: true })) {
      journey = null;
    }
  }

  /** Stop whatever autonomous/presence activity is running (user wins). */
  function cancelActivity() {
    const act = activity;
    if (act?.kind === "dress" && act.applied && act.outfit) {
      events.onOutfitChanged(act.outfit);
    }
    activity = null;
    steamGroup.visible = false;
    sparkleGroup.visible = false;
    journey = null;
    waypoints = [];
    target = null;
    pending = null;
    hideProps();
    sitY = 0;
    charRoot.rotation.x = 0;
    charRoot.rotation.z = 0;
    // interrupted while sitting/lying on furniture: stand back up at the
    // approach point instead of remaining inside its collision volume
    if (act?.kind === "furniture" && act.pose !== "stand" && act.standAt && state !== "sleep") {
      pos.copy(act.standAt);
      charRoot.position.copy(pos);
    }
    if (
      state === "work" || state === "make" || state === "wait" ||
      state === "celebrate" || state === "care" || state === "task" ||
      state === "sit" || state === "lie" || state === "cook" ||
      state === "eat" || state === "dress"
    ) {
      setState("idle");
      idleSince = perfNow();
    }
  }

  /** The user just interacted: hold autonomous behaviour off for a while. */
  function userHold(seconds: number) {
    userHoldUntil = Math.max(userHoldUntil, perfNow() + seconds);
  }

  function startSleep(announce = true, bedItem?: PlacedItem) {
    const spot = bedSpot(bedItem);
    if (!spot) return;
    sleepBedUid = spot.uid;
    charRoom = "bedroom";
    activity = null;
    journey = null;
    hideProps();
    sitY = 0;
    pos.copy(spot.on);
    // the Polyfork hotel bed's mattress sits higher than the procedural
    // bed's did; the real model needs the extra lift or she sinks into it
    charRoot.position.set(spot.on.x, charModel ? 1.14 : 0.88, spot.on.z);
    charRoot.rotation.set(0, spot.rotRad, 0);
    charRoot.rotateX(-Math.PI / 2 + 0.12);
    setState("sleep");
    idleSince = perfNow();
    emitLocation();
    updateVisibility();
    if (announce) {
      events.onSleepStart();
      events.onSay(pick(LINES.sleep));
    }
  }

  function wakeInternal(announce = true) {
    if (state !== "sleep") return;
    charRoom = "bedroom";
    autoSleep = false;
    activity = null;
    journey = null;
    hideProps();
    sitY = 0;
    charRoot.scale.set(1, 1, 1);
    const bed = layouts.bedroom.find((i) => i.uid === sleepBedUid);
    const spot = bedSpot(bed);
    sleepBedUid = null;
    if (spot) pos.copy(spot.front);
    charRoot.rotation.set(0, facing, 0);
    charRoot.position.copy(pos);
    setState("idle");
    idleSince = perfNow();
    if (announce) {
      events.onWake();
      events.onSay(pick(LINES.wake));
    }
  }

  function startSwim(announce = true) {
    charRoom = "yard";
    activity = null;
    journey = null;
    hideProps();
    sitY = 0;
    pos.set(2.8, 0, 2.6);
    whale.group.position.set(2.8, 0.18, 2.6);
    setState("swim");
    idleSince = perfNow();
    emitLocation();
    updateVisibility();
    if (announce) {
      events.onSwimStart();
      events.onSay(pick(LINES.swim));
    }
  }

  function exitSwim(announce = true) {
    if (state !== "swim") return;
    charRoom = "yard";
    pos.set(2.8, 0, 4.6);
    facing = 0.8;
    charRoot.position.copy(pos);
    setState("idle");
    idleSince = perfNow();
    emitLocation();
    updateVisibility();
    if (announce) events.onSay("上岸啦，变回人形！");
  }

  function startPractice() {
    activity = null;
    hideProps();
    sitY = 0;
    setState("practice");
    stateT = 0;
    practiceHitAt = 0;
    idleSince = perfNow();
    events.onPracticeStart();
    events.onSay(pick(LINES.practice));
  }

  /* ----------------- presence + autonomous behaviour ----------------- */
  // Priority: user drag/interaction (userHoldUntil) > real presence mode
  // > autonomous pet care > random idle small tasks > plain wandering.

  function effectiveMode(): PresenceMode {
    if (presence.mode !== "idle" && presence.expiresAt <= Date.now()) return "idle";
    return presence.mode;
  }

  /** World point of a furniture-local offset (lx, lz) for a placed item. */
  function itemLocal(item: PlacedItem, lx: number, lz: number): THREE.Vector3 {
    const rad = (item.rot * Math.PI) / 180;
    const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rad);
    return new THREE.Vector3(
      THREE.MathUtils.clamp(item.x + v.x, -4.45, 4.45),
      0,
      THREE.MathUtils.clamp(item.z + v.z, -4.45, 4.45),
    );
  }

  function faceToward(from: THREE.Vector3, to: THREE.Vector3): number {
    return Math.atan2(to.x - from.x, to.z - from.z);
  }

  /** Approach point beside an item, on the side facing the room centre,
      clear of its (and every other piece's) collision footprint. */
  function approachBeside(
    room: RoomId,
    item: PlacedItem,
    dist: number,
  ): { at: THREE.Vector3; face: number } {
    const center = new THREE.Vector3(item.x, 0, item.z);
    const base = Math.atan2(-item.x, -item.z);
    const candidates: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = base + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4);
      candidates.push(
        new THREE.Vector3(center.x + Math.sin(a) * dist, 0, center.z + Math.cos(a) * dist),
      );
    }
    return pickApproach(room, item, candidates);
  }

  /** Pick the first candidate stand point she can actually reach: a
      piece boxed in by other furniture may have its front sealed off
      while a side is open, so try every side before giving up. */
  function pickApproach(
    room: RoomId,
    item: PlacedItem,
    candidates: THREE.Vector3[],
  ): { at: THREE.Vector3; face: number } {
    const center = new THREE.Vector3(item.x, 0, item.z);
    let fallback: THREE.Vector3 | null = null;
    let best: { at: THREE.Vector3; len: number } | null = null;
    for (const raw of candidates) {
      const free = resolveFreePoint(room, layouts[room], raw, CHAR_RADIUS, item.uid);
      const at = new THREE.Vector3(free.x, 0, free.z);
      if (!fallback) fallback = at;
      // the resolved point must clear the piece itself too
      if (circleCollides(room, layouts[room], at, CHAR_RADIUS)) continue;
      if (charRoom !== room) {
        // she will enter through the doorway; any clear side works
        return { at, face: faceToward(at, center) };
      }
      const path = findPath(room, layouts[room], pos, at, CHAR_RADIUS);
      if (!path) continue;
      let len = 0;
      let prev: Vec = pos;
      for (const step of path) {
        len += Math.hypot(step.x - prev.x, step.z - prev.z);
        prev = step;
      }
      if (!best || len < best.len) best = { at, len };
    }
    const at = best?.at ?? fallback ?? center;
    return { at, face: faceToward(at, center) };
  }

  /** Approach point near an item, preferring its local +z (front/user)
      side but falling back to sides/back when the front is boxed in. */
  function approachFront(
    room: RoomId,
    item: PlacedItem,
    extra = 0.62,
  ): { at: THREE.Vector3; face: number } {
    const def = CATALOG_BY_TYPE[item.type];
    const hw = (def?.w ?? 0.7) / 2 + extra;
    const hd = (def?.d ?? 0.7) / 2 + extra;
    return pickApproach(room, item, [
      itemLocal(item, 0, hd),
      itemLocal(item, hw, 0),
      itemLocal(item, -hw, 0),
      itemLocal(item, hw, hd),
      itemLocal(item, -hw, hd),
      itemLocal(item, 0, -hd),
    ]);
  }

  interface DeskSpot {
    room: RoomId;
    sit: THREE.Vector3;
    approach: THREE.Vector3;
    face: number;
    stand: THREE.Vector3;
    standApproach: THREE.Vector3;
    standFace: number;
  }

  function deskSpot(onlyDesk?: { room: RoomId; item: PlacedItem }): DeskSpot | null {
    const roomsToTry: RoomId[] = onlyDesk ? [onlyDesk.room] : ["bedroom", "living"];
    for (const room of roomsToTry) {
      const desk = onlyDesk ? onlyDesk.item : findItem(room, "desk");
      if (!desk) continue;
      const deskPos = new THREE.Vector3(desk.x, 0, desk.z);
      // nearest chair in the same room becomes her seat
      let chair: PlacedItem | undefined;
      let chairDist = Infinity;
      for (const item of layouts[room]) {
        if (item.type !== "chair" && item.type !== "stool") continue;
        const d = Math.hypot(item.x - desk.x, item.z - desk.z);
        if (d < chairDist) {
          chairDist = d;
          chair = item;
        }
      }
      let sit: THREE.Vector3;
      if (chair && chairDist < 2.4) {
        sit = new THREE.Vector3(chair.x, 0, chair.z);
        const toward = deskPos.clone().sub(sit).setY(0);
        if (toward.lengthSq() > 0.01) sit.add(toward.normalize().multiplyScalar(0.1));
      } else {
        // desk's user side is local +z, just clear of its footprint
        sit = itemLocal(desk, 0, (CATALOG_BY_TYPE.desk?.d ?? 0.85) / 2 + 0.42);
      }
      const away = sit.clone().sub(deskPos).setY(0);
      if (away.lengthSq() < 0.01) away.set(0, 0, 1);
      away.normalize();
      const approachRaw = sit.clone().add(away.multiplyScalar(0.85));
      const approachFree = resolveFreePoint(room, layouts[room], approachRaw, CHAR_RADIUS, chair?.uid ?? desk.uid);
      const approach = new THREE.Vector3(approachFree.x, 0, approachFree.z);
      const standRaw = itemLocal(desk, -0.6, (CATALOG_BY_TYPE.desk?.d ?? 0.85) / 2 + 0.78);
      const standFree = resolveFreePoint(room, layouts[room], standRaw, CHAR_RADIUS, desk.uid);
      const stand = new THREE.Vector3(standFree.x, 0, standFree.z);
      const standApproach = itemLocal(desk, -0.6, 2.0);
      return {
        room,
        sit,
        approach,
        face: faceToward(sit, deskPos),
        stand,
        standApproach,
        standFace: faceToward(stand, deskPos),
      };
    }
    return null;
  }

  function newActivity(partial: Partial<Activity>): Activity {
    return {
      kind: "presence",
      mode: "idle",
      task: null,
      phase: "walk",
      until: 0,
      face: 0.8,
      sit: null,
      recorded: false,
      freezePet: false,
      freezeCat: false,
      action: null,
      uid: null,
      pose: "stand",
      poseY: 0,
      standAt: null,
      duration: 10,
      serverKind: null,
      say: null,
      stage: 0,
      dish: null,
      outfit: null,
      noteId: null,
      autonomous: false,
      startedAt: 0,
      applied: false,
      ...partial,
    };
  }

  /**
   * Walk to an activity spot, crossing rooms through the doorway if
   * needed. This is her moving on her own — the viewed room is left
   * exactly as Kun set it.
   */
  function startActivity(act: Activity, room: RoomId, at: THREE.Vector3) {
    activity = act;
    hideProps();
    sitY = 0;
    // the perform spot itself must be standable (approach points are
    // already footprint-aware; this catches pet/waiting spots)
    const free = resolveFreePoint(room, layouts[room], at, CHAR_RADIUS, act.uid);
    const dest = new THREE.Vector3(free.x, 0, free.z);
    if (act.kind === "furniture" && !act.standAt) act.standAt = dest.clone();
    if (room === charRoom && pos.distanceTo(dest) < 0.25) {
      pos.copy(dest);
      beginPerform();
    } else {
      travelTo(room, dest, "activity");
    }
  }

  const IDLE_TASK_LINES: Record<IdleTaskId, string> = {
    read: "这本书，看到哪儿啦……",
    tea: "热茶配发呆，绝配。",
    water: "喝饱水，快快长大哦。",
    playPet: "来玩一会儿嘛，小家伙。",
    playCat: "大橘，过来摸摸下巴。",
    yard: "院子里的风，好舒服。",
  };

  function beginPerform() {
    const act = activity;
    if (!act) return;
    act.phase = "perform";
    const now = perfNow();
    act.startedAt = now;
    facing = act.face;
    hideProps();
    if (act.kind === "presence" && act.mode === "working") {
      if (act.sit) pos.copy(act.sit);
      sitY = charModel ? 0.34 : 0.3;
      act.until = Infinity;
      setState("work");
    } else if (act.kind === "presence" && act.mode === "making") {
      act.until = Infinity;
      makeGroup.visible = true;
      setState("make");
    } else if (act.kind === "presence" && act.mode === "waiting") {
      act.until = now + 4.5;
      phoneGroup.visible = true;
      setState("wait");
    } else if (act.kind === "presence" && act.mode === "milestone") {
      act.until = now + 8;
      celebrateSpin = 0;
      peaceGroup.visible = true;
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.1, 0)), 5);
      setState("celebrate");
    } else if (act.kind === "petCare" && act.stage === 0) {
      // kitchen first: she prepares the pet's portion at the counter
      act.until = now + 3.5;
      bowlProp.visible = true;
      setState("cook");
    } else if (act.kind === "petCare") {
      act.until = now + 5;
      bowlProp.visible = true;
      spawnHearts(petPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 3);
      setState("care");
      if (!act.recorded) {
        act.recorded = true;
        lastPetCareAttempt = now;
        events.onPetCare();
      }
    } else if (act.kind === "catCare") {
      act.until = now + 5;
      bowlProp.visible = true;
      catEatUntil = now + 5;
      spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
      setState("care");
      if (!act.recorded) {
        act.recorded = true;
        lastCatCareAttempt = now;
        events.onCatCare();
      }
    } else if (act.kind === "cook" && act.stage === 0) {
      act.until = now + 6.5;
      panProp.visible = true;
      steamGroup.visible = true;
      if (act.sit) steamGroup.position.copy(act.sit);
      setState("cook");
    } else if (act.kind === "cook") {
      // served at the dining table: sit and eat, pet gets its portion
      act.until = now + 6;
      if (act.pose !== "stand" && act.sit) pos.copy(act.sit);
      sitY = act.poseY;
      plateProp.visible = true;
      if (petKind) bowlProp.visible = true;
      eatT = now;
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 3);
      setState(act.pose === "sit" ? "eat" : "task");
    } else if (act.kind === "note") {
      act.until = now + 5;
      const note = stickyNotes.find((n) => n.id === act.noteId);
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.05, 0)), 4);
      if (note) {
        const excerpt = note.text.length > 18 ? `${note.text.slice(0, 18)}……` : note.text;
        events.onSay(`Kun 写道：「${excerpt}」嘿嘿，看到了。`);
      }
      setState("task");
      if (!act.recorded && act.noteId) {
        act.recorded = true;
        events.onNoteRead(act.noteId);
      }
    } else if (act.kind === "photos") {
      act.until = now + 6;
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 3);
      events.onSay(pick([
        "这张是搬进新家那天，家还空空的呢。",
        "圣诞布置那张，彩灯亮起来最好看了。",
        "白泽的小窝，它睡得可香了。",
        "泳池里变成胖鲸鱼那张，不许笑我。",
      ]));
      setState("task");
    } else if (act.kind === "feederRefill") {
      act.until = now + 4;
      bowlProp.visible = true;
      setState("care");
    } else if (act.kind === "dress") {
      act.until = now + 4.2;
      act.applied = false;
      sparkleGroup.visible = true;
      setState("dress");
    } else if (act.kind === "furniture") {
      act.until = now + act.duration;
      if (act.pose !== "stand" && act.sit) {
        // settle onto the anchor inside the piece's footprint — the one
        // place her body is allowed to overlap the model, by design
        pos.copy(act.sit);
      }
      sitY = act.poseY;
      if (act.action === "read") bookProp.visible = true;
      if (act.action === "tea") cupProp.visible = true;
      if (act.action === "water") canProp.visible = true;
      if (act.say) events.onSay(act.say);
      if (act.pose === "lie") {
        charRoot.position.set(pos.x, act.poseY, pos.z);
        charRoot.rotation.set(0, act.face, 0);
        charRoot.rotateX(-Math.PI / 2 + 0.14);
        setState("lie");
      } else if (act.action === "work") {
        setState("work");
      } else if (act.pose === "sit") {
        setState("sit");
      } else {
        setState("task");
      }
      // lamp/TV state flips when she reaches the piece, not when tapped
      if (act.uid && (act.action === "toggleLamp" || act.action === "toggleTv" || act.action === "watch")) {
        devices[act.uid] = act.serverKind === "lampOn" || act.serverKind === "tvOn" || act.action === "watch";
        applyDeviceLighting();
      }
      if (!act.recorded) {
        act.recorded = true;
        if (act.serverKind) events.onFurnitureAction(act.serverKind, act.uid ?? undefined);
      }
    } else if (act.kind === "idleTask" && act.task) {
      act.until = now + 8.5;
      if (act.task === "read") bookProp.visible = true;
      if (act.task === "tea") cupProp.visible = true;
      if (act.task === "water") canProp.visible = true;
      if (act.task === "playCat") {
        catPurrUntil = now + 8.5;
        spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 4);
      }
      if (act.task === "playPet") {
        spawnHearts(petPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 3);
        // a youth-or-older pet fetches a ball in the yard
        if (charRoom === "yard" && petStage !== "juvenile") {
          petPlayAt = new THREE.Vector3(-1.2 + Math.random() * 2.4, 0, 0.6 + Math.random() * 1.8);
          ballProp.position.copy(petPlayAt);
          ballProp.visible = true;
          petPlayUntil = now + 8;
        }
      }
      events.onSay(IDLE_TASK_LINES[act.task]);
      setState("task");
      if (!act.recorded) {
        act.recorded = true;
        events.onIdleTask(act.task);
      }
    }
    idleSince = now;
    emitLocation();
    updateVisibility();
  }

  function finishActivity() {
    const act = activity;
    // multi-stage activities advance instead of ending
    if (act?.kind === "cook" && act.stage === 0) {
      act.stage = 1;
      act.phase = "walk";
      act.recorded = false;
      steamGroup.visible = false;
      hideProps();
      const spot = diningSpot();
      act.sit = spot.seat;
      act.pose = spot.seat ? "sit" : "stand";
      act.poseY = spot.seat ? 0.34 : 0;
      act.face = spot.face;
      act.standAt = spot.approach.clone();
      events.onSay("做好啦，端到餐桌边慢慢吃。");
      startActivity(act, "kitchen", spot.approach);
      return;
    }
    if (act?.kind === "petCare" && act.stage === 0) {
      act.stage = 1;
      act.phase = "walk";
      hideProps();
      const dir = petRoom === charRoom ? pos.clone().sub(petPos).setY(0) : new THREE.Vector3(0.6, 0, 0.6);
      if (dir.lengthSq() < 0.01) dir.set(0.6, 0, 0.6);
      dir.normalize();
      const at = petPos.clone().add(dir.multiplyScalar(0.85));
      at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
      at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
      act.face = faceToward(at, petPos);
      act.freezePet = true;
      startActivity(act, petRoom, at);
      return;
    }
    if (act?.kind === "cook" && act.stage === 1 && act.dish && !act.recorded) {
      act.recorded = true;
      events.onCooked(act.dish, act.autonomous);
    }
    if (act?.kind === "feederRefill" && !act.recorded) {
      act.recorded = true;
      events.onFeederRefill();
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 2);
    }
    if (act?.kind === "dress" && act.outfit) {
      if (!act.applied) {
        chosenOutfit = act.outfit;
        updateOutfitVisual();
      }
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.05, 0)), 4);
      events.onSay("换好啦，好看吗？");
      events.onOutfitChanged(act.outfit);
    }
    activity = null;
    steamGroup.visible = false;
    sparkleGroup.visible = false;
    hideProps();
    sitY = 0;
    charRoot.rotation.x = 0;
    charRoot.rotation.z = 0;
    // stand back up beside the furniture, clear of its footprint
    if ((act?.kind === "furniture" || act?.kind === "cook") && act.pose !== "stand" && act.standAt) {
      pos.copy(act.standAt);
      charRoot.position.copy(pos);
      facing = 0.8;
    }
    if (act?.kind === "presence" && act.mode === "milestone") {
      milestoneDoneKey = String(presence.updatedAt);
    }
    if (act?.kind === "idleTask" || act?.kind === "petCare" || act?.kind === "catCare" || act?.kind === "cook" || act?.kind === "note" || act?.kind === "feederRefill") {
      nextIdleTaskAt = perfNow() + 40 + Math.random() * 35;
    }
    if (state !== "sleep" && state !== "swim") {
      setState("idle");
      idleSince = perfNow();
    }
  }

  function startPresenceActivity(mode: PresenceMode) {
    if (mode === "working" || mode === "making") {
      const spot = deskSpot();
      if (!spot) {
        // no desk anywhere: work/make at the room centre rather than nowhere
        const at = new THREE.Vector3(0.4, 0, 0.6);
        startActivity(
          newActivity({ mode, face: 0.8, sit: mode === "working" ? at.clone() : null }),
          charRoom === "yard" || charRoom === "kitchen" ? "bedroom" : charRoom,
          at,
        );
        return;
      }
      if (mode === "working") {
        startActivity(
          newActivity({ mode, face: spot.face, sit: spot.sit }),
          spot.room,
          spot.approach,
        );
      } else {
        startActivity(
          newActivity({ mode, face: spot.standFace }),
          spot.room,
          spot.stand,
        );
      }
      return;
    }
    if (mode === "waiting") {
      // pace between points, pause to check her phone, sometimes the pet
      if (petKind && petRoom === charRoom && Math.random() < 0.35) {
        const at = petPos.clone().add(new THREE.Vector3(0.85, 0, 0.55));
        at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
        at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
        startActivity(
          newActivity({ mode, face: faceToward(at, petPos), freezePet: true }),
          charRoom,
          at,
        );
        return;
      }
      // pacing spots in each room's open circulation area, clear of
      // the furniture groupings in the realistic layout
      const points: Array<[number, number]> =
        charRoom === "yard"
          ? [[-1.6, 1.6], [0.2, 4.2], [-2.6, -0.4], [0.6, 0.4]]
          : charRoom === "living"
            ? [[-2.6, 2.7], [2.9, 0.6], [-3.5, -3.5], [0.6, 2.2]]
            : charRoom === "kitchen"
              ? [[-2.4, 1.8], [0.4, -2.2], [3.4, 3.2], [-0.8, 0.8]]
              : [[0.7, 1.7], [2.6, 0.7], [-0.7, -1.2], [1.4, 3.3]];
      const far = points
        .map(([x, z]) => new THREE.Vector3(x, 0, z))
        .filter((p) => p.distanceTo(pos) > 1.6);
      const at = far[Math.floor(Math.random() * far.length)] ?? new THREE.Vector3(0, 0, 1.5);
      startActivity(newActivity({ mode, face: 0.8 }), charRoom, at);
      return;
    }
    if (mode === "milestone") {
      activity = newActivity({ mode, face: 0.8 });
      beginPerform();
      return;
    }
    if (mode === "sleeping") {
      if (state === "sleep") return;
      autoSleep = true;
      nightSleepDone = true;
      sleepBedUid = null;
      const spot = bedSpot();
      if (spot && !editor && !charDrag) travelTo("bedroom", spot.front, "sleep");
    }
  }

  /* ------------------------------ 大橘 routine ------------------------------ */

  const CAT_RADIUS = 0.3;
  const INDOOR_ROOMS: RoomId[] = ["bedroom", "living", "kitchen"];

  function findCatBed(): { room: RoomId; item: PlacedItem } | null {
    for (const room of INDOOR_ROOMS) {
      const item = layouts[room].find((i) => i.type === "catbed");
      if (item) return { room, item };
    }
    return null;
  }

  /** Send 大橘 walking to a spot, crossing rooms through the doorway
      the way 白泽 does. The viewed room never changes. */
  function catGoTo(room: RoomId, dest: THREE.Vector3, mode: CatMode, seconds: number) {
    if (catRoom !== room) {
      catRoom = room;
      const doorFree = resolveFreePoint(
        room, layouts[room],
        doorway(room).add(new THREE.Vector3(0.45, 0, -0.35)), CAT_RADIUS,
      );
      catPos.set(doorFree.x, 0, doorFree.z);
      catWaypoints = [];
      emitLocation();
    }
    catMode = mode;
    catTarget = dest.clone();
    catUntil = perfNow() + seconds;
  }

  function callCatToNest() {
    const nest = findCatBed();
    if (!nest) {
      events.onSay("大橘的猫窝不见啦，先在布置里给它放一个吧。");
      return;
    }
    catNestUid = nest.item.uid;
    events.onSay("大橘，回窝睡觉啦。");
    catGoTo(nest.room, new THREE.Vector3(nest.item.x, 0, nest.item.z), "sleep", 150);
  }

  /** Pick 大橘's next occupation. Cats sleep a lot; that is the job. */
  function chooseCatMode(now: number) {
    const isNight = currentHour >= 23 || currentHour < 6.5;
    const roll = Math.random();
    catNestUid = null;
    if (catSatiety < 35 && roll < 0.55) {
      // hungry: sit and stare at 傻妞 until she notices (she will)
      catMode = "sit";
      catTarget = null;
      catUntil = now + 14 + Math.random() * 10;
      return;
    }
    const sleepW = isNight ? 0.55 : 0.34;
    if (roll < sleepW) {
      const nest = findCatBed();
      if (nest && Math.random() < 0.8) {
        catNestUid = nest.item.uid;
        catGoTo(nest.room, new THREE.Vector3(nest.item.x, 0, nest.item.z), "sleep", 60 + Math.random() * 90);
      } else {
        // curl up wherever it happens to be, as is tradition
        catMode = "sleep";
        catTarget = null;
        catUntil = now + 50 + Math.random() * 80;
      }
      return;
    }
    if (roll < sleepW + 0.3) {
      // amble somewhere: usually this room, sometimes another indoor one
      const room = Math.random() < 0.3
        ? INDOOR_ROOMS[Math.floor(Math.random() * INDOOR_ROOMS.length)]!
        : catRoom;
      const dest = new THREE.Vector3(-3.6 + Math.random() * 7.2, 0, -3.4 + Math.random() * 7.4);
      const free = resolveFreePoint(room, layouts[room], dest, CAT_RADIUS);
      // now and then, for no reason anyone can see, the zoomies: the
      // same amble, done at a flat-out sprint, dignity forgotten
      if (Math.random() < 0.14) catZoomUntil = now + 2.5 + Math.random() * 2;
      catGoTo(room, new THREE.Vector3(free.x, 0, free.z), "wander", 40);
      return;
    }
    if (roll < sleepW + 0.44) {
      catMode = "groom";
      catTarget = null;
      catUntil = now + 9 + Math.random() * 7;
      return;
    }
    if (roll < sleepW + 0.56 && charRoom !== "yard" && state !== "sleep") {
      // trail 傻妞 for a while, at a dignified cat distance
      if (catRoom !== charRoom) {
        catGoTo(charRoom, pos.clone(), "follow", 25 + Math.random() * 20);
      } else {
        catMode = "follow";
        catTarget = null;
        catUntil = now + 25 + Math.random() * 20;
      }
      return;
    }
    catMode = Math.random() < 0.3 ? "stretch" : "sit";
    catTarget = null;
    catUntil = now + (catMode === "stretch" ? 4 : 12 + Math.random() * 12);
  }

  /** Body radius grows a little with the stage (collision stays sane). */
  function petRadius(): number {
    return petStage === "mythic" ? 0.38 : petStage === "adult" ? 0.34 : PET_RADIUS;
  }
  function petScale(): number {
    return petStage === "mythic" ? 1.24 : petStage === "adult" ? 1.12 : petStage === "youth" ? 1 : 0.88;
  }

  /** The automatic feeder wherever Kun placed it (kitchen by default). */
  function findFeeder(): { room: RoomId; item: PlacedItem; at: THREE.Vector3; face: number } | null {
    for (const room of ROOMS) {
      const item = layouts[room].find((i) => i.type === "petfeeder");
      if (!item) continue;
      const at = itemLocal(item, 0, 0.95);
      return { room, item, at, face: faceToward(at, new THREE.Vector3(item.x, 0, item.z)) };
    }
    return null;
  }

  /** Refresh every feeder model's stock level, light and Christmas bow. */
  function applyFeederVisuals() {
    const ratio = feederCapacity > 0 ? Math.max(0, Math.min(1, feederStock / feederCapacity)) : 0;
    for (const room of ROOMS) {
      for (const child of rooms[room].furniture.children) {
        if (child.userData.type !== "petfeeder") continue;
        const food = child.getObjectByName("feeder-food") as THREE.Mesh | undefined;
        if (food) {
          food.scale.y = Math.max(0.04, ratio);
          food.position.y = 0.26 + 0.2 * ratio;
        }
        const light = child.getObjectByName("feeder-light") as THREE.Mesh | undefined;
        if (light) {
          const m = light.material as THREE.MeshStandardMaterial;
          const low = feederStock <= 25;
          m.emissive.set(low ? 0xe85a5a : 0x5ab06a);
          m.color.set(low ? 0xf4d8d8 : 0xd8f4d8);
        }
        const xmas = child.getObjectByName("feeder-xmas");
        if (xmas) xmas.visible = christmasOn;
      }
    }
  }

  /** Send the pet to the feeder to eat a portion. Runs whatever she
      is doing — working, making, waiting or sleeping. */
  function startFeederTrip(manual = false) {
    const feeder = findFeeder();
    if (!petKind || !feeder || petTrip || petDrag) return false;
    petHoldPos = null; // going to eat overrides staying where it was put
    lastFeederAttempt = perfNow();
    const name = petKind === "baize" ? "白泽" : "缸盆小鱼";
    events.onSay(manual ? `${name}，去喂食器吃点东西吧。` : `${name}饿啦，自己去喂食器开饭咯。`);
    if (petRoom !== feeder.room) {
      // trot through the doorway into the feeder's room, like following her
      petRoom = feeder.room;
      const doorFree = resolveFreePoint(
        feeder.room, layouts[feeder.room],
        doorway(feeder.room).add(new THREE.Vector3(0.45, 0, -0.35)), petRadius(),
      );
      petPos.set(doorFree.x, 0, doorFree.z);
      petWaypoints = [];
      emitLocation();
    }
    petTrip = { room: feeder.room, at: feeder.at, phase: "go", until: 0, manual };
    return true;
  }

  /** She walks to the feeder and refills its stock. */
  function startFeederRefill(manual = false) {
    const feeder = findFeeder();
    if (!feeder || editor || charDrag) return false;
    if (manual) {
      cancelActivity();
      if (state === "sleep") wakeInternal(false);
      if (state === "swim") exitSwim(false);
      userHold(40);
    }
    events.onSay("喂食器的粮不多了，我去给它补满。");
    const at = itemLocal(feeder.item, 0.42, 1.05);
    startActivity(
      newActivity({ kind: "feederRefill", face: faceToward(at, new THREE.Vector3(feeder.item.x, 0, feeder.item.z)), uid: feeder.item.uid }),
      feeder.room,
      at,
    );
    return true;
  }

  function petCareEligible(): boolean {
    if (!petKind || petSatiety >= 35) return false;
    if (perfNow() - lastPetCareAttempt < 45) return false;
    return true;
  }

  function startPetCare() {
    const name = petKind === "baize" ? "白泽" : "缸盆小鱼";
    // she prepares its portion in the kitchen first, then carries it over
    const prep = findItem("kitchen", "counter") ?? findItem("kitchen", "stove");
    if (prep) {
      events.onSay(`${name}饿啦，我去厨房给你做吃的。`);
      const { at, face } = approachFront("kitchen", prep, 0.55);
      startActivity(
        newActivity({ kind: "petCare", stage: 0, face, freezePet: true }),
        "kitchen",
        at,
      );
      return;
    }
    events.onSay(`${name}饿啦，我来喂你。`);
    const dir = petRoom === charRoom ? pos.clone().sub(petPos).setY(0) : new THREE.Vector3(0.6, 0, 0.6);
    if (dir.lengthSq() < 0.01) dir.set(0.6, 0, 0.6);
    dir.normalize();
    const at = petPos.clone().add(dir.multiplyScalar(0.85));
    at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
    at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
    startActivity(
      newActivity({ kind: "petCare", stage: 1, face: faceToward(at, petPos), freezePet: true }),
      petRoom,
      at,
    );
  }

  /** She walks over to hungry 大橘 and feeds it where it is. */
  function startCatCare() {
    events.onSay("大橘饿啦，我来给你添猫粮。");
    const dir = catRoom === charRoom ? pos.clone().sub(catPos).setY(0) : new THREE.Vector3(0.6, 0, 0.6);
    if (dir.lengthSq() < 0.01) dir.set(0.6, 0, 0.6);
    dir.normalize();
    const at = catPos.clone().add(dir.multiplyScalar(0.8));
    at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
    at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
    startActivity(
      newActivity({ kind: "catCare", face: faceToward(at, catPos), freezeCat: true }),
      catRoom,
      at,
    );
  }

  function catCareEligible(): boolean {
    if (catSatiety >= 35) return false;
    if (perfNow() - lastCatCareAttempt < 60) return false;
    return true;
  }

  /* ---------------- kitchen / notes / wardrobe starters ---------------- */

  const DISH_LINES: Record<DishId, string> = {
    riceball: "捏海苔饭团，三角形的哦。",
    cake: "草莓蛋糕，奶油要抹得厚厚的。",
    tea: "煮一壶热茶，慢慢来。",
    gingerbread: "烤姜饼，圣诞的味道飘出来啦。",
  };
  const DISH_FOOD_COLOR: Record<DishId, number> = {
    riceball: 0xf7ecda, cake: 0xf6d9e8, tea: 0xb5763a, gingerbread: 0xa86a34,
  };

  /** Dining seat in the kitchen: chair by the table, else beside it. */
  function diningSpot(): { seat: THREE.Vector3 | null; approach: THREE.Vector3; face: number } {
    const table = findItem("kitchen", "diningtable") ?? findItem("kitchen", "roundtable");
    if (!table) {
      const at = new THREE.Vector3(0.4, 0, 0.8);
      return { seat: null, approach: at, face: 0.8 };
    }
    const tablePos = new THREE.Vector3(table.x, 0, table.z);
    let chair: PlacedItem | undefined;
    let best = Infinity;
    for (const item of layouts.kitchen) {
      if (item.type !== "chair" && item.type !== "stool") continue;
      const d = Math.hypot(item.x - table.x, item.z - table.z);
      if (d < best) { best = d; chair = item; }
    }
    if (chair && best < 2.2) {
      const seat = new THREE.Vector3(chair.x, 0, chair.z);
      const away = seat.clone().sub(tablePos).setY(0);
      if (away.lengthSq() < 0.01) away.set(0, 0, 1);
      away.normalize();
      const approachRaw = seat.clone().add(away.multiplyScalar(0.85));
      const free = resolveFreePoint("kitchen", layouts.kitchen, approachRaw, CHAR_RADIUS, chair.uid);
      return { seat, approach: new THREE.Vector3(free.x, 0, free.z), face: faceToward(seat, tablePos) };
    }
    const { at, face } = approachBeside("kitchen", table, 1.25);
    return { seat: null, approach: at, face };
  }

  function startCooking(dish: DishId, autonomous: boolean) {
    if (editor || charDrag) return;
    cancelActivity();
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    if (!autonomous) userHold(60);
    lastCookAttempt = perfNow();
    const stove = findItem("kitchen", "stove") ?? findItem("kitchen", "counter");
    const foodMat = (panProp.getObjectByName("pan-food") as THREE.Mesh | undefined)
      ?.material as THREE.MeshStandardMaterial | undefined;
    if (foodMat) foodMat.color.set(DISH_FOOD_COLOR[dish]);
    const plateMat = (plateProp.getObjectByName("plate-food") as THREE.Mesh | undefined)
      ?.material as THREE.MeshStandardMaterial | undefined;
    if (plateMat) plateMat.color.set(DISH_FOOD_COLOR[dish]);
    events.onSay(autonomous ? `肚子饿了，自己做点吃的。${DISH_LINES[dish]}` : DISH_LINES[dish]);
    if (!stove) {
      events.onSay("厨房里没有灶台啦，先布置一下吧。");
      return;
    }
    const { at, face } = approachFront("kitchen", stove, 0.5);
    const top = itemLocal(stove, -0.27, 0.18);
    top.y = 1.0;
    startActivity(
      newActivity({ kind: "cook", stage: 0, dish, autonomous, face, sit: top, uid: stove.uid }),
      "kitchen",
      at,
    );
  }

  function startReadNote(note: StickyNote, manual: boolean) {
    if (editor || charDrag) return;
    cancelActivity();
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    if (manual) userHold(30);
    events.onSay("留言板上有新纸条，我去看看。");
    startActivity(
      newActivity({ kind: "note", noteId: note.id, face: Math.PI }),
      "living",
      new THREE.Vector3(-2.95, 0, -3.8),
    );
  }

  function startPhotos() {
    cancelActivity();
    userHold(30);
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    startActivity(
      newActivity({ kind: "photos", face: Math.PI }),
      "living",
      new THREE.Vector3(3.68, 0, -3.8),
    );
  }

  function startChangeOutfit(outfit: OutfitId) {
    if (editor || charDrag) return;
    if (outfit === chosenOutfit && state !== "sleep") {
      events.onSay("这套正穿着呢，好看吧？");
      return;
    }
    cancelActivity();
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    userHold(45);
    pendingOutfit = outfit;
    const wardrobe = findItem("bedroom", "wardrobe");
    events.onSay("去衣柜换一套，等我一下。");
    if (wardrobe) {
      // stand at the front corner: dead-centre in front of a tall wardrobe
      // on the open side hides her from the diorama camera
      const corner = itemLocal(wardrobe, 1.05, 0.95);
      const free = resolveFreePoint("bedroom", layouts.bedroom, corner, CHAR_RADIUS, wardrobe.uid);
      const at = new THREE.Vector3(free.x, 0, free.z);
      const face = faceToward(at, new THREE.Vector3(wardrobe.x, 0, wardrobe.z));
      startActivity(
        newActivity({ kind: "dress", outfit, face, uid: wardrobe.uid }),
        "bedroom",
        at,
      );
    } else {
      startActivity(
        newActivity({ kind: "dress", outfit, face: Math.PI / 2 }),
        "bedroom",
        new THREE.Vector3(3.5, 0, 0.1),
      );
    }
  }

  function startIdleTask() {
    // idle life happens where she actually is, not where Kun is looking
    const room = charRoom;
    const items = layouts[room];
    const has = (types: string[]) => items.find((i) => types.includes(i.type));
    interface Candidate { task: IdleTaskId; room: RoomId; at: THREE.Vector3; face: number; freezePet?: boolean; freezeCat?: boolean }
    const candidates: Candidate[] = [];
    const shelf = has(["bookshelf"]);
    if (shelf) {
      const at = itemLocal(shelf, 0, 1.0);
      candidates.push({ task: "read", room, at, face: faceToward(at, new THREE.Vector3(shelf.x, 0, shelf.z)) });
    }
    const table = has(["roundtable", "diningtable", "coffeetable"]);
    if (table) {
      const def = CATALOG_BY_TYPE[table.type];
      const { at, face } = approachBeside(room, table, Math.max(def?.w ?? 1, def?.d ?? 1) / 2 + 0.62);
      candidates.push({ task: "tea", room, at, face });
    }
    const plant = has(["plantbig", "plantsmall", "plantstand"]);
    if (plant) {
      const def = CATALOG_BY_TYPE[plant.type];
      const { at, face } = approachBeside(room, plant, Math.max(def?.w ?? 0.6, def?.d ?? 0.6) / 2 + 0.58);
      candidates.push({ task: "water", room, at, face });
    }
    if (petKind && petRoom === room) {
      const at = petPos.clone().add(new THREE.Vector3(0.85, 0, 0.55));
      at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
      at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
      candidates.push({ task: "playPet", room, at, face: faceToward(at, petPos), freezePet: true });
    }
    if (catRoom === room || (room !== "yard" && Math.random() < 0.35)) {
      // she goes to wherever 大橘 is (it will not come when called,
      // being a cat); it stays put while she fusses over it
      const at = catPos.clone().add(new THREE.Vector3(0.8, 0, 0.6));
      at.x = THREE.MathUtils.clamp(at.x, -4.45, 4.45);
      at.z = THREE.MathUtils.clamp(at.z, -4.45, 4.45);
      candidates.push({ task: "playCat", room: catRoom, at, face: faceToward(at, catPos), freezeCat: true });
    }
    if (room === "yard") {
      candidates.push({ task: "yard", room, at: new THREE.Vector3(-1.5, 0, 0.9), face: 0.8 });
    } else if (Math.random() < 0.2) {
      candidates.push({ task: "yard", room: "yard", at: new THREE.Vector3(-1.5, 0, 0.9), face: 0.8 });
    }
    if (!candidates.length) {
      nextIdleTaskAt = perfNow() + 30;
      return;
    }
    const fresh = candidates.filter((c) => c.task !== lastIdleTaskId);
    const pool = fresh.length ? fresh : candidates;
    // her whims follow the time of day, the way a real routine does:
    // tea in the morning, books and tea again in the evening, outdoors
    // and plants in the afternoon — weighted, never guaranteed
    const weight = (c: Candidate): number => {
      if (currentHour >= 7 && currentHour < 10) return c.task === "tea" ? 3 : 1;
      if (currentHour >= 13 && currentHour < 17) return c.task === "yard" || c.task === "water" ? 2 : 1;
      if (currentHour >= 19 && currentHour < 23) return c.task === "read" || c.task === "tea" ? 2 : 1;
      return 1;
    };
    const weighted = pool.flatMap((c) => Array.from({ length: weight(c) }, () => c));
    const pickTask = weighted[Math.floor(Math.random() * weighted.length)]!;
    startActivity(
      newActivity({ kind: "idleTask", task: pickTask.task, face: pickTask.face, freezePet: !!pickTask.freezePet, freezeCat: !!pickTask.freezeCat }),
      pickTask.room,
      pickTask.at,
    );
  }

  /* --------------------- furniture interactions --------------------- */
  // Kun taps a piece (menu in App) and picks an action: she walks to
  // the piece's interaction anchor — approach point outside its
  // collision footprint, sit/lie anchor inside it — and uses it.

  const SIT_Y: Record<string, number> = {
    chair: 0.34, stool: 0.34, armchair: 0.44, sofa: 0.48,
    beanbag: 0.3, cushion: 0.04, bed: 0.46, rug: 0.02, roundrug: 0.02,
  };

  function deviceEffectiveOn(uid: string): boolean {
    const manual = devices[uid];
    if (typeof manual === "boolean") return manual;
    return nightFactor > 0.45; // automatic: lamps/TV glow after dark
  }

  function interactWith(target: InteractTarget, action: FurnitureActionId) {
    if (target.kind === "fixture") {
      if (action === "readNote") {
        const unread = [...stickyNotes].reverse().find((n) => n.readAt == null)
          ?? stickyNotes[stickyNotes.length - 1];
        if (unread) startReadNote(unread, true);
        else events.onSay("留言板还空着，Kun 给我留一张纸条吧。");
        return;
      }
      if (action === "photos") {
        startPhotos();
        return;
      }
      cancelActivity();
      if (action === "swim") {
        userHold(45);
        if (state === "swim") exitSwim(true);
        else travelTo("yard", new THREE.Vector3(2.8, 0, 4.55), "swim");
      } else if (action === "practice") {
        userHold(30);
        travelTo("yard", new THREE.Vector3(3.3, 0, -1.55), "practice");
      } else if (action === "chest") {
        userHold(30);
        if (charRoom === "yard") walkTo(new THREE.Vector3(-2.3, 0, -1.5), "chest");
        else travelTo("yard", new THREE.Vector3(-2.3, 0, -1.5), "chest");
      }
      return;
    }
    if (action === "callCat") {
      callCatToNest();
      return;
    }
    if (action === "feederRefill") {
      startFeederRefill(true);
      return;
    }
    if (action === "feederEat") {
      if (!startFeederTrip(true)) events.onSay("喂食器里没粮啦，先让傻妞补一下吧。");
      return;
    }
    const room = target.room;
    const item = layouts[room].find((i) => i.uid === target.uid);
    if (!item) return;
    const rad = (item.rot * Math.PI) / 180;
    const def = CATALOG_BY_TYPE[item.type];
    const maxHalf = Math.max(def?.w ?? 0.7, def?.d ?? 0.7) / 2;

    if (action === "wake") {
      wakeInternal(true);
      userHold(600);
      return;
    }
    if (action === "sleep") {
      cancelActivity();
      userHold(600);
      if (state === "sleep") {
        wakeInternal(true);
        return;
      }
      const spot = bedSpot(item);
      if (spot) {
        sleepBedUid = item.uid;
        travelTo("bedroom", spot.front, "sleep");
      }
      return;
    }

    cancelActivity();
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);

    const base = newActivity({
      kind: "furniture",
      action,
      uid: item.uid,
      serverKind: action,
    });
    let approach: THREE.Vector3;
    switch (action) {
      case "sit": {
        if (item.type === "rug" || item.type === "roundrug") {
          const at = itemLocal(item, 0, 0);
          base.sit = at;
          base.face = 0.8;
          approach = at;
        } else if (item.type === "bed") {
          base.sit = itemLocal(item, 0.45, 1.12);
          base.face = rad;
          approach = approachFront(room, item, 0.8).at;
        } else {
          const lx = item.type === "sofa" ? -0.45 : 0;
          base.sit = itemLocal(item, lx, 0.05);
          base.face = rad;
          approach = approachFront(room, item, 0.66).at;
        }
        base.pose = "sit";
        base.poseY = SIT_Y[item.type] ?? 0.3;
        base.duration = 25;
        base.say = pick(["坐下歇一会儿。", "这个位置最舒服啦。", "晃晃脚，放松一下。"]);
        break;
      }
      case "lie": {
        base.sit = itemLocal(item, 0, 0.05);
        base.face = item.type === "sofa" ? rad + Math.PI / 2 : rad;
        base.pose = "lie";
        base.poseY = item.type === "sofa" ? 0.68 : 0.4;
        base.duration = 25;
        base.say = "躺一会儿，就一会儿……";
        approach = approachFront(room, item, 0.7).at;
        break;
      }
      case "work": {
        const spot = deskSpot({ room, item });
        if (!spot) return;
        base.sit = spot.sit;
        base.face = spot.face;
        base.pose = "sit";
        base.poseY = 0.34;
        base.duration = 25;
        base.say = "坐到电脑前，开始忙啦。";
        approach = spot.approach;
        break;
      }
      case "read": {
        const { at, face } = approachFront(room, item, 0.58);
        base.face = face;
        base.duration = 14;
        base.say = "这本书，看到哪儿啦……";
        approach = at;
        break;
      }
      case "tea": {
        const { at, face } = approachBeside(room, item, maxHalf + 0.62);
        base.face = face;
        base.duration = 14;
        base.say = "热茶配发呆，绝配。";
        approach = at;
        break;
      }
      case "water": {
        const { at, face } = approachBeside(room, item, maxHalf + 0.58);
        base.face = face;
        base.duration = 10;
        base.say = "喝饱水，快快长大哦。";
        approach = at;
        break;
      }
      case "toggleLamp": {
        const { at, face } = approachBeside(room, item, maxHalf + 0.55);
        const on = !deviceEffectiveOn(item.uid);
        base.face = face;
        base.duration = 3;
        base.serverKind = on ? "lampOn" : "lampOff";
        base.say = on ? "把灯打开，亮堂堂的。" : "关灯啦，屋子里安静下来。";
        approach = at;
        break;
      }
      case "watch": {
        // like at home: if a sofa/armchair faces the TV, she sits on
        // it to watch; otherwise she sits on the floor in front
        const seat = layouts[room].find((i) => i.type === "sofa" || i.type === "armchair");
        if (seat) {
          base.sit = itemLocal(seat, seat.type === "sofa" ? -0.45 : 0, 0.05);
          base.face = faceToward(base.sit, new THREE.Vector3(item.x, 0, item.z));
          base.poseY = SIT_Y[seat.type] ?? 0.44;
          approach = approachFront(room, seat, 0.66).at;
        } else {
          const anchor = itemLocal(item, 0, (def?.d ?? 0.55) / 2 + 1.6);
          const free = resolveFreePoint(room, layouts[room], anchor, CHAR_RADIUS, item.uid);
          approach = new THREE.Vector3(free.x, 0, free.z);
          base.sit = approach.clone();
          base.face = faceToward(approach, new THREE.Vector3(item.x, 0, item.z));
          base.poseY = 0.02;
        }
        base.pose = "sit";
        base.duration = 25;
        base.say = "打开电视，看一会儿。";
        break;
      }
      case "toggleTv": {
        const { at, face } = approachFront(room, item, 0.6);
        base.face = face;
        base.duration = 3;
        base.serverKind = "tvOff";
        base.say = "关掉电视，伸个懒腰。";
        approach = at;
        break;
      }
      case "organize": {
        const { at, face } = approachFront(room, item, 0.62);
        base.face = face;
        base.duration = 10;
        base.say = "衣服要叠得整整齐齐的。";
        approach = at;
        break;
      }
      case "rummage": {
        const { at, face } = approachFront(room, item, 0.6);
        base.face = face;
        base.duration = 10;
        base.say = "我记得小宝贝就放在这里……";
        approach = at;
        break;
      }
      case "fridge": {
        const { at, face } = approachFront(room, item, 0.62);
        base.face = face;
        base.duration = 6;
        base.say = "打开冰箱看看，今天吃什么好呢。";
        approach = at;
        break;
      }
      case "wash": {
        const { at, face } = approachFront(room, item, 0.5);
        base.face = face;
        base.duration = 6;
        base.say = "洗洗手，哗啦啦。";
        approach = at;
        break;
      }
      default:
        return;
    }
    userHold(base.duration + 10);
    startActivity(base, room, approach);
  }

  /** One presence/autonomy decision. Called a few times a second. */
  function runScheduler() {
    const now = perfNow();
    if (charDrag) return;
    const mode = effectiveMode();
    // presence expired under her: stand up and go back to idle life
    if (presence.mode !== "idle" && mode === "idle" && presenceSeenKey !== `expired-${presence.updatedAt}`) {
      presenceSeenKey = `expired-${presence.updatedAt}`;
      if (activity?.kind === "presence") cancelActivity();
      if (state === "sleep" && autoSleep) wakeInternal(true);
      events.onSay("忙完啦，活动活动。");
      nextIdleTaskAt = Math.min(nextIdleTaskAt, now + 8);
    }
    if (activity?.phase === "perform" && now >= activity.until) finishActivity();
    // The pet eats first, whatever she is doing: the feeder dispenses
    // while she works / makes / waits / sleeps, and only when there is
    // no usable feeder does she interrupt herself to feed it by hand
    // (presence resumes afterwards through this same scheduler).
    const feeder = findFeeder();
    const feederUsable = !!feeder && feederStock >= 5;
    if (
      petKind && !petTrip && !petDrag && petSatiety < 42 && feederUsable &&
      now - lastFeederAttempt > 20
    ) {
      startFeederTrip();
    }
    if (
      petCareEligible() && (!feederUsable || petSatiety < 25) &&
      activity?.kind !== "petCare" && activity?.kind !== "feederRefill" &&
      (now >= userHoldUntil || petSatiety < 25)
    ) {
      if (activity?.kind === "presence" && mode === "milestone") {
        milestoneDoneKey = String(presence.updatedAt);
      }
      cancelActivity();
      if (state === "sleep") wakeInternal(false);
      if (state === "swim") exitSwim(false);
      startPetCare();
      return;
    }
    // 大橘 gets fed too: she interrupts idle/waiting time for it, and
    // anything at all if it is truly hungry — but a working 傻妞 is
    // allowed to finish, the cat can wait a little (it is a cat)
    if (
      catCareEligible() &&
      activity?.kind !== "catCare" && activity?.kind !== "petCare" &&
      (mode === "idle" || mode === "waiting" || catSatiety < 18) &&
      (now >= userHoldUntil || catSatiety < 18) &&
      !editor && !charDrag
    ) {
      cancelActivity();
      if (state === "sleep") wakeInternal(false);
      if (state === "swim") exitSwim(false);
      startCatCare();
      return;
    }
    if (editor) return;
    if (now < userHoldUntil) return;
    if (state === "swim" || state === "practice") return;
    if (state === "sleep") {
      // an active presence mode (or a finished milestone) gets her up,
      // unless the user just tucked her in (userHold above covers that)
      if (mode === "working" || mode === "making" || mode === "waiting" || mode === "milestone") {
        wakeInternal(false);
      } else {
        return;
      }
    }
    if (activity) return;
    const isNight = currentHour >= 23 || currentHour < 6;
    // refill the feeder before it empties: in idle time, between
    // waiting paces, or right after a milestone celebration
    if (
      feeder && feederStock <= 25 && state !== "walk" &&
      (mode === "idle" || mode === "waiting" ||
        (mode === "milestone" && milestoneDoneKey === String(presence.updatedAt)))
    ) {
      if (startFeederRefill()) return;
    }
    if (mode !== "idle") {
      if (mode === "milestone" && milestoneDoneKey === String(presence.updatedAt)) return;
      if (mode === "sleeping" && state === "sleep") return;
      startPresenceActivity(mode);
      return;
    }
    // idle life: random small tasks (pet care already handled above;
    // not at night — the night routine sends her to bed instead)
    if (state === "walk") return; // let a wander finish
    if (!isNight) {
      // an unread sticky note draws her to the board after a little while
      const unread = [...stickyNotes].reverse().find((n) => n.readAt == null);
      if (unread && now >= nextNoteReadAt) {
        nextNoteReadAt = now + 120;
        startReadNote(unread, false);
        return;
      }
      // hungry (or morning tea time): she cooks for herself in the kitchen
      const cookCooldownOk = lastCookAt == null || Date.now() - lastCookAt > 20 * 60 * 1000;
      const morningTea = currentHour >= 7 && currentHour < 9.5 && satietyValue < 58 &&
        (lastCookAt == null || Date.now() - lastCookAt > 3 * 60 * 60 * 1000);
      if ((satietyValue < 32 && cookCooldownOk) || morningTea) {
        if (now - lastCookAttempt > 90) {
          const dish: DishId = morningTea && satietyValue >= 32
            ? "tea"
            : christmasOn && Math.random() < 0.4
              ? "gingerbread"
              : Math.random() < 0.6 ? "riceball" : "cake";
          startCooking(dish, true);
          return;
        }
      }
    }
    if (!isNight && now >= nextIdleTaskAt) startIdleTask();
  }

  /* --------------------------- layout / rooms --------------------------- */

  function setLayout(room: RoomId, items: PlacedItem[]) {
    layouts[room] = items;
    const rs = rooms[room];
    while (rs.furniture.children.length) {
      const child = rs.furniture.children[0]!;
      rs.furniture.remove(child);
      // Polyfork clones share geometry/materials with the cached template
      // in models.ts — disposing them here would break every future clone.
      if (child.userData.type && PF_MODELS[child.userData.type as string]) continue;
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const m = o.material as THREE.Material | THREE.Material[];
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    }
    for (const item of items) {
      if (PF_MODELS[item.type]) {
        // Real Polyfork model, lazy-loaded: an empty wrapper holds the
        // item's transform (and editor identity) until the GLB arrives;
        // if the load fails the procedural build takes its place.
        const wrap = new THREE.Group();
        wrap.position.set(item.x, 0, item.z);
        wrap.rotation.y = (item.rot * Math.PI) / 180;
        wrap.userData.uid = item.uid;
        wrap.userData.type = item.type;
        rs.furniture.add(wrap);
        void loadPfFurniture(item.type).then((obj) => {
          if (wrap.parent !== rs.furniture) return;
          wrap.add(obj ?? buildFurniture(item.type));
          collectMats(room);
          applyDeviceLighting();
        });
        continue;
      }
      const obj = buildFurniture(item.type);
      obj.position.set(item.x, 0, item.z);
      obj.rotation.y = (item.rot * Math.PI) / 180;
      obj.userData.uid = item.uid;
      obj.userData.type = item.type;
      rs.furniture.add(obj);
    }
    collectMats(room);
    updateEditorVisuals();
    applyDeviceLighting();
    applyFeederVisuals();
  }

  /**
   * Winter theme on/off. Unlike the Christmas overlay it touches no
   * collision and moves nobody: the decor hangs, sits on sills or lies
   * flat as walkable snow, and the lighting grade eases via winterMix.
   * Turning it off therefore restores the rooms exactly as they were.
   */
  function setWinterTheme(on: boolean) {
    winterOn = on;
    for (const r of ROOMS) rooms[r].winter.group.visible = on;
  }

  /**
   * Seasonal decorations on/off. The tree / mini tree / snowman join the
   * collision set while on, so turning them on nudges anyone standing
   * inside their footprint to the nearest free spot and re-routes a
   * walk in progress; layouts, stats and positions otherwise stay put.
   */
  function setChristmasDecor(on: boolean) {
    if (christmasOn === on) {
      for (const r of ROOMS) rooms[r].christmas.group.visible = on;
      updateOutfitVisual();
      return;
    }
    christmasOn = on;
    setChristmasCollision(on);
    applyFeederVisuals();
    for (const r of ROOMS) rooms[r].christmas.group.visible = on;
    updateOutfitVisual();
    if (!on) petScarf.visible = false;
    if (on) {
      if (state !== "sleep" && state !== "swim" && state !== "sit" && state !== "lie" && state !== "work") {
        const free = resolveFreePoint(charRoom, layouts[charRoom], pos, CHAR_RADIUS);
        if (Math.hypot(free.x - pos.x, free.z - pos.z) > 0.01) {
          pos.set(free.x, 0, free.z);
          charRoot.position.copy(pos);
          emitLocation();
        }
      }
      {
        const freeCat = resolveFreePoint(catRoom, layouts[catRoom], catPos, CAT_RADIUS, catNestUid);
        catPos.set(freeCat.x, 0, freeCat.z);
        catWaypoints = [];
      }
      if (petKind) {
        const freePet = resolveFreePoint(petRoom, layouts[petRoom], petPos, petRadius());
        petPos.set(freePet.x, 0, freePet.z);
        petWaypoints = [];
      }
      if (state === "walk") {
        const trip = journey;
        cancelActivity();
        if (trip) travelTo(trip.destRoom, trip.destPos, trip.then);
        else {
          setState("idle");
          idleSince = perfNow();
          schedulerAt = 0; // presence/idle behaviour re-decides at once
        }
      }
    }
    updateEditorVisuals();
  }

  /**
   * Switch the viewed room only. This is the camera moving, not her:
   * her room, position, activity, walk target and the pet are all left
   * exactly as they were. She is simply visible when the viewed room
   * happens to be the room she is actually in.
   */
  function setRoom(room: RoomId) {
    viewRoom = room;
    for (const r of ROOMS) rooms[r].root.visible = r === room;
    updateVisibility();
    updateEditorVisuals();
  }

  function selectedObject(): THREE.Object3D | null {
    if (!selectedUid) return null;
    return rooms[viewRoom].furniture.children.find((c) => c.userData.uid === selectedUid) ?? null;
  }

  /** Bodies a placement must not cover, when they are in the viewed room. */
  function editorBodies(): Array<{ p: Vec; radius: number; label: string }> {
    const bodies: Array<{ p: Vec; radius: number; label: string }> = [];
    if (charRoom === viewRoom) bodies.push({ p: { x: pos.x, z: pos.z }, radius: CHAR_RADIUS, label: "傻妞" });
    if (petKind && petRoom === viewRoom) {
      bodies.push({ p: { x: petPos.x, z: petPos.z }, radius: petRadius(), label: petKind === "baize" ? "白泽" : "缸盆小鱼" });
    }
    if (catRoom === viewRoom) {
      bodies.push({ p: { x: catPos.x, z: catPos.z }, radius: CAT_RADIUS, label: "大橘" });
    }
    return bodies;
  }

  function validityOf(item: PlacedItem) {
    return placementValidity(viewRoom, item, layouts[viewRoom], editorBodies());
  }

  function emitValidity() {
    const item = layouts[viewRoom].find((i) => i.uid === selectedUid);
    if (!item) {
      events.onPlacementValidity(true, null);
      return;
    }
    const v = validityOf(item);
    events.onPlacementValidity(v.valid, v.reason);
  }

  /** Rebuild footprint pads + selection outline for the viewed room. */
  function updateEditorVisuals() {
    editorGroup.visible = editor;
    if (!editor) {
      selGroup.visible = false;
      guideX.visible = false;
      guideZ.visible = false;
      return;
    }
    for (const pad of padsGroup.children) {
      pad.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    padsGroup.clear();
    padMeshes.clear();
    for (const item of layouts[viewRoom]) {
      const def = CATALOG_BY_TYPE[item.type];
      const v = validityOf(item);
      const color = def?.walkable ? 0x7fb2f0 : v.valid ? 0x5ab0c9 : 0xe85a5a;
      const opacity = def?.walkable ? 0.07 : v.valid ? 0.17 : 0.3;
      const wrap = new THREE.Group();
      wrap.position.set(item.x, 0, item.z);
      wrap.rotation.y = (item.rot * Math.PI) / 180;
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(def?.w ?? 0.7, def?.d ?? 0.7),
        new THREE.MeshBasicMaterial({
          color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
        }),
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.025;
      pad.renderOrder = 3;
      wrap.add(pad);
      padsGroup.add(wrap);
      padMeshes.set(item.uid, pad);
    }
    charRing.visible = charRoom === viewRoom;
    charRing.position.set(pos.x, 0.04, pos.z);
    updateSelectionVisual();
  }

  /** Move/resize/recolour the selection outline (drag-frame cheap). */
  function updateSelectionVisual() {
    const item = editor ? layouts[viewRoom].find((i) => i.uid === selectedUid) : undefined;
    if (!item) {
      selGroup.visible = false;
      return;
    }
    const def = CATALOG_BY_TYPE[item.type];
    const w = def?.w ?? 0.7;
    const d = def?.d ?? 0.7;
    const v = validityOf(item);
    selGroup.visible = true;
    selGroup.position.set(item.x, 0, item.z);
    selGroup.rotation.y = (item.rot * Math.PI) / 180;
    selFill.scale.set(w, d, 1);
    selFillMat.color.set(v.valid ? 0xffb45e : 0xe85a5a);
    selEdgeMat.color.set(v.valid ? 0xffb45e : 0xe85a5a);
    const t = 0.055;
    const edgeSpecs: Array<[number, number, number, number]> = [
      [0, -d / 2, w + t, t],
      [0, d / 2, w + t, t],
      [-w / 2, 0, t, d + t],
      [w / 2, 0, t, d + t],
    ];
    selEdges.forEach((edge, i) => {
      const spec = edgeSpecs[i]!;
      edge.position.set(spec[0], 0.04, spec[1]);
      edge.scale.set(spec[2], spec[3], 1);
    });
    const corners: Array<[number, number]> = [
      [-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2],
    ];
    selHandles.forEach((handle, i) => {
      const c = corners[i]!;
      handle.position.set(c[0], 0.09, c[1]);
      (handle.material as THREE.MeshBasicMaterial).color.set(v.valid ? 0xffe9bb : 0xff9a9a);
    });
    // keep the dragged piece's pad glued to it and coloured by validity
    const pad = padMeshes.get(item.uid);
    if (pad?.parent) {
      pad.parent.position.set(item.x, 0, item.z);
      pad.parent.rotation.y = (item.rot * Math.PI) / 180;
      const mat = pad.material as THREE.MeshBasicMaterial;
      mat.color.set(def?.walkable ? 0x7fb2f0 : v.valid ? 0x5ab0c9 : 0xe85a5a);
      mat.opacity = def?.walkable ? 0.07 : v.valid ? 0.17 : 0.3;
    }
  }

  function select(uid: string | null) {
    selectedUid = uid;
    updateEditorVisuals();
    events.onSelect(uid);
    emitValidity();
  }

  /* ------------------------------ day/night ------------------------------ */

  const skyTintNight = new THREE.Color(0x3d4666);
  const skyTintDay = new THREE.Color(0xffffff);
  // winter-night grade targets: cold blue moonlight outside, and the
  // window views cool toward a snowy dusk blue
  const winterSunTint = new THREE.Color(0.62, 0.7, 0.92);
  const winterHemiTint = new THREE.Color(0xaebadd);
  const winterSkyTint = new THREE.Color(0x8fa5cc);

  const LAMP_TYPES = new Set(["floorlamp", "desklamp", "nightlight", "nightstand"]);
  const LAMP_FX_Y: Record<string, number> = {
    floorlamp: 1.62, desklamp: 0.5, nightlight: 0.2, nightstand: 1.0,
  };

  /**
   * Lamp/TV on-off state: a manual override (she toggled it) wins over
   * the automatic day/night glow. Polyfork lamps have no built-in light,
   * so they get a small warm point light + glow orb as an fx group.
   */
  function applyDeviceLighting() {
    for (const room of ROOMS) {
      for (const item of layouts[room]) {
        const isLamp = LAMP_TYPES.has(item.type);
        const isTv = item.type === "tvstand";
        if (!isLamp && !isTv) continue;
        const root = rooms[room].furniture.children.find((c) => c.userData.uid === item.uid);
        if (!root) continue;
        const manual = devices[item.uid];
        const on = typeof manual === "boolean" ? manual : nightFactor > 0.45;
        let hasWarmLight = false;
        root.traverse((o) => {
          if (o instanceof THREE.PointLight && o.userData.warmLight) {
            hasWarmLight = true;
            const power = typeof o.userData.power === "number" ? o.userData.power : 4;
            o.intensity = typeof manual === "boolean" ? (on ? power : 0) : nightFactor * power;
          }
          if (o instanceof THREE.Mesh) {
            const m = o.material as THREE.MeshStandardMaterial;
            if (isLamp && m?.userData?.glow) {
              m.emissiveIntensity =
                typeof manual === "boolean" ? (on ? 1.25 : 0.03) : 0.16 + nightFactor * 0.95;
            }
            if (isTv && m?.userData?.screen) {
              m.emissiveIntensity =
                typeof manual === "boolean" ? (on ? 1.05 : 0.03) : 0.3 + nightFactor * 0.35;
            }
          }
        });
        if (isLamp && !hasWarmLight) {
          let fx = root.userData.fxGroup as THREE.Group | undefined;
          if (!fx) {
            fx = new THREE.Group();
            const light = new THREE.PointLight(0xffc98a, 0, 4.5, 1.8);
            light.position.y = LAMP_FX_Y[item.type] ?? 1.2;
            fx.add(light);
            const orb = new THREE.Mesh(
              new THREE.SphereGeometry(0.09, 14, 10),
              new THREE.MeshStandardMaterial({
                color: 0xfff1d6, emissive: 0xffb45e, emissiveIntensity: 1.25, roughness: 0.4,
              }),
            );
            orb.position.y = LAMP_FX_Y[item.type] ?? 1.2;
            orb.castShadow = false;
            fx.add(orb);
            root.add(fx);
            root.userData.fxGroup = fx;
          }
          const light = fx.children[0] as THREE.PointLight;
          const orb = fx.children[1] as THREE.Mesh;
          fx.visible = on;
          light.intensity = typeof manual === "boolean" ? 4 : nightFactor * 4;
          (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.25 : 0.03;
        }
      }
    }
  }

  /* Weather: the daylight curve alone repeats identically every day,
     which reads as a render loop. A slow weather layer drifts between
     clear / bright cloud / cloud / overcast over tens of minutes,
     easing the sun's strength down and greying its colour (overcast
     light is desaturated, like the real thing); thin passing cloud
     adds a faint slow breathing on top. Session-only — it is light,
     not data, so nothing persists and nothing can break a save. */
  const WEATHERS = [
    { sun: 1.0, grey: 0.0, w: 4 }, // clear
    { sun: 0.8, grey: 0.28, w: 3 }, // bright cloud
    { sun: 0.58, grey: 0.55, w: 2 }, // cloudy
    { sun: 0.4, grey: 0.82, w: 1 }, // overcast
  ];
  let weatherTarget = WEATHERS[0]!;
  let weatherSun = 1;
  let weatherGrey = 0;
  let weatherNextAt = 0; // perfNow when the weather may change again

  function pickWeather() {
    const total = WEATHERS.reduce((s, w) => s + w.w, 0);
    let roll = Math.random() * total;
    for (const w of WEATHERS) {
      roll -= w.w;
      if (roll <= 0) {
        weatherTarget = w;
        return;
      }
    }
  }

  function applyDaylight() {
    const hour = shanghaiHour();
    const t = (hour - 6) / 12;
    const daylight = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    const night = 1 - Math.min(1, daylight * 1.5);
    nightFactor = night;
    // weather eases toward its target (applyDaylight runs ~1/s) and
    // changes its mind every 12–35 minutes, never on a fixed beat
    const nowS = perfNow();
    if (nowS >= weatherNextAt) {
      pickWeather();
      weatherNextAt = nowS + 720 + Math.random() * 1380;
    }
    weatherSun = THREE.MathUtils.damp(weatherSun, weatherTarget.sun, 0.06, 1);
    weatherGrey = THREE.MathUtils.damp(weatherGrey, weatherTarget.grey, 0.06, 1);
    // thin cloud drifting past: ±6% on the sun, periods of minutes
    const drift = 0.94 + 0.06 * Math.sin(nowS * 0.021) * Math.sin(nowS * 0.0073 + 1.7);
    const sunMul = weatherSun * drift;
    scene.backgroundIntensity = (0.62 + daylight * 0.5) * (0.78 + 0.22 * sunMul);
    scene.environmentIntensity = 0.16 + daylight * 0.2 * (0.7 + 0.3 * sunMul);
    hemi.intensity = (0.42 + daylight * 0.5) * (1 - weatherGrey * 0.12);
    sun.intensity = (0.5 + daylight * 1.15) * sunMul;
    sun.color.setHSL(0.085, 0.38, 0.78 + daylight * 0.05);
    // overcast light loses its colour: pull the sun toward neutral grey
    sun.color.lerp(new THREE.Color(0.6, 0.62, 0.65), weatherGrey * 0.55);
    rim.intensity = 0.16 + night * 0.2;
    /* Winter-night grade (only while the winter theme is on): the
       world outside cools toward moonlit blue and the daylight reads
       shorter and greyer, while every warm light inside burns a
       little stronger — cold blue beyond the glass, amber within.
       winterMix eases 0→1 over a couple of seconds so the change of
       season arrives like dusk, not like a switch. */
    const wm = winterMix;
    hemi.color.set(0xf5efe4); // reset before the winter lerp, every pass
    // warm sources follow "night, but cosier": winter lifts them even
    // by day, and a touch higher after dark
    const warmDrive = night + (1 - night) * wm * 0.6;
    if (wm > 0.001) {
      sun.intensity *= 1 - wm * (0.22 + night * 0.2);
      sun.color.lerp(winterSunTint, wm * (0.3 + night * 0.5));
      hemi.intensity *= 1 - wm * 0.16;
      hemi.color.lerp(winterHemiTint, wm * 0.45);
      scene.environmentIntensity *= 1 - wm * 0.22;
      scene.backgroundIntensity *= 1 - wm * 0.12;
      rim.intensity += wm * night * 0.12; // moonlight edge after dark
    }
    for (const room of ROOMS) {
      const rs = rooms[room];
      if (rs.skyMat) {
        // the window is a painted view: tint it toward deep blue at night
        // instead of swapping its colours, and let it glow softly by day
        rs.skyMat.color.copy(skyTintNight).lerp(skyTintDay, daylight);
        if (wm > 0.001) rs.skyMat.color.lerp(winterSkyTint, wm * 0.4);
        rs.skyMat.emissiveIntensity = 0.25 + daylight * 0.5;
      }
      for (const m of rs.glowMats) m.emissiveIntensity = 0.16 + warmDrive * 0.95;
      for (const m of rs.screenMats) m.emissiveIntensity = 0.3 + night * 0.35;
      // stars / moon / living-room night window fade in only after dark
      for (const m of rs.nightMats) {
        m.opacity = night * (m.userData.nightOpacity as number);
      }
      // pool water keeps its daytime 0.25 and deepens into a blue shimmer
      for (const m of rs.poolMats) m.emissiveIntensity = 0.25 + night * 0.12;
      for (const l of rs.warmLights) {
        l.intensity = warmDrive * (typeof l.userData.power === "number" ? l.userData.power : 16) * (1 + wm * 0.25);
      }
    }
    // manual lamp/TV overrides win over the automatic glow above
    applyDeviceLighting();
    return { hour, daylight, night };
  }

  /* ------------------------------ animation ------------------------------ */

  const clock = new THREE.Clock();
  let raf = 0;
  let daylightTimer = 0;

  function animate() {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    try {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      stateT += dt;
      daylightTimer += dt;
      const now = perfNow();
      // the winter grade eases in/out over ~2s (applyDaylight reads it)
      winterMix = THREE.MathUtils.damp(winterMix, winterOn ? 1 : 0, 1.4, dt);
      if (daylightTimer > 1) {
        daylightTimer = 0;
        currentHour = applyDaylight().hour;
      }
      // pool water breathes a little after dark (soft shimmer, not a lamp)
      if (nightFactor > 0.02) {
        const shimmer = 0.25 + nightFactor * (0.12 + Math.sin(t * 2.1) * 0.07);
        for (const m of rooms.yard.poolMats) m.emissiveIntensity = shimmer;
      }
      /* Christmas overlay: bulbs twinkle (dim by day, blooming at
         night) and snow falls outside the windows / over the yard */
      if (christmasOn) {
        const decor = rooms[viewRoom].christmas;
        const base = 0.35 + nightFactor * 1.55;
        for (const m of decor.twinkles) {
          const phase = typeof m.userData.twinklePhase === "number" ? m.userData.twinklePhase : 0;
          m.emissiveIntensity = base * (0.74 + 0.26 * Math.sin(t * 3.1 + phase));
        }
        for (const points of decor.snow) {
          const meta = points.userData.snow as {
            base: Float32Array; speeds: Float32Array;
            minY: number; maxY: number; driftAxis: "x" | "z";
          };
          const attr = points.geometry.getAttribute("position") as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < meta.speeds.length; i++) {
            let y = arr[i * 3 + 1]! - meta.speeds[i]! * dt;
            if (y < meta.minY) y = meta.maxY;
            arr[i * 3 + 1] = y;
            const drift = Math.sin(t * 0.8 + i * 1.7) * 0.07;
            if (meta.driftAxis === "x") arr[i * 3] = meta.base[i * 3]! + drift;
            else arr[i * 3 + 2] = meta.base[i * 3 + 2]! + drift;
          }
          attr.needsUpdate = true;
        }
      }
      /* Winter overlay: star lanterns and candle flames breathe warm
         (slower and steadier than the Christmas twinkle — candlelight,
         not fairy lights) and the star flakes drift down */
      if (winterOn) {
        const decor = rooms[viewRoom].winter;
        const base = 0.45 + nightFactor * 1.3 + winterMix * 0.25;
        for (const m of decor.twinkles) {
          const phase = typeof m.userData.twinklePhase === "number" ? m.userData.twinklePhase : 0;
          m.emissiveIntensity = base * (0.86 + 0.14 * Math.sin(t * 2.2 + phase));
        }
        for (const points of decor.snow) {
          const meta = points.userData.snow as {
            base: Float32Array; speeds: Float32Array;
            minY: number; maxY: number; driftAxis: "x" | "z";
          };
          const attr = points.geometry.getAttribute("position") as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < meta.speeds.length; i++) {
            let y = arr[i * 3 + 1]! - meta.speeds[i]! * dt;
            if (y < meta.minY) y = meta.maxY;
            arr[i * 3 + 1] = y;
            // star flakes swing a little wider as they fall
            const drift = Math.sin(t * 0.6 + i * 1.9) * 0.11;
            if (meta.driftAxis === "x") arr[i * 3] = meta.base[i * 3]! + drift;
            else arr[i * 3 + 2] = meta.base[i * 3 + 2]! + drift;
          }
          attr.needsUpdate = true;
        }
      }
      const hour = currentHour;
      const isNight = hour >= 23 || hour < 6;

      /* routine: at night she heads to bed on her own; a night-routine
         sleep (only that one) ends by itself in the morning — a nap the
         user asked for lasts until the user wakes her */
      if (!editor && !charDrag) {
        if (isNight && state !== "sleep" && !nightSleepDone && effectiveMode() === "idle" && now >= userHoldUntil) {
          nightSleepDone = true;
          autoSleep = true;
          sleepBedUid = null;
          // she takes herself to bed; the viewed room stays put
          const spot = bedSpot();
          if (spot) travelTo("bedroom", spot.front, "sleep");
        }
        if (!isNight && hour >= 7) nightSleepDone = false;
        if (state === "sleep" && autoSleep && hour >= 7 && hour < 22 && effectiveMode() === "idle") {
          autoSleep = false;
          wakeInternal(true);
        }
      }

      /* presence + autonomous behaviour decisions */
      if (now >= schedulerAt) {
        schedulerAt = now + 0.4;
        runScheduler();
      }

      /* autonomous wandering (idle life between small tasks) */
      if (
        !editor && !charDrag && !activity && effectiveMode() === "idle" &&
        state === "idle" && now - idleSince > 9 && now - lastRoutine > 14
      ) {
        lastRoutine = now;
        const items = layouts[charRoom].filter(
          (i) => !CATALOG_BY_TYPE[i.type]?.walkable && i.type !== "bed",
        );
        if (items.length && Math.random() < 0.75) {
          const item = items[Math.floor(Math.random() * items.length)]!;
          const angle = Math.random() * Math.PI * 2;
          const def = CATALOG_BY_TYPE[item.type];
          const dist = Math.max(def?.w ?? 1, def?.d ?? 1) / 2 + 0.72;
          const dest = new THREE.Vector3(
            THREE.MathUtils.clamp(item.x + Math.sin(angle) * dist, -4.3, 4.3),
            0,
            THREE.MathUtils.clamp(item.z + Math.cos(angle) * dist, -4.3, 4.3),
          );
          walkTo(dest);
        } else if (Math.random() < 0.4) {
          const lines = winterOn && Math.random() < 0.55
            ? LINES.winter
            : isNight ? LINES.night : statsHint === "hungry" ? LINES.hungry : statsHint === "tired" ? LINES.tired : LINES.idle;
          events.onSay(pick(lines));
          idleSince = now - 4; // don't spam lines
        }
      }

      /* winter moment: now and then she just stops and watches the
         snow fall past the window (diary via the server, which keeps
         its own slower cooldown; the scene asks at most every ~5 min) */
      if (
        winterOn && !editor && !charDrag && !activity &&
        effectiveMode() === "idle" && state === "idle" &&
        charRoom !== "yard" && now >= winterWatchNextAt &&
        Math.random() < dt * 0.01
      ) {
        winterWatchNextAt = now + 300;
        events.onSay(pick(LINES.winter));
        events.onWinterEvent("snowWatch");
      }

      /* real-model animation driver: the GLB plays its own clips mapped
         from the same state machine; sleeping freezes the mixer on the
         lying pose the mover was rotated into. (In fallback mode the
         procedural rig below animates itself instead.) */
      if (charModel) {
        if (state === "sleep" || state === "lie") {
          charModel.setFrozen(true);
        } else {
          charModel.setFrozen(false);
          const clip =
            state === "walk"
              ? "HumanSpWalking6"
              : state === "practice"
                ? "HumanSpBoxing"
                : state === "work" || state === "sit" || state === "eat"
                  ? "HumanSpSitting2"
                  : state === "make" || state === "cook"
                    ? "HumanSpBoxing"
                    : state === "dress"
                      ? Math.floor(stateT / 0.9) % 2 === 0
                        ? "HumanSpKicking"
                        : "HumanSpBoxing"
                    : state === "celebrate"
                      ? Math.floor(stateT / 1.1) % 2 === 0
                        ? "HumanSpKicking"
                        : "HumanSpBoxing"
                      : state === "task" && activity?.task === "yard"
                        ? "HumanSpBoxing"
                        : state === "idle" && now - idleSince > 25
                          ? "HumanSpDwarfIdle"
                          : "HumanSpIdle";
          charModel.play(clip);
          // making = busy hands at a calmer tempo; everything else authored
          charModel.setTimeScale(state === "make" || state === "cook" ? 0.55 : state === "work" ? 0.8 : 1);
        }
        charModel.update(dt);
      }

      /* movement + per-state animation */
      const g = charRoot;
      if (state === "walk" && target) {
        const to = target.clone().sub(pos);
        to.y = 0;
        const dist = to.length();
        const step = 1.7 * dt;
        let arrivedAction = false;
        if (dist <= step && waypoints.length > 1) {
          // intermediate waypoint on the route around furniture: keep going
          pos.copy(target);
          waypoints.shift();
          const next = waypoints[0]!;
          target = new THREE.Vector3(next.x, 0, next.z);
          facing = Math.atan2(next.x - pos.x, next.z - pos.z);
          g.position.copy(pos);
          g.rotation.y = dampAngle(g.rotation.y, facing, 12, dt);
        } else if (dist <= step) {
          pos.copy(target);
          target = null;
          waypoints = [];
          const then = pending;
          pending = null;
          if (then === "exit" && journey) {
            // through the doorway: now she is in the destination room,
            // entering from its doorway and walking on to her target
            const trip = journey;
            journey = null;
            charRoom = trip.destRoom;
            pos.copy(doorway(charRoom));
            facing = Math.atan2(trip.destPos.x - pos.x, trip.destPos.z - pos.z);
            g.position.copy(pos);
            g.rotation.set(0, facing, 0);
            emitLocation();
            updateVisibility();
            walkTo(trip.destPos, trip.then, { exemptUid: activity?.uid ?? null });
            arrivedAction = true;
          }
          else if (then === "sleep") {
            startSleep(true, layouts.bedroom.find((i) => i.uid === sleepBedUid));
            arrivedAction = true;
          }
          else if (then === "swim") { startSwim(); arrivedAction = true; }
          else if (then === "practice") { startPractice(); arrivedAction = true; }
          else if (then === "chest") { events.onChest(); arrivedAction = true; }
          else if (then === "activity") { beginPerform(); arrivedAction = true; }
          else {
            // arrived somewhere ordinary (or answering a summon):
            // turn back to face the viewer and stay here a while
            facing = 0.8;
            setState("idle");
            idleSince = now;
            emitLocation();
            if (then === "summon") events.onSay("来啦来啦，我在这儿。");
          }
        } else {
          to.normalize();
          facing = Math.atan2(to.x, to.z);
          // pathing already routes around footprints; this slide is the
          // safety net so her body never clips into a model mid-step
          const proposed = pos.clone().add(to.clone().multiplyScalar(step));
          if (!circleCollides(charRoom, layouts[charRoom], proposed, CHAR_RADIUS * 0.92, walkExemptUid)) {
            pos.copy(proposed);
          } else {
            const slideX = new THREE.Vector3(proposed.x, 0, pos.z);
            const slideZ = new THREE.Vector3(pos.x, 0, proposed.z);
            if (!circleCollides(charRoom, layouts[charRoom], slideX, CHAR_RADIUS * 0.92, walkExemptUid)) {
              pos.copy(slideX);
            } else if (!circleCollides(charRoom, layouts[charRoom], slideZ, CHAR_RADIUS * 0.92, walkExemptUid)) {
              pos.copy(slideZ);
            }
          }
        }
        // When an arrival just fired an action, that action owns the
        // mover's transform this frame (startSleep poses her on the bed);
        // copying the flat walker position over it would bury her in it.
        if (!arrivedAction) {
          g.position.copy(pos);
          g.rotation.y = dampAngle(g.rotation.y, facing, 12, dt);
        }
        const bob = Math.abs(Math.sin(t * 9)) * 0.07;
        rig.body.position.y = bob;
        rig.legL.rotation.x = Math.sin(t * 9) * 0.55;
        rig.legR.rotation.x = -Math.sin(t * 9) * 0.55;
        rig.armL.rotation.x = -Math.sin(t * 9) * 0.4;
        rig.armR.rotation.x = Math.sin(t * 9) * 0.4;
        rig.tail.rotation.y = Math.sin(t * 6) * 0.3;
      } else if (state === "sleep" || state === "lie") {
        const breathe = 1 + Math.sin(t * 1.4) * 0.02;
        rig.body.scale.set(1, breathe, 1);
        if (state === "lie") g.position.set(pos.x, sitY, pos.z);
      } else if (state === "swim") {
        whale.group.position.y = 0.16 + Math.sin(t * 1.8) * 0.05;
        whale.group.rotation.y = Math.sin(t * 0.5) * 0.4;
        whale.tail.rotation.y = Math.sin(t * 3.2) * 0.45;
        whale.bodyMesh.scale.y = 0.8 + Math.sin(t * 2.2) * 0.02;
        if (now - idleSince > 50) exitSwim(true);
      } else if (state === "practice") {
        g.position.copy(pos);
        g.rotation.y = dampAngle(g.rotation.y, Math.atan2(3.3 - pos.x, -2.7 - pos.z), 10, dt);
        const cycle = (stateT % 0.85) / 0.85;
        const punch = cycle < 0.3 ? Math.sin((cycle / 0.3) * Math.PI) : 0;
        rig.armR.rotation.x = -punch * 1.9;
        rig.armL.rotation.x = cycle >= 0.45 && cycle < 0.75 ? -Math.sin(((cycle - 0.45) / 0.3) * Math.PI) * 1.9 : 0;
        rig.body.position.y = Math.abs(Math.sin(t * 7)) * 0.04;
        if (stateT - practiceHitAt > 0.85) {
          practiceHitAt = stateT;
          events.onPracticeHit(60 + Math.floor(Math.random() * 200));
          const dummy = rooms.yard.root.getObjectByName("fixture-dummy");
          if (dummy) dummy.rotation.z = 0.12;
        }
        const dummy = rooms.yard.root.getObjectByName("fixture-dummy");
        if (dummy) dummy.rotation.z = THREE.MathUtils.damp(dummy.rotation.z, 0, 8, dt);
        if (stateT > 7) {
          rig.armL.rotation.x = 0;
          rig.armR.rotation.x = 0;
          setState("idle");
          idleSince = now;
        }
      } else {
        // idle + presence/task performs: breathing, blink, tail sway;
        // eat animation overlays briefly. Seated work lifts her onto the
        // chair; celebrating hops; care/task lean in a little.
        g.position.copy(pos);
        if (state === "work" || state === "sit" || state === "eat") g.position.y += sitY;
        if (state === "dress" && activity?.kind === "dress") {
          // one full spin over the perform, outfit swaps at the halfway turn
          const prog = Math.min(1, (now - activity.startedAt) / 4.2);
          celebrateSpin = prog * Math.PI * 2;
          if (prog >= 0.5 && !activity.applied && activity.outfit) {
            activity.applied = true;
            chosenOutfit = activity.outfit;
            pendingOutfit = null;
            updateOutfitVisual();
            spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.05, 0)), 3);
          }
        }
        if (state === "celebrate") {
          g.position.y += Math.abs(Math.sin(stateT * 5.2)) * 0.42;
          celebrateSpin = Math.sin(stateT * 2.6) * 0.35;
        } else {
          celebrateSpin = 0;
        }
        if (state === "make") g.position.y += Math.abs(Math.sin(t * 6)) * 0.03;
        if (state === "task" && activity?.task === "yard") {
          g.position.y += Math.abs(Math.sin(stateT * 3.4)) * 0.16;
        }
        g.rotation.y = dampAngle(g.rotation.y, facing + celebrateSpin, 6, dt);
        g.rotation.x =
          state === "care" || state === "cook" || (state === "task" && activity?.task === "water")
            ? 0.16 + Math.sin(t * 2.2) * 0.04
            : state === "work"
              ? 0.05
              : 0;
        rig.body.position.y = Math.sin(t * 1.8) * 0.018;
        rig.body.scale.set(1, 1 + Math.sin(t * 1.8) * 0.008, 1);
        rig.legL.rotation.x = THREE.MathUtils.damp(rig.legL.rotation.x, 0, 10, dt);
        rig.legR.rotation.x = THREE.MathUtils.damp(rig.legR.rotation.x, 0, 10, dt);
        rig.tail.rotation.y = Math.sin(t * 2.1) * 0.22;
        rig.tail.rotation.x = Math.sin(t * 1.6) * 0.08;
        rig.hairSway.rotation.z = Math.sin(t * 1.25) * 0.03;
        rig.hairSway.rotation.x = Math.sin(t * 0.9) * 0.02;
        if (eatT >= 0) {
          const et = now - eatT;
          if (et > 1.7) {
            eatT = -1;
            rig.armR.rotation.x = 0;
            rig.head.rotation.x = 0;
          } else {
            const bite = Math.abs(Math.sin(et * 5.5));
            rig.armR.rotation.x = -1.7 + bite * 0.25;
            rig.head.rotation.x = bite * 0.16;
          }
        } else if (state === "make") {
          // busy hands flying over the floating screens
          rig.armL.rotation.x = -1.15 + Math.sin(t * 7.5) * 0.45;
          rig.armR.rotation.x = -1.15 + Math.cos(t * 8.3) * 0.45;
        } else if (state === "work") {
          // typing: forearms forward, tiny rapid taps
          rig.armL.rotation.x = -0.95 + Math.sin(t * 11) * 0.08;
          rig.armR.rotation.x = -0.95 + Math.cos(t * 12) * 0.08;
          rig.legL.rotation.x = -1.25;
          rig.legR.rotation.x = -1.25;
        } else if (state === "sit" || state === "eat") {
          rig.armL.rotation.x = -0.35 + Math.sin(t * 1.8) * 0.05;
          rig.armR.rotation.x = -0.35 - Math.sin(t * 1.8) * 0.05;
          rig.legL.rotation.x = -1.15 + Math.sin(t * 2.6) * 0.12;
          rig.legR.rotation.x = -1.15 - Math.sin(t * 2.6) * 0.12;
        } else if (state === "wait") {
          rig.armL.rotation.x = -0.85;
          rig.armR.rotation.x = -0.95 + Math.sin(t * 3) * 0.06;
          rig.head.rotation.x = 0.22;
        } else if (state === "celebrate") {
          rig.armL.rotation.x = -2.7 + Math.sin(t * 9) * 0.3;
          rig.armR.rotation.x = -2.7 + Math.cos(t * 9) * 0.3;
          rig.head.rotation.x = -0.08;
        } else if (state === "care" || state === "task" || state === "cook") {
          rig.armL.rotation.x = -0.7 + Math.sin(t * 2.4) * 0.12;
          rig.armR.rotation.x = -0.85 + Math.cos(t * 2.4) * 0.12;
          rig.head.rotation.x = 0.14;
        } else {
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, Math.sin(t * 1.8) * 0.05, 8, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, -Math.sin(t * 1.8) * 0.05, 8, dt);
          rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, 0, 8, dt);
        }
        // blinking: the lids sweep down over the painted eyes and back
        blinkAt -= dt;
        if (blinkAt <= 0) {
          blinkPhase = 0.13;
          blinkAt = 2.2 + Math.random() * 2.6;
        }
        if (blinkPhase > 0) {
          blinkPhase -= dt;
          const s = blinkPhase > 0.065 ? 1 : 0.4;
          rig.eyeL.scale.y = s;
          rig.eyeR.scale.y = s;
        } else {
          rig.eyeL.scale.y = 0.03;
          rig.eyeR.scale.y = 0.03;
        }
      }

      /* carried lift: while the user holds and drags her she hovers a
         little above the floor with a gentle sway; on release the lift
         eases back to zero and she stands where she was put down */
      liftY = THREE.MathUtils.damp(liftY, charDrag ? 0.38 : 0, 14, dt);
      if (state !== "sleep" && state !== "swim") {
        if (liftY > 0.002) {
          g.position.y += liftY;
          g.rotation.z = Math.sin(t * 3.2) * 0.05 * (liftY / 0.38);
        } else if (!charDrag) {
          g.rotation.z = THREE.MathUtils.damp(g.rotation.z, 0, 12, dt);
        }
      }

      /* presence/task props follow her */
      {
        const fwd = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
        const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
        if (makeGroup.visible) {
          makeGroup.position.copy(pos);
          makeScreens.forEach((scr, i) => {
            const a = t * 0.9 + (i * Math.PI * 2) / 3;
            scr.position.set(Math.sin(a) * 0.85, 1.35 + Math.sin(t * 1.7 + i) * 0.12, Math.cos(a) * 0.85);
            scr.rotation.y = a;
            scr.rotation.x = -0.12;
          });
          makeStars.forEach((star, i) => {
            const a = -t * 1.6 + (i * Math.PI * 2) / makeStars.length;
            star.position.set(Math.sin(a) * 0.62, 1.05 + Math.sin(t * 2.6 + i * 1.3) * 0.3, Math.cos(a) * 0.62);
            star.rotation.y = t * 3 + i;
            star.rotation.x = t * 2;
          });
        }
        if (phoneGroup.visible) {
          phoneGroup.position
            .copy(pos)
            .add(fwd.clone().multiplyScalar(0.42))
            .add(new THREE.Vector3(0, 1.18 + Math.sin(t * 2) * 0.02, 0));
          phoneGroup.rotation.set(-0.35, facing, 0);
        }
        if (peaceGroup.visible) {
          peaceGroup.position
            .copy(pos)
            .add(side.clone().multiplyScalar(-0.55))
            .add(new THREE.Vector3(0, 2.05 + Math.abs(Math.sin(stateT * 5.2)) * 0.42, 0));
          peaceGroup.rotation.y = facing;
          peaceGroup.rotation.z = Math.sin(t * 6) * 0.12;
        }
        const handProp = bookProp.visible ? bookProp : cupProp.visible ? cupProp : canProp.visible ? canProp : null;
        if (panProp.visible) {
          // pan sits on the burner, nudged in small circles as she stirs
          const top = activity?.kind === "cook" && activity.sit
            ? activity.sit
            : pos.clone().add(fwd.clone().multiplyScalar(0.5)).setY(1.0);
          panProp.position.set(
            top.x + Math.sin(t * 2.6) * 0.035,
            top.y,
            top.z + Math.cos(t * 2.6) * 0.035,
          );
          panProp.rotation.y = facing;
        }
        if (plateProp.visible) {
          plateProp.position
            .copy(pos)
            .add(fwd.clone().multiplyScalar(0.48))
            .add(new THREE.Vector3(0, 0.82, 0));
          plateProp.rotation.y = facing;
        }
        if (handProp) {
          handProp.position
            .copy(pos)
            .add(fwd.clone().multiplyScalar(0.45))
            .add(new THREE.Vector3(0, handProp === canProp ? 0.85 : 1.05, 0));
          handProp.rotation.y = facing;
          if (handProp === bookProp) handProp.rotation.x = -0.5;
          if (handProp === canProp) handProp.rotation.z = -0.35 + Math.sin(t * 2.2) * 0.08;
        }
        if (bowlProp.visible) {
          if (activity?.kind === "petCare" && activity.stage === 0) {
            // preparing the portion at the counter, bowl in front of her
            bowlProp.position
              .copy(pos)
              .add(fwd.clone().multiplyScalar(0.5))
              .add(new THREE.Vector3(0, 0.95, 0));
          } else {
            bowlProp.position.set(petPos.x, 0.07, petPos.z);
          }
        }
        if (steamGroup.visible) {
          steamSprites.forEach((sp, i) => {
            const cycle = (t * 0.45 + i / steamSprites.length) % 1;
            sp.position.set(
              Math.sin(t * 1.7 + i * 2.3) * 0.09 * cycle,
              cycle * 0.85,
              Math.cos(t * 1.4 + i * 1.9) * 0.07 * cycle,
            );
            const sc = 0.16 + cycle * 0.34;
            sp.scale.set(sc, sc, 1);
            (sp.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - cycle) * Math.min(1, cycle * 5);
          });
        }
        if (sparkleGroup.visible) {
          sparkleGroup.position.copy(pos);
          sparkles.forEach((star, i) => {
            const a = t * 2.6 + (i * Math.PI * 2) / sparkles.length;
            star.position.set(
              Math.sin(a) * 0.62,
              0.35 + ((t * 0.55 + i / sparkles.length) % 1) * 1.55,
              Math.cos(a) * 0.62,
            );
            star.rotation.y = t * 4 + i;
          });
        }
        // fridge / wardrobe doors swing while she uses them, else close
        {
          const act = activity?.phase === "perform" ? activity : null;
          const fridgeOpen = act?.kind === "furniture" && act.action === "fridge";
          const wardrobeOpen =
            (act?.kind === "furniture" && act.action === "organize") || act?.kind === "dress";
          for (const room of ["kitchen", "bedroom"] as RoomId[]) {
            for (const child of rooms[room].furniture.children) {
              const fridgeDoor = child.getObjectByName("fridge-door");
              if (fridgeDoor) {
                const target = fridgeOpen && act?.uid === child.userData.uid ? -1.85 : 0;
                fridgeDoor.rotation.y = THREE.MathUtils.damp(fridgeDoor.rotation.y, target, 7, dt);
                child.traverse((o) => {
                  if (o instanceof THREE.Mesh) {
                    const m = o.material as THREE.MeshStandardMaterial;
                    if (m?.userData?.fridgeLight) {
                      m.emissiveIntensity = THREE.MathUtils.damp(
                        m.emissiveIntensity, target !== 0 ? 1.15 : 0.25, 7, dt,
                      );
                    }
                  }
                });
              }
              const doorL = child.getObjectByName("wardrobe-door-l");
              const doorR = child.getObjectByName("wardrobe-door-r");
              if (doorL && doorR) {
                const open = wardrobeOpen && (act?.uid === child.userData.uid || act?.kind === "dress");
                doorL.rotation.y = THREE.MathUtils.damp(doorL.rotation.y, open ? -1.9 : 0, 7, dt);
                doorR.rotation.y = THREE.MathUtils.damp(doorR.rotation.y, open ? 1.9 : 0, 7, dt);
              }
              if (child.userData.type === "stove") {
                child.traverse((o) => {
                  if (o instanceof THREE.Mesh) {
                    const m = o.material as THREE.MeshStandardMaterial;
                    if (m?.userData?.stoveGlow) {
                      const on = act?.kind === "cook" && act.stage === 0;
                      m.emissiveIntensity = THREE.MathUtils.damp(
                        m.emissiveIntensity, on ? 2.1 + Math.sin(t * 9) * 0.35 : 0, 8, dt,
                      );
                    }
                  }
                });
              }
            }
          }
        }
      }

      /* pet follow / stay — the pet tracks her actual room, never the
         viewed room; in stay mode it remains in its own room */
      if (petKind) {
        if (petMode === "follow" && petRoom !== charRoom && !activity?.freezePet && !petTrip && !petDrag) {
          // it trots through the doorway after her and walks in
          petRoom = charRoom;
          petHoldPos = null;
          const doorFree = resolveFreePoint(
            charRoom, layouts[charRoom],
            doorway(charRoom).add(new THREE.Vector3(0.45, 0, -0.35)), petRadius(),
          );
          petPos.set(doorFree.x, 0, doorFree.z);
          petWaypoints = [];
          emitLocation();
        }
        const petHere = petRoom === viewRoom;
        // feeder trip arrival / eating, independent of her activity
        if (petTrip && petTrip.phase === "go" && petPos.distanceTo(petTrip.at) < 0.2) {
          petTrip.phase = "eat";
          petTrip.until = now + 5;
          petEatingUntil = now + 5;
          events.onFeederDispense(petTrip.manual);
          spawnHearts(petPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
          const feederNow = findFeeder();
          if (feederNow) {
            const root = rooms[feederNow.room].furniture.children.find((c) => c.userData.uid === feederNow.item.uid);
            const portion = root?.getObjectByName("feeder-bowl-food");
            if (portion) portion.visible = true;
          }
        } else if (petTrip && petTrip.phase === "eat" && now >= petTrip.until) {
          const feederNow = findFeeder();
          if (feederNow) {
            const root = rooms[feederNow.room].furniture.children.find((c) => c.userData.uid === feederNow.item.uid);
            const portion = root?.getObjectByName("feeder-bowl-food");
            if (portion) portion.visible = false;
          }
          petTrip = null;
          emitLocation();
        }
        let dest: THREE.Vector3;
        if (petDrag) {
          dest = petPos.clone(); // carried: it stays in the user's hand
        } else if (petTrip) {
          dest = petTrip.at.clone();
        } else if (activity?.freezePet && !(petPlayAt && now < petPlayUntil)) {
          dest = petPos.clone(); // she is coming to it; it waits for her
        } else if (petPlayAt && now < petPlayUntil && petRoom === "yard") {
          dest = petPlayAt.clone(); // youth+: fetch the ball
        } else if (petHoldPos && now < petHoldUntil) {
          dest = petHoldPos.clone(); // the user put it here; it stays a while
        } else if (petStage === "juvenile" && petRoom === "yard" && (state === "sleep" || isNight)) {
          dest = new THREE.Vector3(-3.85, 0, -0.8); // naps by its nest
        } else if (
          (petStage === "adult" || petStage === "mythic") &&
          petMode === "stay" && petRoom === "yard"
        ) {
          dest = new THREE.Vector3(-2.4, 0, 2.9); // guards the yard entrance
        } else if (petMode === "follow" && state !== "sleep") {
          const followDist = petStage === "juvenile" ? 0.72 : 0.95;
          const back = new THREE.Vector3(
            Math.sin(facing + Math.PI) * followDist, 0, Math.cos(facing + Math.PI) * followDist,
          );
          dest = (state === "swim" ? new THREE.Vector3(2.8, 0, 4.4) : pos.clone().add(back));
        } else {
          const [hx, hz] = PET_HOME[petRoom];
          dest = new THREE.Vector3(hx, 0, hz);
        }
        // the pet respects the same collision volumes: its destination
        // resolves beside furniture and it routes around footprints
        if (!activity?.freezePet && !petDrag) {
          const free = resolveFreePoint(petRoom, layouts[petRoom], dest, petRadius());
          dest = new THREE.Vector3(free.x, 0, free.z);
        }
        let moveTarget = dest;
        const destDist = Math.hypot(dest.x - petPos.x, dest.z - petPos.z);
        if (destDist > 0.08 && segmentBlocked(petRoom, layouts[petRoom], petPos, dest, petRadius())) {
          const goalMoved = !petPathGoal || Math.hypot(dest.x - petPathGoal.x, dest.z - petPathGoal.z) > 0.8;
          if ((goalMoved || petWaypoints.length === 0) && now - petPathAt > 0.7) {
            petPathAt = now;
            petPathGoal = { x: dest.x, z: dest.z };
            petWaypoints = findPath(petRoom, layouts[petRoom], petPos, dest, petRadius()) ?? [];
          }
          while (
            petWaypoints.length &&
            Math.hypot(petWaypoints[0]!.x - petPos.x, petWaypoints[0]!.z - petPos.z) < 0.14
          ) {
            petWaypoints.shift();
          }
          const wp = petWaypoints[0];
          if (wp) moveTarget = new THREE.Vector3(wp.x, 0, wp.z);
        } else {
          petWaypoints = [];
        }
        const to = moveTarget.clone().sub(petPos);
        to.y = 0;
        const d = to.length();
        const moving = destDist > 0.08 && d > 0.03 && petTrip?.phase !== "eat";
        if (moving) {
          const speed = state === "walk" ? 1.55 : 0.9;
          const proposed = petPos.clone().add(
            to.clone().normalize().multiplyScalar(Math.min(d, speed * dt)),
          );
          if (!circleCollides(petRoom, layouts[petRoom], proposed, petRadius() * 0.92)) {
            petPos.copy(proposed);
          } else {
            const slideX = new THREE.Vector3(proposed.x, 0, petPos.z);
            const slideZ = new THREE.Vector3(petPos.x, 0, proposed.z);
            if (!circleCollides(petRoom, layouts[petRoom], slideX, petRadius() * 0.92)) {
              petPos.copy(slideX);
            } else if (!circleCollides(petRoom, layouts[petRoom], slideZ, petRadius() * 0.92)) {
              petPos.copy(slideZ);
            }
          }
        }
        // now and then it just feels good to be alive: a small
        // unprompted hop, a couple of times an hour at most
        if (!moving && !petTrip && !petDrag && now >= petJumpUntil && Math.random() < dt * 0.008) {
          petJumpUntil = now + 0.85;
        }
        // winter: snow on the ground is an invitation — now and then
        // the pet romps in it for a few seconds, bouncing and spinning
        // (the diary hears about it through onWinterEvent; the server
        // cooldown keeps it occasional). Fish in its bowl watches.
        if (winterOn && petKind === "baize" && petRoom === "yard" && !petTrip && !petDrag) {
          if (now < petRompUntil) {
            if (now >= petJumpUntil) petJumpUntil = now + 0.55; // keep bouncing
          } else if (!moving && now >= petRompNextAt && Math.random() < dt * 0.012) {
            petRompUntil = now + 2.6;
            petRompNextAt = now + 240;
            petJumpUntil = now + 0.55;
            events.onWinterEvent("petSnowPlay");
          }
        }
        // carried lift: while the user holds the pet it hovers a
        // little above the floor, like her; the lift eases back down
        // once it is put down
        petLiftY = THREE.MathUtils.damp(petLiftY, petDrag ? 0.3 : 0, 14, dt);
        const model = petModels[petKind];
        if (model) {
          pets.baize.group.visible = false;
          pets.fish.group.visible = false;
          const other = petModels[petKind === "baize" ? "fish" : "baize"];
          if (other) other.group.visible = false;
          model.group.visible = petHere;
          if (moving) {
            model.group.rotation.y = dampAngle(model.group.rotation.y, Math.atan2(to.x, to.z), 8, dt);
          }
          const jumpY = now < petJumpUntil ? Math.abs(Math.sin((petJumpUntil - now) * 6)) * 0.22 : 0;
          model.group.scale.setScalar(petScale());
          model.group.position.set(petPos.x, jumpY + petLiftY, petPos.z);
          if (now < petJumpUntil) model.group.rotation.y += dt * 5;
          model.play(
            petKind === "baize"
              ? state === "care" || now < petEatingUntil
                ? "CanineEating2"
                : moving
                  ? "CanineWalk"
                  : "CanineIdle"
              : moving
                ? "HumanSpWalking6"
                : "HumanSpIdle4",
          );
          model.update(dt);
        } else {
          const pet = pets[petKind];
          pet.group.visible = petHere;
          if (moving) {
            pet.group.rotation.y = dampAngle(pet.group.rotation.y, Math.atan2(to.x, to.z), 8, dt);
          }
          pet.group.scale.setScalar(petScale());
          const jumpY2 = now < petJumpUntil ? Math.abs(Math.sin((petJumpUntil - now) * 6)) * 0.22 : 0;
          pet.group.position.set(petPos.x, jumpY2 + petLiftY + (petKind === "fish" ? Math.sin(t * 2.4) * 0.02 : Math.abs(Math.sin(t * 6)) * (d > 0.1 ? 0.05 : 0.015)), petPos.z);
          if (pet.tail) pet.tail.rotation.y = Math.sin(t * 3.4) * 0.4;
          if (pet.fish) {
            pet.fish.rotation.y = Math.sin(t * 1.7) * 0.7;
            pet.fish.position.y = 0.38 + Math.sin(t * 2.1) * 0.02;
          }
        }
        // 白泽's Christmas scarf rides at its neck, facing its way
        if (christmasOn && petKind === "baize" && petHere) {
          const petObj = petModels.baize?.group ?? pets.baize.group;
          const ry = petObj.rotation.y;
          petScarf.visible = true;
          petScarf.rotation.y = ry;
          petScarf.position.set(
            petPos.x + Math.sin(ry) * 0.24,
            0.44,
            petPos.z + Math.cos(ry) * 0.24,
          );
        } else {
          petScarf.visible = false;
        }
        if (petScarf.visible) petScarf.scale.setScalar(0.85 * petScale());
        // hunger badge + tap target + level-up sparkles follow the pet
        hungerSprite.visible = petHere && petSatiety < 45 && !petTrip;
        if (hungerSprite.visible) {
          const pulse = 0.4 + Math.sin(t * 5) * 0.035;
          hungerSprite.scale.set(pulse, pulse, 1);
          hungerSprite.position.set(petPos.x, 1.02 * petScale() + Math.sin(t * 3) * 0.04, petPos.z);
        }
        petHitMesh.visible = petHere;
        petHitMesh.position.set(petPos.x, 0.45, petPos.z);
        petHitMesh.scale.setScalar(petScale());
        petSparkleGroup.visible = petHere && (now < petSparkleUntil || petStage === "mythic");
        if (petSparkleGroup.visible) {
          petSparkleGroup.position.copy(petPos);
          petSparkles.forEach((star, i) => {
            const a = t * 2.8 + (i * Math.PI * 2) / petSparkles.length;
            star.position.set(
              Math.sin(a) * 0.55 * petScale(),
              0.25 + ((t * 0.5 + i / petSparkles.length) % 1) * 0.95 * petScale(),
              Math.cos(a) * 0.55 * petScale(),
            );
            star.rotation.y = t * 4 + i;
          });
        }
        ballProp.visible = petRoom === "yard" && viewRoom === "yard" && !!petPlayAt && now < petPlayUntil;
        if (ballProp.visible && petPlayAt) ballProp.position.copy(petPlayAt);
      } else {
        pets.baize.group.visible = false;
        pets.fish.group.visible = false;
        petScarf.visible = false;
        hungerSprite.visible = false;
        petHitMesh.visible = false;
        petSparkleGroup.visible = false;
        ballProp.visible = false;
        if (petModels.baize) petModels.baize.group.visible = false;
        if (petModels.fish) petModels.fish.group.visible = false;
      }

      /* 大橘 — its own routine in the indoor rooms. It shows only in
         the room it actually is; switching the view never moves it. */
      {
        const catHere = catRoom === viewRoom;
        const frozen = !!activity?.freezeCat || (editor && catRoom === viewRoom) || catDrag;
        if (now < catEatUntil) {
          catMode = "eat";
          catTarget = null;
          catUntil = Math.max(catUntil, catEatUntil);
        } else if (catMode === "eat") {
          catMode = "groom"; // wash face after eating, obviously
          catUntil = now + 8;
        }
        if (!frozen && now >= catUntil && catMode !== "eat") chooseCatMode(now);
        // where is it heading?
        let catDest: THREE.Vector3 | null = null;
        if (!frozen && catMode === "follow") {
          if (charRoom === "yard" || state === "sleep") {
            catUntil = now; // dignity restored; pick something else
          } else if (catRoom !== charRoom) {
            catGoTo(charRoom, pos.clone(), "follow", Math.max(5, catUntil - now));
          } else {
            const back = new THREE.Vector3(
              Math.sin(facing + Math.PI) * 1.15, 0, Math.cos(facing + Math.PI) * 1.15,
            );
            catDest = pos.clone().add(back);
          }
        } else if (!frozen && catTarget && (catMode === "wander" || catMode === "sleep")) {
          catDest = catTarget;
        }
        let catMoving = false;
        const catZooming = now < catZoomUntil;
        if (catDest) {
          const exempt = catMode === "sleep" ? catNestUid : null;
          if (!exempt) {
            const free = resolveFreePoint(catRoom, layouts[catRoom], catDest, CAT_RADIUS);
            catDest = new THREE.Vector3(free.x, 0, free.z);
          }
          const destDist = Math.hypot(catDest.x - catPos.x, catDest.z - catPos.z);
          if (destDist < 0.14) {
            if (catMode === "wander") {
              catTarget = null;
              catMode = Math.random() < 0.5 ? "sit" : "groom";
              catUntil = now + 9 + Math.random() * 10;
              emitLocation();
            } else if (catMode === "sleep") {
              catTarget = null; // arrived at the nest: curl up
              emitLocation();
            }
          } else {
            let moveTarget = catDest;
            if (segmentBlocked(catRoom, layouts[catRoom], catPos, catDest, CAT_RADIUS, exempt)) {
              const goalMoved = !catPathGoal || Math.hypot(catDest.x - catPathGoal.x, catDest.z - catPathGoal.z) > 0.8;
              if ((goalMoved || catWaypoints.length === 0) && now - catPathAt > 0.7) {
                catPathAt = now;
                catPathGoal = { x: catDest.x, z: catDest.z };
                catWaypoints = findPath(catRoom, layouts[catRoom], catPos, catDest, CAT_RADIUS, exempt) ?? [];
              }
              while (
                catWaypoints.length &&
                Math.hypot(catWaypoints[0]!.x - catPos.x, catWaypoints[0]!.z - catPos.z) < 0.14
              ) {
                catWaypoints.shift();
              }
              const wp = catWaypoints[0];
              if (wp) moveTarget = new THREE.Vector3(wp.x, 0, wp.z);
            } else {
              catWaypoints = [];
            }
            const to = moveTarget.clone().sub(catPos);
            to.y = 0;
            const d = to.length();
            if (d > 0.03) {
              catMoving = true;
              catFacing = dampAngle(catFacing, Math.atan2(to.x, to.z), 7, dt);
              const speed = catZooming ? 2.3 : catMode === "follow" && state === "walk" ? 1.35 : 0.82;
              const proposed = catPos.clone().add(
                to.clone().normalize().multiplyScalar(Math.min(d, speed * dt)),
              );
              if (!circleCollides(catRoom, layouts[catRoom], proposed, CAT_RADIUS * 0.92, exempt)) {
                catPos.copy(proposed);
              } else {
                const slideX = new THREE.Vector3(proposed.x, 0, catPos.z);
                const slideZ = new THREE.Vector3(catPos.x, 0, proposed.z);
                if (!circleCollides(catRoom, layouts[catRoom], slideX, CAT_RADIUS * 0.92, exempt)) {
                  catPos.copy(slideX);
                } else if (!circleCollides(catRoom, layouts[catRoom], slideZ, CAT_RADIUS * 0.92, exempt)) {
                  catPos.copy(slideZ);
                } else if (catMode === "wander") {
                  catUntil = now; // boxed in: do something else
                }
              }
            }
          }
        }
        // pose targets per mode, damped so transitions melt together
        const sleeping = catMode === "sleep" && !catTarget;
        const sitting = catMode === "sit" || catMode === "groom";
        const purring = now < catPurrUntil;
        const bodyPitch = catDrag ? -0.12 : sleeping ? 0.12 : sitting ? -0.42 : catMode === "stretch" ? 0.3 : catMode === "eat" ? 0.14 : 0;
        const bodyY = sleeping ? -0.1 : sitting ? 0.05 : 0;
        const headPitch = sleeping ? 0.62 : catMode === "eat" ? 0.72 + Math.sin(t * 6) * 0.09
          : catMode === "groom" ? 0.5 + Math.sin(t * 3.2) * 0.16
          : catMode === "stretch" ? 0.35 : sitting ? 0.3 : 0;
        cat.body.rotation.x = THREE.MathUtils.damp(cat.body.rotation.x, bodyPitch, 6, dt);
        cat.body.position.y = THREE.MathUtils.damp(
          cat.body.position.y,
          bodyY + (catMoving ? Math.abs(Math.sin(t * 7)) * 0.03 : 0),
          8, dt,
        );
        const breathe = sleeping ? 1 + Math.sin(t * 1.7) * 0.025 : purring ? 1 + Math.sin(t * 9) * 0.012 : 1;
        cat.body.scale.set(1, (sleeping ? 0.8 : 1) * breathe, sleeping ? 0.92 : 1);
        cat.head.rotation.x = THREE.MathUtils.damp(cat.head.rotation.x, headPitch, 7, dt);
        cat.head.rotation.y = THREE.MathUtils.damp(
          cat.head.rotation.y,
          sitting && !sleeping ? Math.sin(t * 0.6) * 0.22 : 0,
          4, dt,
        );
        // legs: swing while walking, fold away to sleep, one up to groom
        cat.legs.forEach((leg, i) => {
          let targetRot = 0;
          if (catDrag) targetRot = 0.18 + Math.sin(t * 3 + i * 1.7) * 0.14; // legs dangle while carried
          else if (catMoving) targetRot = Math.sin(t * (catZooming ? 13 : 7) + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55;
          else if (sleeping) targetRot = -1.35;
          else if (catMode === "groom" && i === 1) targetRot = -1.7 + Math.sin(t * 3.2) * 0.35;
          else if (catMode === "stretch" && i < 2) targetRot = -0.95;
          else if (sitting && i >= 2) targetRot = -1.1;
          leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, targetRot, 9, dt);
        });
        // tail: slow sway awake, wrapped round asleep, tip flicks sitting
        cat.tail.rotation.y = THREE.MathUtils.damp(
          cat.tail.rotation.y,
          sleeping ? 2.0 : Math.sin(t * (catMoving ? 2.6 : 1.4)) * 0.32,
          5, dt,
        );
        cat.tail.rotation.x = THREE.MathUtils.damp(
          cat.tail.rotation.x, sleeping ? 0.9 : catMode === "stretch" ? -0.25 : 0, 5, dt,
        );
        // ears twitch now and then
        cat.ears.forEach((ear, i) => {
          const twitch = Math.sin(t * 13 + i * 7) > 0.985 ? 0.25 : 0;
          ear.rotation.x = THREE.MathUtils.damp(ear.rotation.x, twitch, 14, dt);
        });
        // eyes: closed asleep, half-mast purring, blinking otherwise
        if (now >= catBlinkAt) catBlinkAt = now + 2 + Math.random() * 3.5;
        const blinking = catBlinkAt - now > 2.2 && (now % 1) < 0.12;
        const eyeScale = sleeping ? 0.06 : purring ? 0.35 : blinking ? 0.1 : 1;
        for (const eye of cat.eyes) {
          eye.scale.y = THREE.MathUtils.damp(eye.scale.y, eyeScale * 1.1, 16, dt);
        }
        cat.group.visible = catHere;
        catLiftY = THREE.MathUtils.damp(catLiftY, catDrag ? 0.3 : 0, 14, dt);
        cat.group.position.set(catPos.x, catLiftY, catPos.z);
        cat.group.rotation.y = catFacing;
        catHitMesh.visible = catHere;
        catHitMesh.position.set(catPos.x, 0.4, catPos.z);
        catHungerSprite.visible = catHere && catSatiety < 45 && catMode !== "eat";
        if (catHungerSprite.visible) {
          const pulse = 0.38 + Math.sin(t * 5) * 0.03;
          catHungerSprite.scale.set(pulse, pulse, 1);
          catHungerSprite.position.set(catPos.x, 0.98 + Math.sin(t * 3) * 0.04, catPos.z);
        }
        zzzSprite.visible = catHere && sleeping;
        if (zzzSprite.visible) {
          zzzSprite.position.set(
            catPos.x + 0.28, 0.72 + Math.sin(t * 1.7) * 0.05, catPos.z,
          );
          (zzzSprite.material as THREE.SpriteMaterial).opacity =
            0.65 + Math.sin(t * 1.7) * 0.3;
        }
        catBowl.visible = catHere && catMode === "eat";
        if (catBowl.visible) {
          catBowl.position.set(
            catPos.x + Math.sin(catFacing) * 0.52, 0,
            catPos.z + Math.cos(catFacing) * 0.52,
          );
        }
      }

      /* hearts */
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i]!;
        const age = now - h.born;
        if (age > h.life) {
          heartsRoot.remove(h.sprite);
          (h.sprite.material as THREE.Material).dispose();
          hearts.splice(i, 1);
        } else {
          h.sprite.position.y += dt * 0.55;
          h.sprite.position.x += h.vx * dt;
          (h.sprite.material as THREE.SpriteMaterial).opacity = 1 - age / h.life;
        }
      }

      /* selection outline pulse + editor body ring follows her */
      if (selGroup.visible) {
        selFillMat.opacity = 0.17 + Math.sin(t * 5) * 0.06;
      }
      if (editor && charRing.visible) charRing.position.set(pos.x, 0.04, pos.z);
      /* carried drop marker: green where she can stand, red over furniture */
      dropRing.visible = charDrag && charRoom === viewRoom;
      if (dropRing.visible) {
        dropRing.position.set(pos.x, 0.05, pos.z);
        const blocked = circleCollides(charRoom, layouts[charRoom], pos, CHAR_RADIUS);
        dropRingMat.color.set(blocked ? 0xe85a5a : 0x7fe8a8);
      }

      composer.render();
    } catch {
      // keep the loop alive through transient errors; the next frame retries
    } finally {
      // raf already scheduled at the top
    }
  }

  function dampAngle(current: number, targetAngle: number, lambda: number, dt: number): number {
    let diff = (targetAngle - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * (1 - Math.exp(-lambda * dt));
  }

  /* ------------------------------ resizing ------------------------------ */

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    const aspect = w / h;
    // Fit the whole diorama: on a portrait phone the isometric room is much
    // wider than it is tall, so the base view grows until the room's full
    // width (about 14.8 world units projected) fits the screen.
    baseView = aspect >= 1 ? 10.6 : THREE.MathUtils.clamp(14.8 / aspect, 12, 27);
    const halfH = (baseView * zoomFactor) / 2;
    camera.left = -halfH * aspect;
    camera.right = halfH * aspect;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
    applyCamera();
  }

  /** Camera base position plus the user's one-finger pan offset. */
  function applyCamera() {
    camera.position.set(11.5 + panOffset.x, 10.5, 11.5 + panOffset.z);
    camera.lookAt(panOffset.x, 0.1, panOffset.z);
  }
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  /* ------------------------------ pointers ------------------------------ */
  // Mobile-first gestures, all on the canvas (touch-action: none, so the
  // page never scrolls or zooms under a finger):
  //   editor   — tap/drag a piece directly (generous footprint targets),
  //              tap empty floor to deselect, drag empty floor to pan,
  //              pinch to zoom, two-finger twist rotates the selection
  //              in 15° steps; invalid drops revert with a reason.
  //   play     — tap her to pat, drag her to carry (drop resolves beside
  //              furniture); the pet and 大橘 work the same way (tap to
  //              pat, drag to carry — the pet stays where it is put for
  //              a while, the cat resumes its routine from there),
  //              tap/long-press furniture for its interaction
  //              menu, tap floor to walk there, drag floor to pan.

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointers = new Map<number, { x: number; y: number }>();
  let dragUid: string | null = null;
  let dragOffset = new THREE.Vector3();
  let dragStart: { x: number; z: number; rot: number } | null = null;
  let downAt = { x: 0, y: 0 };
  let pinchDist = 0;
  let pinchAngle = 0;
  let twistAccum = 0;
  let gestureStartRot: number | null = null;
  let gestureConsumed = false; // a pinch/twist just ended; swallow the rest
  let charCandidate = false; // pointer went down on her; a move turns it into a carry
  let petCandidate = false; // pointer went down on the pet
  let catCandidate = false; // pointer went down on 大橘
  let charGrabOffset = new THREE.Vector3();
  let petGrabOffset = new THREE.Vector3();
  let catGrabOffset = new THREE.Vector3();
  let panStart: { x: number; y: number; panX: number; panZ: number } | null = null;
  let panning = false;
  let downTarget: InteractTarget | null = null;
  let editorTapEmpty = false;
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
  let longPressed = false;
  let lastInvalidNoticeAt = 0;

  function setNdc(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }

  function floorPoint(e: PointerEvent): THREE.Vector3 | null {
    setNdc(e);
    const p = new THREE.Vector3();
    return raycaster.ray.intersectPlane(floorPlane, p) ? p : null;
  }

  function rootOf(obj: THREE.Object3D): THREE.Object3D {
    let cur: THREE.Object3D = obj;
    while (cur.parent && cur.parent !== rooms[viewRoom].furniture && cur.parent !== scene) {
      cur = cur.parent;
    }
    return cur;
  }

  /**
   * Which furniture is under the finger? Raycast first (solid pieces
   * win over rugs beneath them), then footprint proximity so small
   * pieces are still easy to grab on a phone.
   */
  function pickFurniture(e: PointerEvent): PlacedItem | null {
    setNdc(e);
    const hits = raycaster.intersectObjects(rooms[viewRoom].furniture.children, true);
    let rugHit: PlacedItem | null = null;
    for (const hit of hits) {
      const root = rootOf(hit.object);
      const uid = root.userData.uid as string | undefined;
      if (!uid) continue;
      const item = layouts[viewRoom].find((i) => i.uid === uid);
      if (!item) continue;
      if (!CATALOG_BY_TYPE[item.type]?.walkable) return item;
      rugHit = rugHit ?? item;
    }
    const p = floorPoint(e);
    if (p) {
      let best: PlacedItem | null = null;
      let bestDist = Infinity;
      for (const item of layouts[viewRoom]) {
        if (CATALOG_BY_TYPE[item.type]?.walkable) continue;
        const d = distToObb(p, itemObb(item));
        const reach = editor ? 0.42 : 0.08;
        if (d < reach && d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      if (best) return best;
    }
    return rugHit;
  }

  function pickFixture(e: PointerEvent): InteractTarget | null {
    const names: Record<RoomId, string[]> = {
      bedroom: [],
      living: ["messageboard", "photowall"],
      kitchen: [],
      yard: ["pool", "dummy", "chest"],
    };
    const list = names[viewRoom];
    if (!list.length) return null;
    setNdc(e);
    const root = rooms[viewRoom].root;
    for (const name of list) {
      const obj = root.getObjectByName(`fixture-${name}`);
      if (obj && raycaster.intersectObject(obj, true).length) {
        return { kind: "fixture", room: viewRoom, uid: `fixture-${name}`, type: name };
      }
    }
    return null;
  }

  /**
   * Put the carried pet down — beside the furniture, never inside it —
   * and let it stay where it was put for a while before its routine
   * (following her / its home spot / a feeder trip) takes over again.
   */
  function dropPet() {
    const free = resolveFreePoint(petRoom, layouts[petRoom], petPos, petRadius());
    petPos.set(free.x, 0, free.z);
    petHoldPos = petPos.clone();
    petHoldUntil = perfNow() + 90;
    petJumpUntil = perfNow() + 0.9; // a happy hop on landing
    spawnHearts(petPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 3);
    emitLocation();
  }

  /**
   * Put 大橘 down — beside the furniture (its nest stays a legal
   * landing spot); it sits there purring a moment, then resumes its
   * own routine from the new spot.
   */
  function dropCat() {
    const free = resolveFreePoint(catRoom, layouts[catRoom], catPos, CAT_RADIUS, catNestUid);
    catPos.set(free.x, 0, free.z);
    catMode = "sit";
    catTarget = null;
    catUntil = perfNow() + 10 + Math.random() * 8;
    catPurrUntil = perfNow() + 4;
    spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
    emitLocation();
  }

  function noticeInvalid(reason: string | null) {
    const now = perfNow();
    if (now - lastInvalidNoticeAt < 1.2) return;
    lastInvalidNoticeAt = now;
    events.onEditorNotice(`这里放不下${reason ? `：${reason}` : ""}，已经回到原位。`);
  }

  /** Rotate the selection, reverting (with a reason) when it would overlap. */
  function rotateSelectedBy(steps: number) {
    const obj = selectedObject();
    const item = layouts[viewRoom].find((i) => i.uid === selectedUid);
    if (!obj || !item || !selectedUid) return;
    const from = item.rot;
    const to = ((from + steps * 15) % 360 + 360) % 360;
    item.rot = to;
    const v = validityOf(item);
    if (!v.valid) {
      item.rot = from;
      noticeInvalid(v.reason);
      updateSelectionVisual();
      emitValidity();
      return;
    }
    obj.rotation.y = (to * Math.PI) / 180;
    updateEditorVisuals();
    events.onRotate(selectedUid, to);
    emitValidity();
  }

  /**
   * Snap a dragged centre: 0.1 grid, flush-to-wall, and centre/edge
   * alignment with neighbours — with guide lines showing the snap.
   */
  function snapPosition(item: PlacedItem, nx: number, nz: number): { x: number; z: number } {
    const half = aabbHalf(item);
    let x = Math.round(nx * 10) / 10;
    let z = Math.round(nz * 10) / 10;
    let guideAtX: number | null = null;
    let guideAtZ: number | null = null;
    const wall = 5.0;
    if (Math.abs(x - half.x + wall) < 0.16) { x = -wall + half.x; guideAtX = -wall; }
    if (Math.abs(x + half.x - wall) < 0.16) { x = wall - half.x; guideAtX = wall; }
    if (Math.abs(z - half.z + wall) < 0.16) { z = -wall + half.z; guideAtZ = -wall; }
    if (Math.abs(z + half.z - wall) < 0.16) { z = wall - half.z; guideAtZ = wall; }
    for (const other of layouts[viewRoom]) {
      if (other.uid === item.uid) continue;
      const oh = aabbHalf(other);
      for (const cand of [other.x, other.x - oh.x - half.x, other.x + oh.x + half.x]) {
        if (Math.abs(x - cand) < 0.12) { x = cand; guideAtX = cand === other.x ? other.x : cand + (cand < other.x ? half.x : -half.x); }
      }
      for (const cand of [other.z, other.z - oh.z - half.z, other.z + oh.z + half.z]) {
        if (Math.abs(z - cand) < 0.12) { z = cand; guideAtZ = cand === other.z ? other.z : cand + (cand < other.z ? half.z : -half.z); }
      }
    }
    x = THREE.MathUtils.clamp(x, -ROOM_HALF + half.x, ROOM_HALF - half.x);
    z = THREE.MathUtils.clamp(z, -ROOM_HALF + half.z, ROOM_HALF - half.z);
    guideX.visible = guideAtX !== null;
    if (guideAtX !== null) guideX.position.x = guideAtX;
    guideZ.visible = guideAtZ !== null;
    if (guideAtZ !== null) guideZ.position.z = guideAtZ;
    return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
  }

  function clearLongPress() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  function onPointerDown(e: PointerEvent) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { x: e.clientX, y: e.clientY };
    longPressed = false;
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const a = pts[0]!;
      const b = pts[1]!;
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
      twistAccum = 0;
      const sel = layouts[viewRoom].find((i) => i.uid === selectedUid);
      gestureStartRot = editor && sel ? sel.rot : null;
      // a second finger ends any one-finger drag/carry/pan cleanly
      if (dragUid && dragStart) {
        const item = layouts[viewRoom].find((i) => i.uid === dragUid);
        const obj = selectedObject();
        if (item && obj && !validityOf(item).valid) {
          item.x = dragStart.x;
          item.z = dragStart.z;
          obj.position.set(item.x, 0, item.z);
          events.onMove(dragUid, item.x, item.z);
        }
        updateEditorVisuals();
      }
      dragUid = null;
      dragStart = null;
      charCandidate = false;
      petCandidate = false;
      catCandidate = false;
      if (charDrag) {
        charDrag = false;
        const free = resolveFreePoint(charRoom, layouts[charRoom], pos, CHAR_RADIUS);
        pos.set(free.x, 0, free.z);
        emitLocation();
      }
      if (petDrag) {
        petDrag = false;
        dropPet();
      }
      if (catDrag) {
        catDrag = false;
        dropCat();
      }
      panStart = null;
      panning = false;
      downTarget = null;
      editorTapEmpty = false;
      clearLongPress();
      return;
    }
    if (editor) {
      const item = pickFurniture(e);
      if (item) {
        select(item.uid);
        dragUid = item.uid;
        dragStart = { x: item.x, z: item.z, rot: item.rot };
        events.onDragStart(item.uid);
        const p = floorPoint(e);
        if (p) dragOffset.set(item.x - p.x, 0, item.z - p.z);
        return;
      }
      editorTapEmpty = true;
      panStart = { x: e.clientX, y: e.clientY, panX: panOffset.x, panZ: panOffset.z };
      return;
    }
    // pressing on her starts a possible carry: a short press stays a tap
    // (pat, handled on pointer-up); moving past the threshold picks her up.
    if (charRoom === viewRoom && state !== "sleep" && state !== "swim") {
      setNdc(e);
      if (raycaster.intersectObject(hitMesh, false).length) {
        charCandidate = true;
        // patting her while she sits/lies on furniture must not stand
        // her up; other activities yield to the user immediately
        if (!(activity?.kind === "furniture" && activity.pose !== "stand")) {
          cancelActivity();
        }
        userHold(20);
        const p = floorPoint(e);
        if (p) charGrabOffset.set(pos.x - p.x, 0, pos.z - p.z);
        return;
      }
    }
    if (petKind && petRoom === viewRoom) {
      setNdc(e);
      if (raycaster.intersectObject(petHitMesh, false).length) {
        petCandidate = true;
        const p = floorPoint(e);
        if (p) petGrabOffset.set(petPos.x - p.x, 0, petPos.z - p.z);
        return;
      }
    }
    if (catRoom === viewRoom) {
      setNdc(e);
      if (raycaster.intersectObject(catHitMesh, false).length) {
        catCandidate = true;
        const p = floorPoint(e);
        if (p) catGrabOffset.set(catPos.x - p.x, 0, catPos.z - p.z);
        return;
      }
    }
    const item = pickFurniture(e);
    const fixture = item ? null : pickFixture(e);
    if (item || fixture) {
      downTarget = item
        ? { kind: "furniture", room: viewRoom, uid: item.uid, type: item.type }
        : fixture;
      const target = downTarget;
      clearLongPress();
      longPressTimer = setTimeout(() => {
        longPressed = true;
        if (target) events.onFurnitureTap(target);
      }, 480);
    }
    panStart = { x: e.clientX, y: e.clientY, panX: panOffset.x, panZ: panOffset.z };
  }

  function onPointerMove(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const a = pts[0]!;
      const b = pts[1]!;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0 && d > 0) {
        zoomFactor = THREE.MathUtils.clamp(zoomFactor * (pinchDist / d), 0.5, 1.45);
        resize();
      }
      pinchDist = d;
      // two-finger twist rotates the selected piece in 15° steps
      if (editor && selectedUid && gestureStartRot !== null) {
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        let delta = ((angle - pinchAngle) * 180) / Math.PI;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        pinchAngle = angle;
        twistAccum += delta;
        const steps = Math.trunc(twistAccum / 15);
        const item = layouts[viewRoom].find((i) => i.uid === selectedUid);
        const obj = selectedObject();
        if (item && obj) {
          const rot = ((gestureStartRot + steps * 15) % 360 + 360) % 360;
          if (rot !== item.rot) {
            item.rot = rot;
            obj.rotation.y = (rot * Math.PI) / 180;
            updateSelectionVisual();
            emitValidity();
          }
        }
      }
      return;
    }
    if (charCandidate && !charDrag && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) {
      charDrag = true;
      target = null;
      waypoints = [];
      pending = null;
      cancelActivity(); // stands her up off furniture first, if seated
      userHold(25);
      if (state === "walk" || state === "sit" || state === "lie") setState("idle");
      const p = floorPoint(e);
      if (p) charGrabOffset.set(pos.x - p.x, 0, pos.z - p.z);
    }
    if (charDrag) {
      const p = floorPoint(e);
      if (p) {
        pos.set(
          THREE.MathUtils.clamp(p.x + charGrabOffset.x, -WALK_HALF, WALK_HALF),
          0,
          THREE.MathUtils.clamp(p.z + charGrabOffset.z, -WALK_HALF, WALK_HALF),
        );
        facing = 0.8;
      }
      return;
    }
    // pressing on the pet and moving past the threshold picks it up,
    // exactly like carrying her; a short press stays a tap (pat)
    if (petCandidate && !petDrag && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) {
      petDrag = true;
      // interrupt whatever it was up to: a feeder trip (hide a portion
      // already served), a game of fetch, or her coming to care for it
      if (petTrip) {
        if (petTrip.phase === "eat") {
          const feederNow = findFeeder();
          if (feederNow) {
            const root = rooms[feederNow.room].furniture.children.find((c) => c.userData.uid === feederNow.item.uid);
            const portion = root?.getObjectByName("feeder-bowl-food");
            if (portion) portion.visible = false;
          }
        }
        petTrip = null;
      }
      petPlayAt = null;
      petWaypoints = [];
      petHoldPos = null;
      if (activity?.freezePet) cancelActivity();
      const p = floorPoint(e);
      if (p) petGrabOffset.set(petPos.x - p.x, 0, petPos.z - p.z);
    }
    if (petDrag) {
      const p = floorPoint(e);
      if (p) {
        petPos.set(
          THREE.MathUtils.clamp(p.x + petGrabOffset.x, -WALK_HALF, WALK_HALF),
          0,
          THREE.MathUtils.clamp(p.z + petGrabOffset.z, -WALK_HALF, WALK_HALF),
        );
      }
      return;
    }
    // same carry gesture for 大橘: moving past the threshold picks it
    // up (waking it if it was asleep); a short press stays a tap
    if (catCandidate && !catDrag && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) {
      catDrag = true;
      catEatUntil = 0;
      catTarget = null;
      catWaypoints = [];
      if (activity?.freezeCat) cancelActivity();
      if (catMode === "sleep" || catMode === "eat") catMode = "sit";
      catUntil = perfNow() + 30;
      const p = floorPoint(e);
      if (p) catGrabOffset.set(catPos.x - p.x, 0, catPos.z - p.z);
    }
    if (catDrag) {
      const p = floorPoint(e);
      if (p) {
        catPos.set(
          THREE.MathUtils.clamp(p.x + catGrabOffset.x, -WALK_HALF, WALK_HALF),
          0,
          THREE.MathUtils.clamp(p.z + catGrabOffset.z, -WALK_HALF, WALK_HALF),
        );
      }
      return;
    }
    if (editor && dragUid) {
      const p = floorPoint(e);
      if (!p) return;
      const item = layouts[viewRoom].find((i) => i.uid === dragUid);
      const obj = selectedObject();
      if (!item || !obj) return;
      const snapped = snapPosition(item, p.x + dragOffset.x, p.z + dragOffset.z);
      item.x = snapped.x;
      item.z = snapped.z;
      obj.position.set(snapped.x, 0, snapped.z);
      updateSelectionVisual();
      emitValidity();
      events.onMove(dragUid, snapped.x, snapped.z);
      return;
    }
    if (panStart) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      if (!panning && Math.hypot(dx, dy) > 9) {
        panning = true;
        clearLongPress();
        downTarget = null;
        editorTapEmpty = false;
      }
      if (panning) {
        const rect = canvas.getBoundingClientRect();
        const worldPerPixel = (baseView * zoomFactor) / Math.max(1, rect.height);
        // screen right on the floor is (+x,-z)/√2; screen up is (-x,-z)/√2.
        // Content follows the finger, so the camera moves the other way.
        const inv = Math.SQRT1_2 * worldPerPixel;
        panOffset.x = THREE.MathUtils.clamp(panStart.panX - dx * inv - dy * inv, -2.6, 2.6);
        panOffset.z = THREE.MathUtils.clamp(panStart.panZ + dx * inv - dy * inv, -2.6, 2.6);
        applyCamera();
      }
    }
  }

  function onPointerUp(e: PointerEvent) {
    pointers.delete(e.pointerId);
    clearLongPress();
    if (pinchDist > 0) {
      // pinch/twist gesture ending: validate the twist rotation
      pinchDist = 0;
      gestureConsumed = pointers.size > 0;
      if (editor && selectedUid && gestureStartRot !== null) {
        const item = layouts[viewRoom].find((i) => i.uid === selectedUid);
        const obj = selectedObject();
        if (item && obj && item.rot !== gestureStartRot) {
          const v = validityOf(item);
          if (!v.valid) {
            item.rot = gestureStartRot;
            obj.rotation.y = (item.rot * Math.PI) / 180;
            noticeInvalid(v.reason);
          } else {
            events.onRotate(selectedUid, item.rot);
          }
          updateEditorVisuals();
          emitValidity();
        }
      }
      gestureStartRot = null;
      return;
    }
    if (gestureConsumed) {
      if (pointers.size === 0) gestureConsumed = false;
      return;
    }
    if (charDrag) {
      // put her down — beside the furniture, never inside it
      charDrag = false;
      charCandidate = false;
      const free = resolveFreePoint(charRoom, layouts[charRoom], pos, CHAR_RADIUS);
      const shifted = Math.hypot(free.x - pos.x, free.z - pos.z) > 0.06;
      pos.set(free.x, 0, free.z);
      charRoot.position.copy(pos);
      if (shifted) events.onSay("这里有家具，我站到旁边啦。");
      idleSince = perfNow();
      lastRoutine = perfNow();
      userHold(25);
      emitLocation();
      return;
    }
    if (petDrag) {
      // put the pet down — beside the furniture, never inside it;
      // it stays where it was put for a while (see dropPet)
      petDrag = false;
      petCandidate = false;
      dropPet();
      return;
    }
    if (catDrag) {
      catDrag = false;
      catCandidate = false;
      dropCat();
      return;
    }
    charCandidate = false;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    if (editor) {
      if (dragUid && dragStart) {
        const item = layouts[viewRoom].find((i) => i.uid === dragUid);
        const obj = selectedObject();
        if (item && obj) {
          const v = validityOf(item);
          if (!v.valid) {
            item.x = dragStart.x;
            item.z = dragStart.z;
            obj.position.set(item.x, 0, item.z);
            events.onMove(dragUid, item.x, item.z);
            noticeInvalid(v.reason);
          }
        }
        dragUid = null;
        dragStart = null;
        guideX.visible = false;
        guideZ.visible = false;
        updateEditorVisuals();
        emitValidity();
        return;
      }
      if (editorTapEmpty && moved <= 9 && !panning) select(null);
      editorTapEmpty = false;
      panStart = null;
      panning = false;
      return;
    }
    panStart = null;
    const wasPanning = panning;
    panning = false;
    if (wasPanning || moved > 9 || longPressed) {
      downTarget = null;
      petCandidate = false;
      catCandidate = false;
      return;
    }
    if (petCandidate) {
      petCandidate = false;
      spawnHearts(petPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 3);
      events.onPetTap();
      return;
    }
    if (catCandidate) {
      catCandidate = false;
      catPurrUntil = perfNow() + 4;
      if (catMode === "sleep") {
        catUntil = Math.min(catUntil, perfNow() + 6); // stirs, stretches soon
      }
      spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
      events.onCatTap();
      return;
    }
    // a tap: what did it hit? Interactions only reach her in her own
    // room; from another viewed room the menu offers summoning instead.
    const here = charRoom === viewRoom;
    const sayAbsent = () =>
      events.onSay(`我还在${ROOM_LABEL[charRoom]}呢，召唤我过去吧。`);
    setNdc(e);
    if (state === "swim" && here) {
      if (raycaster.intersectObject(whale.group, true).length) {
        exitSwim(true);
        userHold(20);
        downTarget = null;
        return;
      }
    }
    if (state !== "sleep" && here) {
      if (raycaster.intersectObject(hitMesh, false).length) {
        if (charModel) {
          charRoot.scale.set(1.06, 0.9, 1.06);
          setTimeout(() => charRoot.scale.set(1, 1, 1), 130);
        } else {
          rig.body.scale.set(1.06, 0.9, 1.06);
          setTimeout(() => rig.body.scale.set(1, 1, 1), 130);
        }
        spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 3);
        events.onPat();
        events.onSay(pick(LINES.pat));
        idleSince = perfNow();
        userHold(20);
        downTarget = null;
        return;
      }
    }
    if (downTarget) {
      events.onFurnitureTap(downTarget);
      downTarget = null;
      return;
    }
    if (viewRoom === "bedroom" && charRoom === "bedroom" && state === "sleep") {
      wakeInternal(true);
      userHold(600);
      return;
    }
    if (!here) {
      const p = floorPoint(e);
      if (p && Math.abs(p.x) <= 4.6 && Math.abs(p.z) <= 4.6) sayAbsent();
      return;
    }
    if (state !== "sleep" && state !== "swim" && state !== "practice") {
      const p = floorPoint(e);
      if (p && Math.abs(p.x) <= 4.6 && Math.abs(p.z) <= 4.6) {
        cancelActivity();
        userHold(25);
        walkTo(new THREE.Vector3(p.x, 0, p.z));
      }
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    // in the editor the wheel turns the selected piece in 15° steps,
    // like the original project's editor; elsewhere it zooms
    if (editor && selectedUid) {
      rotateSelectedBy(e.deltaY > 0 ? 1 : -1);
      return;
    }
    zoomFactor = THREE.MathUtils.clamp(zoomFactor * (1 + e.deltaY * 0.0011), 0.5, 1.45);
    resize();
  }

  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  applyDaylight();
  animate();

  /* ------------------------------- handle ------------------------------- */

  return {
    setRoom,
    setLayout,
    setChristmasDecor,
    setWinterTheme,
    setEditor(on: boolean) {
      editor = on;
      // furnishing the viewed room only pauses her if she is in it;
      // editing another room never interrupts or relocates her
      if (on && charRoom === viewRoom) {
        cancelActivity();
        if (state === "walk") {
          target = null;
          waypoints = [];
          pending = null;
          journey = null;
          setState("idle");
          idleSince = perfNow();
          emitLocation();
        }
      }
      if (!on) {
        select(null);
        guideX.visible = false;
        guideZ.visible = false;
        if (charRoom === viewRoom) userHold(3);
        schedulerAt = 0;
      }
      updateEditorVisuals();
    },
    setCharacterLocation(loc) {
      charRoom = loc.room;
      petRoom = loc.petRoom;
      pos.set(loc.x, 0, loc.z);
      petPos.set(loc.petX, 0, loc.petZ);
      // a saved spot may now be inside a footprint (layout changed
      // since, or she was left sitting on furniture): stand beside it
      if (loc.activity !== "sleep" && loc.activity !== "swim") {
        const free = resolveFreePoint(charRoom, layouts[charRoom], pos, CHAR_RADIUS);
        pos.set(free.x, 0, free.z);
      }
      const petFree = resolveFreePoint(petRoom, layouts[petRoom], petPos, petRadius());
      petPos.set(petFree.x, 0, petFree.z);
      catRoom = loc.catRoom === "yard" ? "living" : loc.catRoom;
      catPos.set(loc.catX, 0, loc.catZ);
      catSeeded = true;
      catMode = "sleep";
      catTarget = null;
      catUntil = perfNow() + 25 + Math.random() * 30;
      facing = loc.facing;
      journey = null;
      target = null;
      pending = null;
      activity = null;
      hideProps();
      sitY = 0;
      charRoot.position.copy(pos);
      charRoot.rotation.set(0, facing, 0);
      charRoot.scale.set(1, 1, 1);
      locationSeeded = true;
      lastEmittedLocation = "";
      // restore the pose she was left in where that makes sense;
      // work/make/wait/task resume through presence + scheduler, and a
      // walk interrupted by reload simply leaves her standing there
      if (loc.activity === "sleep" && charRoom === "bedroom") {
        startSleep(false);
      } else if (loc.activity === "swim" && charRoom === "yard") {
        startSwim(false);
      } else {
        state = "idle";
        idleSince = perfNow();
        events.onStateChange("idle");
      }
      updateVisibility();
    },
    summonTo(room) {
      // Kun explicitly called her: she comes to the viewed room,
      // walking through the doorway, whatever she was doing
      cancelActivity();
      userHold(25);
      if (state === "sleep") wakeInternal(true);
      if (state === "swim") exitSwim(true);
      const at = room === "yard" ? new THREE.Vector3(-0.6, 0, 1.4) : new THREE.Vector3(0.2, 0, 0.9);
      if (room === charRoom) {
        events.onSay("我就在这儿呀。");
        walkTo(at, "summon");
      } else {
        events.onSay(`来啦，我从${ROOM_LABEL[charRoom]}过来。`);
        travelTo(room, at, "summon");
      }
    },
    addItem(type: string) {
      if (viewRoom === "yard") return null;
      // spawn at the nearest legal free spot — never overlapping other
      // furniture, her, or the pet — so it can be grabbed immediately
      const spot = findFreeSpot(viewRoom, type, 0, layouts[viewRoom], editorBodies());
      if (!spot) return null;
      const uid = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
      const item: PlacedItem = { uid, type, x: spot.x, z: spot.z, rot: 0 };
      layouts[viewRoom] = [...layouts[viewRoom], item];
      setLayout(viewRoom, layouts[viewRoom]);
      select(uid);
      return item;
    },
    duplicateSelected() {
      const src = layouts[viewRoom].find((i) => i.uid === selectedUid);
      if (!src || viewRoom === "yard") return null;
      const spot = findFreeSpot(
        viewRoom, src.type, src.rot, layouts[viewRoom], editorBodies(),
        { x: src.x + 0.8, z: src.z + 0.8 },
      );
      if (!spot) return null;
      const uid = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
      const item: PlacedItem = { uid, type: src.type, x: spot.x, z: spot.z, rot: src.rot };
      layouts[viewRoom] = [...layouts[viewRoom], item];
      setLayout(viewRoom, layouts[viewRoom]);
      select(uid);
      return item;
    },
    rotateSelected(dir = 1) {
      rotateSelectedBy(dir);
    },
    deselect() {
      select(null);
    },
    interactWith,
    setDevices(next: Record<string, boolean>) {
      devices = { ...next };
      applyDeviceLighting();
    },
    setNotes(notes: StickyNote[]) {
      const hadUnread = stickyNotes.some((n) => n.readAt == null);
      stickyNotes = notes;
      renderNotes();
      const hasUnread = notes.some((n) => n.readAt == null);
      if (hasUnread && !hadUnread) {
        // she notices it a little later, like passing by the board
        nextNoteReadAt = perfNow() + 16;
        schedulerAt = 0;
      }
    },
    readLatestNote() {
      const note = [...stickyNotes].reverse().find((n) => n.readAt == null)
        ?? stickyNotes[stickyNotes.length - 1];
      if (note) startReadNote(note, true);
      else events.onSay("留言板还空着，Kun 给我留一张纸条吧。");
    },
    cookDish(dish: DishId) {
      startCooking(dish, false);
    },
    setOutfit(outfit: OutfitId) {
      if (pendingOutfit) return; // a change is in progress at the wardrobe
      if (chosenOutfit !== outfit) {
        chosenOutfit = outfit;
        updateOutfitVisual();
      }
    },
    changeOutfit(outfit: OutfitId) {
      startChangeOutfit(outfit);
    },
    resetView() {
      panOffset = { x: 0, z: 0 };
      zoomFactor = 1;
      resize();
    },
    deleteSelected() {
      if (!selectedUid) return;
      const uid = selectedUid;
      layouts[viewRoom] = layouts[viewRoom].filter((i) => i.uid !== uid);
      setLayout(viewRoom, layouts[viewRoom]);
      select(null);
      events.onDelete(uid);
    },
    feedAnim() {
      if (state === "sleep") return;
      if (charRoom !== viewRoom) {
        events.onSay(`我还在${ROOM_LABEL[charRoom]}呢，召唤我过去再吃吧。`);
        return;
      }
      cancelActivity();
      userHold(25);
      eatT = perfNow();
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 2);
      idleSince = perfNow();
    },
    commandSleep() {
      cancelActivity();
      userHold(600); // user tucked her in; presence waits
      sleepBedUid = null;
      const spot = bedSpot();
      // she walks herself to bed; the viewed room is not switched
      if (spot) travelTo("bedroom", spot.front, "sleep");
    },
    wakeUp() {
      wakeInternal(true);
      userHold(600);
    },
    setPresence(next) {
      const key = `${next.mode}|${next.label}|${next.updatedAt}`;
      const modeChanged = next.mode !== presence.mode;
      presence = next;
      if (key === presenceSeenKey) return;
      presenceSeenKey = key;
      schedulerAt = 0;
      if (next.mode === "idle") {
        if (activity?.kind === "presence") cancelActivity();
        if (state === "sleep" && autoSleep) wakeInternal(true);
        nextIdleTaskAt = Math.min(nextIdleTaskAt, perfNow() + 8);
        return;
      }
      // A fresh mode interrupts whatever autonomous thing she was doing;
      // a same-mode heartbeat/label update leaves her where she is. A
      // furniture interaction Kun just asked for is never stolen.
      const furnitureHeld =
        activity?.kind === "furniture" && perfNow() < userHoldUntil;
      if (modeChanged && activity && activity.kind !== "presence" && !furnitureHeld) {
        cancelActivity();
      }
      if (modeChanged && activity?.kind === "presence" && activity.mode !== next.mode) {
        cancelActivity();
      }
      const label = next.label ? `「${next.label}」` : "";
      const lines: Record<PresenceMode, string> = {
        idle: "",
        working: label ? `开始忙${label}，坐到电脑前啦。` : "开始工作啦，坐到电脑前。",
        making: label ? `正在制作${label}，手忙脚乱中……` : "正在制作东西，手忙脚乱中……",
        waiting: label ? `等${label}中，先看看手机。` : "等待中，先看看手机。",
        milestone: label ? `${label}完成啦！耶！` : "完成啦！耶！",
        sleeping: "困了，爬上床睡觉啦。",
      };
      if (lines[next.mode]) events.onSay(lines[next.mode]);
    },
    setAutonomy(info) {
      petSatiety = info.petSatiety;
      satietyValue = info.satiety;
      lastIdleTaskAt = info.lastIdleTaskAt;
      lastIdleTaskId = info.lastIdleTaskId;
      lastCookAt = info.lastCookAt;
      if (lastIdleTaskAt != null && Date.now() - lastIdleTaskAt < 60_000) {
        nextIdleTaskAt = Math.max(nextIdleTaskAt, perfNow() + 20);
      }
      schedulerAt = 0;
    },
    setStatsHint(hint) {
      statsHint = hint;
    },
    setPet(kind, mode) {
      const modeChanged = mode !== petMode;
      petKind = kind;
      petMode = mode;
      if (kind) ensurePetModel(kind);
      // The pet's room follows her (follow) or stays where it was left
      // (stay); polling this every few seconds must never teleport it
      // into the viewed room. Mode flips are handled in the pet loop.
      if (kind && modeChanged) emitLocation();
    },
    setPetGrowth(level, stage) {
      const leveled = petGrowthSeeded && level > petLevel;
      petLevel = level;
      petStage = stage;
      petGrowthSeeded = true;
      if (leveled && petKind) {
        petJumpUntil = perfNow() + 2.2;
        petSparkleUntil = perfNow() + 3.5;
        spawnHearts(petPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 5);
        events.onSay(`${petKind === "baize" ? "白泽" : "缸盆小鱼"}升到 Lv.${level} 啦！`);
      }
    },
    setFeeder(stock, capacity) {
      feederStock = stock;
      feederCapacity = capacity;
      applyFeederVisuals();
    },
    refillFeeder() {
      if (!startFeederRefill(true)) events.onSay("家里还没有自动喂食器呢。");
    },
    sendPetToFeeder() {
      if (!startFeederTrip(true)) events.onSay("喂食器里没粮啦，先让傻妞补一下吧。");
    },
    setCat(info) {
      catSatiety = info.satiety;
      if (!catSeeded) {
        catSeeded = true;
        catRoom = info.room === "yard" ? "living" : info.room;
        catPos.set(info.x, 0, info.z);
        catMode = "sleep";
        catTarget = null;
        catUntil = perfNow() + 25 + Math.random() * 30;
      }
    },
    feedCatAnim() {
      catEatUntil = perfNow() + 5;
      catPurrUntil = perfNow() + 6;
      spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
    },
    patCatAnim() {
      catPurrUntil = perfNow() + 4;
      spawnHearts(catPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 3);
    },
    callCatToNest() {
      callCatToNest();
    },
    zoomBy(factor: number) {
      zoomFactor = THREE.MathUtils.clamp(zoomFactor * factor, 0.5, 1.45);
      resize();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      renderer.dispose();
    },
  };
}
