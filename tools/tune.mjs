// Automata hangoló: a 3 hangolható passzív számot (kitérés %, életlopás %, DoT %) keresi meg úgy,
// hogy a 4 osztály közti nyerési arányok a 50% közelébe kerüljenek több statelosztás mellett.
// Használat: node tools/tune.mjs   -> kiírja a javasolt számokat.
import { CLASSES } from '../js/classes.js';
import { matrix } from './simulate.mjs';

const by = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
const PARAMS = [
  { obj: by.hunter.passive, key: 'chancePct', range: [0, 50], step: 1 },
  { obj: by.necromancer.passive, key: 'pct', range: [0, 80], step: 2 },
  { obj: by.druid.passive, key: 'damagePct', range: [0, 150], step: 3 }
];
const SHARES = [0.1, 0.3, 0.5, 0.7, 0.9];

function score() {
  let total = 0;
  for (const sh of SHARES) {
    const { ids, win } = matrix(10, 1500, sh);
    for (const x of ids) for (const y of ids) if (x < y) {
      const d = Math.abs(win[x][y] - 0.5);
      total += d * d + (d > 0.1 ? (d - 0.1) ** 2 * 4 : 0);
    }
  }
  return total;
}

let best = score();
console.error('kezdő pontszám', best.toFixed(3));
for (let pass = 0; pass < 4; pass++) {
  for (const p of PARAMS) {
    for (const dir of [1, -1]) {
      for (;;) {
        const old = p.obj[p.key];
        const next = Math.min(p.range[1], Math.max(p.range[0], old + dir * p.step));
        if (next === old) break;
        p.obj[p.key] = next;
        const s = score();
        if (s < best) best = s; else { p.obj[p.key] = old; break; }
      }
    }
  }
  console.error(`kör ${pass + 1}: ${best.toFixed(3)}`, PARAMS.map((p) => `${p.key}=${p.obj[p.key]}`).join(' '));
}
console.log(PARAMS.map((p) => `${p.key}=${p.obj[p.key]}`).join('\n'));
