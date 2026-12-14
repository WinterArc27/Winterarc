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
