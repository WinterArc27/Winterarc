// Błędne działanie (np. „Zakończ trening” bez żadnej serii): przycisk lekko odbija na boki + krótka wibracja.
// Ruch nie jest jedyną informacją: zawsze razem z komunikatem błędu.
export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth; // restart animacji przy kolejnym kliknięciu
  el.classList.add('shake');
  navigator.vibrate?.([30, 40, 30]);
  el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true });
}

// Ostatnio dotknięty przycisk (albo pole): dzięki temu „shakeLast()” działa w każdym miejscu z błędem,
// bez przekazywania referencji do przycisku.
let last = null;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      last = e.target.closest?.('button, label, [role="button"], input, select, textarea') || null;
    },
    true
  );
}
export function shakeLast(fallback) {
  const el = (last && last.isConnected ? last : null) || fallback || document.activeElement;
  shake(el && el !== document.body ? el : null);
}
