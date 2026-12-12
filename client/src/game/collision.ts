// Collision volumes + pathing for 傻妞的世界.
//
// Every furniture type carries an oriented-box footprint (see
// CatalogEntry w/d/h in types.ts). This module turns placed items —
// plus the yard's fixed fixtures — into those boxes and answers the
// three questions the scene asks constantly:
//
//   1. Can she / 白泽 stand or walk here without overlapping a model?
//      (circle vs rotated box, segment vs rotated box, grid A* around)
//   2. Is this editor placement legal? (box vs box, box vs character,
//      box vs pet, box vs room bounds; rugs are walkable and exempt)
//   3. Where is the nearest legal spot? (free-spot search for newly
//      added furniture and for resolving a blocked destination)
//
// Pure math on {x, z} points — no three.js — so it stays easy to reason
// about. Room floor is 10.2 x 10.2 (walls on -x/-z, open diorama edge
// on +x/+z); furniture corners must stay within ±ROOM_HALF.

import { CATALOG_BY_TYPE, type PlacedItem, type RoomId } from "./types";

export interface Vec {
  x: number;
  z: number;
}

/** Half-extent of the usable floor; furniture corners stay inside it. */
export const ROOM_HALF = 5.02;
/** How far a character/pet centre may go (their radius keeps them in). */
export const WALK_HALF = 4.62;
/** Body radii used for every standing/walking/drag-drop test. */
export const CHAR_RADIUS = 0.34;
export const PET_RADIUS = 0.3;

export interface Obb {
  uid: string;
  type: string;
  cx: number;
  cz: number;
  hw: number; // half width (local x)
  hd: number; // half depth (local z)
  cos: number; // rotation of local axes in world space
  sin: number;
  walkable: boolean;
}

export function itemObb(item: PlacedItem): Obb {
  const def = CATALOG_BY_TYPE[item.type];
  const rad = (item.rot * Math.PI) / 180;
  return {
    uid: item.uid,
    type: item.type,
    cx: item.x,
    cz: item.z,
    hw: (def?.w ?? 0.7) / 2,
    hd: (def?.d ?? 0.7) / 2,
    cos: Math.cos(rad),
    sin: Math.sin(rad),
    walkable: !!def?.walkable,
  };
}

/** Fixed yard scenery she and 白泽 must also walk around. */
const YARD_FIXTURES: Obb[] = [
  // pool (she enters it only as the whale, through the swim anchor)
  { uid: "fixture-pool", type: "pool", cx: 2.8, cz: 2.6, hw: 1.65, hd: 1.25, cos: 1, sin: 0, walkable: false },
  { uid: "fixture-dummy", type: "dummy", cx: 3.3, cz: -2.7, hw: 0.38, hd: 0.38, cos: 1, sin: 0, walkable: false },
  {
    uid: "fixture-chest", type: "chest", cx: -2.35, cz: -2.7, hw: 0.46, hd: 0.34,
    cos: Math.cos(0.6), sin: Math.sin(0.6), walkable: false,
  },
  { uid: "fixture-tree", type: "tree", cx: -3.5, cz: -3.3, hw: 0.36, hd: 0.36, cos: 1, sin: 0, walkable: false },
  // the pet's bed + water bowl in the tree shade (west fence)
  { uid: "fixture-petbed", type: "petbed", cx: -3.85, cz: -1.55, hw: 0.62, hd: 0.4, cos: 1, sin: 0, walkable: false },
  { uid: "fixture-bush1", type: "bush", cx: 4.4, cz: -4.2, hw: 0.5, hd: 0.42, cos: 1, sin: 0, walkable: false },
  { uid: "fixture-bush2", type: "bush", cx: -4.4, cz: 1.8, hw: 0.42, hd: 0.36, cos: 1, sin: 0, walkable: false },
];

/** Seasonal Christmas pieces with real floor presence. They join the
    collision set only while the decorations are switched on, so she and
    白泽 walk around the tree / mini tree / snowman instead of through
    them, and the editor cannot drop furniture on top of them either. */
let christmasDecorOn = true;
export function setChristmasCollision(on: boolean): void {
  christmasDecorOn = on;
}

const CHRISTMAS_FIXTURES: Record<RoomId, Obb[]> = {
  // living-room tree in the back-left corner, gifts included
  living: [
    { uid: "christmas-tree", type: "christmastree", cx: -4.05, cz: -4.0, hw: 0.62, hd: 0.62, cos: 1, sin: 0, walkable: false },
  ],
  // bedroom mini tree by the front-right wall
  bedroom: [
    { uid: "christmas-mini-tree", type: "christmastree", cx: 4.35, cz: 2.35, hw: 0.36, hd: 0.36, cos: 1, sin: 0, walkable: false },
  ],
  // yard snowman along the back fence, clear of paths and the dummy
  // kitchen Christmas bits are wall/counter decor: no floor presence
  kitchen: [],
  yard: [
    { uid: "christmas-snowman", type: "snowman", cx: 1.7, cz: -4.0, hw: 0.52, hd: 0.52, cos: 1, sin: 0, walkable: false },
  ],
};

export function roomObbs(room: RoomId, items: PlacedItem[]): Obb[] {
  const obbs = items.map(itemObb);
  if (room === "yard") obbs.push(...YARD_FIXTURES);
  if (christmasDecorOn) obbs.push(...CHRISTMAS_FIXTURES[room]);
  return obbs;
}

/** World point in the box's local frame. */
function toLocal(obb: Obb, p: Vec): Vec {
  const dx = p.x - obb.cx;
  const dz = p.z - obb.cz;
  // local +x axis in world is (cos, -sin); local +z axis is (sin, cos)
  // (three.js rotation.y = rot). Invert that rotation here.
  return { x: dx * obb.cos - dz * obb.sin, z: dx * obb.sin + dz * obb.cos };
}

export function pointInObb(p: Vec, obb: Obb, margin = 0): boolean {
  const l = toLocal(obb, p);
  return Math.abs(l.x) <= obb.hw + margin && Math.abs(l.z) <= obb.hd + margin;
}

/** Distance from a point to the box (0 when inside). */
export function distToObb(p: Vec, obb: Obb): number {
  const l = toLocal(obb, p);
  const dx = Math.max(Math.abs(l.x) - obb.hw, 0);
  const dz = Math.max(Math.abs(l.z) - obb.hd, 0);
  return Math.hypot(dx, dz);
}

/**
 * Does a body of `radius` centred at `p` overlap any solid furniture?
 * `exemptUid` is the piece she is intentionally sitting/lying on (or
 * walking away from) — its volume does not block her.
 */
export function circleCollides(
  room: RoomId,
  items: PlacedItem[],
  p: Vec,
  radius: number,
  exemptUid?: string | null,
): boolean {
  if (Math.abs(p.x) > WALK_HALF + 0.25 || Math.abs(p.z) > WALK_HALF + 0.25) return true;
  for (const obb of roomObbs(room, items)) {
    if (obb.walkable || obb.uid === exemptUid) continue;
    if (distToObb(p, obb) < radius) return true;
  }
  return false;
}

/** Segment vs expanded box (slab test in the box's local frame). */
function segmentHitsObb(a: Vec, b: Vec, obb: Obb, margin: number): boolean {
  const la = toLocal(obb, a);
  const lb = toLocal(obb, b);
  const dx = lb.x - la.x;
  const dz = lb.z - la.z;
  let tMin = 0;
  let tMax = 1;
  const hw = obb.hw + margin;
  const hd = obb.hd + margin;
  if (Math.abs(dx) < 1e-9) {
    if (la.x < -hw || la.x > hw) return false;
  } else {
    let t1 = (-hw - la.x) / dx;
    let t2 = (hw - la.x) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (la.z < -hd || la.z > hd) return false;
  } else {
    let t1 = (-hd - la.z) / dz;
    let t2 = (hd - la.z) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }
  return true;
}

/** Would walking the straight line a→b clip through furniture? */
export function segmentBlocked(
  room: RoomId,
  items: PlacedItem[],
  a: Vec,
  b: Vec,
  radius: number,
  exemptUid?: string | null,
): boolean {
  for (const obb of roomObbs(room, items)) {
    if (obb.walkable || obb.uid === exemptUid) continue;
    // cheap reject before the slab test
    if (distToObb(a, obb) > Math.hypot(b.x - a.x, b.z - a.z) + radius + 0.01 && distToObb(b, obb) > radius) {
      // both ends far away on the same side is not guaranteed by distance
      // alone, so only skip when the whole segment's bounding circle misses
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      if (distToObb(mid, obb) > Math.hypot(b.x - a.x, b.z - a.z) / 2 + radius) continue;
    }
    if (segmentHitsObb(a, b, obb, radius * 0.92)) return true;
  }
  return false;
}

/** Oriented box vs oriented box (separating-axis test), with padding. */
export function obbOverlap(a: Obb, b: Obb, pad = 0): boolean {
  const axes: Vec[] = [
    { x: a.cos, z: -a.sin },
    { x: a.sin, z: a.cos },
    { x: b.cos, z: -b.sin },
    { x: b.sin, z: b.cos },
  ];
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;
  for (const axis of axes) {
    const dist = Math.abs(dx * axis.x + dz * axis.z);
    const ra =
      a.hw * Math.abs(axis.x * a.cos - axis.z * a.sin) +
      a.hd * Math.abs(axis.x * a.sin + axis.z * a.cos);
    const rb =
      b.hw * Math.abs(axis.x * b.cos - axis.z * b.sin) +
      b.hd * Math.abs(axis.x * b.sin + axis.z * b.cos);
    if (dist > ra + rb + pad) return false;
  }
  return true;
}

/** Axis-aligned half extents of a rotated footprint (for wall clamping). */
export function aabbHalf(item: PlacedItem): Vec {
  const obb = itemObb(item);
  return {
    x: Math.abs(obb.cos) * obb.hw + Math.abs(obb.sin) * obb.hd,
    z: Math.abs(obb.sin) * obb.hw + Math.abs(obb.cos) * obb.hd,
  };
}

export interface PlacementResult {
  valid: boolean;
  reason: string | null;
}

/**
 * Editor placement legality for one item against the rest of the room,
 * the character and the pet (when they are in this room). Rugs may go
 * under anything and anything may go on a rug.
 */
export function placementValidity(
  room: RoomId,
  item: PlacedItem,
  items: PlacedItem[],
  bodies: Array<{ p: Vec; radius: number; label: string }>,
): PlacementResult {
  const obb = itemObb(item);
  const half = aabbHalf(item);
  if (
    item.x - half.x < -ROOM_HALF || item.x + half.x > ROOM_HALF ||
    item.z - half.z < -ROOM_HALF || item.z + half.z > ROOM_HALF
  ) {
    return { valid: false, reason: "超出房间了" };
  }
  if (!obb.walkable) {
    for (const other of roomObbs(room, items)) {
      if (other.uid === item.uid || other.walkable) continue;
      if (obbOverlap(obb, other, -0.03)) {
        const name =
          CATALOG_BY_TYPE[other.type]?.name ??
          (other.type === "christmastree" ? "圣诞树" : other.type === "snowman" ? "雪人" : "其他家具");
        return { valid: false, reason: `和「${name}」重叠了` };
      }
    }
    for (const body of bodies) {
      if (distToObb(body.p, obb) < body.radius) {
        return { valid: false, reason: `会压到${body.label}` };
      }
    }
  }
  return { valid: true, reason: null };
}

/**
 * Nearest point to `p` where a body of `radius` fits without touching
 * furniture. Searches expanding rings on a fine grid; returns `p`
 * itself when it is already free.
 */
export function resolveFreePoint(
  room: RoomId,
  items: PlacedItem[],
  p: Vec,
  radius: number,
  exemptUid?: string | null,
): Vec {
  const clamped = {
    x: Math.max(-WALK_HALF, Math.min(WALK_HALF, p.x)),
    z: Math.max(-WALK_HALF, Math.min(WALK_HALF, p.z)),
  };
  if (!circleCollides(room, items, clamped, radius, exemptUid)) return clamped;
  let best: Vec | null = null;
  let bestDist = Infinity;
  for (let ring = 1; ring <= 24; ring++) {
    const r = ring * 0.16;
    const steps = Math.max(8, ring * 6);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const cand = {
        x: Math.max(-WALK_HALF, Math.min(WALK_HALF, clamped.x + Math.sin(a) * r)),
        z: Math.max(-WALK_HALF, Math.min(WALK_HALF, clamped.z + Math.cos(a) * r)),
      };
      if (circleCollides(room, items, cand, radius, exemptUid)) continue;
      const d = Math.hypot(cand.x - clamped.x, cand.z - clamped.z);
      if (d < bestDist) {
        bestDist = d;
        best = cand;
      }
    }
    if (best) return best;
  }
  return clamped;
}

/**
 * A legal spawn spot for a newly added/duplicated piece: scans the
 * room on a coarse grid, preferring spots near the open centre-front
 * where Kun can immediately grab the piece. Null when the room is full.
 */
export function findFreeSpot(
  room: RoomId,
  type: string,
  rot: number,
  items: PlacedItem[],
  bodies: Array<{ p: Vec; radius: number; label: string }>,
  prefer?: Vec,
): Vec | null {
  const probe: PlacedItem = { uid: "__probe__", type, x: 0, z: 0, rot };
  const anchor = prefer ?? { x: 0.4, z: 1.6 };
  const candidates: Vec[] = [];
  for (let x = -4.4; x <= 4.41; x += 0.4) {
    for (let z = -4.4; z <= 4.41; z += 0.4) {
      candidates.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
  }
  candidates.sort(
    (a, b) =>
      Math.hypot(a.x - anchor.x, a.z - anchor.z) - Math.hypot(b.x - anchor.x, b.z - anchor.z),
  );
  for (const cand of candidates) {
    probe.x = cand.x;
    probe.z = cand.z;
    if (placementValidity(room, probe, items, bodies).valid) return cand;
  }
  return null;
}

/**
 * Grid A* around furniture footprints. Returns waypoints from `start`
 * (exclusive) to `goal` (inclusive), line-of-sight smoothed; an empty
 * array when already there; null when no route exists (goal boxed in).
 * The goal is first resolved to the nearest standable point, so a
 * destination inside a footprint lands beside it instead of inside it.
 */
export function findPath(
  room: RoomId,
  items: PlacedItem[],
  start: Vec,
  goal: Vec,
  radius: number,
  exemptUid?: string | null,
): Vec[] | null {
  const dest = resolveFreePoint(room, items, goal, radius, exemptUid);
  if (Math.hypot(dest.x - start.x, dest.z - start.z) < 0.08) return [];
  if (!segmentBlocked(room, items, start, dest, radius, exemptUid)) return [dest];

  const CELL = 0.25;
  const N = Math.floor((WALK_HALF * 2) / CELL) + 1; // ~37
  const toCell = (p: Vec) => ({
    i: Math.max(0, Math.min(N - 1, Math.round((p.x + WALK_HALF) / CELL))),
    j: Math.max(0, Math.min(N - 1, Math.round((p.z + WALK_HALF) / CELL))),
  });
  const cellPoint = (i: number, j: number): Vec => ({
    x: -WALK_HALF + i * CELL,
    z: -WALK_HALF + j * CELL,
  });
  const blocked = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      if (circleCollides(room, items, cellPoint(i, j), radius * 0.94, exemptUid)) {
        blocked[j * N + i] = 1;
      }
    }
  }
  const s = toCell(start);
  const g = toCell(dest);
  blocked[s.j * N + s.i] = 0;
  blocked[g.j * N + g.i] = 0;

  const open = new Map<number, number>(); // index -> f score
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>();
  const startIdx = s.j * N + s.i;
  const goalIdx = g.j * N + g.i;
  const heuristic = (i: number, j: number) => Math.hypot(i - g.i, j - g.j) * CELL;
  gScore.set(startIdx, 0);
  open.set(startIdx, heuristic(s.i, s.j));
  let found = false;
  let guard = 0;
  while (open.size && guard++ < N * N * 2) {
    let current = -1;
    let bestF = Infinity;
    for (const [idx, f] of open) {
      if (f < bestF) {
        bestF = f;
        current = idx;
      }
    }
    if (current === goalIdx) {
      found = true;
      break;
    }
    open.delete(current);
    const ci = current % N;
    const cj = Math.floor(current / N);
    const curG = gScore.get(current) ?? Infinity;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (di === 0 && dj === 0) continue;
        const ni = ci + di;
        const nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
        const nIdx = nj * N + ni;
        if (blocked[nIdx]) continue;
        // no corner-cutting through furniture corners
        if (di !== 0 && dj !== 0 && (blocked[cj * N + ni] || blocked[nj * N + ci])) continue;
        const step = CELL * (di !== 0 && dj !== 0 ? Math.SQRT2 : 1);
        const tentative = curG + step;
        if (tentative < (gScore.get(nIdx) ?? Infinity)) {
          gScore.set(nIdx, tentative);
          cameFrom.set(nIdx, current);
          open.set(nIdx, tentative + heuristic(ni, nj));
        }
      }
    }
  }
  if (!found && !cameFrom.has(goalIdx)) return null;

  const cells: Vec[] = [];
  let cur: number | undefined = goalIdx;
  while (cur !== undefined && cur !== startIdx) {
    cells.push(cellPoint(cur % N, Math.floor(cur / N)));
    cur = cameFrom.get(cur);
  }
  cells.reverse();
  cells.push(dest);

  // line-of-sight smoothing so she walks in natural straight runs
  const smoothed: Vec[] = [];
  let from = start;
  let idx = 0;
  while (idx < cells.length) {
    let farthest = idx;
    for (let k = cells.length - 1; k > idx; k--) {
      const cand = cells[k]!;
      if (!segmentBlocked(room, items, from, cand, radius, exemptUid)) {
        farthest = k;
        break;
      }
    }
    const next = cells[farthest]!;
    smoothed.push(next);
    from = next;
    idx = farthest + 1;
  }
  return smoothed;
}
