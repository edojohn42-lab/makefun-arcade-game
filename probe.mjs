// probe.mjs — freeze-frame geometry of the canonical takes (v7 staging probe).
import { createWorld, createRandom } from './game/src/world.js';
import { stageShot, CANON_SEED } from './game/src/shots.js';

for (const scene of ['cover', 'boss']) {
  const world = createWorld(createRandom(CANON_SEED));
  stageShot(scene === 'cover' ? 'dashboard' : 'boss', world);
  const s = world.state;
  console.log(`\n[${scene}] score=${s.score} core=${Math.round(s.core)} player=(${Math.round(s.player.x)},${Math.round(s.player.y)}) heroScale=${s.heroScale}`);
  for (const f of s.foes) {
    if (f.dead) continue;
    console.log(`  foe ${f.type} at (${Math.round(f.x)},${Math.round(f.y)}) r=${f.r} labelT=${f.labelT.toFixed(1)} hp=${Math.round(f.hp)}`);
  }
  for (const d of s.drops) console.log(`  drop ${d.kind} at (${Math.round(d.x)},${Math.round(d.y)}) labelT=${d.labelT.toFixed(1)}`);
  console.log(`  floaters: ${s.floaters.map((f) => `"${f.text}" @(${Math.round(f.x)},${Math.round(f.y)}) size=${f.size}`).join(' | ')}`);
  console.log(`  spawnQueue[0]: ${s.spawnQueue.length ? `angle=${s.spawnQueue[0].angle.toFixed(2)} at=${s.spawnQueue[0].at.toFixed(1)} spawnT=${s.spawnT.toFixed(1)}` : 'none'}`);
  const xs = s.foes.filter((f) => !f.dead).map((f) => [f.x - f.r, f.x + f.r]).flat();
  const ys = s.foes.filter((f) => !f.dead).map((f) => [f.y - f.r, f.y + f.r]).flat();
  if (xs.length) console.log(`  foe bbox x[${Math.round(Math.min(...xs))}..${Math.round(Math.max(...xs))}] y[${Math.round(Math.min(...ys))}..${Math.round(Math.max(...ys))}]`);
}
