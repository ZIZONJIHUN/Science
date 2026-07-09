import {
  stateAt, ratios, cosmicTimeLabel,
  temperatureAt, temperatureNorm, formatTemperature, scientificTemperature,
} from './physics.js';
import { createStage, temperatureTextColor } from './stage.js';
import { createChart } from './chart.js';
import { captionAt } from './captions.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stage = createStage(document.getElementById('stage'), { reduceMotion });
const chart = createChart(document.getElementById('chart'));
const slider = document.getElementById('time');
const playBtn = document.getElementById('play');
const phaseNameEl = document.getElementById('phase-name');
const phaseDescEl = document.getElementById('phase-desc');
const countsEl = document.getElementById('counts');
const countRatioEl = document.getElementById('count-ratio');
const massRatioEl = document.getElementById('mass-ratio');
const hePercentEl = document.getElementById('he-percent');
const timeLabelEl = document.getElementById('time-label');
const tempLabelEl = document.getElementById('temp-label');
const tempSciEl = document.getElementById('temp-sci');
const tempCoolEl = document.getElementById('temp-cool');
const captionEl = document.getElementById('caption');
const speedBtns = [...document.querySelectorAll('.speed-btn')];

// 1× 기준. 자막을 눈으로 따라 읽을 수 있는 속도로 잡았다. 0.5×면 48초, 2×면 12초.
const PLAY_SECONDS = 24;

const PHASE_DESC = {
  1: '쿼크가 자유롭게 떠다닙니다. 우주가 너무 뜨거워 아직 뭉치지 못해요.',
  2: '쿼크 3개가 뭉쳐 양성자·중성자(핵자)가 되었습니다.',
  3: '양성자 2 + 중성자 2가 결합해 헬륨 핵이 만들어졌어요! 남은 것은 수소.',
};

function countsLabel(s) {
  if (s.phase === 1) {
    const nucleons = s.protons + s.neutrons;
    return nucleons > 0 ? `쿼크 ${s.quarks}개 · 핵자 ${nucleons}개` : `쿼크 ${s.quarks}개`;
  }
  if (s.phase === 2) return `양성자 ${s.protons} · 중성자 ${s.neutrons}`;
  return `수소핵 ${s.freeProtons} · 헬륨핵 ${s.helium}`;
}

// aria-live 영역을 매 프레임 갱신하면 스크린 리더가 60번/초로 읽는다. 바뀔 때만 쓴다.
function setText(el, value) {
  if (el.textContent !== value) el.textContent = value;
}

function updateReadouts(t) {
  const s = stateAt(t);
  setText(phaseNameEl, `국면 ${s.phase} · ${s.phaseName}`);
  setText(phaseDescEl, PHASE_DESC[s.phase]);
  setText(countsEl, countsLabel(s));
  setText(timeLabelEl, cosmicTimeLabel(t));

  const k = temperatureAt(t);
  const norm = temperatureNorm(t);
  setText(tempLabelEl, formatTemperature(k));
  setText(tempSciEl, scientificTemperature(k));
  tempCoolEl.style.transform = `scaleX(${1 - norm})`;
  const [r, g, b] = temperatureTextColor(norm);
  tempLabelEl.style.color = `rgb(${r},${g},${b})`;
  tempLabelEl.style.textShadow = `0 0 16px rgba(${r},${g},${b},0.45)`;

  // 글자는 경계에서만 바뀌고, 그 순간 투명도는 0이라 갈아끼우는 게 보이지 않는다
  const caption = captionAt(t);
  setText(captionEl, caption.text);
  captionEl.style.opacity = String(caption.opacity);

  const ratio = ratios(s);
  const hasHe = ratio.helium > 0;
  setText(countRatioEl, hasHe ? ratio.countRatio : '—');
  setText(massRatioEl, hasHe ? ratio.massRatio : '—');
  setText(hePercentEl, hasHe ? `${ratio.heliumMassPercent}%` : '—');
  chart.render(ratio);
}

let t = Number(slider.value) / 100;
let playing = false;
let speed = 1;
let lastFrame = performance.now();
let dirty = true;   // 모션 최소화 모드에선 바뀔 때만 다시 그린다

function setPlaying(on) {
  playing = on;
  playBtn.textContent = on ? '⏸ 일시정지' : '▶ 재생';
  playBtn.setAttribute('aria-pressed', String(on));
}

function setSpeed(next) {
  speed = next;
  for (const btn of speedBtns) {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.speed) === speed));
  }
}

function tick(now) {
  const dt = (now - lastFrame) / 1000;
  lastFrame = now;

  if (playing) {
    // 프레임 수가 아니라 흐른 시간으로 진행한다. 120Hz 모니터에서도 24초가 24초다.
    t = Math.min(1, t + (dt * speed) / PLAY_SECONDS);
    slider.value = String(t * 100);
    if (t >= 1) setPlaying(false);
    updateReadouts(t);
  }

  if (playing || !reduceMotion || dirty) {
    stage.frame(dt, t);
    dirty = false;
  }
  requestAnimationFrame(tick);
}

slider.addEventListener('input', () => {
  if (playing) setPlaying(false);   // 손으로 잡으면 재생을 멈춘다
  t = Number(slider.value) / 100;
  dirty = true;
  updateReadouts(t);
});

// 속도는 dt에 곱해질 뿐이라 재생 중에 바꿔도 t가 튀지 않는다
for (const btn of speedBtns) {
  btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed)));
}

playBtn.addEventListener('click', () => {
  if (t >= 1) { t = 0; slider.value = '0'; updateReadouts(t); }
  setPlaying(!playing);
  lastFrame = performance.now();   // 일시정지 동안 쌓인 시간을 건너뛴다
});

window.addEventListener('resize', () => {
  stage.resize(); chart.resize(); dirty = true; updateReadouts(t);
});

stage.resize();
chart.resize();
updateReadouts(t);
requestAnimationFrame(tick);
