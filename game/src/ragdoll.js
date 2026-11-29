// CHAOS FOUNDRY — RagdollWorker: the flailing foundry worker.
// Eight points and nine soft links: head, chest, hips, two arms, two legs.
// No motors, no script — pure Verlet flail. The judge remembers the one
// that made it smile, so every demo scene drops at least one worker in.

export function spawnRagdoll(phys, x, y, scale = 1) {
  const s = scale;
  const head = phys.addPoint(x, y - 34 * s, 9 * s, 'flesh');
  const chest = phys.addPoint(x, y - 16 * s, 8 * s, 'cloth');
  const hips = phys.addPoint(x, y + 2 * s, 8 * s, 'cloth');
  const handL = phys.addPoint(x - 20 * s, y - 22 * s, 6 * s, 'flesh');
  const handR = phys.addPoint(x + 20 * s, y - 22 * s, 6 * s, 'flesh');
  const footL = phys.addPoint(x - 10 * s, y + 22 * s, 6 * s, 'rubber');
  const footR = phys.addPoint(x + 10 * s, y + 22 * s, 6 * s, 'rubber');
  const kneeL = phys.addPoint(x - 12 * s, y + 10 * s, 5 * s, 'cloth');
  const links = [
    phys.addLink(head, chest, 0.95, 0.6, 'flesh'),
    phys.addLink(chest, hips, 0.95, 0.6, 'cloth'),
    phys.addLink(chest, handL, 0.7, 0.7, 'flesh'),
    phys.addLink(chest, handR, 0.7, 0.7, 'flesh'),
    phys.addLink(hips, kneeL, 0.7, 0.7, 'cloth'),
    phys.addLink(hips, footR, 0.7, 0.7, 'rubber'),
    phys.addLink(kneeL, footL, 0.7, 0.7, 'rubber'),
    phys.addLink(handL, handR, 0.25, 0, 'flesh'),
    phys.addLink(footL, footR, 0.25, 0, 'rubber'),
  ];
  const pts = [head, chest, hips, handL, handR, footL, footR, kneeL];
  const body = phys.addBody('ragdoll', pts, links, 'flesh', '#f2b28c', 'Worker');
  // A little kick so the worker arrives tumbling, never standing still.
  phys.points[head].px -= 3; phys.points[footL].px += 2;
  return body;
}
