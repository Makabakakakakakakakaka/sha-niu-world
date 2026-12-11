// Actions for 傻妞的小世界. The world is one JSON document in world_state;
// every interaction loads it, applies elapsed-time decay, mutates, saves,
// and appends a diary line to event_log. getWorld seeds the default home
// exactly once (first open) and never rewrites stored rows afterwards.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";
import {
FOODS,
PET_NAMES,
decayed,
defaultWorld,
type RoomId,
type WorldData,
} from "./world";

const placedItemSchema = z.object({
  uid: z.string().min(1).max(64),
  type: z.string().min(1).max(32),
  x: z.number().min(-6).max(6),
  z: z.number().min(-6).max(6),
  rot: z.number().min(-360).max(360),
});

const petSchema = z.object({
  kind: z.enum(["baize", "fish"]).nullable(),
  name: z.string(),
  mode: z.enum(["follow", "stay"]),
  satiety: z.number(),
  bond: z.number(),
  hatchedAt: z.number().nullable(),
});

const worldResponse = z.object({
  layouts: z.object({
    bedroom: z.array(placedItemSchema),
    living: z.array(placedItemSchema),
    yard: z.array(placedItemSchema),
  }),
  stats: z.object({
    mood: z.number(),
    satiety: z.number(),
    energy: z.number(),
    bond: z.number(),
    updatedAt: z.number(),
    sleepingSince: z.number().nullable(),
  }),
  pet: petSchema,
  events: z.array(z.object({ id: z.number(), text: z.string(), createdAt: z.number() })),
});

const okWorldResponse = z.object({ ok: z.literal(true), world: worldResponse });

type WorldResponse = z.infer<typeof worldResponse>;

async function loadWorld(ctx: Ctx): Promise<WorldData> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.worldState).where(eq(schema.worldState.id, 1));
  const row = rows[0];
  if (row) return JSON.parse(row.data) as WorldData;
  const fresh = defaultWorld(Date.now());
  await db.insert(schema.worldState).values({ id: 1, data: JSON.stringify(fresh), updatedAt: Date.now() });
  await db.insert(schema.eventLog).values({ text: "傻妞搬进了小世界，新家布置好了。", createdAt: Date.now() });
  return fresh;
}

async function saveWorld(ctx: Ctx, world: WorldData, event?: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const statements: BatchItem<"sqlite">[] = [
    db
      .update(schema.worldState)
      .set({ data: JSON.stringify(world), updatedAt: now })
      .where(eq(schema.worldState.id, 1)),
  ];
  if (event) {
    statements.push(db.insert(schema.eventLog).values({ text: event, createdAt: now }));
  }
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}

async function toResponse(ctx: Ctx, world: WorldData): Promise<WorldResponse> {
  const db = ctx.db<typeof schema>();
  const events = await db
    .select()
    .from(schema.eventLog)
    .orderBy(desc(schema.eventLog.id))
    .limit(30);
  return {
    layouts: world.layouts,
    stats: world.stats,
    pet: world.pet,
    events: events.map((e) => ({ id: e.id, text: e.text, createdAt: e.createdAt })),
  };
}

export const Actions = {
  getWorld: defineAction({
    description:
      "Loads the whole 傻妞 world: furniture layouts per room, her current stats (with elapsed-time decay applied), pet state, and the recent diary.",
    request: z.object({}),
    response: worldResponse,
    handler: async (ctx): Promise<WorldResponse> => {
      const world = decayed(await loadWorld(ctx), Date.now());
      return toResponse(ctx, world);
    },
  }),

  saveLayout: defineAction({
    description: "Saves the furniture layout of one room after the user finishes arranging it in the editor.",
    request: z.object({
      room: z.enum(["bedroom", "living", "yard"]),
      items: z.array(placedItemSchema).max(60),
    }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const world = decayed(await loadWorld(ctx), Date.now());
      world.layouts[args.room as RoomId] = args.items;
      world.stats.updatedAt = Date.now();
      const roomName = { bedroom: "卧室", living: "客厅", yard: "院子" }[args.room];
      await saveWorld(ctx, world, `重新布置了${roomName}，一共 ${args.items.length} 件家具。`);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  interact: defineAction({
    description:
      "Records one interaction with 傻妞 or her pet (pat, feed, sleep, wake, swim, practice, hatch, pet care) and returns the updated world.",
    request: z.object({
      kind: z.enum(["pat", "feed", "sleep", "wake", "swim", "practice", "hatch", "petFeed", "petMode"]),
      food: z.string().max(32).optional(),
      pet: z.enum(["baize", "fish"]).optional(),
      mode: z.enum(["follow", "stay"]).optional(),
    }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = decayed(await loadWorld(ctx), now);
      const s = world.stats;
      let event: string | undefined;
      switch (args.kind) {
        case "pat": {
          s.mood = Math.min(100, s.mood + 3);
          s.bond = Math.min(100, s.bond + 1);
          event = "摸了摸傻妞的头，她开心地晃了晃尾巴。";
          break;
        }
        case "feed": {
          const food = args.food ? FOODS[args.food] : undefined;
          if (!food) throw new Error("没有这种食物。");
          s.satiety = Math.min(100, s.satiety + food.satiety);
          s.mood = Math.min(100, s.mood + food.mood);
          s.energy = Math.min(100, s.energy + food.energy);
          event = `喂了傻妞一份${food.name}，她吃得腮帮子鼓鼓的。`;
          break;
        }
        case "sleep": {
          if (s.sleepingSince == null) {
            s.sleepingSince = now;
            event = "傻妞爬上床，盖好被子睡着了。";
          }
          break;
        }
        case "wake": {
          if (s.sleepingSince != null) {
            const sleptMin = Math.round((now - s.sleepingSince) / 60000);
            s.sleepingSince = null;
            event = sleptMin >= 1 ? `傻妞睡了 ${sleptMin} 分钟，伸着懒腰醒来了。` : "傻妞被叫醒了，还揉着眼睛。";
          }
          break;
        }
        case "swim": {
          s.mood = Math.min(100, s.mood + 6);
          s.energy = Math.max(0, s.energy - 4);
          s.bond = Math.min(100, s.bond + 1);
          event = "傻妞掉进泳池变成了胖鲸鱼，扑腾了一会儿才上岸。";
          break;
        }
        case "practice": {
          s.energy = Math.max(0, s.energy - 5);
          s.mood = Math.min(100, s.mood + 4);
          s.bond = Math.min(100, s.bond + 1);
          event = "傻妞在院子里对着木桩练了一套招式，木屑飞溅。";
          break;
        }
        case "hatch": {
          if (!args.pet) throw new Error("先选一只宠物蛋。");
          if (world.pet.kind) throw new Error("宝箱已经空了，宠物已经孵出来啦。");
          world.pet = {
            kind: args.pet,
            name: PET_NAMES[args.pet],
            mode: "follow",
            satiety: 85,
            bond: 5,
            hatchedAt: now,
          };
          event = `院子大树下的宝箱打开了，${PET_NAMES[args.pet]}孵化出来，加入了这个家。`;
          break;
        }
        case "petFeed": {
          if (!world.pet.kind) throw new Error("还没有宠物可以喂。");
          world.pet.satiety = Math.min(100, world.pet.satiety + 22);
          world.pet.bond = Math.min(100, world.pet.bond + 3);
          s.bond = Math.min(100, s.bond + 1);
          event = `给${world.pet.name}喂了吃的，它亲昵地蹭了蹭傻妞。`;
          break;
        }
        case "petMode": {
          if (!world.pet.kind) throw new Error("还没有宠物。");
          if (!args.mode) throw new Error("缺少宠物模式。");
          world.pet.mode = args.mode;
          event = args.mode === "follow" ? `${world.pet.name}开始跟在傻妞身后散步。` : `${world.pet.name}留在家里待命，看家护院。`;
          break;
        }
      }
      s.updatedAt = now;
      await saveWorld(ctx, world, event);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),
} satisfies ActionsModule;
