// Procedural three.js builders for 傻妞的小世界: the chibi maid whale-girl,
// her whale form, the two pets, every furniture type in the catalog, and the
// three room shells (bedroom / living room / yard). The palette is drifting
// from candy diorama toward a photographed home: desaturated oak, warm-white
// plaster, muted textiles — her whale-blue hair stays the one saturated note.
// Materials that should glow after dark are tagged via userData so the scene
// can raise their emissive intensity at night.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const COL = {
  wood: 0xb98a5a,
  woodLight: 0xd3ac7c,
  woodDark: 0x7a5636,
  cream: 0xefe3d0,
  wall: 0xede4d6,
  white: 0xf7f2e9,
  teal: 0x7d9b94,
  sage: 0x97a78d,
  peach: 0xd9a37e,
  navy: 0x27335c,
  dress: 0x2c3a68,
  skin: 0xffd9c0,
  hairDeep: 0x2e4a8f,
  hair: 0x3a6fd8,
  hairLight: 0x7fb2f0,
  amber: 0xe8a558,
  terracotta: 0xb96a4e,
  leaf: 0x5c7a52,
  leafLight: 0x7d9a6c,
  dark: 0x2b2b33,
  red: 0xc0524f,
  pink: 0xe0a49c,
  gold: 0xc49a4a,
};

function std(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
  // envMapIntensity stays low: the room environment is there to give
  // surfaces a believable response, not a showroom shine.
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.45 });
}

function glowMat(color: number, emissive: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.6,
    emissive,
    emissiveIntensity: 0.25,
  });
  m.userData.glow = true;
  return m;
}

function screenMat(color: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: 0x1c2733,
    roughness: 0.35,
    emissive: color,
    emissiveIntensity: 0.35,
  });
  m.userData.screen = true;
  return m;
}

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rounded = 0,
): THREE.Mesh {
  const geo = rounded > 0 ? new RoundedBoxGeometry(w, h, d, 3, rounded) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cyl(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  segments = 20,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function sph(
  parent: THREE.Object3D,
  r: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const BOOK_COLORS = [0xc96f5a, 0x5a7fc9, 0x7ba872, 0xd9a441, 0x9a6fc9, 0x5ab0c9, 0xe08bb0, 0x8a9a5b];
function bookColor(i: number): number {
  return BOOK_COLORS[i % BOOK_COLORS.length] ?? 0xc96f5a;
}

/* ------------------------------- furniture ------------------------------- */

function buildBed(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.wood);
  box(g, 1.9, 0.3, 3.0, wood, 0, 0.3, 0, 0.05);
  box(g, 1.9, 1.05, 0.16, wood, 0, 0.62, -1.46, 0.05);
  box(g, 1.74, 0.22, 2.82, std(COL.white), 0, 0.56, 0.02, 0.06);
  box(g, 1.78, 0.1, 1.95, std(COL.teal), 0, 0.66, 0.42, 0.04);
  // the blanket's folded-back top edge, in a paler teal
  box(g, 1.78, 0.07, 0.34, std(0x9cc8bc), 0, 0.7, -0.55, 0.03);
  box(g, 0.78, 0.15, 0.55, std(0xffffff), -0.44, 0.72, -1.08, 0.06);
  box(g, 0.78, 0.15, 0.55, std(0xffffff), 0.44, 0.72, -1.08, 0.06);
  // a tiny whale plush tucked against the pillows
  const plush = new THREE.Group();
  plush.position.set(0.55, 0.8, -0.95);
  plush.rotation.y = -0.5;
  g.add(plush);
  sph(plush, 0.11, hairMat(), 0, 0, 0, 1.15, 0.8, 0.9);
  sph(plush, 0.05, hairMat(), -0.04, 0.02, -0.13, 1.2, 0.35, 0.7).castShadow = false;
  sph(plush, 0.05, hairMat(), 0.04, 0.02, -0.13, 1.2, 0.35, 0.7).castShadow = false;
  sph(plush, 0.016, std(0x26355e, 0.4), 0.05, 0.02, 0.09).castShadow = false;
  sph(plush, 0.016, std(0x26355e, 0.4), -0.05, 0.02, 0.09).castShadow = false;
  // slippers waiting at the foot of the bed
  box(g, 0.16, 0.06, 0.3, std(COL.peach), 0.4, 0.03, 1.82, 0.03);
  box(g, 0.16, 0.06, 0.3, std(COL.peach), 0.78, 0.03, 1.86, 0.03);
  return g;
}

function buildNightstand(): THREE.Group {
  const g = new THREE.Group();
  box(g, 0.9, 0.72, 0.68, std(COL.woodLight), 0, 0.36, 0, 0.04);
  box(g, 0.7, 0.03, 0.02, std(COL.woodDark), 0, 0.48, 0.35);
  sph(g, 0.045, std(COL.gold, 0.4, 0.6), 0, 0.34, 0.36);
  // bedside lamp, with a real warm light the scene raises after dark
  cyl(g, 0.03, 0.05, 0.22, std(COL.gold, 0.4, 0.6), 0, 0.83, 0);
  const shade = cyl(g, 0.11, 0.15, 0.18, glowMat(0xfff1d6, COL.amber), 0, 1.0, 0);
  shade.castShadow = false;
  const pl = new THREE.PointLight(0xffc98a, 0, 3.5, 1.8);
  pl.position.set(0, 1.0, 0);
  pl.userData.warmLight = true;
  pl.userData.power = 3;
  g.add(pl);
  return g;
}

function buildDesk(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.woodLight);
  box(g, 1.9, 0.08, 0.85, wood, 0, 0.78, 0, 0.02);
  box(g, 0.08, 0.78, 0.8, wood, -0.88, 0.39, 0);
  box(g, 0.55, 0.68, 0.78, wood, 0.62, 0.36, 0, 0.03);
  box(g, 0.45, 0.03, 0.02, std(COL.woodDark), 0.62, 0.52, 0.4);
  // laptop
  const lap = new THREE.Group();
  lap.position.set(-0.25, 0.83, 0.02);
  lap.rotation.y = 0.25;
  g.add(lap);
  box(lap, 0.56, 0.03, 0.38, std(0x9aa3ad, 0.4, 0.5), 0, 0.01, 0);
  const scr = box(lap, 0.56, 0.38, 0.02, screenMat(0x8fc1ff), 0, 0.19, -0.19);
  scr.rotation.x = -0.28;
  // tiny plant on the desk
  cyl(g, 0.06, 0.045, 0.09, std(COL.terracotta), 0.32, 0.87, -0.2);
  sph(g, 0.07, std(COL.leaf), 0.32, 0.98, -0.2, 1, 1.2, 1);
  // a mug, a small stack of books, and a desk lamp in the corner
  cyl(g, 0.035, 0.03, 0.07, std(0xe86a8a, 0.6), 0.55, 0.86, 0.18);
  box(g, 0.3, 0.035, 0.22, std(0x5a7fc9), -0.72, 0.84, -0.12, 0.01);
  box(g, 0.26, 0.03, 0.19, std(0xd9a441), -0.72, 0.875, -0.12, 0.01);
  cyl(g, 0.05, 0.06, 0.02, std(COL.dark, 0.5, 0.4), -0.8, 0.83, -0.28);
  const lampArm = cyl(g, 0.012, 0.012, 0.3, std(COL.dark, 0.5, 0.4), -0.76, 0.97, -0.28, 8);
  lampArm.rotation.z = -0.5;
  const lampShade = cyl(g, 0.045, 0.075, 0.09, glowMat(0xfff1d6, COL.amber), -0.68, 1.1, -0.26);
  lampShade.rotation.z = -0.5;
  lampShade.castShadow = false;
  return g;
}

function buildChair(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.wood);
  box(g, 0.56, 0.07, 0.52, wood, 0, 0.48, 0, 0.02);
  box(g, 0.56, 0.62, 0.07, wood, 0, 0.82, -0.24, 0.02);
  // peach cushions on the seat and back, like the original desk chair
  box(g, 0.5, 0.05, 0.46, std(COL.peach), 0, 0.53, 0, 0.02);
  box(g, 0.46, 0.4, 0.05, std(0xf0bd94), 0, 0.85, -0.225, 0.02);
  for (const [x, z] of [[-0.23, -0.2], [0.23, -0.2], [-0.23, 0.2], [0.23, 0.2]] as const) {
    cyl(g, 0.03, 0.03, 0.48, std(COL.woodDark), x, 0.24, z, 10);
  }
  return g;
}

function buildBookshelf(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.wood);
  box(g, 0.08, 2.1, 0.44, wood, -0.62, 1.05, 0);
  box(g, 0.08, 2.1, 0.44, wood, 0.62, 1.05, 0);
  box(g, 1.32, 0.08, 0.44, wood, 0, 2.06, 0);
  box(g, 1.32, 0.08, 0.44, wood, 0, 0.06, 0);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.1 + shelf * 0.5;
    box(g, 1.24, 0.05, 0.4, wood, 0, y + 0.42, 0);
    let x = -0.56;
    let i = shelf * 9;
    while (x < 0.5) {
      const w = 0.05 + rand() * 0.045;
      const h = 0.26 + rand() * 0.12;
      box(g, w, h, 0.28, std(bookColor(i), 0.9), x + w / 2, y + 0.02 + h / 2, 0);
      x += w + 0.012;
      i += 1;
    }
  }
  return g;
}

function buildFloorLamp(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.17, 0.19, 0.05, std(COL.woodDark), 0, 0.03, 0);
  cyl(g, 0.025, 0.025, 1.5, std(0x6b4a26, 0.5, 0.3), 0, 0.78, 0, 10);
  const shade = cyl(g, 0.17, 0.23, 0.32, glowMat(0xfff1d6, COL.amber), 0, 1.62, 0);
  shade.castShadow = false;
  const pl = new THREE.PointLight(0xffc98a, 0, 4.5, 1.8);
  pl.position.set(0, 1.58, 0);
  pl.userData.warmLight = true;
  pl.userData.power = 4;
  g.add(pl);
  return g;
}

function buildBeanbag(): THREE.Group {
  const g = new THREE.Group();
  sph(g, 0.62, std(COL.teal), 0, 0.3, 0, 1, 0.55, 1);
  box(g, 0.4, 0.09, 0.4, std(COL.peach), 0.05, 0.6, 0.05, 0.04);
  return g;
}

function buildRoundTable(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.44, 0.44, 0.05, std(COL.woodLight), 0, 0.62, 0);
  cyl(g, 0.05, 0.05, 0.6, std(COL.woodDark), 0, 0.31, 0, 12);
  cyl(g, 0.26, 0.28, 0.04, std(COL.woodDark), 0, 0.02, 0);
  // the little fishbowl that lives on it
  const bowl = sph(g, 0.17, new THREE.MeshStandardMaterial({
    color: 0xbcd8ff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.35,
  }), 0, 0.78, 0);
  bowl.castShadow = false;
  sph(g, 0.15, new THREE.MeshStandardMaterial({
    color: 0x6fb3e8, roughness: 0.2, transparent: true, opacity: 0.55,
  }), 0, 0.76, 0).castShadow = false;
  const fish = sph(g, 0.05, std(0xf28c4a, 0.6), 0.03, 0.76, 0.02, 1.5, 0.8, 0.7);
  fish.castShadow = false;
  return g;
}

function buildPlant(big: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = big ? 1 : 0.55;
  cyl(g, 0.3 * s, 0.22 * s, 0.46 * s, std(COL.terracotta), 0, 0.23 * s, 0);
  cyl(g, 0.05 * s, 0.07 * s, 0.5 * s, std(0x6b4a26), 0, 0.6 * s, 0, 8);
  const greens = [std(COL.leaf), std(COL.leafLight)];
  // tall leaves fanning upward and outward, like the original's big plant
  const leaves: Array<[number, number, number, number, number]> = big
    ? [[0, 1.3, 0, 0.4, 0], [-0.32, 1.08, 0.08, 0.3, 0.35], [0.32, 1.12, -0.06, 0.32, -0.35], [0.06, 1.0, 0.24, 0.26, 0.1], [-0.1, 1.5, -0.12, 0.28, -0.12]]
    : [[0, 0.62, 0, 0.2, 0], [-0.13, 0.52, 0.05, 0.15, 0.3], [0.13, 0.55, -0.04, 0.16, -0.3]];
  leaves.forEach(([x, y, z, r, tilt], i) => {
    const leaf = sph(g, r, greens[i % 2] ?? greens[0]!, x, y, z, 0.62, 1.5, 0.62);
    leaf.rotation.z = tilt;
  });
  return g;
}

function buildRug(): THREE.Group {
  const g = new THREE.Group();
  const side = std(0xe8d3b8, 0.95);
  const top = new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 0.95 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.035, 2.3), [side, side, top, side, side, side]);
  base.position.y = 0.018;
  base.receiveShadow = true;
  g.add(base);
  return g;
}

function buildSofa(): THREE.Group {
  const g = new THREE.Group();
  const sage = std(COL.sage);
  const light = std(0xb3c9ae);
  box(g, 2.4, 0.5, 1.0, sage, 0, 0.38, 0, 0.09);
  box(g, 2.4, 0.65, 0.26, sage, 0, 0.88, -0.38, 0.09);
  box(g, 0.26, 0.4, 1.0, sage, -1.08, 0.72, 0, 0.09);
  box(g, 0.26, 0.4, 1.0, sage, 1.08, 0.72, 0, 0.09);
  box(g, 1.0, 0.16, 0.82, light, -0.52, 0.68, 0.04, 0.06);
  box(g, 1.0, 0.16, 0.82, light, 0.52, 0.68, 0.04, 0.06);
  box(g, 0.5, 0.34, 0.14, std(COL.peach), -0.6, 0.92, -0.28, 0.05);
  return g;
}

function buildArmchair(): THREE.Group {
  const g = new THREE.Group();
  const peach = std(COL.peach);
  box(g, 1.05, 0.45, 0.9, peach, 0, 0.35, 0, 0.09);
  box(g, 1.05, 0.6, 0.24, peach, 0, 0.8, -0.34, 0.09);
  box(g, 0.22, 0.35, 0.9, peach, -0.44, 0.62, 0, 0.08);
  box(g, 0.22, 0.35, 0.9, peach, 0.44, 0.62, 0, 0.08);
  box(g, 0.6, 0.14, 0.66, std(0xf0bd94), 0, 0.6, 0.05, 0.06);
  return g;
}

function buildCoffeeTable(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.5, 0.07, 0.8, std(COL.woodLight), 0, 0.42, 0, 0.02);
  for (const [x, z] of [[-0.65, -0.3], [0.65, -0.3], [-0.65, 0.3], [0.65, 0.3]] as const) {
    cyl(g, 0.035, 0.035, 0.42, std(COL.woodDark), x, 0.21, z, 10);
  }
  box(g, 0.34, 0.05, 0.26, std(0x5a7fc9), -0.3, 0.48, 0.05, 0.01);
  sph(g, 0.07, std(COL.teal), 0.35, 0.5, -0.1);
  return g;
}

function buildTvStand(): THREE.Group {
  const g = new THREE.Group();
  box(g, 2.5, 0.5, 0.55, std(COL.woodLight), 0, 0.28, 0, 0.03);
  box(g, 0.03, 0.34, 0.02, std(COL.woodDark), 0, 0.3, 0.29);
  const tv = box(g, 1.75, 1.02, 0.06, std(0x14181f, 0.4), 0, 1.12, -0.08);
  tv.castShadow = false;
  const tvTex = tvTexture();
  const tvScreenMat = new THREE.MeshStandardMaterial({
    map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 0.55, roughness: 0.4,
  });
  tvScreenMat.userData.screen = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.9), tvScreenMat);
  screen.position.set(0, 1.12, -0.04);
  g.add(screen);
  box(g, 0.16, 0.3, 0.2, std(COL.dark), -1.05, 0.68, -0.05, 0.02);
  box(g, 0.16, 0.3, 0.2, std(COL.dark), 1.05, 0.68, -0.05, 0.02);
  return g;
}

function buildWardrobe(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.wood);
  // carcass: sides/top/back so the inside (and the clothes) show when
  // the doors swing open for a change of outfit
  box(g, 0.07, 2.15, 0.58, wood, -0.72, 1.075, 0, 0.02);
  box(g, 0.07, 2.15, 0.58, wood, 0.72, 1.075, 0, 0.02);
  box(g, 1.5, 0.08, 0.58, wood, 0, 2.11, 0, 0.02);
  box(g, 1.5, 0.1, 0.58, wood, 0, 0.05, 0, 0.02);
  box(g, 1.44, 2.05, 0.04, std(0x9a6a3e), 0, 1.08, -0.27).castShadow = false;
  box(g, 1.6, 0.09, 0.66, std(COL.woodLight), 0, 2.19, 0, 0.02);
  // hanging rail + four little outfits (daily / christmas / pajama / swim)
  const rail = cyl(g, 0.018, 0.018, 1.3, std(COL.gold, 0.35, 0.65), 0, 1.92, 0.02, 10);
  rail.rotation.z = Math.PI / 2;
  rail.castShadow = false;
  const outfitColors: Array<[number, number]> = [
    [0x2c3a68, 0xfbf7ee], [0xc93a3a, 0xfdf6ea], [0xc9a8d8, 0xf6d9e8], [0x3aa8c9, 0xbfeef5],
  ];
  outfitColors.forEach(([dress, trim], i) => {
    const x = -0.48 + i * 0.32;
    const hanger = cyl(g, 0.008, 0.008, 0.14, std(COL.woodDark), x, 1.85, 0.02, 6);
    hanger.castShadow = false;
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.62, 14), std(dress, 0.9));
    skirt.position.set(x, 1.42, 0.02);
    skirt.scale.z = 0.55;
    skirt.castShadow = false;
    g.add(skirt);
    box(g, 0.17, 0.3, 0.05, std(dress, 0.9), x, 1.72, 0.02, 0.02).castShadow = false;
    box(g, 0.13, 0.34, 0.02, std(trim, 0.95), x, 1.5, 0.09).castShadow = false;
  });
  // folded clothes + a hat box on the lower shelf
  box(g, 1.36, 0.04, 0.5, std(COL.woodLight), 0, 0.82, 0).castShadow = false;
  [0xf2a0c0, 0x7fb2f0, 0xf7d774].forEach((c, i) => {
    box(g, 0.34, 0.09, 0.36, std(c, 0.95), -0.42, 0.89 + i * 0.1, 0, 0.02).castShadow = false;
  });
  cyl(g, 0.17, 0.17, 0.22, std(0xe8a87c, 0.85), 0.42, 0.96, 0, 18).castShadow = false;
  cyl(g, 0.18, 0.18, 0.04, std(COL.terracotta, 0.85), 0.42, 1.08, 0, 18).castShadow = false;
  // doors on side pivots (scene swings them open: names wardrobe-door-l/r)
  for (const side of [-1, 1] as const) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? "wardrobe-door-l" : "wardrobe-door-r";
    pivot.position.set(0.72 * side, 0, 0.3);
    g.add(pivot);
    box(pivot, 0.68, 1.92, 0.045, std(COL.woodLight), -0.34 * side, 1.08, 0, 0.015);
    box(pivot, 0.5, 1.6, 0.02, std(0xe9c491), -0.34 * side, 1.08, 0.03, 0.01).castShadow = false;
    sph(pivot, 0.032, std(COL.gold, 0.4, 0.6), -0.62 * side, 1.05, 0.06).castShadow = false;
  }
  box(g, 0.3, 0.1, 0.4, std(COL.woodDark), -0.5, 0.05, 0);
  box(g, 0.3, 0.1, 0.4, std(COL.woodDark), 0.5, 0.05, 0);
  // the diorama camera sees the back + one side: panel the back, put a
  // mirror on the side and storage boxes on top so it reads as a wardrobe
  // from every angle, not a plain block
  for (const px of [-0.36, 0.36]) {
    box(g, 0.58, 1.7, 0.02, std(COL.woodLight), px, 1.1, -0.3, 0.01).castShadow = false;
    box(g, 0.42, 1.45, 0.015, std(0xe9c491), px, 1.1, -0.315, 0.01).castShadow = false;
  }
  box(g, 0.02, 1.35, 0.42, std(0xcfe6f2, 0.15, 0.4), 0.76, 1.25, 0, 0.01).castShadow = false;
  box(g, 0.015, 1.45, 0.5, std(COL.woodDark), 0.75, 1.25, 0).castShadow = false;
  box(g, 0.55, 0.3, 0.45, std(0x8fb0c9, 0.85), -0.35, 2.39, 0, 0.03);
  box(g, 0.45, 0.24, 0.4, std(0xf2a0c0, 0.85), 0.32, 2.36, 0, 0.03);
  return g;
}

function buildStorageBox(): THREE.Group {
  const g = new THREE.Group();
  box(g, 0.85, 0.5, 0.6, std(0x8fb0c9), 0, 0.25, 0, 0.04);
  box(g, 0.9, 0.1, 0.65, std(0x7396b5), 0, 0.53, 0, 0.03);
  box(g, 0.3, 0.18, 0.01, std(COL.white), 0, 0.28, 0.305);
  box(g, 0.16, 0.05, 0.01, std(0x5d7d99), -0.2, 0.42, 0.305);
  box(g, 0.16, 0.05, 0.01, std(0x5d7d99), 0.2, 0.42, 0.305);
  return g;
}

function buildDiningTable(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.7, 0.07, 1.05, std(COL.woodLight), 0, 0.74, 0, 0.02);
  for (const [x, z] of [[-0.75, -0.42], [0.75, -0.42], [-0.75, 0.42], [0.75, 0.42]] as const) {
    cyl(g, 0.04, 0.04, 0.72, std(COL.woodDark), x, 0.36, z, 10);
  }
  box(g, 1.2, 0.02, 0.4, std(0xf3e3cf, 0.95), 0, 0.785, 0);
  cyl(g, 0.13, 0.1, 0.025, std(0xffffff, 0.5), -0.45, 0.79, 0, 20);
  cyl(g, 0.13, 0.1, 0.025, std(0xffffff, 0.5), 0.45, 0.79, 0, 20);
  cyl(g, 0.04, 0.035, 0.07, std(0xe86a8a, 0.6), 0.45, 0.82, 0.25, 12);
  cyl(g, 0.04, 0.035, 0.07, std(COL.teal, 0.6), -0.45, 0.82, -0.25, 12);
  cyl(g, 0.035, 0.05, 0.12, std(0x5a7fc9, 0.6), 0, 0.83, 0, 12);
  sph(g, 0.055, std(0xf2a0c0, 0.7), 0, 0.95, 0).castShadow = false;
  return g;
}

function buildStool(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.27, 0.27, 0.06, std(COL.woodLight), 0, 0.46, 0, 20);
  cyl(g, 0.24, 0.24, 0.05, std(COL.peach), 0, 0.515, 0, 20);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.5;
    cyl(g, 0.025, 0.025, 0.46, std(COL.woodDark), 0.17 * Math.sin(a), 0.23, 0.17 * Math.cos(a), 8);
  }
  return g;
}

function buildCushion(): THREE.Group {
  const g = new THREE.Group();
  const base = cyl(g, 0.42, 0.46, 0.13, std(COL.peach), 0, 0.065, 0, 24);
  base.castShadow = false;
  cyl(g, 0.3, 0.34, 0.14, std(0xf0bd94), 0, 0.07, 0, 24).castShadow = false;
  sph(g, 0.035, std(COL.terracotta), 0, 0.15, 0).castShadow = false;
  return g;
}

function buildDeskLampItem(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.11, 0.13, 0.04, std(COL.dark, 0.5, 0.4), 0, 0.02, 0, 16);
  const stem = cyl(g, 0.016, 0.016, 0.42, std(COL.dark, 0.5, 0.4), 0.03, 0.25, 0, 8);
  stem.rotation.z = -0.15;
  const shade = cyl(g, 0.07, 0.11, 0.13, glowMat(0xfff1d6, COL.amber), 0.09, 0.48, 0);
  shade.rotation.z = -0.15;
  shade.castShadow = false;
  const pl = new THREE.PointLight(0xffc98a, 0, 3.5, 1.8);
  pl.position.set(0.09, 0.46, 0);
  pl.userData.warmLight = true;
  pl.userData.power = 3.5;
  g.add(pl);
  return g;
}

function buildNightLight(): THREE.Group {
  const g = new THREE.Group();
  cyl(g, 0.09, 0.11, 0.05, std(COL.woodLight), 0, 0.025, 0, 14);
  const dome = sph(g, 0.11, glowMat(0xffe9bb, COL.amber), 0, 0.15, 0, 1, 0.85, 1);
  dome.castShadow = false;
  const pl = new THREE.PointLight(0xffc98a, 0, 3, 1.8);
  pl.position.set(0, 0.18, 0);
  pl.userData.warmLight = true;
  pl.userData.power = 2;
  g.add(pl);
  return g;
}

function buildPlantStand(): THREE.Group {
  const g = new THREE.Group();
  const wood = std(COL.wood);
  box(g, 0.55, 0.04, 0.55, wood, 0, 0.62, 0, 0.01);
  box(g, 0.5, 0.03, 0.5, wood, 0, 0.2, 0, 0.01);
  for (const [x, z] of [[-0.23, -0.23], [0.23, -0.23], [-0.23, 0.23], [0.23, 0.23]] as const) {
    cyl(g, 0.022, 0.022, 0.62, std(COL.woodDark), x, 0.31, z, 8);
  }
  cyl(g, 0.14, 0.11, 0.2, std(COL.terracotta), 0, 0.74, 0);
  sph(g, 0.16, std(COL.leaf), 0, 0.98, 0, 0.8, 1.2, 0.8);
  sph(g, 0.11, std(COL.leafLight), 0.12, 0.88, 0.08, 0.8, 1.1, 0.8);
  cyl(g, 0.07, 0.055, 0.1, std(0x5a7fc9), -0.08, 0.27, 0.05);
  sph(g, 0.08, std(COL.leaf), -0.08, 0.38, 0.05, 0.8, 1.1, 0.8).castShadow = false;
  return g;
}

function buildRoundRug(): THREE.Group {
  const g = new THREE.Group();
  const outer = cyl(g, 1.15, 1.15, 0.03, std(0xd98d68, 0.95), 0, 0.015, 0, 36);
  outer.castShadow = false;
  const mid = cyl(g, 0.95, 0.95, 0.034, std(0xf7ecda, 0.95), 0, 0.017, 0, 36);
  mid.castShadow = false;
  const inner = cyl(g, 0.55, 0.55, 0.038, std(0xeec9b0, 0.95), 0, 0.019, 0, 36);
  inner.castShadow = false;
  return g;
}


/* ------------------------------- kitchen ------------------------------- */

function buildCounter(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.66, 0.82, 0.66, std(0x7fa8a0, 0.8), 0, 0.44, 0, 0.02);
  box(g, 1.74, 0.07, 0.74, std(0xf3e3cf, 0.55), 0, 0.9, 0, 0.015);
  for (const x of [-0.42, 0.42]) {
    box(g, 0.72, 0.62, 0.02, std(0x6d968d, 0.8), x, 0.44, 0.34, 0.01).castShadow = false;
    sph(g, 0.028, std(COL.gold, 0.4, 0.6), x + (x < 0 ? 0.28 : -0.28), 0.44, 0.37).castShadow = false;
  }
  box(g, 1.66, 0.1, 0.6, std(0x5d7d76, 0.85), 0, 0.05, 0).castShadow = false;
  // chopping board + a little fruit bowl living on top
  box(g, 0.44, 0.03, 0.3, std(COL.woodLight, 0.85), -0.45, 0.95, 0.05, 0.01).castShadow = false;
  sph(g, 0.055, std(0xe86a6a, 0.6), -0.52, 1.0, 0.02).castShadow = false;
  sph(g, 0.05, std(0xf2a65a, 0.6), -0.38, 1.0, 0.1).castShadow = false;
  cyl(g, 0.16, 0.1, 0.07, std(0xe86a8a, 0.6), 0.48, 0.97, -0.05, 18).castShadow = false;
  sph(g, 0.055, std(0xf7d774, 0.6), 0.42, 1.03, -0.08).castShadow = false;
  sph(g, 0.055, std(0xe86a6a, 0.6), 0.55, 1.03, -0.02).castShadow = false;
  sph(g, 0.05, std(0x7ba872, 0.6), 0.48, 1.06, -0.05).castShadow = false;
  return g;
}

function buildStove(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.06, 0.82, 0.72, std(0xe8e2d4, 0.5, 0.15), 0, 0.44, 0, 0.02);
  box(g, 1.1, 0.06, 0.76, std(0x2b2b33, 0.4, 0.3), 0, 0.89, 0, 0.01);
  // four burners; the front-left one glows when she cooks (scene drives
  // the material named stove-burner-glow via userData)
  const burnerMat = std(0x1c1c22, 0.5, 0.4);
  for (const [x, z] of [[-0.27, -0.18], [0.27, -0.18], [-0.27, 0.18], [0.27, 0.18]] as const) {
    cyl(g, 0.13, 0.13, 0.025, burnerMat, x, 0.93, z, 20).castShadow = false;
    cyl(g, 0.07, 0.07, 0.03, std(0x3a3a44, 0.5, 0.4), x, 0.935, z, 16).castShadow = false;
  }
  const glow = new THREE.MeshStandardMaterial({
    color: 0x552211, roughness: 0.5, emissive: 0xff5a26, emissiveIntensity: 0,
  });
  glow.userData.stoveGlow = true;
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), glow);
  glowRing.position.set(-0.27, 0.945, 0.18);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.castShadow = false;
  g.add(glowRing);
  // oven door + handle + knobs
  box(g, 0.86, 0.52, 0.03, std(0xcfc8b8, 0.45, 0.2), 0, 0.42, 0.37, 0.01).castShadow = false;
  box(g, 0.6, 0.3, 0.015, std(0x232838, 0.3, 0.3), 0, 0.44, 0.39).castShadow = false;
  const handle = cyl(g, 0.018, 0.018, 0.8, std(0x9aa4b5, 0.35, 0.7), 0, 0.72, 0.42, 10);
  handle.rotation.z = Math.PI / 2;
  handle.castShadow = false;
  for (let i = 0; i < 4; i++) {
    cyl(g, 0.032, 0.032, 0.04, std(0x2b2b33, 0.5), -0.36 + i * 0.24, 0.8, 0.38, 12).rotation.x = Math.PI / 2;
  }
  // a kettle waiting on the back burner
  const kettle = new THREE.Group();
  kettle.position.set(0.27, 0.95, -0.18);
  g.add(kettle);
  sph(kettle, 0.13, std(0x7fb2f0, 0.35, 0.5), 0, 0.1, 0, 1, 0.85, 1).castShadow = false;
  const spout = cyl(kettle, 0.02, 0.035, 0.16, std(0x5a8fd8, 0.35, 0.5), 0.13, 0.14, 0, 8);
  spout.rotation.z = -0.7;
  spout.castShadow = false;
  const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 18, Math.PI), std(0x2b2b33, 0.5));
  kHandle.position.y = 0.2;
  kHandle.castShadow = false;
  kettle.add(kHandle);
  return g;
}

function buildFridge(): THREE.Group {
  const g = new THREE.Group();
  box(g, 0.96, 1.96, 0.8, std(0xdfe9ee, 0.4, 0.1), 0, 0.98, 0, 0.04);
  // interior revealed when the door opens: shelves with food + cold light
  box(g, 0.8, 1.7, 0.03, std(0xf4fbff, 0.6), 0, 1.02, 0.36).castShadow = false;
  const coldMat = new THREE.MeshStandardMaterial({
    color: 0xdff4ff, roughness: 0.5, emissive: 0x9fd8ff, emissiveIntensity: 0.25,
  });
  coldMat.userData.fridgeLight = true;
  const cold = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.6), coldMat);
  cold.position.set(0, 1.02, 0.38);
  g.add(cold);
  for (const y of [0.55, 0.95, 1.35]) {
    box(g, 0.74, 0.03, 0.05, std(0xffffff, 0.5), 0, y, 0.4).castShadow = false;
  }
  const foods: Array<[number, number, number, number]> = [
    [-0.22, 0.66, 0xe86a8a, 0.09], [0.05, 0.66, 0xf7d774, 0.08], [0.26, 0.64, 0x7ba872, 0.07],
    [-0.18, 1.06, 0xffffff, 0.1], [0.16, 1.05, 0xf2a65a, 0.08],
    [-0.2, 1.46, 0xc96f5a, 0.08], [0.12, 1.47, 0x9fd0ff, 0.09],
  ];
  for (const [x, y, c, r] of foods) sph(g, r, std(c, 0.65), x, y, 0.4, 1, 0.9, 0.6).castShadow = false;
  // door on a left pivot (scene swings it: name fridge-door)
  const pivot = new THREE.Group();
  pivot.name = "fridge-door";
  pivot.position.set(-0.48, 0, 0.42);
  g.add(pivot);
  box(pivot, 0.94, 1.9, 0.07, std(0xeaf2f5, 0.38, 0.12), 0.47, 0.98, 0, 0.03);
  box(pivot, 0.94, 0.025, 0.075, std(0xb9c9d2, 0.5), 0.47, 1.42, 0).castShadow = false;
  const handle = cyl(pivot, 0.02, 0.02, 0.55, std(0x9aa4b5, 0.35, 0.7), 0.86, 1.05, 0.09, 10);
  handle.castShadow = false;
  // magnets + a shopping list on the door
  box(pivot, 0.24, 0.32, 0.012, std(0xffffff, 0.9), 0.34, 1.62, 0.045).castShadow = false;
  for (const [x, y, c] of [[0.24, 1.76, 0xe86a8a], [0.62, 1.7, 0xf7d774], [0.55, 0.62, 0x7fb2f0], [0.3, 0.5, 0x7ba872]] as const) {
    sph(pivot, 0.028, std(c, 0.5), x, y, 0.05, 1, 1, 0.5).castShadow = false;
  }
  sph(pivot, 0.09, std(0xf2a0c0, 0.7), 0.68, 1.78, 0.05, 1.15, 0.8, 0.35).castShadow = false;
  return g;
}

function buildSink(): THREE.Group {
  const g = new THREE.Group();
  box(g, 1.06, 0.82, 0.72, std(0x7fa8a0, 0.8), 0, 0.44, 0, 0.02);
  box(g, 1.12, 0.06, 0.78, std(0xf3e3cf, 0.55), 0, 0.89, 0, 0.015);
  box(g, 0.78, 0.05, 0.5, std(0xb9c9d2, 0.35, 0.5), 0, 0.9, 0.02, 0.01).castShadow = false;
  box(g, 0.66, 0.04, 0.4, std(0x8fb8cc, 0.25, 0.3), 0, 0.915, 0.02).castShadow = false;
  // faucet: riser + curved spout + handles
  cyl(g, 0.03, 0.04, 0.34, std(0x9aa4b5, 0.3, 0.75), 0, 1.08, -0.28, 12).castShadow = false;
  const spout = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 20, Math.PI / 2), std(0x9aa4b5, 0.3, 0.75));
  spout.position.set(0, 1.25, -0.12);
  spout.rotation.y = Math.PI / 2;
  spout.castShadow = false;
  g.add(spout);
  cyl(g, 0.022, 0.026, 0.1, std(0x9aa4b5, 0.3, 0.75), 0, 1.2, 0.04, 10).castShadow = false;
  for (const side of [-1, 1] as const) {
    sph(g, 0.04, std(side < 0 ? 0xe86a6a : 0x5a8fd8, 0.5), 0.2 * side, 0.96, -0.28).castShadow = false;
  }
  // dishes drying beside the basin + a sponge
  cyl(g, 0.11, 0.09, 0.02, std(0xffffff, 0.5), -0.42, 0.95, 0.12, 18).castShadow = false;
  cyl(g, 0.09, 0.07, 0.02, std(0xf6d9e8, 0.5), -0.42, 0.975, 0.12, 18).castShadow = false;
  box(g, 0.13, 0.045, 0.09, std(0xf7d774, 0.95), 0.42, 0.945, 0.14, 0.01).castShadow = false;
  box(g, 0.7, 0.58, 0.02, std(0x6d968d, 0.8), 0, 0.44, 0.37, 0.01).castShadow = false;
  return g;
}


/** Automatic pet feeder: translucent hopper full of kibble over a
    chute and bowl. Scene drives the named parts: feeder-food (stock
    level), feeder-bowl-food (a dispensed portion), feeder-light
    (stock status), feeder-xmas (wreath + bow, Christmas decor only).
    Local +z is the bowl/front side. */
function buildPetFeeder(): THREE.Group {
  const g = new THREE.Group();
  const body = std(0xf2ead8, 0.55);
  const accent = std(0x7fb5a8, 0.5);
  // base tray the bowl sits in
  box(g, 0.68, 0.09, 0.6, accent, 0, 0.045, 0.02, 0.03);
  box(g, 0.6, 0.05, 0.5, std(0x5d8a80, 0.6), 0, 0.11, 0.02, 0.02).castShadow = false;
  // hopper body (back half) with a rounded lid and carry handle
  box(g, 0.56, 0.62, 0.4, body, 0, 0.45, -0.08, 0.05);
  const lid = cyl(g, 0.3, 0.3, 0.09, accent, 0, 0.8, -0.08, 24);
  lid.scale.z = 0.72;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 20, Math.PI), accent);
  handle.position.set(0, 0.85, -0.08);
  handle.castShadow = false;
  g.add(handle);
  // see-through front window showing the kibble stock level
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xbfe0ea, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.38,
  });
  const win = box(g, 0.4, 0.44, 0.02, windowMat, 0, 0.48, 0.13, 0.01);
  win.castShadow = false;
  const food = box(g, 0.36, 0.4, 0.03, std(0xa86a34, 0.95), 0, 0.46, 0.115, 0.01);
  food.name = "feeder-food";
  food.castShadow = false;
  // a few kibble pellets pressed against the window
  for (let i = 0; i < 10; i++) {
    const px = -0.14 + (i % 5) * 0.07;
    const py = 0.32 + Math.floor(i / 5) * 0.16 + (i % 2) * 0.03;
    sph(g, 0.026, std(i % 2 ? 0x8a5a2e : 0xc98f4e, 0.95), px, py, 0.135, 1, 0.85, 0.5).castShadow = false;
  }
  // chute from hopper down to the bowl
  const chute = box(g, 0.3, 0.3, 0.06, accent, 0, 0.26, 0.16, 0.02);
  chute.rotation.x = 0.5;
  // bowl with a dispensed portion (hidden until it dispenses)
  cyl(g, 0.21, 0.14, 0.11, std(0xf2a65a, 0.5), 0, 0.17, 0.22, 22);
  const portion = sph(g, 0.15, std(0xa86a34, 0.95), 0, 0.23, 0.22, 1, 0.42, 1);
  portion.name = "feeder-bowl-food";
  portion.castShadow = false;
  portion.visible = false;
  // status light + paw badge on the front
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xd8f4d8, emissive: 0x5ab06a, emissiveIntensity: 1.4, roughness: 0.35,
  });
  const light = sph(g, 0.032, lightMat, 0.2, 0.68, 0.13, 1, 1, 0.55);
  light.name = "feeder-light";
  light.castShadow = false;
  sph(g, 0.045, accent, -0.19, 0.66, 0.13, 1, 0.9, 0.45).castShadow = false;
  for (const dx of [-0.055, 0, 0.055]) {
    sph(g, 0.02, accent, -0.19 + dx, 0.725, 0.13, 1, 1, 0.45).castShadow = false;
  }
  // Christmas wreath + red bow on the hopper front (scene toggles it)
  const xmas = new THREE.Group();
  xmas.name = "feeder-xmas";
  xmas.position.set(0, 0.52, 0.16);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.04, 10, 24), std(0x3f7a4a, 0.9));
  wreath.castShadow = false;
  xmas.add(wreath);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    sph(xmas, 0.02, std(i % 2 ? 0xd95763 : 0xffd98a, 0.45), Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.035).castShadow = false;
  }
  const bowMat = std(0xc93a3a, 0.6);
  for (const side of [-1, 1]) {
    const loop = sph(xmas, 0.045, bowMat, 0.05 * side, -0.14, 0.03, 1.25, 0.75, 0.5);
    loop.rotation.z = -0.5 * side;
    loop.castShadow = false;
  }
  sph(xmas, 0.026, bowMat, 0, -0.14, 0.045).castShadow = false;
  g.add(xmas);
  return g;
}

/** 大橘's cat bed: a round rust-coloured nest with a cream cushion,
    a paw print on the rim and a little fish toy that never stays put. */
/** Woven upholstery fabric in a given base colour. */
function fabricMat(hex: string): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.05)";
    ctx.fillRect(0, y, 128, 1.4);
  }
  for (let x = 0; x < 128; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.04)";
    ctx.fillRect(x, 0, 1.4, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.98, envMapIntensity: 0.25 });
}

function buildCatBed(): THREE.Group {
  const g = new THREE.Group();
  const rust = fabricMat("#b0714f");
  const peach = fabricMat("#c98f66");
  const cream = fabricMat("#e9dcc4");
  cyl(g, 0.5, 0.54, 0.16, rust, 0, 0.08, 0, 28);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.115, 14, 32), peach);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.17;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);
  cyl(g, 0.4, 0.42, 0.11, cream, 0, 0.13, 0, 28);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 36), fabricMat("#d8c8a8"));
  seam.rotation.x = Math.PI / 2;
  seam.position.y = 0.185;
  seam.castShadow = false;
  g.add(seam);
  sph(g, 0.028, std(0xb0714f, 0.9), 0, 0.185, 0, 1, 0.45, 1).castShadow = false;
  // a folded blanket draped over the back rim
  const blanket = box(g, 0.42, 0.05, 0.3, fabricMat("#7d9b94"), -0.18, 0.27, -0.34, 0.02);
  blanket.rotation.x = 0.5;
  blanket.rotation.z = 0.12;
  // paw print pressed into the front rim
  const pawMat = std(0x9a6a4c, 0.95);
  sph(g, 0.055, pawMat, 0, 0.16, 0.52, 1, 0.85, 0.4).castShadow = false;
  for (const dx of [-0.075, -0.025, 0.025, 0.075]) {
    sph(g, 0.026, pawMat, dx, 0.235, 0.5, 1, 1, 0.4).castShadow = false;
  }
  // the fish toy, kicked out of the nest as usual
  const toy = new THREE.Group();
  toy.position.set(0.48, 0.05, 0.42);
  toy.rotation.y = -0.7;
  g.add(toy);
  sph(toy, 0.07, std(0x7fb5a8, 0.8), 0, 0, 0, 1.7, 0.75, 0.65);
  const toyTail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 10), std(0x5d8a80, 0.8));
  toyTail.position.set(-0.15, 0, 0);
  toyTail.rotation.z = Math.PI / 2;
  toyTail.castShadow = true;
  toy.add(toyTail);
  sph(toy, 0.016, std(0x26355e, 0.4), 0.075, 0.02, 0.04).castShadow = false;
  return g;
}

export function buildFurniture(type: string): THREE.Group {
  switch (type) {
    case "bed": return buildBed();
    case "nightstand": return buildNightstand();
    case "desk": return buildDesk();
    case "chair": return buildChair();
    case "bookshelf": return buildBookshelf();
    case "floorlamp": return buildFloorLamp();
    case "beanbag": return buildBeanbag();
    case "roundtable": return buildRoundTable();
    case "plantbig": return buildPlant(true);
    case "plantsmall": return buildPlant(false);
    case "rug": return buildRug();
    case "sofa": return buildSofa();
    case "armchair": return buildArmchair();
    case "coffeetable": return buildCoffeeTable();
    case "tvstand": return buildTvStand();
    case "wardrobe": return buildWardrobe();
    case "storagebox": return buildStorageBox();
    case "diningtable": return buildDiningTable();
    case "stool": return buildStool();
    case "cushion": return buildCushion();
    case "desklamp": return buildDeskLampItem();
    case "nightlight": return buildNightLight();
    case "plantstand": return buildPlantStand();
    case "roundrug": return buildRoundRug();
    case "counter": return buildCounter();
    case "stove": return buildStove();
    case "fridge": return buildFridge();
    case "sink": return buildSink();
    case "petfeeder": return buildPetFeeder();
    case "catbed": return buildCatBed();
    default: {
      const g = new THREE.Group();
      box(g, 0.6, 0.6, 0.6, std(COL.peach), 0, 0.3, 0, 0.05);
      return g;
    }
  }
}

/* ------------------------------- character ------------------------------- */

export interface CharacterRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  /** Blink lids: thin skin shells over the painted eyes; scale.y ≈ 0 is
      open, 1 is fully closed. The scene drives them for blinking. */
  eyeL: THREE.Group;
  eyeR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  tail: THREE.Group;
  hairSway: THREE.Group;
}

export function buildCharacter(): CharacterRig {
  const group = new THREE.Group();
  group.scale.setScalar(0.95);
  const body = new THREE.Group();
  group.add(body);
  const hair = hairMat();
  const dressMat = std(COL.dress, 0.7);

  // legs (pivot at hip): white socks with a lace ring, strapped mary janes
  function leg(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(0.11 * side, 0.46, 0);
    body.add(pivot);
    cyl(pivot, 0.055, 0.05, 0.36, std(0xffffff), 0, -0.18, 0, 10);
    const lace = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 18), std(COL.white));
    lace.position.set(0, -0.05, 0);
    lace.rotation.x = Math.PI / 2;
    pivot.add(lace);
    box(pivot, 0.15, 0.09, 0.25, std(COL.dark), 0, -0.42, 0.04, 0.03);
    box(pivot, 0.155, 0.028, 0.05, std(COL.dark), 0, -0.375, 0.05);
    sph(pivot, 0.014, std(COL.gold, 0.4, 0.6), 0, -0.375, 0.078).castShadow = false;
    return pivot;
  }
  const legL = leg(-1);
  const legR = leg(1);

  // dress: navy cone skirt, a white petticoat peeking out at the hem, and
  // the apron with a scalloped trim and a bow at the back waist
  const skirt = cyl(body, 0.2, 0.42, 0.48, dressMat, 0, 0.68, 0, 28);
  skirt.scale.z = 0.92;
  const petticoat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.415, 0.45, 0.09, 28, 1, true),
    new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.95, side: THREE.DoubleSide }),
  );
  petticoat.position.set(0, 0.46, 0);
  petticoat.scale.z = 0.92;
  petticoat.castShadow = true;
  body.add(petticoat);
  const apronGeo = new THREE.CylinderGeometry(0.215, 0.425, 0.42, 24, 1, true, -0.675, 1.35);
  const apron = new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({
    color: COL.white, roughness: 0.9, side: THREE.DoubleSide,
  }));
  apron.position.set(0, 0.66, 0.005);
  apron.castShadow = true;
  body.add(apron);
  for (let i = 0; i < 5; i++) {
    const a = -0.55 + i * 0.275;
    sph(body, 0.026, std(COL.white), 0.432 * Math.sin(a), 0.465, 0.432 * Math.cos(a)).castShadow = false;
  }
  box(body, 0.3, 0.045, 0.02, std(COL.white), 0, 0.88, 0.195, 0.005);
  const backBowMat = std(COL.hairLight, 0.7);
  for (const side of [-1, 1] as const) {
    const wing = sph(body, 0.06, backBowMat, 0.065 * side, 0.9, -0.225, 1.25, 0.65, 0.45);
    wing.rotation.z = side * -0.4;
  }
  sph(body, 0.032, backBowMat, 0, 0.9, -0.235);
  cyl(body, 0.17, 0.205, 0.28, dressMat, 0, 1.02, 0, 24);
  box(body, 0.27, 0.26, 0.025, std(COL.white), 0, 1.03, 0.185, 0.01);
  // collar + flaps + chest bow
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.04, 10, 24), std(COL.white));
  collar.position.set(0, 1.16, 0);
  collar.rotation.x = Math.PI / 2;
  body.add(collar);
  for (const side of [-1, 1] as const) {
    const flap = box(body, 0.11, 0.05, 0.02, std(COL.white), 0.075 * side, 1.13, 0.175, 0.005);
    flap.rotation.x = -0.3;
    flap.rotation.z = side * -0.25;
  }
  const bowMat = std(COL.red, 0.65);
  const bowL = sph(body, 0.055, bowMat, -0.06, 1.1, 0.215, 1.3, 0.7, 0.5);
  bowL.rotation.z = 0.5;
  const bowR = sph(body, 0.055, bowMat, 0.06, 1.1, 0.215, 1.3, 0.7, 0.5);
  bowR.rotation.z = -0.5;
  sph(body, 0.035, bowMat, 0, 1.1, 0.225);

  // puff sleeves at the shoulders, then arms (pivot at shoulder) with a
  // white cuff and a skin hand
  for (const side of [-1, 1] as const) {
    sph(body, 0.105, dressMat, 0.205 * side, 1.09, 0, 1, 0.9, 1);
  }
  function arm(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(0.23 * side, 1.1, 0);
    pivot.rotation.z = side * 0.22;
    body.add(pivot);
    cyl(pivot, 0.078, 0.062, 0.22, dressMat, 0, -0.09, 0, 12);
    cyl(pivot, 0.066, 0.07, 0.06, std(COL.white), 0, -0.21, 0, 12);
    sph(pivot, 0.058, std(COL.skin), 0, -0.3, 0);
    return pivot;
  }
  const armL = arm(-1);
  const armR = arm(1);

  // whale tail behind the skirt, in the same gradient hair material
  const tail = new THREE.Group();
  tail.position.set(0, 0.6, -0.3);
  body.add(tail);
  const stem = cyl(tail, 0.05, 0.035, 0.42, hair, 0, -0.05, -0.16, 10);
  stem.rotation.x = 1.1;
  const flukeL = sph(tail, 0.16, hair, -0.13, -0.13, -0.36, 1.3, 0.28, 0.75);
  flukeL.rotation.y = 0.55;
  const flukeR = sph(tail, 0.16, hair, 0.13, -0.13, -0.36, 1.3, 0.28, 0.75);
  flukeR.rotation.y = -0.55;

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.18, 0);
  body.add(head);
  const hairSway = new THREE.Group();
  head.add(hairSway);
  // layered back hair: a main mass plus a wider fall reaching her waist,
  // both clear of the face (front extent stays behind the face surface)
  sph(hairSway, 0.37, hair, 0, 0.14, -0.115, 1.04, 1.32, 1.0);
  sph(hairSway, 0.34, hair, 0, -0.28, -0.14, 1.18, 1.05, 0.92);
  sph(head, 0.35, std(COL.skin), 0, 0.3, 0);
  // the painted face on a shell hugging the head's front
  const faceShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.3585, 40, 28, Math.PI / 2 - 0.85, 1.7, 0.88, 1.74),
    new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.85, alphaTest: 0.08 }),
  );
  faceShell.position.set(0, 0.3, 0);
  head.add(faceShell);
  // blink lids: skin shells hinged above each painted eye
  function lid(side: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(0.125 * side, 0.405, 0.312);
    pivot.rotation.x = -0.18;
    pivot.rotation.y = side * -0.35;
    pivot.scale.y = 0.03;
    head.add(pivot);
    const geo = new THREE.PlaneGeometry(0.13, 0.16);
    geo.translate(0, -0.08, 0);
    const mesh = new THREE.Mesh(geo, std(COL.skin));
    mesh.position.z = 0.004;
    mesh.castShadow = false;
    pivot.add(mesh);
    box(pivot, 0.12, 0.012, 0.004, std(0x141c30, 0.5), 0, -0.158, 0.006).castShadow = false;
    return pivot;
  }
  const eyeL = lid(-1);
  const eyeR = lid(1);
  // blunt fringe: a cap whose rim sits clean at brow height
  const bangs = new THREE.Mesh(
    new THREE.SphereGeometry(0.368, 28, 18, 0, Math.PI * 2, 0, 1.21),
    hair,
  );
  bangs.position.set(0, 0.345, 0.012);
  bangs.rotation.x = 0.04;
  bangs.castShadow = true;
  head.add(bangs);
  // long side locks flowing to her waist, tips melting pale
  for (const side of [-1, 1] as const) {
    cyl(hairSway, 0.078, 0.042, 0.66, hair, 0.315 * side, -0.02, 0.045, 12);
    const tip = cyl(hairSway, 0.042, 0.004, 0.16, hair, 0.315 * side, -0.43, 0.045, 12);
    tip.castShadow = false;
  }
  // whale-fin ears with a pale inner fin
  for (const side of [-1, 1] as const) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 12), hair);
    fin.position.set(0.335 * side, 0.55, -0.01);
    fin.rotation.z = side * -0.85;
    fin.scale.z = 0.42;
    fin.castShadow = true;
    head.add(fin);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 10), std(COL.hairLight, 0.6));
    inner.position.set(0.33 * side, 0.545, 0.025);
    inner.rotation.z = side * -0.85;
    inner.scale.z = 0.4;
    head.add(inner);
  }
  // maid headdress: a white band riding ON the hair cap (radius larger
  // than the cap, or it would sink inside it), with a frill of beads
  const bandMesh = new THREE.Mesh(new THREE.TorusGeometry(0.378, 0.05, 10, 28, Math.PI), std(COL.white));
  bandMesh.position.set(0, 0.35, 0.012);
  bandMesh.rotation.x = -0.12;
  bandMesh.castShadow = true;
  head.add(bandMesh);
  for (let i = 0; i < 9; i++) {
    const a = (Math.PI * (15 + i * 18.75)) / 180;
    sph(head, 0.042, std(COL.white), 0.378 * Math.cos(a), 0.35 + 0.378 * Math.sin(a), 0.055, 1, 1, 0.7).castShadow = false;
  }
  // ahoge
  const ahoge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 20, Math.PI * 1.15), std(COL.hairDeep));
  ahoge.position.set(0.02, 0.72, 0);
  ahoge.rotation.z = 0.5;
  head.add(ahoge);

  return { group, body, head, eyeL, eyeR, armL, armR, legL, legR, tail, hairSway };
}

/* -------------------------------- whale form ------------------------------ */

export interface WhaleRig {
  group: THREE.Group;
  tail: THREE.Group;
  bodyMesh: THREE.Mesh;
}

export function buildWhale(): WhaleRig {
  const group = new THREE.Group();
  const blue = hairMat();
  const bodyMesh = sph(group, 0.62, blue, 0, 0.52, 0, 1.18, 0.8, 0.88);
  sph(group, 0.56, std(0xeaf2ff, 0.7), 0, 0.4, 0.06, 1.05, 0.62, 0.8);
  // eyes + blush on the front
  const whaleBlush = new THREE.MeshStandardMaterial({ color: COL.pink, roughness: 1, transparent: true, opacity: 0.55 });
  for (const side of [-1, 1] as const) {
    sph(group, 0.045, std(0x26355e, 0.35), 0.3 * side, 0.62, 0.47).castShadow = false;
    sph(group, 0.055, whaleBlush, 0.42 * side, 0.52, 0.4, 1, 0.6, 0.3).castShadow = false;
    const fin = sph(group, 0.2, blue, 0.62 * side, 0.35, 0.05, 1.1, 0.25, 0.6);
    fin.rotation.z = side * -0.5;
  }
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), blue);
  dorsal.position.set(0, 1.05, -0.15);
  dorsal.rotation.x = -0.4;
  dorsal.castShadow = true;
  group.add(dorsal);
  // tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.55, -0.95);
  group.add(tail);
  const stem = cyl(tail, 0.09, 0.06, 0.4, blue, 0, 0, -0.15, 10);
  stem.rotation.x = Math.PI / 2;
  const fL = sph(tail, 0.24, blue, -0.2, 0.02, -0.42, 1.25, 0.25, 0.8);
  fL.rotation.y = 0.5;
  const fR = sph(tail, 0.24, blue, 0.2, 0.02, -0.42, 1.25, 0.25, 0.8);
  fR.rotation.y = -0.5;
  // she keeps the maid headdress, even as a whale
  cyl(group, 0.2, 0.22, 0.05, std(COL.white), 0, 1.08, 0.18, 20).rotation.x = 0.2;
  return { group, tail, bodyMesh };
}

/* ---------------------------------- pets ---------------------------------- */

export interface PetRig {
  group: THREE.Group;
  tail: THREE.Object3D | null;
  fish: THREE.Object3D | null;
}

export function buildBaize(): PetRig {
  const group = new THREE.Group();
  const fur = std(0xf4f1ea, 0.95);
  const bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.3, 6, 14), fur);
  bodyMesh.rotation.z = Math.PI / 2;
  bodyMesh.position.y = 0.34;
  bodyMesh.castShadow = true;
  group.add(bodyMesh);
  sph(group, 0.175, fur, 0, 0.44, 0.3);
  // ears + golden horn
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), fur);
    ear.position.set(0.1 * side, 0.6, 0.28);
    ear.rotation.z = side * -0.3;
    group.add(ear);
  }
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 8), std(COL.gold, 0.35, 0.7));
  horn.position.set(0, 0.62, 0.36);
  horn.rotation.x = 0.35;
  group.add(horn);
  // teal mane
  sph(group, 0.16, std(COL.teal), 0, 0.42, 0.16, 1.05, 1.0, 0.8);
  for (const side of [-1, 1] as const) {
    sph(group, 0.032, std(0x26355e, 0.4), 0.07 * side, 0.47, 0.45).castShadow = false;
  }
  for (const [x, z] of [[-0.1, 0.14], [0.1, 0.14], [-0.1, -0.16], [0.1, -0.16]] as const) {
    cyl(group, 0.035, 0.03, 0.2, fur, x, 0.1, z, 8);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.42, -0.32);
  group.add(tail);
  sph(tail, 0.09, fur, 0, 0.08, -0.08, 0.8, 1.3, 0.8);
  return { group, tail, fish: null };
}

export function buildFishPet(): PetRig {
  const group = new THREE.Group();
  cyl(group, 0.2, 0.24, 0.08, std(COL.woodDark), 0, 0.04, 0);
  const glass = new THREE.MeshStandardMaterial({
    color: 0xbcd8ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.32,
  });
  const bowl = sph(group, 0.3, glass, 0, 0.38, 0);
  bowl.castShadow = false;
  sph(group, 0.27, new THREE.MeshStandardMaterial({
    color: 0x6fb3e8, roughness: 0.2, transparent: true, opacity: 0.5,
  }), 0, 0.36, 0).castShadow = false;
  const fish = new THREE.Group();
  fish.position.set(0, 0.38, 0);
  group.add(fish);
  sph(fish, 0.075, std(0xf28c4a, 0.55), 0, 0, 0, 1.5, 0.8, 0.7);
  const ftail = sph(fish, 0.06, std(0xf2a65a, 0.55), -0.13, 0, 0, 0.5, 1.0, 0.9);
  ftail.castShadow = false;
  sph(fish, 0.018, std(0x26355e, 0.4), 0.07, 0.02, 0.045).castShadow = false;
  // a sprig of plant in the bowl
  sph(group, 0.05, std(COL.leaf), -0.12, 0.55, -0.05, 0.7, 1.4, 0.7).castShadow = false;
  return { group, tail: null, fish };
}

/* ------------------------------ 大橘 the cat ------------------------------ */

export interface CatRig {
  group: THREE.Group;
  /** Pitches/scales for sit, sleep-curl, stretch and breathing. */
  body: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  legs: THREE.Group[]; // FL, FR, BL, BR — pivot at the shoulder/hip
  eyes: THREE.Group[]; // scale.y ~0 = closed (blink / sleep)
  ears: THREE.Group[];
}

/* Painted tabby fur. One canvas per body region, because each geometry
   wraps UVs differently: the torso capsule takes stripes as bands along
   its length, the head sphere gets the forehead "M" and cheek lines at
   the face centre (sphere u=0.25 faces +z), legs take rings, and the
   tail tube takes bands along u. Strokes are short, broken and uneven
   on purpose — real mackerel tabby markings never line up cleanly. */
function furCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Thousands of short hair strokes so flat colour reads as coat. */
function furStrokes(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  cols: string[], count: number, len: number, vertical = true,
) {
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const l = len * (0.5 + Math.random());
    const drift = (Math.random() - 0.5) * 3;
    ctx.strokeStyle = cols[i % cols.length]!;
    ctx.globalAlpha = 0.05 + Math.random() * 0.1;
    ctx.lineWidth = 1 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (vertical) ctx.lineTo(x + drift, y + l);
    else ctx.lineTo(x + l, y + drift);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const FUR_BASE = "#e08e45";
const FUR_LIGHT = "#eda95e";
const FUR_DARK = "#b4652a";
const FUR_DEEP = "#96501f";
const FUR_CREAM = "#f6e8d2";

function catBodyTexture(): THREE.CanvasTexture {
  const [c, ctx] = furCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, FUR_LIGHT);
  grad.addColorStop(0.55, FUR_BASE);
  grad.addColorStop(1, "#d98a42");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  // mackerel stripes: broken wavy bands across the back and flanks
  for (const [by, bw] of [[52, 26], [128, 20], [205, 30], [292, 22], [372, 28], [448, 20]] as const) {
    for (let x = -10; x < 512; x += 7) {
      if (Math.random() < 0.16) continue; // broken stripe
      const wob = Math.sin(x * 0.02 + by) * 7 + (Math.random() - 0.5) * 6;
      ctx.strokeStyle = Math.random() < 0.3 ? FUR_DEEP : FUR_DARK;
      ctx.globalAlpha = 0.32 + Math.random() * 0.3;
      ctx.lineWidth = 4.5 + Math.random() * 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, by + wob - bw / 2);
      ctx.lineTo(x + (Math.random() - 0.5) * 5, by + wob + bw / 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  furStrokes(ctx, 512, 512, [FUR_LIGHT, FUR_DARK, "#f2bc7e", FUR_BASE], 5200, 13);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function catHeadTexture(): THREE.CanvasTexture {
  const [c, ctx] = furCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, FUR_LIGHT);
  grad.addColorStop(0.6, FUR_BASE);
  grad.addColorStop(1, "#dd9046");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  // face centre sits at canvas x=128 (sphere u=0.25 → +z)
  const cx = 128;
  ctx.strokeStyle = FUR_DARK;
  ctx.lineCap = "round";
  // forehead "M": two outer strokes and a shorter middle pair
  for (const [dx, top, bot, lw] of [
    [-46, 96, 196, 9], [-16, 84, 188, 8], [16, 84, 188, 8], [46, 96, 196, 9],
  ] as const) {
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx + dx, top);
    ctx.quadraticCurveTo(cx + dx * 1.12, (top + bot) / 2, cx + dx * 0.92, bot);
    ctx.stroke();
  }
  // cheek stripes sweeping back from the eyes
  for (const side of [-1, 1] as const) {
    for (const [dy, len] of [[252, 74], [282, 86], [312, 66]] as const) {
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + side * 52, dy);
      ctx.quadraticCurveTo(cx + side * (52 + len * 0.6), dy + 8, cx + side * (52 + len), dy + 20);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // pale muzzle patch the geometry pads sit on
  const muzzle = ctx.createRadialGradient(cx, 330, 8, cx, 330, 86);
  muzzle.addColorStop(0, "rgba(246,232,210,0.95)");
  muzzle.addColorStop(0.7, "rgba(246,232,210,0.55)");
  muzzle.addColorStop(1, "rgba(246,232,210,0)");
  ctx.fillStyle = muzzle;
  ctx.beginPath();
  ctx.ellipse(cx, 330, 86, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  furStrokes(ctx, 512, 512, [FUR_LIGHT, FUR_DARK, "#f2bc7e"], 3800, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function catLegTexture(): THREE.CanvasTexture {
  const [c, ctx] = furCanvas(256, 256);
  ctx.fillStyle = FUR_BASE;
  ctx.fillRect(0, 0, 256, 256);
  // tabby leg bars
  for (const by of [40, 96, 150]) {
    for (let x = 0; x < 256; x += 6) {
      if (Math.random() < 0.2) continue;
      ctx.strokeStyle = FUR_DARK;
      ctx.globalAlpha = 0.35 + Math.random() * 0.25;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, by - 9 + (Math.random() - 0.5) * 4);
      ctx.lineTo(x, by + 9 + (Math.random() - 0.5) * 4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  furStrokes(ctx, 256, 256, [FUR_LIGHT, FUR_DARK, "#f2bc7e"], 2000, 11);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function catTailTexture(): THREE.CanvasTexture {
  const [c, ctx] = furCanvas(512, 128);
  ctx.fillStyle = FUR_BASE;
  ctx.fillRect(0, 0, 512, 128);
  // rings along the tail (u runs base → tip), cream tip at the end
  for (const bx of [86, 168, 252, 336]) {
    for (let y = 0; y < 128; y += 5) {
      if (Math.random() < 0.14) continue;
      ctx.strokeStyle = FUR_DARK;
      ctx.globalAlpha = 0.4 + Math.random() * 0.3;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx - 13 + (Math.random() - 0.5) * 5, y);
      ctx.lineTo(bx + 13 + (Math.random() - 0.5) * 5, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  const tip = ctx.createLinearGradient(408, 0, 512, 0);
  tip.addColorStop(0, "rgba(246,232,210,0)");
  tip.addColorStop(0.45, "rgba(246,232,210,0.9)");
  tip.addColorStop(1, FUR_CREAM);
  ctx.fillStyle = tip;
  ctx.fillRect(408, 0, 104, 128);
  furStrokes(ctx, 512, 128, [FUR_LIGHT, FUR_DARK, "#f2bc7e"], 1800, 12, false);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function catCreamTexture(): THREE.CanvasTexture {
  const [c, ctx] = furCanvas(256, 256);
  ctx.fillStyle = FUR_CREAM;
  ctx.fillRect(0, 0, 256, 256);
  furStrokes(ctx, 256, 256, ["#fff6e6", "#ecd9ba", "#f9efdc"], 2200, 11);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Fur material: painted coat + a soft sheen so light catches the guard
    hairs at grazing angles the way it does on a real cat. */
function furMat(map: THREE.CanvasTexture): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map,
    roughness: 0.94,
    sheen: 0.55,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffd9ae),
    envMapIntensity: 0.35,
  });
}

/**
 * 大橘: a chubby orange tabby tom, procedural like the rest of the cast.
 * Painted mackerel-tabby coat, jowly cheeks, amber-green almond eyes
 * with slit pupils, whisker pads, white socks and a ringed tail with a
 * cream tip. Local +z is forward. The scene drives the rig parts for
 * walking, sitting, grooming, eating and curling up asleep.
 */
export function buildOrangeCat(): CatRig {
  const group = new THREE.Group();
  const bodyFur = furMat(catBodyTexture());
  const headFur = furMat(catHeadTexture());
  const legFur = furMat(catLegTexture());
  const tailFur = furMat(catTailTexture());
  const creamFur = furMat(catCreamTexture());
  const noseMat = std(0xc47a68, 0.55);
  const innerEarMat = std(0xd9a08e, 0.9);

  const body = new THREE.Group();
  group.add(body);
  // torso: a capsule along the spine so the tabby bands wrap the flanks
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.275, 0.36, 8, 24), bodyFur);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.37, -0.02);
  torso.scale.set(1.06, 1, 0.94);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);
  // chest, sagging belly pouch and big hindquarters — the 大橘 silhouette
  sph(body, 0.24, bodyFur, 0, 0.36, 0.24, 0.98, 0.95, 0.95);
  sph(body, 0.25, creamFur, 0, 0.23, 0.0, 0.92, 0.72, 1.25);
  sph(body, 0.17, creamFur, 0, 0.3, 0.34, 0.85, 1.05, 0.7); // chest bib
  for (const side of [-1, 1] as const) {
    sph(body, 0.205, bodyFur, 0.2 * side, 0.33, -0.27, 0.82, 1.0, 1.18); // haunch
    sph(body, 0.15, bodyFur, 0.19 * side, 0.38, 0.2, 0.8, 0.95, 1.0); // shoulder
  }

  const head = new THREE.Group();
  head.position.set(0, 0.57, 0.4);
  body.add(head);
  sph(head, 0.215, headFur, 0, 0, 0, 1.1, 0.94, 0.96);
  // tomcat jowls and a short muzzle with whisker pads
  for (const side of [-1, 1] as const) {
    sph(head, 0.115, headFur, 0.14 * side, -0.07, 0.05, 0.9, 0.95, 1.0);
    sph(head, 0.062, creamFur, 0.055 * side, -0.075, 0.165, 1.05, 0.8, 0.85);
  }
  sph(head, 0.055, creamFur, 0, -0.145, 0.13, 1.0, 0.72, 0.9); // chin
  // nose leather, philtrum and the two-lobed mouth line
  const nose = sph(head, 0.03, noseMat, 0, -0.028, 0.212, 1.3, 0.78, 0.62);
  nose.castShadow = false;
  for (const side of [-1, 1] as const) {
    sph(head, 0.0075, std(0x8a4f42, 0.6), 0.014 * side, -0.03, 0.228).castShadow = false;
    const mouthArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.026, 0.0045, 6, 14, Math.PI * 0.85),
      std(0xa8665a, 0.7),
    );
    mouthArc.position.set(0.027 * side, -0.082, 0.205);
    mouthArc.rotation.z = Math.PI * (side > 0 ? 1.02 : 0.13);
    mouthArc.castShadow = false;
    head.add(mouthArc);
  }
  const philtrum = box(head, 0.008, 0.03, 0.008, std(0xa8665a, 0.7), 0, -0.062, 0.212);
  philtrum.castShadow = false;

  // almond eyes: amber-green iris, vertical slit pupil, dark lid line.
  // Each eye is a group so blinking scales pupil and lid with the iris.
  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Group();
    eye.position.set(0.1 * side, 0.035, 0.185);
    eye.rotation.y = 0.32 * side;
    head.add(eye);
    const iris = sph(eye, 0.036, new THREE.MeshPhysicalMaterial({
      color: 0x7d9448, roughness: 0.18, clearcoat: 0.7, envMapIntensity: 0.9,
    }), 0, 0, 0, 1.18, 0.98, 0.55);
    iris.castShadow = false;
    const pupil = sph(eye, 0.02, std(0x141a10, 0.25), 0, 0, 0.016, 0.34, 1.25, 0.4);
    pupil.castShadow = false;
    sph(eye, 0.008, std(0xffffff, 0.2), -0.013 * side, 0.016, 0.021).castShadow = false;
    const lid = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.006, 6, 18, Math.PI * 0.95),
      std(0x8a5226, 0.85),
    );
    lid.position.z = 0.012;
    lid.rotation.z = Math.PI * 0.03;
    lid.scale.set(1.18, 0.98, 1);
    lid.castShadow = false;
    eye.add(lid);
    eyes.push(eye);
  }

  // ears: thick-based triangles, pink inners, pale furnishings
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Group();
    ear.position.set(0.14 * side, 0.165, -0.015);
    ear.rotation.z = -0.24 * side;
    ear.rotation.x = -0.08;
    head.add(ear);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.092, 0.185, 16), headFur);
    outer.position.y = 0.068;
    outer.scale.set(1, 1, 0.58);
    outer.castShadow = true;
    ear.add(outer);
    sph(ear, 0.02, headFur, 0, 0.158, 0, 1, 0.9, 0.6).castShadow = false; // rounded tip
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.125, 12), innerEarMat);
    inner.position.set(0, 0.052, 0.032);
    inner.scale.set(1, 1, 0.38);
    inner.castShadow = false;
    ear.add(inner);
    for (let i = 0; i < 3; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.055, 6), creamFur);
      tuft.position.set((i - 1) * 0.026, 0.03, 0.045);
      tuft.rotation.x = 0.5;
      tuft.rotation.z = (i - 1) * 0.35;
      tuft.castShadow = false;
      ear.add(tuft);
    }
    ears.push(ear);
  }

  // whiskers: fine tapered tubes with a natural droop, plus brow whiskers
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xfdfaf2, roughness: 0.45, transparent: true, opacity: 0.8,
  });
  const whisker = (from: THREE.Vector3, mid: THREE.Vector3, to: THREE.Vector3) => {
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0017, 5), whiskerMat);
    tube.castShadow = false;
    head.add(tube);
  };
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 5; i++) {
      const lift = 0.035 - i * 0.02;
      const len = 0.24 + (i % 3) * 0.035;
      whisker(
        new THREE.Vector3(0.075 * side, -0.055 + (i % 2) * 0.018, 0.19),
        new THREE.Vector3((0.075 + len * 0.55) * side, -0.045 + lift, 0.24),
        new THREE.Vector3((0.075 + len) * side, -0.075 + lift * 1.5, 0.2),
      );
    }
    for (let i = 0; i < 2; i++) {
      whisker(
        new THREE.Vector3(0.095 * side, 0.1, 0.17),
        new THREE.Vector3(0.2 * side, 0.17 + i * 0.03, 0.2),
        new THREE.Vector3(0.3 * side, 0.2 + i * 0.045, 0.16),
      );
    }
  }

  // legs: barred forelegs with white socks; hind legs carry the thigh
  const legs: THREE.Group[] = [];
  const legSpots: Array<[number, number, boolean]> = [
    [-0.155, 0.22, false], [0.155, 0.22, false], [-0.2, -0.27, true], [0.2, -0.27, true],
  ];
  for (const [x, z, hind] of legSpots) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.31, z);
    group.add(leg);
    if (hind) {
      const thigh = sph(leg, 0.14, bodyFur, 0.015 * Math.sign(x), -0.07, -0.03, 0.78, 1.15, 1.05);
      thigh.rotation.x = 0.35;
    }
    const shin = cyl(leg, hind ? 0.052 : 0.06, 0.045, 0.24, legFur, 0, -0.13, hind ? 0.02 : 0, 14);
    shin.castShadow = true;
    cyl(leg, 0.047, 0.045, 0.085, creamFur, 0, -0.225, hind ? 0.02 : 0, 14); // sock
    const paw = sph(leg, 0.06, creamFur, 0, -0.278, (hind ? 0.02 : 0) + 0.028, 1.02, 0.55, 1.38);
    paw.castShadow = true;
    for (const dx of [-0.021, 0.021]) {
      const toe = box(leg, 0.006, 0.012, 0.045, std(0xd8c4a4, 0.9), dx, -0.252, (hind ? 0.02 : 0) + 0.082);
      toe.castShadow = false;
    }
    legs.push(leg);
  }

  // tail: one tapered tube along a lazy S-curve, rings painted in texture
  const tail = new THREE.Group();
  tail.position.set(0, 0.44, -0.36);
  group.add(tail);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.01, 0.02),
    new THREE.Vector3(0.01, -0.05, -0.13),
    new THREE.Vector3(0.05, 0.0, -0.24),
    new THREE.Vector3(0.07, 0.15, -0.29),
    new THREE.Vector3(0.04, 0.3, -0.25),
    new THREE.Vector3(-0.02, 0.41, -0.16),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 42, 0.056, 12, false);
  {
    // taper each ring toward the curve so the tip thins like a real tail
    const pos = tailGeo.attributes.position;
    if (!pos) throw new Error("tail geometry has no positions");
    const ring = 13; // radialSegments + 1
    const pt = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const seg = Math.floor(i / ring);
      const t = seg / 42;
      const taper = 1 - 0.38 * t * t;
      tailCurve.getPointAt(Math.min(t, 1), pt);
      v.fromBufferAttribute(pos, i).sub(pt).multiplyScalar(taper).add(pt);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    tailGeo.computeVertexNormals();
  }
  const tailMesh = new THREE.Mesh(tailGeo, tailFur);
  tailMesh.castShadow = true;
  tail.add(tailMesh);
  sph(tail, 0.037, creamFur, -0.02, 0.415, -0.155, 0.95, 1.1, 0.95).castShadow = false;
  return { group, body, head, tail, legs, eyes, ears };
}

/* ------------------------------- room shells ------------------------------ */

function tileTexture(): THREE.CanvasTexture {
  // warm stone tiles, subtle checker — a kitchen floor, not a mint sweet
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const ctx = c.getContext("2d")!;
  const cols = ["#e7dfd2", "#d3c7b2"];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = cols[(i + j) % 2]!;
      ctx.fillRect(i * 128, j * 128, 128, 128);
      // stone speckle and faint veining
      for (let s = 0; s < 260; s++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(120,105,84,0.10)" : "rgba(255,252,244,0.12)";
        ctx.fillRect(i * 128 + Math.random() * 128, j * 128 + Math.random() * 128, 2, 2);
      }
      ctx.strokeStyle = "rgba(150,134,108,0.16)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const vx = i * 128 + 18 + Math.random() * 40;
      ctx.moveTo(vx, j * 128 + 6);
      ctx.bezierCurveTo(vx + 26, j * 128 + 44, vx - 14, j * 128 + 84, vx + 20, j * 128 + 122);
      ctx.stroke();
      ctx.strokeStyle = "#b3a68f";
      ctx.lineWidth = 4;
      ctx.strokeRect(i * 128 + 2, j * 128 + 2, 124, 124);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function plankTexture(): THREE.CanvasTexture {
  // natural oak planks: per-plank tone, wavy grain, the odd knot
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const rows = 6;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const joints = [0, 170 + ((r * 137) % 180), 512];
    for (let s = 0; s < joints.length - 1; s++) {
      const x0 = joints[s]!;
      const x1 = joints[s + 1]!;
      const tone = 0.92 + ((r * 31 + s * 17) % 10) / 55;
      ctx.fillStyle = `rgb(${Math.round(196 * tone)},${Math.round(158 * tone)},${Math.round(110 * tone)})`;
      ctx.fillRect(x0, r * rowH, x1 - x0, rowH);
      // grain: long wavy streaks along the plank
      for (let gI = 0; gI < 26; gI++) {
        const gy = r * rowH + 4 + Math.random() * (rowH - 8);
        ctx.strokeStyle = Math.random() < 0.6
          ? "rgba(122,84,48,0.20)" : "rgba(232,198,150,0.22)";
        ctx.lineWidth = 0.8 + Math.random() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x0 + 2, gy);
        ctx.bezierCurveTo(
          x0 + (x1 - x0) * 0.33, gy + (Math.random() - 0.5) * 5,
          x0 + (x1 - x0) * 0.66, gy + (Math.random() - 0.5) * 5,
          x1 - 2, gy + (Math.random() - 0.5) * 3,
        );
        ctx.stroke();
      }
      if ((r * 7 + s * 3) % 4 === 0) {
        const kx = x0 + 30 + Math.random() * Math.max(20, x1 - x0 - 60);
        const ky = r * rowH + rowH * (0.3 + Math.random() * 0.4);
        for (let ring = 4; ring > 0; ring--) {
          ctx.strokeStyle = `rgba(110,74,40,${0.16 + ring * 0.05})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(kx, ky, ring * 3.4, ring * 2.1, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "rgba(90,62,36,0.55)";
      ctx.fillRect(x1 - 1.5, r * rowH, 3, rowH);
    }
    ctx.fillStyle = "rgba(90,62,36,0.6)";
    ctx.fillRect(0, r * rowH - 1.5, 512, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function grassTexture(): THREE.CanvasTexture {
  // a lived-in lawn: patchy tone, dry flecks, thousands of blades
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#7d9a68";
  ctx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 46; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 26 + Math.random() * 72;
    const patch = ctx.createRadialGradient(px, py, 2, px, py, pr);
    const dry = Math.random() < 0.3;
    patch.addColorStop(0, dry ? "rgba(168,152,96,0.20)" : "rgba(84,116,66,0.22)");
    patch.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = patch;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  const bladeCols = ["rgba(70,104,56,0.55)", "rgba(110,146,84,0.55)", "rgba(140,168,104,0.5)", "rgba(150,140,92,0.4)"];
  ctx.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.strokeStyle = bladeCols[i % bladeCols.length]!;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 3, y - 4, x + (Math.random() - 0.5) * 6, y - 6 - Math.random() * 5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Warm-white plaster: near-flat, just enough tooth to stop walls
    reading as untextured CG planes. */
function plasterTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ede4d6";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? "rgba(160,142,116,0.07)" : "rgba(255,251,242,0.09)";
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
  }
  for (let p = 0; p < 12; p++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const patch = ctx.createRadialGradient(px, py, 2, px, py, 44);
    patch.addColorStop(0, "rgba(206,190,164,0.10)");
    patch.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = patch;
    ctx.fillRect(px - 44, py - 44, 88, 88);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------- painted canvas textures ------------------------ */

let hairTexCache: THREE.CanvasTexture | null = null;
/** Vertical deep-to-light blue gradient, shared by every hair mesh so the
    hair reads as one material: navy roots melting into pale tips. */
function hairTexture(): THREE.CanvasTexture {
  if (hairTexCache) return hairTexCache;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#263f78");
  grad.addColorStop(0.4, "#2f5cb8");
  grad.addColorStop(0.75, "#5b93e8");
  grad.addColorStop(1, "#a9ccf7");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  hairTexCache = tex;
  return tex;
}

function hairMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: hairTexture(), roughness: 0.55 });
}

/**
 * The anime face, painted once onto a transparent canvas and wrapped onto a
 * spherical shell that hugs the front of the head (see buildCharacter for
 * the shell geometry; the drawing coordinates below are computed from that
 * shell's UV mapping: canvas centre x=512 is the face centre, the eye line
 * sits at y≈178, brows y≈85, blush y≈265, mouth y≈300).
 */
function faceTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  const drawEye = (cx: number) => {
    const cy = 178;
    // sclera
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    // iris: deep rim melting into a bright centre
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 58, 56, 0, 0, Math.PI * 2);
    ctx.clip();
    const iris = ctx.createRadialGradient(cx - 8, cy - 18, 6, cx, cy + 6, 60);
    iris.addColorStop(0, "#bfe0ff");
    iris.addColorStop(0.35, "#6fb0f5");
    iris.addColorStop(0.7, "#2f6bd8");
    iris.addColorStop(1, "#1b3a75");
    ctx.fillStyle = iris;
    ctx.fillRect(cx - 66, cy - 64, 132, 128);
    // pupil
    ctx.fillStyle = "#10182e";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 8, 20, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    // highlights
    ctx.fillStyle = "rgba(255,255,255,0.98)";
    ctx.beginPath();
    ctx.arc(cx - 18, cy - 22, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(cx + 16, cy + 24, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // upper lash: one confident stroke over the top of the eye
    ctx.strokeStyle = "#141c30";
    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, 76, 62, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  };
  drawEye(512 - 215);
  drawEye(512 + 215);

  // brows, soft arcs above the fringe line
  ctx.strokeStyle = "rgba(46,74,143,0.85)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  for (const cx of [512 - 215, 512 + 215]) {
    ctx.beginPath();
    ctx.moveTo(cx - 52, 92);
    ctx.quadraticCurveTo(cx, 72, cx + 52, 88);
    ctx.stroke();
  }

  // blush: two soft rose ellipses on the cheeks
  for (const cx of [512 - 366, 512 + 366]) {
    ctx.save();
    ctx.translate(cx, 265);
    ctx.scale(1, 0.55);
    const blush = ctx.createRadialGradient(0, 0, 4, 0, 0, 58);
    blush.addColorStop(0, "rgba(244,150,165,0.75)");
    blush.addColorStop(1, "rgba(244,150,165,0)");
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // nose: the faintest warm dot
  ctx.fillStyle = "rgba(232,150,130,0.5)";
  ctx.beginPath();
  ctx.ellipse(512, 236, 4, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // mouth: a small open smile with a tongue
  ctx.fillStyle = "#b34a5c";
  ctx.beginPath();
  ctx.arc(512, 294, 16, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e88a96";
  ctx.beginPath();
  ctx.ellipse(512, 303, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Window views: a sunset skyline for the bedroom, a soft daytime one for
    the living room — the original project's windows look out on a city. */
function skyTexture(mode: "sunset" | "day" | "night"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  if (mode === "sunset") {
    grad.addColorStop(0, "#6d6a94");
    grad.addColorStop(0.45, "#b0838f");
    grad.addColorStop(0.75, "#dd9a6b");
    grad.addColorStop(1, "#f0cf9f");
  } else if (mode === "night") {
    // deep purple-blue night, kin to the bedroom's sunset window after dark
    grad.addColorStop(0, "#1c2238");
    grad.addColorStop(0.55, "#2e3352");
    grad.addColorStop(1, "#47405e");
  } else {
    grad.addColorStop(0, "#93b8d8");
    grad.addColorStop(0.6, "#c2d6e8");
    grad.addColorStop(1, "#e9eff2");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);
  if (mode === "night") {
    // stars + a pale moon; no sun, no daylight clouds
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + 41) % 512;
      const sy = (i * 97 + 23) % 210;
      ctx.globalAlpha = 0.35 + ((i * 29) % 10) / 16;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
    const halo = ctx.createRadialGradient(408, 74, 10, 408, 74, 84);
    halo.addColorStop(0, "rgba(253,243,208,0.55)");
    halo.addColorStop(1, "rgba(253,243,208,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = "#fdf3d0";
    ctx.beginPath();
    ctx.arc(408, 74, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(214,196,150,0.55)";
    for (const [mx, my, mr] of [[396, 64, 5], [418, 84, 4], [410, 58, 3]] as const) {
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // sun + halo
    const sunX = mode === "sunset" ? 350 : 92;
    const sunY = mode === "sunset" ? 232 : 72;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
    halo.addColorStop(0, mode === "sunset" ? "rgba(255,243,196,0.85)" : "rgba(255,251,232,0.8)");
    halo.addColorStop(1, "rgba(255,243,196,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = mode === "sunset" ? "#fff3c4" : "#fffbe8";
    ctx.beginPath();
    ctx.arc(sunX, sunY, mode === "sunset" ? 30 : 22, 0, Math.PI * 2);
    ctx.fill();
    // clouds
    ctx.fillStyle = mode === "sunset" ? "rgba(255,205,190,0.4)" : "rgba(255,255,255,0.75)";
    for (const [x, y, s] of [[110, 88, 1], [300, 60, 0.7], [430, 130, 0.85], [180, 150, 0.55]] as const) {
      ctx.beginPath();
      ctx.ellipse(x, y, 52 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 30 * s, y + 4 * s, 36 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // skyline silhouette with lit windows
  const heights = [120, 168, 96, 190, 140, 210, 110, 176, 132, 158, 104, 186];
  const silhouette = mode === "sunset" ? "#4c465e" : mode === "night" ? "#22222e" : "#8b9db4";
  ctx.fillStyle = silhouette;
  let bx = -8;
  heights.forEach((h, i) => {
    const w = 34 + ((i * 37) % 26);
    ctx.fillRect(bx, 384 - h, w, h);
    ctx.fillStyle = mode === "day" ? "rgba(255,255,255,0.55)" : "rgba(255,220,150,0.85)";
    for (let wy = 384 - h + 12; wy < 372; wy += 17) {
      for (let wx = bx + 6; wx < bx + w - 6; wx += 12) {
        if ((wx * 7 + wy * 13 + i * 31) % 5 < 2) ctx.fillRect(wx, wy, 5, 7);
      }
    }
    ctx.fillStyle = silhouette;
    bx += w + 7;
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The bedroom rug's woven pattern: cream ground, terracotta border and
    the nested-diamond motif from the original room. */
function rugTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 380;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f7ecda";
  ctx.fillRect(0, 0, 512, 380);
  ctx.strokeStyle = "#d98d68";
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 360);
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, 440, 308);
  const diamond = (s: number, lw: number) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(256, 190 - 128 * s);
    ctx.lineTo(256 + 168 * s, 190);
    ctx.lineTo(256, 190 + 128 * s);
    ctx.lineTo(256 - 168 * s, 190);
    ctx.closePath();
    ctx.stroke();
  };
  diamond(1, 5);
  diamond(0.62, 3);
  ctx.fillStyle = "#e8a87c";
  ctx.save();
  ctx.translate(256, 190);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-17, -17, 34, 34);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** What the TV is showing: a quiet night scene, moon over hills. */
function tvTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 144);
  grad.addColorStop(0, "#274b8f");
  grad.addColorStop(1, "#101f3d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 42; i++) {
    ctx.fillRect((i * 61) % 256, (i * 37) % 90, 1.6, 1.6);
  }
  ctx.fillStyle = "#dfe9ff";
  ctx.beginPath();
  ctx.arc(60, 42, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0a1526";
  ctx.beginPath();
  ctx.moveTo(0, 144);
  ctx.quadraticCurveTo(70, 92, 150, 122);
  ctx.quadraticCurveTo(205, 140, 256, 118);
  ctx.lineTo(256, 144);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function tatamiTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#dec48f";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "rgba(160,130,80,0.35)";
  ctx.lineWidth = 1;
  for (let y = 4; y < 128; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ShellRefs {
  group: THREE.Group;
  skyMat: THREE.MeshStandardMaterial | null;
}

function stringLights(parent: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, sag = 0.35, bulbR = 0.035) {
  const bulbMat = glowMat(0xffe9bb, COL.amber);
  const wireMat = std(0x5a4632, 0.7);
  const n = 9;
  let prev: THREE.Vector3 | null = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = from.clone().lerp(to, t);
    p.y -= Math.sin(t * Math.PI) * sag;
    if (prev) {
      const mid = prev.clone().lerp(p, 0.5);
      const len = prev.distanceTo(p);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, len, 5), wireMat);
      wire.position.copy(mid);
      wire.lookAt(p);
      wire.rotateX(Math.PI / 2);
      parent.add(wire);
    }
    if (i > 0 && i < n) {
      const bulb = sph(parent, bulbR, bulbMat, p.x, p.y - 0.05 - bulbR * 0.4, p.z);
      bulb.castShadow = false;
    }
    prev = p;
  }
}


/* --------------------- photo wall + message board --------------------- */

/** One framed "photo": a small painted scene with a caption strip,
    drawn on canvas so the wall carries the home's own moments. */
function photoTexture(kind: "home" | "christmas" | "baize" | "whale", caption: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 200;
  const ctx = c.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 160);
  if (kind === "christmas") { sky.addColorStop(0, "#2c3a68"); sky.addColorStop(1, "#5a6fae"); }
  else if (kind === "whale") { sky.addColorStop(0, "#bfe6ff"); sky.addColorStop(1, "#e8f7ff"); }
  else { sky.addColorStop(0, "#ffe3b3"); sky.addColorStop(1, "#fff3da"); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 256, 160);
  const circle = (x: number, y: number, r: number, col: string) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  if (kind === "home") {
    circle(214, 36, 20, "#ffb45e");
    ctx.fillStyle = "#8a5a2e"; ctx.fillRect(58, 84, 140, 66);
    ctx.fillStyle = "#c46b4a";
    ctx.beginPath(); ctx.moveTo(44, 88); ctx.lineTo(128, 34); ctx.lineTo(212, 88); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f6ead6"; ctx.fillRect(112, 108, 32, 42);
    ctx.fillStyle = "#7fb2f0"; ctx.fillRect(74, 100, 26, 26); ctx.fillRect(156, 100, 26, 26);
    circle(128, 70, 13, "#3a6fd8"); circle(128, 94, 16, "#2c3a68");
    ctx.fillStyle = "#7ba872"; ctx.fillRect(0, 148, 256, 12);
  } else if (kind === "christmas") {
    for (let i = 0; i < 26; i++) circle((i * 53) % 256, (i * 37) % 140, 2.2, "#ffffff");
    ctx.fillStyle = "#2e6b46";
    for (const [w, y] of [[118, 128], [92, 96], [64, 64]] as const) {
      ctx.beginPath(); ctx.moveTo(128 - w / 2, y); ctx.lineTo(128, y - 52); ctx.lineTo(128 + w / 2, y); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffd98a";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 6 : 14;
      const x = 128 + Math.cos(a) * r; const y = 30 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    for (const [x, y, col] of [[104, 112, "#e86a6a"], [150, 104, "#ffd98a"], [122, 82, "#9fd0ff"], [140, 132, "#f2a0c0"], [112, 140, "#9fe8c9"]] as const) circle(x, y, 6, col);
    ctx.fillStyle = "#f4f8ff"; ctx.fillRect(0, 146, 256, 14);
    ctx.fillStyle = "#c93a3a"; ctx.fillRect(66, 128, 24, 20); ctx.fillStyle = "#4aa8a0"; ctx.fillRect(168, 132, 20, 16);
  } else if (kind === "baize") {
    circle(42, 34, 17, "#ffb45e");
    ctx.fillStyle = "#7ba872"; ctx.fillRect(0, 118, 256, 42);
    ctx.fillStyle = "#5d8a5a"; circle(52, 74, 40, "#69a05e"); circle(88, 88, 30, "#7cb56e");
    ctx.fillStyle = "#7c4f27"; ctx.fillRect(46, 96, 12, 34);
    // 白泽: white body, head, gold horn, curled tail
    ctx.fillStyle = "#fbf7ee";
    ctx.beginPath(); ctx.ellipse(150, 122, 44, 26, 0, 0, Math.PI * 2); ctx.fill();
    circle(192, 102, 24, "#fbf7ee"); circle(172, 84, 10, "#fbf7ee"); circle(206, 84, 10, "#fbf7ee");
    ctx.fillStyle = "#e3b34c";
    ctx.beginPath(); ctx.moveTo(186, 82); ctx.lineTo(196, 52); ctx.lineTo(204, 84); ctx.closePath(); ctx.fill();
    circle(198, 102, 3.5, "#2b2b33"); circle(214, 110, 4, "#f2a0a0");
    ctx.strokeStyle = "#fbf7ee"; ctx.lineWidth = 9; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(108, 116); ctx.quadraticCurveTo(84, 96, 96, 78); ctx.stroke();
    ctx.fillStyle = "#c93a3a"; ctx.fillRect(174, 118, 34, 9);
  } else {
    ctx.fillStyle = "#57b6e8"; ctx.fillRect(0, 104, 256, 56);
    ctx.strokeStyle = "#bfe6ff"; ctx.lineWidth = 4;
    for (const y of [122, 140]) { ctx.beginPath(); ctx.moveTo(8, y); ctx.quadraticCurveTo(64, y - 9, 128, y); ctx.quadraticCurveTo(192, y + 9, 248, y); ctx.stroke(); }
    // fat whale with a water spout
    ctx.fillStyle = "#5a8fd8";
    ctx.beginPath(); ctx.ellipse(128, 104, 62, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9ecff";
    ctx.beginPath(); ctx.ellipse(128, 122, 44, 20, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = "#5a8fd8";
    ctx.beginPath(); ctx.moveTo(182, 96); ctx.lineTo(216, 72); ctx.lineTo(212, 108); ctx.closePath(); ctx.fill();
    circle(96, 96, 5, "#16305c"); circle(78, 108, 8, "#f2a0c0");
    ctx.strokeStyle = "#7fc3f0"; ctx.lineWidth = 5;
    for (const dx of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(128, 68); ctx.quadraticCurveTo(128 + dx, 34, 128 + dx * 1.7, 44); ctx.stroke(); }
  }
  // caption strip
  ctx.fillStyle = "#fdf6ea"; ctx.fillRect(0, 160, 256, 40);
  ctx.fillStyle = "#6b4a2a";
  ctx.font = "600 21px 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(caption, 128, 181);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Living-room photo wall (back wall, right side): four framed moments.
    Named fixture-photowall so taps open its menu. */
function buildPhotoWall(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = "fixture-photowall";
  g.position.set(3.68, 2.02, -4.97);
  parent.add(g);
  const shots: Array<["home" | "christmas" | "baize" | "whale", string, number, number]> = [
    ["home", "搬进新家", -0.36, 0.31],
    ["christmas", "圣诞布置", 0.36, 0.31],
    ["baize", "白泽的小窝", -0.36, -0.31],
    ["whale", "泳池胖鲸鱼", 0.36, -0.31],
  ];
  for (const [kind, caption, x, y] of shots) {
    box(g, 0.68, 0.56, 0.045, std(COL.woodDark, 0.7), x, y, 0, 0.01).castShadow = false;
    box(g, 0.62, 0.5, 0.02, std(COL.white, 0.9), x, y, 0.02).castShadow = false;
    const pic = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.45),
      new THREE.MeshStandardMaterial({ map: photoTexture(kind, caption), roughness: 0.85 }),
    );
    pic.position.set(x, y, 0.035);
    g.add(pic);
  }
  // a string of warm bulbs over the frames
  stringLights(g, new THREE.Vector3(-0.78, 0.72, 0.06), new THREE.Vector3(0.78, 0.72, 0.06), 0.12, 0.028);
}

/** Cork message board (back wall, left of the TV). The scene pins the
    actual sticky notes into the group named message-notes. */
function buildMessageBoard(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = "fixture-messageboard";
  g.position.set(-2.95, 1.92, -4.97);
  parent.add(g);
  box(g, 1.56, 1.22, 0.05, std(COL.woodDark, 0.7), 0, 0, 0, 0.015).castShadow = false;
  box(g, 1.44, 1.1, 0.03, std(0xc9a06a, 0.98), 0, 0, 0.02).castShadow = false;
  // header plate
  const c = document.createElement("canvas");
  c.width = 256; c.height = 48;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8a5a2e"; ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = "#ffe9bb";
  ctx.font = "600 28px 'PingFang SC', 'Microsoft YaHei', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("留 言 板", 128, 25);
  const headTex = new THREE.CanvasTexture(c);
  headTex.colorSpace = THREE.SRGBColorSpace;
  const head = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.135),
    new THREE.MeshStandardMaterial({ map: headTex, roughness: 0.8 }),
  );
  head.position.set(0, 0.47, 0.045);
  g.add(head);
  const notes = new THREE.Group();
  notes.name = "message-notes";
  notes.position.z = 0.045;
  g.add(notes);
}

function buildInteriorShell(kind: "bedroom" | "living" | "kitchen"): ShellRefs {
  const g = new THREE.Group();
  // diorama slab + plank floor
  box(g, 10.9, 0.55, 10.9, std(0x6f5138, 0.92), 0, -0.3, 0, 0.06).castShadow = false;
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.07, 10.2),
    new THREE.MeshStandardMaterial({
      map: kind === "kitchen" ? tileTexture() : plankTexture(),
      roughness: kind === "kitchen" ? 0.42 : 0.62,
      envMapIntensity: 0.55,
    }),
  );
  floor.position.y = -0.036; // top surface exactly at y=0, where furniture stands
  floor.receiveShadow = true;
  g.add(floor);
  // walls: back (z-) and left (x-), with crown moulding and baseboards
  const wallMat = new THREE.MeshStandardMaterial({
    map: plasterTexture(), roughness: 0.96, envMapIntensity: 0.3,
  });
  box(g, 10.2, 3.4, 0.18, wallMat, 0, 1.7, -5.1).castShadow = false;
  box(g, 0.18, 3.4, 10.2, wallMat, -5.1, 1.7, 0).castShadow = false;
  box(g, 10.2, 0.14, 0.24, std(COL.white), 0, 3.42, -5.1).castShadow = false;
  box(g, 0.24, 0.14, 10.2, std(COL.white), -5.1, 3.42, 0).castShadow = false;
  box(g, 10.2, 0.16, 0.04, std(COL.white), 0, 0.08, -5.0).castShadow = false;
  box(g, 0.04, 0.16, 10.2, std(COL.white), -5.0, 0.08, 0).castShadow = false;

  // window with a painted view: sunset skyline in the bedroom (back wall),
  // a soft daytime one in the living room (left wall). The scene tints the
  // material with the time of day; userData.textured marks it as a picture.
  const skyTex = skyTexture(kind === "bedroom" ? "sunset" : "day");
  const skyMat = new THREE.MeshStandardMaterial({
    map: skyTex, roughness: 0.9, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.55,
  });
  skyMat.userData.sky = true;
  skyMat.userData.textured = true;
  const frame = std(COL.white);
  const curtainMat = std(0xfdf6ea, 1);
  if (kind === "bedroom") {
    const winX = 2.6;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), skyMat);
    sky.position.set(winX, 1.95, -5.0);
    g.add(sky);
    box(g, 1.86, 0.09, 0.1, frame, winX, 2.74, -4.99).castShadow = false;
    box(g, 1.86, 0.09, 0.1, frame, winX, 1.16, -4.99).castShadow = false;
    box(g, 0.09, 1.66, 0.1, frame, winX - 0.9, 1.95, -4.99).castShadow = false;
    box(g, 0.09, 1.66, 0.1, frame, winX + 0.9, 1.95, -4.99).castShadow = false;
    box(g, 0.06, 1.5, 0.08, frame, winX, 1.95, -4.99).castShadow = false;
    box(g, 1.7, 0.06, 0.08, frame, winX, 1.95, -4.99).castShadow = false;
    box(g, 2.0, 0.07, 0.3, frame, winX, 1.1, -4.9).castShadow = false;
    // curtain rod + two soft curtains
    const rod = cyl(g, 0.02, 0.02, 2.5, std(COL.woodDark), winX, 2.86, -4.95, 8);
    rod.rotation.z = Math.PI / 2;
    rod.castShadow = false;
    box(g, 0.36, 1.95, 0.07, curtainMat, winX - 1.08, 1.98, -4.96).castShadow = false;
    box(g, 0.36, 1.95, 0.07, curtainMat, winX + 1.08, 1.98, -4.96).castShadow = false;
  } else if (kind === "kitchen") {
    // window over the sink, with a night overlay like the living room's
    const winX = 0.25;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.25), skyMat);
    sky.position.set(winX, 2.05, -5.0);
    g.add(sky);
    const nightSkyMat = new THREE.MeshBasicMaterial({
      map: skyTexture("night"), transparent: true, opacity: 0, depthWrite: false,
    });
    nightSkyMat.userData.nightOpacity = 1;
    const nightSky = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.25), nightSkyMat);
    nightSky.position.set(winX, 2.05, -4.985);
    g.add(nightSky);
    box(g, 1.66, 0.09, 0.1, frame, winX, 2.72, -4.99).castShadow = false;
    box(g, 1.66, 0.09, 0.1, frame, winX, 1.38, -4.99).castShadow = false;
    box(g, 0.09, 1.42, 0.1, frame, winX - 0.8, 2.05, -4.99).castShadow = false;
    box(g, 0.09, 1.42, 0.1, frame, winX + 0.8, 2.05, -4.99).castShadow = false;
    box(g, 0.06, 1.25, 0.08, frame, winX, 2.05, -4.99).castShadow = false;
    box(g, 1.8, 0.07, 0.3, frame, winX, 1.34, -4.9).castShadow = false;
    // herb pots on the sill
    for (const dx of [-0.45, 0, 0.45]) {
      cyl(g, 0.07, 0.055, 0.11, std(COL.terracotta), winX + dx, 1.43, -4.9, 12).castShadow = false;
      sph(g, 0.085, std(COL.leafLight), winX + dx, 1.56, -4.9, 0.85, 1.1, 0.85).castShadow = false;
    }
    // wall cabinets over the counters + range hood over the stove
    for (const cx of [-2.75, 1.95]) {
      box(g, 1.7, 0.95, 0.38, std(0x7fa8a0, 0.8), cx, 2.42, -4.82, 0.02).castShadow = false;
      box(g, 0.76, 0.8, 0.02, std(0x6d968d, 0.8), cx - 0.42, 2.42, -4.62).castShadow = false;
      box(g, 0.76, 0.8, 0.02, std(0x6d968d, 0.8), cx + 0.42, 2.42, -4.62).castShadow = false;
      const strip = box(g, 1.6, 0.03, 0.05, glowMat(0xfff1d6, COL.amber), cx, 1.93, -4.68);
      strip.castShadow = false;
    }
    const hood = cyl(g, 0.24, 0.62, 0.55, std(0xb9c9d2, 0.4, 0.5), -1.05, 2.2, -4.72, 4);
    hood.rotation.y = Math.PI / 4;
    hood.castShadow = false;
    box(g, 0.4, 0.75, 0.4, std(0xa9bcc6, 0.45, 0.5), -1.05, 2.82, -4.78).castShadow = false;
    // hanging pans + utensils on the left wall
    const railBar = cyl(g, 0.016, 0.016, 2.2, std(COL.woodDark), -4.94, 2.35, -1.6, 8);
    railBar.rotation.x = Math.PI / 2;
    railBar.castShadow = false;
    for (const [dz, r, c] of [[-2.35, 0.19, 0x8a5a2e], [-1.85, 0.15, 0x5a6fae], [-1.4, 0.17, 0xc46b4a], [-0.95, 0.13, 0x7fa8a0]] as const) {
      cyl(g, 0.012, 0.012, 0.22, std(0x2b2b33, 0.5), -4.92, 2.22, dz, 6).castShadow = false;
      const pan = cyl(g, r, r * 0.85, 0.045, std(c, 0.45, 0.35), -4.9, 1.95, dz, 20);
      pan.rotation.z = Math.PI / 2;
      pan.castShadow = false;
    }
    // chalk menu board on the left wall
    box(g, 0.05, 1.05, 0.85, std(COL.woodDark, 0.7), -4.97, 1.85, 0.9).castShadow = false;
    box(g, 0.03, 0.92, 0.72, std(0x33413a, 0.95), -4.94, 1.85, 0.9).castShadow = false;
    for (let i = 0; i < 4; i++) {
      box(g, 0.012, 0.035, 0.5 - i * 0.07, std(0xf6ead6, 0.9), -4.92, 2.12 - i * 0.18, 0.9).castShadow = false;
    }
  } else {
    const winZ = -1.4;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), skyMat);
    sky.position.set(-5.0, 1.95, winZ);
    sky.rotation.y = Math.PI / 2;
    g.add(sky);
    // night overlay: crossfades in after dark so the daytime clouds/sun
    // never show through at night (scene drives opacity via nightOpacity)
    const nightSkyMat = new THREE.MeshBasicMaterial({
      map: skyTexture("night"), transparent: true, opacity: 0, depthWrite: false,
    });
    nightSkyMat.userData.nightOpacity = 1;
    const nightSky = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), nightSkyMat);
    nightSky.position.set(-4.985, 1.95, winZ);
    nightSky.rotation.y = Math.PI / 2;
    g.add(nightSky);
    box(g, 0.1, 0.09, 1.86, frame, -4.99, 2.74, winZ).castShadow = false;
    box(g, 0.1, 0.09, 1.86, frame, -4.99, 1.16, winZ).castShadow = false;
    box(g, 0.1, 1.66, 0.09, frame, -4.99, 1.95, winZ - 0.9).castShadow = false;
    box(g, 0.1, 1.66, 0.09, frame, -4.99, 1.95, winZ + 0.9).castShadow = false;
    box(g, 0.08, 1.5, 0.06, frame, -4.99, 1.95, winZ).castShadow = false;
    box(g, 0.08, 0.06, 1.7, frame, -4.99, 1.95, winZ).castShadow = false;
    box(g, 0.3, 0.07, 2.0, frame, -4.9, 1.1, winZ).castShadow = false;
    const rod = cyl(g, 0.02, 0.02, 2.5, std(COL.woodDark), -4.95, 2.86, winZ, 8);
    rod.rotation.x = Math.PI / 2;
    rod.castShadow = false;
    box(g, 0.07, 1.95, 0.36, curtainMat, -4.96, 1.98, winZ - 1.08).castShadow = false;
    box(g, 0.07, 1.95, 0.36, curtainMat, -4.96, 1.98, winZ + 1.08).castShadow = false;
  }

  // pendant lamp hanging over the room, warm light after dark
  const pendant = new THREE.Group();
  pendant.position.set(kind === "bedroom" ? 0.9 : kind === "kitchen" ? 2.75 : 0.4, 0, kind === "bedroom" ? -1.5 : kind === "kitchen" ? 0.85 : 0.2);
  g.add(pendant);
  cyl(pendant, 0.012, 0.012, 1.05, std(0x5a4632, 0.6), 0, 2.93, 0, 6).castShadow = false;
  cyl(pendant, 0.1, 0.3, 0.24, std(0xf3e3cf, 0.7), 0, 2.32, 0, 24).castShadow = false;
  const bulb = sph(pendant, 0.06, glowMat(0xffe9bb, COL.amber), 0, 2.24, 0);
  bulb.castShadow = false;
  const pendantLight = new THREE.PointLight(0xffc98a, 0, 10, 1.7);
  pendantLight.position.set(0, 2.1, 0);
  pendantLight.userData.warmLight = true;
  pendantLight.userData.power = 13;
  pendant.add(pendantLight);

  // door on the left wall, with a white frame and a brass knob
  box(g, 0.06, 2.2, 1.05, std(0x66482e, 0.9), -5.0, 1.1, 3.1).castShadow = false;
  box(g, 0.07, 2.32, 0.1, std(COL.white), -4.97, 1.16, 2.5).castShadow = false;
  box(g, 0.07, 2.32, 0.1, std(COL.white), -4.97, 1.16, 3.7).castShadow = false;
  box(g, 0.07, 0.1, 1.3, std(COL.white), -4.97, 2.32, 3.1).castShadow = false;
  sph(g, 0.035, std(COL.gold, 0.4, 0.6), -4.93, 1.05, 2.78).castShadow = false;
  box(g, 1.3, 0.04, 0.85, std(0xd9b98c, 0.95), -4.35, 0.021, 3.1).castShadow = false;

  // a woven tatami mat by the open side of the room (not in the kitchen)
  const tatami = new THREE.Group();
  tatami.visible = kind !== "kitchen";
  tatami.position.set(kind === "bedroom" ? 2.9 : 3.9, 0, kind === "bedroom" ? 4.15 : 3.4);
  g.add(tatami);
  const tatamiTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.028, 1.0),
    new THREE.MeshStandardMaterial({ map: tatamiTexture(), roughness: 0.95 }),
  );
  tatamiTop.position.y = 0.014;
  tatamiTop.receiveShadow = true;
  tatami.add(tatamiTop);
  const tatamiEdge = std(0x77875f, 0.95);
  box(tatami, 1.54, 0.03, 0.05, tatamiEdge, 0, 0.015, -0.5).castShadow = false;
  box(tatami, 1.54, 0.03, 0.05, tatamiEdge, 0, 0.015, 0.5).castShadow = false;
  box(tatami, 0.05, 0.03, 1.0, tatamiEdge, -0.75, 0.015, 0).castShadow = false;
  box(tatami, 0.05, 0.03, 1.0, tatamiEdge, 0.75, 0.015, 0).castShadow = false;

  // wall art + a clock with real hands on the back wall
  const art = (x: number, y: number, c1: number) => {
    box(g, 0.62, 0.78, 0.05, std(COL.white), x, y, -4.98).castShadow = false;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.62), std(c1, 0.9));
    p.position.set(x, y, -4.95);
    g.add(p);
    const blob = sph(g, 0.13, std(0xe8a87c, 0.9), x - 0.05, y + 0.05, -4.94, 1, 1.2, 0.3);
    blob.castShadow = false;
  };
  if (kind === "bedroom") art(0.2, 2.3, 0x7fb2f0);
  else if (kind === "living") {
    art(1.1, 2.25, 0x7fb2f0);
    // the home's own wall: framed moments + Kun's sticky-note board
    buildPhotoWall(g);
    buildMessageBoard(g);
  }
  const clockX = kind === "bedroom" ? -1.6 : kind === "kitchen" ? -3.7 : -0.6;
  const clock = cyl(g, 0.26, 0.26, 0.05, std(COL.white), clockX, 2.5, -4.98, 28);
  clock.rotation.x = Math.PI / 2;
  clock.castShadow = false;
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 8, 32), std(COL.wood));
  rimRing.position.set(clockX, 2.5, -4.96);
  g.add(rimRing);
  const handMat = std(0x2b2b33, 0.5);
  const hand = (len: number, ang: number, w: number) => {
    const h = box(g, w, len, 0.012, handMat, clockX + Math.sin(ang) * len * 0.4, 2.5 + Math.cos(ang) * len * 0.4, -4.945);
    h.rotation.z = -ang;
    h.castShadow = false;
  };
  hand(0.13, 2.6, 0.035);
  hand(0.19, 0.5, 0.025);
  sph(g, 0.02, handMat, clockX, 2.5, -4.94).castShadow = false;

  // a little wall shelf with plants and books (bedroom, by the desk wall)
  if (kind === "bedroom") {
    box(g, 0.95, 0.05, 0.24, std(COL.wood), 4.35, 2.18, -4.94, 0.01).castShadow = false;
    box(g, 0.05, 0.12, 0.18, std(COL.woodDark), 4.05, 2.09, -4.94).castShadow = false;
    box(g, 0.05, 0.12, 0.18, std(COL.woodDark), 4.65, 2.09, -4.94).castShadow = false;
    cyl(g, 0.05, 0.04, 0.08, std(COL.terracotta), 4.08, 2.25, -4.94, 10).castShadow = false;
    sph(g, 0.07, std(COL.leaf), 4.08, 2.36, -4.94, 0.8, 1.2, 0.8).castShadow = false;
    box(g, 0.05, 0.16, 0.12, std(0xc96f5a), 4.32, 2.29, -4.94).castShadow = false;
    box(g, 0.05, 0.13, 0.12, std(0x5a7fc9), 4.39, 2.27, -4.94).castShadow = false;
    sph(g, 0.05, hairMat(), 4.66, 2.26, -4.94, 1.15, 0.8, 0.9).castShadow = false;
  }

  // string lights along both walls
  stringLights(g, new THREE.Vector3(-4.9, 3.15, -4.95), new THREE.Vector3(4.9, 3.15, -4.95), 0.3);
  stringLights(g, new THREE.Vector3(-4.95, 3.15, -4.9), new THREE.Vector3(-4.95, 3.15, 3.5), 0.3);
  // warm room light (intensity driven by time of day)
  const warm = new THREE.PointLight(0xffc98a, 0, 11, 1.6);
  warm.position.set(0.5, 2.7, 0.8);
  warm.userData.warmLight = true;
  warm.userData.power = 16;
  g.add(warm);
  return { group: g, skyMat };
}

function buildYardShell(): ShellRefs {
  const g = new THREE.Group();
  box(g, 10.9, 0.55, 10.9, std(0x65503a, 0.95), 0, -0.3, 0, 0.06).castShadow = false;
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.07, 10.2),
    new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.98, envMapIntensity: 0.25 }),
  );
  ground.position.y = -0.036; // top surface exactly at y=0
  ground.receiveShadow = true;
  g.add(ground);
  // low fence along back and left edges
  const fenceMat = std(0xe8dcc4, 0.9);
  for (let i = 0; i <= 10; i++) {
    box(g, 0.12, 0.85, 0.12, fenceMat, -5 + i, 0.42, -5.0, 0.02);
    box(g, 0.12, 0.85, 0.12, fenceMat, -5.0, 0.42, -5 + i, 0.02);
  }
  box(g, 10.2, 0.09, 0.06, fenceMat, 0, 0.72, -5.0).castShadow = false;
  box(g, 0.06, 0.09, 10.2, fenceMat, -5.0, 0.72, 0).castShadow = false;
  // stepping-stone paths: entrance → lawn → chest under the tree, with
  // a branch along the south edge to the pool deck, so the walking
  // routes read clearly and nothing sits in the way of them
  const stoneMat = std(0xcfc4ae, 0.95);
  for (const [x, z] of [
    [-2.4, 3.7], [-1.2, 3.6], [-0.1, 3.55],
    [-0.5, 2.4], [-1.1, 1.2], [-0.4, 0.1], [-1.3, -1.1], [-1.95, -2.05],
  ] as const) {
    const s = cyl(g, 0.42, 0.46, 0.06, stoneMat, x, 0.031, z, 18);
    s.castShadow = false;
  }
  // the big tree (chest lives under it)
  const tree = new THREE.Group();
  tree.position.set(-3.5, 0, -3.3);
  g.add(tree);
  cyl(tree, 0.22, 0.34, 1.9, std(0x7c4f27, 0.95), 0, 0.95, 0, 12);
  const branch = cyl(tree, 0.08, 0.12, 1.1, std(0x7c4f27, 0.95), 0.55, 2.1, 0, 8);
  branch.rotation.z = -0.7;
  sph(tree, 1.25, std(0x69a05e), 0, 3.1, 0, 1, 0.9, 1);
  sph(tree, 0.9, std(0x7cb56e), 0.95, 2.6, 0.3, 1, 0.85, 1);
  sph(tree, 0.8, std(0x5d9153), -0.9, 2.7, -0.25, 1, 0.85, 1);
  sph(tree, 0.28, std(0xe86a6a, 0.6), 0.5, 2.8, 0.75).castShadow = false;
  sph(tree, 0.24, std(0xe86a6a, 0.6), -0.7, 3.3, 0.55).castShadow = false;
  // treasure chest under the tree
  const chest = new THREE.Group();
  chest.name = "fixture-chest";
  chest.position.set(-2.35, 0, -2.7);
  chest.rotation.y = 0.6;
  g.add(chest);
  box(chest, 0.85, 0.5, 0.6, std(0x9a6a34), 0, 0.25, 0, 0.04);
  const lid = cyl(chest, 0.31, 0.31, 0.85, std(0xa9773e), 0, 0.5, 0, 14);
  lid.rotation.z = Math.PI / 2;
  lid.scale.z = 1; // cylinder axis along x after rotation
  box(chest, 0.14, 0.22, 0.05, std(COL.gold, 0.35, 0.7), 0, 0.38, 0.31, 0.01);
  // the pet's resting spot in the tree shade along the west fence:
  // a little bed with a cushion and a water bowl beside it, out of
  // the walking routes (collision volume in collision.ts)
  const petBed = new THREE.Group();
  petBed.name = "fixture-petbed";
  petBed.position.set(-3.9, 0, -1.55);
  g.add(petBed);
  box(petBed, 1.05, 0.16, 0.75, std(0x8fb0c9), 0, 0.08, 0, 0.06);
  box(petBed, 0.88, 0.12, 0.58, std(0xf3e3cf), 0, 0.18, 0, 0.05);
  box(petBed, 1.05, 0.3, 0.12, std(0x7396b5), 0, 0.15, -0.34, 0.05);
  cyl(petBed, 0.16, 0.12, 0.09, std(COL.terracotta), 0.78, 0.045, 0.18, 16);
  cyl(petBed, 0.13, 0.13, 0.02, std(0x6fb3e8, 0.25), 0.78, 0.09, 0.18, 16).castShadow = false;
  // swimming pool (she turns into a fat whale in here), with a wooden
  // deck along its west and south sides to climb in and out from
  const pool = new THREE.Group();
  pool.name = "fixture-pool";
  pool.position.set(2.8, 0, 2.6);
  g.add(pool);
  box(pool, 3.3, 0.34, 2.5, std(0xe8dcc4, 0.7), 0, 0.17, 0, 0.05);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x57b6e8, roughness: 0.15, transparent: true, opacity: 0.85,
    emissive: 0x2a7ab5, emissiveIntensity: 0.25,
  });
  // tagged so the scene can deepen the blue shimmer after dark
  waterMat.userData.poolGlow = true;
  const water = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 2.1), waterMat);
  water.position.y = 0.33;
  water.name = "pool-water";
  pool.add(water);
  // soft underwater lights: faint by day, gentle blue pools at night
  const poolLightMat = new THREE.MeshStandardMaterial({
    color: 0xbfe6ff, roughness: 0.3, emissive: 0x4aa8e8, emissiveIntensity: 0.25,
  });
  poolLightMat.userData.poolGlow = true;
  for (const [lx, lz] of [[-1.1, -0.7], [0, 0.55], [1.1, -0.7]] as const) {
    const orb = sph(pool, 0.09, poolLightMat, lx, 0.3, lz, 1, 0.55, 1);
    orb.castShadow = false;
  }
  // deck planks (walkable, purely visual): west strip + south strip
  const deckMat = std(0xb98a5a, 0.9);
  const deckMatAlt = std(0xa87c4f, 0.9);
  for (let i = 0; i < 9; i++) {
    const plank = box(g, 0.8, 0.05, 0.26, i % 2 ? deckMatAlt : deckMat, 0.72, 0.025, 1.5 + i * 0.28, 0.01);
    plank.castShadow = false;
  }
  for (let i = 0; i < 12; i++) {
    const plank = box(g, 0.26, 0.05, 0.55, i % 2 ? deckMatAlt : deckMat, 1.3 + i * 0.28, 0.025, 4.14, 0.01);
    plank.castShadow = false;
  }
  // a folded towel waiting on the deck
  box(g, 0.5, 0.07, 0.34, std(0xf2a0c0, 0.95), 3.9, 0.085, 4.14, 0.03).castShadow = false;
  box(g, 0.42, 0.05, 0.28, std(0xfdf6ea, 0.95), 3.9, 0.14, 4.14, 0.02).castShadow = false;
  // training dummy on its own round practice mat, clear of the pool
  // deck and the lawn paths (the mat is walkable; she stands on it)
  const mat = cyl(g, 0.95, 0.95, 0.03, std(0xd9b878, 0.95), 3.3, 0.015, -2.7, 36);
  mat.castShadow = false;
  const matRing = cyl(g, 0.78, 0.78, 0.034, std(0xc96f5a, 0.95), 3.3, 0.017, -2.7, 36);
  matRing.castShadow = false;
  const matInner = cyl(g, 0.6, 0.6, 0.038, std(0xe8d3b8, 0.95), 3.3, 0.019, -2.7, 36);
  matInner.castShadow = false;
  const dummy = new THREE.Group();
  dummy.name = "fixture-dummy";
  dummy.position.set(3.3, 0, -2.7);
  g.add(dummy);
  cyl(dummy, 0.3, 0.36, 0.1, std(0x6e5136), 0, 0.05, 0, 14);
  cyl(dummy, 0.07, 0.09, 1.0, std(0x7c4f27), 0, 0.55, 0, 10);
  const straw = std(0xd9b878, 0.95);
  const dbody = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.55, 6, 14), straw);
  dbody.position.y = 1.35;
  dbody.castShadow = true;
  dummy.add(dbody);
  sph(dummy, 0.24, straw, 0, 2.05, 0);
  const armBar = cyl(dummy, 0.045, 0.045, 1.15, std(0x7c4f27), 0, 1.6, 0, 8);
  armBar.rotation.z = Math.PI / 2;
  box(dummy, 0.5, 0.16, 0.05, std(COL.red, 0.7), 0, 1.38, 0.3, 0.02).castShadow = false;
  // bushes in the corners and flowers along the fence/edges, keeping
  // the lawn, paths and practice mat clear
  sph(g, 0.55, std(0x69a05e), 4.4, 0.35, -4.2, 1, 0.75, 1);
  sph(g, 0.45, std(0x7cb56e), -4.4, 0.3, 1.8, 1, 0.75, 1);
  for (const [x, z, c] of [[0.8, -4.55, 0xf2a0c0], [1.35, -4.5, 0xf7d774], [-2.2, 4.5, 0xf2a0c0], [4.55, 0.6, 0xf7d774], [-4.55, -0.2, 0xf2a0c0]] as const) {
    sph(g, 0.09, std(c, 0.7), x, 0.22, z).castShadow = false;
    cyl(g, 0.02, 0.02, 0.2, std(COL.leaf), x, 0.1, z, 6).castShadow = false;
  }

  /* ---- night scene: string lights, warm pools of light, stars & moon.
     Bulbs reuse the indoor glow material and the lights reuse the
     warmLight tag, so the scene's day/night cycle drives them all:
     bright after dark, faded out by day. ---- */
  // festoon strings along both fences, just above the top rail
  stringLights(g, new THREE.Vector3(-4.9, 1.12, -4.92), new THREE.Vector3(4.9, 1.12, -4.92), 0.16, 0.06);
  stringLights(g, new THREE.Vector3(-4.92, 1.12, -4.9), new THREE.Vector3(-4.92, 1.12, 4.9), 0.16, 0.06);
  // draped across the tree canopy's camera-facing sides (clear of the foliage)
  stringLights(g, new THREE.Vector3(-4.65, 3.05, -1.95), new THREE.Vector3(-2.35, 3.05, -1.95), 0.34, 0.06);
  stringLights(g, new THREE.Vector3(-1.95, 3.05, -4.45), new THREE.Vector3(-1.95, 3.05, -2.15), 0.34, 0.06);
  stringLights(g, new THREE.Vector3(-4.6, 2.45, -2.05), new THREE.Vector3(-2.5, 2.45, -2.05), 0.3, 0.06);
  // one long festoon from the tree across the back of the yard
  stringLights(g, new THREE.Vector3(-2.6, 2.9, -3.0), new THREE.Vector3(4.8, 1.15, -4.9), 0.5, 0.06);
  // warm light pools: over the pet nest/tree corner and the back path
  const yardWarm = (x: number, y: number, z: number, power: number, color = 0xffc98a) => {
    const l = new THREE.PointLight(color, 0, 9, 1.7);
    l.position.set(x, y, z);
    l.userData.warmLight = true;
    l.userData.power = power;
    g.add(l);
  };
  yardWarm(-3.3, 2.1, -2.7, 11);
  yardWarm(1.6, 1.7, -3.9, 8);
  // cool blue wash rising off the pool water at night
  yardWarm(2.8, 1.0, 2.6, 3.5, 0x6fc3ff);

  // stars on two backdrop planes behind the fences (far side from camera)
  const starPos: number[] = [];
  // seeded LCG so the stars scatter instead of lining up in diagonals
  let seed = 20261211;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 170; i++) {
    const a = rand() * 14 - 7; // -7..7 along the plane
    const y = 2.2 + rand() * 5.6; // 2.2..7.8 up
    if (i % 2 === 0) starPos.push(a, y, -7.6);
    else starPos.push(-7.6, y, a);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeaf0ff, size: 2.6, sizeAttenuation: false,
    transparent: true, opacity: 0, depthWrite: false,
  });
  starMat.userData.nightOpacity = 0.95;
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = "yard-stars";
  g.add(stars);
  // moon high over the back fence
  const moon = new THREE.Group();
  moon.name = "yard-moon";
  moon.position.set(-0.5, 6.6, -6.8);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xfdf3d0, transparent: true, opacity: 0, depthWrite: false,
  });
  moonMat.userData.nightOpacity = 1;
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), moonMat);
  moonDisc.position.z = 0.01;
  moon.add(moonDisc);
  const craterMat = new THREE.MeshBasicMaterial({
    color: 0xe3d2a4, transparent: true, opacity: 0, depthWrite: false,
  });
  craterMat.userData.nightOpacity = 0.8;
  for (const [cx, cy, cr] of [[-0.22, 0.16, 0.14], [0.25, -0.19, 0.11], [0.07, 0.33, 0.08]] as const) {
    const crater = new THREE.Mesh(new THREE.CircleGeometry(cr, 20), craterMat);
    crater.position.set(cx, cy, 0.02);
    moon.add(crater);
  }
  moon.lookAt(11.5, 10.5, 11.5); // face the diorama camera
  g.add(moon);
  return { group: g, skyMat: null };
}

/* ------------------------- Christmas decorations ------------------------- */
// Seasonal overlay for all three rooms, built as one toggleable group per
// room (the scene shows/hides it and drives the twinkle + falling snow).
// Everything is procedural; bulbs carry the same glow tag as the lamps so
// the day/night cycle dims them by day and lets them bloom after dark.

export interface ChristmasDecor {
  group: THREE.Group;
  snow: THREE.Points[];
  twinkles: THREE.MeshStandardMaterial[];
}

const XMAS = {
  pine: 0x2e6b46,
  pineDark: 0x24563a,
  pineLight: 0x3d8560,
  red: 0xc93a3a,
  redDeep: 0xa82c34,
  gold: 0xe3b34c,
  cream: 0xfdf6ea,
  snow: 0xf4f8ff,
  teal: 0x4aa8a0,
};

function xmasRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

class XmasKit {
  twinkles: THREE.MeshStandardMaterial[] = [];
  snow: THREE.Points[] = [];
  private phase = 0;

  bulb(parent: THREE.Object3D, x: number, y: number, z: number, color: number, r = 0.035): void {
    const m = new THREE.MeshStandardMaterial({
      color, roughness: 0.35, emissive: color, emissiveIntensity: 0.9,
    });
    m.userData.glow = true;
    m.userData.twinklePhase = this.phase;
    this.phase += 1.37;
    this.twinkles.push(m);
    const b = sph(parent, r, m, x, y, z);
    b.castShadow = false;
  }

  gift(parent: THREE.Object3D, x: number, z: number, size: number, color: number, ribbon: number, rot = 0): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    parent.add(g);
    box(g, size, size * 0.72, size * 0.82, std(color, 0.75), 0, size * 0.36, 0, 0.015);
    box(g, size * 1.02, size * 0.14, size * 0.86, std(color, 0.7), 0, size * 0.76, 0, 0.01);
    const rib = std(ribbon, 0.55);
    box(g, size * 0.2, size * 0.86, size * 0.86, rib, 0, size * 0.42, 0).castShadow = false;
    box(g, size * 1.04, size * 0.86, size * 0.2, rib, 0, size * 0.42, 0).castShadow = false;
    for (const side of [-1, 1] as const) {
      const loop = sph(g, size * 0.13, rib, size * 0.11 * side, size * 0.9, 0, 1.25, 0.55, 0.7);
      loop.rotation.z = side * -0.45;
      loop.castShadow = false;
    }
  }

  /** Foliage swag between two points, with berries and warm bulbs. */
  garland(parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, sag = 0.32): void {
    const greens = [std(XMAS.pine, 0.95), std(XMAS.pineLight, 0.95), std(XMAS.pineDark, 0.95)];
    const berry = std(XMAS.red, 0.5);
    const bauble = std(XMAS.gold, 0.35, 0.55);
    const n = Math.max(10, Math.round(from.distanceTo(to) * 7));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = from.clone().lerp(to, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      const leaf = sph(parent, 0.075, greens[i % 3]!, p.x, p.y, p.z, 1.15, 0.8, 1.15);
      leaf.castShadow = false;
      if (i % 4 === 2) sph(parent, 0.032, berry, p.x + 0.03, p.y - 0.055, p.z + 0.03).castShadow = false;
      if (i % 6 === 4) sph(parent, 0.042, bauble, p.x, p.y - 0.1, p.z + 0.02).castShadow = false;
      if (i % 3 === 1) this.bulb(parent, p.x, p.y - 0.075, p.z + 0.045, i % 6 === 1 ? 0xffc98a : 0xff8a7a, 0.03);
    }
  }

  /** Wreath in the XY plane facing +z; rotate the group for a side wall. */
  wreath(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.34, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.3, 10, 28), std(XMAS.pine, 0.95));
    ring.castShadow = false;
    g.add(ring);
    const rand = xmasRand(Math.round(x * 100 + y * 37 + r * 1000));
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rand() * 0.15;
      const rr = r + (rand() - 0.5) * r * 0.34;
      const leaf = sph(g, r * 0.17, std(i % 2 ? XMAS.pineLight : XMAS.pineDark, 0.95),
        Math.cos(a) * rr, Math.sin(a) * rr, 0.03 + rand() * 0.04, 1, 0.85, 0.7);
      leaf.castShadow = false;
      if (i % 4 === 0) sph(g, r * 0.09, std(XMAS.red, 0.5), Math.cos(a) * rr, Math.sin(a) * rr, 0.1).castShadow = false;
      if (i % 6 === 3) this.bulb(g, Math.cos(a) * rr, Math.sin(a) * rr, 0.11, 0xffd98a, 0.028);
    }
    // bow at the bottom
    const bowMat = std(XMAS.red, 0.65);
    for (const side of [-1, 1] as const) {
      const wing = sph(g, r * 0.2, bowMat, r * 0.2 * side, -r * 1.02, 0.09, 1.3, 0.62, 0.45);
      wing.rotation.z = side * -0.5;
      wing.castShadow = false;
      const tail = box(g, r * 0.16, r * 0.42, 0.02, bowMat, r * 0.13 * side, -r * 1.32, 0.07);
      tail.rotation.z = side * 0.22;
      tail.castShadow = false;
    }
    sph(g, r * 0.13, bowMat, 0, -r * 1.02, 0.1).castShadow = false;
  }

  /** Stocking in the XY plane facing +z, cuff at the given top point. */
  stocking(parent: THREE.Object3D, x: number, y: number, z: number, color: number, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    parent.add(g);
    const body = std(color, 0.9);
    box(g, 0.24, 0.11, 0.07, std(XMAS.cream, 0.95), 0, -0.05, 0, 0.02).castShadow = false;
    box(g, 0.2, 0.42, 0.06, body, 0, -0.31, 0, 0.025).castShadow = false;
    box(g, 0.34, 0.17, 0.06, body, 0.07, -0.56, 0, 0.05).castShadow = false;
    sph(g, 0.085, body, 0.22, -0.56, 0, 1, 0.95, 0.42).castShadow = false;
    box(g, 0.2, 0.07, 0.065, std(XMAS.cream, 0.95), 0, -0.2, 0.004).castShadow = false;
    sph(g, 0.035, std(XMAS.gold, 0.4, 0.5), 0, -0.36, 0.045).castShadow = false;
    // a candy cane peeking out of the cuff
    const cane = cyl(g, 0.018, 0.018, 0.24, std(0xffffff, 0.6), 0.06, 0.08, 0, 8);
    cane.rotation.z = -0.22;
    cane.castShadow = false;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.018, 8, 14, Math.PI), std(XMAS.red, 0.6));
    hook.position.set(0.105, 0.2, 0);
    hook.rotation.z = -0.22;
    g.add(hook);
  }

  star(parent: THREE.Object3D, x: number, y: number, z: number, r: number): void {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const mat = new THREE.MeshStandardMaterial({
      color: XMAS.gold, roughness: 0.3, metalness: 0.45,
      emissive: 0xffb45e, emissiveIntensity: 0.9,
    });
    mat.userData.glow = true;
    mat.userData.twinklePhase = this.phase;
    this.phase += 1.37;
    this.twinkles.push(mat);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: r * 0.28, bevelEnabled: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z - r * 0.14);
    mesh.castShadow = false;
    parent.add(mesh);
  }

  /** A decorated Christmas tree; scale 1 ≈ 2.85 tall, gifts at its base. */
  tree(parent: THREE.Object3D, x: number, z: number, scale = 1, withGifts = true): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    parent.add(g);
    // red tree skirt + trunk
    cyl(g, 0.74, 0.8, 0.05, std(XMAS.redDeep, 0.95), 0, 0.025, 0, 28).castShadow = false;
    cyl(g, 0.72, 0.72, 0.02, std(XMAS.cream, 0.95), 0, 0.055, 0, 28).castShadow = false;
    cyl(g, 0.09, 0.13, 0.5, std(0x7c4f27, 0.95), 0, 0.28, 0, 10);
    const layers: Array<[number, number, number]> = [
      [0.8, 1.05, 0.92], [0.64, 0.95, 1.42], [0.47, 0.85, 1.88], [0.3, 0.68, 2.28],
    ];
    const greens = [XMAS.pineDark, XMAS.pine, XMAS.pineLight, XMAS.pine];
    layers.forEach(([r, h, y], i) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 22), std(greens[i]!, 0.95));
      cone.position.y = y;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
      // snow dusting on the layer's rim
      const rand = xmasRand(900 + i * 131);
      for (let k = 0; k < 7; k++) {
        const a = rand() * Math.PI * 2;
        const rr = r * (0.55 + rand() * 0.35);
        const dust = sph(g, 0.09 + rand() * 0.05, std(XMAS.snow, 1),
          Math.cos(a) * rr, y - h / 2 + (1 - rr / r) * h + 0.03, Math.sin(a) * rr, 1.2, 0.32, 1.2);
        dust.castShadow = false;
      }
      // gold garland ring hugging the layer
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.82, 0.022, 8, 36),
        std(XMAS.gold, 0.4, 0.5),
      );
      ring.position.y = y - h * 0.28;
      ring.rotation.x = Math.PI / 2;
      ring.rotation.y = i * 0.4;
      ring.castShadow = false;
      g.add(ring);
    });
    // ornaments + a spiral of warm lights winding up the tree
    const ornColors = [XMAS.red, XMAS.gold, XMAS.teal, 0xf2a0c0, 0x7fb2f0];
    const rand = xmasRand(20261225);
    for (let i = 0; i < 42; i++) {
      const t = i / 42;
      const y = 0.55 + t * 1.95;
      const rAtY = 0.82 * (1 - t * 0.78);
      const a = t * Math.PI * 7 + rand() * 0.5;
      const orn = sph(g, 0.045 + rand() * 0.02, std(ornColors[i % ornColors.length]!, 0.35, 0.35),
        Math.cos(a) * rAtY, y, Math.sin(a) * rAtY);
      orn.castShadow = false;
    }
    for (let i = 0; i < 34; i++) {
      const t = i / 34;
      const y = 0.5 + t * 2.05;
      const rAtY = 0.86 * (1 - t * 0.8);
      const a = t * Math.PI * 9 + 0.8;
      this.bulb(g, Math.cos(a) * rAtY, y, Math.sin(a) * rAtY,
        [0xffd98a, 0xff8a7a, 0x9fe8c9, 0x9fd0ff][i % 4]!, 0.034);
    }
    this.star(g, 0, 2.72, 0, 0.17);
    // warm light spilling from the tree after dark
    const light = new THREE.PointLight(0xffc98a, 0, 6, 1.8);
    light.position.set(0, 1.5, 0.4);
    light.userData.warmLight = true;
    light.userData.power = 5.5;
    g.add(light);
    if (withGifts) {
      this.gift(g, 0.58, 0.52, 0.42, XMAS.red, XMAS.gold, 0.4);
      this.gift(g, -0.55, 0.58, 0.34, XMAS.teal, XMAS.cream, -0.3);
      this.gift(g, 0.08, 0.78, 0.3, XMAS.gold, XMAS.red, 0.15);
      this.gift(g, -0.72, 0.05, 0.28, 0x5a7fc9, XMAS.cream, 0.7);
    }
  }

  /** Falling snow inside a box; the scene animates y + a gentle drift. */
  snowfall(
    parent: THREE.Object3D,
    min: THREE.Vector3,
    max: THREE.Vector3,
    count: number,
    driftAxis: "x" | "z",
    size = 0.05,
  ): void {
    const rand = xmasRand(count * 31 + Math.round(min.x * 10 + max.z * 7));
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = min.x + rand() * (max.x - min.x);
      pos[i * 3 + 1] = min.y + rand() * (max.y - min.y);
      pos[i * 3 + 2] = min.z + rand() * (max.z - min.z);
      speeds[i] = 0.22 + rand() * 0.3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffffff, size, transparent: true, opacity: 0.9, depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.snow = {
      base: pos.slice(), speeds, minY: min.y, maxY: max.y, driftAxis,
    };
    points.frustumCulled = false;
    parent.add(points);
    this.snow.push(points);
  }

  /** Multicolour festoon bulbs along a line (mixed into existing strings). */
  festoon(parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, sag = 0.16): void {
    const colors = [0xff8a7a, 0xffd98a, 0x9fe8c9, 0x9fd0ff, 0xf2a0c0];
    const n = Math.max(8, Math.round(from.distanceTo(to) * 3.2));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const p = from.clone().lerp(to, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      this.bulb(parent, p.x, p.y, p.z, colors[i % colors.length]!, 0.045);
    }
  }
}

function buildLivingChristmas(kit: XmasKit): THREE.Group {
  const g = new THREE.Group();
  // the tree: back-left corner, clear of the TV sightline (sofa→TV runs
  // down x≈0.6), the doorway path and the bookshelf on the left wall
  kit.tree(g, -4.05, -4.0, 1);
  // garland swags along the back wall and the left wall
  kit.garland(g, new THREE.Vector3(-3.9, 3.08, -4.92), new THREE.Vector3(-0.7, 3.08, -4.92), 0.3);
  kit.garland(g, new THREE.Vector3(0.9, 3.08, -4.92), new THREE.Vector3(4.7, 3.08, -4.92), 0.3);
  kit.garland(g, new THREE.Vector3(-4.92, 3.08, -4.7), new THREE.Vector3(-4.92, 3.08, -1.2), 0.3);
  // wreath on the left wall behind the tree corner + one by the door
  kit.wreath(g, -4.93, 2.2, -3.55, 0.36, Math.PI / 2);
  kit.wreath(g, -4.93, 1.95, 1.55, 0.3, Math.PI / 2);
  // stockings on the back wall beside the TV
  kit.stocking(g, -1.95, 2.05, -4.93, XMAS.red);
  kit.stocking(g, -1.5, 2.05, -4.93, XMAS.pine);
  kit.stocking(g, 2.28, 2.0, -4.93, XMAS.red);
  // garland ring + baubles around the pendant shade
  const pendantRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 24), std(XMAS.pine, 0.95));
  pendantRing.position.set(0.4, 2.36, 0.2);
  pendantRing.rotation.x = Math.PI / 2;
  pendantRing.castShadow = false;
  g.add(pendantRing);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.bulb(g, 0.4 + Math.cos(a) * 0.31, 2.3, 0.2 + Math.sin(a) * 0.31, i % 2 ? 0xffd98a : 0xff8a7a, 0.03);
  }
  // snow falling outside the left-wall window + a snowy sill
  kit.snowfall(g, new THREE.Vector3(-4.96, 1.18, -2.22), new THREE.Vector3(-4.96, 2.72, -0.58), 90, "z", 0.045);
  box(g, 0.3, 0.05, 1.95, std(XMAS.snow, 1), -4.9, 1.16, -1.4).castShadow = false;
  // a couple of extra gifts by the sofa-side floor lamp corner
  kit.gift(g, 3.15, -0.85, 0.36, XMAS.red, XMAS.cream, 0.3);
  kit.gift(g, 3.55, -0.45, 0.27, XMAS.pine, XMAS.gold, -0.5);
  return g;
}

function buildBedroomChristmas(kit: XmasKit): THREE.Group {
  const g = new THREE.Group();
  // mini tree in the front-right corner, clear of the tatami and paths
  kit.tree(g, 4.35, 2.35, 0.5);
  // garland over the bed headboard wall + along the left wall
  kit.garland(g, new THREE.Vector3(-3.85, 2.95, -4.92), new THREE.Vector3(-0.55, 2.95, -4.92), 0.34);
  kit.garland(g, new THREE.Vector3(-4.92, 3.08, -4.7), new THREE.Vector3(-4.92, 3.08, -1.4), 0.3);
  // wreath between the wall art and the window
  kit.wreath(g, 1.08, 2.42, -4.93, 0.32);
  kit.wreath(g, -4.93, 2.05, 1.6, 0.28, Math.PI / 2);
  // stockings above the bed, ready for Santa
  kit.stocking(g, -3.55, 2.2, -4.93, XMAS.red);
  kit.stocking(g, -3.08, 2.2, -4.93, XMAS.pine);
  kit.stocking(g, -2.61, 2.2, -4.93, XMAS.teal);
  // warm fairy lights framing the window
  const fx0 = 1.68, fx1 = 3.52, fy0 = 1.14, fy1 = 2.78;
  kit.festoon(g, new THREE.Vector3(fx0, fy1, -4.9), new THREE.Vector3(fx1, fy1, -4.9), 0.12);
  kit.festoon(g, new THREE.Vector3(fx0, fy1, -4.9), new THREE.Vector3(fx0, fy0, -4.9), 0.02);
  kit.festoon(g, new THREE.Vector3(fx1, fy1, -4.9), new THREE.Vector3(fx1, fy0, -4.9), 0.02);
  // snow outside the bedroom window + snowy sill
  kit.snowfall(g, new THREE.Vector3(1.78, 1.2, -4.96), new THREE.Vector3(3.42, 2.7, -4.96), 90, "x", 0.045);
  box(g, 1.95, 0.05, 0.3, std(XMAS.snow, 1), 2.6, 1.16, -4.9).castShadow = false;
  // pendant garland ring, matching the living room
  const pendantRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 24), std(XMAS.pine, 0.95));
  pendantRing.position.set(0.9, 2.36, -1.5);
  pendantRing.rotation.x = Math.PI / 2;
  pendantRing.castShadow = false;
  g.add(pendantRing);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.bulb(g, 0.9 + Math.cos(a) * 0.31, 2.3, -1.5 + Math.sin(a) * 0.31, i % 2 ? 0xffd98a : 0x9fe8c9, 0.03);
  }
  // gift boxes waiting by the nightstand corner of the bed
  kit.gift(g, -0.55, -3.55, 0.34, XMAS.red, XMAS.gold, 0.25);
  kit.gift(g, -0.18, -3.85, 0.26, XMAS.teal, XMAS.cream, -0.4);
  return g;
}

function buildYardChristmas(kit: XmasKit): THREE.Group {
  const g = new THREE.Group();
  const snowMat = std(XMAS.snow, 1);
  // snow blanket patches across the lawn (kept off the stone paths/pool)
  const patches: Array<[number, number, number]> = [
    [-1.8, -3.9, 1.5], [0.4, -3.2, 1.2], [3.9, -3.6, 1.1], [-3.6, 0.4, 1.3],
    [-1.2, -0.6, 1.4], [1.3, 0.6, 1.5], [-3.4, 3.6, 1.2], [0.2, 4.4, 1.1],
    [4.3, 0.9, 1.0], [-0.6, 1.9, 1.0],
  ];
  const patchMat = new THREE.MeshStandardMaterial({
    color: XMAS.snow, roughness: 1, transparent: true, opacity: 0.92,
  });
  patches.forEach(([x, z, r], i) => {
    const p = sph(g, r * 0.74, patchMat, x, 0.008, z, 1, 0.035, 0.76);
    p.castShadow = false;
    p.receiveShadow = true;
    // a smaller satellite drift so the blanket edge reads irregular
    const q = sph(g, r * 0.42, patchMat,
      x + (i % 2 ? 0.55 : -0.5), 0.006, z + (i % 3 === 0 ? 0.4 : -0.35), 1, 0.03, 0.8);
    q.castShadow = false;
    q.receiveShadow = true;
  });
  // snow caps on the fence rails + posts
  box(g, 10.2, 0.06, 0.14, snowMat, 0, 0.8, -5.0).castShadow = false;
  box(g, 0.14, 0.06, 10.2, snowMat, -5.0, 0.8, 0).castShadow = false;
  for (let i = 0; i <= 10; i++) {
    sph(g, 0.1, snowMat, -5 + i, 0.88, -5.0, 1, 0.55, 1).castShadow = false;
    sph(g, 0.1, snowMat, -5.0, 0.88, -5 + i, 1, 0.55, 1).castShadow = false;
  }
  // snow resting on the tree canopy, chest lid, dummy head and pool rim
  sph(g, 0.68, snowMat, -3.6, 3.92, -3.4, 1, 0.22, 1).castShadow = false;
  sph(g, 0.44, snowMat, -2.6, 3.32, -3.05, 1, 0.22, 1).castShadow = false;
  sph(g, 0.4, snowMat, -4.35, 3.38, -3.5, 1, 0.22, 1).castShadow = false;
  const chestSnow = sph(g, 0.42, snowMat, -2.35, 0.78, -2.7, 1.15, 0.28, 0.8);
  chestSnow.rotation.y = 0.6;
  chestSnow.castShadow = false;
  sph(g, 0.24, snowMat, 3.3, 2.26, -2.7, 1, 0.4, 1).castShadow = false;
  box(g, 3.34, 0.05, 0.22, snowMat, 2.8, 0.37, 1.42).castShadow = false;
  box(g, 0.22, 0.05, 2.54, snowMat, 4.42, 0.37, 2.6).castShadow = false;
  // multicolour bulbs mixed into the existing fence/tree string lights
  kit.festoon(g, new THREE.Vector3(-4.9, 1.2, -4.86), new THREE.Vector3(4.9, 1.2, -4.86), 0.16);
  kit.festoon(g, new THREE.Vector3(-4.86, 1.2, -4.9), new THREE.Vector3(-4.86, 1.2, 4.9), 0.16);
  kit.festoon(g, new THREE.Vector3(-4.65, 3.12, -1.9), new THREE.Vector3(-2.35, 3.12, -1.9), 0.34);
  kit.festoon(g, new THREE.Vector3(-2.6, 2.98, -2.95), new THREE.Vector3(4.8, 1.22, -4.84), 0.5);
  // garland + wreath on the back fence
  kit.garland(g, new THREE.Vector3(-4.6, 1.02, -4.88), new THREE.Vector3(-1.4, 1.02, -4.88), 0.22);
  kit.garland(g, new THREE.Vector3(2.9, 1.02, -4.88), new THREE.Vector3(4.7, 1.02, -4.88), 0.22);
  kit.wreath(g, -0.55, 1.15, -4.9, 0.34);
  kit.wreath(g, -4.9, 1.15, 0.6, 0.3, Math.PI / 2);
  // the snowman, back fence, clear of the dummy and the chest path
  const sm = new THREE.Group();
  sm.position.set(1.7, 0, -4.0);
  sm.rotation.y = 0.65;
  sm.scale.setScalar(1.18);
  g.add(sm);
  // soft blue shadow disc so he reads against the snow blanket
  const smShadow = cyl(g, 0.62, 0.62, 0.015, std(0xb9cdea, 1), 1.7, 0.012, -4.0, 24);
  smShadow.castShadow = false;
  sph(sm, 0.47, snowMat, 0, 0.36, 0, 1, 0.88, 1);
  sph(sm, 0.35, snowMat, 0, 0.92, 0, 1, 0.95, 1);
  sph(sm, 0.26, snowMat, 0, 1.42, 0);
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 10), std(0xf28c4a, 0.7));
  carrot.position.set(0, 1.42, 0.34);
  carrot.rotation.x = Math.PI / 2;
  carrot.castShadow = false;
  sm.add(carrot);
  for (const side of [-1, 1] as const) {
    sph(sm, 0.032, std(0x26355e, 0.4), 0.09 * side, 1.52, 0.22).castShadow = false;
    sph(sm, 0.045, std(0xf2a0a0, 0.9), 0.17 * side, 1.38, 0.18, 1, 0.7, 0.5).castShadow = false;
    // stick arms
    const arm = cyl(sm, 0.022, 0.03, 0.62, std(0x7c4f27, 0.95), 0.48 * side, 1.08, 0, 7);
    arm.rotation.z = side * -1.05;
    arm.castShadow = false;
    const twig = cyl(sm, 0.012, 0.016, 0.24, std(0x7c4f27, 0.95), 0.72 * side, 1.3, 0, 6);
    twig.rotation.z = side * -0.5;
    twig.castShadow = false;
  }
  for (const y of [1.02, 0.84]) sph(sm, 0.04, std(0x26355e, 0.5), 0, y, 0.32).castShadow = false;
  // red scarf with a hanging tail + a little Santa hat
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.105, 10, 22), std(XMAS.red, 0.9));
  scarf.position.y = 1.22;
  scarf.rotation.x = Math.PI / 2;
  scarf.castShadow = false;
  sm.add(scarf);
  const scarfTail = box(sm, 0.16, 0.42, 0.05, std(XMAS.red, 0.9), 0.16, 0.98, 0.3, 0.02);
  scarfTail.rotation.z = 0.12;
  scarfTail.castShadow = false;
  box(sm, 0.16, 0.07, 0.055, std(XMAS.cream, 0.95), 0.185, 0.79, 0.3).castShadow = false;
  const hat = buildSantaHat(0.74);
  hat.position.set(0.05, 1.62, 0);
  hat.rotation.z = -0.28;
  sm.add(hat);
  // gifts tucked under the tree and beside 白泽's nest
  kit.gift(g, -4.42, -3.95, 0.38, XMAS.red, XMAS.gold, 0.3);
  kit.gift(g, -3.95, -4.35, 0.29, XMAS.teal, XMAS.cream, -0.4);
  kit.gift(g, -4.4, -0.72, 0.32, XMAS.gold, XMAS.red, 0.2);
  kit.gift(g, 1.05, -3.55, 0.3, XMAS.pine, XMAS.cream, 0.55);
  // gentle snowfall over the whole yard
  kit.snowfall(g, new THREE.Vector3(-5, 0.1, -5), new THREE.Vector3(5, 5.2, 5), 320, "x", 0.055);
  return g;
}


function buildKitchenChristmas(kit: XmasKit): THREE.Group {
  const g = new THREE.Group();
  kit.garland(g, new THREE.Vector3(-4.7, 3.08, -4.92), new THREE.Vector3(-1.6, 3.08, -4.92), 0.3);
  kit.garland(g, new THREE.Vector3(1.2, 3.08, -4.92), new THREE.Vector3(4.7, 3.08, -4.92), 0.3);
  kit.wreath(g, -4.93, 2.05, 2.1, 0.3, Math.PI / 2);
  kit.stocking(g, -4.93, 2.15, -3.3, XMAS.red, Math.PI / 2);
  kit.stocking(g, -4.93, 2.15, -2.85, XMAS.pine, Math.PI / 2);
  // gingerbread house on the right counter
  const house = new THREE.Group();
  house.position.set(1.95, 0.94, -4.62);
  g.add(house);
  const ginger = std(0xa86a34, 0.9);
  box(house, 0.52, 0.4, 0.42, ginger, 0, 0.2, 0, 0.02).castShadow = false;
  const roofL = box(house, 0.36, 0.05, 0.5, std(0x8a5226, 0.9), -0.15, 0.5, 0, 0.01);
  roofL.rotation.z = 0.72; roofL.castShadow = false;
  const roofR = box(house, 0.36, 0.05, 0.5, std(0x8a5226, 0.9), 0.15, 0.5, 0, 0.01);
  roofR.rotation.z = -0.72; roofR.castShadow = false;
  box(house, 0.56, 0.04, 0.46, std(XMAS.snow, 1), 0, 0.02, 0).castShadow = false;
  box(house, 0.14, 0.24, 0.02, std(0x6e4520, 0.9), 0, 0.14, 0.22).castShadow = false;
  for (const [x, y, c] of [[-0.16, 0.3, 0xe86a8a], [0.16, 0.3, 0x9fd0ff], [-0.16, 0.12, 0xf7d774], [0.16, 0.12, 0x9fe8c9]] as const) {
    sph(house, 0.035, std(c, 0.55), x, y, 0.22).castShadow = false;
  }
  for (let i = 0; i < 5; i++) {
    sph(house, 0.028, std(0xffffff, 0.8), -0.24 + i * 0.12, 0.42, 0.24).castShadow = false;
  }
  kit.snowfall(g, new THREE.Vector3(-0.45, 1.45, -4.96), new THREE.Vector3(0.95, 2.65, -4.96), 70, "x", 0.04);
  box(g, 1.8, 0.05, 0.3, std(XMAS.snow, 1), 0.25, 1.4, -4.9).castShadow = false;
  return g;
}

/** Floppy nightcap for the pajama outfit; brim at local y=0. */
export function buildNightCap(): THREE.Group {
  const g = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 24), std(0xf6d9e8, 0.95));
  brim.rotation.x = Math.PI / 2;
  brim.castShadow = false;
  g.add(brim);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.62, 20), std(0xc9a8d8, 0.9));
  cone.position.set(0.1, 0.24, 0);
  cone.rotation.z = -0.85;
  cone.castShadow = false;
  g.add(cone);
  sph(g, 0.09, std(0xfdf6ea, 0.95), 0.38, 0.38, 0).castShadow = false;
  sph(g, 0.035, std(0xf7d774, 0.6), -0.05, 0.22, 0.2).castShadow = false;
  sph(g, 0.03, std(0xf7d774, 0.6), 0.12, 0.34, 0.14).castShadow = false;
  return g;
}

/** Striped swim ring worn at the waist for the summer outfit. */
export function buildSwimRing(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 14, 36), std(0xf2a0c0, 0.55));
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = false;
  g.add(ring);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const stripe = sph(g, 0.105, std(i % 2 ? 0xffffff : 0x7fd8e8, 0.55),
      Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, 0.55, 1, 0.55);
    stripe.castShadow = false;
  }
  return g;
}

/** Red scarf for 傻妞's Christmas outfit, centred at the neck. */
export function buildHerScarf(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.07, 10, 24), std(0xc93a3a, 0.9));
  ring.rotation.x = Math.PI / 2 - 0.25;
  ring.castShadow = false;
  g.add(ring);
  const tail = box(g, 0.14, 0.4, 0.04, std(0xc93a3a, 0.9), 0.13, -0.24, 0.15, 0.015);
  tail.rotation.z = 0.12;
  tail.castShadow = false;
  box(g, 0.14, 0.06, 0.045, std(0xfdf6ea, 0.95), 0.155, -0.42, 0.15).castShadow = false;
  sph(g, 0.04, std(0xe3b34c, 0.35, 0.6), 0, -0.14, 0.2).castShadow = false;
  return g;
}

/** Build one room's Christmas overlay (toggleable group + animatables). */
export function buildChristmasDecor(room: "bedroom" | "living" | "kitchen" | "yard"): ChristmasDecor {
  const kit = new XmasKit();
  const group =
    room === "living" ? buildLivingChristmas(kit)
    : room === "bedroom" ? buildBedroomChristmas(kit)
    : room === "kitchen" ? buildKitchenChristmas(kit)
    : buildYardChristmas(kit);
  group.name = `christmas-${room}`;
  return { group, snow: kit.snow, twinkles: kit.twinkles };
}

/* ------------------------- Winter theme decorations ------------------------- */
// A second seasonal overlay, independent of the Christmas one: winter
// nights — star-pattern (星纹) snowflakes and window frost, warm paper
// star lanterns and candles, deep snow drifts in the yard. One
// toggleable group per room, exactly like the Christmas overlay, and
// just as layout-free: everything hangs, sits on sills/architecture or
// lies flat as walkable snow, so it adds no collision and switching it
// off restores the rooms precisely. The scene drives the snowfall and
// the warm twinkle; the winter-night lighting itself lives in
// applyDaylight (scene.ts), keyed off the same toggle.

export interface WinterDecor {
  group: THREE.Group;
  snow: THREE.Points[];
  twinkles: THREE.MeshStandardMaterial[];
}

const WINTER = {
  snow: 0xf2f6fc,
  ice: 0xcfe0f2,
  paper: 0xfdf3da,
  warm: 0xffc98a,
  flame: 0xffb45e,
  candle: 0xf6ead2,
  brass: 0xb08a4a,
};

/** Canvas sprite of a six-armed star snowflake — the 星纹 in the snow. */
function starFlakeTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,0.95)";
  g.lineWidth = 3;
  g.lineCap = "round";
  const cx = 32;
  const cy = 32;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const ex = cx + Math.cos(a) * 24;
    const ey = cy + Math.sin(a) * 24;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(ex, ey);
    g.stroke();
    // two small barbs near the tip of each arm
    for (const side of [-1, 1] as const) {
      const ba = a + side * 0.62;
      const bx = cx + Math.cos(a) * 15;
      const by = cy + Math.sin(a) * 15;
      g.beginPath();
      g.moveTo(bx, by);
      g.lineTo(bx + Math.cos(ba) * 9, by + Math.sin(ba) * 9);
      g.stroke();
    }
    // a tiny star point at the tip
    g.beginPath();
    g.arc(ex, ey, 2.4, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.fill();
  }
  g.beginPath();
  g.arc(cx, cy, 3.2, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Window frost: a mostly-clear pane whose corners grow crystalline
 * star patterns, like breath freezing on glass. Drawn once on a
 * canvas; the plane sits just inside the window, so it never touches
 * the room's floor plan.
 */
function frostTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 224;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 256, 224);
  const rand = xmasRand(20261212);
  const branch = (x: number, y: number, angle: number, len: number, depth: number) => {
    if (depth <= 0 || len < 4) return;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    g.strokeStyle = `rgba(235,244,255,${0.24 + depth * 0.09})`;
    g.lineWidth = Math.max(1, depth * 0.8);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(ex, ey);
    g.stroke();
    branch(ex, ey, angle - 0.5 - rand() * 0.25, len * 0.68, depth - 1);
    branch(ex, ey, angle + 0.5 + rand() * 0.25, len * 0.68, depth - 1);
    if (rand() < 0.5) branch(ex, ey, angle, len * 0.55, depth - 1);
  };
  // crystals grow inward from all four corners + the bottom edge
  branch(4, 220, -0.7, 66, 5);
  branch(252, 220, Math.PI + 0.7, 66, 5);
  branch(4, 4, 0.7, 52, 4);
  branch(252, 4, Math.PI - 0.7, 52, 4);
  branch(70, 222, -Math.PI / 2 + 0.25, 40, 4);
  branch(186, 222, -Math.PI / 2 - 0.25, 40, 4);
  // a soft milky bloom along the edges
  const grad = g.createLinearGradient(0, 224, 0, 150);
  grad.addColorStop(0, "rgba(226,238,252,0.35)");
  grad.addColorStop(1, "rgba(226,238,252,0)");
  g.fillStyle = grad;
  g.fillRect(0, 150, 256, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

class WinterKit {
  twinkles: THREE.MeshStandardMaterial[] = [];
  snow: THREE.Points[] = [];
  private phase = 0;
  private flakeTex: THREE.CanvasTexture | null = null;
  private frostTex: THREE.CanvasTexture | null = null;

  private nextPhase(): number {
    this.phase += 1.93;
    return this.phase;
  }

  /** Falling star-flakes inside a box; the scene animates them with
      the same snow metadata shape as the Christmas snowfall. */
  starSnowfall(
    parent: THREE.Object3D,
    min: THREE.Vector3,
    max: THREE.Vector3,
    count: number,
    driftAxis: "x" | "z",
    size = 0.09,
  ): void {
    if (!this.flakeTex) this.flakeTex = starFlakeTexture();
    const rand = xmasRand(count * 47 + Math.round(min.x * 13 + max.z * 11));
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = min.x + rand() * (max.x - min.x);
      pos[i * 3 + 1] = min.y + rand() * (max.y - min.y);
      pos[i * 3 + 2] = min.z + rand() * (max.z - min.z);
      // star flakes are big and light: they fall slower than round snow
      speeds[i] = 0.13 + rand() * 0.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.flakeTex, color: 0xffffff, size, transparent: true,
      opacity: 0.95, depthWrite: false, alphaTest: 0.05, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.snow = {
      base: pos.slice(), speeds, minY: min.y, maxY: max.y, driftAxis,
    };
    points.frustumCulled = false;
    parent.add(points);
    this.snow.push(points);
  }

  /** Frost pane in the XY plane facing +z, centred at the point. */
  frost(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, rotY = 0): void {
    if (!this.frostTex) this.frostTex = frostTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: this.frostTex, transparent: true, roughness: 0.4, metalness: 0,
      opacity: 0.92, depthWrite: false, emissive: 0xaec6e8, emissiveIntensity: 0.06,
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    pane.position.set(x, y, z);
    pane.rotation.y = rotY;
    pane.castShadow = false;
    pane.receiveShadow = false;
    parent.add(pane);
  }

  /**
   * A folded-paper star lantern hanging from a thin cord. The star is
   * the flat five-point shape with real depth; its warm paper glows
   * from inside (twinkle-tagged so the scene breathes it at night).
   */
  starLantern(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.21): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    parent.add(g);
    // y is the star's centre height; the cord runs from its top point
    // up to the ceiling line
    const ceilY = 3.35;
    const topOfStar = y + r * 1.02;
    const cordLen = Math.max(0.06, ceilY - topOfStar);
    const cord = cyl(g, 0.008, 0.008, cordLen, std(0x4a3b2c, 0.9), 0, topOfStar + cordLen / 2, 0, 6);
    cord.castShadow = false;
    const hangY = y;
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.52;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const mat = new THREE.MeshStandardMaterial({
      color: WINTER.paper, roughness: 0.85,
      emissive: WINTER.flame, emissiveIntensity: 0.85,
    });
    mat.userData.glow = true;
    mat.userData.twinklePhase = this.nextPhase();
    this.twinkles.push(mat);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: r * 0.5, bevelEnabled: true, bevelThickness: r * 0.12, bevelSize: r * 0.1, bevelSegments: 1 });
    const star = new THREE.Mesh(geo, mat);
    star.position.set(0, hangY, -r * 0.25);
    star.castShadow = false;
    g.add(star);
    // a small brass cap where cord meets star
    sph(g, 0.03, std(WINTER.brass, 0.4, 0.6), 0, hangY + r * 1.02, 0).castShadow = false;
  }

  /** A squat candle in a brass holder, flame tagged for the twinkle. */
  candle(parent: THREE.Object3D, x: number, y: number, z: number, h = 0.16): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    cyl(g, 0.055, 0.07, 0.02, std(WINTER.brass, 0.35, 0.65), 0, 0.01, 0, 14).castShadow = false;
    cyl(g, 0.032, 0.036, h, std(WINTER.candle, 0.6), 0, 0.02 + h / 2, 0, 12).castShadow = false;
    const flameMat = new THREE.MeshStandardMaterial({
      color: WINTER.warm, roughness: 0.4, emissive: WINTER.flame, emissiveIntensity: 1.1,
    });
    flameMat.userData.glow = true;
    flameMat.userData.twinklePhase = this.nextPhase();
    this.twinkles.push(flameMat);
    const flame = sph(g, 0.02, flameMat, 0, 0.045 + h, 0, 0.75, 1.5, 0.75);
    flame.castShadow = false;
  }

  /** A run of small warm bulbs on a sagging wire (winter's plain,
      amber answer to the Christmas festoon — no colours, just warmth). */
  warmString(parent: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, sag = 0.14): void {
    const n = Math.max(8, Math.round(from.distanceTo(to) * 3.4));
    let prev: THREE.Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = from.clone().lerp(to, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      if (prev) {
        const mid = prev.clone().lerp(p, 0.5);
        const len = prev.distanceTo(p);
        const wire = cyl(parent, 0.006, 0.006, len, std(0x3a3230, 0.9), mid.x, mid.y, mid.z, 5);
        wire.lookAt(p.x, p.y, p.z);
        wire.rotateX(Math.PI / 2);
        wire.castShadow = false;
      }
      prev = p;
      if (i > 0 && i < n) {
        const m = new THREE.MeshStandardMaterial({
          color: WINTER.warm, roughness: 0.35, emissive: WINTER.flame, emissiveIntensity: 0.95,
        });
        m.userData.glow = true;
        m.userData.twinklePhase = this.nextPhase();
        this.twinkles.push(m);
        const b = sph(parent, 0.032, m, p.x, p.y - 0.05, p.z);
        b.castShadow = false;
      }
    }
  }

  /** A soft snow drift: flattened, irregular, walkable like a rug. */
  drift(parent: THREE.Object3D, x: number, z: number, r: number, seed: number): void {
    const mat = new THREE.MeshStandardMaterial({ color: WINTER.snow, roughness: 1 });
    const rand = xmasRand(seed);
    const main = sph(parent, r, mat, x, 0.01, z, 1, 0.11 + rand() * 0.04, 0.8);
    main.castShadow = false;
    main.receiveShadow = true;
    const sat = sph(parent, r * 0.55, mat, x + (rand() - 0.5) * r, 0.008, z + (rand() - 0.5) * r * 0.8, 1, 0.09, 0.85);
    sat.castShadow = false;
    sat.receiveShadow = true;
  }

  /** A short row of icicles hanging from a horizontal edge. */
  icicles(parent: THREE.Object3D, x: number, y: number, z: number, len: number, alongX: boolean, seed: number): void {
    const mat = new THREE.MeshStandardMaterial({
      color: WINTER.ice, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.82,
    });
    const rand = xmasRand(seed);
    const n = Math.max(3, Math.round(len / 0.22));
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + (i / (n - 1)) * len + (rand() - 0.5) * 0.08;
      const h = 0.12 + rand() * 0.22;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.028 + rand() * 0.014, h, 7), mat);
      cone.rotation.x = Math.PI;
      cone.position.set(alongX ? x + off : x, y - h / 2, alongX ? z : z + off);
      cone.castShadow = false;
      parent.add(cone);
    }
  }
}

function buildBedroomWinter(kit: WinterKit): THREE.Group {
  const g = new THREE.Group();
  // star frost on the window + star flakes falling outside it
  kit.frost(g, 2.6, 1.96, -4.9, 1.84, 1.64);
  kit.starSnowfall(g, new THREE.Vector3(1.78, 1.2, -4.96), new THREE.Vector3(3.42, 2.7, -4.96), 70, "x", 0.075);
  // a snowy sill with a candle standing in the cold light
  box(g, 1.95, 0.05, 0.3, std(WINTER.snow, 1), 2.6, 1.16, -4.9).castShadow = false;
  kit.candle(g, 1.95, 1.19, -4.88, 0.13);
  // paper star lanterns: one by the window, one over the reading corner
  kit.starLantern(g, 3.35, 2.95, -4.35, 0.2);
  kit.starLantern(g, -3.55, 2.8, 1.0, 0.24);
  // a warm string along the headboard wall, above the Christmas garland line
  kit.warmString(g, new THREE.Vector3(-3.9, 3.22, -4.9), new THREE.Vector3(-0.5, 3.22, -4.9), 0.13);
  return g;
}

function buildLivingWinter(kit: WinterKit): THREE.Group {
  const g = new THREE.Group();
  // frost + star snow at the left-wall window (plane turned to face in)
  kit.frost(g, -4.9, 1.95, -1.4, 1.64, 1.54, Math.PI / 2);
  kit.starSnowfall(g, new THREE.Vector3(-4.96, 1.18, -2.22), new THREE.Vector3(-4.96, 2.72, -0.58), 70, "z", 0.075);
  box(g, 0.3, 0.05, 1.95, std(WINTER.snow, 1), -4.9, 1.16, -1.4).castShadow = false;
  kit.candle(g, -4.88, 1.19, -0.85, 0.13);
  // star lanterns over the sofa group and by the window
  kit.starLantern(g, 0.6, 2.9, -1.6, 0.26);
  kit.starLantern(g, -4.15, 2.75, -1.35, 0.19);
  // warm string lights along the back wall
  kit.warmString(g, new THREE.Vector3(-4.2, 3.24, -4.9), new THREE.Vector3(4.6, 3.24, -4.9), 0.15);
  return g;
}

function buildKitchenWinter(kit: WinterKit): THREE.Group {
  const g = new THREE.Group();
  kit.frost(g, 0.25, 2.05, -4.9, 1.4, 1.2);
  kit.starSnowfall(g, new THREE.Vector3(-0.45, 1.45, -4.96), new THREE.Vector3(0.95, 2.65, -4.96), 55, "x", 0.07);
  box(g, 1.8, 0.05, 0.3, std(WINTER.snow, 1), 0.25, 1.4, -4.9).castShadow = false;
  kit.candle(g, 0.78, 1.43, -4.88, 0.12);
  // one star lantern over the dining table — dinner under a paper star
  kit.starLantern(g, 2.75, 2.85, 0.85, 0.24);
  kit.warmString(g, new THREE.Vector3(-4.6, 3.24, -4.9), new THREE.Vector3(-1.7, 3.24, -4.9), 0.12);
  return g;
}

function buildYardWinter(kit: WinterKit): THREE.Group {
  const g = new THREE.Group();
  // deep drifts banked along the fences and around the tree — the yard
  // reads as properly snowed-in, paths stay walkable (drifts are flat)
  kit.drift(g, -3.4, -4.35, 1.5, 11);
  kit.drift(g, -0.6, -4.5, 1.3, 23);
  kit.drift(g, 2.2, -4.45, 1.4, 37);
  kit.drift(g, 4.35, -3.2, 1.1, 41);
  kit.drift(g, -4.45, 1.8, 1.2, 53);
  kit.drift(g, -4.3, -1.6, 1.0, 67);
  kit.drift(g, 0.9, 4.45, 1.3, 71);
  kit.drift(g, -2.9, 4.3, 1.1, 83);
  kit.drift(g, 4.5, 3.9, 0.9, 97);
  kit.drift(g, -3.35, -3.3, 0.85, 103);
  // icicles under the back fence rail and the tree's low branch line
  kit.icicles(g, 0, 0.78, -4.92, 9.4, true, 7);
  kit.icicles(g, -3.3, 2.6, -3.2, 1.6, true, 19);
  // star lanterns in the tree + a warm string along the back fence
  kit.starLantern(g, -3.15, 3.1, -3.0, 0.22);
  kit.starLantern(g, -4.05, 2.85, -3.75, 0.17);
  kit.warmString(g, new THREE.Vector3(-4.7, 1.32, -4.86), new THREE.Vector3(4.7, 1.32, -4.86), 0.13);
  // a shelf of ice creeping over the pool's near edge + frosted rim
  const iceMat = new THREE.MeshStandardMaterial({
    color: WINTER.ice, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.75,
  });
  const shelf = box(g, 3.1, 0.035, 0.72, iceMat, 2.8, 0.365, 1.78);
  shelf.castShadow = false;
  shelf.receiveShadow = true;
  box(g, 3.34, 0.05, 0.2, std(WINTER.snow, 1), 2.8, 0.38, 1.36).castShadow = false;
  // the whole yard under falling star flakes
  kit.starSnowfall(g, new THREE.Vector3(-5, 0.1, -5), new THREE.Vector3(5, 5.4, 5), 380, "x", 0.1);
  return g;
}

/** Build one room's winter overlay (toggleable group + animatables). */
export function buildWinterDecor(room: "bedroom" | "living" | "kitchen" | "yard"): WinterDecor {
  const kit = new WinterKit();
  const group =
    room === "living" ? buildLivingWinter(kit)
    : room === "bedroom" ? buildBedroomWinter(kit)
    : room === "kitchen" ? buildKitchenWinter(kit)
    : buildYardWinter(kit);
  group.name = `winter-${room}`;
  group.visible = false;
  return { group, snow: kit.snow, twinkles: kit.twinkles };
}

/** Small Santa hat, brim at local y=0 — for 傻妞 (and the snowman). */
export function buildSantaHat(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.075, 10, 24), std(XMAS.cream, 0.95));
  brim.rotation.x = Math.PI / 2;
  brim.castShadow = false;
  g.add(brim);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 20), std(XMAS.red, 0.85));
  cone.position.set(0.05, 0.26, 0);
  cone.rotation.z = -0.32;
  cone.castShadow = false;
  g.add(cone);
  sph(g, 0.085, std(XMAS.cream, 0.95), 0.24, 0.46, 0).castShadow = false;
  return g;
}

/** Red scarf for 白泽: a neck ring with a hanging tail, centred at origin. */
export function buildPetScarf(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 10, 22), std(XMAS.red, 0.9));
  ring.rotation.x = Math.PI / 2 - 0.35;
  ring.castShadow = false;
  g.add(ring);
  const tail = box(g, 0.15, 0.34, 0.045, std(XMAS.red, 0.9), 0.14, -0.2, 0.14, 0.02);
  tail.rotation.z = 0.15;
  tail.castShadow = false;
  box(g, 0.15, 0.06, 0.05, std(XMAS.cream, 0.95), 0.165, -0.36, 0.14).castShadow = false;
  // a tiny gold bell
  sph(g, 0.045, std(XMAS.gold, 0.35, 0.6), 0, -0.16, 0.22).castShadow = false;
  return g;
}

export function buildShell(room: "bedroom" | "living" | "kitchen" | "yard"): ShellRefs {
  if (room === "yard") return buildYardShell();
  return buildInteriorShell(room);
}
