// Planowany RIR w tygodniach: wspólne dla ekranu treningu i planu (osobny plik, żeby plan nie ładował całego ekranu treningu)
export function rirVal(v) {
  if (v === null || v === undefined || v === '') return null;
  const [a, b] = String(v).split('/').map(Number);
  if (!Number.isFinite(a)) return null;
  return { all: a, last: Number.isFinite(b) ? b : a };
}
// numer bieżącego tygodnia w cyklu (0 = tydzień 1), -1 = cykl jeszcze się nie zaczął
export function weekIdxOf(plan, date = new Date()) {
  if (!plan?.start || !plan.weeks?.length) return -1;
  const mon = (d) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x.getTime();
  };
  const [y, m, d] = String(plan.start).split('-').map(Number);
  const n = Math.round((mon(date) - mon(new Date(y, m - 1, d))) / (7 * 864e5));
  return n < 0 ? -1 : n % plan.weeks.length;
}
