// Automata hangoló: véletlen kereséssel (hill climbing) úgy módosítja a specek számait,
// hogy minden páros nyerési aránya a 50% közelébe kerüljön. A kitérés (dodgePct) és a
// passzív típusa nem változik, csak a szorzók és a passzívok erőssége.
// Használat: node tools/tune.mjs [iterációk]  -> kiírja a javasolt számokat JSON-ként.
import { SPECS } from '../js/specs.js';
import { matrix } from './simulate.mjs';

const ITER = Number(process.argv[2] || 300);
const SHARES = [0.1, 0.3, 0.5, 0.7, 0.9];
const FIGHTS = 350;

// Személyiség-korlátok: a tank specek maradjanak tankok.
const BOUNDS = {
  guardian: { hpMult: [1.15, 1.8], damageMult: [0.5, 0.95] },
  warden: { hpMult: [1.15, 1.8], damageMult: [0.5, 0.95] },
  soulreaper: { hpMult: [1.1, 1.8], damageMult: [0.5, 0.95] },
  default: { hpMult: [0.7, 1.4], damageMult: [0.6, 1.5] }
};
const PASSIVE_BOUNDS = {
  damagePct: [10, 80], damageMult: [1.1, 2.2], pct: [5, 40], healPct: [10, 100], chancePct: [50, 50], rounds: [0, 0], belowHpPct: [50, 50]
};

function params() {
  const list = [];
  for (const [id, s] of Object.entries(SPECS)) {
    const b = BOUNDS[id] || BOUNDS.default;
    list.push({ obj: s, key: 'hpMult', range: b.hpMult, step: 0.05, id });
    list.push({ obj: s, key: 'damageMult', range: b.damageMult, step: 0.05, id });
    if (s.passive) for (const k of Object.keys(s.passive)) {
      const r = PASSIVE_BOUNDS[k];
      if (r && r[0] !== r[1] && typeof s.passive[k] === 'number') list.push({ obj: s.passive, key: k, range: r, step: k === 'damageMult' ? 0.05 : 3, id });
    }
  }
  return list;
}

function score() {
  let total = 0;
  for (const sh of SHARES) {
    const { ids, win } = matrix(10, FIGHTS, sh);
    for (const x of ids) for (const y of ids) if (x < y) {
      const d = Math.abs(win[x][y] - 0.5);
      total += d * d + (d > 0.1 ? (d - 0.1) * (d - 0.1) * 4 : 0); // a 40-60% sáv elhagyása külön büntetés
    }
  }
  return total;
}

const ps = params();
let best = score();
console.error(`kezdő pontszám: ${best.toFixed(3)}`);
for (let i = 0; i < ITER; i++) {
  const p = ps[Math.floor(Math.random() * ps.length)];
  const old = p.obj[p.key];
  const delta = (Math.random() < 0.5 ? -1 : 1) * p.step * (1 + Math.floor(Math.random() * 3));
  p.obj[p.key] = Math.round(Math.min(p.range[1], Math.max(p.range[0], old + delta)) * 100) / 100;
  if (p.obj[p.key] === old) continue;
  const s = score();
  if (s < best) best = s; else p.obj[p.key] = old;
  if (i % 25 === 0) console.error(`${i}: ${best.toFixed(3)}`);
}
console.error(`végső pontszám: ${best.toFixed(3)}`);
console.log(JSON.stringify(SPECS, null, 2));
