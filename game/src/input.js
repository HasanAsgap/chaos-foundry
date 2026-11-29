// CHAOS FOUNDRY — Input: mouse, touch and keyboard.
// Pointer position is converted into world coordinates; the canvas never
// scrolls. Right-click erases, wheel changes brush size, keys switch tools,
// rotate the ghost, pause, clear and cycle gravity.

export function attachInput(game, canvas) {
  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    game.sfx.ensure();
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = toWorld(e);
    game.ghost = { x, y, visible: true };
    game.tools.pointerDown(x, y, e.button);
  });
  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toWorld(e);
    game.ghost = { x, y, visible: true };
    game.tools.pointerMove(x, y);
  });
  canvas.addEventListener('pointerup', () => game.tools.pointerUp());
  canvas.addEventListener('pointerleave', () => { game.ghost.visible = false; game.tools.pointerUp(); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    game.tools.brush = e.deltaY > 0 ? Math.max(1, game.tools.brush - 1) : Math.min(3, game.tools.brush + 1);
    game.onToolChange(game.tools.current);
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); game.togglePause(); }
    else if (k === 'c') game.clearWorld();
    else if (k === 'b') { game.tools.cycleBrush(); game.onToolChange(game.tools.current); }
    else if (k === 'r') { game.tools.angle += Math.PI / 6; }
    else if (k === 'h') game.toggleHint();
    else if (k === 'm') game.toggleMute();
    else if (k === 'd') game.loadDemo();
    else game.tools.selectByKey(k);
  });
}
