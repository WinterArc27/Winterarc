// Notatka rośnie razem z tekstem (bez przewijania w środku pola)
export const autoGrow = (el) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
};
