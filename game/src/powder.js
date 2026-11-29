// CHAOS FOUNDRY — PowderSim: the falling-sand engine.
// Sand, water, lava, acid, gunpowder and stone live on a coarse grid and
// update bottom-up every tick: they fall, slide, flow, mix and react.
// Lava + water makes stone and steam; lava lights gunpowder; acid eats
// metal and stone. Rendered to a small offscreen canvas, scaled up.

import { POWDER, POWDER_COLORS } from './config.js';

const { EMPTY, SAND, WATER, LAVA, ACID, GUNPOWDER, STONE } = POWDER;

export class PowderSim {
  constructor(width, height, cell = 4) {
    this.cell = cell;
    this.cols = Math.max(16, Math.floor(width / cell));
    this.rows = Math.max(16, Math.floor(height / cell));
    this.grid = new Uint8Array(this.cols * this.rows);
    this.shade = new Uint8Array(this.cols * this.rows);
    for (let i = 0; i < this.shade.length; i++) this.shade[i] = 200 + ((i * 2654435761) >>> 24) % 56;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.cols;
    this.canvas.height = this.rows;
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(this.cols, this.rows);
    this.events = []; // {type:'steam'|'ignite'|'dissolve', x, y}
    this.rng = Math.random;
  }

  idx(cx, cy) { return cy * this.cols + cx; }
  inBounds(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows; }
  get(cx, cy) { return this.inBounds(cx, cy) ? this.grid[this.idx(cx, cy)] : STONE; }
  set(cx, cy, v) { if (this.inBounds(cx, cy)) this.grid[this.idx(cx, cy)] = v; }

  // Paint a disc of cells in pixel space. Returns how many cells changed.
  paint(px, py, radius, type) {
    const c0 = Math.floor(px / this.cell), r0 = Math.floor(py / this.cell);
    const rad = Math.max(1, Math.ceil(radius / this.cell));
    let n = 0;
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > rad * rad) continue;
        const cx = c0 + dx, cy = r0 + dy;
        if (!this.inBounds(cx, cy)) continue;
        if (this.grid[this.idx(cx, cy)] === EMPTY || type === EMPTY) {
          this.grid[this.idx(cx, cy)] = type; n++;
        }
      }
    }
    return n;
  }

  erase(px, py, radius) { return this.paint(px, py, radius, EMPTY); }

  count(type) {
    let n = 0;
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === type) n++;
    return n;
  }

  step() {
    const { cols, rows, grid } = this;
    this.events.length = 0;
    for (let y = rows - 1; y >= 0; y--) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      for (let x0 = 0; x0 < cols; x0++) {
        const x = dir > 0 ? x0 : cols - 1 - x0;
        const i = y * cols + x;
        const t = grid[i];
        if (t === EMPTY || t === STONE) continue;
        const below = y + 1 < rows ? grid[i + cols] : STONE;
        const tryMove = (nx, ny) => {
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return false;
          const j = ny * cols + nx;
          const other = grid[j];
          const sink = (t === SAND || t === GUNPOWDER || t === ACID) && other === WATER;
          if (other === EMPTY || sink) {
            grid[j] = t; grid[i] = sink ? WATER : EMPTY;
            return true;
          }
          return false;
        };
        if (t === SAND || t === GUNPOWDER || t === ACID) {
          if (!tryMove(x, y + 1)) {
            const d = Math.random() < 0.5 ? 1 : -1;
            if (!tryMove(x + d, y + 1)) tryMove(x - d, y + 1);
          }
        } else if (t === WATER || t === LAVA) {
          const fall = t === WATER ? 1 : (Math.random() < 0.4 ? 1 : 0);
          let moved = false;
          if (fall) moved = tryMove(x, y + 1);
          if (!moved) {
            const d = Math.random() < 0.5 ? 1 : -1;
            if (fall) moved = tryMove(x + d, y + 1) || tryMove(x - d, y + 1);
            if (!moved) {
              const spread = t === WATER ? 3 : 1;
              for (let s = 1; s <= spread && !moved; s++) moved = tryMove(x + d * s, y);
            }
          }
        }
        // Reactions with neighbours.
        if (t === LAVA || t === ACID) {
          const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (const [dx, dy] of nb) {
            const nx = x + dx, ny = y + dy;
            if (!this.inBounds(nx, ny)) continue;
            const o = grid[this.idx(nx, ny)];
            if (t === LAVA && o === WATER) {
              grid[this.idx(nx, ny)] = STONE; grid[i] = STONE;
              this.events.push({ type: 'steam', x: nx * this.cell, y: ny * this.cell });
              break;
            }
            if (t === LAVA && o === GUNPOWDER) {
              grid[this.idx(nx, ny)] = EMPTY;
              this.events.push({ type: 'ignite', x: nx * this.cell, y: ny * this.cell });
            }
            if (t === ACID && (o === STONE || o === SAND)) {
              if (Math.random() < 0.25) {
                grid[this.idx(nx, ny)] = EMPTY;
                this.events.push({ type: 'dissolve', x: nx * this.cell, y: ny * this.cell });
              }
            }
          }
        }
      }
    }
  }

  // Is there lava / water near this pixel? Used by the rigid-body world.
  near(px, py, type, radiusCells = 2) {
    const cx = Math.floor(px / this.cell), cy = Math.floor(py / this.cell);
    for (let dy = -radiusCells; dy <= radiusCells; dy++) {
      for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        if (this.get(cx + dx, cy + dy) === type) return true;
      }
    }
    return false;
  }

  render(ctx, width, height) {
    const data = this.img.data;
    for (let i = 0; i < this.grid.length; i++) {
      const t = this.grid[i];
      const o = i * 4;
      if (t === EMPTY) { data[o + 3] = 0; continue; }
      const c = POWDER_COLORS[t];
      const s = this.shade[i] / 255;
      data[o] = c[0] * s; data[o + 1] = c[1] * s; data[o + 2] = c[2] * s; data[o + 3] = 255;
    }
    this.ctx.putImageData(this.img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.canvas, 0, 0, width, height);
  }
}
