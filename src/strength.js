import { e1rm } from './lib';

// Przeliczanie ciężaru z różnych ćwiczeń na siłę partii (ludzik, wynik 0–100).
// Progi THRESHOLDS w levels.js są ustawione pod główne ćwiczenie partii (np. klatka =
// wyciskanie sztangi leżąc). Każde inne ćwiczenie ma mnożnik, który zamienia jego
// szacowany max na „odpowiednik” głównego ćwiczenia: 22 kg w unoszeniu hantli bokiem to
// coś zupełnie innego niż 22 kg w wyciskaniu żołnierskim.
// Hantle: ciężar JEDNEJ hantli (tak się zwykle wpisuje).
// [mnożnik, część masy ciała doliczana do ciężaru (ćwiczenia z masą ciała)]
// Mnożnik 0 = ćwiczenie nie liczy się do poziomu (np. plank na czas).
// Wartości orientacyjne, z typowych proporcji siły między ćwiczeniami.
const F = {
  // Klatka: wyciskanie sztangi leżąc = 1
  'Wyciskanie sztangi leżąc': [1],
  'Wyciskanie sztangi na skosie': [1.2],
  'Wyciskanie sztangi głową w dół': [0.95],
  'Wyciskanie hantli leżąc': [2.4],
  'Wyciskanie hantli na skosie': [2.7],
  'Wyciskanie hantli głową w dół': [2.4],
  'Wyciskanie hantli neutralnym chwytem': [2.6],
  'Wyciskanie na maszynie': [1],
  'Wyciskanie na suwnicy Smitha': [0.95],
  'Rozpiętki z hantlami': [3],
  'Rozpiętki na maszynie (pec deck)': [0.95],
  'Rozpiętki na wyciągach': [3],
  'Krzyżowanie linek wyciągu górnego': [3],
  'Krzyżowanie linek wyciągu dolnego': [3.3],
  'Pullover z hantlą': [2.2],
  Pompki: [0.95, 0.65],
  'Pompki na skosie': [1.1, 0.5],
  'Pompki na poręczach': [0.75, 1],

  // Plecy: martwy ciąg = 1
  'Martwy ciąg': [1],
  'Wiosłowanie sztangą': [1.45],
  'Wiosłowanie Pendlaya': [1.55],
  'Wiosłowanie T-bar': [1.4],
  'Wiosłowanie hantlą': [2.8],
  'Wiosłowanie na maszynie': [1.3],
  'Wiosłowanie na wyciągu siedząc': [1.6],
  'Wiosłowanie jednorącz na wyciągu': [3.2],
  'Przyciąganie na maszynie': [1.3],
  'Ściąganie drążka do klatki': [1.6],
  'Ściąganie drążka podchwytem': [1.6],
  'Ściąganie drążka wąskim chwytem': [1.6],
  'Podciąganie nachwytem': [1.35, 1],
  'Podciąganie podchwytem': [1.3, 1],
  'Podciąganie neutralnym chwytem': [1.32, 1],
  'Pullover na wyciągu': [2.8],
  'Szrugsy ze sztangą': [0.9],
  'Szrugsy z hantlami': [2],
  'Prostowanie grzbietu na ławce rzymskiej': [1.5, 0.5],

  // Barki: wyciskanie żołnierskie = 1
  'Wyciskanie żołnierskie': [1],
  'Wyciskanie hantli siedząc': [2.4],
  'Wyciskanie Arnolda': [2.8],
  'Wyciskanie nad głowę na maszynie': [1],
  'Wyciskanie nad głowę na suwnicy Smitha': [0.9],
  'Przyciąganie sztangi wzdłuż tułowia': [1.25],
  'Unoszenie hantli bokiem': [3.6],
  'Unoszenie hantli przodem': [3.2],
  'Unoszenie hantli w opadzie': [3.6],
  'Unoszenie bokiem na maszynie': [1.3],
  'Unoszenie bokiem na wyciągu': [5],
  'Face pull': [1.6],
  'Odwodzenie w tył na wyciągu': [5],
  'Odwrotne rozpiętki na maszynie': [1.3],

  // Biceps: uginanie ramion ze sztangą stojąc = 1
  'Uginanie ramion ze sztangą stojąc': [1],
  'Uginanie ramion ze sztangą łamaną': [1.05],
  'Uginanie ramion na modlitewniku': [1.15],
  'Uginanie hantli naprzemiennie': [2],
  'Uginanie hantli na ławce skośnej': [2.2],
  'Uginanie koncentryczne': [2.2],
  'Uginanie młotkowe': [1.8],
  'Uginanie młotkowe na wyciągu z liną': [1.25],
  'Uginanie ramion na wyciągu': [1.1],
  'Uginanie ramion na maszynie': [1.1],
  'Podciąganie podchwytem wąsko': [0.33, 1],

  // Triceps: wyciskanie sztangi wąskim chwytem = 1
  'Wyciskanie sztangi wąskim chwytem': [1],
  'Wyciskanie francuskie': [1.8],
  'Wyciskanie francuskie hantlami': [3.5],
  'Prostowanie ramienia hantlą nad głową': [2.2],
  'Prostowanie ramienia w opadzie z hantlą': [5],
  'Prostowanie ramion na wyciągu': [1.6],
  'Prostowanie ramion liną na wyciągu': [1.8],
  'Prostowanie ramion na wyciągu z drążkiem V': [1.6],
  'Prostowanie ramienia jednorącz na wyciągu': [3.5],
  'Dipy na poręczach': [0.6, 1],
  'Dipy na ławce': [0.7, 0.6],
  'Pompki diamentowe': [0.6, 0.65],

  // Przedramiona: uginanie nadgarstków ze sztangą = 1
  'Uginanie nadgarstków': [1],
  'Prostowanie nadgarstków': [1.6],
  'Uginanie nadgarstków z hantlą': [2.2],
  'Uginanie odwrotne ze sztangą': [1.25],
  'Spacer farmera': [0],
  'Zwis na drążku': [0],
  'Zwis na drążku jednorącz': [0],

  // Brzuch: ćwiczenia z obciążeniem (allahy = 1)
  'Allahy na wyciągu': [1],
  'Spięcia brzucha na wyciągu klęcząc': [1],
  'Spięcia brzucha na maszynie': [1],
  'Russian twist': [2],
  Brzuszki: [0],
  'Deska boczna': [0],
  'Kółko do brzucha (rollout)': [0],
  Plank: [0],
  Rowerek: [0],
  'Unoszenie nóg leżąc': [0],
  'Unoszenie nóg w zwisie': [0],

  // Czworogłowe: przysiad ze sztangą = 1
  'Przysiad ze sztangą': [1],
  'Przysiad przedni': [1.2],
  'Przysiad na suwnicy Smitha': [0.9],
  'Hack squat': [0.95],
  'Przysiad na maszynie': [0.9],
  'Wypychanie na suwnicy': [0.45],
  'Wypychanie jednonóż na suwnicy': [0.9],
  'Prostowanie nóg na maszynie': [1.3],
  'Przysiad bułgarski': [2.6],
  'Przysiad goblet': [2.6],
  'Wykroki z hantlami': [2.6],
  'Wykroki ze sztangą': [1.7],
  'Wejścia na podwyższenie': [3],
  'Przywodzenie nóg na maszynie (adduktor)': [1],

  // Dwugłowe uda: martwy ciąg rumuński = 1
  'Martwy ciąg rumuński': [1],
  'Martwy ciąg na prostych nogach': [1.05],
  'Martwy ciąg rumuński z hantlami': [2.4],
  'Dzień dobry (good morning)': [1.6],
  'Uginanie nóg leżąc': [1.5],
  'Uginanie nóg siedząc': [1.4],
  'Uginanie nóg jednonóż na maszynie': [3],
  'Nordic curl': [0],

  // Pośladki: hip thrust ze sztangą = 1
  'Hip thrust ze sztangą': [1],
  'Hip thrust z hantlą': [2.8],
  'Hip thrust na maszynie': [1.1],
  'Martwy ciąg sumo': [1.1],
  'Mostek biodrowy': [1.4],
  'Odkopy na maszynie': [1.6],
  'Odkopy na wyciągu': [4],
  'Odwodzenie nogi na maszynie': [1.6],
  'Odwodzenie nogi na wyciągu': [5],
  'Odwodzenie nóg na maszynie (abduktor)': [1.1],
  'Przysiad sumo': [2.4],
  'Wykroki chodzone': [3.5],

  // Łydki: wspięcia na palce stojąc = 1
  'Wspięcia na palce stojąc': [1],
  'Wspięcia na palce ze sztangą': [1],
  'Wspięcia na palce siedząc': [1.4],
  'Wspięcia na palce na suwnicy': [0.8],
  'Wspięcia na palce na maszynie hack': [1],
  'Wspięcia na palce w pochyleniu (donkey)': [1],
  'Wspięcia na palce z hantlami': [3],
  'Wspięcia na palce jednonóż': [0.8, 1],
};

// własne ćwiczenia (spoza listy): przybliżenie po sprzęcie
const BY_EQUIPMENT = {
  sztanga: [0.9],
  hantle: [2.4],
  maszyna: [1],
  wyciąg: [2],
  'masa ciała': [0.6, 0.7],
};

// wolny ciężar (sztanga, hantle, masa ciała) ma pierwszeństwo przy liczeniu poziomu partii
export const isFreeWeight = (equipment) => !equipment || ['sztanga', 'hantle', 'masa ciała'].includes(equipment);

// Szacowany max serii przeliczony na główne ćwiczenie partii (przed wyrównaniem płci).
export function strengthE1rm(ex, set, bodyWeight) {
  const [factor, bwPart = 0] = F[ex?.name] || BY_EQUIPMENT[ex?.equipment] || [1];
  if (!factor) return 0;
  const load = (Number(set.weight_kg) || 0) + bwPart * (Number(bodyWeight) || 0);
  return e1rm(load, set.reps, set.rpe) * factor;
}
