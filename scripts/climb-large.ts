// （大きい泡つき版）山登り法で「最短の解がただ 1 通り（初手も 1 つ）」の盤を探す。使い方:
//   node --experimental-strip-types scripts/climb-large.ts <秒> <par> <最小泡数> <最大泡数> <シード> [最低タップ箇所数] [大きい泡の最大数]
// 最低タップ箇所数を付けると、最短の手が「1 か所の連打」にならない（2 か所以上を組み合わせる）盤だけを残す。
// 乱数の盤から出発して、泡を動かす・値を変える・足す・消すを繰り返し、
// 「par が目標どおり」「解が少ない」「連鎖で手数が減る」ほど高得点にして残す。
import { capOf, makeBoard, toRows } from '../src/engine.ts';
import { solve } from '../src/solver.ts';
import { optimalSets } from '../src/optimal.ts';

const [SEC = 30, PAR = 4, MINB = 5, MAXB = 7, SEED = 1, SPOTS = 1, MAXBIG = 2] = process.argv.slice(2).map(Number);
const W = 5;
const H = 6;
let s = (SEED * 2654435761) >>> 0 || 1;
const rnd = () => {
  s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
  return s / 4294967296;
};
const ri = (n: number) => Math.floor(rnd() * n);
const val = () => (rnd() < 0.3 ? 10 + 2 + ri(6) : 1 + ri(3)); // 3 割は大きい泡（水 2〜7）

function evalBoard(cells: number[]): { score: number; par: number | null; count: number; first: number } {
  const n = cells.filter((v) => v > 0).length;
  const nbig = cells.filter((v) => v >= 10).length;
  if (n < MINB || n > MAXB || nbig < 1 || nbig > MAXBIG) return { score: -1e9, par: null, count: 0, first: 0 };
  const sol = solve(makeBoard(W, H, cells), PAR + 1, 120_000);
  if (sol.par === null) return { score: -1e8, par: null, count: 0, first: 0 };
  const naive = cells.reduce((a, v) => a + (v > 0 ? capOf(v) - v : 0), 0);
  const slack = naive - sol.par;
  // par が目標からずれると大きく減点。解が少ない・初手が少ない・連鎖で減るほど加点。
  let score = -Math.abs(sol.par - PAR) * 40 - Math.log2(sol.count) * 2 - (sol.firstMoves.length - 1) * 3 + Math.min(slack, 8) * 1.5;
  if (sol.par === PAR && sol.count <= 400) {
    // 手の集合が 1 つだけで、しかも「順番に意味がある」（並べ替えの多くが失敗する）盤を高く評価する
    const o = optimalSets(makeBoard(W, H, cells), PAR);
    const tapsOfSet = (o.examples[0] ?? '').split(',').filter(Boolean);
    const counts = new Map<string, number>();
    for (const t of tapsOfSet) counts.set(t, (counts.get(t) ?? 0) + 1);
    let multi = 1;
    let rest = tapsOfSet.length;
    for (const c of counts.values()) {
      for (let k = 1; k <= c; k++) multi = (multi * rest--) / k;
    }
    const orderRatio = o.sequences / Math.max(1, multi * o.sets);
    score += -(o.sets - 1) * 25 - orderRatio * 30;
    // 最短の手で押すマスの数（1 か所の連打は退屈なので、SPOTS 未満は大きく減点）
    if (counts.size < SPOTS) score -= 200;
    else score += Math.min(counts.size, 4) * 4;
  }
  return { score, par: sol.par, count: sol.count, first: sol.firstMoves.length };
}

const t0 = Date.now();
let best: { cells: number[]; score: number; par: number | null; count: number; first: number } = { cells: new Array(W * H).fill(0), score: -1e12, par: 0, count: 0, first: 0 };
while (Date.now() - t0 < SEC * 1000) {
  // 出発点
  let cells = new Array(W * H).fill(0);
  const n0 = MINB + ri(MAXB - MINB + 1);
  for (let k = 0; k < n0; ) {
    const i = ri(W * H);
    if (!cells[i]) {
      cells[i] = val();
      k++;
    }
  }
  let cur = evalBoard(cells);
  for (let it = 0; it < 150 && Date.now() - t0 < SEC * 1000; it++) {
    const c2 = cells.slice();
    const op = ri(4);
    const filled = c2.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    const empty = c2.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (op === 0) c2[filled[ri(filled.length)]!] = val();
    else if (op === 1) {
      const f = filled[ri(filled.length)]!;
      const e = empty[ri(empty.length)]!;
      c2[e] = c2[f]!;
      c2[f] = 0;
    } else if (op === 2 && filled.length < MAXB) c2[empty[ri(empty.length)]!] = val();
    else if (op === 3 && filled.length > MINB) c2[filled[ri(filled.length)]!] = 0;
    else continue;
    const e2 = evalBoard(c2);
    if (e2.score >= cur.score) {
      cells = c2;
      cur = e2;
    }
  }
  if (cur.score > best.score) best = { cells, ...cur };
}
console.log(JSON.stringify({ seed: SEED, par: best.par, count: best.count, first: best.first, score: +best.score.toFixed(1), rows: toRows(makeBoard(W, H, best.cells)) }));
