// CHAOS FOUNDRY — Scenes: the staged worlds.
// Every scene is built from the same verbs the player has — stack a tower,
// pour powder, place TNT — so a screenshot is always a real game state, not
// a mockup. The ?scene= parameter picks one and ?freeze= steps it forward
// before the first paint, freezing the perfect mid-action frame.

import { POWDER } from './config.js';
import { spawnRagdoll } from './ragdoll.js';

function clearWorld(game) {
  const { phys, powder, fields } = game;
  phys.points = []; phys.links = []; phys.bodies = []; phys.segments = [];
  powder.grid.fill(0);
  fields.clear();
  game.challenges.target = null;
  game.score = 0;
  game.partsSpawned = 0;
}

function stackTower(game, cx, baseY, levels = 5) {
  // Exact-touch geometry: every resting contact starts exactly at the sum
  // of the two points' radii, so nothing overlaps and no energy is injected.
  // Level step 76: box (44) + plank rest (16) + box rest (16) + margin.
  // Boxes at cx±32, plank endpoints at cx±54 resting on the outer top
  // corners, next level's outer bottom corners resting on the plank ends.
  const { phys } = game;
  let centerY = baseY - 22;
  for (let i = 0; i < levels; i++) {
    phys.addBox(cx - 32, centerY, 44, 44, i % 4 === 2 ? 'stone' : 'wood');
    phys.addBox(cx + 32, centerY, 44, 44, i % 4 === 0 ? 'glass' : 'wood');
    phys.addPlank(cx, centerY - 38, 108, 0, i % 3 === 0 ? 'bamboo' : 'wood');
    centerY -= 76;
  }
  // Flag crate balanced on the top-right box: bottom corners touch its top.
  const flag = phys.addBox(cx + 32, centerY + 76 - 53, 34, 34, 'glass');
  flag.label = 'Flag';
  return centerY;
}

function pourColumn(game, x, topY, bottomY, type, radius = 16) {
  const { powder } = game;
  for (let y = topY; y < bottomY; y += 6) powder.paint(x, y, radius, type);
}

export function buildDemo(game) {
  clearWorld(game);
  const { phys, powder } = game;
  const W = phys.w, H = phys.h, F = phys.floorY;
  stackTower(game, W * 0.62, F, 5);
  const tnt = phys.addTNT(W * 0.62 - 70, F - 18);
  tnt.label = 'TNT';
  phys.addBall(W * 0.2, F - 60, 18, 'metal');
  spawnRagdoll(phys, W * 0.8, F - 260);
  phys.addVehicle(W * 0.32, F - 30);
  pourColumn(game, W * 0.12, 60, 200, POWDER.WATER, 14);
  powder.paint(W * 0.08, F - 30, 60, POWDER.LAVA);
  powder.paint(W * 0.08, F - 30, 60, POWDER.LAVA);
  game.banner('CHAOS FOUNDRY', 'Build it. Break it. 19 tools, 3 worlds, zero rules.', 5000);
}

export function buildHero(game) {
  clearWorld(game);
  const { phys, powder } = game;
  const W = phys.w, H = phys.h, F = phys.floorY;
  // Glass-and-timber tower, centre-right.
  stackTower(game, W * 0.60, F, 6);
  // TNT already lit at the base — the blast lands mid-freeze. A second
  // crate halfway up is still sparking when the frame freezes.
  const tnt = phys.addTNT(W * 0.60 - 78, F - 18);
  tnt.fuse = 42;
  const tnt2 = phys.addTNT(W * 0.60 + 86, F - 190);
  tnt2.fuse = 58;
  // Wrecking ball swinging in from the left.
  const ball = phys.addBall(W * 0.24, F - 320, 20, 'metal');
  phys.points[ball.pts[0]].px -= 6;
  // Ragdoll workers launched upward so they are still mid-air at the freeze.
  const flyer = spawnRagdoll(phys, W * 0.58, F - 300);
  for (const i of flyer.pts) { const p = phys.points[i]; p.py = p.y + 13; p.px = p.x - 3; }
  spawnRagdoll(phys, W * 0.78, F - 200, 0.9);
  // Lava pooling at the bottom, water bursting from a pipe, top left.
  powder.paint(W * 0.10, F - 26, 90, POWDER.LAVA);
  pourColumn(game, W * 0.10, 40, 260, POWDER.WATER, 16);
  pourColumn(game, W * 0.30, 40, 190, POWDER.SAND, 12);
  // A cart parked by the furnace.
  phys.addVehicle(W * 0.86, F - 30);
}

export function buildVehicle(game) {
  clearWorld(game);
  const { phys, powder } = game;
  const W = phys.w, H = phys.h, F = phys.floorY;
  // Launch ramp on the left, landing pad on the right.
  phys.segments.push({ x1: W * 0.06, y1: F - 120, x2: W * 0.34, y2: F - 230 });
  phys.segments.push({ x1: W * 0.70, y1: F - 40, x2: W * 0.96, y2: F - 40 });
  // Cart parked on the ramp: wheels touch the ramp line at x = 0.20W.
  const before = phys.bodies.length;
  phys.addVehicle(W * 0.20, F - 199);
  // Hard shove up the ramp (and a little skyward) so the cart launches off
  // the ramp's end instead of rolling back down it.
  for (const b of phys.bodies.slice(before)) {
    for (const i of b.pts) { const p = phys.points[i]; p.px = p.x - 11; p.py = p.y + 5; }
  }
  // Sand pouring from a chute above the ramp, water pool below.
  pourColumn(game, W * 0.16, 30, 220, POWDER.SAND, 13);
  pourColumn(game, W * 0.44, 30, 180, POWDER.WATER, 10);
  powder.paint(W * 0.55, F - 20, 70, POWDER.WATER);
  // A ragdoll riding shotgun — mid-air with the cart.
  const rider = spawnRagdoll(phys, W * 0.24, F - 280, 0.9);
  for (const i of rider.pts) { const p = phys.points[i]; p.px = p.x - 11; p.py = p.y + 5; }
}

export function buildMagnet(game) {
  clearWorld(game);
  const { phys, powder, fields } = game;
  const W = phys.w, H = phys.h, F = phys.floorY;
  game.setWorld('skyworks');
  fields.addHole(W * 0.66, H * 0.42);
  fields.addMagnet(W * 0.18, H * 0.30);
  // Spiral of steel balls orbiting the hole: each gets a sideways shove
  // so it circles instead of falling straight in.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 110 + i * 12;
    const bx = W * 0.66 + Math.cos(a) * r, by = H * 0.42 + Math.sin(a) * r * 0.7;
    const ball = phys.addBall(bx, by, 12 + (i % 3) * 3, 'metal');
    const p = phys.points[ball.pts[0]];
    const tx = -(by - H * 0.42), ty = (bx - W * 0.66);
    const tl = Math.hypot(tx, ty) || 1;
    p.px = p.x - (tx / tl) * 2.4; p.py = p.y - (ty / tl) * 2.4;
  }
  // Anvils clinging to the magnet.
  for (let i = 0; i < 4; i++) phys.addBox(W * 0.18 + (i - 1.5) * 40, H * 0.30 + 60 + (i % 2) * 30, 36, 36, 'metal');
  // Water droplets and a ragdoll drifting in zero-G.
  powder.paint(W * 0.45, H * 0.25, 46, POWDER.WATER);
  powder.paint(W * 0.85, H * 0.65, 40, POWDER.LAVA);
  spawnRagdoll(phys, W * 0.40, H * 0.60);
  phys.addPlank(W * 0.30, H * 0.75, 130, 0.4, 'bamboo');
}

export function buildChallengeScene(game, id) {
  clearWorld(game);
  const { phys, powder } = game;
  const W = phys.w, H = phys.h, F = phys.floorY;
  if (id === 'bridge') {
    phys.segments.push({ x1: W * 0.05, y1: F - 170, x2: W * 0.38, y2: F - 170 });
    phys.segments.push({ x1: W * 0.62, y1: F - 170, x2: W * 0.95, y2: F - 170 });
    const roller = phys.addBall(W * 0.10, F - 210, 15, 'metal');
    roller.label = 'Roller';
    game.challenges.target = { x: W * 0.86, y: F - 210, w: 90, h: 40 };
    phys.addPlank(W * 0.20, F - 200, 110, 0, 'wood');
    phys.addPlank(W * 0.28, F - 200, 110, 0.1, 'bamboo');
    return;
  }
  if (id === 'target') {
    game.fields.addSpring(W * 0.22, F - 8);
    const shot = phys.addBall(W * 0.22, F - 60, 15, 'metal');
    shot.label = 'Shot';
    game.challenges.target = { x: W * 0.82, y: H * 0.30, r: 42 };
    phys.addBox(W * 0.82, H * 0.30 + 90, 60, 20, 'stone');
    spawnRagdoll(phys, W * 0.55, F - 200, 0.9);
    return;
  }
  // Default: tower challenge. Lean the tower right (a Pisa lean of 4% of
  // height) so the blast topples it INTO the zone instead of crumbling
  // straight down — the flag must land in the green zone to clear.
  const before = phys.bodies.length;
  stackTower(game, W * 0.42, F, 5);
  for (const b of phys.bodies.slice(before)) {
    const c = phys.bodyCenter(b);
    const lean = (F - c.y) * 0.045;
    for (const i of b.pts) { const p = phys.points[i]; p.x += lean; p.px += lean; }
    if (c.y < F - 200) { for (const i of b.pts) { const p = phys.points[i]; p.px -= 1.5; } }
  }
  const tnt = phys.addTNT(W * 0.42 - 72, F - 18);
  tnt.fuse = 42;
  game.challenges.target = { x: W * 0.68, y: F - 90, w: 150, h: 90 };
  powder.paint(W * 0.90, F - 24, 60, POWDER.LAVA);
  spawnRagdoll(phys, W * 0.60, F - 300);
}

export const SCENES = { demo: buildDemo, hero: buildHero, vehicle: buildVehicle, magnet: buildMagnet };
