import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTIONS, captionAt } from './captions.js';
import { NUCLEON_EVENTS, HELIUM_EVENT } from './physics.js';

test('타임라인이 0부터 1까지 빈틈도 겹침도 없이 덮는다', () => {
  assert.equal(CAPTIONS[0].at[0], 0);
  assert.equal(CAPTIONS[CAPTIONS.length - 1].at[1], 1);
  for (let i = 1; i < CAPTIONS.length; i++) {
    assert.equal(CAPTIONS[i].at[0], CAPTIONS[i - 1].at[1], `${i - 1}번과 ${i}번 사이가 어긋남`);
  }
});

test('모든 t에 자막이 하나씩 있다', () => {
  for (let i = 0; i <= 1000; i++) {
    const { index, text } = captionAt(i / 1000);
    assert.notEqual(index, -1, `t=${i / 1000}에 자막 없음`);
    assert.ok(text.length > 0);
  }
});

test('자막이 국면 전환과 융합 순간에 맞춰 끊긴다', () => {
  const edges = CAPTIONS.map((c) => c.at[0]);
  const firstFusion = Math.min(...NUCLEON_EVENTS.map((e) => e.at[0]));
  assert.ok(edges.includes(firstFusion), '쿼크 감금이 시작될 때 자막이 바뀌어야 한다');
  assert.ok(edges.includes(1 / 3), '핵자기 시작');
  assert.ok(edges.includes(HELIUM_EVENT.at[0]), '헬륨 융합 시작');
  assert.ok(edges.includes(2 / 3), '핵융합기 시작');
});

test('글자가 바뀌는 순간에는 자막이 보이지 않는다 (깜빡임 없음)', () => {
  for (let i = 1; i < CAPTIONS.length; i++) {
    const edge = CAPTIONS[i].at[0];
    assert.ok(captionAt(edge - 1e-6).opacity < 0.02, `${i - 1}번이 안 사라짐`);
    assert.ok(captionAt(edge).opacity < 0.02, `${i}번이 갑자기 나타남`);
  }
});

test('자막은 구간 한가운데서 완전히 보인다', () => {
  for (const c of CAPTIONS) {
    const mid = (c.at[0] + c.at[1]) / 2;
    assert.ok(captionAt(mid).opacity > 0.99, `"${c.text.slice(0, 12)}…"가 안 보임`);
  }
});

test('마지막 자막은 t=1에서 사라지지 않는다', () => {
  const end = captionAt(1);
  assert.equal(end.index, CAPTIONS.length - 1);
  assert.equal(end.opacity, 1);
  assert.ok(end.text.includes('3 대 1'));
});

test('투명도는 스크러빙 방향과 무관하다 (t의 함수)', () => {
  for (const t of [0.03, 0.21, 0.34, 0.57, 0.9]) {
    assert.equal(captionAt(t).opacity, captionAt(t).opacity);
    assert.equal(captionAt(t).index, captionAt(t).index);
  }
  // 페이드는 단조롭다: 구간 시작에서 멀어질수록 진해진다
  const a = CAPTIONS[2].at[0];
  assert.ok(captionAt(a + 0.002).opacity < captionAt(a + 0.008).opacity);
});

test('자막은 짧다 (한 화면에 두 줄 남짓)', () => {
  for (const c of CAPTIONS) {
    assert.ok(c.text.length <= 70, `${c.text.length}자: "${c.text}"`);
  }
});
