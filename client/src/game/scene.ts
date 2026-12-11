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
import {
buildCharacter,
buildFurniture,
buildShell,
buildWhale,
buildBaize,
buildFishPet,
type CharacterRig,
type PetRig,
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
import { CATALOG_BY_TYPE, LINES, pick, type PlacedItem, type RoomId } from "./types";

export type CompanionState = "idle" | "walk" | "sleep" | "swim" | "practice";

export interface SceneEvents {
  onPat(): void;
  onSleepStart(): void;
  onWake(): void;
  onSwimStart(): void;
  onPracticeStart(): void;
  onPracticeHit(damage: number): void;
  onChest(): void;
  onSay(text: string): void;
  /** The original Dafeiyu.glb finished loading (ok) or failed and the
      procedural stand-in took over (not ok). Fires exactly once. */
  onCharacterReady(ok: boolean): void;
  onStateChange(state: CompanionState): void;
  onRoomRequest(room: RoomId): void;
  onSelect(uid: string | null): void;
  onDragStart(uid: string): void;
  onMove(uid: string, x: number, z: number): void;
  onRotate(uid: string, rot: number): void;
  onDelete(uid: string): void;
}

export interface SceneHandle {
  setRoom(room: RoomId): void;
  setLayout(room: RoomId, items: PlacedItem[]): void;
  setEditor(on: boolean): void;
  addItem(type: string): string | null;
  rotateSelected(): void;
  deleteSelected(): void;
  feedAnim(): void;
  commandSleep(): void;
  wakeUp(): void;
  setStatsHint(hint: "hungry" | "tired" | null): void;
  setPet(kind: "baize" | "fish" | null, mode: "follow" | "stay"): void;
  zoomBy(factor: number): void;
  dispose(): void;
}

interface RoomScene {
  root: THREE.Group;
  furniture: THREE.Group;
  skyMat: THREE.MeshStandardMaterial | null;
  glowMats: THREE.MeshStandardMaterial[];
  screenMats: THREE.MeshStandardMaterial[];
  warmLights: THREE.PointLight[];
}

const ROOMS: RoomId[] = ["bedroom", "living", "yard"];
const PET_HOME: Record<RoomId, [number, number]> = {
  bedroom: [3.1, 3.1],
  living: [3.5, 2.9],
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

export function createScene(canvas: HTMLCanvasElement, events: SceneEvents): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10131f);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(11.5, 10.5, 11.5);
  camera.lookAt(0, 0.1, 0);

  // Post-processing aligned with the original project: ACES tone mapping
  // plus a gentle UnrealBloom (strength 0.24, radius 0.7, threshold 1.06 —
  // the original's own values) so lamps and window light glow after dark.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.24, 0.7, 1.06));
  composer.addPass(new OutputPass());

  const hemi = new THREE.HemisphereLight(0xfff3e0, 0x4a4038, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe7c4, 1.6);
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
  const rim = new THREE.DirectionalLight(0x7fb2f0, 0.5);
  rim.position.set(-7, 5, -6);
  scene.add(rim);

  // rooms
  const rooms = {} as Record<RoomId, RoomScene>;
  for (const room of ROOMS) {
    const shell = buildShell(room);
    const furniture = new THREE.Group();
    shell.group.add(furniture);
    shell.group.visible = false;
    scene.add(shell.group);
    const glowMats: THREE.MeshStandardMaterial[] = [];
    const screenMats: THREE.MeshStandardMaterial[] = [];
    const warmLights: THREE.PointLight[] = [];
    shell.group.traverse((o) => {
      if (o instanceof THREE.PointLight && o.userData.warmLight) warmLights.push(o);
    });
    rooms[room] = { root: shell.group, furniture, skyMat: shell.skyMat, glowMats, screenMats, warmLights };
  }

  function collectMats(room: RoomId) {
    const rs = rooms[room];
    rs.glowMats.length = 0;
    rs.screenMats.length = 0;
    rs.warmLights.length = 0;
    rs.root.traverse((o) => {
      if (o instanceof THREE.PointLight && o.userData.warmLight) rs.warmLights.push(o);
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshStandardMaterial;
        if (m?.userData?.glow) rs.glowMats.push(m);
        if (m?.userData?.screen) rs.screenMats.push(m);
      }
    });
  }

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
      events.onCharacterReady(true);
    })
    .catch(() => {
      if (disposed) return;
      rig.group.visible = true;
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

  // selection ring for the editor
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.0, 40),
    new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.visible = false;
  ring.renderOrder = 5;
  scene.add(ring);

  // floating hearts (pat / feed feedback)
  const heartTex = heartTexture();
  interface Heart { sprite: THREE.Sprite; born: number; life: number; vx: number }
  const hearts: Heart[] = [];
  function spawnHearts(origin: THREE.Vector3, n = 3) {
    for (let i = 0; i < n; i++) {
      const mat = new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.28, 0.28, 1);
      sprite.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.5, i * 0.16, 0.25));
      scene.add(sprite);
      hearts.push({ sprite, born: perfNow(), life: 1.15 + Math.random() * 0.3, vx: (Math.random() - 0.5) * 0.25 });
    }
  }

  /* ------------------------------ state ------------------------------ */
  let currentRoom: RoomId = "bedroom";
  let layouts: Record<RoomId, PlacedItem[]> = { bedroom: [], living: [], yard: [] };
  let state: CompanionState = "idle";
  let pos = new THREE.Vector3(0.2, 0, 0.9);
  let target: THREE.Vector3 | null = null;
  let facing = 0.8; // toward the camera, so her face is the first thing seen
  let pending: "sleep" | "swim" | "practice" | "chest" | null = null;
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
  let petKind: "baize" | "fish" | null = null;
  let petMode: "follow" | "stay" = "follow";
  let petPos = new THREE.Vector3(2.6, 0, 2.6);
  let zoomFactor = 1; // user zoom on top of the aspect-fitted base view
  let baseView = 10.6;
  let nightSleepDone = false;
  let autoSleep = false; // true only when the night routine sent her to bed
  let statsHint: "hungry" | "tired" | null = null;
  let currentHour = shanghaiHour();
  let disposed = false;

  function perfNow(): number {
    return performance.now() / 1000;
  }

  function setState(next: CompanionState) {
    if (state === next) return;
    state = next;
    stateT = 0;
    events.onStateChange(next);
  }

  function findItem(room: RoomId, type: string): PlacedItem | undefined {
    return layouts[room].find((i) => i.type === type);
  }

  function bedSpot(): { on: THREE.Vector3; front: THREE.Vector3; rotRad: number } | null {
    const bed = findItem("bedroom", "bed");
    if (!bed) return null;
    const rad = (bed.rot * Math.PI) / 180;
    const up = new THREE.Vector3(0, 1, 0);
    const center = new THREE.Vector3(bed.x, 0, bed.z);
    // lying down, her feet start toward the foot end so her head lands on
    // the pillow (offsets fit both the Polyfork hotel bed and the
    // procedural fallback bed)
    const on = center.clone().add(new THREE.Vector3(0, 0, 0.6).applyAxisAngle(up, rad));
    const front = center.clone().add(new THREE.Vector3(0, 0, 1.85).applyAxisAngle(up, rad));
    return { on, front, rotRad: rad };
  }

  function walkTo(p: THREE.Vector3, then: typeof pending = null) {
    if (state === "sleep") wakeInternal(false);
    if (state === "swim") exitSwim(false);
    target = p.clone();
    target.y = 0;
    pending = then;
    setState("walk");
  }

  function startSleep() {
    const spot = bedSpot();
    if (!spot) return;
    pos.copy(spot.on);
    // the Polyfork hotel bed's mattress sits higher than the procedural
    // bed's did; the real model needs the extra lift or she sinks into it
    charRoot.position.set(spot.on.x, charModel ? 1.14 : 0.88, spot.on.z);
    charRoot.rotation.set(0, spot.rotRad, 0);
    charRoot.rotateX(-Math.PI / 2 + 0.12);
    setState("sleep");
    idleSince = perfNow();
    events.onSleepStart();
    events.onSay(pick(LINES.sleep));
  }

  function wakeInternal(announce = true) {
    if (state !== "sleep") return;
    autoSleep = false;
    const spot = bedSpot();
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

  function startSwim() {
    charRoot.visible = false;
    whale.group.visible = true;
    whale.group.position.set(2.8, 0.18, 2.6);
    setState("swim");
    idleSince = perfNow();
    events.onSwimStart();
    events.onSay(pick(LINES.swim));
  }

  function exitSwim(announce = true) {
    if (state !== "swim") return;
    whale.group.visible = false;
    charRoot.visible = true;
    pos.set(2.8, 0, 4.6);
    facing = 0.8;
    charRoot.position.copy(pos);
    setState("idle");
    idleSince = perfNow();
    if (announce) events.onSay("上岸啦，变回人形！");
  }

  function startPractice() {
    setState("practice");
    stateT = 0;
    practiceHitAt = 0;
    idleSince = perfNow();
    events.onPracticeStart();
    events.onSay(pick(LINES.practice));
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
    updateRing();
  }

  function setRoom(room: RoomId) {
    charDrag = false;
    currentRoom = room;
    for (const r of ROOMS) rooms[r].root.visible = r === room;
    if (state === "swim" && room !== "yard") exitSwim(false);
    if (state === "sleep" && room !== "bedroom") wakeInternal(false);
    if (state === "practice" && room !== "yard") setState("idle");
    target = null;
    pending = null;
    if (state === "walk") setState("idle");
    // she re-enters from the doorway side of the new room, facing the camera
    if (state !== "sleep") {
      pos.set(room === "yard" ? -3.6 : -3.4, 0, room === "yard" ? 3.4 : 3.0);
      facing = 0.8;
      charRoot.position.copy(pos);
      charRoot.rotation.set(0, facing, 0);
    }
    if (petKind && petMode === "stay") {
      const [hx, hz] = PET_HOME[room];
      petPos.set(hx, 0, hz);
    }
    updateRing();
  }

  function selectedObject(): THREE.Object3D | null {
    if (!selectedUid) return null;
    return rooms[currentRoom].furniture.children.find((c) => c.userData.uid === selectedUid) ?? null;
  }

  function updateRing() {
    const obj = editor ? selectedObject() : null;
    if (!obj) {
      ring.visible = false;
      return;
    }
    const item = layouts[currentRoom].find((i) => i.uid === selectedUid);
    const radius = (item ? CATALOG_BY_TYPE[item.type]?.radius : undefined) ?? 0.7;
    ring.scale.setScalar(radius + 0.25);
    ring.position.set(obj.position.x, 0.06, obj.position.z);
    ring.visible = true;
  }

  function select(uid: string | null) {
    selectedUid = uid;
    updateRing();
    events.onSelect(uid);
  }

  /* ------------------------------ day/night ------------------------------ */

  // the diorama floats on near-black at all hours, like the original game;
  // only a whisper of blue creeps in at midday
  const bgNight = new THREE.Color(0x0a0c16);
  const bgDay = new THREE.Color(0x1a2138);
  const skyTintNight = new THREE.Color(0x33406e);
  const skyTintDay = new THREE.Color(0xffffff);
  const tmpColor = new THREE.Color();

  function applyDaylight() {
    const hour = shanghaiHour();
    const t = (hour - 6) / 12;
    const daylight = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    const night = 1 - Math.min(1, daylight * 1.5);
    scene.background = tmpColor.copy(bgNight).lerp(bgDay, daylight * 0.85);
    hemi.intensity = 0.5 + daylight * 0.55;
    sun.intensity = 0.55 + daylight * 1.25;
    sun.color.setHSL(0.09, 0.6, 0.74 + daylight * 0.06);
    rim.intensity = 0.3 + night * 0.35;
    for (const room of ROOMS) {
      const rs = rooms[room];
      if (rs.skyMat) {
        // the window is a painted view: tint it toward deep blue at night
        // instead of swapping its colours, and let it glow softly by day
        rs.skyMat.color.copy(skyTintNight).lerp(skyTintDay, daylight);
        rs.skyMat.emissiveIntensity = 0.25 + daylight * 0.5;
      }
      for (const m of rs.glowMats) m.emissiveIntensity = 0.22 + night * 1.6;
      for (const m of rs.screenMats) m.emissiveIntensity = 0.3 + night * 0.35;
      for (const l of rs.warmLights) {
        l.intensity = night * (typeof l.userData.power === "number" ? l.userData.power : 16);
      }
    }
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
      if (daylightTimer > 1) {
        daylightTimer = 0;
        currentHour = applyDaylight().hour;
      }
      const hour = currentHour;
      const isNight = hour >= 23 || hour < 6;

      /* routine: at night she heads to bed on her own; a night-routine
         sleep (only that one) ends by itself in the morning — a nap the
         user asked for lasts until the user wakes her */
      if (!editor && !charDrag) {
        if (isNight && state !== "sleep" && !nightSleepDone) {
          nightSleepDone = true;
          autoSleep = true;
          if (currentRoom !== "bedroom") events.onRoomRequest("bedroom");
          const spot = bedSpot();
          if (spot) walkTo(spot.front, "sleep");
        }
        if (!isNight && hour >= 7) nightSleepDone = false;
        if (state === "sleep" && autoSleep && hour >= 7 && hour < 22) {
          autoSleep = false;
          wakeInternal(true);
        }
      }

      /* autonomous wandering */
      if (!editor && !charDrag && state === "idle" && now - idleSince > 9 && now - lastRoutine > 14) {
        lastRoutine = now;
        const items = layouts[currentRoom].filter((i) => i.type !== "rug" && i.type !== "bed");
        if (items.length && Math.random() < 0.75) {
          const item = items[Math.floor(Math.random() * items.length)]!;
          const angle = Math.random() * Math.PI * 2;
          const dist = (CATALOG_BY_TYPE[item.type]?.radius ?? 0.7) + 0.75;
          const dest = new THREE.Vector3(
            THREE.MathUtils.clamp(item.x + Math.sin(angle) * dist, -4.3, 4.3),
            0,
            THREE.MathUtils.clamp(item.z + Math.cos(angle) * dist, -4.3, 4.3),
          );
          walkTo(dest);
        } else if (Math.random() < 0.4) {
          const lines = isNight ? LINES.night : statsHint === "hungry" ? LINES.hungry : statsHint === "tired" ? LINES.tired : LINES.idle;
          events.onSay(pick(lines));
          idleSince = now - 4; // don't spam lines
        }
      }

      /* real-model animation driver: the GLB plays its own clips mapped
         from the same state machine; sleeping freezes the mixer on the
         lying pose the mover was rotated into. (In fallback mode the
         procedural rig below animates itself instead.) */
      if (charModel) {
        if (state === "sleep") {
          charModel.setFrozen(true);
        } else {
          charModel.setFrozen(false);
          const clip =
            state === "walk"
              ? "HumanSpWalking6"
              : state === "practice"
                ? "HumanSpBoxing"
                : state === "idle" && now - idleSince > 25
                  ? "HumanSpDwarfIdle"
                  : "HumanSpIdle";
          charModel.play(clip);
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
        if (dist <= step) {
          pos.copy(target);
          target = null;
          const then = pending;
          pending = null;
          if (then === "sleep") { startSleep(); arrivedAction = true; }
          else if (then === "swim") { startSwim(); arrivedAction = true; }
          else if (then === "practice") { startPractice(); arrivedAction = true; }
          else if (then === "chest") { events.onChest(); arrivedAction = true; }
          else {
            // arrived somewhere ordinary: turn back to face the viewer
            facing = 0.8;
            setState("idle");
            idleSince = now;
          }
        } else {
          to.normalize();
          pos.add(to.multiplyScalar(step));
          facing = Math.atan2(to.x, to.z);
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
      } else if (state === "sleep") {
        const breathe = 1 + Math.sin(t * 1.4) * 0.02;
        rig.body.scale.set(1, breathe, 1);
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
        // idle: breathing, blink, tail sway; eat animation overlays briefly
        g.position.copy(pos);
        g.rotation.y = dampAngle(g.rotation.y, facing, 6, dt);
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
        } else {
          rig.armL.rotation.x = THREE.MathUtils.damp(rig.armL.rotation.x, Math.sin(t * 1.8) * 0.05, 8, dt);
          rig.armR.rotation.x = THREE.MathUtils.damp(rig.armR.rotation.x, -Math.sin(t * 1.8) * 0.05, 8, dt);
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

      /* pet follow / stay */
      if (petKind) {
        let dest: THREE.Vector3;
        if (petMode === "follow" && state !== "sleep") {
          const back = new THREE.Vector3(Math.sin(facing + Math.PI) * 0.95, 0, Math.cos(facing + Math.PI) * 0.95);
          dest = (state === "swim" ? new THREE.Vector3(2.8, 0, 4.4) : pos.clone().add(back));
        } else {
          const [hx, hz] = PET_HOME[currentRoom];
          dest = new THREE.Vector3(hx, 0, hz);
        }
        const to = dest.clone().sub(petPos);
        to.y = 0;
        const d = to.length();
        const moving = d > 0.05;
        if (moving) {
          const speed = state === "walk" ? 1.55 : 0.9;
          petPos.add(to.clone().normalize().multiplyScalar(Math.min(d, speed * dt)));
        }
        const model = petModels[petKind];
        if (model) {
          pets.baize.group.visible = false;
          pets.fish.group.visible = false;
          const other = petModels[petKind === "baize" ? "fish" : "baize"];
          if (other) other.group.visible = false;
          model.group.visible = true;
          if (moving) {
            model.group.rotation.y = dampAngle(model.group.rotation.y, Math.atan2(to.x, to.z), 8, dt);
          }
          model.group.position.set(petPos.x, 0, petPos.z);
          model.play(
            petKind === "baize"
              ? moving
                ? "CanineWalk"
                : "CanineIdle"
              : moving
                ? "HumanSpWalking6"
                : "HumanSpIdle4",
          );
          model.update(dt);
        } else {
          const pet = pets[petKind];
          pet.group.visible = true;
          if (moving) {
            pet.group.rotation.y = dampAngle(pet.group.rotation.y, Math.atan2(to.x, to.z), 8, dt);
          }
          pet.group.position.set(petPos.x, petKind === "fish" ? Math.sin(t * 2.4) * 0.02 : Math.abs(Math.sin(t * 6)) * (d > 0.1 ? 0.05 : 0.015), petPos.z);
          if (pet.tail) pet.tail.rotation.y = Math.sin(t * 3.4) * 0.4;
          if (pet.fish) {
            pet.fish.rotation.y = Math.sin(t * 1.7) * 0.7;
            pet.fish.position.y = 0.38 + Math.sin(t * 2.1) * 0.02;
          }
        }
      } else {
        pets.baize.group.visible = false;
        pets.fish.group.visible = false;
        if (petModels.baize) petModels.baize.group.visible = false;
        if (petModels.fish) petModels.fish.group.visible = false;
      }

      /* hearts */
      for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i]!;
        const age = now - h.born;
        if (age > h.life) {
          scene.remove(h.sprite);
          (h.sprite.material as THREE.Material).dispose();
          hearts.splice(i, 1);
        } else {
          h.sprite.position.y += dt * 0.55;
          h.sprite.position.x += h.vx * dt;
          (h.sprite.material as THREE.SpriteMaterial).opacity = 1 - age / h.life;
        }
      }

      /* selection ring pulse */
      if (ring.visible) {
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(t * 5) * 0.25;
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
  }
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  /* ------------------------------ pointers ------------------------------ */

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointers = new Map<number, { x: number; y: number }>();
  let dragUid: string | null = null;
  let dragOffset = new THREE.Vector3();
  let downAt = { x: 0, y: 0 };
  let pinchDist = 0;
  let charCandidate = false; // pointer went down on her; a move turns it into a carry
  let charGrabOffset = new THREE.Vector3(); // her position minus the grab floor point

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
    while (cur.parent && cur.parent !== rooms[currentRoom].furniture && cur.parent !== scene) {
      cur = cur.parent;
    }
    return cur;
  }

  function onPointerDown(e: PointerEvent) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    downAt = { x: e.clientX, y: e.clientY };
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const a = pts[0];
      const b = pts[1];
      if (a && b) pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      dragUid = null;
      charCandidate = false;
      charDrag = false;
      return;
    }
    // pressing on her starts a possible carry: a short press stays a tap
    // (pat, handled on pointer-up); moving past the threshold picks her up
    if (!editor && state !== "sleep" && state !== "swim") {
      setNdc(e);
      if (raycaster.intersectObject(hitMesh, false).length) {
        charCandidate = true;
        const p = floorPoint(e);
        if (p) charGrabOffset.set(pos.x - p.x, 0, pos.z - p.z);
        return;
      }
    }
    if (!editor) return;
    setNdc(e);
    const hits = raycaster.intersectObjects(rooms[currentRoom].furniture.children, true);
    const hit = hits[0];
    if (hit) {
      const root = rootOf(hit.object);
      const uid = root.userData.uid as string | undefined;
      if (uid) {
        select(uid);
        dragUid = uid;
        events.onDragStart(uid);
        const p = floorPoint(e);
        if (p) dragOffset.set(root.position.x - p.x, 0, root.position.z - p.z);
      }
    } else {
      select(null);
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const a = pts[0];
      const b = pts[1];
      if (a && b) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchDist > 0 && d > 0) {
          zoomFactor = THREE.MathUtils.clamp(zoomFactor * (pinchDist / d), 0.5, 1.45);
          resize();
        }
        pinchDist = d;
      }
      return;
    }
    // carrying her: past the tap threshold she is picked up (any walk in
    // progress is cancelled) and follows the pointer across the floor
    if (charCandidate && !charDrag && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) {
      charDrag = true;
      target = null;
      pending = null;
      if (state === "walk") setState("idle");
    }
    if (charDrag) {
      const p = floorPoint(e);
      if (p) {
        pos.set(
          THREE.MathUtils.clamp(p.x + charGrabOffset.x, -4.45, 4.45),
          0,
          THREE.MathUtils.clamp(p.z + charGrabOffset.z, -4.45, 4.45),
        );
        facing = 0.8;
      }
      return;
    }
    if (editor && dragUid) {
      const p = floorPoint(e);
      if (!p) return;
      const obj = selectedObject();
      if (!obj) return;
      const nx = THREE.MathUtils.clamp(p.x + dragOffset.x, -4.45, 4.45);
      const nz = THREE.MathUtils.clamp(p.z + dragOffset.z, -4.45, 4.45);
      obj.position.set(nx, 0, nz);
      const item = layouts[currentRoom].find((i) => i.uid === dragUid);
      if (item) {
        item.x = Math.round(nx * 20) / 20;
        item.z = Math.round(nz * 20) / 20;
      }
      ring.position.set(nx, 0.06, nz);
      events.onMove(dragUid, Math.round(nx * 20) / 20, Math.round(nz * 20) / 20);
    }
  }

  function onPointerUp(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchDist = 0;
    const wasDrag = dragUid;
    dragUid = null;
    if (charDrag) {
      // put her down where she was carried to; she stays there
      charDrag = false;
      charCandidate = false;
      idleSince = perfNow();
      lastRoutine = perfNow();
      return;
    }
    charCandidate = false;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    if (editor || wasDrag || moved > 9) return;
    // a tap: what did it hit?
    setNdc(e);
    if (state === "swim") {
      const hits = raycaster.intersectObject(whale.group, true);
      if (hits.length) {
        exitSwim(true);
        return;
      }
    }
    if (state !== "sleep") {
      const hits = raycaster.intersectObject(hitMesh, false);
      if (hits.length) {
        // pat her: squash + hearts + line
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
        return;
      }
    }
    // furniture / fixture taps
    const roomItems = raycaster.intersectObjects(rooms[currentRoom].furniture.children, true);
    if (roomItems[0]) {
      const root = rootOf(roomItems[0].object);
      const type = root.userData.type as string | undefined;
      if (type === "bed") {
        if (state === "sleep") wakeInternal(true);
        else {
          const spot = bedSpot();
          if (spot) walkTo(spot.front, "sleep");
        }
        return;
      }
      if (type === "bookshelf" || type === "desk" || type === "tvstand") {
        walkTo(new THREE.Vector3(root.position.x * 0.8, 0, root.position.z + (root.position.z < 0 ? 1.3 : -1.3)));
        return;
      }
    }
    if (currentRoom === "bedroom" && state === "sleep") {
      wakeInternal(true);
      return;
    }
    if (currentRoom === "yard") {
      const yard = rooms.yard.root;
      const pool = yard.getObjectByName("fixture-pool");
      const dummy = yard.getObjectByName("fixture-dummy");
      const chest = yard.getObjectByName("fixture-chest");
      if (pool && raycaster.intersectObject(pool, true).length) {
        if (state === "swim") exitSwim(true);
        else walkTo(new THREE.Vector3(2.8, 0, 4.55), "swim");
        return;
      }
      if (dummy && raycaster.intersectObject(dummy, true).length) {
        walkTo(new THREE.Vector3(3.3, 0, -1.55), "practice");
        return;
      }
      if (chest && raycaster.intersectObject(chest, true).length) {
        walkTo(new THREE.Vector3(-2.3, 0, -1.7), "chest");
        return;
      }
    }
    // plain floor tap: she pads over (not in the editor, not while sleeping)
    if (state === "idle" || state === "walk") {
      const p = floorPoint(e);
      if (p && Math.abs(p.x) <= 4.6 && Math.abs(p.z) <= 4.6) {
        walkTo(new THREE.Vector3(p.x, 0, p.z));
      }
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    // in the editor the wheel turns the selected piece in 15° steps,
    // like the original project's editor; elsewhere it zooms
    if (editor && selectedUid) {
      const obj = selectedObject();
      const item = layouts[currentRoom].find((i) => i.uid === selectedUid);
      if (obj && item) {
        item.rot = (item.rot + (e.deltaY > 0 ? 15 : -15) + 360) % 360;
        obj.rotation.y = (item.rot * Math.PI) / 180;
        events.onRotate(selectedUid, item.rot);
      }
      return;
    }
    zoomFactor = THREE.MathUtils.clamp(zoomFactor * (1 + e.deltaY * 0.0011), 0.5, 1.45);
    resize();
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  applyDaylight();
  animate();

  /* ------------------------------- handle ------------------------------- */

  return {
    setRoom,
    setLayout,
    setEditor(on: boolean) {
      editor = on;
      if (!on) select(null);
      updateRing();
    },
    addItem(type: string) {
      if (currentRoom === "yard") return null;
      const uid = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
      const item: PlacedItem = { uid, type, x: 0.4, z: 1.6, rot: 0 };
      layouts[currentRoom] = [...layouts[currentRoom], item];
      setLayout(currentRoom, layouts[currentRoom]);
      select(uid);
      return uid;
    },
    rotateSelected() {
      const obj = selectedObject();
      if (!obj || !selectedUid) return;
      const item = layouts[currentRoom].find((i) => i.uid === selectedUid);
      if (!item) return;
      item.rot = (item.rot + 45) % 360;
      obj.rotation.y = (item.rot * Math.PI) / 180;
      events.onRotate(selectedUid, item.rot);
    },
    deleteSelected() {
      if (!selectedUid) return;
      const uid = selectedUid;
      layouts[currentRoom] = layouts[currentRoom].filter((i) => i.uid !== uid);
      setLayout(currentRoom, layouts[currentRoom]);
      select(null);
      events.onDelete(uid);
    },
    feedAnim() {
      if (state === "sleep") return;
      eatT = perfNow();
      spawnHearts(pos.clone().add(new THREE.Vector3(0, 2.0, 0)), 2);
      idleSince = perfNow();
    },
    commandSleep() {
      if (currentRoom !== "bedroom") {
        events.onRoomRequest("bedroom");
        // the walk starts once the room switch lands; App re-invokes via state change
        setTimeout(() => {
          const spot = bedSpot();
          if (spot) walkTo(spot.front, "sleep");
        }, 60);
        return;
      }
      const spot = bedSpot();
      if (spot) walkTo(spot.front, "sleep");
    },
    wakeUp() {
      wakeInternal(true);
    },
    setStatsHint(hint) {
      statsHint = hint;
    },
    setPet(kind, mode) {
      petKind = kind;
      petMode = mode;
      if (kind) ensurePetModel(kind);
      if (kind && mode === "stay") {
        const [hx, hz] = PET_HOME[currentRoom];
        petPos.set(hx, 0, hz);
      }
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
