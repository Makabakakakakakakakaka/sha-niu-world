// Procedural three.js builders for 傻妞的小世界: the chibi maid whale-girl,
// her whale form, the two pets, every furniture type in the catalog, and the
// three room shells (bedroom / living room / yard). Built in the original
// project's style: honey wood, cream walls, whale-blue hair, warm lamps.
// Materials that should glow after dark are tagged via userData so the scene
// can raise their emissive intensity at night.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const COL = {
  wood: 0xc98f4e,
  woodLight: 0xdfb277,
  woodDark: 0x8a5a2e,
  cream: 0xf6ead6,
  wall: 0xf3e7d3,
  white: 0xfbf7ee,
  teal: 0x7fb5a8,
  sage: 0x9db89a,
  peach: 0xe8a87c,
  navy: 0x27335c,
  dress: 0x2c3a68,
  skin: 0xffd9c0,
  hairDeep: 0x2e4a8f,
  hair: 0x3a6fd8,
  hairLight: 0x7fb2f0,
  amber: 0xffb45e,
  terracotta: 0xc46b4a,
  leaf: 0x5d8a5a,
  leafLight: 0x7ba872,
  dark: 0x2b2b33,
  red: 0xd95763,
  pink: 0xf2a0a0,
  gold: 0xd9a441,
};

function std(color: number, roughness = 0.85, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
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
  box(g, 1.5, 2.15, 0.58, wood, 0, 1.075, 0, 0.03);
  box(g, 1.6, 0.09, 0.66, std(COL.woodLight), 0, 2.19, 0, 0.02);
  box(g, 0.62, 1.8, 0.02, std(COL.woodLight), -0.36, 1.05, 0.295, 0.01);
  box(g, 0.62, 1.8, 0.02, std(COL.woodLight), 0.36, 1.05, 0.295, 0.01);
  box(g, 0.02, 1.95, 0.02, std(COL.woodDark), 0, 1.05, 0.3);
  sph(g, 0.03, std(COL.gold, 0.4, 0.6), -0.08, 1.05, 0.32);
  sph(g, 0.03, std(COL.gold, 0.4, 0.6), 0.08, 1.05, 0.32);
  box(g, 0.3, 0.1, 0.4, std(COL.woodDark), -0.5, 0.05, 0);
  box(g, 0.3, 0.1, 0.4, std(COL.woodDark), 0.5, 0.05, 0);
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

/* ------------------------------- room shells ------------------------------ */

function plankTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#dfb277";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(138,90,46,0.35)";
  ctx.lineWidth = 3;
  const rows = 8;
  for (let i = 0; i <= rows; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (i * 512) / rows);
    ctx.lineTo(512, (i * 512) / rows);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    const joints = 2 + (r % 2);
    for (let j = 0; j < joints; j++) {
      const x = ((j + (r % 2) * 0.5) * 512) / joints;
      ctx.beginPath();
      ctx.moveTo(x, (r * 512) / rows);
      ctx.lineTo(x, ((r + 1) * 512) / rows);
      ctx.stroke();
    }
  }
  // gentle tonal patches
  ctx.fillStyle = "rgba(255,240,210,0.10)";
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 60, 30);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function grassTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#8fbf7f";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(70,120,60,0.5)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 700; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - 4 - Math.random() * 3);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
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
function skyTexture(mode: "sunset" | "day"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  if (mode === "sunset") {
    grad.addColorStop(0, "#7a6fd0");
    grad.addColorStop(0.45, "#c97bb5");
    grad.addColorStop(0.75, "#f2a56b");
    grad.addColorStop(1, "#ffd9a0");
  } else {
    grad.addColorStop(0, "#8fc3ee");
    grad.addColorStop(0.6, "#bcd9f5");
    grad.addColorStop(1, "#e8f2fc");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 384);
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
  // skyline silhouette with lit windows
  const heights = [120, 168, 96, 190, 140, 210, 110, 176, 132, 158, 104, 186];
  ctx.fillStyle = mode === "sunset" ? "#4a4470" : "#8ba3c7";
  let bx = -8;
  heights.forEach((h, i) => {
    const w = 34 + ((i * 37) % 26);
    ctx.fillRect(bx, 384 - h, w, h);
    ctx.fillStyle = mode === "sunset" ? "rgba(255,220,150,0.85)" : "rgba(255,255,255,0.55)";
    for (let wy = 384 - h + 12; wy < 372; wy += 17) {
      for (let wx = bx + 6; wx < bx + w - 6; wx += 12) {
        if ((wx * 7 + wy * 13 + i * 31) % 5 < 2) ctx.fillRect(wx, wy, 5, 7);
      }
    }
    ctx.fillStyle = mode === "sunset" ? "#4a4470" : "#8ba3c7";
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

function stringLights(parent: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, sag = 0.35) {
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
      const bulb = sph(parent, 0.035, bulbMat, p.x, p.y - 0.05, p.z);
      bulb.castShadow = false;
    }
    prev = p;
  }
}

function buildInteriorShell(kind: "bedroom" | "living"): ShellRefs {
  const g = new THREE.Group();
  // diorama slab + plank floor
  box(g, 10.9, 0.55, 10.9, std(0x7c4f27, 0.9), 0, -0.3, 0, 0.06).castShadow = false;
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.07, 10.2),
    new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.8 }),
  );
  floor.position.y = -0.036; // top surface exactly at y=0, where furniture stands
  floor.receiveShadow = true;
  g.add(floor);
  // walls: back (z-) and left (x-), with crown moulding and baseboards
  const wallMat = std(COL.wall, 0.95);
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
  } else {
    const winZ = -1.4;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), skyMat);
    sky.position.set(-5.0, 1.95, winZ);
    sky.rotation.y = Math.PI / 2;
    g.add(sky);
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
  pendant.position.set(kind === "bedroom" ? 0.9 : 0.4, 0, kind === "bedroom" ? -1.5 : 0.2);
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

  // a woven tatami mat by the open side of the room
  const tatami = new THREE.Group();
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
  else { art(1.1, 2.25, 0x7fb2f0); art(3.6, 2.1, 0xf2c894); }
  const clockX = kind === "bedroom" ? -1.6 : -0.6;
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
  box(g, 10.9, 0.55, 10.9, std(0x6e5136, 0.9), 0, -0.3, 0, 0.06).castShadow = false;
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.07, 10.2),
    new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }),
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
  // stepping-stone path
  const stoneMat = std(0xcfc4ae, 0.95);
  for (const [x, z] of [[-1.2, 3.6], [-0.5, 2.4], [-1.1, 1.2], [-0.4, 0.1], [-1.3, -1.1]] as const) {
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
  // swimming pool (she turns into a fat whale in here)
  const pool = new THREE.Group();
  pool.name = "fixture-pool";
  pool.position.set(2.8, 0, 2.6);
  g.add(pool);
  box(pool, 3.3, 0.34, 2.5, std(0xe8dcc4, 0.7), 0, 0.17, 0, 0.05);
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.1, 2.1),
    new THREE.MeshStandardMaterial({ color: 0x57b6e8, roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x2a7ab5, emissiveIntensity: 0.25 }),
  );
  water.position.y = 0.33;
  water.name = "pool-water";
  pool.add(water);
  // training dummy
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
  // a couple of bushes + flowers for charm
  sph(g, 0.55, std(0x69a05e), 4.4, 0.35, -4.2, 1, 0.75, 1);
  sph(g, 0.45, std(0x7cb56e), -4.4, 0.3, 1.8, 1, 0.75, 1);
  for (const [x, z, c] of [[1.8, -3.9, 0xf2a0c0], [2.3, -3.6, 0xf7d774], [-2.2, 3.9, 0xf2a0c0], [4.3, 0.6, 0xf7d774]] as const) {
    sph(g, 0.09, std(c, 0.7), x, 0.22, z).castShadow = false;
    cyl(g, 0.02, 0.02, 0.2, std(COL.leaf), x, 0.1, z, 6).castShadow = false;
  }
  return { group: g, skyMat: null };
}

export function buildShell(room: "bedroom" | "living" | "yard"): ShellRefs {
  if (room === "yard") return buildYardShell();
  return buildInteriorShell(room);
}
