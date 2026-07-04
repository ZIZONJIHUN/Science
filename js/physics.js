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

// 초 단위 시간을 친근한 한국어 라벨로 (교육용)
function formatSeconds(s) {
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const r = Math.round(s - m * 60);
    return r > 0 ? `약 ${m}분 ${r}초` : `약 ${m}분`;
  }
  if (s >= 1) return `약 ${s < 10 ? s.toFixed(1) : Math.round(s)}초`;
  if (s >= 1e-3) return `약 ${Math.round(s * 1e3)}밀리초`;
  return `약 ${Math.round(s * 1e6)}마이크로초`;
}

// 슬라이더 t(0~1) → 빅뱅 후 경과 시간 라벨.
// 실제 핵합성은 마이크로초~3분에 걸쳐 일어나므로 로그 눈금으로 보간한다.
export function cosmicTimeLabel(t) {
  const minLog = -6;                 // 10^-6초 = 1마이크로초
  const maxLog = Math.log10(180);    // 180초 = 3분
  const sec = Math.pow(10, minLog + (maxLog - minLog) * t);
  return formatSeconds(sec);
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
