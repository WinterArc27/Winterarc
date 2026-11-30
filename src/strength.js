// Przeliczenie ciężaru z różnych ćwiczeń na siłę partii TYLKO do ludzika i wyniku 0–100.
// Zasada właściciela: żadnych uniwersalnych przeliczników (wyciąg = x%, maszyna = y%, hantle = …).
// Każde ćwiczenie ma własny mnożnik, dobrany z jego mechaniki i biomechaniki: jaki szacowany max
// w tym ćwiczeniu odpowiada maksowi w głównym ćwiczeniu partii (klatka = wyciskanie sztangi leżąc,
// plecy = martwy ciąg, barki = wyciskanie żołnierskie, …), na których stoją progi w levels.js.
// - Wejście to już RZECZYWISTA siła: przy wyciągach ciężar ze stosu ÷ układ bloczków (setLoad),
//   przy ćwiczeniach z masą ciała masa ciała + dodatek (setLoad).
// - Hantle: ciężar jednej hantli.
// - 0 = ćwiczenie nic nie mówi o sile tej partii (np. rotacje, plank na czas) i nie liczy się do ludzika.
// - Ćwiczenia spoza listy (własne) też się nie liczą do ludzika: bez analizy nie zgadujemy przelicznika.
// Rekordy, wykresy i lista progresu dalej pokazują prawdziwe kilogramy danego ćwiczenia.
// Wartości orientacyjne.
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
  'Wyciskanie na skosie na suwnicy Smitha': [1.15],
  'Wyciskanie na skosie na maszynie': [1.15],
  'Wyciskanie izolateralne na maszynie': [0.9], // talerze na dźwigni, korzystniejsza dźwignia niż sztanga
  'Rozpiętki na skosie z hantlami': [3.2],
  'Rozpiętki z hantlami': [3],
  'Rozpiętki na maszynie (pec deck)': [0.95],
  'Rozpiętki na wyciągach': [3],
  'Krzyżowanie linek wyciągu górnego': [3],
  'Krzyżowanie linek wyciągu dolnego': [3.3],
  'Pullover z hantlą': [2.2],
  Pompki: [0.62],
  'Pompki na skosie': [0.55],
  'Pompki na poręczach': [0.75],

  // Plecy: martwy ciąg = 1
  'Martwy ciąg': [1],
  'Martwy ciąg z trap barem': [0.95], // ciężar bliżej środka ciężkości, zwykle trochę więcej niż klasycznie
  'Wiosłowanie sztangą podchwytem': [1.45],
  'Wiosłowanie hantlą z podparciem klatki': [3.2],
  'Wiosłowanie na maszynie neutralnym chwytem': [1.3],
  'Ściąganie izolateralne wąskim chwytem na maszynie': [1.6],
  'Ściąganie drążka jednorącz na wyciągu': [3.2],
  'Pullover na maszynie': [2],
  'Szrugsy na suwnicy Smitha': [0.95],
  'Wiosłowanie sztangą': [1.45],
  'Wiosłowanie Pendlaya': [1.55],
  'Wiosłowanie T-bar': [1.4],
  'Wiosłowanie hantlą': [2.8],
  'Wiosłowanie hantlami na ławce skośnej': [3.2], // z podparciem klatki, bez pomocy nóg i tułowia
  'Szrugsy Kelso': [4.5],
  'Wiosłowanie na maszynie': [1.3],
  'Wiosłowanie na wyciągu siedząc': [1.6],
  'Wiosłowanie jednorącz na wyciągu': [3.2],
  'Przyciąganie na maszynie': [1.3],
  'Ściąganie drążka do klatki': [1.6],
  'Ściąganie drążka podchwytem': [1.6],
  'Ściąganie drążka wąskim chwytem': [1.6],
  'Podciąganie nachwytem': [1.35],
  'Podciąganie podchwytem': [1.3],
  'Podciąganie neutralnym chwytem': [1.32],
  'Pullover na wyciągu': [2.8],
  'Szrugsy ze sztangą': [0.9],
  'Szrugsy z hantlami': [2],
  'Prostowanie grzbietu na ławce rzymskiej': [0.75],

  // Barki: wyciskanie żołnierskie = 1
  'Wyciskanie żołnierskie': [1],
  'Wyciskanie hantli siedząc': [2.4],
  'Wyciskanie hantli nad głowę jednorącz': [2.5],
  'Wyciskanie izolateralne nad głowę na maszynie': [0.85],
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
  'Rotacja wewnętrzna ramienia na wyciągu': [0], // stożek rotatorów, nie mówi nic o sile wyciskania
  'Rotacja zewnętrzna ramienia na wyciągu': [0],

  // Biceps: uginanie ramion ze sztangą stojąc = 1
  'Uginanie ramion ze sztangą stojąc': [1],
  'Uginanie ramion ze sztangą łamaną': [1.05],
  'Uginanie ramion na modlitewniku': [1.15],
  'Uginanie hantli naprzemiennie': [2],
  'Uginanie hantli na ławce skośnej': [2.2],
  'Uginanie koncentryczne': [2.2],
  'Uginanie młotkowe': [1.8],
  'Uginanie młotkowe na ławce skośnej': [2],
  'Uginanie hantli siedząc': [2.1],
  'Uginanie ramion na modlitewniku na maszynie': [1.15],
  'Uginanie bayesian na wyciągu': [2.6], // jedną ręką, ramię za tułowiem
  'Uginanie młotkowe na wyciągu z liną': [1.25],
  'Uginanie ramion na wyciągu': [1.1],
  'Uginanie ramion na maszynie': [1.1],
  'Podciąganie podchwytem wąsko': [0.33],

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
  'Dipy na poręczach': [0.6],
  'Dipy z obciążeniem': [0.6], // masa ciała + obciążenie
  'Dipy na maszynie z talerzami': [0.6],
  'Prostowanie ramion liną znad głowy na wyciągu': [2.2],
  'Prostowanie ramion na maszynie': [1.8],
  'Dipy na ławce': [0.42],
  'Pompki diamentowe': [0.39],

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
  'Russian twist': [0], // masa ciała wchodzi do obciążenia, a skręt nie mówi o sile brzucha z obciążeniem
  'Russian twist z obciążeniem': [0],
  'Brzuszki na ławce skośnej w dół': [0],
  'Brzuszki na ławce skośnej w dół z obciążeniem': [0],
  'Unoszenie kolan w zwisie': [0],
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
  'Prostowanie nóg jednonóż na maszynie': [2.6],
  'Przysiad pendulum': [1.1],
  'Przysiad bułgarski': [2.6],
  'Przysiad goblet': [2.6],
  'Wykroki z hantlami': [2.6],
  'Wykroki ze sztangą': [1.7],
  'Wejścia na podwyższenie': [3],
  'Przywodzenie nóg na maszynie (adduktor)': [0], // przywodziciele to nie czworogłowe

  // Dwugłowe uda: martwy ciąg rumuński = 1
  'Martwy ciąg rumuński': [1],
  'Martwy ciąg na prostych nogach': [1.05],
  'Martwy ciąg rumuński z hantlami': [2.4],
  'Dzień dobry (good morning)': [1.6],
  'Uginanie nóg leżąc': [1.5],
  'Uginanie nóg siedząc': [1.4],
  'Uginanie nóg stojąc jednonóż': [3.5],
  'Uginanie nóg jednonóż na maszynie': [3],
  'Nordic curl': [0],

  // Pośladki: hip thrust ze sztangą = 1
  'Hip thrust ze sztangą': [1],
  'Hip thrust z hantlą': [2.8],
  'Hip thrust na maszynie': [1.1],
  'Martwy ciąg sumo': [1.1],
  'Mostek biodrowy': [0.6], // obciążenie = masa ciała + sztanga, a biodra unoszą tylko część masy ciała
  'Odkopy na maszynie': [1.6],
  'Odkopy na wyciągu': [4],
  'Odwodzenie nogi na maszynie': [1.6],
  'Odwodzenie nogi na wyciągu': [5],
  'Odwodzenie nóg na maszynie (abduktor)': [0], // pośladek średni, nie ten ruch co hip thrust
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
  'Wspięcia na palce jednonóż': [0.8],
};

// mnożnik ćwiczenia albo null, gdy ćwiczenie nie liczy się do ludzika
export function strengthFactor(name) {
  const f = F[name];
  return f && f[0] > 0 ? f[0] : null;
}
