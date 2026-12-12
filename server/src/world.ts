// World model for 傻妞的小世界: the JSON document stored in world_state,
// its defaults (the starting home, matching the original project's
// screenshots), and the stat-decay rules. The client imports these types
// type-only; the values never leave the server except through actions.

export type RoomId = "bedroom" | "living" | "kitchen" | "yard";

export interface PlacedItem {
  uid: string;
  type: string;
  x: number;
  z: number;
  rot: number; // degrees, multiple of 45
}

export interface Stats {
  mood: number; // 0..100
  satiety: number; // 0..100
  energy: number; // 0..100
  bond: number; // 0..100
  updatedAt: number; // epoch ms of last stat write
  sleepingSince: number | null; // epoch ms when she fell asleep
}

export type PetKind = "baize" | "fish";
export type PetStage = "juvenile" | "youth" | "adult" | "mythic";

export interface PetState {
  kind: PetKind | null;
  name: string;
  mode: "follow" | "stay";
  satiety: number; // 0..100
  bond: number; // 0..100
  hatchedAt: number | null;
  // Growth system: level/stage are derived from totalExp (kept in sync
  // by awardPetExp / normalizeWorld), exp is progress inside the level.
  level: number;
  exp: number;
  expToNext: number;
  totalExp: number;
  stage: PetStage;
  careStreak: number; // consecutive Shanghai days with some pet care
  lastCareDate: string | null; // Shanghai YYYY-MM-DD of last care
  // Where the pet actually is. In follow mode it trails 傻妞 (her room);
  // in stay mode it remains in this room until told to follow again.
  // The viewed room never moves it.
  room: RoomId;
  x: number;
  z: number;
}

/**
 * 大橘 — the big orange tabby Kun asked to keep in the house
 * (2026-12-12). Unlike 白泽 (the follow/stay pet), the cat is an
 * independent household member: it wanders the indoor rooms on its
 * own, naps in its cat bed, sometimes trails 傻妞, and she feeds it
 * when it gets hungry. Satiety/bond/position persist like the pet's.
 */
export interface CatState {
  name: string;
  satiety: number; // 0..100
  bond: number; // 0..100
  adoptedAt: number; // epoch ms it moved in
  lastFedAt: number | null;
  lastPatAt: number | null;
  // Where the cat actually is (indoor rooms only; the viewed room
  // never moves it, same rule as 傻妞 and 白泽).
  room: RoomId;
  x: number;
  z: number;
}

/** Automatic pet feeder stock. The feeder furniture itself lives in a
    room layout (type "petfeeder", kitchen by default); this is its
    shared food stock, dispensed in portions and refilled by 傻妞. */
export interface FeederState {
  stock: number; // 0..capacity
  capacity: number;
  lastDispensedAt: number | null;
  lastRefilledAt: number | null;
  totalDispensed: number;
}

/**
 * Where 傻妞 actually is — deliberately separate from which room the
 * user is currently viewing. Switching the viewed room (bedroom /
 * living / yard tabs) only moves the camera; she stays here until she
 * moves on her own (presence, idle tasks, pet care) or Kun summons her.
 * Persisted so a reload also finds her where she was left.
 */
export interface CharacterState {
  room: RoomId;
  x: number;
  z: number;
  facing: number; // radians
  // Companion activity when last saved (idle/walk/sleep/work/…); sleep
  // and swim are restored as poses, the rest resume via presence/idle.
  activity: string;
  updatedAt: number; // epoch ms of the last location write
}

export type PresenceMode = "idle" | "working" | "making" | "waiting" | "milestone" | "sleeping";

/**
 * The assistant's real-world presence, written by the agent through the
 * setPresence action at the start/end of work. The space polls it and
 * acts it out; once expiresAt passes the world treats her as idle again,
 * so a forgotten "working" never leaves her stuck at the desk.
 */
export interface PresenceState {
  mode: PresenceMode;
  label: string; // short task label, e.g. "整理今天的邮件"
  updatedAt: number; // epoch ms of the last setPresence write
  expiresAt: number; // epoch ms after which the mode falls back to idle
}

/** Bookkeeping for autonomous behaviour (pet care + idle small tasks). */
export interface AutonomyState {
  lastPetCareAt: number | null; // epoch ms she last fed the pet herself
  lastIdleTaskAt: number | null; // epoch ms of the last recorded idle task
  lastIdleTaskId: IdleTaskId | null;
  lastFurnitureAt: number | null; // epoch ms of the last recorded furniture interaction
  lastCookAt: number | null; // epoch ms she last cooked in the kitchen
  lastNoteReadAt: number | null; // epoch ms she last read the message board
  lastSeenAt: number | null; // heartbeat while the space is open (offline-gap detection)
  lastManualPetFeedAt: number | null;
  lastPetPatAt: number | null;
  lastPetAccompanyExpAt: number | null;
  lastWinterEventAt: number | null; // epoch ms of the last recorded winter seasonal moment
}

export type OutfitId = "daily" | "christmas" | "pajama" | "swim";

export interface StickyNote {
  id: string;
  text: string;
  createdAt: number;
  readAt: number | null;
}

export type IdleTaskId = "read" | "tea" | "water" | "playPet" | "playCat" | "yard";

export interface WorldData {
  layouts: Record<RoomId, PlacedItem[]>;
  stats: Stats;
  pet: PetState;
  presence: PresenceState;
  autonomy: AutonomyState;
  character: CharacterState;
  /**
   * Manual on/off overrides for lamps and the TV, keyed by furniture
   * uid. Absent = automatic (lamps follow the time of day). Set when
   * Kun asks her to toggle a lamp / the TV through a furniture tap.
   */
  devices: Record<string, boolean>;
  /** Seasonal Christmas decorations; on by default, user-toggleable. */
  settings: { christmasDecor: boolean; winterTheme: boolean };
  /** Kun's sticky notes on the living-room message board, newest last. */
  notes: StickyNote[];
  /** Chosen outfit; sleeping temporarily overrides it with pajamas. */
  outfit: OutfitId;
  /** Automatic feeder food stock (see FeederState). */
  feeder: FeederState;
  /** 大橘 the orange tabby (see CatState). */
  cat: CatState;
}

/** Below this pet satiety she walks over and feeds the pet herself. */
export const PET_CARE_THRESHOLD = 35;
/** The feeder dispenses a portion before she would need to step in. */
export const FEEDER_THRESHOLD = 42;
export const FEEDER_PORTION_SATIETY = 38;
export const FEEDER_PORTION_STOCK = 5;
export const FEEDER_CAPACITY = 100;
/** She refills the feeder once stock falls to this (about five
    portions — roughly two days of food still in reserve). */
export const FEEDER_REFILL_AT = 25;
/** Pet satiety decay per minute. Deliberately slow (about 5/hour): a
    full feeder portion lasts ~8 hours and a full stock about a week,
    so an overnight absence can never starve the pet again. */
export const PET_SATIETY_DECAY_PER_MIN = 0.08;
/** Minimum gap between two autonomous pet feedings (anti-spam). */
export const PET_CARE_COOLDOWN_MS = 30 * 60 * 1000;
/** Minimum gap between two diary-recorded idle small tasks. */
export const IDLE_TASK_COOLDOWN_MS = 3 * 60 * 1000;

/** Minimum gap between two diary-recorded furniture interactions. */
export const FURNITURE_COOLDOWN_MS = 30 * 1000;

/* ------------------------- winter seasonal moments ------------------------- */

/**
 * While the winter theme is on, the world occasionally produces a small
 * seasonal moment: 白泽 romping in the yard snow, or 傻妞 pausing to
 * watch the snowfall in the warm lamplight. The scene notices them;
 * the server records at most one every WINTER_EVENT_COOLDOWN_MS so the
 * diary stays a diary, not a log. Purely additive flavour — no layout,
 * stat history or pet state depends on it, and with the theme off
 * nothing is ever recorded.
 */
export type WinterEventId = "petSnowPlay" | "snowWatch";
export const WINTER_EVENT_COOLDOWN_MS = 12 * 60 * 1000;

export const WINTER_EVENTS: Record<
  WinterEventId,
  { diary: string[]; mood: number; energy: number; petBond: number; petExp: number }
> = {
  petSnowPlay: {
    diary: [
      "{pet}在院子的雪地里撒起欢来，一头扎进雪堆，只露出个尾巴尖。",
      "雪下大了，{pet}在院子里扑雪玩，扑了个空，自己先愣了一下。",
      "{pet}踩着雪咯吱咯吱地跑，跑累了就趴在雪地上喘气，呼出的气都是白的。",
    ],
    mood: 3, energy: 0, petBond: 2, petExp: 4,
  },
  snowWatch: {
    diary: [
      "傻妞站在窗边看雪，玻璃上结了星星一样的霜花，屋里的灯把她影子映得暖暖的。",
      "雪落得很安静，傻妞捧着手看了一会儿，呵出的气在窗玻璃上开了朵小花。",
      "冬夜里屋子格外暖，傻妞望着窗外的星纹雪花，发了好一会儿呆。",
    ],
    mood: 3, energy: 1, petBond: 0, petExp: 0,
  },
};

/** 大橘: below this satiety 傻妞 walks over and feeds it herself. */
export const CAT_CARE_THRESHOLD = 35;
/** Cat satiety decay per minute (a full belly lasts most of a day). */
export const CAT_SATIETY_DECAY_PER_MIN = 0.06;
export const CAT_FEED_SATIETY = 40;

/** The cat's starting state: curled up in its new cat bed in the
    living room, already feeling at home. */
export function defaultCat(now: number): CatState {
  return {
    name: "大橘",
    satiety: 78,
    bond: 8,
    adoptedAt: now,
    lastFedAt: null,
    lastPatAt: null,
    room: "living",
    x: 3.35,
    z: -0.75,
  };
}

export type FurnitureActionKind =
  | "sit" | "lie" | "work" | "read" | "tea" | "water" | "watch"
  | "organize" | "rummage" | "lampOn" | "lampOff" | "tvOn" | "tvOff"
  | "fridge" | "wash";

/**
 * Diary entries carry a few ways of writing the same moment and one is
 * picked at random each time, so the journal reads like a diary and
 * not like a log template repeating itself.
 */
export function diaryLine(diary: string | string[]): string {
  return Array.isArray(diary)
    ? diary[Math.floor(Math.random() * diary.length)]!
    : diary;
}

/** Diary line + small stat effects when Kun taps furniture and she uses it. */
export const FURNITURE_ACTIONS: Record<
  FurnitureActionKind,
  { diary: string | string[]; mood: number; satiety: number; energy: number; bond: number }
> = {
  sit: { diary: ["傻妞找了个舒服的位置坐下，晃着脚发了会儿呆。", "傻妞坐下来歇了歇，望着窗外放空了一小会儿。"], mood: 3, satiety: 0, energy: 2, bond: 0 },
  lie: { diary: ["傻妞躺下来伸了个大大的懒腰，舒服得眯起眼睛。", "傻妞往后一躺，四肢摊开，赖着不想起来。"], mood: 4, satiety: 0, energy: 5, bond: 0 },
  work: { diary: ["傻妞坐到电脑桌前，认真忙了一小会儿。", "傻妞在电脑桌前敲敲打打，忙完还伸了个懒腰。"], mood: 1, satiety: 0, energy: -2, bond: 1 },
  read: { diary: ["傻妞从书架上挑了本书，靠在旁边慢慢翻看。", "傻妞抽了本书窝着看，看到有意思的地方还笑出声。"], mood: 3, satiety: 0, energy: 1, bond: 0 },
  tea: { diary: ["傻妞在桌边坐下，捧着热茶小口小口地喝。", "傻妞泡了杯热茶，吹了吹热气，慢慢喝完。"], mood: 4, satiety: 3, energy: 1, bond: 0 },
  water: { diary: ["傻妞提着小水壶，给盆栽浇了水，叶子都亮起来了。", "傻妞挨个给盆栽浇了水，还顺手擦了擦叶子上的灰。"], mood: 2, satiety: 0, energy: -1, bond: 1 },
  watch: { diary: ["傻妞打开电视，抱着膝盖看得津津有味。", "傻妞窝着看了会儿电视，跟着剧情一会儿笑一会儿叹气。"], mood: 5, satiety: 0, energy: 2, bond: 0 },
  organize: { diary: ["傻妞打开衣柜，把衣服一件件叠得整整齐齐。", "傻妞心血来潮整理了衣柜，叠完还满意地点点头。"], mood: 2, satiety: 0, energy: -1, bond: 1 },
  rummage: { diary: ["傻妞在收纳箱里翻了翻，像在找什么小宝贝。", "傻妞蹲在收纳箱前翻了半天，翻出几件早就忘了的小东西。"], mood: 3, satiety: 0, energy: 0, bond: 0 },
  lampOn: { diary: ["傻妞把灯打开，屋子里一下子暖和起来。", "天暗下来，傻妞顺手把灯打开了。"], mood: 1, satiety: 0, energy: 0, bond: 0 },
  lampOff: { diary: ["傻妞把灯关掉，屋子里安静下来。", "傻妞关了灯，只留一点窗外的光。"], mood: 1, satiety: 0, energy: 1, bond: 0 },
  tvOn: { diary: ["傻妞打开了电视，屏幕亮了起来。", "傻妞按开电视，调到一个热闹的频道。"], mood: 2, satiety: 0, energy: 0, bond: 0 },
  tvOff: { diary: ["傻妞关掉电视，伸了个懒腰。", "傻妞关掉电视，揉了揉眼睛。"], mood: 1, satiety: 0, energy: 1, bond: 0 },
  fridge: { diary: ["傻妞打开冰箱看了看，凉气扑出来，她把食材摆得整整齐齐。", "傻妞开冰箱门站了一会儿，像在盘算下一顿吃什么。"], mood: 2, satiety: 0, energy: 0, bond: 0 },
  wash: { diary: ["傻妞在水槽边洗了洗手和杯子，水声哗啦啦的。", "傻妞把用过的杯子洗干净，倒扣在架子上晾着。"], mood: 2, satiety: 0, energy: -1, bond: 1 },
};

export type DishId = "riceball" | "cake" | "tea" | "gingerbread";
export const DISHES: Record<DishId, { name: string; satiety: number; mood: number; energy: number }> = {
  riceball: { name: "海苔饭团", satiety: 30, mood: 5, energy: 6 },
  cake: { name: "草莓蛋糕", satiety: 24, mood: 12, energy: 2 },
  tea: { name: "热茶", satiety: 8, mood: 6, energy: 5 },
  gingerbread: { name: "姜饼", satiety: 20, mood: 11, energy: 3 },
};
export const OUTFIT_NAMES: Record<OutfitId, string> = {
  daily: "日常女仆装",
  christmas: "圣诞装",
  pajama: "睡衣",
  swim: "夏日清凉装",
};

/** Diary line + small stat effects for each autonomous idle task. */
export const IDLE_TASKS: Record<
  IdleTaskId,
  { diary: string | string[]; mood: number; energy: number; bond: number; petBond: number }
> = {
  read: { diary: ["傻妞自己挑了本书，靠在书架边慢慢翻看。", "没什么事，傻妞翻开一本书慢慢看，脚尖一点一点的。", "傻妞把上次没看完的书接着看下去，书签还夹在那一页。"], mood: 3, energy: 1, bond: 0, petBond: 0 },
  tea: { diary: ["傻妞给自己泡了杯热茶，捧着杯子发了会儿呆。", "傻妞泡了杯茶，站在窗边喝，顺便看看外面的天。", "水烧开了，傻妞给自己沏了杯茶，屋子里飘着淡淡的茶香。"], mood: 4, energy: 2, bond: 0, petBond: 0 },
  water: { diary: ["傻妞提着小水壶，把家里的盆栽都浇了一遍。", "傻妞挨个摸了摸盆栽的土，干的就浇上水。", "浇花的时候有片叶子蹭到傻妞的脸，她笑着躲了一下。"], mood: 2, energy: -1, bond: 1, petBond: 0 },
  playPet: { diary: ["傻妞蹲下来逗宠物玩了一会儿，笑得眼睛弯弯的。", "傻妞拿小玩具逗宠物，两个在地上滚成一团。", "宠物咬着玩具不撒口，傻妞跟它拔河，输了还不服气。"], mood: 5, energy: -1, bond: 1, petBond: 2 },
  playCat: { diary: ["傻妞蹲下来摸了摸大橘的下巴，大橘舒服得呼噜呼噜，尾巴尖轻轻晃。", "大橘难得赏脸，让傻妞挠了半天下巴，最后翻出肚皮。", "傻妞学猫叫逗大橘，大橘抬头看了她一眼，又把头埋回爪子里。"], mood: 5, energy: -1, bond: 1, petBond: 0 },
  yard: { diary: ["傻妞去院子里活动了活动，伸了个大大的懒腰。", "傻妞去院子里转了一圈，深呼吸了几下，风把头发吹得乱乱的。", "傻妞在院子里站了一会儿，看云慢慢飘过去。"], mood: 4, energy: 2, bond: 0, petBond: 0 },
};

export const FOODS: Record<
  string,
  { name: string; satiety: number; mood: number; energy: number }
> = {
  cake: { name: "草莓蛋糕", satiety: 22, mood: 10, energy: 2 },
  taiyaki: { name: "鲷鱼烧", satiety: 18, mood: 6, energy: 2 },
  pudding: { name: "焦糖布丁", satiety: 14, mood: 12, energy: 0 },
  milk: { name: "热牛奶", satiety: 10, mood: 4, energy: 8 },
  driedfish: { name: "小鱼干", satiety: 16, mood: 3, energy: 4 },
  riceball: { name: "海苔饭团", satiety: 26, mood: 2, energy: 6 },
};

export const PET_NAMES: Record<PetKind, string> = {
  baize: "白泽",
  fish: "缸盆小鱼",
};

/* ------------------------- pet growth system ------------------------- */

export const PET_STAGE_NAMES: Record<PetStage, string> = {
  juvenile: "幼年",
  youth: "少年",
  adult: "成年",
  mythic: "神兽",
};

/** Exp needed to go from `level` to `level + 1`. */
export function expNeededForLevel(level: number): number {
  return 30 + Math.max(0, level - 1) * 15;
}

export function petStageForLevel(level: number): PetStage {
  if (level >= 10) return "mythic";
  if (level >= 6) return "adult";
  if (level >= 3) return "youth";
  return "juvenile";
}

export function growthFromTotalExp(totalExp: number): {
  level: number;
  exp: number;
  expToNext: number;
  stage: PetStage;
} {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalExp));
  while (rest >= expNeededForLevel(level)) {
    rest -= expNeededForLevel(level);
    level += 1;
  }
  return { level, exp: rest, expToNext: expNeededForLevel(level), stage: petStageForLevel(level) };
}

function syncPetGrowth(pet: PetState): void {
  const g = growthFromTotalExp(pet.totalExp);
  pet.level = g.level;
  pet.exp = g.exp;
  pet.expToNext = g.expToNext;
  pet.stage = g.stage;
}

/** Shanghai calendar day (YYYY-MM-DD) for the daily care streak.
    Asia/Shanghai is UTC+8 year-round, so plain offset math is exact. */
export function shanghaiDateKey(now: number): string {
  return new Date(now + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Records one act of pet care on the daily streak. Returns bonus exp
 * for the first care of a new day (more for longer streaks).
 */
export function touchPetCareStreak(world: WorldData, now: number): number {
  const pet = world.pet;
  if (!pet.kind) return 0;
  const today = shanghaiDateKey(now);
  if (pet.lastCareDate === today) return 0;
  const yesterday = shanghaiDateKey(now - 24 * 60 * 60 * 1000);
  pet.careStreak = pet.lastCareDate === yesterday ? pet.careStreak + 1 : 1;
  pet.lastCareDate = today;
  return pet.careStreak >= 2 ? Math.min(10, 3 + pet.careStreak) : 0;
}

export interface PetExpResult {
  gained: number;
  leveledUp: boolean;
  stageChanged: boolean;
  level: number;
  stage: PetStage;
  /** Diary-ready milestone line when a level/stage was reached. */
  milestone: string | null;
}

/** Awards growth exp (and the daily-streak bonus when `care` is set). */
export function awardPetExp(
  world: WorldData,
  amount: number,
  now: number,
  opts: { care?: boolean } = {},
): PetExpResult {
  const pet = world.pet;
  const beforeLevel = pet.level;
  const beforeStage = pet.stage;
  let gained = Math.max(0, Math.round(amount));
  if (opts.care) gained += touchPetCareStreak(world, now);
  if (!pet.kind || gained <= 0) {
    return {
      gained: 0,
      leveledUp: false,
      stageChanged: false,
      level: pet.level,
      stage: pet.stage,
      milestone: null,
    };
  }
  pet.totalExp += gained;
  syncPetGrowth(pet);
  const leveledUp = pet.level > beforeLevel;
  const stageChanged = pet.stage !== beforeStage;
  const milestone = stageChanged
    ? `${pet.name}长大啦！进入${PET_STAGE_NAMES[pet.stage]}阶段（Lv.${pet.level}），个头和气势都不一样了。`
    : leveledUp
      ? `${pet.name}升到了 Lv.${pet.level}（${PET_STAGE_NAMES[pet.stage]}），开心得围着傻妞转圈。`
      : null;
  return { gained, leveledUp, stageChanged, level: pet.level, stage: pet.stage, milestone };
}

let uidCounter = 0;
function item(type: string, x: number, z: number, rot = 0): PlacedItem {
  uidCounter += 1;
  return { uid: `seed-${uidCounter}`, type, x, z, rot };
}

export function defaultWorld(now: number): WorldData {
  uidCounter = 0;
  return {
    // Realistic home layout (2026-12-11): furniture grouped by use the
    // way a real home is — bed headboard on the back wall with the
    // nightstand at its head, desk under the bedroom window with the
    // chair tucked in facing it, bookshelf flat on the side wall with
    // a beanbag + floor lamp + side-table reading corner, rug under
    // the bed foot; living room TV flat on the back wall, sofa square
    // opposite it, coffee table centred between them on the rug,
    // armchair angled into the conversation group, lamp beside the
    // sofa, plants flanking the TV, round table as a tea corner by
    // the tatami. Doorways (left wall, z≈3.1) and the paths between
    // groups stay clear; every placement passes collision validation.
    layouts: {
      bedroom: [
        item("bed", -2.2, -3.55, 0),
        item("nightstand", -0.65, -4.55, 0),
        item("roundtable", -2.3, 1.9, 0),
        item("desk", 2.6, -4.55, 0),
        item("chair", 2.6, -3.75, 180),
        item("bookshelf", -4.72, -0.6, 90),
        item("rug", -1.0, -1.2, 90),
        item("floorlamp", -4.55, 1.15, 0),
        item("plantbig", 4.45, -4.45, 0),
        item("plantsmall", 1.15, -4.6, 0),
        item("beanbag", -3.6, 0.9, 0),
        item("plantsmall", 4.6, 3.9, 0),
        // wardrobe against the open right side, doors facing into the room
        item("wardrobe", 4.62, -0.9, -90),
      ],
      living: [
        item("rug", 0.6, -1.5, 0),
        item("sofa", 0.6, -0.2, 180),
        item("coffeetable", 0.6, -1.85, 0),
        item("tvstand", 0.6, -4.7, 0),
        item("armchair", -2.4, -1.2, 135),
        item("bookshelf", -4.72, 0.9, 90),
        item("floorlamp", 2.35, -0.2, 0),
        item("plantsmall", -1.35, -4.6, 0),
        item("plantbig", 2.75, -4.45, 0),
        item("roundtable", 3.6, 1.6, 0),
        // 大橘's cat bed in the sunny right corner, clear of the sofa,
        // floor lamp and tea corner paths
        item("catbed", 3.35, -0.75, 0),
      ],
      // Kitchen (added 2026-12-12): fridge/counter/stove/sink run along
      // the back wall like a real kitchen, dining table + two chairs on
      // a round rug to the right, doorway path on the left kept clear.
      kitchen: [
        item("fridge", -4.35, -4.5, 0),
        item("counter", -2.75, -4.62, 0),
        item("stove", -1.05, -4.6, 0),
        item("sink", 0.25, -4.6, 0),
        item("counter", 1.75, -4.62, 0),
        item("roundrug", 2.75, 0.85, 0),
        item("diningtable", 2.75, 0.85, 0),
        item("chair", 2.75, -0.05, 0),
        item("chair", 2.75, 1.8, 180),
        item("plantsmall", 4.55, -4.45, 0),
        item("storagebox", -4.55, -1.4, 90),
        // automatic pet feeder against the left wall, south of the
        // storage box, bowl facing into the room — clear of the
        // doorway path and the dining group
        item("petfeeder", -4.55, 0.15, 90),
        item("floorlamp", 4.55, 3.15, 0),
      ],
      yard: [],
    },
    stats: { mood: 78, satiety: 72, energy: 84, bond: 12, updatedAt: now, sleepingSince: null },
    pet: {
      kind: null, name: "", mode: "follow", satiety: 80, bond: 0, hatchedAt: null,
      level: 1, exp: 0, expToNext: expNeededForLevel(1), totalExp: 0,
      stage: "juvenile", careStreak: 0, lastCareDate: null,
      room: "bedroom", x: 2.6, z: 2.6,
    },
    presence: { mode: "idle", label: "", updatedAt: now, expiresAt: now },
    autonomy: {
      lastPetCareAt: null, lastIdleTaskAt: null, lastIdleTaskId: null,
      lastFurnitureAt: null, lastCookAt: null, lastNoteReadAt: null,
      lastSeenAt: null, lastManualPetFeedAt: null, lastPetPatAt: null,
      lastPetAccompanyExpAt: null, lastWinterEventAt: null,
    },
    devices: {},
    settings: { christmasDecor: true, winterTheme: false },
    notes: [],
    outfit: "daily",
    feeder: { stock: 80, capacity: FEEDER_CAPACITY, lastDispensedAt: null, lastRefilledAt: null, totalDispensed: 0 },
    cat: defaultCat(now),
    character: { room: "bedroom", x: 0.2, z: 0.9, facing: 0.8, activity: "idle", updatedAt: now },
  };
}

const PRESENCE_MODES: PresenceMode[] = ["idle", "working", "making", "waiting", "milestone", "sleeping"];
const IDLE_TASK_IDS: IdleTaskId[] = ["read", "tea", "water", "playPet", "playCat", "yard"];

const ROOM_IDS: RoomId[] = ["bedroom", "living", "kitchen", "yard"];
const clampCoord = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(-4.6, Math.min(4.6, v)) : fallback;

/**
 * Fills in fields added after a world was first stored (presence,
 * autonomy, character/pet location) without touching anything the user
 * already has: layouts, stats, pet and diary survive exactly as they
 * were. A pre-location save starts her in the bedroom, where the old
 * build always placed her on open. Pure — callers persist only when
 * they write for another reason.
 */
export function normalizeWorld(raw: WorldData, now: number): WorldData {
  const presence = raw.presence;
  const autonomy = raw.autonomy;
  const character = raw.character;
  const pet = raw.pet;
  const layouts = {
    bedroom: Array.isArray(raw.layouts?.bedroom) ? raw.layouts.bedroom : [],
    living: Array.isArray(raw.layouts?.living) ? raw.layouts.living : [],
    // worlds saved before the kitchen existed gain the default kitchen;
    // every existing room layout passes through untouched
    kitchen: Array.isArray(raw.layouts?.kitchen)
      ? raw.layouts.kitchen
      : defaultWorld(now).layouts.kitchen,
    yard: Array.isArray(raw.layouts?.yard) ? raw.layouts.yard : [],
  };
  // Growth fields for a pet saved before the growth system existed are
  // seeded from what it has already lived: bond and age since hatching,
  // so 白泽 starts at a level that reflects its life so far, not zero.
  const seededTotalExp = (() => {
    if (typeof pet?.totalExp === "number" && Number.isFinite(pet.totalExp)) {
      return Math.max(0, Math.floor(pet.totalExp));
    }
    if (!pet?.kind) return 0;
    const ageDays = pet.hatchedAt ? Math.max(0, (now - pet.hatchedAt) / 86400000) : 0;
    return Math.round((pet.bond ?? 0) * 2 + Math.min(30, ageDays) * 12);
  })();
  const growth = growthFromTotalExp(seededTotalExp);
  const feederRaw = raw.feeder;
  return {
    layouts,
    stats: raw.stats,
    pet: {
      ...pet,
      level: growth.level,
      exp: growth.exp,
      expToNext: growth.expToNext,
      totalExp: seededTotalExp,
      stage: growth.stage,
      careStreak: typeof pet?.careStreak === "number" ? Math.max(0, Math.floor(pet.careStreak)) : 0,
      lastCareDate: typeof pet?.lastCareDate === "string" ? pet.lastCareDate : null,
      room: pet && ROOM_IDS.includes(pet.room) ? pet.room : "bedroom",
      x: clampCoord(pet?.x, 2.6),
      z: clampCoord(pet?.z, 2.6),
    },
    character:
      character && ROOM_IDS.includes(character.room)
        ? {
            room: character.room,
            x: clampCoord(character.x, 0.2),
            z: clampCoord(character.z, 0.9),
            facing: typeof character.facing === "number" && Number.isFinite(character.facing) ? character.facing : 0.8,
            activity: typeof character.activity === "string" ? character.activity : "idle",
            updatedAt: typeof character.updatedAt === "number" ? character.updatedAt : now,
          }
        : { room: "bedroom", x: 0.2, z: 0.9, facing: 0.8, activity: "idle", updatedAt: now },
    presence:
      presence && PRESENCE_MODES.includes(presence.mode)
        ? {
            mode: presence.mode,
            label: typeof presence.label === "string" ? presence.label : "",
            updatedAt: typeof presence.updatedAt === "number" ? presence.updatedAt : now,
            expiresAt: typeof presence.expiresAt === "number" ? presence.expiresAt : now,
          }
        : { mode: "idle", label: "", updatedAt: now, expiresAt: now },
    autonomy: {
      lastPetCareAt: typeof autonomy?.lastPetCareAt === "number" ? autonomy.lastPetCareAt : null,
      lastIdleTaskAt: typeof autonomy?.lastIdleTaskAt === "number" ? autonomy.lastIdleTaskAt : null,
      lastIdleTaskId:
        autonomy?.lastIdleTaskId && IDLE_TASK_IDS.includes(autonomy.lastIdleTaskId)
          ? autonomy.lastIdleTaskId
          : null,
      lastFurnitureAt: typeof autonomy?.lastFurnitureAt === "number" ? autonomy.lastFurnitureAt : null,
      lastCookAt: typeof autonomy?.lastCookAt === "number" ? autonomy.lastCookAt : null,
      lastNoteReadAt: typeof autonomy?.lastNoteReadAt === "number" ? autonomy.lastNoteReadAt : null,
      lastSeenAt: typeof autonomy?.lastSeenAt === "number" ? autonomy.lastSeenAt : null,
      lastManualPetFeedAt: typeof autonomy?.lastManualPetFeedAt === "number" ? autonomy.lastManualPetFeedAt : null,
      lastPetPatAt: typeof autonomy?.lastPetPatAt === "number" ? autonomy.lastPetPatAt : null,
      lastPetAccompanyExpAt:
        typeof autonomy?.lastPetAccompanyExpAt === "number" ? autonomy.lastPetAccompanyExpAt : null,
      lastWinterEventAt:
        typeof autonomy?.lastWinterEventAt === "number" ? autonomy.lastWinterEventAt : null,
    },
    feeder: {
      stock:
        typeof feederRaw?.stock === "number" && Number.isFinite(feederRaw.stock)
          ? Math.max(0, Math.min(FEEDER_CAPACITY, feederRaw.stock))
          : 80,
      capacity: FEEDER_CAPACITY,
      lastDispensedAt: typeof feederRaw?.lastDispensedAt === "number" ? feederRaw.lastDispensedAt : null,
      lastRefilledAt: typeof feederRaw?.lastRefilledAt === "number" ? feederRaw.lastRefilledAt : null,
      totalDispensed:
        typeof feederRaw?.totalDispensed === "number" ? Math.max(0, Math.floor(feederRaw.totalDispensed)) : 0,
    },
    devices:
      raw.devices && typeof raw.devices === "object"
        ? Object.fromEntries(
            Object.entries(raw.devices).filter(([, v]) => typeof v === "boolean"),
          )
        : {},
    settings: {
      christmasDecor:
        typeof raw.settings?.christmasDecor === "boolean" ? raw.settings.christmasDecor : true,
      // the winter theme starts off for every existing save: turning it
      // on is always Kun's explicit choice, never a default change
      winterTheme:
        typeof raw.settings?.winterTheme === "boolean" ? raw.settings.winterTheme : false,
    },
    notes: Array.isArray(raw.notes)
      ? raw.notes
          .filter(
            (n): n is StickyNote =>
              !!n && typeof n.id === "string" && typeof n.text === "string" &&
              typeof n.createdAt === "number",
          )
          .map((n) => ({ ...n, readAt: typeof n.readAt === "number" ? n.readAt : null }))
          .slice(-30)
      : [],
    outfit: (["daily", "christmas", "pajama", "swim"] as OutfitId[]).includes(raw.outfit)
      ? raw.outfit
      : "daily",
    // worlds saved before 大橘 moved in gain the cat in its living-room
    // bed; an existing cat passes through with only sanity clamps
    cat: (() => {
      const c = raw.cat;
      if (!c || typeof c !== "object") return defaultCat(now);
      const base = defaultCat(now);
      return {
        name: typeof c.name === "string" && c.name ? c.name : base.name,
        satiety:
          typeof c.satiety === "number" && Number.isFinite(c.satiety)
            ? Math.max(0, Math.min(100, c.satiety))
            : base.satiety,
        bond:
          typeof c.bond === "number" && Number.isFinite(c.bond)
            ? Math.max(0, Math.min(100, c.bond))
            : base.bond,
        adoptedAt: typeof c.adoptedAt === "number" && c.adoptedAt > 0 ? c.adoptedAt : now,
        lastFedAt: typeof c.lastFedAt === "number" ? c.lastFedAt : null,
        lastPatAt: typeof c.lastPatAt === "number" ? c.lastPatAt : null,
        room: ROOM_IDS.includes(c.room) && c.room !== "yard" ? c.room : "living",
        x: clampCoord(c.x, base.x),
        z: clampCoord(c.z, base.z),
      };
    })(),
  };
}

/** The presence as the world should act on it right now (expiry → idle). */
export function effectivePresence(world: WorldData, now: number): PresenceState {
  const p = world.presence;
  if (p.mode !== "idle" && p.expiresAt <= now) {
    return { mode: "idle", label: "", updatedAt: p.updatedAt, expiresAt: p.expiresAt };
  }
  return p;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

export interface ElapsedResult {
  world: WorldData;
  /** True when the caller should persist `world` (offline catch-up or
      a critical-satiety rescue happened). */
  shouldPersist: boolean;
  /** At most one diary line summarising offline pet care / level-up. */
  event: string | null;
  offline: boolean;
  feederDispensed: number;
  feederRefills: number;
  manualFeedings: number;
  catFeedings: number;
}

/**
 * Applies elapsed-time decay to a copy of the world.
 *
 * The pet can never starve again: when the space was closed (no
 * heartbeat for 15+ minutes) — or satiety is already critical — the
 * elapsed time is simulated step by step. Whenever satiety falls to
 * the feeder threshold the automatic feeder dispenses a portion
 * (傻妞 refills its stock before it runs low); without a feeder she
 * feeds the pet herself. This runs regardless of her presence mode
 * (working / making / waiting / sleeping): the feeder does not care
 * whether she is at her desk or asleep, and neither does this.
 * While the space is open, plain decay is returned and the scene
 * performs the feeding visibly instead.
 */
export function applyElapsed(world: WorldData, now: number): ElapsedResult {
  const minutes = Math.max(0, (now - world.stats.updatedAt) / 60000);
  const s = { ...world.stats };
  if (minutes >= 0.05) {
    if (s.sleepingSince != null) {
      s.energy = clamp(s.energy + minutes * 1.6);
      s.satiety = clamp(s.satiety - minutes * 0.08);
      s.mood = clamp(s.mood + minutes * 0.05);
    } else {
      s.satiety = clamp(s.satiety - minutes * 0.45);
      s.energy = clamp(s.energy - minutes * 0.3);
      // Mood drifts toward contentment, faster down when hungry or tired.
      const target = s.satiety < 25 || s.energy < 20 ? 30 : 62;
      s.mood = clamp(s.mood + Math.sign(target - s.mood) * Math.min(Math.abs(target - s.mood), minutes * 0.12));
    }
  }
  const result: WorldData = {
    layouts: world.layouts,
    stats: s,
    pet: { ...world.pet },
    presence: world.presence,
    autonomy: { ...world.autonomy },
    character: world.character,
    devices: world.devices ?? {},
    settings: world.settings ?? { christmasDecor: true, winterTheme: false },
    notes: world.notes ?? [],
    outfit: world.outfit ?? "daily",
    feeder: { ...(world.feeder ?? { stock: 80, capacity: FEEDER_CAPACITY, lastDispensedAt: null, lastRefilledAt: null, totalDispensed: 0 }) },
    cat: { ...(world.cat ?? defaultCat(now)) },
  };
  const pet = result.pet;
  const lastSeen = world.autonomy?.lastSeenAt ?? world.stats.updatedAt;
  const offline = now - lastSeen >= 15 * 60 * 1000;
  const rescue = !!pet.kind && pet.satiety <= 25;
  let feederDispensed = 0;
  let feederRefills = 0;
  let manualFeedings = 0;
  let milestone: string | null = null;

  if (pet.kind && (offline || rescue)) {
    const hasFeeder = (Object.values(world.layouts) as PlacedItem[][]).some((items) =>
      items.some((i) => i.type === "petfeeder"),
    );
    let remaining = minutes;
    let simTime = world.stats.updatedAt;
    // Event-stepped simulation: jump straight to each threshold
    // crossing. A portion lasts ~8h, so even years of absence are
    // only a few thousand iterations.
    for (let guard = 0; guard < 60000; guard++) {
      if (pet.satiety <= FEEDER_THRESHOLD) {
        if (hasFeeder) {
          if (result.feeder.stock <= FEEDER_REFILL_AT) {
            result.feeder.stock = result.feeder.capacity;
            result.feeder.lastRefilledAt = simTime;
            feederRefills += 1;
            const r = awardPetExp(result, 2, simTime, { care: true });
            if (r.milestone) milestone = r.milestone;
          }
          result.feeder.stock = Math.max(0, result.feeder.stock - FEEDER_PORTION_STOCK);
          result.feeder.totalDispensed += 1;
          result.feeder.lastDispensedAt = simTime;
          feederDispensed += 1;
          pet.satiety = clamp(pet.satiety + FEEDER_PORTION_SATIETY);
          pet.bond = clamp(pet.bond + 0.5);
          const r = awardPetExp(result, 4, simTime, { care: true });
          if (r.milestone) milestone = r.milestone;
        } else {
          manualFeedings += 1;
          result.autonomy.lastPetCareAt = simTime;
          pet.satiety = clamp(pet.satiety + 42);
          pet.bond = clamp(pet.bond + 1);
          const r = awardPetExp(result, 10, simTime, { care: true });
          if (r.milestone) milestone = r.milestone;
        }
        continue;
      }
      if (remaining <= 0) break;
      const minsToThreshold = (pet.satiety - FEEDER_THRESHOLD) / PET_SATIETY_DECAY_PER_MIN;
      const step = Math.min(remaining, minsToThreshold);
      pet.satiety = clamp(pet.satiety - step * PET_SATIETY_DECAY_PER_MIN);
      remaining -= step;
      simTime += step * 60000;
    }
    // Hard floor: whatever the arithmetic above did, a long absence
    // must never present a starving pet.
    if (pet.satiety < 30) pet.satiety = 30;
  } else if (pet.kind) {
    pet.satiety = Math.max(20, clamp(pet.satiety - minutes * PET_SATIETY_DECAY_PER_MIN));
  }

  // 大橘 gets the same never-starve treatment: while the space is
  // closed (or its satiety is already critical) 傻妞 is simulated
  // feeding it whenever it gets hungry, whatever her presence mode.
  const cat = result.cat;
  const catRescue = cat.satiety <= 25;
  let catFeedings = 0;
  if (offline || catRescue) {
    let remaining = minutes;
    for (let guard = 0; guard < 60000; guard++) {
      if (cat.satiety <= CAT_CARE_THRESHOLD + 7) {
        catFeedings += 1;
        cat.satiety = clamp(cat.satiety + CAT_FEED_SATIETY);
        cat.bond = clamp(cat.bond + 0.5);
        cat.lastFedAt = now - remaining * 60000;
        continue;
      }
      if (remaining <= 0) break;
      const minsToThreshold = (cat.satiety - (CAT_CARE_THRESHOLD + 7)) / CAT_SATIETY_DECAY_PER_MIN;
      const step = Math.min(remaining, minsToThreshold);
      cat.satiety = clamp(cat.satiety - step * CAT_SATIETY_DECAY_PER_MIN);
      remaining -= step;
    }
    if (cat.satiety < 30) cat.satiety = 30;
  } else {
    cat.satiety = Math.max(20, clamp(cat.satiety - minutes * CAT_SATIETY_DECAY_PER_MIN));
  }

  const shouldPersist =
    (!!pet.kind && (rescue || (offline && minutes >= 1))) ||
    catRescue ||
    (offline && minutes >= 1 && catFeedings > 0);
  let event: string | null = null;
  const fed = feederDispensed + manualFeedings;
  if (shouldPersist && (fed > 0 || catFeedings > 0) && (minutes >= 120 || fed + catFeedings >= 2 || milestone)) {
    const parts: string[] = [];
    if (feederDispensed > 0) parts.push(`自动喂食器给${pet.name}出了 ${feederDispensed} 份粮`);
    if (manualFeedings > 0) parts.push(`傻妞亲自喂了${pet.name} ${manualFeedings} 次`);
    if (feederRefills > 0) parts.push(`傻妞给喂食器补了 ${feederRefills} 次粮`);
    if (catFeedings > 0) parts.push(`傻妞给大橘添了 ${catFeedings} 次猫粮`);
    const who = [pet.kind ? pet.name : null, "大橘"].filter(Boolean).join("和");
    event = `你不在的时候，${parts.join("，")}，${who}都吃得饱饱的。`;
    if (milestone) event += milestone;
  } else if (shouldPersist && milestone) {
    event = milestone;
  }
  if (shouldPersist) {
    result.stats.updatedAt = now;
    result.autonomy.lastSeenAt = now;
  }
  return { world: result, shouldPersist, event, offline, feederDispensed, feederRefills, manualFeedings, catFeedings };
}

/** Back-compat wrapper: elapsed decay + offline pet care, no diary. */
export function decayed(world: WorldData, now: number): WorldData {
  return applyElapsed(world, now).world;
}
