// CHAOS FOUNDRY — Toolbelt: what the mouse does.
// Powder tools paint cells, body tools spawn rigid bodies, field tools place
// gadgets, grab drags a body by its nearest point, erase clears both worlds.
// Brush size and snap grid make placement precise instead of mushy.

import { TOOLS, POWDER } from './config.js';
import { spawnRagdoll } from './ragdoll.js';

export class Toolbelt {
  constructor(game) {
    this.game = game;
    this.current = TOOLS[0];
    this.brush = 3; // 1 small, 2 medium, 3 large
    this.brushRadii = [7, 14, 26];
    this.angle = 0;
    this.dragging = false;
    this.grabIndex = -1;
    this.lastPaint = { x: 0, y: 0 };
  }

  select(id) {
    const t = TOOLS.find((v) => v.id === id);
    if (t) { this.current = t; this.game.onToolChange(t); }
  }

  selectByKey(key) {
    const t = TOOLS.find((v) => v.key === key.toLowerCase());
    if (t) this.select(t.id);
  }

  radius() { return this.brushRadii[this.brush - 1]; }

  pointerDown(x, y, button) {
    const { game } = this;
    if (button === 2) { this.erase(x, y); this.dragging = true; this.eraseDrag = true; return; }
    const t = this.current;
    this.dragging = true;
    this.eraseDrag = false;
    if (t.kind === 'powder') {
      game.powder.paint(x, y, this.radius(), t.cell);
      this.lastPaint = { x, y };
      game.sfx.click();
    } else if (t.kind === 'body') {
      this.spawnBody(t.body, x, y);
    } else if (t.kind === 'field') {
      this.placeField(t.field, x, y);
    } else if (t.kind === 'grab') {
      this.grabIndex = game.phys.grabPoint(x, y);
    } else if (t.kind === 'erase') {
      this.erase(x, y); this.eraseDrag = true;
    }
  }

  pointerMove(x, y) {
    const { game } = this;
    if (!this.dragging) return;
    if (this.eraseDrag) { this.erase(x, y); return; }
    const t = this.current;
    if (t.kind === 'powder') {
      // Interpolate between last and current so fast strokes stay solid.
      const steps = Math.ceil(Math.hypot(x - this.lastPaint.x, y - this.lastPaint.y) / (this.radius() * 0.6)) || 1;
      for (let i = 1; i <= steps; i++) {
        const ix = this.lastPaint.x + ((x - this.lastPaint.x) * i) / steps;
        const iy = this.lastPaint.y + ((y - this.lastPaint.y) * i) / steps;
        game.powder.paint(ix, iy, this.radius(), t.cell);
      }
      this.lastPaint = { x, y };
    } else if (t.kind === 'grab' && this.grabIndex >= 0) {
      const p = game.phys.points[this.grabIndex];
      if (p) { p.x = x; p.y = y; p.px = x; p.py = y; }
    }
  }

  pointerUp() {
    this.dragging = false;
    this.eraseDrag = false;
    this.grabIndex = -1;
  }

  erase(x, y) {
    const r = this.radius() + 8;
    this.game.powder.erase(x, y, r);
    this.game.phys.eraseAt(x, y, r);
    this.game.fields.magnets = this.game.fields.magnets.filter((m) => Math.hypot(m.x - x, m.y - y) > r);
    this.game.fields.holes = this.game.fields.holes.filter((m) => Math.hypot(m.x - x, m.y - y) > r);
    this.game.fields.fans = this.game.fields.fans.filter((m) => Math.hypot(m.x - x, m.y - y) > r);
    this.game.fields.springs = this.game.fields.springs.filter((m) => Math.hypot(m.x - x, m.y - y) > r);
    this.game.fields.portals = this.game.fields.portals.filter((m) => Math.hypot(m.x - x, m.y - y) > r && Math.hypot((m.bx ?? -999) - x, (m.by ?? -999) - y) > r);
  }

  spawnBody(kind, x, y) {
    const { game } = this;
    const snap = (v) => Math.round(v / 10) * 10;
    x = snap(x); y = snap(y);
    if (game.phys.points.length > 620) { game.toast('Too many parts — erase something first'); return; }
    if (kind === 'plank') game.phys.addPlank(x, y, 120, this.angle, 'wood');
    else if (kind === 'box') game.phys.addBox(x, y, 44, 44, 'wood');
    else if (kind === 'ball') game.phys.addBall(x, y, 16, 'metal');
    else if (kind === 'wheel') game.phys.addWheel(x, y, 22);
    else if (kind === 'vehicle') game.phys.addVehicle(x, y);
    else if (kind === 'tnt') game.phys.addTNT(x, y);
    else if (kind === 'ragdoll') spawnRagdoll(game.phys, x, y);
    game.sfx.pop();
    game.partsSpawned++;
  }

  placeField(kind, x, y) {
    const { game } = this;
    if (kind === 'magnet') game.fields.addMagnet(x, y);
    else if (kind === 'blackhole') game.fields.addHole(x, y);
    else if (kind === 'fan') game.fields.addFan(x, y, x < game.phys.w / 2 ? 1 : -1);
    else if (kind === 'spring') game.fields.addSpring(x, y);
    else if (kind === 'portal') game.fields.addPortal(x, y);
    game.sfx.pop();
  }

  cycleBrush() { this.brush = (this.brush % 3) + 1; }
}
