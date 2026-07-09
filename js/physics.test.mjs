import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  phaseAt, stateAt, ratios, cosmicTimeLabel, cosmicTimeSec,
  temperatureAt, temperatureNorm, formatTemperature, scientificTemperature,
  NUCLEON_EVENTS, HELIUM_EVENT, MERGE_EVENTS, mergeProgress, flashAt,
  QUARK_COUNT, PROTON_COUNT, NEUTRON_COUNT, PRODUCT_TAKES_OVER, exists,
} from './physics.js';

// mergeProgress는 smoothstep을 거친 값이라, 개수가 넘어가는 '원시' 진행도를 되짚는다
function takeoverRaw() {
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (m * m * (3 - 2 * m) < PRODUCT_TAKES_OVER) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

test('국면 경계: 쿼크기/핵자기/핵융합기', () => {
  assert.equal(phaseAt(0.2), 1);
  assert.equal(phaseAt(0.5), 2);
  assert.equal(phaseAt(0.8), 3);
});

test('쿼크기: 쿼크 48개', () => {
  const s = stateAt(0);
  assert.equal(s.phase, 1);
  assert.equal(s.quarks, 48);
  assert.equal(s.helium, 0);
});

test('핵자기: 양성자 14, 중성자 2', () => {
  const s = stateAt(0.5);
  assert.equal(s.phase, 2);
  assert.equal(s.protons, 14);
  assert.equal(s.neutrons, 2);
});

test('핵융합기: 수소핵 12, 헬륨핵 1', () => {
  const s = stateAt(1);
  assert.equal(s.phase, 3);
  assert.equal(s.freeProtons, 12);
  assert.equal(s.helium, 1);
});

test('비율: 개수비 12:1, 질량비 3:1, 헬륨 25%', () => {
  const r = ratios(stateAt(1));
  assert.equal(r.hydrogen, 12);
  assert.equal(r.helium, 1);
  assert.equal(r.countRatio, '12:1');
  assert.equal(r.massRatio, '3:1');
  assert.equal(r.heliumMassPercent, 25);
});

test('핵합성 전(쿼크기)은 수소·헬륨 0', () => {
  const r = ratios(stateAt(0));
  assert.equal(r.hydrogen, 0);
  assert.equal(r.helium, 0);
});

test('경과 시간 라벨: 시작은 마이크로초, 끝은 약 3분', () => {
  assert.ok(cosmicTimeLabel(0).includes('마이크로초'));
  assert.equal(cosmicTimeLabel(1), '약 3분');
});

// ── 새 동작 ─────────────────────────────────────────────────

test('시간 눈금의 국면 경계가 실제 우주 시각에 고정된다', () => {
  assert.ok(Math.abs(cosmicTimeSec(0) - 1e-6) < 1e-9);
  assert.ok(Math.abs(cosmicTimeSec(1 / 3) - 1e-5) < 1e-8);   // QCD 상전이
  assert.ok(Math.abs(cosmicTimeSec(2 / 3) - 100) < 0.1);     // 헬륨 핵합성
  assert.ok(Math.abs(cosmicTimeSec(1) - 180) < 0.1);
});

test('시간은 단조 증가한다', () => {
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const s = cosmicTimeSec(i / 100);
    assert.ok(s > prev, `t=${i / 100}에서 시간이 되돌아감`);
    prev = s;
  }
});

test('온도: 1μs에 약 1.5×10^13 K, 3분에 약 1.1×10^9 K', () => {
  assert.ok(Math.abs(temperatureAt(0) / 1.5e13 - 1) < 0.01);
  assert.ok(Math.abs(temperatureAt(1) / 1.118e9 - 1) < 0.01);
});

test('온도: 헬륨 융합 시점(t=2/3)이 약 10억 K대', () => {
  const k = temperatureAt(2 / 3);
  assert.ok(k > 1e9 && k < 2e9, `${k} K`);
});

test('온도는 단조 감소하고, 정규화 값은 1→0', () => {
  assert.ok(temperatureAt(0.4) < temperatureAt(0.2));
  assert.ok(Math.abs(temperatureNorm(0) - 1) < 1e-9);
  assert.ok(Math.abs(temperatureNorm(1) - 0) < 1e-9);
});

test('온도 라벨: 한국어 큰 수 단위', () => {
  assert.equal(formatTemperature(1.5e13), '약 15조 K');
  assert.equal(formatTemperature(1.118e9), '약 11억 K');
  assert.equal(formatTemperature(4.7e12), '약 4.7조 K');
  assert.equal(scientificTemperature(1.5e13), '1.5 × 10¹³ K');
});

test('융합 스케줄: 핵자 16개(양성자 14 + 중성자 2) + 헬륨 1개', () => {
  assert.equal(NUCLEON_EVENTS.length, 16);
  assert.equal(NUCLEON_EVENTS.filter((e) => e.productType === 'proton').length, PROTON_COUNT);
  assert.equal(NUCLEON_EVENTS.filter((e) => e.productType === 'neutron').length, NEUTRON_COUNT);
  assert.equal(MERGE_EVENTS.length, 17);
});

test('융합 스케줄: 쿼크 48개가 정확히 한 번씩 소비된다', () => {
  const used = NUCLEON_EVENTS.flatMap((e) => e.sources);
  assert.equal(used.length, QUARK_COUNT);
  assert.equal(new Set(used).size, QUARK_COUNT);
});

test('융합 스케줄: 헬륨은 양성자 2 + 중성자 2를 소비한다', () => {
  assert.deepEqual(HELIUM_EVENT.sources, ['p0', 'p1', 'n0', 'n1']);
});

test('핵자 융합은 국면 1 안에서, 헬륨 융합은 국면 2 안에서 끝난다', () => {
  for (const e of NUCLEON_EVENTS) {
    assert.ok(e.at[0] > 0, '폭발 직후에는 융합이 없어야 한다');
    assert.ok(e.at[1] <= 1 / 3, `${e.id}가 국면 1을 넘김`);
  }
  assert.ok(HELIUM_EVENT.at[0] > 1 / 3 && HELIUM_EVENT.at[1] <= 2 / 3);
});

test('국면 2 내내 핵자 16개가 유지된다', () => {
  for (let i = 0; i <= 2000; i++) {
    const t = i / 2000;
    const s = stateAt(t);
    if (s.phase !== 2) continue;
    assert.equal(s.protons + s.neutrons, 16, `t=${t.toFixed(4)}에서 핵자가 ${s.protons + s.neutrons}개`);
  }
});

test('핵자 융합은 엇갈려 시작한다(동시에 터지지 않음)', () => {
  const starts = new Set(NUCLEON_EVENTS.map((e) => e.at[0].toFixed(6)));
  assert.equal(starts.size, 16);
});

test('진행도는 창 밖에서 0/1로 고정되고 안에서 단조 증가한다', () => {
  const e = HELIUM_EVENT;
  assert.equal(mergeProgress(e, e.at[0] - 0.1), 0);
  assert.equal(mergeProgress(e, e.at[1] + 0.1), 1);
  const mid = (e.at[0] + e.at[1]) / 2;
  assert.ok(mergeProgress(e, mid) > 0 && mergeProgress(e, mid) < 1);
  assert.ok(mergeProgress(e, mid) < mergeProgress(e, mid + 0.01));
});

test('개수는 융합이 넘어가는 순간에 정확히 3:1로 바뀐다', () => {
  for (const e of NUCLEON_EVENTS) {
    const flip = e.at[0] + (e.at[1] - e.at[0]) * takeoverRaw();
    const before = stateAt(flip - 1e-6);
    const after = stateAt(flip + 1e-6);
    assert.equal(before.quarks - after.quarks, 3, `${e.id}: 쿼크 3개 소비`);
    assert.equal((after.protons + after.neutrons) - (before.protons + before.neutrons), 1);
  }
});

// 쿼크 수 보존: 무엇으로 뭉쳐 있든 쿼크 48개어치여야 한다.
// 개수를 세는 규칙을 바꾸다가 입자를 흘리면 여기서 잡힌다.
test('모든 t에서 쿼크 48개어치가 보존된다', () => {
  for (let i = 0; i <= 2000; i++) {
    const t = i / 2000;
    const s = stateAt(t);
    const total = s.quarks + 3 * (s.protons + s.neutrons + s.freeProtons) + 12 * s.helium;
    assert.equal(total, 48, `t=${t.toFixed(4)}에서 ${total}개어치`);
  }
});

test('입자가 하나도 없는 순간은 없다 (유령 상태)', () => {
  for (let i = 0; i <= 2000; i++) {
    const t = i / 2000;
    const s = stateAt(t);
    const visible = s.quarks + s.protons + s.neutrons + s.freeProtons + s.helium;
    assert.ok(visible > 0, `t=${t.toFixed(4)}에서 무대가 텅 빔`);
  }
});

test('국면은 스케줄에서 유도된다 — 헬륨이 있으면 반드시 국면 3', () => {
  for (let i = 0; i <= 2000; i++) {
    const t = i / 2000;
    const s = stateAt(t);
    assert.equal(s.helium > 0, s.phase === 3, `t=${t.toFixed(4)}: 헬륨과 국면이 어긋남`);
    if (s.phase === 2) assert.equal(s.quarks, 0, `t=${t.toFixed(4)}: 국면 2인데 쿼크가 남음`);
    if (s.phase === 1) assert.ok(s.quarks > 0, `t=${t.toFixed(4)}: 국면 1인데 쿼크가 없음`);
  }
});

test('국면은 뒤로 가지 않는다', () => {
  let prev = 1;
  for (let i = 0; i <= 2000; i++) {
    const p = stateAt(i / 2000).phase;
    assert.ok(p >= prev, `t=${i / 2000}에서 국면 ${prev} → ${p}`);
    prev = p;
  }
});

test('섬광은 융합 완료 순간에 정점을 찍는다', () => {
  assert.ok(Math.abs(flashAt(1) - 1) < 1e-9);
  assert.ok(flashAt(0.5) < 0.01);
  assert.ok(flashAt(1.5) < 0.01);
  assert.ok(Math.abs(flashAt(0.9) - flashAt(1.1)) < 1e-9, '되감기에도 대칭');
});
