// 난이도·평판·점령 뒤 선택 밸런스: 엔진만 돌리는 봇. node tools/sim_diff.js N 시작동들 난이도들(0123) 처분(keep,loot,free,mix,edge,gate,big) [도시]
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js');
const CITY = process.argv[6] || 'seoul';
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/' + (CITY === 'seoul' ? 'game_data' : 'city_' + CITY) + '.json'), 'utf8')), D = data.d;
E.setCity(CITY === 'seoul' ? { id: 'seoul', name: '서울', water: '한강', r2: 4 } : { id: CITY, name: data.cname, water: data.water, r2: Math.min(10, Math.max(2, Math.round(data.gu.length / 4))), mode: data.mode });
const MAXM = 110;
function spoil(s, list, pol) {
  if (pol === 'keep' || !list.length) return;
  if (pol === 'mix') { // 사람처럼: 초반 돈 급하면 약탈, 평판 낮거나 연합 문턱이면 자치
    const sh = E.popShare(s, 0), near = !s.coal && sh > E.coalAt(s) - 0.03;
    if (E.repOf(s) < 25 || near) E.spoil(s, list.slice(0, 1), 'free'); else if (s.f[0].money < 40 && E.repOf(s) > 45) E.spoil(s, list.slice(0, 1), 'loot'); return;
  }
  if (pol === 'edge') { // 곧 뺏길 동만 약탈: 맞닿은 적이 다음 달 칠 수 있는 곳
    const l = list.filter(i => risk(s, i)); if (l.length && E.repOf(s) > 20) E.spoil(s, l, 'loot'); return;
  }
  if (pol === 'big') { // 동이 많아 관리비가 큰 후반: 안쪽(적과 안 닿은) 동은 자치로 상납만
    if (E.dongsOf(s, 0).length > 40 && s.coal && E.popShare(s, 0) < 0.5) { const l = list.filter(i => !risk(s, i)); if (l.length) E.spoil(s, l.slice(0, 1), 'free'); } return;
  }
  if (pol === 'gate') { // 연합 문턱에서만, 또는 평판이 바닥일 때 한 곳씩 자치
    const sh = E.popShare(s, 0); if ((!s.coal && sh > E.coalAt(s) - 0.02 && sh < 0.5) || E.repOf(s) < 15) E.spoil(s, list.slice(0, 1), 'free'); return;
  }
  E.spoil(s, list, pol);
}
function risk(s, i) { const df = E.defense(s, i).total; return D[i].a.some(j => { const o = s.owner[j]; return o > 0 && !(s.f[0].pact && s.f[0].pact[o] > s.month) && s.f[o].troops * 0.8 > df * 1.25; }); }
function fresh(s) { return Object.keys(s.fresh || {}).map(Number).filter(i => s.fresh[i] === s.month && s.owner[i] === 0 && s.f[0].cap !== i); }
function attack(s, careful) {
  for (let k = 0; k < 30 && s.ap > 0 && !s.won; k++) {
    if (s.rank >= 1) { const gs = {}; E.dongsOf(s, 0).forEach(i => D[i].a.forEach(j => { if (s.owner[j] !== 0) gs[D[j].g] = 1; })); let did = false; for (let g of Object.keys(gs)) { g = +g; if (s.ap >= E.guCost(s) && E.guAttackPreview(s, g, 0.2).can) { const r = E.guAttack(s, g, 0.2); if (r.ok) did = true; } } if (did) continue; }
    let best = -1, bp = 0; const seen = {};
    E.dongsOf(s, 0).forEach(i => D[i].a.forEach(t => { if (seen[t] || s.owner[t] === 0) return; seen[t] = 1; const n = E.needFor(s, t, 0.8); let v = D[t].pop; if (careful && E.hitCost(s, s.owner[t], t)) v *= 0.5; if (n && n <= s.f[0].troops * 0.8 && v > bp) { bp = v; best = t; } }));
    if (best < 0) break; const r = E.attack(s, best, E.needFor(s, best, 0.8)); if (r.err) break;
  }
}
function persuadeAll(s) { const seen = {}; E.dongsOf(s, 0).forEach(i => D[i].a.forEach(t => { if (seen[t] || s.owner[t] !== -1 || s.ap <= 0) return; seen[t] = 1; if (E.persuadeCost(s, t) <= s.f[0].money * 0.6) E.persuade(s, t); })); }
function play(st, seed, diff, pol) {
  const s = E.create(data, st, seed, diff); let repSum = 0, coal = null, maxAI = 0;
  while (s.month < MAXM && !s.won && !s.over) {
    persuadeAll(s); const r = s.f[0].money * 0.9; if (r > 10) E.recruit(s, r); attack(s, pol === 'mix'); spoil(s, fresh(s), pol);
    if (s.offer) E.acceptOffer(s);
    if (s.cardOffer) E.chooseCard(s, s.cardOffer[0]);
    if (s.ev) try { E.chooseEvent(s, 0); } catch (e) {}
    E.endTurn(s); repSum += E.repOf(s); if (s.coal && coal === null) coal = s.month;
    s.f.forEach(f => { if (f.ai && f.alive) maxAI = Math.max(maxAI, E.popShare(s, f.id)); });
  }
  return { s, rep: repSum / Math.max(1, s.month), coal, maxAI, share: E.popShare(s, 0) };
}
const med = a => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : '-'; };
if (require.main === module) {
  const N = +process.argv[2] || 8, starts = (process.argv[3] === 'rand' ? Array.from({ length: 20 }, (x, i) => D[Math.floor(D.length * (((i + 3) * 0.7548776662) % 1))].n).join(',') : process.argv[3] === 'auto' ? [0.1, 0.35, 0.6, 0.85].map(q => D.map((d, i) => [d.pop + d.work, d.n]).sort((a, b) => b[0] - a[0])[Math.floor(D.length * q)][1]).join(',') : process.argv[3] || '서교동,상계8동,대치1동').split(','), diffs = (process.argv[4] || '0123').split('').map(Number), pols = (process.argv[5] || 'keep').split(',');
  E.setData(data);
  for (const pol of pols) for (const d of diffs) {
    const all = { w: 0, n: 0 }, line = [];
    for (const st0 of starts) {
      const st = D.findIndex(x => x.n === st0); const w = [], z = { over: 0, time: 0 }, rp = [], co = [], ai = [], sh = [], lost = [];
      for (let i = 0; i < N; i++) { const r = play(st, 9100 + i * 37 + (+process.env.SEED || 0), d, pol), s = r.s; all.n++; if (s.won) { w.push(s.month); all.w++; } else if (s.over) z.over++; else { z.time++; sh.push(+r.share.toFixed(2)); } rp.push(r.rep); if (r.coal) co.push(r.coal); ai.push(r.maxAI); lost.push(s.stat.lost); }
      line.push('  ' + st0.padEnd(6) + ' 승 ' + w.length + '/' + N + ' 중앙 ' + med(w) + '달 · 쫓겨남 ' + z.over + ' · 시간초과 ' + z.time + (sh.length ? ' (몫 ' + sh.join(',') + ')' : '') + ' · 평판 ' + Math.round(med(rp)) + ' · 연합 ' + med(co) + '달 · 최대AI ' + med(ai).toFixed(2) + ' · 잃은동 ' + med(lost));
    }
    console.log('[' + pol + '] ' + E.DIFF[d].n + ' 승률 ' + Math.round(all.w / all.n * 100) + '%'); console.log(line.join('\n'));
  }
}
module.exports = { play, D };
