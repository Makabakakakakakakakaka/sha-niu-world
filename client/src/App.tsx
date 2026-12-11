// 傻妞的世界 — a 2.5D companion diorama implemented after
// poxiao-12138/dafeiyu-room (MIT). The three.js scene fills the screen;
// this file is the HUD around it: her stats, room tabs, feeding, the
// furniture editor, the pet panel, the household diary, and the
// about/original-project panel with the repo's own screenshots.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OneScreen, setFailureNoticeText } from "@hatch/space-sdk/client";
import {
Archive,
Armchair,
BatteryCharging,
BedDouble,
BedSingle,
BookOpenText,
Check,
Circle,
Cloud,
Coffee,
Download,
Drumstick,
Egg,
Flower2,
Heart,
Info,
Lamp,
LampDesk,
LampFloor,
LayoutGrid,
Leaf,
LibraryBig,
Monitor,
MoonStar,
Package,
PawPrint,
RockingChair,
RotateCw,
Search,
Smile,
Sofa,
Sprout,
Square,
Sun,
Table2,
Trash2,
TvMinimal,
Undo2,
UtensilsCrossed,
X,
ZoomIn,
ZoomOut,
type LucideIcon,
} from "lucide-react";
import { api } from "./api";
import { createScene, type CompanionState, type SceneHandle } from "./game/scene";
import { PF_MODELS, PF_THUMBS } from "./game/models";
import {
CATALOG,
CATALOG_BY_TYPE,
CATEGORIES,
FOODS,
LINES,
ROOM_NAMES,
pick,
type PlacedItem,
type RoomId,
} from "./game/types";
import roomShot from "./assets/room.webp";
import livingShot from "./assets/living.webp";
import editorShot from "./assets/editor.webp";

setFailureNoticeText((_error, message) => `刚才那一下没成功（${message}），再试一次吧。`);

type Panel = null | "feed" | "pet" | "diary" | "about" | "hatch";
type InteractArgs = Parameters<typeof api.interact>[0];

const PLATE = "rounded-2xl border border-white/10 bg-[#141a2e]/85 shadow-lg shadow-black/30 backdrop-blur-md";
const BTN =
  "flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-sm font-medium transition-colors disabled:opacity-50";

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
};

function StatBar({ icon, label, value, color }: { icon: ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5" title={`${label} ${Math.round(value)}`}>
      <span className="text-[#ffb45e]">{icon}</span>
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
  const worldQ = useQuery({ queryKey: ["world"], queryFn: () => api.getWorld({}) });
  const world = worldQ.data;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  const worldRef = useRef(world);
  worldRef.current = world;
  const roomRef = useRef<RoomId>("bedroom");
  const seededRef = useRef(false);

  const [room, setRoomState] = useState<RoomId>("bedroom");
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
  const [notice, setNotice] = useState("");
  const [sceneError, setSceneError] = useState("");
  const [charState, setCharState] = useState<"loading" | "ready" | "fallback">("loading");

  const showBubble = (text: string) => setBubble({ text, key: Date.now() });

  const interact = useMutation({
    mutationFn: (args: InteractArgs) => api.interact(args),
    onSuccess: (res) => queryClient.setQueryData(["world"], res.world),
    onError: (e) => setNotice(e instanceof Error ? e.message : "操作失败，再试一次。"),
  });
  const saveLayoutMut = useMutation({
    mutationFn: (args: { room: RoomId; items: PlacedItem[] }) => api.saveLayout(args),
    onSuccess: (res) => {
      queryClient.setQueryData(["world"], res.world);
      setEditing(false);
      setDraft(null);
      setSelectedUid(null);
      undoRef.current = [];
      setUndoCount(0);
      showBubble("布置好啦，这个家又变漂亮了！");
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

  const rotateSelected = () => {
    if (!selectedUid) return;
    pushSnapshot();
    sceneRef.current?.rotateSelected();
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
        rotateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
      }
    }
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
        onCharacterReady: (ok) => {
          setCharState(ok ? "ready" : "fallback");
          if (!ok) setNotice("原项目模型这次没加载成功，先由替身造型陪你玩，刷新一下通常就好。");
        },
        onStateChange: (s) => setCompanion(s),
        onRoomRequest: (r) => setRoom(r),
        onSelect: (uid) => setSelectedUid(uid),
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
        (Object.keys(w.layouts) as RoomId[]).forEach((r) => handle?.setLayout(r, w.layouts[r]));
        handle.setPet(w.pet.kind, w.pet.mode);
        handle.setRoom(roomRef.current);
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
    (Object.keys(world.layouts) as RoomId[]).forEach((r) => handle.setLayout(r, world.layouts[r]));
    handle.setPet(world.pet.kind, world.pet.mode);
    handle.setRoom(roomRef.current);
  }, [world]);

  /* keep the scene's pet + stat hints in sync with the server world */
  useEffect(() => {
    if (!world) return;
    sceneRef.current?.setPet(world.pet.kind, world.pet.mode);
    sceneRef.current?.setStatsHint(
      world.stats.satiety < 30 ? "hungry" : world.stats.energy < 25 ? "tired" : null,
    );
  }, [world]);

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
    const uid = sceneRef.current?.addItem(type);
    if (uid) {
      setDraft((d) => (d ? [...d, { uid, type, x: 0.4, z: 1.6, rot: 0 }] : d));
    }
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
  const selectedItem = draft?.find((i) => i.uid === selectedUid) ?? null;
  const catalogShown = CATALOG.filter(
    (c) =>
      (category === "全部" || c.category === category) &&
      (search.trim() === "" || c.name.includes(search.trim())),
  );
  const bubbleText = companion === "sleep" ? "Z z z …" : bubble?.text;

  return (
    <div className="bg-[#10131f] text-[#f3e7d3]">
      <OneScreen maxWidth="100%">
        <OneScreen.Fill className="relative overflow-hidden">
          <canvas ref={canvasRef} className="block h-full w-full touch-none" aria-label="傻妞的世界 3D 场景" />

          {/* loading / error states */}
          {(worldQ.isPending || charState === "loading") && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#10131f]">
              <p className="font-display text-lg text-[#cdbfa5]">正在打开小世界的大门……</p>
              {charState === "loading" && !worldQ.isPending && (
                <p className="text-xs text-[#8b93ad]">傻妞正在赶来（原项目模型加载中）</p>
              )}
            </div>
          )}
          {worldQ.isError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#10131f] px-6 text-center">
              <p className="text-[#cdbfa5]">小世界没能打开，网络好像打了个盹。</p>
              <button type="button" className={`${BTN} bg-[#3a6fd8] text-white`} onClick={() => worldQ.refetch()}>
                再试一次
              </button>
            </div>
          )}
          {sceneError && (
            <div className="absolute inset-x-3 top-3 z-30 rounded-xl border border-red-300/30 bg-[#2e1414]/90 px-3 py-2 text-xs text-red-100">
              场景出了点问题：{sceneError}
            </div>
          )}

          {/* stats plate */}
          {stats && (
            <div className={`absolute left-3 top-3 z-20 px-3 py-2.5 ${PLATE}`}>
              <p className="font-display text-base leading-tight text-[#ffe9bb]">傻妞</p>
              <div className="mt-1.5 flex flex-col gap-1">
                <StatBar icon={<Smile size={13} />} label="心情" value={stats.mood} color="#f2789f" />
                <StatBar icon={<Drumstick size={13} />} label="饱食" value={stats.satiety} color="#ffb45e" />
                <StatBar icon={<BatteryCharging size={13} />} label="精力" value={stats.energy} color="#7fb2f0" />
                <StatBar icon={<Heart size={13} />} label="羁绊" value={stats.bond} color="#e86a8a" />
              </div>
              {pet?.kind && (
                <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[11px] text-[#cdbfa5]">
                  {pet.name} · 饱食 {Math.round(pet.satiety)} · 羁绊 {Math.round(pet.bond)}
                </p>
              )}
            </div>
          )}

          {/* top-right utility buttons */}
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

          {/* zoom */}
          <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-2">
            <button type="button" aria-label="放大" className={`${BTN} ${PLATE} px-2.5`} onClick={() => sceneRef.current?.zoomBy(0.82)}>
              <ZoomIn size={17} />
            </button>
            <button type="button" aria-label="缩小" className={`${BTN} ${PLATE} px-2.5`} onClick={() => sceneRef.current?.zoomBy(1.22)}>
              <ZoomOut size={17} />
            </button>
          </div>

          {/* speech bubble */}
          {bubbleText && companion !== "walk" && (
            <div key={bubble?.key ?? "sleep"} className="bubble-pop pointer-events-none absolute left-1/2 top-[16%] z-20 max-w-[78%] -translate-x-1/2">
              <div className={`px-4 py-2 text-center font-display text-[15px] text-[#ffe9bb] ${PLATE}`}>{bubbleText}</div>
            </div>
          )}

          {/* practice damage floater */}
          {damage && companion === "practice" && (
            <div key={damage.key} className="dmg-float pointer-events-none absolute left-[62%] top-[30%] z-20 font-display text-2xl text-[#ffb45e]" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.6)" }}>
              -{damage.n}
            </div>
          )}

          {notice && (
            <div className="absolute inset-x-3 bottom-3 z-30 flex items-center justify-between gap-2 rounded-xl border border-amber-200/25 bg-[#2e2414]/92 px-3 py-2 text-xs text-amber-100">
              <span>{notice}</span>
              <button type="button" aria-label="关闭提示" className="shrink-0 p-1" onClick={() => setNotice("")}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* ------------------------------ panels ------------------------------ */}
          {panel === "feed" && (
            <Sheet title="喂饭" onClose={() => setPanel(null)}>
              {companion === "sleep" ? (
                <div className="px-1 py-2">
                  <p className="text-sm text-[#cdbfa5]">她睡得正香，先把她叫醒再吃吧。</p>
                  <button type="button" className={`${BTN} mt-3 w-full bg-[#3a6fd8] text-white`} onClick={() => sceneRef.current?.wakeUp()}>
                    <Sun size={16} /> 叫醒她
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {FOODS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={interact.isPending}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition-colors hover:bg-white/10 disabled:opacity-50"
                      onClick={() => feed(f.id)}
                    >
                      <span className="block font-display text-[15px] text-[#ffe9bb]">{f.name}</span>
                      <span className="mt-0.5 block text-[11px] text-[#cdbfa5]">{f.note}</span>
                    </button>
                  ))}
                </div>
              )}
            </Sheet>
          )}

          {panel === "hatch" && (
            <Sheet title="大树下的宝箱" onClose={() => setPanel(null)}>
              <p className="px-1 text-sm text-[#cdbfa5]">宝箱里有两颗蛋，选一颗孵化出来陪傻妞作伴吧。选了就不能换啦。</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={interact.isPending} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left hover:bg-white/10 disabled:opacity-50" onClick={() => hatch("baize")}>
                  <Egg size={20} className="text-[#7fb5a8]" />
                  <span className="mt-1 block font-display text-[15px] text-[#ffe9bb]">白泽蛋</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[#cdbfa5]">通体雪白的小神兽，额间一枚金角，温顺又聪明。</span>
                </button>
                <button type="button" disabled={interact.isPending} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-left hover:bg-white/10 disabled:opacity-50" onClick={() => hatch("fish")}>
                  <Egg size={20} className="text-[#7fb2f0]" />
                  <span className="mt-1 block font-display text-[15px] text-[#ffe9bb]">缸盆小鱼蛋</span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-[#cdbfa5]">住在玻璃缸盆里的小橘鱼，走哪儿跟哪儿。</span>
                </button>
              </div>
            </Sheet>
          )}

          {panel === "pet" && pet && (
            <Sheet title={pet.kind ? pet.name : "宠物"} onClose={() => setPanel(null)}>
              {pet.kind ? (
                <div className="px-1">
                  <div className="flex flex-col gap-1">
                    <StatBar icon={<Drumstick size={13} />} label="饱食" value={pet.satiety} color="#ffb45e" />
                    <StatBar icon={<Heart size={13} />} label="羁绊" value={pet.bond} color="#e86a8a" />
                  </div>
                  <p className="mt-2 text-xs text-[#cdbfa5]">
                    现在的状态：{pet.mode === "follow" ? "跟在傻妞身后散步" : "留在家里待命看家"}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={interact.isPending} className={`${BTN} flex-1 bg-[#3a6fd8] text-white`} onClick={() => interact.mutate({ kind: "petFeed" })}>
                      <Drumstick size={16} /> 喂它吃
                    </button>
                    <button
                      type="button"
                      disabled={interact.isPending}
                      className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                      onClick={() => interact.mutate({ kind: "petMode", mode: pet.mode === "follow" ? "stay" : "follow" })}
                    >
                      <PawPrint size={16} /> {pet.mode === "follow" ? "改为在家待命" : "改为跟随"}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="px-1 text-sm text-[#cdbfa5]">院子大树下有个宝箱，去打开它，就能孵一只宠物出来。</p>
              )}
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
                      <span className="mt-0.5 block text-[11px] tabular-nums text-[#8b93ad]">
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
                <p>
                  这个小世界按开源项目 <span className="text-[#ffe9bb]">poxiao-12138/dafeiyu-room</span>（作者：破晓手记）实装：
                  一个用 Three.js 做的 2.5D 陪伴与世界搭建游戏——和傻妞住在一起，布置房间，去院子里练招。
                  这里实装了它的家园核心：卧室、客厅、院子、摸头喂饭、睡觉、泳池变鲸鱼、家具布置、院子练招和宠物孵化；
                  家具目录有 24 件、9 个分类，布置时可以搜索、撤销，也可以把布局导出成文件。
                  森林战斗、潮汐小岛、飞行王国不在这个空间里。
                </p>
                <p className="mt-2">
                  <span className="text-[#ffe9bb]">角色与宠物是原项目的真模型</span>：傻妞 Dafeiyu.glb、白泽 baize.glb、缸盆小鱼
                  fish-bowl.glb 均直接取自原仓库（作者以 Hyper3D Rodin 生成、修复），动画也是模型自带的骨骼动画。
                  为照顾手机加载，只做了无损观感的瘦身：裁掉本空间用不上的动画片段、把贴图降到 1024 并转成 WebP
                  （傻妞 25.4MB → 2.3MB，白泽 16.7MB → 1.5MB，缸盆小鱼 22.1MB → 1.5MB），模型本体和用到的动画没有改动。
                  渲染管线也对齐了原项目：ACES 色调映射 + UnrealBloom 辉光（强度 0.24，与原项目相同）。
                </p>
                <p className="mt-2">
                  <span className="text-[#ffe9bb]">部分家具是 Polyfork 的真模型</span>（CC BY 4.0，按需懒加载）：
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
                <p className="mt-3 font-display text-[15px] text-[#ffe9bb]">原项目实装图</p>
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

          {/* editor catalog sheet */}
          {editing && (
            <div className={`absolute inset-x-3 bottom-3 z-20 max-h-[52%] overflow-y-auto p-3 ${PLATE}`}>
              <div className="flex items-center gap-2">
                <p className="font-display text-[15px] text-[#ffe9bb]">布置{ROOM_NAMES[draftRoomRef.current]}</p>
                <span className="flex-1" />
                <button
                  type="button"
                  aria-label="撤销上一步"
                  title="撤销 (Ctrl/⌘+Z)"
                  className="flex min-h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs text-[#cdbfa5] disabled:opacity-40"
                  disabled={undoCount === 0}
                  onClick={undoEdit}
                >
                  <Undo2 size={14} /> 撤销
                </button>
                <button
                  type="button"
                  aria-label="导出布局"
                  title="把当前布局导出为 JSON 文件"
                  className="flex min-h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs text-[#cdbfa5]"
                  onClick={exportLayout}
                >
                  <Download size={14} /> 导出布局
                </button>
              </div>
              <div className="relative mt-2">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8b93ad]" />
                <input
                  type="search"
                  aria-label="搜索家具"
                  placeholder="搜索家具名字…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-white/12 bg-white/5 pl-9 pr-3 text-sm text-[#f3e7d3] placeholder:text-[#8b93ad] focus:border-[#ffb45e]/60 focus:outline-none"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={category === c}
                    className={`min-h-9 rounded-full px-3 text-xs ${category === c ? "bg-[#ffb45e] font-semibold text-[#2e1f08]" : "border border-white/12 bg-white/5 text-[#cdbfa5]"}`}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {catalogShown.length === 0 ? (
                <p className="px-1 py-4 text-sm text-[#cdbfa5]">没有叫这个名字的家具，换个词试试。</p>
              ) : (
                <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {catalogShown.map((c) => {
                    const Icon = TYPE_ICONS[c.type] ?? Package;
                    const thumb = PF_THUMBS[c.type];
                    return (
                      <button
                        key={c.type}
                        type="button"
                        aria-label={`添加${c.name}`}
                        className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1 py-2.5 text-xs text-[#f3e7d3] transition-colors hover:bg-white/12"
                        onClick={() => addItem(c.type)}
                      >
                        {thumb ? (
                          <img src={thumb} alt="" className="h-10 w-10 rounded-md bg-[#e8e2d4] object-contain" />
                        ) : (
                          <Icon size={20} className="text-[#ffb45e]" />
                        )}
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-2 text-[11px] leading-relaxed text-[#8b93ad]">
                点家具添加 · 点选后拖动 · 滚轮旋转选中家具 15° · R 旋转 · Delete 删除 · Ctrl/⌘+Z 撤销
              </p>
              {selectedItem && (
                <p className="mt-1 text-[11px] text-[#cdbfa5]">
                  已选中：{CATALOG_BY_TYPE[selectedItem.type]?.name ?? selectedItem.type}（{selectedItem.x.toFixed(1)}, {selectedItem.z.toFixed(1)}）· 朝向 {selectedItem.rot}°
                </p>
              )}
            </div>
          )}
        </OneScreen.Fill>

        {/* ------------------------------ bottom bar ------------------------------ */}
        <div className="border-t border-white/10 bg-[#0d1019] px-3 pb-3 pt-2">
          {editing ? (
            <div className="flex items-center gap-2">
              <button type="button" className={`${BTN} border border-white/15 bg-white/5`} onClick={rotateSelected} disabled={!selectedUid}>
                <RotateCw size={16} /> 旋转
              </button>
              <button type="button" className={`${BTN} border border-white/15 bg-white/5 text-red-200`} onClick={deleteSelected} disabled={!selectedUid}>
                <Trash2 size={16} /> 删除
              </button>
              <button type="button" className={`${BTN} border border-white/15 bg-white/5`} onClick={undoEdit} disabled={undoCount === 0}>
                <Undo2 size={16} /> 撤销
              </button>
              <span className="flex-1" />
              <button type="button" className={`${BTN} border border-white/15 bg-white/5`} onClick={cancelEditing}>
                <X size={16} /> 取消
              </button>
              <button type="button" className={`${BTN} bg-[#3a6fd8] font-semibold text-white`} disabled={saveLayoutMut.isPending} onClick={saveEditing}>
                <Check size={16} /> 保存布置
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
                      className={`min-h-9 rounded-lg px-3.5 text-sm ${room === r ? "bg-[#ffb45e] font-semibold text-[#2e1f08]" : "text-[#cdbfa5]"}`}
                      onClick={() => setRoom(r)}
                    >
                      {ROOM_NAMES[r]}
                    </button>
                  ))}
                </div>
                <span className="flex-1" />
                <p className="hidden text-[11px] text-[#8b93ad] sm:block">点她摸头 · 按住拖动她换位置 · 点床睡觉 · 院子有泳池、木桩和宝箱</p>
              </div>
              <div className="mt-2 flex gap-2">
                <button type="button" className={`${BTN} flex-1 bg-[#3a6fd8] text-white`} onClick={() => setPanel(panel === "feed" ? null : "feed")}>
                  <UtensilsCrossed size={16} /> 喂饭
                </button>
                <button type="button" className={`${BTN} flex-1 border border-white/15 bg-white/5`} onClick={toggleSleep}>
                  {companion === "sleep" ? <Sun size={16} /> : <MoonStar size={16} />}
                  {companion === "sleep" ? "叫醒她" : "哄她睡"}
                </button>
                <button
                  type="button"
                  className={`${BTN} flex-1 border border-white/15 bg-white/5`}
                  disabled={room === "yard"}
                  title={room === "yard" ? "院子的陈设是固定的" : undefined}
                  onClick={startEditing}
                >
                  <Armchair size={16} /> 布置房间
                </button>
                <button type="button" className={`${BTN} flex-1 border border-white/15 bg-white/5`} onClick={() => setPanel(panel === "pet" ? null : "pet")}>
                  <PawPrint size={16} /> 宠物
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
        <p className="font-display text-base text-[#ffe9bb]">{title}</p>
        <button type="button" aria-label={`关闭${title}`} className="rounded-lg p-1.5 text-[#cdbfa5] hover:bg-white/10" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}
