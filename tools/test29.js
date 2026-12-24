// v23: 난이도 · 점령 뒤 선택 · 명분/평판. node tools/test29.js [스크린샷폴더] [폭]
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const E = require('../src/engine.js'); E.setCity({ id: 'seoul', name: '서울', water: '한강', r2: 4 }); const OUT = process.argv[2], W = +(process.argv[3] || 390);
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('  ✗', m); } };
// ---- 엔진 ----
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/game_data.json'), 'utf8')), D = data.d, f = x => D.findIndex(d => d.n === x);
const st = f('서교동');
const mk = d => { const s = E.create(data, st, 77, d); s.f[0].troops = 5000; s.f[0].money = 3000; s.ap = 9; s.month = 10; return s; };
const give = (s, i, o) => { s.owner[i] = o; E.afterChange(s); };
{
  const s0 = mk(0), s1 = mk(1), old = JSON.parse(JSON.stringify(s0)); ['diff', 'rep', 'repLog', 'lostTo', 'fresh', 'free'].forEach(k => delete old[k]);
  const m = E.migrate(old); ok(m && (m.diff || 0) === 0 && E.repOf(m) === 50 && E.graceOf(m) === 8, '옛 저장은 쉬움·평판 50');
  E.DIFF.forEach((d, k) => { if (k) ok(E.difOf(k).ai > E.difOf(k - 1).ai && E.difOf(k).coal <= E.difOf(k - 1).coal, '서울 실제 값도 단계마다 어려움'); });
  ok(E.DIFF.length === 4 && E.DIFF.every((d, i) => !i || (d.ai > E.DIFF[i - 1].ai && d.coal < E.DIFF[i - 1].coal && d.grace <= E.DIFF[i - 1].grace && d.aid > E.DIFF[i - 1].aid)), '난이도가 단계마다 어려워짐');
  ok(E.coalAt(s1) < E.coalAt(s0), '보통은 연합이 빠름'); s1.rep = 90; const hi = E.coalAt(s1); s1.rep = 10; ok(hi > E.coalAt(s1), '평판이 좋으면 연합이 늦음');
}
const nb = D[st].a[0];
{ // 명분 없는 침공 → 평판 −, 두 번째에 −3
  const s = mk(1), ai = s.f.find(x => x.ai && x.alive && x.cap !== nb); s.f.filter(x => x.ai).forEach(x => { x.troops = 1; });
  const t2 = D[st].a[1]; give(s, nb, ai.id); give(s, t2, ai.id);
  ok(E.causeOf(s, ai.id, nb) === '' && E.hitCost(s, ai.id, nb) === 2, '처음엔 명분 없음 −2');
  let r = E.attack(s, nb, 2000); ok(!r.err && E.repOf(s) === 48, '침공 평판 48: ' + E.repOf(s));
  if (s.f[ai.id].alive) { ok(E.hitCost(s, ai.id, t2) === 3, '두 번째는 −3'); }
  s.lostTo = {}; s.lostTo[t2] = 5; ok(E.causeOf(s, ai.id, t2) === '되찾기', '되찾기 명분'); s.lostTo[t2] = -10; ok(E.causeOf(s, ai.id, t2) !== '되찾기', '12달 지나면 되찾기 아님');
  s.f[ai.id].hitUs = s.month - 2; ok(E.causeOf(s, ai.id, t2) === '반격' && E.hitCost(s, ai.id, t2) === 0, '반격은 안 깎임');
}
{ // 약탈
  const s = mk(1); s.f.filter(x => x.ai).forEach(x => { x.troops = 1; }); const r = E.attack(s, nb, 3000); ok(r.win, '독립 동 점령');
  ok(E.repOf(s) === 50, '독립 동은 평판 그대로');
  const x = E.spoilInfo(s, [nb]), m0 = s.f[0].money, r2 = E.spoil(s, [nb], 'loot');
  ok(x.n === 1 && r2.ok && Math.abs(s.f[0].money - m0 - x.loot) < 1 && s.owner[nb] === 0 && s.min[nb] === 10 && E.repOf(s) === 50 - x.lootRep, '약탈 결과');
  ok(E.spoil(s, [nb], 'loot').err, '두 번은 못 함'); ok(E.spoil(s, [st], 'loot').err, '본거지는 못 함');
}
{ // 자치
  const s = mk(1); s.f.filter(x => x.ai).forEach(x => { x.troops = 1; }); E.attack(s, nb, 3000); const c0 = E.persuadeCost(mk(1), nb), t0 = E.economy(s, 0);
  const x = E.spoilInfo(s, [nb]); E.spoil(s, [nb], 'free'); const e = E.economy(s, 0);
  ok(s.owner[nb] === -1 && E.repOf(s) === 50 + x.freeRep && e.freeIn > 0, '자치 결과 · 상납 ' + e.freeIn);
  ok(E.persuadeCost(s, nb) < c0 * 0.6, '설득 반값'); ok(E.hitCost(s, -1, nb) === 8, '자치 동 치면 −8');
  const rp = E.repOf(s); s.f[0].troops = 5000; E.attack(s, nb, 3000); ok(E.repOf(s) === rp - 8 && !(s.free && s.free[nb] !== undefined), '자치 약속 깨면 평판 −8');
}
{ // 달이 넘어가면 선택 끝, 평판은 50 쪽으로
  const s = mk(1); E.attack(s, nb, 3000); s.rep = 20; E.endTurn(s); ok(E.spoil(s, [nb], 'loot').err, '다음 달엔 못 고름'); ok(E.repOf(s) > 20, '평판 회복');
  const g = mk(1); g.f[0].pact = {}; const a = g.f.find(q => q.ai && q.alive); g.f[0].pact[a.id] = g.month + 5; E.breakPact(g, a.id); ok(E.repOf(g) === 25, '협정 파기 −25');
}
{ // 공동 방위
  const s = mk(2), ais = s.f.filter(x => x.ai && x.alive).slice(0, 2); give(s, nb, ais[0].id); const nn = D[nb].a.find(j => j !== st && s.owner[j] !== 0); give(s, nn, ais[1].id); ais.forEach(a => a.troops = 300);
  ok(!E.defense(s, nb, true).aid, '평판이 좋으면 지원 없음'); s.rep = 20; const d = E.defense(s, nb, true); ok(d.aid > 0 && d.total > E.defense(s, nb).total, '평판 30 아래면 옆 세력 지원 ' + d.aid);
  s.diff = 0; ok(!E.defense(s, nb, true).aid, '쉬움엔 지원 없음');
}
console.log('엔진', n - bad + '/' + n);
// ---- 화면 ----
const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}[hidden]{display:none!important}</style></head><body><script>try{localStorage.setItem("dongjang-replay","off");localStorage.setItem("dongjang-lmcard","off")}catch(e){}</script>' + fs.readFileSync(path.join(__dirname, '../dongjang.html'), 'utf8') + '</body></html>';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end(html); }).listen(8229);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: 780 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const G = (fn, ...a) => p.evaluate(fn, ...a), shot = async k => { if (OUT) await p.screenshot({ path: OUT + '/' + k + '_' + W + '.png' }); };
  const wide = () => G(() => { const o = []; document.querySelectorAll('#bottom *, #start *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1 && !e.closest('.city,#cities,.cityRow,.faces,#presets')) o.push(e.className || e.id || e.tagName); }); return o.slice(0, 4); });
  await p.goto('http://localhost:8229', { waitUntil: 'load' }); await p.waitForTimeout(500);
  // 난이도 생기기 전 기록이 쉬움으로 옮겨지는지
  await G(i => { localStorage.clear(); localStorage.setItem('dongjang-replay', 'off'); localStorage.setItem('dongjang-lmcard', 'off'); localStorage.setItem('dongjang-best-v1', JSON.stringify({ [i]: 41 })); }, st); await p.reload(); await p.waitForTimeout(500);
  ok(await G(i => JSON.parse(localStorage.getItem('dongjang-best-v1-d0'))[i] === 41, st), '옛 기록은 쉬움 기록으로');
  await p.fill('#q', '서교'); await p.waitForTimeout(80); await p.tap('#results button'); await p.waitForTimeout(200);
  ok(await p.$$eval('#diffPick .chip', x => x.length === 4 && x[1].classList.contains('on')), '난이도 4개 · 기본 보통');
  await p.$eval('#diffPick', e => e.scrollIntoView({ block: 'center' })); await shot('1start'); ok(!(await wide()).length, '시작 화면 넘침 ' + await wide());
  await p.tap('#diffPick .chip[data-d="2"]'); await p.waitForTimeout(100); ok(await G(() => { const f = __game.E.difOf(2); return document.getElementById('diffWhy').textContent.indexOf('×' + f.ai) >= 0; }) && /연합/.test(await p.$eval('#diffWhy', e => e.textContent)), '어려움 숫자 공개');
  await p.tap('#diffPick .chip[data-d="1"]'); await p.waitForTimeout(100); await p.tap('#begin'); await p.waitForTimeout(500);
  ok(await G(() => __game.S.diff === 1), '보통으로 시작');
  // 우리 옆 동을 다른 세력에 주고 명분 줄 확인
  const ids = await G(() => { const g = __game, S = g.S, D = g.D, me = S.f[0].cap; S.month = 12; S.f[0].troops = 3000; S.f[0].money = 900; S.ap = 5; S.seenFoe = 1; S.firstWinShown = 1; const ai = S.f.filter(x => x.ai && x.alive).slice(0, 2); const a = D[me].a[0], c = D[a].a.find(j => j !== me && S.owner[j] !== 0 && D[me].a.indexOf(j) < 0); S.owner[a] = ai[0].id; S.owner[c] = ai[1].id; ai[0].troops = 200; ai[1].troops = 260; g.E.afterChange(S); g.sync(); return { a, c, o: ai[0].id }; });
  await G(i => __game.select(i), ids.a); await p.waitForTimeout(400); ok(/명분 없음 · 치면 평판 −2/.test(await p.$eval('#bottom', e => e.innerText)), '명분 없음 표시'); await shot('2nocause');
  await G(() => { __game.S.rep = 18; __game.sync(); }); await p.waitForTimeout(200); ok(/방어 지원 \+/.test(await p.$eval('#bottom', e => e.innerText)), '방어 지원 표시'); await shot('3aid');
  await G(i => { const S = __game.S; S.rep = 50; S.lostTo = {}; S.lostTo[i] = S.month - 1; __game.sync(); }, ids.a); await p.waitForTimeout(200); ok(/명분 있음 · 되찾기/.test(await p.$eval('#bottom', e => e.innerText)), '되찾기 표시'); await shot('4cause');
  // 점령 → 선택 줄
  await G(() => { __game.S.lostTo = {}; __game.S.f.forEach(f => { if (f.ai) f.troops = 5; }); __game.sync(); }); await p.waitForTimeout(150);
  await p.tap('.sendc .chip:nth-child(3), .qp .chip:nth-child(3)'); await p.waitForTimeout(100); await p.tap('#atk'); await p.waitForTimeout(900);
  if (await G(i => __game.S.owner[i] !== 0, ids.a)) { await G(i => { const S = __game.S; S.owner[i] = 0; S.fresh = { [i]: S.month }; __game.E.afterChange(S); __game.sync(); __game.select(i); }, ids.a); await p.waitForTimeout(300); }
  if (await p.$('#cardOk') && await G(() => !document.getElementById('over').hidden)) await p.tap('#cardOk'); await p.waitForTimeout(200);
  ok(await p.$$eval('.spoil .qdev[data-sp]', x => x.length === 3), '점령 뒤 선택 3개'); await shot('5spoil'); ok(!(await wide()).length, '선택 줄 넘침 ' + await wide());
  const m0 = await G(() => __game.S.f[0].money); await p.tap('.spoil [data-sp="loot"]'); await p.waitForTimeout(100);
  ok(await G(m => __game.S.f[0].money === m, m0), '한 번 누르면 아직 안 됨'); await shot('6arm'); await p.tap('.spoil [data-sp="loot"]'); await p.waitForTimeout(300);
  ok(await G(m => __game.S.f[0].money > m, m0), '두 번째에 약탈'); ok(!(await p.$('.spoil')), '고른 뒤 사라짐'); await shot('7looted');
  // 낮은 화면에서 정보창이 예산 칸을 덮지 않음(민원 알림까지 떠 있을 때)
  await p.setViewportSize({ width: W, height: 600 }); await G(i => { const S = __game.S; S.ev = null; S.fresh = { [i]: S.month }; S.min[i] = 30; const b = document.getElementById('evBar'); __game.select(i); b.hidden = false; b.textContent = '민원 1건'; }, ids.a); await p.waitForTimeout(400);
  const cover = () => G(() => document.getElementById('sheet').getBoundingClientRect().top >= document.getElementById('hud').getBoundingClientRect().bottom - 1);
  ok(await cover(), '낮은 화면: 자세히 창이 예산 칸을 안 덮음'); await shot('12low'); await G(i => __game.select(i, true), ids.a); await p.waitForTimeout(300); ok(await cover(), '낮은 화면: 간단 창도 안 덮음');
  await p.setViewportSize({ width: W, height: 780 }); await p.waitForTimeout(200);
  // 자세히 보기·PC 넓은 화면에도 선택 줄
  await G(i => { __game.S.fresh = { [i]: __game.S.month }; __game.select(i); }, ids.a); await p.waitForTimeout(250); ok(!!(await p.$('.spoil')), '자세히 보기에도 선택 줄');
  await p.setViewportSize({ width: 1200, height: 760 }); await p.waitForTimeout(300); await G(i => __game.select(i), ids.a); await p.waitForTimeout(200); ok(!!(await p.$('.spoil')), 'PC 화면에도 선택 줄');
  const mw = await G(() => __game.S.f[0].money); await p.click('.spoil [data-sp="loot"]'); await p.click('.spoil [data-sp="loot"]'); await p.waitForTimeout(200); ok(await G(m => __game.S.f[0].money > m, mw), 'PC에서 약탈'); await shot('13pc');
  await p.setViewportSize({ width: W, height: 780 }); await p.waitForTimeout(300);
  // 구 작전 뒤 여러 곳
  await G(() => { const g = __game, S = g.S, D = g.D, gg = D[S.f[0].cap].g; S.rank = Math.max(1, S.rank); S.fresh = {}; let k = 0; D.forEach((d, i) => { if (d.g === gg && S.owner[i] !== 0 && k < 4) { S.owner[i] = 0; S.fresh[i] = S.month; k++; } }); g.E.afterChange(S); g.sync(); g.openGu(gg); });
  await p.waitForTimeout(400); ok(/방금 얻은 4곳 처리/.test(await p.$eval('#bottom', e => e.innerText)), '구 화면 4곳 처리'); await shot('8gu');
  await p.tap('.spoil [data-sp="free"]'); await p.tap('.spoil [data-sp="free"]'); await p.waitForTimeout(300); ok(await G(() => Object.keys(__game.S.free).length === 4), '4곳 자치');
  // 세력 탭 평판
  await G(() => { __game.select(null); }); await p.tap('#cells'); await p.waitForTimeout(250); await G(() => __game.tab('fac')); await p.waitForTimeout(250);
  const ft = await p.$eval('[data-tp="fac"]', e => e.innerText); ok(/평판 \d+ · /.test(ft) && /약탈 −/.test(ft) && /자치 위임 \+/.test(ft) && /자치 동 4곳/.test(ft), '평판 칸'); await shot('9rep'); ok(!(await wide()).length, '세력 탭 넘침 ' + await wide());
  // 메뉴: 난이도·항상 흡수
  await p.tap('#menuBtn').catch(() => {}); await p.waitForTimeout(250);
  const mm = await p.$('#spMode'); ok(!!mm, '메뉴에 점령 뒤 선택'); if (mm) { await mm.scrollIntoViewIfNeeded(); await shot('10menu'); await p.tap('#spMode .chip[data-v="0"]'); await p.waitForTimeout(150); }
  await G(i => { const S = __game.S; S.fresh = { [i]: S.month }; __game.select(i); }, ids.a); await p.waitForTimeout(250); ok(!(await p.$('.spoil')), '항상 흡수면 안 뜸');
  // 결과 카드
  await G(() => { __game.S.won = true; __game.end(true); }).catch(() => {}); await p.waitForTimeout(500);
  const card = await p.$eval('#card', e => e.innerText).catch(() => ''); ok(/마지막 평판/.test(card) && /보통/.test(card), '결과 카드 난이도'); await shot('11end');
  ok(!errs.length, '오류 ' + errs.join(' / '));
  console.log(bad ? 'test29 실패 ' + bad : 'test29 모두 통과', n - bad + '/' + n); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
