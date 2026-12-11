// Shared client-side game types and the furniture catalog (mirrors the
// original project's editor: 床 / 电脑桌 / 椅子 / 书架 / 落地灯 / 懒人沙发 /
// 小圆桌 / 大盆栽 / 小盆栽 / 床头柜 / 地毯 / 长沙发, plus yard fixtures).

import type { ApiResponse } from "../api";
import type { api } from "../api";

export type World = ApiResponse<typeof api, "getWorld">;
export type PlacedItem = World["layouts"]["bedroom"][number];
export type RoomId = "bedroom" | "living" | "yard";
export type PetKind = "baize" | "fish";

export interface CatalogEntry {
  type: string;
  name: string;
  category: string;
  /** Footprint radius used for editor clamping / spacing hints. */
  radius: number;
}

export const CATEGORIES = ["全部", "睡眠", "桌椅", "收纳", "休闲", "灯饰", "绿植", "客厅家具", "地毯"] as const;

export const CATALOG: CatalogEntry[] = [
  { type: "bed", name: "床", category: "睡眠", radius: 1.5 },
  { type: "nightstand", name: "床头柜", category: "睡眠", radius: 0.55 },
  { type: "desk", name: "电脑桌", category: "桌椅", radius: 1.0 },
  { type: "chair", name: "椅子", category: "桌椅", radius: 0.5 },
  { type: "roundtable", name: "小圆桌", category: "桌椅", radius: 0.55 },
  { type: "diningtable", name: "餐桌", category: "桌椅", radius: 1.05 },
  { type: "stool", name: "小凳子", category: "桌椅", radius: 0.35 },
  { type: "coffeetable", name: "茶几", category: "桌椅", radius: 0.85 },
  { type: "bookshelf", name: "书架", category: "收纳", radius: 0.75 },
  { type: "wardrobe", name: "衣柜", category: "收纳", radius: 0.95 },
  { type: "storagebox", name: "收纳箱", category: "收纳", radius: 0.5 },
  { type: "beanbag", name: "懒人沙发", category: "休闲", radius: 0.75 },
  { type: "cushion", name: "坐垫", category: "休闲", radius: 0.45 },
  { type: "floorlamp", name: "落地灯", category: "灯饰", radius: 0.35 },
  { type: "desklamp", name: "台灯", category: "灯饰", radius: 0.3 },
  { type: "nightlight", name: "小夜灯", category: "灯饰", radius: 0.25 },
  { type: "plantbig", name: "大盆栽", category: "绿植", radius: 0.5 },
  { type: "plantsmall", name: "小盆栽", category: "绿植", radius: 0.35 },
  { type: "plantstand", name: "花架", category: "绿植", radius: 0.45 },
  { type: "sofa", name: "长沙发", category: "客厅家具", radius: 1.25 },
  { type: "armchair", name: "单人沙发", category: "客厅家具", radius: 0.7 },
  { type: "tvstand", name: "电视柜", category: "客厅家具", radius: 1.3 },
  { type: "rug", name: "地毯", category: "地毯", radius: 1.5 },
  { type: "roundrug", name: "圆地毯", category: "地毯", radius: 1.1 },
];

export const CATALOG_BY_TYPE: Record<string, CatalogEntry> = Object.fromEntries(
  CATALOG.map((c) => [c.type, c]),
);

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
  hungry: ["肚子咕咕叫了……", "有什么吃的吗？"],
  tired: ["眼皮好重……", "想躺一会儿。"],
  pet: ["小家伙，跟紧我哦。", "它好像很喜欢这里。"],
} as const;

export function pick(lines: readonly string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0] ?? "";
}
