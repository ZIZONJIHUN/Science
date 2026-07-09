// 입자 안무 — 각 입자가 "지금 어디에, 얼마나 진하게" 있는지 계산한다. 그리기는 모른다.
//
// 두 가지 움직임이 겹친다:
//   1) 표류(drift) — 실제 흐른 시간(dt)에 따라 계속. 온도가 높을수록 격렬하다.
//   2) 융합(merge)·폭발(bang) — 오직 슬라이더 t의 함수.
// 2가 t만의 함수라서, 재생이든 스크러빙이든 같은 그림이 나오고 뒤로 감으면 헬륨이 되감긴다.

import {
  MERGE_EVENTS, mergeProgress, rawProgress, flashAt, temperatureNorm,
  QUARK_COUNT, PROTON_COUNT, NEUTRON_COUNT, smoothstep,
} from './physics.js';

export const RADIUS = { quark: 3, proton: 7, neutron: 7, helium: 12 };

const BANG_END = 0.06;         // 슬라이더의 첫 6%가 폭발 구간
const SPEED_HOT = 3.2;         // t=0의 표류 속도 배수
const SPEED_COLD = 0.35;       // t=1의 표류 속도 배수
// 참고: 진짜 열속도는 v ∝ √T 라서 이 시뮬레이션 구간에서 약 115배 차이가 난다.
// 화면에 담을 수 없으므로 log T에 선형으로 압축했다. 경향은 같고 배율만 다르다.

const lerp = (a, b, u) => a + (b - a) * u;
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);

function makeBody(id, type) {
  return { id, type, x: 0, y: 0, vx: 0, vy: 0 };
}

function buildBodies() {
  const list = [];
  for (let i = 0; i < QUARK_COUNT; i++) list.push(makeBody(`q${i}`, 'quark'));
  for (let i = 0; i < PROTON_COUNT; i++) list.push(makeBody(`p${i}`, 'proton'));
  for (let i = 0; i < NEUTRON_COUNT; i++) list.push(makeBody(`n${i}`, 'neutron'));
  list.push(makeBody('he0', 'helium'));
  return list;
}

// random을 주입할 수 있게 열어둔다 — 테스트가 같은 우주를 두 번 만들 수 있어야 한다.
export function createBodies({ reduceMotion = false, random = Math.random } = {}) {
  const bodies = buildBodies();
  const byId = new Map(bodies.map((b) => [b.id, b]));

  // 어떤 이벤트가 이 입자를 만들고(producedBy), 어떤 이벤트가 삼키는가(consumedBy)
  const producedBy = new Map();
  const consumedBy = new Map();
  for (const e of MERGE_EVENTS) {
    producedBy.set(e.product, e);
    for (const s of e.sources) consumedBy.set(s, e);
  }

  let W = 0, H = 0;

  function scatter() {
    for (const b of bodies) {
      b.x = random() * Math.max(1, W);
      b.y = random() * Math.max(1, H);
      const a = random() * Math.PI * 2;
      b.vx = Math.cos(a) * 0.35;
      b.vy = Math.sin(a) * 0.35;
    }
  }

  function resize(w, h) {
    const first = W === 0;
    W = w; H = h;
    if (first) scatter();
    else for (const b of bodies) { // 창 크기가 줄어도 밖으로 새지 않게
      b.x = Math.min(b.x, W); b.y = Math.min(b.y, H);
    }
  }

  // 표류: dt(초)만큼 온도에 비례하는 속도로 이동, 벽에서 반사
  function drift(dt, t) {
    if (reduceMotion) return;
    const speed = lerp(SPEED_COLD, SPEED_HOT, temperatureNorm(t));
    const k = Math.min(dt, 0.05) * 60 * speed; // 탭 전환 후 큰 dt로 순간이동하지 않게
    for (const b of bodies) {
      b.x += b.vx * k;
      b.y += b.vy * k;
      const r = RADIUS[b.type];
      if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); }
      if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx); }
      if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy); }
      if (b.y > H - r) { b.y = H - r; b.vy = -Math.abs(b.vy); }
    }
  }

  // 이 입자를 지금 그려야 하는가, 어디에, 얼마나 크고 진하게
  function resolve(body, t) {
    const spawn = producedBy.get(body.id);
    const eat = consumedBy.get(body.id);

    let alpha = 1;
    let scale = 1;
    let x = body.x, y = body.y;

    if (spawn) {
      const u = mergeProgress(spawn, t);
      alpha *= smoothstep((u - 0.65) / 0.35);   // 원본이 아직 보일 때 겹쳐서 떠오른다
      scale = lerp(0.35, 1, smoothstep((u - 0.55) / 0.45));
    }

    if (eat) {
      const u = mergeProgress(eat, t);
      alpha *= 1 - smoothstep((u - 0.80) / 0.20);
      scale *= 1 - 0.35 * u;
      if (!reduceMotion) {
        // 생성물의 표류 위치로 끌려간다 — 도착점이 살아 움직이므로 튀지 않는다
        const target = byId.get(eat.product);
        x = lerp(x, target.x, u);
        y = lerp(y, target.y, u);
      }
    }

    return { alpha, scale, x, y };
  }

  // 폭발: 모든 것이 한 점에서 시작해 제자리로 퍼진다.
  // 중심 방향 축소는 아핀 변환이라 융합 lerp와 순서를 바꿔도 결과가 같다.
  function bangProgress(t) {
    if (reduceMotion) return 1;
    return easeOutCubic(Math.min(1, t / BANG_END));
  }

  /**
   * 한 프레임의 그리기 목록.
   * @returns {{items: Array, flashes: Array, bang: number, tempNorm: number}}
   */
  function frame(dt, t) {
    drift(dt, t);

    const e = bangProgress(t);
    const cx = W / 2, cy = H / 2;
    const toWorld = (x, y) => [lerp(cx, x, e), lerp(cy, y, e)];

    const items = [];
    for (const b of bodies) {
      const r = resolve(b, t);
      if (r.alpha <= 0.01) continue;
      const [x, y] = toWorld(r.x, r.y);
      items.push({ id: b.id, type: b.type, x, y, radius: RADIUS[b.type] * r.scale, alpha: r.alpha });
    }
    // 큰 입자가 뒤에 깔리도록 (헬륨 위에 쿼크가 덮이지 않게)
    items.sort((a, b) => b.radius - a.radius);

    const flashes = [];
    for (const ev of MERGE_EVENTS) {
      // rawProgress여야 융합이 끝난 뒤 섬광이 꺼진다 (mergeProgress는 1에 고정된다)
      const f = flashAt(rawProgress(ev, t));
      if (f < 0.02) continue;
      const p = byId.get(ev.product);
      const [x, y] = toWorld(p.x, p.y);
      flashes.push({ x, y, strength: f, radius: RADIUS[ev.productType] * 4, type: ev.productType });
    }

    return { items, flashes, bang: 1 - e, tempNorm: temperatureNorm(t) };
  }

  return { resize, frame };
}
