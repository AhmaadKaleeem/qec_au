// The hero, the cards and a soft light follow the pointer. These effects are off for touch and for reduced motion.
if (matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  const glow = document.querySelector('.glow');
  const hero = document.querySelector('.hero');
  const title = document.querySelector('.hero h1');
  const [a, b] = document.querySelectorAll('.blob');
  addEventListener('pointermove', (event) => {
    glow.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    glow.style.opacity = 1;
    const box = hero.getBoundingClientRect();
    if (event.clientY > box.bottom) {
      return;
    }
    const x = event.clientX / innerWidth - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    title.style.transform = `translate(${x * -12}px, ${y * -8}px)`;
    a.style.transform = `translate(${x * 40}px, ${y * 30}px) rotate(${x * 20}deg)`;
    b.style.transform = `translate(${x * -30}px, ${y * -20}px) rotate(${y * -15}deg)`;
  });
  document.documentElement.addEventListener('pointerleave', () => { glow.style.opacity = 0; });
  for (const card of document.querySelectorAll('.choices:not(.changes) > div')) {
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      card.style.transform = `rotateX(${y * -6}deg) rotateY(${x * 8}deg) translateY(-6px)`;
      card.style.boxShadow = `${x * -20}px ${y * -20 + 20}px 40px -20px rgb(43 35 29 / .55)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = card.style.boxShadow = ''; });
  }
}
