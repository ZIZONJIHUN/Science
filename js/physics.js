// 순수 물리 모델 — DOM/Canvas를 모른다. t는 0~1.
// 쿼크 48 → 양성자 14 + 중성자 2 → (양성자2+중성자2 → 헬륨1) → 수소핵 12 : 헬륨핵 1

export const QUARK_COUNT = 48;
export const NUCLEON_COUNT = 16;   // 쿼크 3개당 핵자 1개
export const NEUTRON_COUNT = 2;
export const PROTON_COUNT = NUCLEON_COUNT - NEUTRON_COUNT; // 14

// 융합 도중, 생성물이 원본보다 진해지는 순간의 진행도. 이 순간 "태어났다"고 센다.
// 완료 시점(1.0)에 세면 화면에는 이미 양성자가 빛나는데 대시보드는 "쿼크 48개"라고 말한다.
// bodies.js의 알파 곡선이 교차하는 지점이다 — 둘 중 하나를 고치면 다른 하나도 따라와야 한다.
export const PRODUCT_TAKES_OVER = 0.8727;

// 이 융합의 생성물이 지금 존재하는가
export function exists(event, t) {
  return mergeProgress(event, t) >= PRODUCT_TAKES_OVER;
}

// 시간 t의 국면 (1: 쿼크기, 2: 핵자기, 3: 핵융합기).
// 스케줄에서 유도한다. 고정된 t 경계를 쓰면 "헬륨은 생겼는데 아직 국면 2"라는 틈이 생긴다.
export function phaseAt(t) {
  if (exists(HELIUM_EVENT, t)) return 3;
  if (NUCLEON_EVENTS.every((e) => exists(e, t))) return 2;
  return 1;
}

// ── 시간 눈금 ────────────────────────────────────────────────
// 슬라이더의 세 국면이 각각 1/3을 차지하되, 경계는 실제 우주 시각에 고정한다.
// 순수 로그 눈금을 쓰면 헬륨 융합 시점(t=2/3)이 0.3초로 읽혀 온도와 어긋난다.
const TIME_ANCHORS = [
  { t: 0,     sec: 1e-6 },  // 1 마이크로초 — 쿼크 수프
  { t: 1 / 3, sec: 1e-5 },  // 10 마이크로초 — 쿼크가 핵자로 갇힘(QCD 상전이)
  { t: 2 / 3, sec: 100 },   // 100초 — 헬륨 핵합성
  { t: 1,     sec: 180 },   // 3분 — 핵합성 종료
];

// 슬라이더 t(0~1) → 빅뱅 후 경과 시간(초). 앵커 사이를 로그 보간한다.
export function cosmicTimeSec(t) {
  const x = Math.min(1, Math.max(0, t));
  for (let i = 1; i < TIME_ANCHORS.length; i++) {
    const a = TIME_ANCHORS[i - 1], b = TIME_ANCHORS[i];
    if (x <= b.t) {
      const u = (x - a.t) / (b.t - a.t);
      const logSec = Math.log10(a.sec) + (Math.log10(b.sec) - Math.log10(a.sec)) * u;
      return Math.pow(10, logSec);
    }
  }
  return TIME_ANCHORS[TIME_ANCHORS.length - 1].sec;
}

// 초 단위 시간을 친근한 한국어 라벨로 (교육용)
function formatSeconds(s) {
  if (s >= 60) {
    // 초를 먼저 반올림해야 179.9999초가 '2분 60초'로 새지 않는다
    const total = Math.round(s);
    const m = Math.floor(total / 60);
    const r = total - m * 60;
    return r > 0 ? `약 ${m}분 ${r}초` : `약 ${m}분`;
  }
  if (s >= 1) return `약 ${s < 10 ? s.toFixed(1) : Math.round(s)}초`;
  if (s >= 1e-3) return `약 ${Math.round(s * 1e3)}밀리초`;
  return `약 ${Math.round(s * 1e6)}마이크로초`;
}

export function cosmicTimeLabel(t) {
  return formatSeconds(cosmicTimeSec(t));
}

// ── 온도 ────────────────────────────────────────────────────
// 복사 우세기의 표준 관계식: T(K) ≈ 1.5×10^10 / √(t[초])
// t=1μs → 1.5×10^13 K, t=180s → 1.1×10^9 K. 둘 다 빅뱅 핵합성 이론값과 일치한다.
const T_COEFF = 1.5e10;

export function temperatureAt(t) {
  return T_COEFF / Math.sqrt(cosmicTimeSec(t));
}

export const T_MAX = temperatureAt(0);
export const T_MIN = temperatureAt(1);

// 온도를 0~1로 정규화 (log 눈금). t=0에서 1, t=1에서 0.
export function temperatureNorm(t) {
  const lo = Math.log10(T_MIN), hi = Math.log10(T_MAX);
  const v = (Math.log10(temperatureAt(t)) - lo) / (hi - lo);
  return Math.min(1, Math.max(0, v));
}

function trimNum(v) {
  return v >= 10 ? String(Math.round(v)) : v.toFixed(1);
}

// 1.5e13 → '15조', 1.1e9 → '11억'
export function formatTemperature(k) {
  if (k >= 1e16) return `약 ${trimNum(k / 1e16)}경 K`;
  if (k >= 1e12) return `약 ${trimNum(k / 1e12)}조 K`;
  if (k >= 1e8) return `약 ${trimNum(k / 1e8)}억 K`;
  if (k >= 1e4) return `약 ${trimNum(k / 1e4)}만 K`;
  return `약 ${Math.round(k)} K`;
}

const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

// 1.5e13 → '1.5 × 10¹³ K'
export function scientificTemperature(k) {
  const exp = Math.floor(Math.log10(k));
  const mant = (k / Math.pow(10, exp)).toFixed(1);
  const sup = String(exp).split('').map((c) => SUP[Number(c)] ?? c).join('');
  return `${mant} × 10${sup} K`;
}

// ── 융합 스케줄 ──────────────────────────────────────────────
// 무대(입자 그림)와 대시보드(개수)가 같은 진실을 보도록 스케줄을 여기 둔다.
// 각 이벤트는 [시작 t, 끝 t]. 끝나는 순간 생성물이 존재한다.

// 융합이 끝나는 순간이 곧 국면이 바뀌는 순간이다. 창의 끝을 경계에 정확히 붙여야
// 그 사이에 "양성자 0 · 중성자 0" 같은 유령 상태가 생기지 않는다.
const NUCLEON_WINDOW = [0.20, 1 / 3];  // 국면 1의 뒤쪽 40%
const NUCLEON_DURATION = 0.075;
const HELIUM_WINDOW = [0.56, 2 / 3];   // 국면 2의 뒤쪽 32%

// 16개 핵자가 파도가 아니라 팝콘처럼 터지도록 결정론적으로 순서를 섞는다.
// 7은 16과 서로소라 0..15를 한 바퀴 순회한다.
function stagger(i) {
  return (i * 7) % NUCLEON_COUNT;
}

function buildNucleonEvents() {
  const lastStart = NUCLEON_WINDOW[1] - NUCLEON_DURATION;
  const span = lastStart - NUCLEON_WINDOW[0];
  const events = [];
  for (let i = 0; i < NUCLEON_COUNT; i++) {
    const start = NUCLEON_WINDOW[0] + (stagger(i) / (NUCLEON_COUNT - 1)) * span;
    events.push({
      id: `nuc${i}`,
      at: [start, start + NUCLEON_DURATION],
      sources: [`q${i * 3}`, `q${i * 3 + 1}`, `q${i * 3 + 2}`],
      product: i < PROTON_COUNT ? `p${i}` : `n${i - PROTON_COUNT}`,
      productType: i < PROTON_COUNT ? 'proton' : 'neutron',
    });
  }
  return events;
}

export const NUCLEON_EVENTS = buildNucleonEvents();

// 헬륨-4 = 양성자 2 + 중성자 2
export const HELIUM_EVENT = {
  id: 'he',
  at: HELIUM_WINDOW,
  sources: ['p0', 'p1', 'n0', 'n1'],
  product: 'he0',
  productType: 'helium',
};

export const MERGE_EVENTS = [...NUCLEON_EVENTS, HELIUM_EVENT];

export function smoothstep(x) {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
}

// 클램프하지 않은 진행도. 창을 지나면 1을 넘어간다 — 섬광이 꺼지려면 이게 필요하다.
export function rawProgress(event, t) {
  const [a, b] = event.at;
  return (t - a) / (b - a);
}

// 이벤트의 진행도 0~1 (부드럽게). 오직 t의 함수이므로 뒤로 스크럽하면 융합이 되감긴다.
export function mergeProgress(event, t) {
  return smoothstep(rawProgress(event, t));
}

// 융합 순간의 섬광 세기. u=1에서 정점인 종 모양이라 되감기에도 대칭이다.
// 반드시 rawProgress를 넘겨야 한다. 클램프된 값을 주면 융합 후 영원히 번쩍인다.
export function flashAt(rawU) {
  const d = (rawU - 1) * 6;
  return Math.exp(-d * d);
}

// 시간 t의 입자 상태 (융합 스케줄에서 유도 — 무대와 어긋날 수 없다)
export function stateAt(t) {
  const phase = phaseAt(t);
  const phaseName = phase === 1 ? '쿼크기' : phase === 2 ? '핵자기' : '핵융합기';

  if (exists(HELIUM_EVENT, t)) {
    return { phase, phaseName, quarks: 0, protons: 0, neutrons: 0, helium: 1, freeProtons: 12 };
  }

  let protons = 0, neutrons = 0, fused = 0;
  for (const e of NUCLEON_EVENTS) {
    if (exists(e, t)) {
      fused++;
      if (e.productType === 'proton') protons++; else neutrons++;
    }
  }
  return {
    phase,
    phaseName,
    quarks: QUARK_COUNT - fused * 3,
    protons,
    neutrons,
    helium: 0,
    freeProtons: 0,
  };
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
