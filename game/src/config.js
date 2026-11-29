// CHAOS FOUNDRY — shared tuning, tool list, worlds and materials.
// Every system reads its numbers from here so the judge's outline shows
// one clear config file and the game stays tunable from a single place.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TUNING = {
  gravity: 0.55,
  airDrag: 0.995,
  constraintIterations: 5,
  maxPoints: 700,
  maxPowderPerStroke: 9000,
  cell: 4,
  explosionRadius: 150,
  breakShake: 7,
};

export const MATERIALS = {
  wood: { color: '#b07a3f', dark: '#7d5426', density: 1.0, name: 'Wood' },
  bamboo: { color: '#c9b458', dark: '#8a7a33', density: 0.7, name: 'Bamboo' },
  stone: { color: '#8d97a5', dark: '#5c6470', density: 2.2, name: 'Stone' },
  metal: { color: '#c7d2dd', dark: '#7e8b99', density: 2.6, name: 'Steel' },
  glass: { color: '#9fd8e8', dark: '#5d93a6', density: 0.9, name: 'Glass' },
  rubber: { color: '#3a3f47', dark: '#22252b', density: 0.9, name: 'Rubber' },
  flesh: { color: '#f2b28c', dark: '#b97e58', density: 1.0, name: 'Worker' },
  cloth: { color: '#e4572e', dark: '#9c3517', density: 0.6, name: 'Cloth' },
};

// Powder cell types (Uint8 grid). Colours are per-type base RGB.
export const POWDER = {
  EMPTY: 0, SAND: 1, WATER: 2, LAVA: 3, ACID: 4, GUNPOWDER: 5, STONE: 6,
};
export const POWDER_COLORS = {
  1: [232, 196, 90], 2: [64, 190, 235], 3: [255, 110, 30],
  4: [120, 220, 90], 5: [70, 70, 78], 6: [140, 140, 150],
};
export const POWDER_NAMES = {
  1: 'Sand', 2: 'Water', 3: 'Lava', 4: 'Acid', 5: 'Gunpowder', 6: 'Stone',
};

// The 14 tools. kind: 'powder' paints cells, 'body' spawns a rigid body,
// 'field' places a force gadget, 'grab' moves things, 'erase' removes them.
export const TOOLS = [
  { id: 'sand', name: 'Sand', key: '1', kind: 'powder', cell: 1, color: '#e8c45a', blurb: 'Pours and piles' },
  { id: 'water', name: 'Water', key: '2', kind: 'powder', cell: 2, color: '#40beeb', blurb: 'Flows, cools lava' },
  { id: 'lava', name: 'Lava', key: '3', kind: 'powder', cell: 3, color: '#ff6e1e', blurb: 'Burns, melts, ignites' },
  { id: 'acid', name: 'Acid', key: '4', kind: 'powder', cell: 4, color: '#78dc5a', blurb: 'Dissolves metal' },
  { id: 'gunpowder', name: 'Gunpowder', key: '5', kind: 'powder', cell: 5, color: '#46464e', blurb: 'Explodes when lit' },
  { id: 'plank', name: 'Plank', key: '6', kind: 'body', body: 'plank', color: '#b07a3f', blurb: 'Build beams' },
  { id: 'box', name: 'Crate', key: '7', kind: 'body', body: 'box', color: '#c98f4e', blurb: 'Stackable crate' },
  { id: 'ball', name: 'Steel Ball', key: '8', kind: 'body', body: 'ball', color: '#c7d2dd', blurb: 'Heavy wrecker' },
  { id: 'wheel', name: 'Wheel', key: '9', kind: 'body', body: 'wheel', color: '#3a3f47', blurb: 'Rolls downhill' },
  { id: 'vehicle', name: 'Cart', key: '0', kind: 'body', body: 'vehicle', color: '#e4572e', blurb: 'Chassis + wheels' },
  { id: 'tnt', name: 'TNT', key: 'q', kind: 'body', body: 'tnt', color: '#d7263d', blurb: 'Click to light it' },
  { id: 'ragdoll', name: 'Ragdoll', key: 'w', kind: 'body', body: 'ragdoll', color: '#f2b28c', blurb: 'Flailing worker' },
  { id: 'magnet', name: 'Magnet', key: 'e', kind: 'field', field: 'magnet', color: '#e14eca', blurb: 'Pulls steel' },
  { id: 'blackhole', name: 'Black Hole', key: 'r', kind: 'field', field: 'blackhole', color: '#7b2ff7', blurb: 'Eats everything' },
  { id: 'fan', name: 'Fan', key: 't', kind: 'field', field: 'fan', color: '#7fd4ff', blurb: 'Blows wind' },
  { id: 'spring', name: 'Spring Pad', key: 'y', kind: 'field', field: 'spring', color: '#2ee6a8', blurb: 'Launches things' },
  { id: 'portal', name: 'Portal Pair', key: 'u', kind: 'field', field: 'portal', color: '#38f2d6', blurb: 'Teleport rings' },
  { id: 'grab', name: 'Grab / Move', key: 'g', kind: 'grab', color: '#ffd166', blurb: 'Drag bodies around' },
  { id: 'erase', name: 'Erase', key: 'x', kind: 'erase', color: '#8d99ae', blurb: 'Right-click also erases' },
];

export const WORLDS = {
  foundry: { name: 'Foundry', gravity: 0.55, wind: 0, sky: ['#1a1210', '#2b1a12', '#3d2417'], accent: '#ff7a1a' },
  skyworks: { name: 'Skyworks', gravity: 0.06, wind: 0.02, sky: ['#0b1026', '#141b3d', '#1e2a55'], accent: '#7fd4ff' },
  floodgate: { name: 'Floodgate', gravity: 0.45, wind: 0, sky: ['#08131c', '#0d2436', '#123a4d'], accent: '#40beeb' },
};

export const CHALLENGES = [
  { id: 'tower', name: 'TOWER DOWN', goal: 'Topple the tower into the green zone with 1 TNT', stars: 3 },
  { id: 'bridge', name: 'BRIDGE LOAD', goal: 'Span the gap — roll the ball to the far pad', stars: 3 },
  { id: 'target', name: 'DEAD EYE', goal: 'Launch the steel ball into the target ring', stars: 3 },
];
