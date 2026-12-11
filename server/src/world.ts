// World model for 傻妞的小世界: the JSON document stored in world_state,
// its defaults (the starting home, matching the original project's
// screenshots), and the stat-decay rules. The client imports these types
// type-only; the values never leave the server except through actions.

export type RoomId = "bedroom" | "living" | "yard";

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

export interface PetState {
  kind: PetKind | null;
  name: string;
  mode: "follow" | "stay";
  satiety: number; // 0..100
  bond: number; // 0..100
  hatchedAt: number | null;
}

export interface WorldData {
  layouts: Record<RoomId, PlacedItem[]>;
  stats: Stats;
  pet: PetState;
}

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

let uidCounter = 0;
function item(type: string, x: number, z: number, rot = 0): PlacedItem {
  uidCounter += 1;
  return { uid: `seed-${uidCounter}`, type, x, z, rot };
}

export function defaultWorld(now: number): WorldData {
  uidCounter = 0;
  return {
    layouts: {
      bedroom: [
        item("bed", 1.6, -3.4, 0),
        item("nightstand", -0.5, -4.1, 0),
        item("roundtable", 3.6, -4.0, 0),
        item("desk", 4.1, -1.6, -90),
        item("chair", 3.2, -1.6, -90),
        item("bookshelf", -4.35, -1.6, 90),
        item("rug", 0.1, 0.5, 0),
        item("floorlamp", 3.9, 0.9, 0),
        item("plantbig", 4.25, -0.2, 0),
        item("plantsmall", -4.2, 3.0, 0),
        item("beanbag", 1.3, 3.5, 0),
        item("plantsmall", -1.8, 3.9, 0),
      ],
      living: [
        item("rug", 0.2, 0.4, 0),
        item("sofa", -1.7, 1.9, 135),
        item("coffeetable", 0.5, 0.1, 0),
        item("tvstand", 2.9, -4.25, 0),
        item("armchair", -3.3, -0.7, 45),
        item("bookshelf", -4.35, -2.4, 90),
        item("floorlamp", 1.9, 2.7, 0),
        item("plantsmall", 4.2, -1.1, 0),
        item("plantbig", -4.2, 3.3, 0),
        item("roundtable", -3.9, -4.1, 0),
      ],
      yard: [],
    },
    stats: { mood: 78, satiety: 72, energy: 84, bond: 12, updatedAt: now, sleepingSince: null },
    pet: { kind: null, name: "", mode: "follow", satiety: 80, bond: 0, hatchedAt: null },
  };
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));

/**
 * Applies elapsed-time decay to a copy of the world and returns it. Pure:
 * callers decide whether to persist. Satiety/energy fall slowly (a full
 * point every few minutes of real time); while she sleeps, energy refills
 * instead and satiety barely moves.
 */
export function decayed(world: WorldData, now: number): WorldData {
  const minutes = Math.max(0, (now - world.stats.updatedAt) / 60000);
  if (minutes < 0.05) return world;
  const s = { ...world.stats };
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
  const pet = { ...world.pet };
  if (pet.kind) pet.satiety = clamp(pet.satiety - minutes * 0.25);
  return { layouts: world.layouts, stats: s, pet };
}
