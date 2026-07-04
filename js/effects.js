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
