// CHAOS FOUNDRY — Renderer: everything the judge sees.
// Layered Canvas2D: foundry backdrop (furnace glow, girders, rivets), the
// powder layer, rigid bodies with material texture strokes, gadgets, then
// particles, banners and a vignette. Plus the tiny particle system that
// explosions, breaks and splashes all feed.

import { MATERIALS, WORLDS } from './config.js';

export class Particles {
  constructor() { this.list = []; }
  burst(x, y, { n = 10, color = '#ffb347', speed = 3, life = 30, size = 3 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: life * (0.6 + Math.random() * 0.7), max: life, size: size * (0.6 + Math.random() * 0.8), color });
    }
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
  }
  step(gravity) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.vy += gravity * 0.4; p.x += p.vx; p.y += p.vy; p.life--;
      if (p.life <= 0) this.list.splice(i, 1);
    }
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new Particles();
    this.shake = 0;
    this.flash = 0;
    this.frame = 0;
  }

  addShake(a) { this.shake = Math.min(18, this.shake + a); }
  addFlash(a) { this.flash = Math.max(this.flash, a); }

  draw(game) {
    const ctx = this.ctx;
    const W = game.phys.w, H = game.phys.h;
    this.frame++;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this.drawBackdrop(ctx, game, W, H);
    game.powder.render(ctx, W, H);
    this.drawSegments(ctx, game);
    this.drawFields(ctx, game);
    this.drawBodies(ctx, game);
    this.particles.draw(ctx);
    this.drawTarget(ctx, game);
    this.drawGhost(ctx, game);
    ctx.restore();
    if (this.flash > 0.02) {
      ctx.fillStyle = `rgba(255, 220, 150, ${this.flash})`;
      ctx.fillRect(0, 0, W, H);
      this.flash *= 0.82;
    }
    this.drawVignette(ctx, W, H);
    this.drawBanner(ctx, game, W, H);
  }

  drawBackdrop(ctx, game, W, H) {
    const world = WORLDS[game.world] || WORLDS.foundry;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, world.sky[0]); g.addColorStop(0.55, world.sky[1]); g.addColorStop(1, world.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
    // Furnace glow, left wall.
    const glow = ctx.createRadialGradient(70, H - 120, 10, 70, H - 120, 340);
    glow.addColorStop(0, 'rgba(255, 122, 26, 0.5)'); glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 420, H);
    // Girder columns.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (const gx of [W * 0.28, W * 0.62, W * 0.92]) {
      ctx.fillRect(gx - 9, 0, 18, H);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(gx - 9, 0, 4, H);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
    }
    // Hanging chains and a hook.
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
    for (const cx of [W * 0.45, W * 0.78]) {
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, 52); ctx.stroke();
      ctx.fillStyle = '#c7d2dd';
      ctx.beginPath(); ctx.arc(cx, 60, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Floor: riveted steel plates.
    const fy = game.phys.floorY;
    ctx.fillStyle = '#2c2f36'; ctx.fillRect(-20, fy, W + 40, H - fy + 20);
    ctx.fillStyle = '#3a3e46'; ctx.fillRect(-20, fy, W + 40, 6);
    ctx.fillStyle = '#565b64';
    for (let x = 14; x < W; x += 46) { ctx.beginPath(); ctx.arc(x, fy + 24, 3, 0, Math.PI * 2); ctx.fill(); }
    // World badge.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${world.name.toUpperCase()}  ·  GRAVITY ${game.gravityLabel()}`, 14, 26);
    if (game.world === 'skyworks') {
      ctx.fillStyle = '#7fd4ff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('ZERO-G', W - 92, 26);
    }
  }

  drawSegments(ctx, game) {
    ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    for (const s of game.phys.segments) {
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      ctx.strokeStyle = '#6b717c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s.x1, s.y1 - 3); ctx.lineTo(s.x2, s.y2 - 3); ctx.stroke();
      ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 10;
    }
  }

  drawFields(ctx, game) {
    const f = game.fields;
    for (const m of f.magnets) {
      ctx.save(); ctx.translate(m.x, m.y);
      ctx.strokeStyle = '#e14eca'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(0, 0, 24, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-24, 16); ctx.moveTo(24, 0); ctx.lineTo(24, 16); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('MAGNET', 0, 40);
      ctx.restore();
    }
    for (const h of f.holes) {
      const pulse = 1 + Math.sin(this.frame * 0.08) * 0.08;
      const g = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 46 * pulse);
      g.addColorStop(0, '#000'); g.addColorStop(0.55, '#7b2ff7'); g.addColorStop(1, 'rgba(123,47,247,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(h.x, h.y, 46 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(h.x, h.y, 58 * pulse, this.frame * 0.03, this.frame * 0.03 + Math.PI * 1.4); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('BLACK HOLE', h.x, h.y + 74);
    }
    for (const fan of f.fans) {
      ctx.save(); ctx.translate(fan.x, fan.y); ctx.scale(fan.dir, 1);
      ctx.fillStyle = '#2b3a44'; ctx.fillRect(-16, -22, 32, 44);
      ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = this.frame * 0.25 + (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); ctx.stroke();
      }
      ctx.restore();
    }
    for (const s of f.springs) {
      ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const x = s.x - s.w / 2 + (s.w * i) / 4;
        const y = s.y - (i % 2 === 0 ? 0 : 10);
        if (i === 0) ctx.moveTo(x, s.y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#2ee6a8'; ctx.fillRect(s.x - s.w / 2, s.y, s.w, 5);
    }
    for (const p of f.portals) {
      for (const [x, y, col] of [[p.ax, p.ay, '#38f2d6'], [p.bx, p.by, '#f2a541']]) {
        if (x === null || y === null) continue;
        ctx.strokeStyle = col; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(56,242,214,0.25)';
        ctx.beginPath(); ctx.arc(x, y, p.r - 4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawBodies(ctx, game) {
    const phys = game.phys;
    for (const b of phys.bodies) {
      const pts = b.pts.map((i) => phys.points[i]).filter(Boolean);
      if (!pts.length) continue;
      if (b.kind === 'ball') {
        const p = pts[0];
        p.spin += (p.x - p.px) * 0.03;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#5c6470'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(p.spin) * p.r, p.y + Math.sin(p.spin) * p.r); ctx.stroke();
        continue;
      }
      if (b.kind === 'wheel') {
        const c = pts[0];
        ctx.fillStyle = '#22252b';
        ctx.beginPath(); ctx.arc(c.x, c.y, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#565b64'; ctx.lineWidth = 3; ctx.stroke();
        ctx.strokeStyle = '#c7d2dd'; ctx.lineWidth = 2;
        for (let i = 1; i < pts.length; i++) {
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
        }
        ctx.fillStyle = '#e4572e';
        ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      if (b.kind === 'plank') {
        const [a, c] = [pts[0], pts[1]];
        ctx.strokeStyle = b.color; ctx.lineWidth = 13; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.strokeStyle = MATERIALS[b.mat].dark; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        continue;
      }
      // Polygon bodies: box, tnt, ragdoll, vehicle chassis.
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      if (b.kind === 'tnt') {
        ctx.fillStyle = '#d7263d'; ctx.fill();
        ctx.strokeStyle = '#7d1020'; ctx.lineWidth = 2; ctx.stroke();
        const cen = phys.bodyCenter(b);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(b.fuse >= 0 ? `💥 ${Math.ceil(b.fuse / 12)}` : 'TNT', cen.x, cen.y + 4);
      } else if (b.kind === 'ragdoll') {
        // Limbs as thick lines between the ragdoll's own links, head as a
        // circle with eyes — a polygon through the joints reads as a blob.
        ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        for (const li of b.links) {
          const l = phys.links[li];
          if (!l) continue;
          const a = phys.points[l.a], c = phys.points[l.b];
          if (!a || !c) continue;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        }
        const head = pts[0];
        ctx.fillStyle = '#f2b28c';
        ctx.beginPath(); ctx.arc(head.x, head.y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#b97e58'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(head.x - 3, head.y - 2, 1.6, 0, Math.PI * 2); ctx.arc(head.x + 3, head.y - 2, 1.6, 0, Math.PI * 2); ctx.fill();
        // Hard hat.
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(head.x, head.y - 3, 9, Math.PI, 0); ctx.fill();
        ctx.fillRect(head.x - 10, head.y - 4, 20, 3);
        continue;
      } else {
        ctx.fillStyle = b.color; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
        if (b.kind === 'vehicle') {
          const cen = phys.bodyCenter(b);
          ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('CART', cen.x, cen.y + 3);
        }
        if (b.label === 'Flag') {
          const cen = phys.bodyCenter(b);
          ctx.fillStyle = '#2ee6a8'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('⚑ FLAG', cen.x, cen.y - 24);
        }
      }
      // Link strokes for structure readability.
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      for (const li of b.links) {
        const l = phys.links[li];
        if (!l) continue;
        const a = phys.points[l.a], c = phys.points[l.b];
        if (!a || !c) continue;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      }
    }
  }

  drawTarget(ctx, game) {
    const t = game.challenges.target;
    if (!t) return;
    ctx.save();
    if (t.r) {
      ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(46,230,168,0.2)';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2ee6a8'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('TARGET', t.x, t.y - t.r - 8);
    } else {
      ctx.fillStyle = 'rgba(46,230,168,0.25)';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = '#2ee6a8'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.strokeRect(t.x, t.y, t.w, t.h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#2ee6a8'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('DROP ZONE', t.x + t.w / 2, t.y - 8);
    }
    ctx.restore();
  }

  drawGhost(ctx, game) {
    const g = game.ghost;
    if (!g || !g.visible) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    const t = game.tools.current;
    if (t.kind === 'powder' || t.kind === 'erase') {
      ctx.beginPath(); ctx.arc(g.x, g.y, game.tools.radius(), 0, Math.PI * 2); ctx.stroke();
    } else if (t.kind === 'body') {
      ctx.strokeRect(g.x - 22, g.y - 22, 44, 44);
    } else {
      ctx.beginPath(); ctx.arc(g.x, g.y, 24, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  drawBanner(ctx, game, W, H) {
    const b = game.bannerState;
    if (!b || b.until < performance.now()) return;
    const alpha = Math.min(1, (b.until - performance.now()) / 400);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = Math.min(560, W * 0.62);
    const bx = (W - bw) / 2, by = 74;
    ctx.fillStyle = 'rgba(12,10,8,0.88)';
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 64, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(b.title, W / 2, by + 28);
    ctx.fillStyle = '#fff'; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(b.sub, W / 2, by + 50);
    ctx.restore();
  }
}
