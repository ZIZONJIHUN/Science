// 다큐멘터리 자막 — 순수 데이터. DOM도 Canvas도 모른다.
//
// 투명도까지 t의 함수로 계산한다. 타이머를 쓰면 슬라이더를 되감을 때
// 자막만 제 갈 길을 가버린다. 경계에서 투명도가 0이 되므로, 글자가 바뀌는
// 순간은 언제나 화면에서 자막이 사라져 있는 순간이다.

import { smoothstep } from './physics.js';

const FADE = 0.014;   // 페이드 구간의 t 폭 (1× 재생 기준 약 0.34초)

// 구간은 융합 스케줄의 경계(0.20, 1/3, 0.56, 2/3)에 맞춰 끊었다.
export const CAPTIONS = [
  {
    at: [0, 0.06],
    text: '모든 것이 한 점에서 시작됩니다. 공간도, 시간도, 지금 이 순간부터입니다.',
  },
  {
    at: [0.06, 0.20],
    text: '태어난 지 백만분의 1초. 수조 도의 열기 속에서 쿼크는 무엇에도 묶이지 못한 채 홀로 떠다닙니다.',
  },
  {
    at: [0.20, 1 / 3],
    text: '우주가 식어갑니다. 쿼크는 더 이상 서로를 놓지 못하고, 셋씩 붙잡혀 갇히기 시작합니다.',
  },
  {
    at: [1 / 3, 0.45],
    text: '십만분의 1초 만에 쿼크는 모두 사라졌습니다. 남은 것은 양성자 열넷과 중성자 둘 — 일곱 대 하나의 비율입니다.',
  },
  {
    at: [0.45, 0.56],
    text: '중성자는 홀로 두면 10분 만에 절반이 붕괴합니다. 양성자와 만나 붙어도, 감마선이 곧바로 둘을 갈라놓습니다.',
  },
  {
    at: [0.56, 2 / 3],
    text: '빅뱅 후 100초. 온도가 10억 도까지 떨어지자 마침내 결합이 버팁니다. 양성자 둘과 중성자 둘이 헬륨 핵이 됩니다.',
  },
  {
    at: [2 / 3, 0.86],
    text: '그리고 멈춥니다. 우주는 이미 너무 묽고 너무 차가워, 이보다 무거운 원소는 만들어지지 못합니다.',
  },
  {
    at: [0.86, 1],
    text: '3분. 수소 열둘에 헬륨 하나, 질량으로는 3 대 1. 지금 우리가 올려다보는 우주의 조성이 여기서 정해졌습니다.',
  },
];

const LAST = CAPTIONS.length - 1;

/**
 * 시간 t의 자막과 그 투명도.
 * @returns {{index: number, text: string, opacity: number}}
 */
export function captionAt(t) {
  const index = CAPTIONS.findIndex(({ at }, i) =>
    t >= at[0] && (t < at[1] || (i === LAST && t <= at[1])));
  if (index === -1) return { index: -1, text: '', opacity: 0 };

  const [a, b] = CAPTIONS[index].at;
  const fadeIn = smoothstep((t - a) / FADE);
  // 마지막 자막은 페이드아웃하지 않는다 — 끝에 도달했을 때 결론이 남아 있어야 한다
  const fadeOut = index === LAST ? 1 : smoothstep((b - t) / FADE);
  return { index, text: CAPTIONS[index].text, opacity: Math.min(fadeIn, fadeOut) };
}
