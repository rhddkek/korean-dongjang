// v24: 화면 정리(지도 확보·현황 버튼·지도 고르기·첫 화면·경고·색). node tools/test30.js [출력] [폭] [높이]
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const E = require('../src/engine.js'); E.setCity({ id: 'seoul', name: '서울', water: '한강', r2: 4 }); const W = +(process.argv[3] || 390), H = +(process.argv[4] || 664);
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('  FAIL', m); } };
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/game_data.json'), 'utf8')), D = data.d, st = D.findIndex(d => d.n === '서교동');
{ // 독립 확률: 회복하고도 40 아래일 때만
  const s = E.create(data, st, 5, 1), t = D[st].a[0]; s.owner[t] = 0; E.afterChange(s); const heal = 35;
  s.min[t] = heal; const r35 = E.rebelRisk(s, t); s.min[t] = 28; const r28 = E.rebelRisk(s, t); s.min[t] = 5; const r5 = E.rebelRisk(s, t);
  ok(r35 === 0 && r28 === 0.06 && r5 === 0.12, '독립 확률 ' + [r35, r28, r5]); ok(E.rebelRisk(s, st) === 0, '본거지는 독립 없음'); ok(E.rebelRisk(s, t, 40) === 0, '민심을 올리면 0');
  let c = 0; const N = 3000; for (let k = 0; k < N; k++) { const q = E.create(data, st, 100 + k, 1); q.owner[t] = 0; q.min[t] = 35; q.f.forEach(f => { if (f.ai) f.troops = 0; }); if (k < 150) { E.endTurn(q); if (E.replay().ev.some(e => e.k === 'rebel' && e.t === t)) c++; } } ok(c === 0, '민심 35는 실제로 독립 안 함(150판) ' + c);
}
const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}[hidden]{display:none!important}</style></head><body><script>try{localStorage.setItem("dongjang-replay","off")}catch(e){}</script>' + fs.readFileSync(path.join(__dirname, '../dongjang.html'), 'utf8') + '</body></html>';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end(html); }).listen(0);
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); const G = (f, ...a) => p.evaluate(f, ...a), w = ms => p.waitForTimeout(ms);
  const mapPc = () => G(() => { let m = 0, t = 0; for (let y = 4; y < innerHeight; y += 8) for (let x = 4; x < innerWidth; x += 8) { t++; const e = document.elementFromPoint(x, y); if (e && e.id === 'map') m++; } return Math.round(m / t * 100); });
  const nx = () => G(() => { const r = document.getElementById('next').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); });
  await p.goto('http://localhost:' + srv.address().port); await w(600);
  ok(await G(() => { const r = document.getElementById('begin').getBoundingClientRect(); return r.top > 0 && r.bottom <= innerHeight; }), '첫 화면에 시작 버튼'); ok(!(await p.isVisible('#cities')), '지역은 접힘');
  await p.tap('#cityTog'); await w(200); ok(await p.isVisible('#cities .city[data-c="daegu"]'), '누르면 지역 펼침'); await p.tap('#cityTog'); await w(150);
  await p.tap('#presets button:nth-child(2)'); await w(200); ok(/소공동/.test(await p.textContent('#begin')) && await G(() => document.querySelector('#pick .head').getBoundingClientRect().top < document.getElementById('beginBar').getBoundingClientRect().top), '동을 고르면 바로 아래 바뀜');
  await p.tap('#presets button:nth-child(1)'); await w(150); await p.tap('#begin'); await w(700); const n0 = await nx();
  ok(await p.isVisible('#realmBtn') && await p.isVisible('#lens'), '현황 버튼 · 지도 고르기'); await p.tap('#todo'); await w(500); ok(await nx() === n0, '다음 달 자리 고정(적 동)');
  await G(() => { __game.S.f[0].troops = 4000; __game.sync(); }); await p.tap('.qp .chip:nth-child(3)'); await w(100); for (let q = 0; q < 6 && await G(() => __game.E.dongsOf(__game.S, 0).length < 2); q++) { await G(() => { __game.S.ap = 3; }); await p.tap('#atk'); await w(1200); }
  const card = await p.$eval('#card', e => e.innerText).catch(() => ''); let k = 0; for (; k < 4; k++) { if (await G(() => document.getElementById('over').hidden)) break; await p.tap('#cardOk'); await w(1000); }
  ok(k === 1, '첫 점령 카드 한 장: ' + k); ok(/망원시장/.test(card), '카드에 랜드마크 포함');
  const took = await G(() => __game.E.dongsOf(__game.S, 0).length === 2); ok(took, '점령'); const mp = await mapPc(); ok(mp >= 33, '점령 뒤 지도 ' + mp + '%'); ok(!/독립/.test((await p.$eval('#sheet', e => e.innerText)).replace(/자치/, '')), '점령 직후 독립 경고 없음'); ok(await nx() === n0, '다음 달 자리 고정(점령 뒤)');
  const m0 = await G(() => __game.S.f[0].money); await p.tap('.spoil [data-sp="loot"]'); await w(100); ok(/평판 −/.test(await p.textContent('.spd')) && await G(m => __game.S.f[0].money === m, m0), '약탈은 먼저 대가를 보여 줌');
  await w(4100); await p.tap('#tookMore'); await w(200); ok((await p.$$('#sheet .qdev[data-k]')).length === 4, '개발 펼치기');
  // 구 작전: 칠 동 표시 · 닫으면 지도 원위치 · 알림 줄 접힘
  await G(() => { const g = __game, S = g.S, D = g.D; g.select(null); const gu = D[S.f[0].cap].g; g.E.guDongs()[gu].slice(0, 8).forEach(i => { S.owner[i] = 0; }); S.rank = 1; S.promo = 0; S.lmNew = []; S.f[0].troops = 4000; S.f[0].money = 2000; S.ap = 6; S.ev = { id: 4, exp: S.month + 3 }; S.cardOffer = null; g.E.afterChange(S); S.lmNew = []; g.sync(); }); await w(400);
  for (let i = 0; i < 4; i++) if (!(await G(() => document.getElementById('over').hidden))) { await p.tap('#card button'); await w(300); }
  ok(await p.isVisible('#evBar'), '민원 줄 보임'); const c0 = await G(() => JSON.stringify(__game.cam())); await G(() => __game.openGu(__game.D[__game.S.f[0].cap].g)); await w(600);
  ok(!(await p.isVisible('#evBar')), '창이 열리면 민원 줄 접힘'); const mg = await mapPc(); ok(mg >= 28, '구 작전 때 지도 ' + mg + '%'); const mk = await G(() => __game.marks()); ok(mk.length >= 1 && new RegExp('표시한 ' + mk.length + '곳').test(await p.textContent('#guAtk')), '칠 동 ' + mk.length + '곳 지도 표시'); ok(await nx() === n0, '다음 달 자리 고정(구 작전)');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/v24_gu.png' });
  await p.tap('#sheet .x'); await w(600); ok(await G(() => JSON.stringify(__game.cam())) === c0, '닫으면 지도 원위치'); ok((await G(() => __game.marks())).length === 0, '표시 지워짐');
  // 현황
  await p.tap('#realmBtn'); await w(250); ok(await G(() => { const a = document.querySelector('.tabRow').getBoundingClientRect(), h = document.getElementById('hud').getBoundingClientRect(); return a.top - h.bottom < 20 && document.querySelectorAll('#sheet .head').length === 0; }), '현황: 제목 없이 탭부터'); ok(await nx() === n0, '다음 달 자리 고정(현황)');
  const ht = []; for (const t of await p.$$eval('.tabs .tab', x => x.map(e => e.dataset.tab))) { await p.tap('.tabs .tab[data-tab="' + t + '"]'); await w(80); ht.push(await G(() => document.getElementById('sheet').clientHeight)); } ok(new Set(ht).size === 1, '탭을 바꿔도 창 높이 같음 ' + ht); await p.tap('#realmBtn'); await w(200); ok(!(await p.isVisible('#sheet')), '다시 누르면 닫힘');
  // 지도 고르기
  await p.tap('#lens'); await w(120); ok((await p.$$('#lensList button')).length === 6, '지도 6가지 목록'); await p.tap('#lensList [data-l="4"]'); await w(200); ok(/인프라/.test(await p.textContent('#lens')) && !(await p.isVisible('#lensList')), '한 번에 고름'); await p.tap('#lens'); await w(100); await p.tap('#lensList [data-l="0"]'); await w(150);
  // 다른 추천
  await G(() => { const g = __game, S = g.S, D = g.D; S.rank = 1; S.foeOp = null; S.rivalPlan = null; S.ap = 4; S.f[0].money = 3000; S.f[0].troops = 5000; g.E.dongsOf(S, 0).forEach(i => D[i].a.forEach((j, k) => { if (S.owner[j] !== 0) S.owner[j] = -1; }));  S.ap = 1; S.stat.took = 5; S.promo = 0; g.E.afterChange(S); S.promo = 0; S.lmNew = []; g.sync(); }); await w(300); for (let i = 0; i < 4; i++) if (!(await G(() => document.getElementById('over').hidden))) { await p.tap('#card button'); await w(300); }
  if (await p.isVisible('#todo2')) { const a = await p.textContent('#todo'); await p.tap('#todo2'); await w(120); const c = await p.textContent('#todo'); ok(a !== c, '⇄ 다른 추천: ' + a + ' / ' + c); await p.tap('#todo2'); await w(120); ok(await p.textContent('#todo') === a, '다시 누르면 처음 추천'); } else ok(false, '두 번째 추천이 있어야 함');
  // 소식 접기 · 빨강은 공격에만
  await p.tap('#news'); await w(200); ok((await p.$$('#sheet details.fold')).length >= 1, '소식 달마다 접힘'); await p.tap('#sheet .x'); await w(150);
  const src = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8'), reds = src.split('\n').filter(l => /btn( [a-z]+)* red/.test(l) || /' red'/.test(l)); ok(reds.every(l => /id="(atk|guAtk|zAtk)"/.test(l)), '빨간 버튼은 공격에만');
  ok(!errs.length, '오류 ' + errs.join(' / ')); console.log((bad ? 'test30 FAIL ' + bad : 'test30 모두 통과') + ' ' + (n - bad) + '/' + n); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
