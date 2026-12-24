// 지도별 난이도 눈금 맞추기: 눈금 h마다 자동 봇 승률을 재고, 로지스틱 곡선을 맞춰 목표 승률이 되는 h 4개를 구함
// node tools/calib_diff.js 도시 [눈금마다 판 수]  → HARD에 넣을 줄 하나
const c = process.argv[2], N = +(process.argv[3] || 40); process.argv = [0, 0, '1', 'x', '1', 'keep', c];
const E = require('../src/engine.js'), { play, D } = require('./sim_diff.js');
const GOAL = [0.9, 0.65, 0.35, 0.12];
// 시작 동에 따라 승률이 크게 달라서 판마다 다른 동에서 시작(황금비 간격으로 고르게 뽑음)
let pk = 0; const pick = () => Math.floor(D.length * ((++pk * 0.6180339887) % 1));
if (process.env.SPX) Object.assign(E.SPX, JSON.parse(process.env.SPX));
if (process.env.CHECK) { // 맞춘 값 확인: 판마다 다른 동·다른 판(시드)으로 난이도·점령 처분별 승률
  const out = []; (process.env.CHECK.split(',')).forEach(v => { const [d, pol] = v.split(':'); let w = 0; pk = 500; for (let q = 0; q < N; q++) if (play(pick(), 70001 + q * 613, +d, pol || 'keep').s.won) w++; out.push(E.DIFF[+d].n + (pol ? '/' + pol : '') + ' ' + Math.round(w / N * 100) + '%'); });
  console.log(c.padEnd(10), out.join(' · ')); process.exit(0);
}
const X = [], Y = [], line = [];
[-1, -0.7, -0.4, -0.1, 0.2, 0.5, 0.8, 1.1, 1.5, 2, 2.5, 3].forEach((h, hi) => {
  E.setHard([h, h, h, h]); let w = 0, n = 0;
  for (let q = 0; q < N; q++) { const y = play(pick(), 1000 + hi * 977 + q * 41, 1, 'keep').s.won ? 1 : 0; X.push(h); Y.push(y); w += y; n++; }
  line.push(h + ':' + Math.round(w / n * 100));
});
let a = 0, b = -1; for (let k = 0; k < 60; k++) { let g0 = 0, g1 = 0, h00 = 1e-6, h01 = 0, h11 = 1e-6; X.forEach((x, i) => { const p = 1 / (1 + Math.exp(-(a + b * x))), v = p * (1 - p); g0 += Y[i] - p; g1 += (Y[i] - p) * x; h00 += v; h01 += v * x; h11 += v * x * x; }); const det = h00 * h11 - h01 * h01; a += (h11 * g0 - h01 * g1) / det; b += (h00 * g1 - h01 * g0) / det; }
const at = p => (Math.log(p / (1 - p)) - a) / b; let L = GOAL.map(p => Math.max(-1, Math.min(3, at(p))));
L[0] = Math.min(L[0], 0); for (let k = 1; k < 4; k++) L[k] = Math.min(3, Math.max(L[k], L[k - 1] + 0.2));
console.log("    " + c + ": [" + L.map(v => v.toFixed(2)).join(', ') + "],  // " + D.length + '곳 · ' + line.join(' ') + ' · 기울기 ' + b.toFixed(2));
