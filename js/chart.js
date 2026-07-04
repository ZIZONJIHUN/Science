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
    // 헬륨이 만들어지기 전에는 비율을 표시하지 않는다(대시보드의 '—'와 일치)
    if (r.helium === 0) {
      ctx.fillStyle = '#8b93a7'; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('헬륨이 만들어지면 비율이 나타나요 — 시간을 넘겨보세요', W / 2, H / 2);
      return;
    }
    const countHFrac = r.hydrogen / (r.hydrogen + r.helium);
    const massHFrac = (100 - r.heliumMassPercent) / 100;
    bar(34, `개수비  수소 : 헬륨 = ${r.countRatio}`, countHFrac);
    bar(104, `질량비  수소 : 헬륨 = ${r.massRatio}`, massHFrac);
  }

  return { resize, render };
}
