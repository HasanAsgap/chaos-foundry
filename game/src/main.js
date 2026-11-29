// CHAOS FOUNDRY — Game: bootstrap, loop, HUD wiring and scene staging.
// Owns the Physics, PowderSim, ForceFields, Explosives, Toolbelt, Renderer
// and ChallengeManager and steps them on a fixed 60 Hz clock. URL params
// stage deterministic screenshots: ?scene=hero|vehicle|magnet|challenge
// &freeze=120 &seed=7 builds the scene, steps it, and freezes the frame.

import { TOOLS, WORLDS, TUNING, mulberry32 } from './config.js';
import { Physics } from './rigid.js';
import { PowderSim } from './powder.js';
import { ForceFields } from './forces.js';
import { Explosives } from './explosives.js';
import { Toolbelt } from './tools.js';
import { ChallengeManager } from './challenges.js';
import { Sfx } from './audio.js';
import { Renderer } from './renderer.js';
import { attachInput } from './input.js';
import { SCENES, buildChallengeScene, buildDemo } from './scenes.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = 'foundry';
    this.mode = 'free';
    this.paused = false;
    this.frame = 0;
    this.score = 0;
    this.partsSpawned = 0;
    this.ghost = { x: 0, y: 0, visible: false };
    this.bannerState = null;
    this.toastState = null;
    this.gravitySetting = 'normal';
    this.resize();
    this.powder = new PowderSim(this.phys.w, this.phys.h, TUNING.cell);
    this.fields = new ForceFields(this.phys, this.powder, this.fx());
    this.renderer = new Renderer(canvas);
    this.explosives = new Explosives(this.phys, this.powder, this.fx());
    this.tools = new Toolbelt(this);
    this.challenges = new ChallengeManager(this);
    this.sfx = new Sfx();
    this.buildToolbar();
    this.buildTopbar();
    attachInput(this, canvas);
    window.addEventListener('resize', () => this.resize());
  }

  fx() {
    return {
      burst: (x, y, opts) => this.renderer.particles.burst(x, y, opts),
      shake: (a) => this.renderer.addShake(a),
      onBoom: () => { this.sfx.boom(); this.renderer.addFlash(0.25); this.addScore(25, 'BOOM'); },
    };
  }

  resize() {
    const stage = this.canvas.parentElement;
    const w = Math.max(640, stage.clientWidth || 1120);
    const h = Math.max(420, stage.clientHeight || 640);
    this.canvas.width = w; this.canvas.height = h;
    if (!this.phys) { this.phys = new Physics(w, h); return; }
    this.phys.resize(w, h);
  }

  setWorld(name) {
    this.world = name;
    const wdef = WORLDS[name] || WORLDS.foundry;
    this.phys.gravity = wdef.gravity;
    document.querySelectorAll('[data-world]').forEach((b) => b.classList.toggle('active', b.dataset.world === name));
  }

  gravityLabel() {
    return this.gravitySetting === 'moon' ? 'MOON 0.20' : this.gravitySetting === 'heavy' ? 'HEAVY 0.90' : this.gravitySetting === 'zero' ? 'ZERO-G 0.06' : 'NORMAL 0.55';
  }

  setGravity(setting) {
    this.gravitySetting = setting;
    const g = setting === 'moon' ? 0.2 : setting === 'heavy' ? 0.9 : setting === 'zero' ? 0.06 : 0.55;
    this.phys.gravity = g;
    const sel = document.getElementById('gravity');
    if (sel) sel.value = setting;
  }

  addScore(n, label) {
    this.score += n;
    this.syncHud();
    if (label) this.toast(`${label} +${n.toLocaleString()}`);
  }

  syncHud() {
    const el = document.getElementById('score');
    if (el) el.textContent = `SCORE ${this.score.toLocaleString()}`;
    const parts = document.getElementById('parts');
    if (parts) parts.textContent = `PARTS ${this.phys.bodies.length} · POWDER ${this.powder.count(1) + this.powder.count(2) + this.powder.count(3)}`;
  }

  banner(title, sub, ms = 4000) {
    this.bannerState = { title, sub, until: performance.now() + ms };
  }

  toast(msg, ms = 2200) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  onToolChange(tool) {
    document.querySelectorAll('#toolbar button').forEach((b) => b.classList.toggle('active', b.dataset.tool === tool.id));
    const brushEl = document.getElementById('brush-label');
    if (brushEl) brushEl.textContent = `Brush ${['S', 'M', 'L'][this.tools.brush - 1]} · ${tool.name}`;
    const status = document.getElementById('status');
    if (status) status.textContent = `Tool: ${tool.name}. ${tool.blurb}.`;
  }

  onChallengeComplete(id) {
    document.querySelectorAll('[data-challenge]').forEach((b) => {
      if (b.dataset.challenge === id) b.classList.add('done');
    });
  }

  togglePause() {
    this.paused = !this.paused;
    const b = document.getElementById('btn-pause');
    if (b) b.textContent = this.paused ? '▶ Resume' : '⏸ Pause';
    this.toast(this.paused ? 'Paused — Space to resume' : 'Running');
  }

  toggleMute() {
    this.sfx.setMuted(!this.sfx.muted);
    const b = document.getElementById('btn-sound');
    if (b) b.textContent = this.sfx.muted ? '🔇 Muted' : '🔊 Sound';
  }

  toggleHint() {
    const h = document.getElementById('hint');
    if (h) h.classList.toggle('hidden');
  }

  clearWorld() {
    this.phys.points = []; this.phys.links = []; this.phys.bodies = [];
    this.powder.grid.fill(0);
    this.fields.clear();
    this.challenges.stop();
    this.toast('Cleared — build something new');
  }

  loadDemo() {
    this.challenges.stop();
    this.mode = 'free';
    buildDemo(this);
    this.setWorld('foundry');
    this.toast('Demo scene loaded');
  }

  buildChallengeScene(id) {
    buildChallengeScene(this, id);
  }

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.dataset.tool = t.id;
      b.title = `${t.name} — ${t.blurb} (key ${t.key.toUpperCase()})`;
      b.innerHTML = `<span class="chip" style="background:${t.color}"></span><span class="tname">${t.name}</span><span class="tkey">${t.key.toUpperCase()}</span>`;
      b.addEventListener('click', () => { this.sfx.ensure(); this.tools.select(t.id); });
      bar.appendChild(b);
    }
    const brush = document.createElement('button');
    brush.id = 'brush-btn';
    brush.innerHTML = `<span class="chip" style="background:#ffd166">◉</span><span class="tname">Brush</span><span class="tkey" id="brush-label">Brush M</span>`;
    brush.addEventListener('click', () => { this.tools.cycleBrush(); this.onToolChange(this.tools.current); });
    bar.appendChild(brush);
  }

  buildTopbar() {
    document.querySelectorAll('[data-world]').forEach((b) => b.addEventListener('click', () => { this.setWorld(b.dataset.world); this.toast(`${WORLDS[b.dataset.world].name} world`); }));
    document.querySelectorAll('[data-challenge]').forEach((b) => b.addEventListener('click', () => {
      this.mode = 'challenge';
      this.challenges.start(b.dataset.challenge);
    }));
    const free = document.getElementById('btn-free');
    if (free) free.addEventListener('click', () => { this.mode = 'free'; this.challenges.stop(); this.loadDemo(); });
    const pause = document.getElementById('btn-pause');
    if (pause) pause.addEventListener('click', () => this.togglePause());
    const sound = document.getElementById('btn-sound');
    if (sound) sound.addEventListener('click', () => this.toggleMute());
    const clear = document.getElementById('btn-clear');
    if (clear) clear.addEventListener('click', () => this.clearWorld());
    const demo = document.getElementById('btn-demo');
    if (demo) demo.addEventListener('click', () => this.loadDemo());
    const grav = document.getElementById('gravity');
    if (grav) grav.addEventListener('change', () => this.setGravity(grav.value));
  }

  handlePhysEvents() {
    for (const ev of this.phys.events) {
      if (ev.type === 'break') {
        this.addScore(10, '');
        this.renderer.particles.burst(ev.x, ev.y, { n: 8, color: '#c9b458', speed: 2, life: 26, size: 3 });
        if (Math.random() < 0.4) this.sfx.clang(0.1);
      }
    }
    this.phys.events.length = 0;
    for (const ev of this.powder.events) {
      if (ev.type === 'steam') {
        this.renderer.particles.burst(ev.x, ev.y, { n: 10, color: '#dfe9ef', speed: 1.4, life: 40, size: 4 });
        this.sfx.splash();
      }
    }
  }

  step() {
    this.frame++;
    this.powder.step();
    this.phys.step();
    this.explosives.step();
    this.fields.step(this.frame);
    this.challenges.update();
    this.renderer.particles.step(this.phys.gravity);
    this.handlePhysEvents();
    // Lava slowly eats wooden links it touches.
    if (this.frame % 30 === 0) {
      for (let i = this.phys.links.length - 1; i >= 0; i--) {
        const l = this.phys.links[i];
        if (l.mat !== 'wood' && l.mat !== 'bamboo') continue;
        const a = this.phys.points[l.a];
        if (a && this.powder.near(a.x, a.y, 3, 1)) {
          this.phys.events.push({ type: 'break', x: a.x, y: a.y, body: l.body });
          this.phys.links.splice(i, 1);
        }
      }
    }
  }

  render() { this.renderer.draw(this); }

  loop() {
    if (!this.paused) this.step();
    this.render();
    if (this.frame % 20 === 0) this.syncHud();
    requestAnimationFrame(() => this.loop());
  }

  // Deterministic screenshot staging: build, step N ticks, freeze.
  stageScene(name, freeze, seed) {
    if (seed !== null && seed !== undefined) Math.random = mulberry32(seed);
    if (name === 'challenge') {
      this.mode = 'challenge';
      this.challenges.start('tower');
      let steps = 0;
      while (this.challenges.active && this.challenges.active.state === 'playing' && steps < 700) {
        this.step(); steps++;
      }
      // Re-pin the banner for a long time: the clear fanfare only lasts 6 s
      // of virtual time, and the frozen frame must still show it.
      if (this.challenges.active && this.challenges.active.state === 'done') {
        this.banner('TOWER DOWN — CLEAR!', '+8,000 pts · 1/3 challenges done', 600000);
      } else {
        this.banner('TOWER DOWN!', 'The tower fell — flag in the zone', 600000);
      }
    } else {
      const build = SCENES[name] || SCENES.demo;
      build(this);
      for (let i = 0; i < freeze; i++) this.step();
    }
    this.paused = true;
    this.syncHud();
    this.render();
  }

  start() {
    const params = new URLSearchParams(location.search);
    const scene = params.get('scene') || params.get('shot') || 'demo';
    const freeze = parseInt(params.get('freeze') || '0', 10) || 0;
    const seed = params.get('seed') ? parseInt(params.get('seed'), 10) : null;
    const world = params.get('world');
    if (world && WORLDS[world]) this.setWorld(world);
    if (scene !== 'demo' || freeze > 0) {
      this.stageScene(scene === 'start' ? 'demo' : scene === 'play' ? 'vehicle' : scene === 'end' ? 'challenge' : scene, freeze, seed);
    } else {
      buildDemo(this);
    }
    this.onToolChange(this.tools.current);
    this.loop();
  }
}

const game = new Game(document.getElementById('game'));
window.__game = game;
game.start();
