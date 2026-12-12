// 傻妞的世界 — a 2.5D companion diorama implemented after
// poxiao-12138/dafeiyu-room (MIT). The three.js scene fills the screen;
// this file is the HUD around it: her stats, room tabs, feeding, the
// furniture editor, the pet panel, the household diary, and the
// about/original-project panel with the repo's own screenshots.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen, setFailureNoticeText } from "@hatch/space-sdk/client";
import {
Activity,
ChefHat,
CookingPot,
Droplets,
Images,
Refrigerator,
Send,
Shirt,
Sparkles,
StickyNote,
Archive,
Armchair,
BatteryCharging,
Cat,
BedDouble,
BedSingle,
BookOpenText,
Check,
ChevronDown,
ChevronUp,
Circle,
Copy,
Crosshair,
Cloud,
Coffee,
Download,
Drumstick,
Egg,
Flower2,
Hammer,
Hand,
Heart,
Hourglass,
Info,
Lamp,
LampDesk,
LampFloor,
LayoutGrid,
Leaf,
LibraryBig,
MapPin,
Monitor,
MoonStar,
Package,
PartyPopper,
Plus,
PawPrint,
RockingChair,
RotateCcw,
RotateCw,
Search,
Smile,
Snowflake,
Sofa,
Sprout,
Square,
Sun,
Table2,
Trash2,
TvMinimal,
Undo2,
UtensilsCrossed,
Waves,
X,
ZoomIn,
ZoomOut,
type LucideIcon,
} from "lucide-react";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import {
createScene,
type CharacterLocation,
type CompanionState,
type InteractTarget,
type SceneHandle,
} from "./game/scene";
import { PF_MODELS, PF_THUMBS } from "./game/models";
import {
CATALOG,
CATALOG_BY_TYPE,
CATEGORIES,
DISHES,
FIXTURE_INTERACTIONS,
FOODS,
INTERACTIONS,
LINES,
OUTFITS,
PET_STAGE_NAMES,
PET_STAGE_NOTES,
ROOM_NAMES,
pick,
type DishId,
type FurnitureActionId,
type OutfitId,
type PlacedItem,
type RoomId,
} from "./game/types";
import roomShot from "./assets/room.webp";
import livingShot from "./assets/living.webp";
import editorShot from "./assets/editor.webp";

const FIELDS = actionFields<typeof Actions>();

setFailureNoticeText((_error, message) => `刚才那一下没成功（${message}），再试一次吧。`);

type Panel = null | "feed" | "pet" | "cat" | "diary" | "about" | "hatch" | "notes" | "cook" | "outfit";
type InteractArgs = Parameters<typeof api.interact>[0];

const PLATE = "rounded-2xl border border-white/10 bg-[#221e19]/85 shadow-lg shadow-black/30 backdrop-blur-md";
const BTN =
  "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors disabled:opacity-50";
/** Bottom-bar buttons: five across on a phone, so tighter than BTN. */
const BTN_BAR =
  "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1 text-[13px] font-medium transition-colors disabled:opacity-50";

/** Catalog thumbnails in the furniture editor, one icon per type. */
const TYPE_ICONS: Record<string, LucideIcon> = {
  bed: BedDouble,
  nightstand: BedSingle,
  desk: Monitor,
  chair: RockingChair,
  roundtable: Table2,
  diningtable: UtensilsCrossed,
  stool: Square,
  coffeetable: Coffee,
  bookshelf: LibraryBig,
  wardrobe: Archive,
  storagebox: Package,
  beanbag: Cloud,
  cushion: Circle,
  floorlamp: LampFloor,
  desklamp: LampDesk,
  nightlight: Lamp,
  plantbig: Leaf,
  plantsmall: Sprout,
  plantstand: Flower2,
  sofa: Sofa,
  armchair: Armchair,
  tvstand: TvMinimal,
  rug: LayoutGrid,
  roundrug: Circle,
  counter: CookingPot,
  stove: ChefHat,
  fridge: Refrigerator,
  petfeeder: CookingPot,
  catbed: Cat,
  sink: Droplets,
};

/** Her real-world presence, mirrored into the world (see setPresence). */
const PRESENCE_META: Record<string, { name: string; icon: LucideIcon }> = {
  idle: { name: "待机闲逛", icon: Activity },
  working: { name: "工作中", icon: Monitor },
  making: { name: "制作中", icon: Hammer },
  waiting: { name: "等待中", icon: Hourglass },
  milestone: { name: "完成啦", icon: PartyPopper },
  sleeping: { name: "睡觉中", icon: MoonStar },
};

/** Icons for the furniture interaction menu actions. */
const ACTION_ICONS: Partial<Record<FurnitureActionId, LucideIcon>> = {
  sleep: MoonStar,
  wake: Sun,
  sit: Armchair,
  lie: BedDouble,
  work: Monitor,
  read: BookOpenText,
  tea: Coffee,
  water: Flower2,
  toggleLamp: Lamp,
  watch: TvMinimal,
  toggleTv: TvMinimal,
  organize: Archive,
  rummage: Package,
  swim: Waves,
  practice: Hammer,
  chest: Egg,
  cook: ChefHat,
  fridge: Refrigerator,
  wash: Droplets,
  dress: Shirt,
  notes: StickyNote,
  readNote: BookOpenText,
  photos: Images,
  feederRefill: CookingPot,
  feederEat: Drumstick,
  callCat: Cat,
};

/** Menu actions for a tapped target, adjusted for her current state
    (sleeping → wake; TV already on → also offer turning it off;
    lamp label reflects the persisted override when there is one). */
function menuActions(
  target: InteractTarget,
  companion: CompanionState,
  devices: Record<string, boolean> | undefined,
): Array<{ id: FurnitureActionId; label: string }> {
  if (target.kind === "fixture") {
    return FIXTURE_INTERACTIONS[target.type]?.actions ?? [];
  }
  if (target.type === "bed" && companion === "sleep") {
    return [{ id: "wake", label: "叫醒她" }];
  }
  const actions = [...(INTERACTIONS[target.type] ?? [])];
  if (target.type === "tvstand" && devices?.[target.uid]) {
    actions.push({ id: "toggleTv", label: "关电视" });
  }
  return actions.map((a) => {
    if (a.id === "toggleLamp") {
      const manual = devices?.[target.uid];
      if (manual === true) return { ...a, label: a.label.replace("开关", "关") };
      if (manual === false) return { ...a, label: a.label.replace("开关", "开") };
    }
    return a;
  });
}

function StatBar({ icon, label, value, color }: { icon: ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5" title={`${label} ${Math.round(value)}`}>
      <span className="text-[#e0a458]">{icon}</span>
      <span className="w-7 text-[11px] text-[#cdbfa5]">{label}</span>
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-white/15 sm:w-20">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </div>
      <span className="w-6 text-right text-[11px] tabular-nums text-[#f3e7d3]">{Math.round(value)}</span>
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  // Poll so presence changes written by the agent (and pet satiety decay)
  // reach the scene within a few seconds while the world is open.
  const worldQ = useQuery({
    queryKey: ["world"],
    queryFn: () => api.getWorld({}),
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
  const world = worldQ.data;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const worldRef = useRef(world);
  worldRef.current = world;
  const roomRef = useRef<RoomId>("bedroom");
  const seededRef = useRef(false);

  const [room, setRoomState] = useState<RoomId>("bedroom"); // viewed room (camera only)
  const [charRoom, setCharRoom] = useState<RoomId>("bedroom"); // where 傻妞 actually is
  const [companion, setCompanion] = useState<CompanionState>("idle");
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null);
  const [damage, setDamage] = useState<{ n: number; key: number } | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PlacedItem[] | null>(null);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [category, setCategory] = useState<string>("全部");
  const [search, setSearch] = useState("");
  const [undoCount, setUndoCount] = useState(0);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [validity, setValidity] = useState<{ valid: boolean; reason: string | null }>({
    valid: true,
    reason: null,
  });
  const [interactTarget, setInteractTarget] = useState<InteractTarget | null>(null);
  const pendingMenuRef = useRef<InteractTarget | null>(null);
  const [notice, setNotice] = useState("");
  const [infoExpanded, setInfoExpanded] = useState(false);
  const [sceneError, setSceneError] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState("");
  const [charState, setCharState] = useState<"loading" | "ready" | "fallback">("loading");

  const showBubble = (text: string) => setBubble({ text, key: Date.now() });

  const interact = useMutation({
    mutationFn: (args: InteractArgs) => api.interact(args),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: (e) => setNotice(e instanceof Error ? e.message : "操作失败，再试一次。"),
  });
  const idleTaskMut = useMutation({
    mutationFn: (task: Parameters<typeof api.recordIdleTask>[0]["task"]) =>
      api.recordIdleTask({ task }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("刚才的小任务没记进日记，不影响她玩。"),
  });
  const petCareMut = useMutation({
    mutationFn: () => api.autoFeedPet({}),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("自动喂宠物这次没记上，可以手动喂它。"),
  });
  const catCareMut = useMutation({
    mutationFn: () => api.autoFeedCat({}),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("给大橘添粮这次没记上，可以手动喂它。"),
  });
  const feederDispenseMut = useMutation({
    mutationFn: (manual: boolean) => api.dispenseFeeder({ manual }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("喂食器这次出粮没记上，可以手动喂它。"),
  });
  const feederRefillMut = useMutation({
    mutationFn: () => api.refillFeeder({}),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      if (res.recorded) showBubble("喂食器补满啦，白泽饿了自己就能开饭。");
    },
    onError: () => setNotice("补粮这次没记上，再试一次吧。"),
  });
  const saveLocationMut = useMutation({
    mutationFn: (loc: CharacterLocation) => api.saveCharacterLocation(loc),
    onError: () => setNotice("她的位置这次没记下来，不影响她玩。"),
  });
  const christmasMut = useMutation({
    mutationFn: (enabled: boolean) => api.setChristmasDecor({ enabled }),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      showBubble(
        res.world.settings.christmasDecor
          ? "圣诞装饰都挂好啦，亮晶晶的！"
          : "圣诞装饰收起来啦，家里恢复平日的样子。",
      );
    },
    onError: () => setNotice("圣诞装饰这次没切换成功，再试一次吧。"),
  });
  const winterMut = useMutation({
    mutationFn: (enabled: boolean) => api.setWinterTheme({ enabled }),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      showBubble(
        res.world.settings.winterTheme
          ? "冬夜布置好啦，暖灯和星星雪都来了。"
          : "冬日布置收起来啦，家里恢复平日的样子。",
      );
    },
    onError: () => setNotice("冬日布置这次没切换成功，再试一次吧。"),
  });
  const winterEventMut = useMutation({
    mutationFn: (kind: "petSnowPlay" | "snowWatch") => api.recordWinterEvent({ kind }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    // a missed seasonal note is not worth interrupting anyone for
    onError: () => undefined,
  });
  const furnitureMut = useMutation({
    mutationFn: (args: { kind: string; uid?: string }) =>
      api.interactFurniture(
        args as Parameters<typeof api.interactFurniture>[0],
      ),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("这次互动没记进日记，不影响她玩。"),
  });
  const addNoteMut = useMutation({
    mutationFn: (text: string) => api.addNote({ text }),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      setNoteText("");
      setNoteError("");
      showBubble("纸条贴好啦，她路过会看到的。");
    },
    onError: (e) => setNoteError(e instanceof Error ? e.message : "留言没贴上，再试一次。"),
  });
  const deleteNoteMut = useMutation({
    mutationFn: (id: string) => api.deleteNote({ id }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("这张纸条没撕下来，再试一次。"),
  });
  const noteReadMut = useMutation({
    mutationFn: (id: string) => api.markNoteRead({ id }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("她看过留言啦，只是日记这次没记上。"),
  });
  const outfitMut = useMutation({
    mutationFn: (outfit: OutfitId) => api.setOutfit({ outfit }),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: () => setNotice("新衣服穿好啦，只是这次没记下来。"),
  });
  const cookMut = useMutation({
    mutationFn: (args: { dish: DishId; autonomous: boolean }) => api.cookMeal(args),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: (e) => setNotice(e instanceof Error ? e.message : "这顿饭没记进日记。"),
  });
  const saveLayoutMut = useMutation({
    mutationFn: (args: { room: RoomId; items: PlacedItem[] }) => api.saveLayout(args),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      setEditing(false);
      setDraft(null);
      setSelectedUid(null);
      setCatalogOpen(false);
      undoRef.current = [];
      setUndoCount(0);
      if (pendingMenuRef.current) {
        setInteractTarget(pendingMenuRef.current);
        pendingMenuRef.current = null;
      } else {
        showBubble("布置好啦，这个家又变漂亮了！");
      }
    },
    onError: (e) => setNotice(e instanceof Error ? e.message : "保存失败，再试一次。"),
  });

  const draftRoomRef = useRef<RoomId>("bedroom");

  /* ------------------------- editor undo / export ------------------------- */
  const draftRef = useRef<PlacedItem[] | null>(null);
  draftRef.current = draft;
  const undoRef = useRef<PlacedItem[][]>([]);
  const lastPushRef = useRef(0);

  const pushSnapshot = (throttle = false) => {
    const cur = draftRef.current;
    if (!cur) return;
    const now = Date.now();
    if (throttle && now - lastPushRef.current < 800) return;
    lastPushRef.current = now;
    undoRef.current.push(cur.map((i) => ({ ...i })));
    if (undoRef.current.length > 40) undoRef.current.shift();
    setUndoCount(undoRef.current.length);
  };

  const undoEdit = () => {
    const prev = undoRef.current.pop();
    if (!prev) return;
    setUndoCount(undoRef.current.length);
    setDraft(prev);
    setSelectedUid(null);
    sceneRef.current?.setLayout(draftRoomRef.current, prev);
  };

  const rotateSelected = (dir = 1) => {
    if (!selectedUid) return;
    pushSnapshot();
    sceneRef.current?.rotateSelected(dir);
  };

  const duplicateSelected = () => {
    if (!selectedUid) return;
    pushSnapshot();
    const item = sceneRef.current?.duplicateSelected();
    if (item) {
      setDraft((d) => (d ? [...d, item] : d));
    } else {
      undoRef.current.pop();
      setUndoCount(undoRef.current.length);
      setNotice("房间里没有空位复制它了，先挪一挪其他家具吧。");
    }
  };

  const deleteSelected = () => {
    if (!selectedUid) return;
    pushSnapshot();
    sceneRef.current?.deleteSelected();
  };

  const exportLayout = () => {
    if (!draft) return;
    const payload = JSON.stringify({ room: draftRoomRef.current, items: draft }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `shaniu-${draftRoomRef.current}-layout.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showBubble("布局导出啦，收好哦。");
  };

  /* editor keyboard shortcuts: Ctrl/⌘+Z undo, R rotate, Delete remove */
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undoEdit();
      } else if (e.key === "r" || e.key === "R") {
        rotateSelected(e.shiftKey ? -1 : 1);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Switching tabs only moves the camera to another room. 傻妞 stays
  // wherever she actually is until she moves herself or is summoned.
  const setRoom = (r: RoomId) => {
    const prev = roomRef.current;
    roomRef.current = r;
    setRoomState(r);
    sceneRef.current?.setRoom(r);
    if (editing && prev !== r) {
      // switching rooms mid-edit: put the room we were editing back to its
      // saved layout, then draft the new room from the saved world
      const w = worldRef.current;
      if (w) {
        sceneRef.current?.setLayout(prev, w.layouts[prev]);
        draftRoomRef.current = r;
        setDraft([...w.layouts[r]]);
        setSelectedUid(null);
        setCatalogOpen(false);
        setValidity({ valid: true, reason: null });
      }
    }
  };

  /* Seed layouts/pet/presence and — crucially — where she actually
     was left, so reopening the world never relocates her. The viewed
     room starts at the bedroom regardless of where she is; if she is
     elsewhere the summon banner says so. */
  const seedScene = (handle: SceneHandle, w: NonNullable<typeof world>) => {
    (Object.keys(w.layouts) as RoomId[]).forEach((r) => handle.setLayout(r, w.layouts[r]));
    handle.setCharacterLocation({
      room: w.character.room,
      x: w.character.x,
      z: w.character.z,
      facing: w.character.facing,
      activity: (w.stats.sleepingSince != null ? "sleep" : w.character.activity) as CompanionState,
      petRoom: w.pet.room,
      petX: w.pet.x,
      petZ: w.pet.z,
      catRoom: w.cat.room,
      catX: w.cat.x,
      catZ: w.cat.z,
    });
    handle.setCat({ room: w.cat.room, x: w.cat.x, z: w.cat.z, satiety: w.cat.satiety, bond: w.cat.bond });
    setCharRoom(w.character.room);
    handle.setPet(w.pet.kind, w.pet.mode);
    handle.setPetGrowth(w.pet.level, w.pet.stage);
    handle.setFeeder(w.feeder.stock, w.feeder.capacity);
    handle.setChristmasDecor(w.settings.christmasDecor);
    handle.setWinterTheme(w.settings.winterTheme);
    handle.setDevices(w.devices);
    handle.setNotes(w.notes);
    handle.setOutfit(w.outfit);
    handle.setPresence(w.presence);
    handle.setAutonomy({
      petSatiety: w.pet.satiety,
      satiety: w.stats.satiety,
      lastPetCareAt: w.autonomy.lastPetCareAt,
      lastIdleTaskAt: w.autonomy.lastIdleTaskAt,
      lastIdleTaskId: w.autonomy.lastIdleTaskId,
      lastCookAt: w.autonomy.lastCookAt,
    });
    handle.setRoom(roomRef.current);
  };

  /** Explicit summon: she walks into the room Kun is viewing. */
  const summonHer = () => {
    sceneRef.current?.summonTo(roomRef.current);
    setPanel(null);
    setInteractTarget(null);
  };

  /* ------------------------- scene lifecycle ------------------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let handle: SceneHandle | null = null;
    try {
      handle = createScene(canvas, {
        onPat: () => interact.mutate({ kind: "pat" }),
        onSleepStart: () => interact.mutate({ kind: "sleep" }),
        onWake: () => interact.mutate({ kind: "wake" }),
        onSwimStart: () => interact.mutate({ kind: "swim" }),
        onPracticeStart: () => interact.mutate({ kind: "practice" }),
        onPracticeHit: (n) => setDamage({ n, key: Date.now() }),
        onChest: () => {
          if (worldRef.current?.pet.kind) setPanel("pet");
          else setPanel("hatch");
        },
        onSay: (text) => showBubble(text),
        onIdleTask: (task) => idleTaskMut.mutate(task),
        onWinterEvent: (kind) => winterEventMut.mutate(kind),
        onPetCare: () => petCareMut.mutate(),
        onPetTap: () => {
          setPanel("pet");
          if (worldRef.current?.pet.kind) interact.mutate({ kind: "petPat" });
        },
        onCatCare: () => catCareMut.mutate(),
        onCatTap: () => {
          setPanel("cat");
          interact.mutate({ kind: "catPat" });
          showBubble(pick(LINES.cat));
        },
        onFeederDispense: (manual) => feederDispenseMut.mutate(manual),
        onFeederRefill: () => feederRefillMut.mutate(),
        onCharacterReady: (ok) => {
          setCharState(ok ? "ready" : "fallback");
          if (!ok) setNotice("原项目模型这次没加载成功，先由替身造型陪你玩，刷新一下通常就好。");
        },
        onStateChange: (s) => setCompanion(s),
        onLocationChange: (loc) => {
          setCharRoom(loc.room);
          saveLocationMut.mutate(loc);
        },
        onSelect: (uid) => setSelectedUid(uid),
        onFurnitureTap: (target) => {
          setPanel(null);
          setInteractTarget(target);
        },
        onFurnitureAction: (kind, uid) => furnitureMut.mutate({ kind, uid }),
        onNoteRead: (id) => noteReadMut.mutate(id),
        onCooked: (dish, autonomous) => cookMut.mutate({ dish, autonomous }),
        onOutfitChanged: (outfit) => outfitMut.mutate(outfit),
        onEditorNotice: (text) => setNotice(text),
        onPlacementValidity: (valid, reason) => setValidity({ valid, reason }),
        onDragStart: () => pushSnapshot(),
        onMove: (uid, x, z) =>
          setDraft((d) => (d ? d.map((i) => (i.uid === uid ? { ...i, x, z } : i)) : d)),
        onRotate: (uid, rot) => {
          pushSnapshot(true);
          setDraft((d) => (d ? d.map((i) => (i.uid === uid ? { ...i, rot } : i)) : d));
        },
        onDelete: (uid) => setDraft((d) => (d ? d.filter((i) => i.uid !== uid) : d)),
      });
      sceneRef.current = handle;
      const w = worldRef.current;
      if (w && !seededRef.current) {
        seededRef.current = true;
        seedScene(handle, w);
      }
    } catch (err) {
      setSceneError(err instanceof Error ? err.message : "3D 场景没能打开。");
    }
    const onWinError = (e: ErrorEvent) => {
      if (e.message) setSceneError((prev) => prev || e.message);
    };
    window.addEventListener("error", onWinError);
    return () => {
      window.removeEventListener("error", onWinError);
      handle?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* seed the scene once the world arrives (if it came after mount) */
  useEffect(() => {
    const handle = sceneRef.current;
    if (!world || !handle || seededRef.current) return;
    seededRef.current = true;
    seedScene(handle, world);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);

  /* keep the scene's pet, presence and stat hints in sync with the server */
  useEffect(() => {
    if (!world) return;
    sceneRef.current?.setPet(world.pet.kind, world.pet.mode);
    sceneRef.current?.setCat({
      room: world.cat.room, x: world.cat.x, z: world.cat.z,
      satiety: world.cat.satiety, bond: world.cat.bond,
    });
    sceneRef.current?.setPetGrowth(world.pet.level, world.pet.stage);
    sceneRef.current?.setFeeder(world.feeder.stock, world.feeder.capacity);
    sceneRef.current?.setChristmasDecor(world.settings.christmasDecor);
    sceneRef.current?.setWinterTheme(world.settings.winterTheme);
    sceneRef.current?.setDevices(world.devices);
    sceneRef.current?.setNotes(world.notes);
    sceneRef.current?.setOutfit(world.outfit);
    sceneRef.current?.setPresence(world.presence);
    sceneRef.current?.setAutonomy({
      petSatiety: world.pet.satiety,
      satiety: world.stats.satiety,
      lastPetCareAt: world.autonomy.lastPetCareAt,
      lastIdleTaskAt: world.autonomy.lastIdleTaskAt,
      lastIdleTaskId: world.autonomy.lastIdleTaskId,
      lastCookAt: world.autonomy.lastCookAt,
    });
    sceneRef.current?.setStatsHint(
      world.stats.satiety < 30 ? "hungry" : world.stats.energy < 25 ? "tired" : null,
    );
  }, [world]);

  /* expanded info plate auto-collapses back to the mini pill so it
     never sits over the scene for long */
  useEffect(() => {
    if (!infoExpanded) return;
    const id = setTimeout(() => setInfoExpanded(false), 6000);
    return () => clearTimeout(id);
  }, [infoExpanded]);

  /* bubble auto-hide */
  useEffect(() => {
    if (!bubble) return;
    const id = setTimeout(() => setBubble((b) => (b && b.key === bubble.key ? null : b)), 3800);
    return () => clearTimeout(id);
  }, [bubble]);

  /* ------------------------------ actions ------------------------------ */

  const feed = (foodId: string) => {
    interact.mutate(
      { kind: "feed", food: foodId },
      {
        onSuccess: () => {
          sceneRef.current?.feedAnim();
          showBubble(pick(LINES.feed));
          setPanel(null);
        },
      },
    );
  };

  const toggleSleep = () => {
    if (charRoom !== room) {
      setNotice(`傻妞在${ROOM_NAMES[charRoom]}${companion === "sleep" ? "睡觉" : ""}呢，切换过去看看她，或召唤她过来。`);
      return;
    }
    if (companion === "sleep") sceneRef.current?.wakeUp();
    else sceneRef.current?.commandSleep();
  };

  const startEditing = () => {
    if (!world || room === "yard") return;
    draftRoomRef.current = room;
    setDraft([...world.layouts[room]]);
    setSelectedUid(null);
    setCategory("全部");
    setSearch("");
    undoRef.current = [];
    setUndoCount(0);
    setEditing(true);
    setInfoExpanded(false);
    setCatalogOpen(false);
    setValidity({ valid: true, reason: null });
    setInteractTarget(null);
    sceneRef.current?.setEditor(true);
    setPanel(null);
  };

  const cancelEditing = () => {
    const w = worldRef.current;
    if (w) sceneRef.current?.setLayout(draftRoomRef.current, w.layouts[draftRoomRef.current]);
    sceneRef.current?.setEditor(false);
    setEditing(false);
    setDraft(null);
    setSelectedUid(null);
    setCatalogOpen(false);
    undoRef.current = [];
    setUndoCount(0);
  };

  const saveEditing = () => {
    if (!draft) return;
    saveLayoutMut.mutate({ room: draftRoomRef.current, items: draft });
    sceneRef.current?.setEditor(false);
  };

  const addItem = (type: string) => {
    pushSnapshot();
    const item = sceneRef.current?.addItem(type);
    if (item) {
      setDraft((d) => (d ? [...d, item] : d));
      // collapse the catalog immediately so the new piece is fully
      // visible and draggable — the catalog must never cover the room
      setCatalogOpen(false);
    } else {
      undoRef.current.pop();
      setUndoCount(undoRef.current.length);
      setNotice("房间里没有空位放它了，先挪一挪其他家具吧。");
    }
  };

  /** 互动 button inside the editor: save first (if changed), then menu. */
  const interactFromEditor = () => {
    if (!selectedItem || !world) return;
    const target: InteractTarget = {
      kind: "furniture",
      room: draftRoomRef.current,
      uid: selectedItem.uid,
      type: selectedItem.type,
    };
    const unchanged =
      JSON.stringify(draft) === JSON.stringify(world.layouts[draftRoomRef.current]);
    sceneRef.current?.setEditor(false);
    if (unchanged) {
      setEditing(false);
      setDraft(null);
      setSelectedUid(null);
      setCatalogOpen(false);
      setInteractTarget(target);
    } else {
      pendingMenuRef.current = target;
      saveEditing();
    }
  };

  const runInteractAction = (action: FurnitureActionId) => {
    if (!interactTarget) return;
    setInteractTarget(null);
    // panel-backed actions: pick a dish / outfit / note first
    if (action === "cook") { setPanel("cook"); return; }
    if (action === "dress") { setPanel("outfit"); return; }
    if (action === "notes") { setPanel("notes"); return; }
    sceneRef.current?.interactWith(interactTarget, action);
  };

  const submitNote = () => {
    const text = noteText.trim();
    if (!text) {
      setNoteError("先写点什么，再贴到留言板上吧。");
      return;
    }
    addNoteMut.mutate(text);
  };

  const startCooking = (dish: DishId) => {
    setPanel(null);
    if (room !== "kitchen") setRoom("kitchen"); // camera only; she walks there herself
    sceneRef.current?.cookDish(dish);
  };

  const startOutfit = (outfit: OutfitId) => {
    setPanel(null);
    if (room !== "bedroom") setRoom("bedroom");
    sceneRef.current?.changeOutfit(outfit);
  };

  const askReadNote = () => {
    setPanel(null);
    if (room !== "living") setRoom("living");
    sceneRef.current?.readLatestNote();
  };

  const hatch = (pet: "baize" | "fish") => {
    interact.mutate(
      { kind: "hatch", pet },
      {
        onSuccess: () => {
          setPanel("pet");
          showBubble(pet === "baize" ? "白泽！以后就是一家人啦。" : "缸盆小鱼，游起来真好看。");
        },
      },
    );
  };

  const stats = world?.stats;
  const pet = world?.pet;
  const cat = world?.cat;
  const presence = world?.presence;
  const presenceMeta = presence ? (PRESENCE_META[presence.mode] ?? PRESENCE_META.idle) : null;
  const PresenceIcon = presenceMeta?.icon ?? Activity;
  const selectedItem = draft?.find((i) => i.uid === selectedUid) ?? null;
  const catalogShown = CATALOG.filter(
    (c) =>
      (category === "全部" || c.category === category) &&
      (search.trim() === "" || c.name.includes(search.trim())),
  );
  const bubbleText = companion === "sleep" ? "Z z z …" : bubble?.text;

  return (
    <div className="bg-[#171410] text-[#f3e7d3]">
      <OneScreen maxWidth="100%">
        <OneScreen.Fill className="relative overflow-hidden">
          <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="傻妞的世界 3D 场景" />

          {/* loading / error states */}
          {(worldQ.isPending || charState === "loading") && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#171410]">
              <p className="font-display text-lg text-[#cdbfa5]">正在打开小世界的大门……</p>
              {charState === "loading" && !worldQ.isPending && (
                <p className="text-xs text-[#9a958c]">傻妞正在赶来（原项目模型加载中）</p>
              )}
            </div>
          )}
          {worldQ.isError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#171410] px-6 text-center">
              <p className="text-[#cdbfa5]">小世界没能打开，网络好像打了个盹。</p>
              <button type="button" className={`${BTN} bg-[#4a6fa5] text-white`} onClick={() => worldQ.refetch()}>
                再试一次
              </button>
            </div>
          )}
          {sceneError && (
            <div className="absolute inset-x-3 top-3 z-30 rounded-xl border border-red-300/30 bg-[#2e1414]/90 px-3 py-2 text-xs text-red-100">
              场景出了点问题：{sceneError}
            </div>
          )}

          {/* stats info (hidden while furnishing: room gets the screen).
              Non-blocking by design: the wrapper lets every touch through
              to the scene (pointer-events-none) and only the pill/card
              itself is tappable. Default is a one-line frosted mini pill
              (presence icon + stat icons/numbers); tapping expands the
              full plate, tapping again — or 6s passing — shrinks it. */}
          {stats && !editing && (
            <div className="pointer-events-none absolute left-3 top-3 z-20">
              {infoExpanded ? (
                <div
                  className="pointer-events-auto w-44 cursor-pointer rounded-2xl border border-white/10 bg-[#221e19]/65 px-3 py-2.5 shadow-lg shadow-black/30 backdrop-blur-xl sm:w-52"
                  onClick={() => setInfoExpanded(false)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-base leading-tight text-[#f0e3cb]">傻妞</p>
                    <button
                      type="button"
                      aria-label="收起傻妞状态"
                      aria-expanded={true}
                      className="-mr-1 flex min-h-8 min-w-8 items-center justify-center rounded-full text-[#cdbfa5]"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInfoExpanded(false);
                      }}
                    >
                      <ChevronUp size={15} />
                    </button>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#cdbfa5]">
                    <MapPin size={12} className="shrink-0" />
                    现在在{ROOM_NAMES[charRoom]}
                  </p>
                  {presence && presenceMeta && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-[#a9c6f5]">
                      <PresenceIcon size={12} className="shrink-0" />
                      <span className="truncate">
                        {presenceMeta.name}
                        {presence.label ? ` · ${presence.label}` : ""}
                      </span>
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-col gap-1">
                    <StatBar icon={<Smile size={13} />} label="心情" value={stats.mood} color="#d98aa4" />
                    <StatBar icon={<Drumstick size={13} />} label="饱食" value={stats.satiety} color="#e0a458" />
                    <StatBar icon={<BatteryCharging size={13} />} label="精力" value={stats.energy} color="#7fb2f0" />
                    <StatBar icon={<Heart size={13} />} label="羁绊" value={stats.bond} color="#d47a90" />
                  </div>
                  {cat && (
                    <p className="mt-1.5 flex items-center gap-1 border-t border-white/10 pt-1.5 text-[11px] text-[#cdbfa5]">
                      <Cat size={12} className="shrink-0 text-[#e0a458]" />
                      大橘在{ROOM_NAMES[cat.room]} · 饱食 {Math.round(cat.satiety)} · 羁绊 {Math.round(cat.bond)}
                    </p>
                  )}
                  {pet?.kind && (
                    <div className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] text-[#cdbfa5]">
                      <p>
                        {pet.name} Lv.{pet.level} {PET_STAGE_NAMES[pet.stage]} · 饱食 {Math.round(pet.satiety)} · 羁绊 {Math.round(pet.bond)}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <Sparkles size={11} className="shrink-0 text-[#e6c98f]" />
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full rounded-full bg-[#e6c98f] transition-all duration-500"
                            style={{ width: `${Math.min(100, (pet.exp / Math.max(1, pet.expToNext)) * 100)}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{pet.exp}/{pet.expToNext}</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`展开傻妞状态：心情 ${Math.round(stats.mood)}，饱食 ${Math.round(stats.satiety)}，精力 ${Math.round(stats.energy)}，羁绊 ${Math.round(stats.bond)}`}
                  aria-expanded={false}
                  title="点开看傻妞的详细状态"
                  className="pointer-events-auto flex min-h-9 items-center gap-2 rounded-full border border-white/10 bg-[#221e19]/50 py-1.5 pl-2.5 pr-1.5 shadow-md shadow-black/25 backdrop-blur-md"
                  onClick={() => setInfoExpanded(true)}
                >
                  {presence && presenceMeta && (
                    <span className="flex items-center text-[#a9c6f5]" title={presenceMeta.name}>
                      <PresenceIcon size={13} />
                    </span>
                  )}
                  <span className="flex items-center gap-0.5 text-[11px] tabular-nums text-[#f3e7d3]" title={`心情 ${Math.round(stats.mood)}`}>
                    <Smile size={13} className="text-[#d98aa4]" />
                    {Math.round(stats.mood)}
                  </span>
                  <span className="flex items-center gap-0.5 text-[11px] tabular-nums text-[#f3e7d3]" title={`饱食 ${Math.round(stats.satiety)}`}>
                    <Drumstick size={13} className="text-[#e0a458]" />
                    {Math.round(stats.satiety)}
                  </span>
                  <span className="flex items-center gap-0.5 text-[11px] tabular-nums text-[#f3e7d3]" title={`精力 ${Math.round(stats.energy)}`}>
                    <BatteryCharging size={13} className="text-[#7fb2f0]" />
                    {Math.round(stats.energy)}
                  </span>
                  <span className="flex items-center gap-0.5 text-[11px] tabular-nums text-[#f3e7d3]" title={`羁绊 ${Math.round(stats.bond)}`}>
                    <Heart size={13} className="text-[#d47a90]" />
                    {Math.round(stats.bond)}
                  </span>
                  <ChevronDown size={14} className="shrink-0 text-[#cdbfa5]" />
                </button>
              )}
            </div>
          )}

          {/* top-right utility buttons */}
          {!editing && (
          <div className="absolute right-3 top-3 z-20 flex gap-2">
            <button
              type="button"
              aria-label="小世界日记"
              className={`${BTN} ${PLATE} text-[#f3e7d3]`}
              onClick={() => setPanel(panel === "diary" ? null : "diary")}
            >
              <BookOpenText size={18} />
            </button>
            <button
              type="button"
              aria-label="关于原项目"
              className={`${BTN} ${PLATE} text-[#f3e7d3]`}
              onClick={() => setPanel(panel === "about" ? null : "about")}
            >
              <Info size={18} />
            </button>
          </div>
          )}

          {/* zoom */}
          {!editing && (
          <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-2">
            <button type="button" aria-label="放大" className={`${BTN} ${PLATE} px-2.5`} onClick={() => sceneRef.current?.zoomBy(0.82)}>
              <ZoomIn size={17} />
            </button>
            <button type="button" aria-label="缩小" className={`${BTN} ${PLATE} px-2.5`} onClick={() => sceneRef.current?.zoomBy(1.22)}>
              <ZoomOut size={17} />
            </button>
          </div>
          )}


          {/* room-context action: one small chip, never covering the scene */}
          {!editing && !panel && !interactTarget && room !== "yard" && (
            <div className="absolute left-3 top-16 z-20">
              {room === "living" && (
                <button
                  type="button"
                  className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 bg-[#221e19]/60 px-3 text-sm text-[#f0e3cb] shadow-md shadow-black/25 backdrop-blur-md"
                  onClick={() => setPanel("notes")}
                >
                  <StickyNote size={15} className="text-[#e0a458]" /> 照片墙 · 留言板
                  {world && world.notes.some((n) => n.readAt == null) && (
                    <span className="rounded-full bg-[#d47a90] px-1.5 text-[11px] font-semibold text-white">
                      {world.notes.filter((n) => n.readAt == null).length} 张新纸条
                    </span>
                  )}
                </button>
              )}
              {room === "kitchen" && (
                <button
                  type="button"
                  className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 bg-[#221e19]/60 px-3 text-sm text-[#f0e3cb] shadow-md shadow-black/25 backdrop-blur-md"
                  onClick={() => setPanel("cook")}
                >
                  <ChefHat size={15} className="text-[#e0a458]" /> 做饭
                </button>
              )}
              {room === "bedroom" && (
                <button
                  type="button"
                  className="flex min-h-10 items-center gap-1.5 rounded-full border border-white/10 bg-[#221e19]/60 px-3 text-sm text-[#f0e3cb] shadow-md shadow-black/25 backdrop-blur-md"
                  onClick={() => setPanel("outfit")}
                >
                  <Shirt size={15} className="text-[#e0a458]" /> 衣柜换装
                </button>
              )}
            </div>
          )}

          {/* speech bubble */}
          {bubbleText && (companion !== "walk" || charRoom !== room) && (
            <div key={bubble?.key ?? "sleep"} className="bubble-pop pointer-events-none absolute left-1/2 top-[16%] z-20 max-w-[78%] -translate-x-1/2">
              <div className={`px-4 py-2 text-center font-display text-[15px] text-[#f0e3cb] ${PLATE}`}>{bubbleText}</div>
            </div>
          )}

          {/* practice damage floater */}
          {damage && companion === "practice" && room === "yard" && (
            <div key={damage.key} className="dmg-float pointer-events-none absolute left-[62%] top-[30%] z-20 font-display text-2xl text-[#e0a458]" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>
              -{damage.n}
            </div>
          )}

          {/* she is in another room: say where, offer an explicit summon.
              Switching tabs alone never drags her into the viewed room. */}
          {!editing && !interactTarget && charRoom !== room && (
            <div className={`absolute bottom-3 left-1/2 z-20 flex w-max max-w-[88%] -translate-x-1/2 items-center gap-2 py-1.5 pl-3 pr-1.5 ${PLATE}`}>
              <MapPin size={15} className="shrink-0 text-[#e0a458]" />
              <span className="whitespace-nowrap text-sm text-[#f3e7d3]">
                傻妞在{ROOM_NAMES[charRoom]}
                {companion === "sleep" ? "睡觉" : companion === "work" ? "工作" : companion === "make" ? "制作东西" : companion === "cook" ? "做饭" : companion === "eat" ? "吃饭" : companion === "dress" ? "换装" : ""}
              </span>
              <button
                type="button"
                className="flex min-h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-[#e0a458] px-3 text-sm font-semibold text-[#2e1f08]"
                onClick={summonHer}
              >
                <Hand size={15} /> 召唤她过来
              </button>
            </div>
          )}

          {notice && (
            <div className="absolute left-1/2 top-20 z-30 flex w-max max-w-[92%] -translate-x-1/2 items-center justify-between gap-2 rounded-xl border border-amber-200/25 bg-[#2e2414]/92 px-3 py-2 text-xs text-amber-100">
              <span>{notice}</span>
              <button type="button" aria-label="关闭提示" className="shrink-0 p-1" onClick={() => setNotice("")}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* ------------------------------ panels ------------------------------ */}
          {panel === "feed" && (
            <Sheet title="喂饭" onClose={() => setPanel(null)}>
              {charRoom !== room ? (
                <div className="px-1 py-2">
                  <p className="text-sm text-[#cdbfa5]">
                    她还在{ROOM_NAMES[charRoom]}呢。召唤她过来，再喂她吃吧。
                  </p>
                  <button type="button" className={`${BTN} mt-3 w-full bg-[#e0a458] font-semibold text-[#2e1f08]`} onClick={summonHer}>
                    <Hand size={16} /> 召唤她过来
                  </button>
                </div>
              ) : companion === "sleep" ? (
                <div className="px-1 py-2">
                  <p className="text-sm text-[#cdbfa5]">她睡得正香，先把她叫醒再吃吧。</p>
                  <button type="button" className={`${BTN} mt-3 w-full bg-[#4a6fa5] text-white`} onClick={() => sceneRef.current?.wakeUp()}>
                    <Sun size={16} /> 叫醒她
                  </button>
                </div>
              ) : (
                <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {FOODS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={interact.isPending}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition-colors hover:bg-white/10 disabled:opacity-50"
                      onClick={() => feed(f.id)}
                    >
                      <span className="block font-display text-[15px] text-[#f0e3cb]">{f.name}</span>
                      <span className="mt-0.5 block text-[11px] text-[#cdbfa5]">{f.note}</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`${BTN} mt-2 w-full border border-[#e0a458]/40 bg-[#e0a458]/10 text-[#f0e3cb]`}
                  onClick={() => { setPanel("cook"); if (room !== "kitchen") setRoom("kitchen"); }}
                >
                  <ChefHat size={16} /> 去厨房让她自己做饭
                </button>
                </>
              )}
            </Sheet>
          )}


          {panel === "notes" && world && (
            <Sheet title="照片墙 · 留言板" onClose={() => setPanel(null)}>
              <div className="px-1">
                <p className="text-xs leading-relaxed text-[#cdbfa5]">
                  客厅墙上挂着四张照片：搬进新家、圣诞布置、白泽的小窝、泳池胖鲸鱼。
                  在留言板上给她留一张纸条，她路过会停下来看，还会写进日记里。
                </p>
                <label htmlFor="sticky-note-text" className="mt-3 block text-sm text-[#f0e3cb]">
                  给傻妞留一张纸条
                </label>
                <textarea
                  {...FIELDS.addNote.text}
                  id="sticky-note-text"
                  aria-label="留言内容"
                  placeholder="比如：今天也辛苦啦，早点休息。"
                  value={noteText}
                  onChange={(e) => { setNoteText(e.target.value); setNoteError(""); }}
                  rows={2}
                  className="mt-1.5 w-full resize-none rounded-xl border border-white/12 bg-[#fff3a6]/10 px-3 py-2 text-sm text-[#f3e7d3] placeholder:text-[#9a958c] focus:border-[#e0a458]/60 focus:outline-none"
                />
                {noteError && <p className="mt-1 text-xs text-red-200">{noteError}</p>}
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={addNoteMut.isPending}
                    className={`${BTN} flex-1 bg-[#e0a458] font-semibold text-[#2e1f08] disabled:opacity-50`}
                    onClick={submitNote}
                  >
                    <Send size={15} /> 贴到留言板
                  </button>
                  <button
                    type="button"
                    disabled={world.notes.length === 0}
                    className={`${BTN} flex-1 border border-white/15 bg-white/5 disabled:opacity-50`}
                    onClick={askReadNote}
                  >
                    <BookOpenText size={15} /> 让她看最新留言
                  </button>
                </div>
                {world.notes.length === 0 ? (
                  <p className="mt-3 text-sm text-[#cdbfa5]">留言板还空着，第一张纸条等你来贴。</p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {[...world.notes].reverse().map((n) => (
                      <li
                        key={n.id}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 ${
                          n.readAt == null
                            ? "border-[#e0a458]/40 bg-[#fff3a6]/12"
                            : "border-white/10 bg-white/5"
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm text-[#f3e7d3]">{n.text}</span>
                          <span className="mt-0.5 block text-[11px] text-[#9a958c]">
                            {n.readAt == null ? "她还没看到" : "她看过啦"} ·{" "}
                            {new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(n.createdAt))}
                          </span>
                        </span>
                        <button
                          type="button"
                          aria-label="撕下这张纸条"
                          disabled={deleteNoteMut.isPending}
                          className="shrink-0 rounded-lg p-1.5 text-[#cdbfa5] hover:bg-white/10 disabled:opacity-50"
                          onClick={() => deleteNoteMut.mutate(n.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Sheet>
          )}

          {panel === "cook" && world && (
            <Sheet title="厨房 · 做饭" onClose={() => setPanel(null)}>
              <div className="px-1">
                <p className="text-xs leading-relaxed text-[#cdbfa5]">
                  选一道菜，她会自己去厨房开火，端到餐桌边吃
                  {pet?.kind ? `，还会给${pet.name}留一份` : ""}。
                  她肚子饿了也会自己来做，早上还会煮热茶。
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {DISHES.map((d) => {
                    const locked = d.christmasOnly && !world.settings.christmasDecor;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        disabled={locked}
                        aria-label={locked ? `${d.name}（圣诞限定，打开圣诞装饰才能做）` : `做${d.name}`}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition-colors hover:bg-white/10 disabled:opacity-45"
                        onClick={() => startCooking(d.id)}
                      >
                        <span className="flex items-center gap-1.5 font-display text-[15px] text-[#f0e3cb]">
                          <ChefHat size={15} className="text-[#e0a458]" /> {d.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[#cdbfa5]">
                          {locked ? "圣诞限定 · 打开圣诞装饰才能做" : d.note}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-[#9a958c]">
                  点灶台、橱柜也能做饭，点冰箱可以打开看看食材。
                </p>
              </div>
            </Sheet>
          )}

          {panel === "outfit" && world && (
            <Sheet title="衣柜换装" onClose={() => setPanel(null)}>
              <div className="px-1">
                <p className="text-xs leading-relaxed text-[#cdbfa5]">
                  选一套，她会走到卧室衣柜前转个圈换上。睡觉时会自动换睡衣，醒来换回你选的这套。
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {OUTFITS.map((o) => {
                    const current = world.outfit === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={current}
                        aria-label={`换上${o.name}${current ? "（正穿着）" : ""}`}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          current
                            ? "border-[#e0a458]/60 bg-[#e0a458]/15"
                            : "border-white/10 bg-white/5 hover:bg-white/10"
                        }`}
                        onClick={() => startOutfit(o.id)}
                      >
                        <span className="flex items-center gap-1.5 font-display text-[15px] text-[#f0e3cb]">
                          {o.id === "christmas" ? <Snowflake size={15} className="text-[#e0a458]" />
                            : o.id === "pajama" ? <MoonStar size={15} className="text-[#e0a458]" />
                            : o.id === "swim" ? <Waves size={15} className="text-[#e0a458]" />
                            : <Shirt size={15} className="text-[#e0a458]" />}
                          {o.name}
                          {current && <span className="text-[11px] font-sans text-[#e0a458]">正穿着</span>}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-[#cdbfa5]">{o.note}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 flex items-start gap-1 text-[11px] leading-relaxed text-[#9a958c]">
                  <Sparkles size={12} className="mt-0.5 shrink-0" />
                  她的模型是一整张贴图，换装是裙身和围裙的选择性染色加配饰（圣诞帽、睡帽、泳圈），头发和脸保持原样。
                </p>
              </div>
            </Sheet>
          )}

          {panel === "hatch" && (
            <Sheet title="大树下的宝箱" onClose={() => setPanel(null)}>
              <p className="px-1 text-sm text-[#cdbfa5]">宝箱里有两颗蛋，选一颗孵化出来陪傻妞作伴吧。选了就不能换啦。</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={interact.isPending} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left hover:bg-white/10 disabled:opacity-50" onClick={() => hatch("baize")}>
                  <Egg size={20} className="text-[#7d9b94]" />
                  <span className="mt-1 block font-display text-[15px] text-[#f0e3cb]">白泽蛋</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[#cdbfa5]">通体雪白的小神兽，额间一枚金角，温顺又聪明。</span>
                </button>
                <button type="button" disabled={interact.isPending} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left hover:bg-white/10 disabled:opacity-50" onClick={() => hatch("fish")}>
                  <Egg size={20} className="text-[#7fb2f0]" />
                  <span className="mt-1 block font-display text-[15px] text-[#f0e3cb]">缸盆小鱼蛋</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[#cdbfa5]">住在玻璃缸盆里的小橘鱼，走哪儿跟哪儿。</span>
                </button>
              </div>
            </Sheet>
          )}

          {panel === "pet" && pet && world && (
            <Sheet title={pet.kind ? `${pet.name} · Lv.${pet.level} ${PET_STAGE_NAMES[pet.stage]}` : "宠物"} onClose={() => setPanel(null)}>
              {pet.kind ? (
                <div className="px-1">
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1 rounded-full bg-[#e6c98f]/15 px-2 py-0.5 text-[11px] font-semibold text-[#e6c98f]">
                      <Sparkles size={12} /> {PET_STAGE_NAMES[pet.stage]}阶段
                    </span>
                    <span className="text-[11px] text-[#cdbfa5]">{PET_STAGE_NOTES[pet.stage]}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#cdbfa5]">
                    <span className="w-7">经验</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#e6c98f] transition-all duration-500"
                        style={{ width: `${Math.min(100, (pet.exp / Math.max(1, pet.expToNext)) * 100)}%` }}
                      />
                    </div>
                    <span className="tabular-nums">{pet.exp} / {pet.expToNext} · 距 Lv.{pet.level + 1} 还差 {Math.max(0, pet.expToNext - pet.exp)}</span>
                  </div>
                  <div className="mt-2 flex flex-col gap-1">
                    <StatBar icon={<Drumstick size={13} />} label="饱食" value={pet.satiety} color="#e0a458" />
                    <StatBar icon={<Heart size={13} />} label="羁绊" value={pet.bond} color="#d47a90" />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#cdbfa5]">
                    现在在{ROOM_NAMES[pet.room]} · {pet.mode === "follow" ? "跟在傻妞身后散步" : "留在那里待命看家"}
                    {pet.careStreak > 0 ? ` · 已连续照顾 ${pet.careStreak} 天` : ""}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9a958c]">
                    喂食、厨房分餐、陪玩、摸摸头、跟着傻妞串门都能长经验；Lv.3 少年、Lv.6 成年、Lv.10 神兽，长大个头也会变大。
                  </p>
                  <div className="mt-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-sm text-[#f0e3cb]">
                      <CookingPot size={15} className="text-[#e0a458]" /> 自动喂食器
                      <span className="ml-auto text-[11px] tabular-nums text-[#cdbfa5]">
                        粮仓 {Math.round(world.feeder.stock)} / {world.feeder.capacity}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/15">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${world.feeder.stock <= 25 ? "bg-[#e85a5a]" : "bg-[#7d9b94]"}`}
                        style={{ width: `${Math.min(100, (world.feeder.stock / Math.max(1, world.feeder.capacity)) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#cdbfa5]">
                      放在厨房靠墙处。{pet.name}饿了会自己走过去吃，傻妞会在粮仓见底前补满，关掉空间也不会饿着它。
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className={`${BTN} flex-1 border border-[#e0a458]/40 bg-[#e0a458]/10 text-[#f0e3cb]`}
                        onClick={() => { setPanel(null); if (room !== "kitchen") setRoom("kitchen"); sceneRef.current?.sendPetToFeeder(); }}
                      >
                        <Drumstick size={15} /> 让它去吃
                      </button>
                      <button
                        type="button"
                        className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                        onClick={() => { setPanel(null); if (room !== "kitchen") setRoom("kitchen"); sceneRef.current?.refillFeeder(); }}
                      >
                        <CookingPot size={15} /> 让傻妞补粮
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={interact.isPending} className={`${BTN} flex-1 bg-[#4a6fa5] text-white`} onClick={() => interact.mutate({ kind: "petFeed" })}>
                      <Drumstick size={16} /> 喂它吃
                    </button>
                    <button type="button" disabled={interact.isPending} className={`${BTN} flex-1 border border-white/15 bg-white/5`} onClick={() => interact.mutate({ kind: "petPat" })}>
                      <Hand size={16} /> 摸摸它
                    </button>
                    <button
                      type="button"
                      disabled={interact.isPending}
                      className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                      onClick={() => interact.mutate({ kind: "petMode", mode: pet.mode === "follow" ? "stay" : "follow" })}
                    >
                      <PawPrint size={16} /> {pet.mode === "follow" ? "改为待命" : "改为跟随"}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="px-1 text-sm text-[#cdbfa5]">院子大树下有个宝箱，去打开它，就能孵一只宠物出来。</p>
              )}
            </Sheet>
          )}

          {panel === "cat" && cat && world && (
            <Sheet title="大橘 · 家里的橘猫" onClose={() => setPanel(null)}>
              <div className="px-1">
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1 rounded-full bg-[#e0a458]/15 px-2 py-0.5 text-[11px] font-semibold text-[#e0a458]">
                    <Cat size={12} /> 十只橘猫九只胖
                  </span>
                  <span className="text-[11px] text-[#cdbfa5]">
                    来家里 {Math.max(1, Math.floor((Date.now() - cat.adoptedAt) / 86400000) + 1)} 天了
                  </span>
                </div>
                <div className="mt-2 flex flex-col gap-1">
                  <StatBar icon={<Drumstick size={13} />} label="饱食" value={cat.satiety} color="#e0a458" />
                  <StatBar icon={<Heart size={13} />} label="羁绊" value={cat.bond} color="#d47a90" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#cdbfa5]">
                  现在在{ROOM_NAMES[cat.room]}。大橘不跟人，自己在屋里串门、舔毛、找地方睡觉，
                  偶尔跟在傻妞身后走两步。饿了傻妞会给它添猫粮，关掉空间也不会饿着它；
                  做饭的时候也会给它留一小份。猫窝在布置里能挪位置。
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={interact.isPending}
                    className={`${BTN} flex-1 bg-[#4a6fa5] text-white`}
                    onClick={() =>
                      interact.mutate(
                        { kind: "catFeed" },
                        {
                          onSuccess: () => {
                            sceneRef.current?.feedCatAnim();
                            showBubble("大橘开饭啦，吃得呼噜呼噜的。");
                          },
                        },
                      )
                    }
                  >
                    <Drumstick size={16} /> 添猫粮
                  </button>
                  <button
                    type="button"
                    disabled={interact.isPending}
                    className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                    onClick={() =>
                      interact.mutate(
                        { kind: "catPat" },
                        {
                          onSuccess: () => {
                            sceneRef.current?.patCatAnim();
                            showBubble(pick(LINES.cat));
                          },
                        },
                      )
                    }
                  >
                    <Hand size={16} /> 摸摸它
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                    onClick={() => {
                      setPanel(null);
                      if (room !== cat.room) setRoom(cat.room);
                    }}
                  >
                    <MapPin size={16} /> 去看看它
                  </button>
                  <button
                    type="button"
                    className={`${BTN} flex-1 border border-[#e0a458]/40 bg-[#e0a458]/10 text-[#f0e3cb]`}
                    onClick={() => {
                      setPanel(null);
                      sceneRef.current?.callCatToNest();
                    }}
                  >
                    <Cat size={16} /> 叫它回窝
                  </button>
                </div>
              </div>
            </Sheet>
          )}

          {panel === "diary" && world && (
            <Sheet title="小世界日记" onClose={() => setPanel(null)}>
              {world.events.length === 0 ? (
                <p className="px-1 text-sm text-[#cdbfa5]">还没有记录，去和傻妞玩一会儿吧。</p>
              ) : (
                <ul className="flex flex-col gap-2 px-1">
                  {world.events.map((e) => (
                    <li key={e.id} className="border-b border-white/5 pb-2 text-sm last:border-0">
                      <span className="text-[#f3e7d3]">{e.text}</span>
                      <span className="mt-0.5 block text-[11px] tabular-nums text-[#9a958c]">
                        {new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(e.createdAt))}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Sheet>
          )}

          {panel === "about" && (
            <Sheet title="关于原项目" onClose={() => setPanel(null)}>
              <div className="px-1 text-sm leading-relaxed text-[#cdbfa5]">
                <div className="mb-3 flex items-center gap-3 rounded-2xl border border-red-300/20 bg-red-500/10 px-3 py-2.5">
                  <Snowflake size={20} className="shrink-0 text-[#e6c98f]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[15px] leading-tight text-[#f0e3cb]">圣诞限定装饰</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#cdbfa5]">
                      客厅圣诞树、卧室小树和圣诞袜、院子雪人和飘雪，傻妞戴圣诞帽、白泽围红围巾。
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={world?.settings.christmasDecor ?? true}
                    aria-label="圣诞限定装饰开关"
                    disabled={!world || christmasMut.isPending}
                    className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                      world?.settings.christmasDecor ? "bg-[#c93a3a]" : "bg-white/15"
                    }`}
                    onClick={() => christmasMut.mutate(!(world?.settings.christmasDecor ?? true))}
                  >
                    <span
                      className={`absolute top-1 h-6 w-6 rounded-full bg-[#fdf6ea] shadow transition-all ${
                        world?.settings.christmasDecor ? "left-7" : "left-1"
                      }`}
                    />
                    <span className="sr-only">{world?.settings.christmasDecor ? "已开启" : "已关闭"}</span>
                  </button>
                </div>
                <div className="mb-3 flex items-center gap-3 rounded-2xl border border-sky-200/20 bg-sky-400/10 px-3 py-2.5">
                  <MoonStar size={20} className="shrink-0 text-[#e6c98f]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[15px] leading-tight text-[#f0e3cb]">冬日布置</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#cdbfa5]">
                      冬夜暖光、星纹飘雪和窗上的霜花，纸星星灯和蜡烛点亮四个房间；白泽会在院子雪地里撒欢，她也会停下来看看雪。关掉就恢复原来的样子，家具和摆设一点不动。
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={world?.settings.winterTheme ?? false}
                    aria-label="冬日布置开关"
                    disabled={!world || winterMut.isPending}
                    className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                      world?.settings.winterTheme ? "bg-[#4a6fa5]" : "bg-white/15"
                    }`}
                    onClick={() => winterMut.mutate(!(world?.settings.winterTheme ?? false))}
                  >
                    <span
                      className={`absolute top-1 h-6 w-6 rounded-full bg-[#fdf6ea] shadow transition-all ${
                        world?.settings.winterTheme ? "left-7" : "left-1"
                      }`}
                    />
                    <span className="sr-only">{world?.settings.winterTheme ? "已开启" : "已关闭"}</span>
                  </button>
                </div>
                <p>
                  这个小世界按开源项目 <span className="text-[#f0e3cb]">poxiao-12138/dafeiyu-room</span>（作者：破晓手记）实装：
                  一个用 Three.js 做的 2.5D 陪伴与世界搭建游戏——和傻妞住在一起，布置房间，去院子里练招。
                  这里实装了它的家园核心：卧室、客厅、厨房、院子、摸头喂饭、睡觉、泳池变鲸鱼、家具布置、院子练招和宠物孵化。客厅有照片墙和留言板，Kun 留的纸条她路过会看；厨房能做饭（她饿了会自己做，白泽也有一份）；卧室衣柜可以换装，睡觉自动穿睡衣——模型是一整张贴图，换装是裙身/围裙染色加配饰；
                  家具目录有 24 件、9 个分类，布置时可以搜索、撤销，也可以把布局导出成文件。
                  森林战斗、潮汐小岛、飞行王国不在这个空间里。
                </p>
                <p className="mt-2">
                  <span className="text-[#f0e3cb]">她的状态和现实同步</span>：我开始工作时她会跑到卧室书桌前坐下对着电脑忙，
                  制作东西时站在桌边、悬浮屏幕和星星围着转，等待时在房间里踱步看手机，完成事情时会跳起来比耶庆祝；
                  待机或状态过期时她就自己闲逛，随机看书、喝茶、浇花、逗宠物或去院子活动，并写进日记。
                  宠物饿了会自己去厨房的自动喂食器开饭，傻妞负责补粮；喂食器不在时她会中断手头的事亲自喂，关掉空间也会离线照顾，绝不会再饿着。
                  白泽有成长系统：喂食、做饭分餐、陪玩、摸摸头、跟着串门都能长经验，从幼年长到少年、成年乃至神兽，个头和习性都会变，点它就能看等级和经验。家里还养了一只大橘：它自己在屋里串门、舔毛、回猫窝睡觉，偶尔还会没来由地满屋冲刺，饿了傻妞会添猫粮，点它可以摸摸下巴，猫窝能在布置里挪位置。
                  白泽和大橘都能像她一样按住拖起来、抱到别处放下：白泽放下后会在那儿待上一阵子再回到自己的 routine，大橘会从新地方接着溜达；点一下仍然是摸摸。
                  光线跟着真实时间和天气走：白天阴下来时阳光会变弱、变灰，薄云飘过屋里会暗一下，过一会儿又亮起来；她的小事也随时段变——早上多半先泡杯茶，晚上更爱窝着看书。打开上面的冬日布置，整个家会换上冬夜的样子：窗外是冷蓝的月光和星纹雪花，窗玻璃结霜，屋里的灯和纸星星灯却更暖了——那是冬夜暖光。冬日布置只是换一层光景，家具布局、她的数值和日记都原封不动，关掉开关就精确恢复。
                  你的拖拽和互动永远优先，她会先陪你，之后再回到当前状态。
                </p>
                <p className="mt-2">
                  <span className="text-[#f0e3cb]">家具都有碰撞体积，也都能互动</span>：每件家具按模型大小占一块地
                  （布置时能看到淡蓝色垫子，地毯可以踩），她和白泽走路会绕开家具，拖拽放下她也不会落在家具里；
                  布置时家具之间、家具和她/白泽重叠会变红并自动回到原位。点任意家具（或长按）会弹出小菜单：
                  床睡觉、电脑桌工作、椅子沙发坐下/躺下、书架看书、桌子喝茶、盆栽浇水、灯开关、电视观看，
                  她会自己走过去用，并记进日记。手机布置时目录默认收起不挡房间，选中家具后底部有旋转/复制/互动/删除工具条，
                  双指扭转也能旋转，拖动空地可以平移视角。
                </p>
                <p className="mt-2">
                  <span className="text-[#f0e3cb]">切换场景不会拽走她</span>：卧室 / 客厅 / 院子标签只是换个房间看，
                  她留在自己实际所在的位置（刷新重开也一样，她的位置会存下来）。只有她自己主动移动
                  （工作、制作、等待、睡觉、待机闲逛、喂宠物）或你点「召唤她过来」时，她才会走进你正在看的房间；
                  她不在时，画面下方会标明她在哪儿。白泽跟的是她，不是镜头。
                </p>
                <p className="mt-2">
                  <span className="text-[#f0e3cb]">角色与宠物是原项目的真模型</span>：傻妞 Dafeiyu.glb、白泽 baize.glb、缸盆小鱼
                  fish-bowl.glb 均直接取自原仓库（作者以 Hyper3D Rodin 生成、修复），动画也是模型自带的骨骼动画。
                  为照顾手机加载，只做了无损观感的瘦身：裁掉本空间用不上的动画片段、把贴图降到 1024 并转成 WebP
                  （傻妞 25.4MB → 2.3MB，白泽 16.7MB → 1.5MB，缸盆小鱼 22.1MB → 1.5MB），模型本体和用到的动画没有改动。
                  渲染管线也对齐了原项目：ACES 色调映射 + UnrealBloom 辉光（强度 0.24，与原项目相同）。
                </p>
                <p className="mt-2">
                  <span className="text-[#f0e3cb]">部分家具是 Polyfork 的真模型</span>（CC BY 4.0，按需懒加载）：
                  床、单人沙发、小圆桌、餐桌、落地灯、大盆栽、小盆栽、收纳箱；其余家具仍是本空间的程序化建模。
                  Polyfork 逐项署名：
                </p>
                <ul className="mt-1 list-disc pl-5 text-xs leading-relaxed">
                  {Object.values(PF_MODELS).map((def) => (
                    <li key={def.credit}>{def.credit}</li>
                  ))}
                </ul>
                <p className="mt-2">
                  许可：原项目代码与作者有权授权的角色资源采用 MIT License（Copyright © 2026 破晓手记；
                  许可允许使用、修改、分发，须保留版权与许可文本）；Polyfork 网格采用 CC BY 4.0（署名见上）；
                  three.js 采用 MIT License。本空间保留以上全部署名。
                </p>
                <p className="mt-2">
                  原项目仓库：
                  <a className="ml-1 text-[#7fb2f0] underline" href="https://github.com/poxiao-12138/dafeiyu-room" target="_blank" rel="noreferrer">
                    github.com/poxiao-12138/dafeiyu-room
                  </a>
                </p>
                <p className="mt-2">
                  本空间源码仓库：
                  <a className="ml-1 text-[#7fb2f0] underline" href="https://github.com/Makabakakakakakakakaka/sha-niu-world" target="_blank" rel="noreferrer">
                    github.com/Makabakakakakakakakaka/sha-niu-world
                  </a>
                  <span className="mt-0.5 block text-xs">
                    源码、配置与署名许可已上传；GLB 模型和 WebP 图片等二进制素材不在该仓库内，补齐方法见仓库 README。
                  </span>
                </p>
                <p className="mt-3 font-display text-[15px] text-[#f0e3cb]">原项目实装图</p>
                <div className="mt-2 flex flex-col gap-3">
                  <figure>
                    <img src={roomShot} alt="原项目卧室实装图：等距小房间里，蓝发女仆傻妞站在地毯上" className="w-full rounded-xl border border-white/10" />
                    <figcaption className="mt-1 text-[11px]">卧室</figcaption>
                  </figure>
                  <figure>
                    <img src={livingShot} alt="原项目客厅实装图：沙发、茶几与电视柜的等距客厅" className="w-full rounded-xl border border-white/10" />
                    <figcaption className="mt-1 text-[11px]">客厅</figcaption>
                  </figure>
                  <figure>
                    <img src={editorShot} alt="原项目家具布置界面：家具目录面板与分类标签" className="w-full rounded-xl border border-white/10" />
                    <figcaption className="mt-1 text-[11px]">布置卧室（家具目录）</figcaption>
                  </figure>
                </div>
              </div>
            </Sheet>
          )}

          {/* ------- editor: slim top bar, collapsible catalog drawer,
              compact selected-piece toolbar. Nothing covers the room:
              the catalog starts collapsed, collapses again after adding,
              and the selection outline is flat on the floor. ------- */}
          {editing && (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start gap-2">
              <div className={`px-3 py-2 ${PLATE}`}>
                <p className="font-display text-[15px] leading-tight text-[#f0e3cb]">
                  布置{ROOM_NAMES[draftRoomRef.current]}
                  <span className="ml-2 text-xs font-normal text-[#cdbfa5]">{draft?.length ?? 0} 件</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#9a958c]">拖动家具移动 · 双指扭转旋转 · 拖空地平移视角</p>
              </div>
              <span className="flex-1" />
              <button
                type="button"
                aria-label="重置视角"
                title="重置视角"
                className={`${BTN} ${PLATE} pointer-events-auto px-2.5 text-[#f3e7d3]`}
                onClick={() => sceneRef.current?.resetView()}
              >
                <Crosshair size={16} />
              </button>
              <button
                type="button"
                aria-label="导出布局"
                title="把当前布局导出为 JSON 文件"
                className={`${BTN} ${PLATE} pointer-events-auto px-2.5 text-[#f3e7d3]`}
                onClick={exportLayout}
              >
                <Download size={16} />
              </button>
            </div>
          )}

          {editing && catalogOpen && (
            <div className={`absolute inset-x-3 bottom-3 z-20 flex max-h-[46%] flex-col p-3 ${PLATE}`}>
              <div className="flex items-center gap-2">
                <p className="font-display text-[15px] text-[#f0e3cb]">添加家具</p>
                <span className="text-[11px] text-[#9a958c]">点一件，它会出现在房间空位上</span>
                <span className="flex-1" />
                <button
                  type="button"
                  aria-label="收起家具目录"
                  className="flex min-h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs text-[#cdbfa5]"
                  onClick={() => setCatalogOpen(false)}
                >
                  <ChevronDown size={14} /> 收起
                </button>
              </div>
              <div className="relative mt-2">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9a958c]" />
                <input
                  type="search"
                  aria-label="搜索家具"
                  placeholder="搜索家具名字…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-white/12 bg-white/5 pl-9 pr-3 text-sm text-[#f3e7d3] placeholder:text-[#9a958c] focus:border-[#e0a458]/60 focus:outline-none"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={category === c}
                    className={`min-h-9 rounded-full px-3 text-xs ${category === c ? "bg-[#e0a458] font-semibold text-[#2e1f08]" : "border border-white/12 bg-white/5 text-[#cdbfa5]"}`}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {catalogShown.length === 0 ? (
                <p className="px-1 py-4 text-sm text-[#cdbfa5]">没有叫这个名字的家具，换个词试试。</p>
              ) : (
                <div className="mt-2 grid min-h-0 grid-cols-4 gap-1.5 overflow-y-auto overscroll-contain touch-pan-y sm:grid-cols-6">
                  {catalogShown.map((c) => {
                    const Icon = TYPE_ICONS[c.type] ?? Package;
                    const thumb = PF_THUMBS[c.type];
                    return (
                      <button
                        key={c.type}
                        type="button"
                        aria-label={`添加${c.name}`}
                        className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1 py-2 text-xs text-[#f3e7d3] transition-colors hover:bg-white/12"
                        onClick={() => addItem(c.type)}
                      >
                        {thumb ? (
                          <img src={thumb} alt="" className="h-9 w-9 rounded-md bg-[#e8e2d4] object-contain" />
                        ) : (
                          <Icon size={20} className="text-[#e0a458]" />
                        )}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {editing && !catalogOpen && selectedItem && (
            <>
              {!validity.valid && (
                <div className="pointer-events-none absolute bottom-20 left-1/2 z-20 w-max max-w-[92%] -translate-x-1/2 rounded-xl border border-red-300/30 bg-[#2e1414]/92 px-3 py-1.5 text-xs text-red-100">
                  这里放不下{validity.reason ? `：${validity.reason}` : ""}，松手会回到原位
                </div>
              )}
              <div
                className={`absolute inset-x-3 bottom-3 z-20 flex items-center gap-1.5 px-2 py-1.5 ${PLATE} ${validity.valid ? "" : "border-red-300/40"}`}
                role="toolbar"
                aria-label="选中家具操作"
              >
                <span className="min-w-0 flex-1 truncate px-1 text-sm text-[#f0e3cb]">
                  {CATALOG_BY_TYPE[selectedItem.type]?.name ?? selectedItem.type}
                  <span className="ml-1.5 hidden text-[11px] tabular-nums text-[#9a958c] sm:inline">{selectedItem.rot}°</span>
                </span>
                <button type="button" aria-label="逆时针旋转15度" className="flex min-h-11 min-w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#f3e7d3]" onClick={() => rotateSelected(-1)}>
                  <RotateCcw size={17} />
                </button>
                <button type="button" aria-label="顺时针旋转15度" className="flex min-h-11 min-w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#f3e7d3]" onClick={() => rotateSelected(1)}>
                  <RotateCw size={17} />
                </button>
                <button type="button" aria-label="复制一件" className="flex min-h-11 min-w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#f3e7d3]" onClick={duplicateSelected}>
                  <Copy size={17} />
                </button>
                <button type="button" aria-label="和这件家具互动" className="flex min-h-11 items-center gap-1 rounded-lg bg-[#e0a458] px-2 text-sm font-semibold text-[#2e1f08]" onClick={interactFromEditor}>
                  <Hand size={16} /> 互动
                </button>
                <button type="button" aria-label="删除这件家具" className="flex min-h-11 min-w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-red-200" onClick={deleteSelected}>
                  <Trash2 size={17} />
                </button>
                <button type="button" aria-label="取消选择" className="flex min-h-11 min-w-10 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-[#cdbfa5]" onClick={() => sceneRef.current?.deselect()}>
                  <X size={17} />
                </button>
              </div>
            </>
          )}

          {editing && !catalogOpen && !selectedItem && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 w-max max-w-[92%] -translate-x-1/2 rounded-full border border-white/10 bg-[#221e19]/80 px-3.5 py-1.5 text-xs text-[#cdbfa5] backdrop-blur-md">
              点选一件家具拖动它 · 点空地取消选择 · 家具不会和她重叠
            </div>
          )}

          {/* ------- furniture interaction menu (tap / long-press) ------- */}
          {!editing && !panel && interactTarget && (
            <div className={`absolute bottom-3 left-1/2 z-20 w-max max-w-[94%] -translate-x-1/2 px-3 py-2.5 ${PLATE}`}>
              <div className="flex items-center gap-2">
                <p className="font-display text-[15px] text-[#f0e3cb]">
                  {interactTarget.kind === "fixture"
                    ? (FIXTURE_INTERACTIONS[interactTarget.type]?.name ?? interactTarget.type)
                    : (CATALOG_BY_TYPE[interactTarget.type]?.name ?? interactTarget.type)}
                </p>
                {charRoom !== interactTarget.room && (
                  <span className="text-[11px] text-[#cdbfa5]">她在{ROOM_NAMES[charRoom]}，点了她会走过来</span>
                )}
                <span className="flex-1" />
                <button
                  type="button"
                  aria-label="关闭互动菜单"
                  className="rounded-lg p-1.5 text-[#cdbfa5] hover:bg-white/10"
                  onClick={() => setInteractTarget(null)}
                >
                  <X size={16} />
                </button>
              </div>
              {interactTarget.type === "petfeeder" && world && (
                <div className="mt-1.5 min-w-56">
                  <div className="flex items-center justify-between text-[11px] text-[#cdbfa5]">
                    <span>粮仓余量</span>
                    <span className="tabular-nums">{Math.round(world.feeder.stock)} / {world.feeder.capacity}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full rounded-full ${world.feeder.stock <= 25 ? "bg-[#e85a5a]" : "bg-[#7d9b94]"}`}
                      style={{ width: `${Math.min(100, (world.feeder.stock / Math.max(1, world.feeder.capacity)) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#9a958c]">
                    {pet?.kind ? `${pet.name}饿了会自己来吃` : "宠物饿了会自己来吃"}，傻妞会在见底前补粮。
                  </p>
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {menuActions(interactTarget, companion, world?.devices).map((a) => {
                  const Icon = ACTION_ICONS[a.id] ?? Hand;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className="flex min-h-11 items-center gap-1.5 rounded-xl bg-[#e0a458] px-3.5 text-sm font-semibold text-[#2e1f08]"
                      onClick={() => runInteractAction(a.id)}
                    >
                      <Icon size={16} /> {a.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </OneScreen.Fill>

        {/* ------------------------------ bottom bar ------------------------------ */}
        <div className="border-t border-white/10 bg-[#161310] px-3 pb-safe-or-3 pt-2">
          {editing ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={catalogOpen}
                aria-label="添加家具"
                className={`${BTN} ${catalogOpen ? "bg-[#e0a458] font-semibold text-[#2e1f08]" : "border border-white/15 bg-white/5"}`}
                onClick={() => setCatalogOpen((o) => !o)}
              >
                <Plus size={16} /> 添加
              </button>
              <button type="button" className={`${BTN} border border-white/15 bg-white/5`} onClick={undoEdit} disabled={undoCount === 0}>
                <Undo2 size={16} /> 撤销
              </button>
              <span className="flex-1" />
              <button type="button" className={`${BTN} border border-white/15 bg-white/5`} onClick={cancelEditing}>
                <X size={16} /> 取消
              </button>
              <button type="button" className={`${BTN} bg-[#4a6fa5] font-semibold text-white`} aria-label="保存布置" disabled={saveLayoutMut.isPending} onClick={saveEditing}>
                <Check size={16} /> 保存
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <div className="flex rounded-xl border border-white/10 bg-white/5 p-1" role="tablist" aria-label="房间">
                  {(Object.keys(ROOM_NAMES) as RoomId[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="tab"
                      aria-selected={room === r}
                      className={`min-h-9 rounded-lg px-2.5 text-sm sm:px-3.5 ${room === r ? "bg-[#e0a458] font-semibold text-[#2e1f08]" : "text-[#cdbfa5]"}`}
                      onClick={() => setRoom(r)}
                    >
                      {ROOM_NAMES[r]}
                    </button>
                  ))}
                </div>
                <span className="flex-1" />
                <p className="hidden text-[11px] text-[#9a958c] sm:block">切换房间只是换个角度看，她不会被拽过去 · 她不在时可以召唤她过来</p>
              </div>
              <div className="mt-2 flex gap-2">
                <button type="button" className={`${BTN_BAR} bg-[#4a6fa5] text-white`} onClick={() => setPanel(panel === "feed" ? null : "feed")}>
                  <UtensilsCrossed size={16} /> 喂饭
                </button>
                <button type="button" className={`${BTN_BAR} border border-white/15 bg-white/5`} onClick={toggleSleep}>
                  {companion === "sleep" ? <Sun size={16} /> : <MoonStar size={16} />}
                  {companion === "sleep" ? "叫醒" : "哄睡"}
                </button>
                <button
                  type="button"
                  aria-label="布置房间"
                  className={`${BTN_BAR} border border-white/15 bg-white/5`}
                  disabled={room === "yard"}
                  title={room === "yard" ? "院子的陈设是固定的" : undefined}
                  onClick={startEditing}
                >
                  <Armchair size={16} /> 布置
                </button>
                <button type="button" className={`${BTN_BAR} relative border border-white/15 bg-white/5`} onClick={() => setPanel(panel === "pet" ? null : "pet")}>
                  <PawPrint size={16} /> 宠物
                  {pet?.kind && pet.satiety < 45 && (
                    <span className="rounded-full bg-[#e0a458] px-1.5 text-[11px] font-semibold text-[#2e1f08]">饿了</span>
                  )}
                  {pet?.kind && pet.satiety >= 45 && world && world.feeder.stock <= 25 && (
                    <span className="rounded-full bg-[#e85a5a] px-1.5 text-[11px] font-semibold text-white">粮仓低</span>
                  )}
                </button>
                <button type="button" className={`${BTN_BAR} relative border border-white/15 bg-white/5`} onClick={() => setPanel(panel === "cat" ? null : "cat")}>
                  <Cat size={16} /> 大橘
                  {cat && cat.satiety < 45 && (
                    <span className="rounded-full bg-[#e0a458] px-1.5 text-[11px] font-semibold text-[#2e1f08]">饿了</span>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </OneScreen>
    </div>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className={`absolute inset-x-3 bottom-3 z-20 max-h-[58%] overflow-y-auto p-3.5 ${PLATE}`}>
      <div className="mb-2 flex items-center justify-between">
        <p className="font-display text-base text-[#f0e3cb]">{title}</p>
        <button type="button" aria-label={`关闭${title}`} className="rounded-lg p-1.5 text-[#cdbfa5] hover:bg-white/10" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}
