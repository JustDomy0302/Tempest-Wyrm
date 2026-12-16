// Balance szimulátor: minden specializáció minden másik ellen, azonos szinten.
// Használat: node tools/simulate.mjs [szint] [harcok száma] [támadás-arány]
// Példa:     node tools/simulate.mjs 10 4000 0.5
import { SPECS } from '../js/specs.js';
import { buildFighter, fight } from '../js/combat.js';

// Kis, gyors, ismételhető véletlenszám-generátor (mulberry32).
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function matrix(level, fights, share) {
  const ids = Object.keys(SPECS);
  const rng = makeRng(12345);
  const win = {};
  const rounds = {};
  for (const x of ids) {
    win[x] = {};
    for (const y of ids) {
      if (x === y) { win[x][y] = 0.5; continue; }
      let score = 0;
      let rsum = 0;
      for (let i = 0; i < fights; i++) {
        const r = fight(buildFighter(x, level, share), buildFighter(y, level, share), rng);
        score += r.winner === 'a' ? 1 : r.winner === 'draw' ? 0.5 : 0;
        rsum += r.rounds;
      }
      win[x][y] = score / fights;
      rounds[`${x}-${y}`] = rsum / fights;
    }
  }
  return { ids, win, rounds };
}

export function printMatrix({ ids, win }, title) {
  console.log(`\n${title}`);
  const w = 13;
  console.log(''.padEnd(w) + ids.map((i) => i.slice(0, 11).padStart(w - 1)).join('') + '  | átlag');
  for (const x of ids) {
    const row = ids.map((y) => (x === y ? '-' : (win[x][y] * 100).toFixed(0) + '%').padStart(w - 1)).join('');
    const others = ids.filter((y) => y !== x);
    const avg = (others.reduce((s, y) => s + win[x][y], 0) / others.length) * 100;
    console.log(x.padEnd(w) + row + '  | ' + avg.toFixed(1) + '%');
  }
  let bad = [];
  for (const x of ids) for (const y of ids) if (x < y && (win[x][y] < 0.4 || win[x][y] > 0.6)) bad.push(`${x} vs ${y}: ${(win[x][y] * 100).toFixed(0)}%`);
  console.log(bad.length ? `40-60%-on kívül (${bad.length}): ${bad.join(', ')}` : 'Minden párosítás 40-60% között.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const level = Number(process.argv[2] || 10);
  const fights = Number(process.argv[3] || 4000);
  const shares = process.argv[4] ? [Number(process.argv[4])] : [0.2, 0.5, 0.8];
  for (const s of shares) printMatrix(matrix(level, fights, s), `Szint ${level}, Támadásra költött pontok: ${s * 100}%`);
}
