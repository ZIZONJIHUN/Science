// Canvas 무대 — 그리기만 한다. 입자가 어디 있는지는 bodies.js가 정한다.
import { createBodies } from './bodies.js';

const COLORS = { quark: '#a5f3fc', proton: '#ff5d8f', neutron: '#5b9dff', helium: '#ffd166' };

function sample(stops, norm) {
  const n = Math.min(1, Math.max(0, norm));
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    if (n <= b.at) {
      const u = (n - a.at) / (b.at - a.at);
      return a.rgb.map((c, k) => Math.round(c + (b.rgb[k] - c) * u));
    }
  }
  return stops[stops.length - 1].rgb;
}

// 우주의 냉각: 청백색 백열 → 백색 → 주황 → 어두운 적색
const TEMP_STOPS = [
  { at: 0.0, rgb: [140, 26, 20] },
  { at: 0.35, rgb: [255, 120, 40] },
  { at: 0.65, rgb: [255, 214, 170] },
  { at: 1.0, rgb: [190, 220, 255] },
];

// 같은 스펙트럼이지만 어두운 배경 위 글씨용. 저온 끝의 적색을 어둡게 두면 읽을 수 없다.
const TEMP_TEXT_STOPS = [
  { at: 0.0, rgb: [255, 110, 96] },
  { at: 0.35, rgb: [255, 150, 70] },
  { at: 0.65, rgb: [255, 225, 190] },
  { at: 1.0, rgb: [200, 226, 255] },
];

export const temperatureColor = (norm) => sample(TEMP_STOPS, norm);
export const temperatureTextColor = (norm) => sample(TEMP_TEXT_STOPS, norm);

export function createStage(canvas, { reduceMotion = false } = {}) {
  const ctx = canvas.getContext('2d');
  const bodies = createBodies({ reduceMotion });
  let W = 0, H = 0;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bodies.resize(W, H);
  }

  // 우주 자체의 열복사 — 뜨거울수록 밝고 푸르다
  function drawHeatGlow(tempNorm) {
    const [r, g, b] = temperatureColor(tempNorm);
    const grad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.62);
    grad.addColorStop(0, `rgba(${r},${g},${b},${0.05 + 0.20 * tempNorm})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function drawHelium(x, y, radius, alpha) {
    const s = radius / 12;
    ctx.globalAlpha = alpha * 0.22;
    ctx.fillStyle = COLORS.helium;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();

    ctx.globalAlpha = alpha;
    ctx.shadowColor = COLORS.helium; ctx.shadowBlur = 10;
    const off = [[-4, -4, COLORS.proton], [4, -4, COLORS.neutron], [-4, 4, COLORS.neutron], [4, 4, COLORS.proton]];
    for (const [dx, dy, col] of off) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawParticle(p) {
    const c = COLORS[p.type];
    ctx.shadowColor = c;
    ctx.shadowBlur = p.type === 'quark' ? 10 : 14;
    if (p.type === 'helium') {
      drawHelium(p.x, p.y, p.radius, p.alpha);
    } else {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  }

  // 융합 순간의 섬광
  function drawFlash(f) {
    const [r, g, b] = f.type === 'helium' ? [255, 240, 190] : [220, 240, 255];
    const rad = f.radius * (0.4 + 0.6 * f.strength);
    const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${0.75 * f.strength})`);
    grad.addColorStop(0.4, `rgba(${r},${g},${b},${0.28 * f.strength})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, Math.PI * 2); ctx.fill();
  }

  // 빅뱅 그 자체 — 중심의 백색 섬광
  function drawBang(strength) {
    if (strength < 0.01) return;
    const rad = Math.max(W, H) * (0.08 + 0.9 * (1 - strength));
    const grad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, rad);
    grad.addColorStop(0, `rgba(255,255,255,${0.95 * strength})`);
    grad.addColorStop(0.25, `rgba(200,230,255,${0.5 * strength})`);
    grad.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // 한 프레임: 시간 t의 세계를 그린다. dt는 표류에만 쓰인다.
  function frame(dt, t) {
    const { items, flashes, bang, tempNorm } = bodies.frame(dt, t);
    ctx.clearRect(0, 0, W, H);
    drawHeatGlow(tempNorm);
    ctx.globalCompositeOperation = 'lighter';
    for (const f of flashes) drawFlash(f);
    ctx.globalCompositeOperation = 'source-over';
    for (const p of items) drawParticle(p);
    drawBang(bang);
  }

  return { resize, frame };
}
