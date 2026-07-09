import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBodies, RADIUS } from './bodies.js';
import { NUCLEON_EVENTS, HELIUM_EVENT } from './physics.js';

const W = 800, H = 500;

// 매번 같은 우주를 만든다 (mulberry32). 랜덤 배치 때문에 테스트가 흔들리면 안 된다.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function stage(opts = {}) {
  const b = createBodies({ random: seeded(42), ...opts });
  b.resize(W, H);
  return b;
}

// dt=0이면 표류가 멈추므로, 남는 변화는 오직 t가 만든 것이다.
const still = (b, t) => b.frame(0, t);

test('폭발: t=0에는 모든 입자가 중심의 한 점에 있다', () => {
  const { items, bang } = still(stage(), 0);
  assert.ok(items.length > 0);
  for (const p of items) {
    assert.ok(Math.abs(p.x - W / 2) < 1e-6, `x=${p.x}`);
    assert.ok(Math.abs(p.y - H / 2) < 1e-6, `y=${p.y}`);
  }
  assert.equal(bang, 1);
});

test('폭발: 입자들이 퍼져 나간다', () => {
  const b = stage();
  const spread = (t) => {
    const { items } = still(b, t);
    return Math.max(...items.map((p) => Math.hypot(p.x - W / 2, p.y - H / 2)));
  };
  assert.ok(spread(0) < 1);
  assert.ok(spread(0.02) > spread(0.005));
  assert.ok(spread(0.06) > spread(0.02));
});

test('폭발이 끝나면 섬광도 꺼진다', () => {
  const b = stage();
  assert.ok(still(b, 0.06).bang < 0.01);
});

// 한 스텝에 각 입자가 얼마나 움직이는지, 투명도가 얼마나 변하는지의 최댓값.
// 입자를 id로 짝지으므로 "누가 어디로 갔는지"가 정확하다.
function worstDelta(b, step) {
  let move = 0, fade = 0;
  for (let t = 0; t + step <= 1; t += step) {
    const a = new Map(still(b, t).items.map((p) => [p.id, p]));
    for (const q of still(b, t + step).items) {
      const p = a.get(q.id);
      if (!p) { fade = Math.max(fade, q.alpha); continue; }  // 새로 나타난 입자는 투명도로 본다
      move = Math.max(move, Math.hypot(p.x - q.x, p.y - q.y));
      fade = Math.max(fade, Math.abs(p.alpha - q.alpha));
    }
  }
  return { move, fade };
}

// 끊김 = 불연속. 불연속이면 스텝을 줄여도 도약이 그대로 남는다.
// 연속이면 도약이 스텝에 비례해 줄어든다. 그걸 직접 확인한다.
test('연속성: 스텝을 1/8로 줄이면 최대 이동거리도 그만큼 줄어든다', () => {
  const b = stage();
  const coarse = worstDelta(b, 0.004);
  const fine = worstDelta(b, 0.0005);
  assert.ok(fine.move < coarse.move * 0.3,
    `불연속 의심: ${coarse.move.toFixed(1)}px → ${fine.move.toFixed(1)}px (1/8 스텝인데 거의 안 줄어듦)`);
  assert.ok(fine.fade < coarse.fade * 0.4,
    `투명도가 계단식: ${coarse.fade.toFixed(3)} → ${fine.fade.toFixed(3)}`);
});

// 재생 중 한 프레임에 입자가 얼마나 튀는지. 2배속이면 당연히 2배 움직이므로
// 속도마다 따로 본다. app.js: PLAY_SECONDS = 24초, 속도 0.5×/1×/2×.
const DIAGONAL = Math.hypot(W, H);
const frameStepAt = (playSeconds) => 1 / (playSeconds * 60);

test('1× 재생 중 한 프레임 이동이 무대 대각선의 2% 미만이다', () => {
  const { move, fade } = worstDelta(stage(), frameStepAt(24));
  assert.ok(move < DIAGONAL * 0.02, `한 프레임에 ${move.toFixed(1)}px 이동`);
  assert.ok(fade < 0.07, `한 프레임에 투명도가 ${fade.toFixed(3)} 변함`);
});

test('2× 재생에서도 입자가 순간이동하지 않는다', () => {
  const { move, fade } = worstDelta(stage(), frameStepAt(12));
  assert.ok(move < DIAGONAL * 0.04, `한 프레임에 ${move.toFixed(1)}px 이동`);
  assert.ok(fade < 0.14, `한 프레임에 투명도가 ${fade.toFixed(3)} 변함`);
});

test('융합: 한 삼중항의 쿼크 3개가 서로에게 수렴한다', () => {
  const b = stage();
  const e = NUCLEON_EVENTS[0];
  // 이 이벤트에 속한 쿼크만 본다 — 남의 쿼크가 우연히 가까운 건 상관없다
  const triple = (t) => {
    const { items } = still(b, t);
    return e.sources.map((id) => items.find((p) => p.id === id));
  };
  const spread = (arr) => {
    let m = 0;
    for (let i = 0; i < arr.length; i++)
      for (let j = i + 1; j < arr.length; j++)
        m = Math.max(m, Math.hypot(arr[i].x - arr[j].x, arr[i].y - arr[j].y));
    return m;
  };
  const at = (frac) => spread(triple(e.at[0] + (e.at[1] - e.at[0]) * frac));
  // 시작 간격은 무작위 배치에 달렸으니 절대 픽셀이 아니라 줄어든 비율로 본다
  assert.ok(at(0.5) < at(0) * 0.6, '융합 중반에는 절반 이하로 좁혀져야 한다');
  assert.ok(at(0.9) < at(0) * 0.05, `융합 직전에 ${(at(0.9) / at(0) * 100).toFixed(1)}%만 좁혀짐`);
});

test('융합 완료 후 원본은 사라지고 생성물만 남는다', () => {
  const b = stage();
  const after = still(b, 0.4);   // 모든 핵자 융합 완료, 헬륨은 아직
  const types = after.items.map((p) => p.type);
  assert.equal(types.filter((x) => x === 'quark').length, 0);
  assert.equal(types.filter((x) => x === 'proton').length, 14);
  assert.equal(types.filter((x) => x === 'neutron').length, 2);
  assert.equal(types.filter((x) => x === 'helium').length, 0);
});

test('헬륨 완성 후에는 수소핵 12개와 헬륨 1개만 보인다', () => {
  const { items } = still(stage(), 1);
  const types = items.map((p) => p.type);
  assert.equal(types.filter((x) => x === 'proton').length, 12);
  assert.equal(types.filter((x) => x === 'neutron').length, 0);
  assert.equal(types.filter((x) => x === 'helium').length, 1);
  const he = items.find((p) => p.type === 'helium');
  assert.ok(Math.abs(he.radius - RADIUS.helium) < 0.01, '헬륨은 제 크기로 자란다');
});

test('되감기: 같은 t는 같은 그림을 준다 (스크러빙이 양방향)', () => {
  const b = stage();
  still(b, 0.9);           // 앞으로 갔다가
  const back = still(b, 0.62);
  const direct = still(b, 0.62);
  assert.equal(back.items.length, direct.items.length);
  for (let i = 0; i < back.items.length; i++) {
    assert.ok(Math.abs(back.items[i].alpha - direct.items[i].alpha) < 1e-9);
  }
});

test('섬광은 융합이 끝나는 순간에만 뜬다', () => {
  const b = stage();
  const at = (t) => still(b, t).flashes;
  assert.equal(at(0.45).length, 0, '융합 사이 잠잠한 구간');
  const peak = at(HELIUM_EVENT.at[1]);
  assert.equal(peak.length, 1);
  assert.equal(peak[0].type, 'helium');
  assert.ok(peak[0].strength > 0.99);
});

test('온도가 높을수록 입자가 빨리 움직인다', () => {
  const travel = (t) => {
    const b = stage();
    const a = b.frame(0, t).items.map((p) => [p.x, p.y]);
    const c = b.frame(1 / 60, t).items.map((p) => [p.x, p.y]);
    return a.reduce((sum, [x, y], i) => sum + Math.hypot(x - c[i][0], y - c[i][1]), 0) / a.length;
  };
  assert.ok(travel(0.1) > travel(0.9) * 2, '초기 우주가 훨씬 격렬해야 한다');
});

test('모션 최소화: 표류도 폭발도 없지만 입자는 여전히 보인다', () => {
  const b = stage({ reduceMotion: true });
  const a = b.frame(1 / 60, 0.2);
  const c = b.frame(1 / 60, 0.2);
  assert.equal(a.bang, 0);
  assert.deepEqual(a.items.map((p) => p.x), c.items.map((p) => p.x), '표류 없음');
  assert.ok(a.items.length > 0);
  assert.ok(a.items.every((p) => Math.abs(p.x - W / 2) > 1e-6 || Math.abs(p.y - H / 2) > 1e-6), '중심에 뭉쳐있지 않음');
});
