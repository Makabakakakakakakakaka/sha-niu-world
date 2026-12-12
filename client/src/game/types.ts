// Shared client-side game types and the furniture catalog (mirrors the
// original project's editor: 床 / 电脑桌 / 椅子 / 书架 / 落地灯 / 懒人沙发 /
// 小圆桌 / 大盆栽 / 小盆栽 / 床头柜 / 地毯 / 长沙发, plus yard fixtures).

import type { ApiResponse } from "../api";
import type { api } from "../api";

export type World = ApiResponse<typeof api, "getWorld">;
export type PlacedItem = World["layouts"]["bedroom"][number];
export type RoomId = "bedroom" | "living" | "kitchen" | "yard";
export type OutfitId = "daily" | "christmas" | "pajama" | "swim";
export type DishId = "riceball" | "cake" | "tea" | "gingerbread";
export interface StickyNote { id: string; text: string; createdAt: number; readAt: number | null }
export type PetKind = "baize" | "fish";
export type PetStage = "juvenile" | "youth" | "adult" | "mythic";
export const PET_STAGE_NAMES: Record<PetStage, string> = {
  juvenile: "幼年",
  youth: "少年",
  adult: "成年",
  mythic: "神兽",
};
export const PET_STAGE_NOTES: Record<PetStage, string> = {
  juvenile: "紧紧跟在傻妞身后，困了就回小窝打盹",
  youth: "精力旺盛，在院子里会追着小球玩",
  adult: "个头长开了，会守在院子里摆出神气的样子",
  mythic: "神兽气场全开，身边偶尔有星光打转",
};

export interface CatalogEntry {
  type: string;
  name: string;
  category: string;
  /** Rough footprint radius, kept for spacing hints. */
  radius: number;
  /**
   * Collision volume: an oriented box on the floor plane (w = local x
   * extent, d = local z extent, h = height), sized to the model that is
   * actually rendered (procedural build or Polyfork GLB). Character/pet
   * pathing, drag-drop and editor placement all test against this box,
   * rotated by the item's rot. Rugs are walkable: no collision at all.
   */
  w: number;
  d: number;
  h: number;
  walkable?: boolean;
}

export const CATEGORIES = ["全部", "睡眠", "桌椅", "收纳", "休闲", "灯饰", "绿植", "客厅家具", "厨房", "地毯"] as const;

export const CATALOG: CatalogEntry[] = [
  { type: "bed", name: "床", category: "睡眠", radius: 1.5, w: 2.0, d: 2.9, h: 1.1 },
  { type: "nightstand", name: "床头柜", category: "睡眠", radius: 0.55, w: 0.9, d: 0.68, h: 1.1 },
  { type: "desk", name: "电脑桌", category: "桌椅", radius: 1.0, w: 1.9, d: 0.85, h: 0.85 },
  { type: "chair", name: "椅子", category: "桌椅", radius: 0.5, w: 0.56, d: 0.52, h: 1.15 },
  { type: "roundtable", name: "小圆桌", category: "桌椅", radius: 0.55, w: 1.1, d: 1.1, h: 0.7 },
  { type: "diningtable", name: "餐桌", category: "桌椅", radius: 1.05, w: 1.65, d: 1.1, h: 0.8 },
  { type: "stool", name: "小凳子", category: "桌椅", radius: 0.35, w: 0.54, d: 0.54, h: 0.55 },
  { type: "coffeetable", name: "茶几", category: "桌椅", radius: 0.85, w: 1.5, d: 0.8, h: 0.5 },
  { type: "bookshelf", name: "书架", category: "收纳", radius: 0.75, w: 1.32, d: 0.44, h: 2.1 },
  { type: "wardrobe", name: "衣柜", category: "收纳", radius: 0.95, w: 1.6, d: 0.66, h: 2.25 },
  { type: "storagebox", name: "收纳箱", category: "收纳", radius: 0.5, w: 0.95, d: 0.7, h: 0.65 },
  { type: "beanbag", name: "懒人沙发", category: "休闲", radius: 0.75, w: 1.24, d: 1.24, h: 0.65 },
  { type: "cushion", name: "坐垫", category: "休闲", radius: 0.45, w: 0.92, d: 0.92, h: 0.16 },
  { type: "catbed", name: "大橘的猫窝", category: "休闲", radius: 0.55, w: 1.0, d: 1.0, h: 0.32 },
  { type: "floorlamp", name: "落地灯", category: "灯饰", radius: 0.35, w: 0.55, d: 0.55, h: 1.9 },
  { type: "desklamp", name: "台灯", category: "灯饰", radius: 0.3, w: 0.26, d: 0.26, h: 0.55 },
  { type: "nightlight", name: "小夜灯", category: "灯饰", radius: 0.25, w: 0.24, d: 0.24, h: 0.26 },
  { type: "plantbig", name: "大盆栽", category: "绿植", radius: 0.5, w: 0.9, d: 0.9, h: 1.6 },
  { type: "plantsmall", name: "小盆栽", category: "绿植", radius: 0.35, w: 0.55, d: 0.55, h: 0.85 },
  { type: "plantstand", name: "花架", category: "绿植", radius: 0.45, w: 0.55, d: 0.55, h: 1.15 },
  { type: "sofa", name: "长沙发", category: "客厅家具", radius: 1.25, w: 2.4, d: 1.0, h: 1.2 },
  { type: "armchair", name: "单人沙发", category: "客厅家具", radius: 0.7, w: 1.05, d: 0.95, h: 1.1 },
  { type: "tvstand", name: "电视柜", category: "客厅家具", radius: 1.3, w: 2.5, d: 0.55, h: 1.65 },
  { type: "counter", name: "橱柜台面", category: "厨房", radius: 0.85, w: 1.7, d: 0.72, h: 0.95 },
  { type: "stove", name: "灶台", category: "厨房", radius: 0.6, w: 1.1, d: 0.78, h: 0.92 },
  { type: "fridge", name: "冰箱", category: "厨房", radius: 0.65, w: 1.0, d: 0.85, h: 2.0 },
  { type: "sink", name: "水槽", category: "厨房", radius: 0.6, w: 1.1, d: 0.78, h: 0.92 },
  { type: "petfeeder", name: "自动喂食器", category: "厨房", radius: 0.45, w: 0.72, d: 0.62, h: 0.95 },
  { type: "rug", name: "地毯", category: "地毯", radius: 1.5, w: 3.1, d: 2.3, h: 0.04, walkable: true },
  { type: "roundrug", name: "圆地毯", category: "地毯", radius: 1.1, w: 2.3, d: 2.3, h: 0.04, walkable: true },
];

export const CATALOG_BY_TYPE: Record<string, CatalogEntry> = Object.fromEntries(
  CATALOG.map((c) => [c.type, c]),
);

/** What 傻妞 can do with a piece of furniture (tap it outside the editor,
    or the 互动 button inside it). The scene walks her to the piece's
    interaction anchor and performs the action; diary/stat effects are
    recorded server-side per action id. */
export type FurnitureActionId =
  | "sleep"
  | "wake"
  | "sit"
  | "lie"
  | "work"
  | "read"
  | "tea"
  | "water"
  | "toggleLamp"
  | "watch"
  | "toggleTv"
  | "organize"
  | "rummage"
  | "swim"
  | "practice"
  | "chest"
  | "cook"
  | "fridge"
  | "wash"
  | "dress"
  | "notes"
  | "readNote"
  | "photos"
  | "feederRefill"
  | "feederEat"
  | "callCat";

export interface FurnitureAction {
  id: FurnitureActionId;
  label: string;
}

export const INTERACTIONS: Record<string, FurnitureAction[]> = {
  bed: [
    { id: "sleep", label: "睡觉" },
    { id: "sit", label: "坐在床边" },
  ],
  nightstand: [{ id: "toggleLamp", label: "开关床头灯" }],
  desk: [{ id: "work", label: "坐下工作" }],
  chair: [{ id: "sit", label: "坐下" }],
  roundtable: [{ id: "tea", label: "喝茶" }],
  diningtable: [{ id: "tea", label: "喝茶" }],
  stool: [{ id: "sit", label: "坐下" }],
  coffeetable: [{ id: "tea", label: "喝茶" }],
  bookshelf: [{ id: "read", label: "看书" }],
  wardrobe: [
    { id: "dress", label: "换装" },
    { id: "organize", label: "整理衣柜" },
  ],
  counter: [{ id: "cook", label: "做饭" }],
  stove: [{ id: "cook", label: "开火做饭" }],
  fridge: [{ id: "fridge", label: "打开冰箱" }],
  sink: [{ id: "wash", label: "洗洗手" }],
  petfeeder: [
    { id: "feederEat", label: "让白泽来吃" },
    { id: "feederRefill", label: "让傻妞补粮" },
  ],
  storagebox: [{ id: "rummage", label: "翻找东西" }],
  beanbag: [
    { id: "sit", label: "窝进去" },
    { id: "lie", label: "躺一会儿" },
  ],
  cushion: [{ id: "sit", label: "坐下" }],
  catbed: [{ id: "callCat", label: "叫大橘回窝" }],
  floorlamp: [{ id: "toggleLamp", label: "开关灯" }],
  desklamp: [{ id: "toggleLamp", label: "开关灯" }],
  nightlight: [{ id: "toggleLamp", label: "开关小夜灯" }],
  plantbig: [{ id: "water", label: "浇水" }],
  plantsmall: [{ id: "water", label: "浇水" }],
  plantstand: [{ id: "water", label: "浇水" }],
  sofa: [
    { id: "sit", label: "坐下" },
    { id: "lie", label: "躺一会儿" },
  ],
  armchair: [{ id: "sit", label: "坐下" }],
  tvstand: [{ id: "watch", label: "看电视" }],
  rug: [{ id: "sit", label: "坐在地毯上" }],
  roundrug: [{ id: "sit", label: "坐在地毯上" }],
};

/** Fixed fixtures get the same tap-menu treatment as furniture. */
export const FIXTURE_INTERACTIONS: Record<string, { name: string; actions: FurnitureAction[] }> = {
  pool: { name: "泳池", actions: [{ id: "swim", label: "下水游泳" }] },
  dummy: { name: "木桩", actions: [{ id: "practice", label: "练招" }] },
  chest: { name: "宝箱", actions: [{ id: "chest", label: "打开宝箱" }] },
  messageboard: {
    name: "留言板",
    actions: [
      { id: "notes", label: "留一张纸条" },
      { id: "readNote", label: "让她看留言" },
    ],
  },
  photowall: { name: "照片墙", actions: [{ id: "photos", label: "一起看照片" }] },
};

export const DISHES: Array<{ id: DishId; name: string; note: string; christmasOnly?: boolean }> = [
  { id: "riceball", name: "海苔饭团", note: "饱食 +30 · 精力 +6" },
  { id: "cake", name: "草莓蛋糕", note: "饱食 +24 · 心情 +12" },
  { id: "tea", name: "热茶", note: "饱食 +8 · 心情 +6 · 精力 +5" },
  { id: "gingerbread", name: "姜饼", note: "圣诞限定 · 饱食 +20 · 心情 +11", christmasOnly: true },
];

export const OUTFITS: Array<{ id: OutfitId; name: string; note: string }> = [
  { id: "daily", name: "日常女仆装", note: "深蓝裙身 + 白围裙，平日里最常穿的" },
  { id: "christmas", name: "圣诞装", note: "红裙身 + 圣诞帽，和圣诞装饰一套" },
  { id: "pajama", name: "睡衣", note: "柔和的粉紫色，睡觉时会自动换上" },
  { id: "swim", name: "夏日清凉装", note: "水蓝配色 + 泳圈，去院子和泳池边穿" },
];

export const FOODS = [
  { id: "cake", name: "草莓蛋糕", note: "饱食 +22 · 心情 +10" },
  { id: "riceball", name: "海苔饭团", note: "饱食 +26 · 精力 +6" },
  { id: "taiyaki", name: "鲷鱼烧", note: "饱食 +18 · 心情 +6" },
  { id: "driedfish", name: "小鱼干", note: "饱食 +16 · 精力 +4" },
  { id: "pudding", name: "焦糖布丁", note: "饱食 +14 · 心情 +12" },
  { id: "milk", name: "热牛奶", note: "饱食 +10 · 精力 +8" },
] as const;

export const ROOM_NAMES: Record<RoomId, string> = {
  bedroom: "卧室",
  living: "客厅",
  kitchen: "厨房",
  yard: "院子",
};

/** Speech lines, picked by situation. Hers, in character — playful, warm. */
export const LINES = {
  pat: ["嘿嘿，好舒服……", "再摸一下嘛，就一下。", "尾巴都要摇出花啦。", "Kun 哥哥的手最暖和了。"],
  feed: ["嗷呜！好吃！", "腮帮子塞满了……幸福。", "这个味道，是家的味道。", "吃饱了才有力气陪你玩。"],
  wake: ["唔……再睡五分钟嘛。", "早上好呀，Kun 哥哥。", "伸个懒腰，新的一天！"],
  sleep: ["晚安，Kun 哥哥……", "被子盖好啦，做个好梦。"],
  swim: ["噗通！变成胖鲸鱼啦！", "水里凉凉的，好舒服。", "看我喷水！"],
  practice: ["嘿！哈！看招！", "这一拳，有进步吧？", "木桩君，对不住啦。"],
  idle: ["今天也要开开心心的。", "窗外的云在慢慢走。", "想吃点心了……就一点点。", "这个家，越来越像样了。", "发会儿呆，充充电。"],
  night: ["好困呀……该睡了。", "星星都出来啦。", "夜里好安静。"],
  winter: ["雪下得真安静。", "窗上结了星星一样的霜花。", "屋里暖暖的，适合发呆。", "呼一口气，窗玻璃上开了朵小花。", "白泽好像很喜欢雪。"],
  hungry: ["肚子咕咕叫了……", "有什么吃的吗？"],
  tired: ["眼皮好重……", "想躺一会儿。"],
  pet: ["小家伙，跟紧我哦。", "它好像很喜欢这里。"],
  cat: ["大橘，过来摸摸下巴。", "呼噜呼噜的，听见没？它可喜欢这个家了。", "大橘又团成一团啦，像个橘子面包。", "白泽和大橘，今天也没有打架，乖。"],
} as const;

export function pick(lines: readonly string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0] ?? "";
}
