import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseAt, stateAt, ratios, cosmicTimeLabel } from './physics.js';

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
