# 빅뱅 3분 시뮬레이터 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 고1 학생이 시간 슬라이더로 빅뱅 3국면(쿼크→핵자→핵융합)을 돌려 헬륨 핵 형성을 입자 애니메이션으로 보고, 수소:헬륨 개수비 12:1·질량비 3:1을 실시간 차트로 확인하는, 빌드 없는 딥 스페이스+오로라 반응형 정적 웹앱을 만든다.

**Architecture:** 물리 계산은 `js/physics.js`(순수 함수, 단위 테스트), 입자 무대는 `js/stage.js`(Canvas), 막대 차트는 `js/chart.js`(Canvas), 슬라이더·재생 루프·연결은 `js/app.js`, 효과는 `js/effects.js`로 분리. 빌드 없이 GitHub Pages에 배포한다.

**Tech Stack:** HTML5, CSS3(딥 스페이스+오로라, 모바일 우선), Vanilla JS(ES Modules), Canvas 2D, `requestAnimationFrame`, Node.js 내장 테스트(`node --test`), GitHub Pages.

> 참고 설계 문서: `docs/superpowers/specs/2026-07-04-bigbang-sim-design.md`

---

## File Structure

| 파일 | 책임 |
|------|------|
| `package.json` | `"type": "module"` + `test` 스크립트 |
| `index.html` | 인트로/시뮬레이터/대시보드/결론 마크업 |
| `styles.css` | 딥 스페이스 + 오로라 반응형 |
| `js/physics.js` | 순수 물리: `phaseAt(t)`, `stateAt(t)`, `ratios(state)` |
| `js/physics.test.mjs` | physics 단위 테스트 |
| `js/stage.js` | Canvas 입자 무대: `createStage(canvas)` → `{resize, setParticles, frame, render}` |
| `js/chart.js` | Canvas 막대 차트: `createChart(canvas)` → `{resize, render}` |
| `js/app.js` | 슬라이더·재생 루프·physics/stage/chart 연결 |
| `js/effects.js` | 인터랙티브 효과(포인터 글로우·스크롤 리빌) |
| `README.md` | 설명 + GitHub Pages 배포 |

**물리 개수 모델(검증 기준):** 쿼크 48 → 양성자 14 + 중성자 2 → (양성자 2+중성자 2 → 헬륨 1) → 수소핵 12 : 헬륨핵 1. 개수비 12:1, 질량비(H=1,He=4) 12:4=3:1, 헬륨 질량 25%.

---

### Task 1: 프로젝트 스캐폴드

**Files:**
- Create: `package.json`
- Create: `.gitignore`

- [ ] **Step 1: package.json 작성**

```json
{
  "name": "bigbang-sim",
  "version": "1.0.0",
  "description": "빅뱅 3분 시뮬레이터 (통합과학1 · 핵합성 · AI 연계)",
  "type": "module",
  "private": true,
  "scripts": {
    "test": "node --test js/*.test.mjs"
  }
}
```

- [ ] **Step 2: .gitignore 작성**

```gitignore
node_modules/
.DS_Store
Thumbs.db
```

- [ ] **Step 3: 커밋**

```bash
git add package.json .gitignore
git commit -m "chore: 프로젝트 스캐폴드"
```

---

### Task 2: 물리 모델 (`physics.js`) — TDD

**Files:**
- Test: `js/physics.test.mjs`
- Create: `js/physics.js`

- [ ] **Step 1: 실패하는 테스트 작성** — `js/physics.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseAt, stateAt, ratios } from './physics.js';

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
```

- [ ] **Step 2: 테스트 실행 → 실패 확인**

Run: `node --test js/physics.test.mjs`
Expected: FAIL — `Cannot find module './physics.js'`.

- [ ] **Step 3: 구현 작성** — `js/physics.js`:

```js
// 순수 물리 모델 — DOM/Canvas를 모른다. t는 0~1.
// 쿼크 48 → 양성자 14 + 중성자 2 → (양성자2+중성자2 → 헬륨1) → 수소핵 12 : 헬륨핵 1

// 시간 t의 국면 (1: 쿼크기, 2: 핵자기, 3: 핵융합기)
export function phaseAt(t) {
  if (t < 1 / 3) return 1;
  if (t < 2 / 3) return 2;
  return 3;
}

// 시간 t의 입자 상태
export function stateAt(t) {
  const phase = phaseAt(t);
  if (phase === 1) {
    return { phase, phaseName: '쿼크기', quarks: 48, protons: 0, neutrons: 0, helium: 0, freeProtons: 0 };
  }
  if (phase === 2) {
    return { phase, phaseName: '핵자기', quarks: 0, protons: 14, neutrons: 2, helium: 0, freeProtons: 0 };
  }
  return { phase, phaseName: '핵융합기', quarks: 0, protons: 0, neutrons: 0, helium: 1, freeProtons: 12 };
}

// 상태의 수소:헬륨 비율 (개수·질량)
export function ratios(state) {
  const hydrogen = state.freeProtons > 0 ? state.freeProtons : state.protons;
  const helium = state.helium;
  const hMass = hydrogen * 1;
  const heMass = helium * 4;
  const totalMass = hMass + heMass;
  const heliumMassPercent = totalMass > 0 ? Math.round((heMass / totalMass) * 100) : 0;
  return {
    hydrogen,
    helium,
    countRatio: helium > 0 ? `${hydrogen / helium}:1` : `${hydrogen}:0`,
    massRatio: heMass > 0 ? `${hMass / heMass}:1` : `${hMass}:0`,
    heliumMassPercent,
  };
}
```

- [ ] **Step 4: 테스트 실행 → 통과 확인**

Run: `node --test js/physics.test.mjs`
Expected: PASS — 6개 테스트 통과 (`# pass 6`).

- [ ] **Step 5: 커밋**

```bash
git add js/physics.js js/physics.test.mjs
git commit -m "feat: 빅뱅 핵합성 물리 모델 (국면·입자·비율)"
```

---

### Task 3: HTML 골격 + 딥 스페이스+오로라 스타일

**Files:**
- Create: `index.html`
- Create: `styles.css`

- [ ] **Step 1: index.html 작성**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>빅뱅 3분 시뮬레이터 — 수소와 헬륨의 탄생</title>
  <link rel="icon" href="data:," />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="bg" aria-hidden="true"><span class="stars"></span><span class="aurora"></span></div>

  <header class="hero reveal">
    <p class="eyebrow">통합과학 1 · 빅뱅 핵합성 · AI 웹 빌더 탐구</p>
    <h1>우주가 태어나고 3분, 무슨 일이?</h1>
    <p class="lead">빅뱅 직후 <strong>쿼크</strong>가 <strong>양성자·중성자</strong>가 되고,
      이들이 뭉쳐 <strong>헬륨 핵</strong>이 됩니다. 시간을 돌려 수소와 헬륨의 탄생을 지켜보세요.</p>
  </header>

  <main>
    <!-- 시뮬레이터 -->
    <section class="card reveal" id="sim">
      <h2>① 입자 시뮬레이터</h2>
      <div class="stage-wrap"><canvas id="stage" aria-label="빅뱅 입자 무대"></canvas></div>
      <div class="phase-bar">
        <span id="phase-name" class="phase-name">국면 1 · 쿼크기</span>
        <span id="counts" class="counts">쿼크 48개</span>
      </div>
      <p id="phase-desc" class="phase-desc"></p>
      <div class="controls">
        <button id="play" class="btn">▶ 재생</button>
        <label class="time-ctrl"><span>시간</span>
          <input type="range" id="time" min="0" max="100" value="0" step="1" /></label>
      </div>
      <div class="time-ticks"><span>빅뱅</span><span>양성자·중성자</span><span>헬륨 형성</span></div>
    </section>

    <!-- 결과 대시보드 -->
    <section class="card reveal" id="dashboard">
      <h2>② 결과 대시보드 — 수소 : 헬륨</h2>
      <div class="stats">
        <div class="stat"><dt>개수비</dt><dd id="count-ratio">—</dd></div>
        <div class="stat"><dt>질량비</dt><dd id="mass-ratio">—</dd></div>
        <div class="stat"><dt>헬륨 질량</dt><dd id="he-percent">—</dd></div>
      </div>
      <div class="chart-wrap"><canvas id="chart" aria-label="수소 헬륨 비율 차트"></canvas></div>
    </section>

    <!-- 탐구 결론 -->
    <section class="card reveal" id="conclusion">
      <h2>③ 탐구 결론 — 우주의 재료가 정해진 순간</h2>
      <ul class="bullets">
        <li><b>결과:</b> 빅뱅 후 약 3분 만에 수소와 헬륨의 비율이 <b>개수비 12:1, 질량비 3:1</b>(헬륨 약 25%)로 정해졌습니다.</li>
        <li><b>관측과의 일치:</b> 실제 우주의 원소 존재비도 수소 약 75%·헬륨 약 25%(질량)로, 빅뱅 이론의 강력한 증거입니다.</li>
        <li><b>왜 멈췄나:</b> 우주가 팽창·냉각되며 핵융합이 멈춰, 더 무거운 원소는 훗날 별 내부에서 만들어집니다.</li>
        <li><b>AI·시뮬레이션 연계:</b> 이렇게 자연 현상을 수치 모델로 재현하는 <b>컴퓨터 시뮬레이션</b>은 현대 과학·AI 연구의 핵심 도구입니다.</li>
      </ul>
    </section>
  </main>

  <footer class="foot reveal"><p>통합과학 1 · 빅뱅 핵합성 · 고1 세특 탐구 프로젝트</p></footer>

  <script type="module" src="js/app.js"></script>
  <script type="module" src="js/effects.js"></script>
</body>
</html>
```

- [ ] **Step 2: styles.css 작성 (딥 스페이스+오로라, 모바일 우선)**

```css
:root {
  --ink: #eaf0ff;
  --muted: rgba(200, 210, 240, 0.6);
  --brand: #22d3ee;
  --brand2: #a855f7;
  --proton: #ff5d8f;
  --neutron: #5b9dff;
  --helium: #ffd166;
  --glass: rgba(255, 255, 255, 0.05);
  --stroke: rgba(255, 255, 255, 0.14);
  --radius: 20px;
  --shadow: 0 20px 46px rgba(0, 0, 8, 0.6);
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; }

body {
  margin: 0; min-height: 100vh;
  font-family: system-ui, -apple-system, "Segoe UI", "Apple SD Gothic Neo", sans-serif;
  color: var(--ink); line-height: 1.65; overflow-x: hidden;
  background: linear-gradient(180deg, #05060f 0%, #070a1c 50%, #05060f 100%);
}

/* 우주 배경: 별 + 오로라 */
.bg { position: fixed; inset: 0; z-index: -1; overflow: hidden; }
.stars {
  position: absolute; inset: 0; opacity: 0.5;
  background-image:
    radial-gradient(1.4px 1.4px at 20px 30px, #fff, transparent),
    radial-gradient(1.2px 1.2px at 120px 80px, #dbeafe, transparent),
    radial-gradient(1px 1px at 200px 160px, #fff, transparent),
    radial-gradient(1.3px 1.3px at 90px 200px, #e9d5ff, transparent),
    radial-gradient(1px 1px at 260px 60px, #fff, transparent);
  background-size: 300px 300px;
}
.aurora {
  position: absolute; inset: -25% -15%;
  background:
    radial-gradient(60% 40% at 28% 30%, rgba(34, 211, 238, 0.25), transparent 70%),
    radial-gradient(52% 42% at 72% 38%, rgba(168, 85, 247, 0.22), transparent 70%),
    radial-gradient(54% 40% at 50% 72%, rgba(74, 222, 128, 0.16), transparent 70%);
  filter: blur(48px);
  animation: aurora 16s ease-in-out infinite alternate;
}
@keyframes aurora {
  0% { transform: translate(-3%, -2%) scale(1); }
  100% { transform: translate(4%, 3%) scale(1.12); }
}

.hero { padding: clamp(2.5rem, 7vw, 5rem) 1.25rem clamp(1.2rem, 3vw, 2rem); text-align: center; }
.eyebrow {
  display: inline-block; color: var(--brand); font-weight: 700; font-size: 0.8rem; letter-spacing: 0.03em;
  margin: 0 0 0.9rem; padding: 0.4rem 0.9rem; background: var(--glass); border: 1px solid var(--stroke);
  border-radius: 999px; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
}
.hero h1 {
  font-size: clamp(1.7rem, 5.4vw, 3rem); line-height: 1.2; margin: 0 0 1rem; letter-spacing: -0.02em;
  background: linear-gradient(120deg, #ffffff, #a5f3fc 45%, #e9d5ff 100%);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  text-shadow: 0 6px 34px rgba(168, 85, 247, 0.35);
}
.lead { max-width: 44rem; margin: 0 auto; color: var(--muted); font-size: clamp(0.95rem, 2.4vw, 1.08rem); }
.lead strong { color: #cdeeff; font-weight: 700; }

main { max-width: 60rem; margin: 0 auto; padding: 1.25rem; display: grid; gap: 1.5rem; }

.card {
  position: relative; background: var(--glass); border: 1px solid var(--stroke); border-radius: var(--radius);
  padding: clamp(1.2rem, 3vw, 2rem); backdrop-filter: blur(20px) saturate(150%); -webkit-backdrop-filter: blur(20px) saturate(150%);
  box-shadow: var(--shadow), inset 0 1px 0 rgba(255, 255, 255, 0.14); overflow: hidden;
}
.card::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(320px circle at var(--mx, 50%) var(--my, -20%), rgba(34, 211, 238, 0.16), transparent 66%);
  opacity: 0; transition: opacity 0.4s ease;
}
.card:hover::before { opacity: 1; }
.card > * { position: relative; }
.card h2 { margin: 0 0 1rem; font-size: clamp(1.1rem, 2.8vw, 1.4rem); display: flex; align-items: center; gap: 0.5rem; }
.card h2::before { content: ""; width: 0.5rem; height: 1.25rem; border-radius: 999px; background: linear-gradient(180deg, var(--brand), var(--brand2)); box-shadow: 0 0 14px rgba(34, 211, 238, 0.8); }

/* 무대 */
.stage-wrap { width: 100%; aspect-ratio: 16 / 10; border-radius: 14px; overflow: hidden; border: 1px solid var(--stroke); background: radial-gradient(circle at 50% 40%, rgba(30, 20, 60, 0.5), rgba(5, 6, 15, 0.8)); }
#stage { width: 100%; height: 100%; display: block; }
.phase-bar { display: flex; justify-content: space-between; align-items: center; margin: 0.9rem 0 0.3rem; gap: 0.8rem; flex-wrap: wrap; }
.phase-name { font-weight: 800; color: var(--brand); font-size: 1.05rem; }
.counts { color: var(--muted); font-weight: 700; font-size: 0.9rem; }
.phase-desc { margin: 0.2rem 0 1rem; color: #d7e3fb; min-height: 2.6em; }

.controls { display: flex; align-items: center; gap: 0.9rem; }
.btn {
  padding: 0.6rem 1.1rem; font-size: 0.98rem; font-weight: 700; color: #04121a; cursor: pointer; white-space: nowrap;
  background: linear-gradient(120deg, var(--brand), var(--brand2)); border: none; border-radius: 11px;
  box-shadow: 0 8px 22px rgba(168, 85, 247, 0.4); transition: transform 0.18s ease;
}
.btn:hover { transform: translateY(-2px); }
.btn:active { transform: translateY(0) scale(0.97); }
.time-ctrl { flex: 1; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 0.6rem; font-weight: 700; color: #bfe6ff; }
input[type="range"] { -webkit-appearance: none; appearance: none; width: 100%; height: 26px; background: transparent; cursor: pointer; }
input[type="range"]::-webkit-slider-runnable-track { height: 8px; border-radius: 999px; background: linear-gradient(90deg, var(--brand), var(--brand2)); }
input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -7px; border-radius: 50%; background: radial-gradient(circle at 32% 30%, #fff, #22d3ee); box-shadow: 0 0 0 4px rgba(34, 211, 238, 0.2), 0 0 14px rgba(34, 211, 238, 0.6); }
input[type="range"]::-moz-range-track { height: 8px; border-radius: 999px; background: linear-gradient(90deg, var(--brand), var(--brand2)); }
input[type="range"]::-moz-range-thumb { width: 22px; height: 22px; border: none; border-radius: 50%; background: radial-gradient(circle at 32% 30%, #fff, #22d3ee); box-shadow: 0 0 0 4px rgba(34, 211, 238, 0.2); }
.time-ticks { display: flex; justify-content: space-between; color: var(--muted); font-size: 0.75rem; margin-top: 0.3rem; }

/* 대시보드 */
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.7rem; margin-bottom: 1rem; }
.stat { text-align: center; padding: 0.8rem 0.5rem; border-radius: 12px; background: rgba(255, 255, 255, 0.04); border: 1px solid var(--stroke); }
.stat dt { color: var(--muted); font-size: 0.82rem; margin: 0 0 0.3rem; }
.stat dd { margin: 0; font-size: 1.5rem; font-weight: 800; color: var(--brand); text-shadow: 0 0 16px rgba(34, 211, 238, 0.5); }
.chart-wrap { width: 100%; height: 150px; }
#chart { width: 100%; height: 100%; display: block; }

.bullets { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.75rem; }
.bullets li { color: #d7e3fb; } .bullets b { color: var(--brand); }

.foot { text-align: center; color: var(--muted); padding: 2.5rem 1rem 3rem; font-size: 0.85rem; }

.reveal { opacity: 0; transform: translateY(22px); transition: opacity 0.8s ease, transform 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
.reveal.in { opacity: 1; transform: none; }

@media (min-width: 760px) {
  .stats { gap: 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .aurora { animation: none; }
  .reveal { opacity: 1; transform: none; transition: none; }
  html { scroll-behavior: auto; }
}
```

- [ ] **Step 3: 확인**

Run: `index.html`을 브라우저로 연다.
Expected: 딥 스페이스 배경(별+오로라 일렁임) + 글래스 카드 3개. 시뮬레이터(빈 무대 canvas·국면 배지·슬라이더·재생), 대시보드(3개 통계 '—'·빈 차트 canvas), 결론. 정적 검증만 가능하면 id(stage, time, play, phase-name, phase-desc, counts, chart, count-ratio, mass-ratio, he-percent)와 UTF-8 한글을 확인.

- [ ] **Step 4: 커밋**

```bash
git add index.html styles.css
git commit -m "feat: HTML 골격 + 딥 스페이스+오로라 테마"
```

---

### Task 4: 입자 무대 (`stage.js`)

**Files:**
- Create: `js/stage.js`

- [ ] **Step 1: stage.js 작성**

```js
// Canvas 입자 무대 — 입자 개수(counts)를 받아 떠다니는 입자를 그린다. 물리 계산은 하지 않음.
const COLORS = { quark: '#a5f3fc', proton: '#ff5d8f', neutron: '#5b9dff', helium: '#ffd166' };

export function createStage(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  let particles = [];

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function radius(type) {
    return type === 'quark' ? 3 : type === 'helium' ? 12 : 7;
  }

  function spawn(type, n) {
    const arr = [];
    for (let k = 0; k < n; k++) {
      arr.push({
        type,
        x: Math.random() * Math.max(1, W),
        y: Math.random() * Math.max(1, H),
        vx: (Math.random() - 0.5) * 0.7,
        vy: (Math.random() - 0.5) * 0.7,
      });
    }
    return arr;
  }

  // 입자 풀을 개수에 맞춰 재구성. counts: { quark, proton, neutron, helium }
  function setParticles(counts) {
    particles = [
      ...spawn('quark', counts.quark || 0),
      ...spawn('proton', counts.proton || 0),
      ...spawn('neutron', counts.neutron || 0),
      ...spawn('helium', counts.helium || 0),
    ];
  }

  function step() {
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      const r = radius(p.type);
      if (p.x < r || p.x > W - r) p.vx *= -1;
      if (p.y < r || p.y > H - r) p.vy *= -1;
      p.x = Math.max(r, Math.min(W - r, p.x));
      p.y = Math.max(r, Math.min(H - r, p.y));
    }
  }

  function drawParticle(p) {
    const c = COLORS[p.type];
    ctx.shadowColor = c; ctx.shadowBlur = 14;
    if (p.type === 'helium') {
      ctx.fillStyle = 'rgba(255,209,102,0.18)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 8;
      const off = [[-4, -4, '#ff5d8f'], [4, -4, '#5b9dff'], [-4, 4, '#5b9dff'], [4, 4, '#ff5d8f']];
      for (const [dx, dy, col] of off) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(p.x, p.y, radius(p.type), 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) drawParticle(p);
  }

  // 한 프레임: 이동 + 렌더
  function frame() { step(); render(); }

  return { resize, setParticles, frame, render };
}
```

- [ ] **Step 2: 커밋**

```bash
git add js/stage.js
git commit -m "feat: Canvas 입자 무대 렌더링 (쿼크·핵자·헬륨)"
```

(시각 확인은 Task 6에서 app.js 연결 후 함께 수행한다.)

---

### Task 5: 결과 차트 (`chart.js`)

**Files:**
- Create: `js/chart.js`

- [ ] **Step 1: chart.js 작성**

```js
// Canvas 막대 차트 — 비율(ratios 결과)을 가로 막대로 그린다. 계산은 하지 않음.
export function createChart(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 한 줄 막대: 수소(초록) + 헬륨(골드)
  function bar(y, label, hFrac) {
    const pad = 8, barH = 26, bw = W - pad * 2;
    ctx.fillStyle = '#c7d2e8'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label, pad, y - 8);
    const hw = Math.round(bw * hFrac);
    ctx.fillStyle = '#4ade80'; ctx.fillRect(pad, y, hw, barH);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(pad + hw, y, bw - hw, barH);
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    if (hw > 44) { ctx.fillStyle = '#04210f'; ctx.fillText('수소', pad + hw / 2, y + barH / 2 + 4); }
    if (bw - hw > 34) { ctx.fillStyle = '#3a2a06'; ctx.fillText('헬륨', pad + hw + (bw - hw) / 2, y + barH / 2 + 4); }
  }

  function render(r) {
    ctx.clearRect(0, 0, W, H);
    if (r.hydrogen + r.helium === 0) {
      ctx.fillStyle = '#8b93a7'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('아직 원자핵이 없어요 — 시간을 넘겨보세요', W / 2, H / 2);
      return;
    }
    const countHFrac = r.hydrogen / (r.hydrogen + r.helium);
    const massHFrac = (100 - r.heliumMassPercent) / 100;
    bar(34, `개수비  수소 : 헬륨 = ${r.countRatio}`, countHFrac);
    bar(104, `질량비  수소 : 헬륨 = ${r.massRatio}`, massHFrac);
  }

  return { resize, render };
}
```

- [ ] **Step 2: 커밋**

```bash
git add js/chart.js
git commit -m "feat: Canvas 막대 차트 렌더링 (개수비·질량비)"
```

---

### Task 6: 앱 연결 (`app.js`) + 인터랙티브 효과 (`effects.js`)

**Files:**
- Create: `js/app.js`
- Create: `js/effects.js`

- [ ] **Step 1: app.js 작성**

```js
import { stateAt, ratios } from './physics.js';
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
  const r = ratios(s);
  countRatioEl.textContent = r.helium > 0 ? r.countRatio : '—';
  massRatioEl.textContent = r.helium > 0 ? r.massRatio : '—';
  hePercentEl.textContent = r.helium > 0 ? `${r.heliumMassPercent}%` : '—';
  chart.render(r);
  stage.render();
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
```

- [ ] **Step 2: effects.js 작성**

```js
// 인터랙티브 시각 효과 — 표시 전용(로직/상태와 무관).
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 1) 카드 포인터 글로우
document.querySelectorAll('.card').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

// 2) 스크롤 리빌
const revealables = document.querySelectorAll('.reveal');
if (reduce || !('IntersectionObserver' in window)) {
  revealables.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.1 });
  revealables.forEach((el) => io.observe(el));
}
```

- [ ] **Step 3: 브라우저에서 동작 확인**

Run: `index.html`을 브라우저로 연다(ES Module이므로 필요 시 로컬 서버: `npx serve` 또는 `python -m http.server`).
Expected:
- 슬라이더가 0일 때 무대에 쿼크(작은 청록 점) 다수, 국면 배지 "국면 1 · 쿼크기", 대시보드 통계 '—', 차트 "아직 원자핵이 없어요".
- 슬라이더를 중간으로 옮기면 국면 2(양성자 14 빨강·중성자 2 파랑), 오른쪽 끝으로 옮기면 국면 3(수소핵 12·헬륨핵 1 골드 뭉침), 대시보드가 개수비 12:1·질량비 3:1·헬륨 25%로, 차트에 수소·헬륨 막대가 표시된다.
- "▶ 재생"을 누르면 슬라이더가 자동으로 진행하며 국면이 순서대로 바뀐다. 입자는 떠다닌다.
- 콘솔 에러 없음.

- [ ] **Step 4: 커밋**

```bash
git add js/app.js js/effects.js
git commit -m "feat: 슬라이더·재생 루프 연결 + 인터랙티브 효과"
```

---

### Task 7: README + GitHub Pages 배포 안내

**Files:**
- Create: `README.md`

- [ ] **Step 1: README.md 작성**

````markdown
# 빅뱅 3분 시뮬레이터

통합과학 1 · 고1 세특(AI 웹 빌더 연계) 탐구 프로젝트.

시간 슬라이더로 빅뱅 직후 3국면(쿼크 → 양성자·중성자 → 헬륨 핵)을 돌려
입자 애니메이션으로 핵합성을 보고, 수소:헬륨 개수비(12:1)·질량비(3:1)를
실시간 차트로 확인하는 반응형 웹 시뮬레이터입니다.

## 구성
- **시뮬레이터**: Canvas 입자 무대 + 시간 슬라이더·재생 → 쿼크→핵자→헬륨 형성
- **결과 대시보드**: 수소:헬륨 개수비·질량비·헬륨 질량% 실시간 막대 차트
- **탐구 결론**: 우주 원소 존재비 관측과의 일치, 컴퓨터 시뮬레이션·AI 연계

## 물리 모델 (교과서)
쿼크 48 → 양성자 14 + 중성자 2 → (양성자 2 + 중성자 2 → 헬륨 1) → 수소핵 12 : 헬륨핵 1.
개수비 12:1, 질량비 3:1(헬륨 약 25%).

## 로컬 실행
빌드가 필요 없습니다. `index.html`을 브라우저로 열면 됩니다.
(ES Module 사용으로 일부 브라우저는 로컬 서버가 필요할 수 있습니다: `npx serve`.)

## 테스트
```bash
npm test        # node --test js/*.test.mjs  (물리 모델 단위 테스트)
```

## GitHub Pages 배포
1. GitHub에 저장소를 만들고 푸시한다.
2. 저장소 **Settings → Pages**로 이동.
3. **Source**: `Deploy from a branch`, **Branch**: `main` / `(root)` 선택 후 저장.
4. 잠시 후 `https://<사용자명>.github.io/<저장소명>/` 에서 확인.

## 기술
HTML5 · CSS3(딥 스페이스+오로라 반응형) · Vanilla JS(ES Modules) · Canvas 2D · 빌드 없음
````

- [ ] **Step 2: 전체 테스트 재확인**

Run: `npm test`
Expected: PASS — `# pass 6` (물리 모델 6).

- [ ] **Step 3: 커밋**

```bash
git add README.md
git commit -m "docs: README 및 GitHub Pages 배포 안내"
```

---

## Self-Review

**Spec 커버리지 점검:**
- 물리 모델(§3): phaseAt/stateAt/ratios → Task 2 ✓
- 화면 4섹션(§4): 인트로·시뮬레이터·대시보드·결론 → Task 3·4·5·6 ✓
- 코드 구조 역할 분리(§5): physics/stage/chart/app/effects → Task 2·4·5·6 ✓
- 반응형/딥스페이스+오로라(§6): 별·오로라 애니메이션·네온 입자·모바일·devicePixelRatio·range·rAF·reduced-motion → Task 3·4·6 ✓
- 배포·검증(§7): 빌드 없음·`npm test`·브라우저 확인·README → Task 1·7 ✓ (물리 검증 → Task 2 테스트)
- 범위 밖(§8): 정밀 핵반응·3D·외부 라이브러리 미포함 → 설계대로 ✓

**플레이스홀더 점검:** TBD/TODO/막연한 지시 없음 — 모든 코드 단계에 실제 코드 포함 ✓

**타입/이름 일관성:** `phaseAt(t)`, `stateAt(t)→{phase,phaseName,quarks,protons,neutrons,helium,freeProtons}`, `ratios(state)→{hydrogen,helium,countRatio,massRatio,heliumMassPercent}`가 physics.js·app.js·chart.js·테스트에서 일치 ✓. `createStage(canvas)→{resize,setParticles,frame,render}`, `createChart(canvas)→{resize,render}`가 stage/chart/app에서 일치 ✓. `setParticles(counts)`의 counts 키(quark/proton/neutron/helium)가 app.countsFor와 stage.setParticles에서 일치 ✓. DOM id(stage, chart, time, play, phase-name, phase-desc, counts, count-ratio, mass-ratio, he-percent)가 index.html·app.js에서 일치 ✓.

**물리 검산(손으로 확인):** stateAt(0)→쿼크 48 / stateAt(0.5)→양성자14·중성자2 / stateAt(1)→수소핵12·헬륨1 / ratios(stateAt(1))→개수비 12/1='12:1', 질량비 12/4=3='3:1', 헬륨질량 4/16=25% ✓. phaseAt(0.2)=1, (0.5)=2, (0.8)=3 ✓.

**주의(비블로킹):** stage.js·chart.js는 Canvas/브라우저 전용이라 단위 테스트 없이 브라우저로 검증한다(Task 6). physics.js만 순수 함수로 테스트한다.
