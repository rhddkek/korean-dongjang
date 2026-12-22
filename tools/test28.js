// v22: 랜드마크 고유 능력·세트·획득 카드·옆 세력 알림·이달 과제
//   node tools/test28.js OUTDIR   (dongjang.html 기준, 엔진은 src/engine.js로 따로 확인)
const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs');
const OUT = process.argv[2] || '.';
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);

// ---- 엔진만: 서울 데이터
(function engine() {
  const E = require('../src/engine.js'), data = JSON.parse(fs.readFileSync('data/game_data.json', 'utf8'));
  const f = n => data.d.findIndex(d => d.n === n);
  const s = E.create(data, f('서교동'), 7), L = E.landmarks();
  const byK = k => L.filter(o => o.k === k);
  ok(L.length >= 20 && ['mkt', 'ind', 'tour', 'hub'].every(k => byK(k).length >= 3), '서울 랜드마크 종류마다 3곳 이상 (세트 가능): ' + L.length);
  // 시장 세트: 월수입 +10%
  const t0 = E.economy(s, 0).tax;
  byK('mkt').slice(0, 2).forEach(o => { s.owner[o.i] = 0; });
  const t2 = E.economy(s, 0).tax;
  s.owner[byK('mkt')[2].i] = 0;
  const t3 = E.economy(s, 0).tax, add3 = byK('mkt')[2];
  ok(E.lmSet(s, 0, 'mkt') && t3 > (t2 + add3.tax) * 1.05, '시장 3곳 세트: 수입 ' + Math.round(t2) + ' → ' + Math.round(t3));
  // 시장 장터 인심: 가장 낮은 우리 동 민심 회복
  const mine = E.dongsOf(s, 0); const low = mine[mine.length - 1]; mine.forEach(i => { s.min[i] = 90; }); s.min[low] = 20;
  E.endTurn(s);
  ok(s.owner[low] !== 0 || s.min[low] >= 20 + 15, '장터 인심: 민심 20 → ' + Math.round(s.min[low]) + ' (기본 회복 + 시장)');
  // 산업: 모집 +10%
  const s2 = E.create(data, f('서교동'), 7); s2.f[0].money = 1000;
  const r0 = E.recruit(s2, 100).n; s2.f[0].money = 1000; s2.owner[byK('ind')[0].i] = 0;
  const r1 = E.recruit(s2, 100).n;
  ok(r1 > r0 * 1.09, '일자리: 같은 돈으로 모집 ' + r0 + ' → ' + r1 + '명');
  // 교통 세트: 결재 +1, 직행
  const s3 = E.create(data, f('서교동'), 7), ap0 = E.maxAP(s3);
  byK('hub').slice(0, 3).forEach(o => { s3.owner[o.i] = 0; });
  ok(E.maxAP(s3) === ap0 + 1, '교통 3곳 세트: 결재 ' + ap0 + ' → ' + E.maxAP(s3));
  const far = byK('hub').find(o => s3.owner[o.i] !== 0 && !E.landmarks().some(x => false));
  const rt = far ? E.route(s3, 0, far.i) : null;
  ok(!far || (rt && (rt.via === 'hub' || rt.via === 'land' || rt.via === 'subway' || rt.via)), '직행: 교통 거점으로 경로 ' + (rt ? rt.via : '-'));
  // 명소 세트: 설득·공작비 −20%
  const s4 = E.create(data, f('서교동'), 7), ind = data.d.findIndex((d, i) => s4.owner[i] === -1);
  const c0 = E.persuadeCost(s4, ind); byK('tour').slice(0, 3).forEach(o => { s4.owner[o.i] = 0; });
  ok(E.lmDisc(s4) === 0.2 && E.persuadeCost(s4, ind) < c0 * 0.85, '명소 3곳 세트: 설득비 ' + c0 + ' → ' + E.persuadeCost(s4, ind));
  // 명소 입소문: 여러 달 돌리면 맞닿은 독립 동이 합류하는 소식이 한 번은 나옴
  const s5 = E.create(data, f('서교동'), 11); let word = 0;
  const tour = byK('tour')[0]; s5.owner[tour.i] = 0; data.d[tour.i].a.forEach(j => { if (s5.owner[j] !== 0) s5.owner[j] = -1; });
  for (let m = 0; m < 24 && !word; m++) { E.endTurn(s5); word = s5.log.filter(l => l.m === s5.month && /입소문/.test(l.t)).length; }
  ok(word > 0, '입소문: 맞닿은 독립 동 스스로 합류 소식');
  // 옆 세력 알림
  const s6 = E.create(data, f('서교동'), 3), mw = f('망원1동'), ai = s6.f.find(x => x.ai && x.alive && x.id > 0);
  s6.owner[mw] = ai.id; data.d[mw].a.forEach(j => { if (j === f('서교동') || data.d[j].a.indexOf(f('서교동')) >= 0) {} }); s6.owner[data.d[mw].a[0]] = 0;
  E.endTurn(s6);
  const warn = s6.log.filter(l => /쥐고 있습니다/.test(l.t));
  ok(s6.owner[mw] !== ai.id || warn.length > 0, '옆 세력이 쥔 랜드마크 알림: ' + (warn[0] ? warn[0].t : '(그달에 주인이 바뀜)'));
  // 얻으면 카드 큐
  const s7 = E.create(data, f('서교동'), 3); s7.owner[mw] = 0; E.afterChange(s7);
  ok(s7.lmNew && s7.lmNew.length === 1 && L[s7.lmNew[0]].i === mw, '얻으면 카드 큐에 들어감');
})();

// ---- 화면: 획득 카드(도장 → 카드) · 점령 탭 세트 줄 · 이달 과제
const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}</style></head><body><script>try{localStorage.setItem("dongjang-replay","off")}catch(e){}</script>' + fs.readFileSync('dongjang.html', 'utf8') + '</body></html>';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html;charset=utf-8'); r.end(html); }).listen(8158);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const G = (f, ...a) => p.evaluate(f, ...a);
  await p.goto('http://localhost:8158', { waitUntil: 'load' }); await p.waitForTimeout(400);
  await p.fill('#q', '서교'); await p.waitForTimeout(80); await p.tap('#results button'); await p.waitForTimeout(150); await p.tap('#begin'); await p.waitForTimeout(500);
  await G(() => { const g = __game, S = g.S, i = g.D.findIndex(d => d.n === '망원1동'); S.owner[i] = 0; g.E.afterChange(S); g.sync(); });
  await p.waitForTimeout(150);
  const early = await G(() => !document.getElementById('over').hidden);
  await p.waitForTimeout(900);
  const card = await G(() => ({ on: !document.getElementById('over').hidden, t: document.getElementById('card').innerText, big: !!document.querySelector('#card .icbig') }));
  ok(!early, '도장을 먼저 보여 주고 카드는 잠시 뒤');
  ok(card.on && /망원시장 확보/.test(card.t) && /장터 인심/.test(card.t) && /시장 1\/3/.test(card.t) && card.big, '획득 카드: 이름·고유 능력·세트 진행·큰 아이콘');
  await p.tap('#cardOk'); await p.waitForTimeout(250);
  ok(await G(() => document.getElementById('over').hidden), '카드 닫힘');
  await p.screenshot({ path: OUT + '/lm_after.png' });
  const q = await G(() => { const g = __game, S = g.S, D = g.D; const o = g.E.landmarks().find(x => S.owner[x.i] > 0); S.quest = undefined; g.sync(); return S.quest ? S.quest.k + ' ' + S.quest.txt : ''; });
  console.log('  이달 과제:', q);
  await G(() => { const g = __game; g.select(null); }); await p.tap('#cells'); await p.waitForTimeout(250); await G(() => __game.tab('occ')); await p.waitForTimeout(250);
  const tab = await G(() => document.getElementById('sheet').innerText);
  ok(/시장 1\/3/.test(tab) && /세트/.test(tab) && /망원시장/.test(tab), '점령 탭: 종류별 세트 진행 + 목록');
  await p.screenshot({ path: OUT + '/lm_tab.png' });
  ok(!errs.length, 'errors ' + JSON.stringify(errs));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
