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
