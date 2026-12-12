// Actions for 傻妞的小世界. The world is one JSON document in world_state;
// every interaction loads it, applies elapsed-time decay, mutates, saves,
// and appends a diary line to event_log. getWorld seeds the default home
// exactly once (first open) and never rewrites stored rows afterwards.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { desc, eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";
import {
DISHES,
FOODS,
OUTFIT_NAMES,
FURNITURE_ACTIONS,
FURNITURE_COOLDOWN_MS,
IDLE_TASKS,
IDLE_TASK_COOLDOWN_MS,
PET_CARE_COOLDOWN_MS,
PET_CARE_THRESHOLD,
CAT_CARE_THRESHOLD,
CAT_FEED_SATIETY,
PET_NAMES,
WINTER_EVENTS,
WINTER_EVENT_COOLDOWN_MS,
FEEDER_PORTION_SATIETY,
FEEDER_PORTION_STOCK,
FEEDER_THRESHOLD,
applyElapsed,
awardPetExp,
defaultWorld,
diaryLine,
effectivePresence,
normalizeWorld,
type PresenceMode,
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
  level: z.number(),
  exp: z.number(),
  expToNext: z.number(),
  totalExp: z.number(),
  stage: z.enum(["juvenile", "youth", "adult", "mythic"]),
  careStreak: z.number(),
  lastCareDate: z.string().nullable(),
  room: z.enum(["bedroom", "living", "kitchen", "yard"]),
  x: z.number(),
  z: z.number(),
});

const characterSchema = z.object({
  room: z.enum(["bedroom", "living", "kitchen", "yard"]),
  x: z.number(),
  z: z.number(),
  facing: z.number(),
  activity: z.string(),
  updatedAt: z.number(),
});

const presenceSchema = z.object({
  mode: z.enum(["idle", "working", "making", "waiting", "milestone", "sleeping"]),
  label: z.string(),
  updatedAt: z.number(),
  expiresAt: z.number(),
});

const autonomySchema = z.object({
  lastPetCareAt: z.number().nullable(),
  lastIdleTaskAt: z.number().nullable(),
  lastIdleTaskId: z.enum(["read", "tea", "water", "playPet", "playCat", "yard"]).nullable(),
  lastFurnitureAt: z.number().nullable(),
  lastCookAt: z.number().nullable(),
  lastNoteReadAt: z.number().nullable(),
  lastSeenAt: z.number().nullable(),
  lastManualPetFeedAt: z.number().nullable(),
  lastPetPatAt: z.number().nullable(),
  lastPetAccompanyExpAt: z.number().nullable(),
  lastWinterEventAt: z.number().nullable(),
});

const feederSchema = z.object({
  stock: z.number(),
  capacity: z.number(),
  lastDispensedAt: z.number().nullable(),
  lastRefilledAt: z.number().nullable(),
  totalDispensed: z.number(),
});

const catSchema = z.object({
  name: z.string(),
  satiety: z.number(),
  bond: z.number(),
  adoptedAt: z.number(),
  lastFedAt: z.number().nullable(),
  lastPatAt: z.number().nullable(),
  room: z.enum(["bedroom", "living", "kitchen", "yard"]),
  x: z.number(),
  z: z.number(),
});

const noteSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: z.number(),
  readAt: z.number().nullable(),
});

const worldResponse = z.object({
  layouts: z.object({
    bedroom: z.array(placedItemSchema),
    living: z.array(placedItemSchema),
    kitchen: z.array(placedItemSchema),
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
  presence: presenceSchema,
  autonomy: autonomySchema,
  character: characterSchema,
  devices: z.record(z.string(), z.boolean()),
  settings: z.object({ christmasDecor: z.boolean(), winterTheme: z.boolean() }),
  notes: z.array(noteSchema),
  outfit: z.enum(["daily", "christmas", "pajama", "swim"]),
  feeder: feederSchema,
  cat: catSchema,
  events: z.array(z.object({ id: z.number(), text: z.string(), createdAt: z.number() })),
});

const okWorldResponse = z.object({ ok: z.literal(true), world: worldResponse });
const recordedWorldResponse = z.object({
  ok: z.literal(true),
  recorded: z.boolean(),
  world: worldResponse,
});

type WorldResponse = z.infer<typeof worldResponse>;

async function loadWorld(ctx: Ctx): Promise<WorldData> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.worldState).where(eq(schema.worldState.id, 1));
  const row = rows[0];
  // normalizeWorld only fills in fields added by later versions
  // (presence/autonomy); stored layouts, stats and pet pass through as-is.
  if (row) return normalizeWorld(JSON.parse(row.data) as WorldData, Date.now());
  const fresh = defaultWorld(Date.now());
  await db.insert(schema.worldState).values({ id: 1, data: JSON.stringify(fresh), updatedAt: Date.now() });
  await db.insert(schema.eventLog).values({ text: "傻妞搬进了小世界，新家布置好了。", createdAt: Date.now() });
  return fresh;
}

async function saveWorld(
  ctx: Ctx,
  world: WorldData,
  event?: string | Array<string | null | undefined>,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const now = Date.now();
  const statements: BatchItem<"sqlite">[] = [
    db
      .update(schema.worldState)
      .set({ data: JSON.stringify(world), updatedAt: now })
      .where(eq(schema.worldState.id, 1)),
  ];
  const eventTexts = (Array.isArray(event) ? event : [event]).filter(
    (t): t is string => typeof t === "string" && t.length > 0,
  );
  for (const text of eventTexts) {
    statements.push(db.insert(schema.eventLog).values({ text, createdAt: now }));
  }
  const [first, ...rest] = statements;
  if (first) await db.batch([first, ...rest]);
}

/**
 * Loads the world and applies elapsed time. Offline gaps (and a
 * critical pet satiety) are simulated with feeder/manual pet care and
 * persisted with at most one summary diary line, whatever her
 * presence mode was. While the space is open this is plain decay and
 * the scene feeds the pet visibly; getWorld additionally heartbeats
 * lastSeenAt (at most once a minute) so a later gap reads as offline.
 */
async function loadCaughtUp(ctx: Ctx, now: number, heartbeat = false): Promise<WorldData> {
  const raw = await loadWorld(ctx);
  const result = applyElapsed(raw, now);
  if (result.shouldPersist) {
    await saveWorld(ctx, result.world, result.event ?? undefined);
    if (result.event) ctx.invalidateQueries();
    return result.world;
  }
  if (heartbeat) {
    const lastSeen = raw.autonomy.lastSeenAt ?? 0;
    if (now - lastSeen >= 60 * 1000) {
      const stamped: WorldData = {
        ...raw,
        autonomy: { ...raw.autonomy, lastSeenAt: now },
      };
      await saveWorld(ctx, stamped);
    }
  }
  result.world.autonomy.lastSeenAt = now;
  return result.world;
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
    // expired presence reads back as idle so nobody acts on a stale mode
    presence: effectivePresence(world, Date.now()),
    autonomy: world.autonomy,
    character: world.character,
    devices: world.devices ?? {},
    settings: world.settings ?? { christmasDecor: true, winterTheme: false },
    notes: world.notes ?? [],
    outfit: world.outfit ?? "daily",
    feeder: world.feeder,
    cat: world.cat,
    events: events.map((e) => ({ id: e.id, text: e.text, createdAt: e.createdAt })),
  };
}

export const Actions = {
  getWorld: defineAction({
    description:
      "Loads the whole 傻妞 world: layouts, her stats, pet growth/feeder state and diary, applying offline catch-up pet care (feeder dispensing + refills simulated) so the pet never starves while the space is closed.",
    request: z.object({}),
    response: worldResponse,
    handler: async (ctx): Promise<WorldResponse> => {
      const world = await loadCaughtUp(ctx, Date.now(), true);
      return toResponse(ctx, world);
    },
  }),

  saveCharacterLocation: defineAction({
    description:
      "Persists where 傻妞 actually is (room, position, facing, current activity) plus her pet's room/position, so switching the viewed room or reloading never relocates her; the scene calls this when she crosses rooms, stops, is dragged, summoned, sleeps or wakes.",
    request: z.object({
      room: z.enum(["bedroom", "living", "kitchen", "yard"]),
      x: z.number().min(-4.6).max(4.6),
      z: z.number().min(-4.6).max(4.6),
      facing: z.number().min(-7).max(7),
      activity: z.enum([
        "idle", "walk", "sleep", "swim", "practice",
        "work", "make", "wait", "celebrate", "care", "task", "sit", "lie", "cook", "eat", "dress",
      ]),
      petRoom: z.enum(["bedroom", "living", "kitchen", "yard"]),
      petX: z.number().min(-4.6).max(4.6),
      petZ: z.number().min(-4.6).max(4.6),
      catRoom: z.enum(["bedroom", "living", "kitchen", "yard"]).optional(),
      catX: z.number().min(-4.6).max(4.6).optional(),
      catZ: z.number().min(-4.6).max(4.6).optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<{ ok: true }> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const prevRoom = world.character.room;
      world.character = {
        room: args.room,
        x: args.x,
        z: args.z,
        facing: args.facing,
        activity: args.activity,
        updatedAt: now,
      };
      world.pet.room = args.petRoom;
      world.pet.x = args.petX;
      world.pet.z = args.petZ;
      if (args.catRoom && args.catX != null && args.catZ != null) {
        world.cat.room = args.catRoom;
        world.cat.x = args.catX;
        world.cat.z = args.catZ;
      }
      // Accompanying her between rooms grows the pet (10-minute
      // anti-farm cooldown; only real room crossings count).
      let milestone: string | null = null;
      if (
        world.pet.kind && world.pet.mode === "follow" && prevRoom !== args.room &&
        (world.autonomy.lastPetAccompanyExpAt == null ||
          now - world.autonomy.lastPetAccompanyExpAt >= 10 * 60 * 1000)
      ) {
        world.autonomy.lastPetAccompanyExpAt = now;
        milestone = awardPetExp(world, 2, now).milestone;
      }
      // decay was applied up to now; stamp it so it is not applied twice
      world.stats.updatedAt = now;
      await saveWorld(ctx, world, milestone ?? undefined);
      return { ok: true };
    },
  }),

  setChristmasDecor: defineAction({
    description:
      "Turns the seasonal Christmas decorations (tree, wreaths, stockings, snowman, snow and festive lights in all three rooms) on or off; the choice persists in the world and defaults to on.",
    request: z.object({ enabled: z.boolean() }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const changed = world.settings.christmasDecor !== args.enabled;
      world.settings = { ...world.settings, christmasDecor: args.enabled };
      world.stats.updatedAt = now;
      await saveWorld(
        ctx,
        world,
        changed
          ? args.enabled
            ? "傻妞把圣诞限定装饰都挂了出来，整个家亮晶晶的。"
            : "傻妞把圣诞装饰收了起来，小世界恢复平日的样子。"
          : undefined,
      );
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  setWinterTheme: defineAction({
    description:
      "Turns the winter theme (winter-night warm lighting, star-pattern snowfall and frost, small festive star lanterns and candles in all four rooms) on or off. Purely visual: layouts, stats, pet and diary history are untouched, and turning it off restores the exact previous look. Defaults to off; writes one diary line when it actually changes.",
    request: z.object({ enabled: z.boolean() }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const changed = world.settings.winterTheme !== args.enabled;
      world.settings = { ...world.settings, winterTheme: args.enabled };
      world.stats.updatedAt = now;
      await saveWorld(
        ctx,
        world,
        changed
          ? args.enabled
            ? "冬夜布置好啦：暖灯亮起来，窗上结了星纹霜花，院子里的雪一闪一闪地落。"
            : "傻妞把冬日布置收了起来，家里恢复平日的样子。"
          : undefined,
      );
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  recordWinterEvent: defineAction({
    description:
      "Records one small seasonal moment the scene noticed while the winter theme is on (petSnowPlay: the pet romping in the yard snow; snowWatch: 傻妞 pausing at the window to watch the snowfall). Applies tiny mood/pet effects and a diary line, at most once per cooldown; recorded=false when the theme is off, the pet is absent, or the cooldown has not elapsed.",
    request: z.object({
      kind: z.enum(["petSnowPlay", "snowWatch"]),
    }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      if (!world.settings.winterTheme) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      if (args.kind === "petSnowPlay" && !world.pet.kind) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const last = world.autonomy.lastWinterEventAt;
      if (last != null && now - last < WINTER_EVENT_COOLDOWN_MS) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const def = WINTER_EVENTS[args.kind];
      const s = world.stats;
      const clamp100 = (v: number) => Math.min(100, Math.max(0, v));
      s.mood = clamp100(s.mood + def.mood);
      s.energy = clamp100(s.energy + def.energy);
      let milestone: string | null = null;
      if (world.pet.kind && def.petBond) {
        world.pet.bond = clamp100(world.pet.bond + def.petBond);
      }
      if (world.pet.kind && def.petExp) {
        milestone = awardPetExp(world, def.petExp, now).milestone;
      }
      world.autonomy.lastWinterEventAt = now;
      s.updatedAt = now;
      const line = diaryLine(def.diary).replaceAll("{pet}", world.pet.name || "宠物");
      await saveWorld(ctx, world, [line, milestone]);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  setPresence: defineAction({
    description:
      "Syncs 傻妞's in-world behaviour with the assistant's real state: call with mode working/making/waiting when a task starts (short label = what she is doing), milestone when something is completed, sleeping at night, and idle when free again. The space polls this and acts it out (working = sits at the bedroom desk, making = busy at the desk with floating screens, waiting = paces and checks her phone, idle/expired = wanders and does small tasks). ttlMinutes bounds how long the mode lasts before it falls back to idle on its own.",
    request: z.object({
      mode: z.enum(["idle", "working", "making", "waiting", "milestone", "sleeping"]),
      label: z.string().trim().max(80).optional(),
      ttlMinutes: z.number().int().min(1).max(1440).optional(),
    }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const defaults: Record<PresenceMode, number> = {
        idle: 0,
        working: 30,
        making: 30,
        waiting: 15,
        milestone: 2,
        sleeping: 480,
      };
      const ttl = args.mode === "idle" ? 0 : (args.ttlMinutes ?? defaults[args.mode]);
      const prev = effectivePresence(world, now);
      world.presence = {
        mode: args.mode,
        label: args.mode === "idle" ? "" : (args.label ?? ""),
        updatedAt: now,
        expiresAt: now + ttl * 60000,
      };
      world.stats.updatedAt = now;
      // A milestone is worth one diary line; routine mode flips are not.
      const event =
        args.mode === "milestone" && prev.mode !== "milestone"
          ? args.label
            ? `傻妞完成了「${args.label}」，开心地跳起来比了个耶。`
            : "傻妞完成了一个小目标，开心地跳起来比了个耶。"
          : undefined;
      await saveWorld(ctx, world, event);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  recordIdleTask: defineAction({
    description:
      "Records one autonomous idle small task 傻妞 just did on her own (read/tea/water/playPet/yard): applies its small stat effects and writes a diary line, unless the anti-spam cooldown since the last recorded task has not elapsed (then recorded=false and nothing changes).",
    request: z.object({
      task: z.enum(["read", "tea", "water", "playPet", "playCat", "yard"]),
    }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const last = world.autonomy.lastIdleTaskAt;
      if (last != null && now - last < IDLE_TASK_COOLDOWN_MS) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const def = IDLE_TASKS[args.task];
      const s = world.stats;
      s.mood = Math.min(100, Math.max(0, s.mood + def.mood));
      s.energy = Math.min(100, Math.max(0, s.energy + def.energy));
      s.bond = Math.min(100, s.bond + def.bond);
      if (world.pet.kind && def.petBond) {
        world.pet.bond = Math.min(100, world.pet.bond + def.petBond);
      }
      world.autonomy.lastIdleTaskAt = now;
      world.autonomy.lastIdleTaskId = args.task;
      if (args.task === "playCat") {
        world.cat.bond = Math.min(100, world.cat.bond + 2);
      }
      const milestone =
        args.task === "playPet" && world.pet.kind
          ? awardPetExp(world, 7, now, { care: true }).milestone
          : null;
      s.updatedAt = now;
      await saveWorld(ctx, world, [diaryLine(def.diary), milestone]);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  autoFeedPet: defineAction({
    description:
      "傻妞 feeds her pet by herself after walking over to it (used when the feeder is missing/empty or satiety is critical): applies whenever satiety is below the care threshold — the cooldown only limits exp/diary farming, never the feeding itself, so the pet cannot starve. Restores satiety, awards growth exp and writes a diary line.",
    request: z.object({}),
    response: recordedWorldResponse,
    handler: async (ctx): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const last = world.autonomy.lastPetCareAt;
      const eligible = world.pet.kind != null && world.pet.satiety < PET_CARE_THRESHOLD + 10;
      if (!eligible) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const cooled = last == null || now - last >= PET_CARE_COOLDOWN_MS;
      world.pet.satiety = Math.min(100, world.pet.satiety + 42);
      world.pet.bond = Math.min(100, world.pet.bond + 3);
      world.stats.bond = Math.min(100, world.stats.bond + 1);
      world.stats.mood = Math.min(100, world.stats.mood + 2);
      world.autonomy.lastPetCareAt = now;
      const milestone = awardPetExp(world, cooled ? 10 : 2, now, { care: true }).milestone;
      world.stats.updatedAt = now;
      await saveWorld(ctx, world, [
        cooled ? `${world.pet.name}饿了，傻妞自己走过去喂了它，它吃得尾巴直摇。` : null,
        milestone,
      ]);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  autoFeedCat: defineAction({
    description:
      "傻妞 feeds 大橘 the orange tabby by herself after walking over to it: applies whenever the cat's satiety is below the care threshold (the cooldown only limits diary spam, never the feeding), restores satiety and writes a diary line.",
    request: z.object({}),
    response: recordedWorldResponse,
    handler: async (ctx): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      if (world.cat.satiety >= CAT_CARE_THRESHOLD + 10) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const lastFed = world.cat.lastFedAt;
      const cooled = lastFed == null || now - lastFed >= PET_CARE_COOLDOWN_MS;
      world.cat.satiety = Math.min(100, world.cat.satiety + CAT_FEED_SATIETY);
      world.cat.bond = Math.min(100, world.cat.bond + 2);
      world.stats.mood = Math.min(100, world.stats.mood + 2);
      world.cat.lastFedAt = now;
      world.stats.updatedAt = now;
      await saveWorld(
        ctx,
        world,
        cooled ? "大橘蹲在脚边喵了一声，傻妞给它添了猫粮，它吃得呼噜呼噜。" : undefined,
      );
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  interactFurniture: defineAction({
    description:
      "Records 傻妞 using a piece of furniture Kun tapped (sit/lie/work/read/tea/water/watch/organize/rummage, or toggling a lamp/TV by uid): applies small stat effects and a diary line (30s anti-spam cooldown for the diary), and persists lamp/TV on-off overrides so they survive reloads.",
    request: z.object({
      kind: z.enum([
        "sit", "lie", "work", "read", "tea", "water", "watch",
        "organize", "rummage", "lampOn", "lampOff", "tvOn", "tvOff", "fridge", "wash",
      ]),
      uid: z.string().min(1).max(64).optional(),
    }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      // lamp/TV overrides always persist, cooldown or not
      if (args.uid && (args.kind === "lampOn" || args.kind === "tvOn" || args.kind === "watch")) {
        world.devices = { ...(world.devices ?? {}), [args.uid]: true };
      }
      if (args.uid && (args.kind === "lampOff" || args.kind === "tvOff")) {
        world.devices = { ...(world.devices ?? {}), [args.uid]: false };
      }
      const last = world.autonomy.lastFurnitureAt;
      if (last != null && now - last < FURNITURE_COOLDOWN_MS) {
        world.stats.updatedAt = now;
        await saveWorld(ctx, world);
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const def = FURNITURE_ACTIONS[args.kind];
      const s = world.stats;
      const clamp100 = (v: number) => Math.min(100, Math.max(0, v));
      s.mood = clamp100(s.mood + def.mood);
      s.satiety = clamp100(s.satiety + def.satiety);
      s.energy = clamp100(s.energy + def.energy);
      s.bond = clamp100(s.bond + def.bond);
      world.autonomy.lastFurnitureAt = now;
      s.updatedAt = now;
      await saveWorld(ctx, world, diaryLine(def.diary));
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  saveLayout: defineAction({
    description: "Saves the furniture layout of one room after the user finishes arranging it in the editor.",
    request: z.object({
      room: z.enum(["bedroom", "living", "kitchen", "yard"]),
      items: z.array(placedItemSchema).max(60),
    }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const world = await loadCaughtUp(ctx, Date.now());
      world.layouts[args.room as RoomId] = args.items;
      world.stats.updatedAt = Date.now();
      const roomName = { bedroom: "卧室", living: "客厅", kitchen: "厨房", yard: "院子" }[args.room];
      await saveWorld(ctx, world, `重新布置了${roomName}，一共 ${args.items.length} 件家具。`);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  interact: defineAction({
    description:
      "Records one interaction with 傻妞 or her pet (pat, feed, sleep, wake, swim, practice, hatch, pet care) and returns the updated world.",
    request: z.object({
      kind: z.enum(["pat", "feed", "sleep", "wake", "swim", "practice", "hatch", "petFeed", "petPat", "petMode", "catFeed", "catPat"]),
      food: z.string().max(32).optional(),
      pet: z.enum(["baize", "fish"]).optional(),
      mode: z.enum(["follow", "stay"]).optional(),
    }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const s = world.stats;
      let event: string | undefined;
      let milestone: string | null = null;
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
            level: 1,
            exp: 0,
            expToNext: 30,
            totalExp: 0,
            stage: "juvenile",
            careStreak: 0,
            lastCareDate: null,
            // hatched at the yard chest; follow mode then trails 傻妞
            room: "yard",
            x: -2.3,
            z: -1.7,
          };
          event = `院子大树下的宝箱打开了，${PET_NAMES[args.pet]}孵化出来，加入了这个家。`;
          break;
        }
        case "petFeed": {
          if (!world.pet.kind) throw new Error("还没有宠物可以喂。");
          const hungry = world.pet.satiety < 85;
          const lastManual = world.autonomy.lastManualPetFeedAt;
          const cooled = lastManual == null || now - lastManual >= 10 * 60 * 1000;
          world.pet.satiety = Math.min(100, world.pet.satiety + 22);
          world.pet.bond = Math.min(100, world.pet.bond + 3);
          s.bond = Math.min(100, s.bond + 1);
          world.autonomy.lastManualPetFeedAt = now;
          milestone = awardPetExp(world, hungry && cooled ? 6 : 1, now, { care: true }).milestone;
          event = `给${world.pet.name}喂了吃的，它亲昵地蹭了蹭傻妞。`;
          break;
        }
        case "petPat": {
          if (!world.pet.kind) throw new Error("还没有宠物可以摸。");
          const lastPat = world.autonomy.lastPetPatAt;
          const cooled = lastPat == null || now - lastPat >= 5 * 60 * 1000;
          world.pet.bond = Math.min(100, world.pet.bond + 1);
          s.mood = Math.min(100, s.mood + 2);
          if (cooled) {
            world.autonomy.lastPetPatAt = now;
            milestone = awardPetExp(world, 3, now, { care: true }).milestone;
          }
          event = cooled ? `摸了摸${world.pet.name}的头，它舒服得眯起眼睛。` : undefined;
          break;
        }
        case "catFeed": {
          const lastFed = world.cat.lastFedAt;
          const cooled = lastFed == null || now - lastFed >= 10 * 60 * 1000;
          world.cat.satiety = Math.min(100, world.cat.satiety + CAT_FEED_SATIETY);
          world.cat.bond = Math.min(100, world.cat.bond + 3);
          s.mood = Math.min(100, s.mood + 2);
          world.cat.lastFedAt = now;
          event = cooled
            ? "给大橘添了一碗猫粮，它埋头吃得呼噜呼噜，尾巴尖直晃。"
            : undefined;
          break;
        }
        case "catPat": {
          const lastPat = world.cat.lastPatAt;
          const cooled = lastPat == null || now - lastPat >= 5 * 60 * 1000;
          world.cat.bond = Math.min(100, world.cat.bond + 1);
          s.mood = Math.min(100, s.mood + 2);
          if (cooled) world.cat.lastPatAt = now;
          event = cooled ? "摸了摸大橘的下巴，它眯起眼睛，把脑袋往手心里蹭。" : undefined;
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
      await saveWorld(ctx, world, [event, milestone]);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),
  addNote: defineAction({
    description:
      "Leaves a sticky note from Kun on the living-room message board; it is pinned in the 3D scene and 傻妞 will walk over, read it, react with hearts and write a diary line.",
    request: z.object({ text: z.string().trim().min(1, "留言不能为空。").max(120, "留言最多 120 个字。") }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      world.notes = [
        ...(world.notes ?? []),
        { id: `note-${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, text: args.text, createdAt: now, readAt: null },
      ].slice(-30);
      world.stats.updatedAt = now;
      await saveWorld(ctx, world);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  deleteNote: defineAction({
    description: "Removes one sticky note from the living-room message board by its id.",
    request: z.object({ id: z.string().min(1).max(64) }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      world.notes = (world.notes ?? []).filter((n) => n.id !== args.id);
      world.stats.updatedAt = now;
      await saveWorld(ctx, world);
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  markNoteRead: defineAction({
    description:
      "Records 傻妞 reading a sticky note at the message board: marks it read once, lifts mood/bond a little and writes a diary line quoting the start of the note.",
    request: z.object({ id: z.string().min(1).max(64) }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const note = (world.notes ?? []).find((n) => n.id === args.id);
      if (!note || note.readAt != null) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      note.readAt = now;
      world.autonomy.lastNoteReadAt = now;
      world.stats.mood = Math.min(100, world.stats.mood + 4);
      world.stats.bond = Math.min(100, world.stats.bond + 2);
      world.stats.updatedAt = now;
      const excerpt = note.text.length > 24 ? `${note.text.slice(0, 24)}……` : note.text;
      await saveWorld(ctx, world, `傻妞路过留言板，看到了 Kun 的留言：「${excerpt}」，开心地比了个心。`);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  setOutfit: defineAction({
    description:
      "Persists 傻妞's outfit after she changes at the bedroom wardrobe (daily maid / christmas / pajama / summer swim); writes a diary line when it actually changes. Sleeping temporarily shows pajamas without changing this choice.",
    request: z.object({ outfit: z.enum(["daily", "christmas", "pajama", "swim"]) }),
    response: okWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const changed = world.outfit !== args.outfit;
      world.outfit = args.outfit;
      if (changed) world.stats.mood = Math.min(100, world.stats.mood + 2);
      world.stats.updatedAt = now;
      await saveWorld(
        ctx,
        world,
        changed ? `傻妞在衣柜前转了个圈，换上了${OUTFIT_NAMES[args.outfit]}，还对着镜子摆了个造型。` : undefined,
      );
      ctx.invalidateQueries();
      return { ok: true, world: await toResponse(ctx, world) };
    },
  }),

  cookMeal: defineAction({
    description:
      "Records a meal 傻妞 cooked in the kitchen and ate at the dining table (riceball/cake/tea, plus gingerbread while Christmas decor is on): restores her satiety/mood/energy, gives her pet its portion too, and writes a diary line. A short cooldown prevents stat farming.",
    request: z.object({
      dish: z.enum(["riceball", "cake", "tea", "gingerbread"]),
      autonomous: z.boolean().optional(),
    }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      if (args.dish === "gingerbread" && !world.settings.christmasDecor) {
        throw new Error("姜饼是圣诞限定，打开圣诞装饰才能做哦。");
      }
      const last = world.autonomy.lastCookAt;
      if (last != null && now - last < 45 * 1000) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      const dish = DISHES[args.dish];
      const s = world.stats;
      const clamp100 = (v: number) => Math.min(100, Math.max(0, v));
      s.satiety = clamp100(s.satiety + dish.satiety);
      s.mood = clamp100(s.mood + dish.mood);
      s.energy = clamp100(s.energy + dish.energy);
      s.bond = clamp100(s.bond + 1);
      let milestone: string | null = null;
      // 大橘 always gets a little portion too
      world.cat.satiety = clamp100(world.cat.satiety + 12);
      world.cat.bond = clamp100(world.cat.bond + 1);
      if (world.pet.kind) {
        world.pet.satiety = clamp100(world.pet.satiety + 20);
        world.pet.bond = clamp100(world.pet.bond + 2);
        world.autonomy.lastPetCareAt = now;
        milestone = awardPetExp(world, 8, now, { care: true }).milestone;
      }
      world.autonomy.lastCookAt = now;
      s.updatedAt = now;
      const petPart = world.pet.kind ? `，还给${world.pet.name}和大橘各留了一份` : "，还给大橘留了一小份";
      await saveWorld(ctx, world, [
        args.autonomous
          ? `傻妞肚子饿了，自己去厨房做了${dish.name}，端到餐桌边慢慢吃完${petPart}。`
          : `傻妞在厨房做了${dish.name}，端到餐桌边吃得香喷喷的${petPart}。`,
        milestone,
      ]);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  dispenseFeeder: defineAction({
    description:
      "The automatic feeder dispenses one portion for the pet (scene calls this when the pet walks to the kitchen feeder and starts eating, satiety below the feeder threshold): consumes feeder stock, restores satiety, awards small growth exp. Recorded=false when the pet is already full or the stock is empty.",
    request: z.object({ manual: z.boolean().optional() }),
    response: recordedWorldResponse,
    handler: async (ctx, args): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      const hasFeeder = (Object.values(world.layouts) as Array<Array<{ type: string }>>).some(
        (items) => items.some((i) => i.type === "petfeeder"),
      );
      const eligible =
        world.pet.kind != null && hasFeeder &&
        world.feeder.stock >= FEEDER_PORTION_STOCK &&
        (args.manual ? world.pet.satiety < 88 : world.pet.satiety < FEEDER_THRESHOLD + 8);
      if (!eligible) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      world.feeder.stock -= FEEDER_PORTION_STOCK;
      world.feeder.totalDispensed += 1;
      world.feeder.lastDispensedAt = now;
      world.pet.satiety = Math.min(100, world.pet.satiety + FEEDER_PORTION_SATIETY);
      world.pet.bond = Math.min(100, world.pet.bond + 1);
      const milestone = awardPetExp(world, 4, now, { care: true }).milestone;
      world.stats.updatedAt = now;
      await saveWorld(ctx, world, milestone ?? undefined);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),

  refillFeeder: defineAction({
    description:
      "傻妞 refills the automatic feeder's food stock to full in the kitchen and writes a diary line. Recorded=false when the stock is already nearly full.",
    request: z.object({}),
    response: recordedWorldResponse,
    handler: async (ctx): Promise<z.infer<typeof recordedWorldResponse>> => {
      const now = Date.now();
      const world = await loadCaughtUp(ctx, now);
      if (world.feeder.stock > world.feeder.capacity - 10) {
        return { ok: true, recorded: false, world: await toResponse(ctx, world) };
      }
      world.feeder.stock = world.feeder.capacity;
      world.feeder.lastRefilledAt = now;
      const milestone = world.pet.kind
        ? awardPetExp(world, 3, now, { care: true }).milestone
        : null;
      world.stats.updatedAt = now;
      await saveWorld(ctx, world, [
        `傻妞给自动喂食器补满了粮${world.pet.kind ? `，${world.pet.name}以后饿了自己就能开饭` : ""}。`,
        milestone,
      ]);
      ctx.invalidateQueries();
      return { ok: true, recorded: true, world: await toResponse(ctx, world) };
    },
  }),
} satisfies ActionsModule;
