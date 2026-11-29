// CHAOS FOUNDRY — Verlet rigid-body world.
// Bodies are points joined by distance links: boxes, planks, balls, wheels,
// carts and towers are all the same atoms. Links stretch, snap, and report
// breaks so the game can score destruction, shake the screen and throw dust.

import { TUNING, MATERIALS } from './config.js';

let NEXT_ID = 1;

export class Physics {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.points = []; // {x,y,px,py,inv,r,mat,fixed,body,angle}
    this.links = []; // {a,b,rest,k,brk,mat,body}
    this.bodies = []; // {id,kind,pts,links,mat,color,label,spin}
    this.segments = []; // static {x1,y1,x2,y2} platforms
    this.floorY = height - 46;
    this.gravity = TUNING.gravity;
    this.wind = 0;
    this.events = []; // {type:'break'|'land'|'splash', x,y,body}
    this.scoreEvents = 0;
    // Sleeping: a body whose points barely move for 20 ticks freezes in
    // place (zero velocity, no gravity) until woken. Pinpoint contacts have
    // no moment resistance, so without sleep a stacked tower slowly tips
    // and slides apart like ice — sleep is what lets structures stand.
    this.asleep = new Set();
    this._map = null;
    this._cell = 28;
    // Contact welds: when two structural points of different bodies touch
    // gently, a short-lived weld joint remembers their exact offset and
    // holds it. A distance-only weld still shears like a parallelogram;
    // the offset weld resists shear and rotation, so a stack of boxes
    // behaves like one solid tower until a hard shove (blast, grab, fall)
    // stretches it past its break and it lets go.
    this.contacts = [];
    this._contactKeys = new Map();
  }

  isAsleep(id) { return this.asleep.has(id); }
  wakeBody(id) { this.asleep.delete(id); }

  resize(width, height) {
    this.w = width; this.h = height;
    this.floorY = height - 46;
  }

  addPoint(x, y, r, mat, fixed = false, body = 0) {
    const m = MATERIALS[mat] || MATERIALS.wood;
    const p = { x, y, px: x, py: y, inv: fixed ? 0 : 1 / m.density, r, mat, fixed, body, angle: 0, spin: 0 };
    this.points.push(p);
    return this.points.length - 1;
  }

  addLink(a, b, k = 0.9, brk = 0, mat = 'wood', body = 0) {
    const pa = this.points[a], pb = this.points[b];
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1;
    this.links.push({ a, b, rest, k, brk, mat, body });
    return this.links.length - 1;
  }

  addBody(kind, pts, links, mat, color, label) {
    const b = { id: NEXT_ID++, kind, pts, links, mat, color, label: label || kind, spin: 0 };
    this.bodies.push(b);
    for (const i of pts) { this.points[i].body = b.id; this.points[i].bkind = kind; }
    for (const i of links) this.links[i].body = b.id;
    return b;
  }

  // Safe removal: rebuild point/link arrays with a remap table.
  eraseAt(x, y, radius) {
    const deadBodies = new Set();
    for (const b of this.bodies) {
      for (const pi of b.pts) {
        const p = this.points[pi];
        if (p && Math.hypot(p.x - x, p.y - y) < radius + p.r) { deadBodies.add(b.id); break; }
      }
    }
    if (!deadBodies.size) return 0;
    const remap = new Map();
    const kept = [];
    this.points.forEach((p, i) => { if (!deadBodies.has(p.body)) { remap.set(i, kept.length); kept.push(p); } });
    const keptLinks = [];
    for (const l of this.links) {
      if (deadBodies.has(l.body)) continue;
      if (!remap.has(l.a) || !remap.has(l.b)) continue;
      keptLinks.push({ ...l, a: remap.get(l.a), b: remap.get(l.b) });
    }
    const keptBodies = [];
    for (const b of this.bodies) {
      if (deadBodies.has(b.id)) continue;
      keptBodies.push({ ...b, pts: b.pts.map((i) => remap.get(i)).filter((v) => v !== undefined), links: [] });
    }
    // Rebuild body link lists from kept links.
    for (const b of keptBodies) b.links = [];
    keptLinks.forEach((l, i) => {
      const b = keptBodies.find((v) => v.id === l.body);
      if (b) b.links.push(i);
    });
    this.points = kept; this.links = keptLinks; this.bodies = keptBodies;
    for (const id of deadBodies) this.asleep.delete(id);
    // Contacts name point indices: remap or drop them with the dead points.
    this.contacts = [];
    this._contactKeys = new Map();
    return deadBodies.size;
  }

  addBox(x, y, w, h, mat = 'wood', angle = 0) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const corner = (dx, dy) => [x + dx * c - dy * s, y + dx * s + dy * c];
    const [ax, ay] = corner(-w / 2, -h / 2), [bx, by] = corner(w / 2, -h / 2);
    const [cx, cy] = corner(w / 2, h / 2), [dx, dy] = corner(-w / 2, h / 2);
    const r = Math.min(w, h) * 0.16;
    const pts = [this.addPoint(ax, ay, r, mat), this.addPoint(bx, by, r, mat), this.addPoint(cx, cy, r, mat), this.addPoint(dx, dy, r, mat)];
    const links = [
      this.addLink(pts[0], pts[1], 1, 0.8, mat), this.addLink(pts[1], pts[2], 1, 0.8, mat),
      this.addLink(pts[2], pts[3], 1, 0.8, mat), this.addLink(pts[3], pts[0], 1, 0.8, mat),
      this.addLink(pts[0], pts[2], 0.9, 0.9, mat), this.addLink(pts[1], pts[3], 0.9, 0.9, mat),
    ];
    const col = MATERIALS[mat].color;
    return this.addBody('box', pts, links, mat, col, mat === 'stone' ? 'Stone block' : 'Crate');
  }

  addPlank(x, y, len = 120, angle = 0, mat = 'wood') {
    const c = Math.cos(angle), s = Math.sin(angle);
    const hx = (len / 2) * c, hy = (len / 2) * s;
    const r = mat === 'bamboo' ? 7 : 9;
    const pts = [this.addPoint(x - hx, y - hy, r, mat), this.addPoint(x + hx, y + hy, r, mat)];
    const links = [this.addLink(pts[0], pts[1], 1, 0.7, mat)];
    return this.addBody('plank', pts, links, mat, MATERIALS[mat].color, 'Plank');
  }

  addBall(x, y, r = 16, mat = 'metal') {
    const pts = [this.addPoint(x, y, r, mat)];
    const b = this.addBody('ball', pts, [], mat, MATERIALS[mat].color, 'Steel ball');
    this.points[pts[0]].spin = 0;
    return b;
  }

  addWheel(x, y, r = 22) {
    const pts = [this.addPoint(x, y, 6, 'metal')];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pts.push(this.addPoint(x + Math.cos(a) * r, y + Math.sin(a) * r, 7, 'rubber'));
    }
    const links = [];
    for (let i = 1; i <= 6; i++) {
      links.push(this.addLink(pts[0], pts[i], 1, 0.5, 'metal'));
      links.push(this.addLink(pts[i], pts[1 + (i % 6)], 0.95, 0.5, 'rubber'));
    }
    return this.addBody('wheel', pts, links, 'rubber', '#3a3f47', 'Wheel');
  }

  addVehicle(x, y) {
    const chassis = this.addBox(x, y - 26, 110, 26, 'metal');
    chassis.kind = 'vehicle'; chassis.label = 'Cart'; chassis.color = '#e4572e';
    const w1 = this.addWheel(x - 36, y + 2, 20);
    const w2 = this.addWheel(x + 36, y + 2, 20);
    const cPts = chassis.pts;
    this.addLink(cPts[3], w1.pts[0], 0.7, 0, 'metal', chassis.id);
    this.addLink(cPts[2], w2.pts[0], 0.7, 0, 'metal', chassis.id);
    chassis.links.push(this.links.length - 2, this.links.length - 1);
    return chassis;
  }

  addTNT(x, y) {
    const b = this.addBox(x, y, 34, 34, 'wood');
    b.kind = 'tnt'; b.label = 'TNT'; b.color = '#d7263d'; b.fuse = -1;
    return b;
  }

  bodyCenter(b) {
    let x = 0, y = 0, n = 0;
    for (const i of b.pts) { const p = this.points[i]; if (p) { x += p.x; y += p.y; n++; } }
    return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
  }

  step() {
    const g = this.gravity, w = this.wind;
    for (const p of this.points) {
      if (p.fixed || p.inv === 0 || this.asleep.has(p.body)) continue;
      const vx = (p.x - p.px) * TUNING.airDrag;
      const vy = (p.y - p.py) * TUNING.airDrag;
      p.px = p.x; p.py = p.y;
      p.x += vx + w;
      p.y += vy + g;
    }
    for (let it = 0; it < TUNING.constraintIterations; it++) {
      for (let i = this.links.length - 1; i >= 0; i--) {
        const l = this.links[i];
        const a = this.points[l.a], b = this.points[l.b];
        if (!a || !b) continue;
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const strain = (d - l.rest) / l.rest;
        if (l.brk > 0 && strain > l.brk) {
          this.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, body: l.body });
          this.links.splice(i, 1);
          continue;
        }
        const diff = (d - l.rest) / d;
        const wa = a.inv / (a.inv + b.inv), wb = b.inv / (a.inv + b.inv);
        const k = l.k * 0.5;
        dx *= diff * k; dy *= diff * k;
        if (!a.fixed) { a.x += dx * wa * 2 * 0.5 * 2; a.y += dy * wa * 2 * 0.5 * 2; }
        if (!b.fixed) { b.x -= dx * wb * 2 * 0.5 * 2; b.y -= dy * wb * 2 * 0.5 * 2; }
      }
      this.collide();
      this.solveContacts();
    }
    this.collide();
    this.solveContacts();
    for (let i = this.contacts.length - 1; i >= 0; i--) {
      if (--this.contacts[i].ttl <= 0) {
        this._contactKeys.delete(this.contacts[i].key);
        this.contacts.splice(i, 1);
      }
    }
    this.updateSleep();
  }

  solveContacts() {
    for (let i = this.contacts.length - 1; i >= 0; i--) {
      const c = this.contacts[i];
      const a = this.points[c.a], b = this.points[c.b];
      if (!a || !b) { this._contactKeys.delete(c.key); this.contacts.splice(i, 1); continue; }
      const ex = (b.x - a.x) - c.rx;
      const ey = (b.y - a.y) - c.ry;
      const err = Math.hypot(ex, ey);
      if (err > 14) { this._contactKeys.delete(c.key); this.contacts.splice(i, 1); continue; }
      const wa = a.inv / (a.inv + b.inv), wb = b.inv / (a.inv + b.inv);
      const k = 0.5;
      if (!a.fixed) { a.x += ex * k * wa * 2; a.y += ey * k * wa * 2; }
      if (!b.fixed) { b.x -= ex * k * wb * 2; b.y -= ey * k * wb * 2; }
    }
  }

  // Put slow bodies to sleep; wake bodies that were shoved or lost support.
  updateSleep() {
    for (const b of this.bodies) {
      if (this.asleep.has(b.id)) {
        // Asleep points were not integrated: if constraints moved one, or
        // nothing supports the body any more, wake it up.
        let moved = 0, supported = false;
        for (const i of b.pts) {
          const p = this.points[i];
          if (!p) continue;
          moved = Math.max(moved, Math.hypot(p.x - p.px, p.y - p.py));
          if (p.y + p.r >= this.floorY - 1) supported = true;
          if (!supported && this._map) {
            const cx = Math.floor(p.x / this._cell), cy = Math.floor(p.y / this._cell);
            for (let gx = cx - 1; gx <= cx + 1 && !supported; gx++) {
              for (let gy = cy - 1; gy <= cy + 1 && !supported; gy++) {
                const list = this._map.get(`${gx},${gy}`);
                if (!list) continue;
                for (const j of list) {
                  const q = this.points[j];
                  if (!q || q.body === b.id) continue;
                  if (q.y > p.y - 4 && Math.hypot(q.x - p.x, q.y - p.y) < p.r + q.r + 3) supported = true;
                }
              }
            }
          }
        }
        if (moved > 0.5 || !supported) {
          this.asleep.delete(b.id);
        } else {
          for (const i of b.pts) { const p = this.points[i]; if (p) { p.px = p.x; p.py = p.y; } }
        }
        continue;
      }
      let maxSpeed = 0;
      for (const i of b.pts) {
        const p = this.points[i];
        if (!p) continue;
        maxSpeed = Math.max(maxSpeed, Math.hypot(p.x - p.px, p.y - p.py));
      }
      if (maxSpeed < 0.12) {
        b.sleepTimer = (b.sleepTimer || 0) + 1;
        if (b.sleepTimer > 20) {
          this.asleep.add(b.id);
          for (const i of b.pts) { const p = this.points[i]; if (p) { p.px = p.x; p.py = p.y; } }
        }
      } else b.sleepTimer = 0;
    }
  }

  collide() {
    const cell = 28;
    const map = new Map();
    this._map = map; this._cell = cell;
    const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
    this.points.forEach((p, i) => {
      const k = key(p.x, p.y);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i);
    });
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (p.fixed) continue;
      // Floor and walls. Floor friction kills horizontal slide so a body
      // that lands stays where it landed instead of skating away.
      if (p.y + p.r > this.floorY) {
        if (p.py > p.y - 2) this.events.push({ type: 'land', x: p.x, y: this.floorY, body: p.body });
        p.y = this.floorY - p.r;
        const vy = (p.y - p.py) * 0.3;
        const vx = (p.x - p.px) * 0.45;
        p.py = p.y - vy; p.px = p.x - vx;
      }
      if (p.x - p.r < 0) { p.x = p.r; }
      if (p.x + p.r > this.w) { p.x = this.w - p.r; }
      if (p.y - p.r < 0) { p.y = p.r; }
      for (const s of this.segments) this.collideSegment(p, s);
      // Neighbour points.
      const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell);
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const list = map.get(`${gx},${gy}`);
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const q = this.points[j];
            if (q.fixed && p.fixed) continue;
            const dx = q.x - p.x, dy = q.y - p.y;
            const rr = p.r + q.r;
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.01 && d2 < rr * rr) {
              const d = Math.sqrt(d2);
              const push = (rr - d) / d * 0.35;
              const wa = p.inv / (p.inv + q.inv), wb = q.inv / (p.inv + q.inv);
              if (!p.fixed) { p.x -= dx * push * wa * 2; p.y -= dy * push * wa * 2; }
              if (!q.fixed) { q.x += dx * push * wb * 2; q.y += dy * push * wb * 2; }
              // Friction: bleed off the tangential part of the relative
              // velocity so stacked boxes grip instead of sliding off each
              // other like ice. Without this a tower cannot stand.
              const nx = dx / d, ny = dy / d;
              const rvx = (p.x - p.px) - (q.x - q.px);
              const rvy = (p.y - p.py) - (q.y - q.py);
              const vn = rvx * nx + rvy * ny;
              const tvx = rvx - vn * nx, tvy = rvy - vn * ny;
              const mu = 0.4;
              if (!p.fixed) { p.px += tvx * mu * wa * 2; p.py += tvy * mu * wa * 2; }
              if (!q.fixed) { q.px -= tvx * mu * wb * 2; q.py -= tvy * mu * wb * 2; }
              // Gentle SHALLOW touch between two structural bodies welds
              // briefly. Balls, wheels and ragdolls never weld: they must
              // keep rolling, bouncing and flailing. A weld must never form
              // deep inside an overlap, or it glues bodies together sunk.
              const WELDABLE = { box: 1, plank: 1, tnt: 1, vehicle: 1 };
              if (p.body && q.body && p.body !== q.body && WELDABLE[p.bkind] && WELDABLE[q.bkind]) {
                const relSpeed = Math.hypot(rvx, rvy);
                if (relSpeed < 2.0 && d > rr * 0.7) {
                  const key = i < j ? `${i},${j}` : `${j},${i}`;
                  const existing = this._contactKeys.get(key);
                  if (existing) {
                    existing.ttl = 6;
                  } else {
                    const c = { a: i, b: j, rx: q.x - p.x, ry: q.y - p.y, ttl: 6, key };
                    this._contactKeys.set(key, c);
                    this.contacts.push(c);
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  collideSegment(p, s) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const nx = s.x1 + dx * t, ny = s.y1 + dy * t;
    let ox = p.x - nx, oy = p.y - ny;
    const d = Math.hypot(ox, oy) || 0.001;
    if (d < p.r) {
      ox /= d; oy /= d;
      p.x = nx + ox * p.r; p.y = ny + oy * p.r;
    }
  }

  impulseAt(x, y, radius, power) {
    for (const p of this.points) {
      if (p.fixed || p.inv === 0) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      this.asleep.delete(p.body);
      const f = (1 - d / radius) * power;
      p.px -= (dx / d) * f; p.py -= (dy / d) * f * 0.8 - f * 0.25;
    }
  }

  grabPoint(x, y, maxDist = 34) {
    let best = -1, bd = maxDist;
    this.points.forEach((p, i) => {
      if (p.fixed) return;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = i; }
    });
    if (best >= 0) this.asleep.delete(this.points[best].body);
    return best;
  }
}
