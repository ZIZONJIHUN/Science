import { stateAt, ratios, cosmicTimeLabel } from './physics.js';
import { createStage } from './stage.js';
import { createChart } from './chart.js';

const stage = createStage(document.getElementById('stage'));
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

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PHASE_DESC = {
  1: '쿼크가 자유롭게 떠다닙니다. 우주가 너무 뜨거워 아직 뭉치지 못해요.',
  2: '쿼크 3개가 뭉쳐 양성자·중성자(핵자)가 되었습니다.',
  3: '양성자 2 + 중성자 2가 결합해 헬륨 핵이 만들어졌어요! 남은 것은 수소.',
};

function countsFor(state) {
  return {
    quark: state.quarks,
    proton: state.protons + state.freeProtons,
    neutron: state.neutrons,
    helium: state.helium,
  };
}

function countsLabel(s) {
  if (s.phase === 1) return `쿼크 ${s.quarks}개`;
  if (s.phase === 2) return `양성자 ${s.protons} · 중성자 ${s.neutrons}`;
  return `수소핵 ${s.freeProtons} · 헬륨핵 ${s.helium}`;
}

let lastPhase = -1;

function update() {
  const t = Number(slider.value) / 100;
  const s = stateAt(t);
  if (s.phase !== lastPhase) {
    lastPhase = s.phase;
    stage.setParticles(countsFor(s));
    phaseNameEl.textContent = `국면 ${s.phase} · ${s.phaseName}`;
    phaseDescEl.textContent = PHASE_DESC[s.phase];
  }
  countsEl.textContent = countsLabel(s);
  timeLabelEl.textContent = cosmicTimeLabel(t);
  const r = ratios(s);
  countRatioEl.textContent = r.helium > 0 ? r.countRatio : '—';
  massRatioEl.textContent = r.helium > 0 ? r.massRatio : '—';
  hePercentEl.textContent = r.helium > 0 ? `${r.heliumMassPercent}%` : '—';
  chart.render(r);
  // 애니메이션이 켜진 경우 rAF 루프(tick)가 매 프레임 렌더하므로, 여기선 정지 모드에서만 렌더
  if (reduce) stage.render();
}

slider.addEventListener('input', update);

// 재생 루프
let playing = false;
function tick() {
  if (playing) {
    let v = Number(slider.value) + 0.4;
    if (v >= 100) { v = 100; playing = false; playBtn.textContent = '▶ 재생'; }
    slider.value = v;
    update();
  }
  if (!reduce) stage.frame();
  requestAnimationFrame(tick);
}

playBtn.addEventListener('click', () => {
  if (Number(slider.value) >= 100) { slider.value = 0; }
  playing = !playing;
  playBtn.textContent = playing ? '⏸ 일시정지' : '▶ 재생';
});

window.addEventListener('resize', () => { stage.resize(); chart.resize(); update(); });

stage.resize();
chart.resize();
update();
requestAnimationFrame(tick);
