let timer = 0;

// Toast (C3): spring in, out after 2.2 s.
export function toast(message: string, timeout = 2200) {
  const el = document.querySelector<HTMLElement>('[data-toast]');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-in');
  window.clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('is-in'), timeout);
}
