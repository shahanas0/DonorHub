export function scrollToElement(el: HTMLElement | null, delayMs = 60): void {
  if (!el || typeof window === 'undefined') return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const run = () => {
    el.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  if (delayMs > 0) {
    window.setTimeout(() => {
      requestAnimationFrame(run);
    }, delayMs);
  } else {
    requestAnimationFrame(run);
  }
}
