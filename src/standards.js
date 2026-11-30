// Normy siły dla ludzika i wyniku 0–100 (wybór właściciela: normy zamiast stałych 50%/70%).
// Normy dotyczą wolnych ciężarów i masy ciała; wyciąg i maszyna – patrz EQUIP_FACTOR niżej.
// Źródło: strengthlevel.com, mężczyzna 80 kg, poziom Advanced (1RM). Liczba = norma ćwiczenia
// ÷ norma wyciskania sztangi leżąc (124 kg). Progi ćwiczenia = progi klatki [1; 1,35; 1,7; 2] × ta liczba.
// Hantle: ciężar jednej hantli (tak liczy strengthlevel). Wyciąg i maszyna: ciężar po układzie bloczków.
// Masa ciała (pompki, dipy, podciąganie…): liczy się masa ciała + dodatek; dla tych ćwiczeń normy
// powtórzeń / obciążenia dodatkowego przeliczone na tę samą skalę.
// Bez normy w źródle = oszacowane z podobnego ćwiczenia (oznaczone ~).
// null = ćwiczenie nie liczy się do ludzika (czas, dystans, skręty).
export const EX_FACTOR = {
  // Klatka
  'Wyciskanie sztangi leżąc': 1, // 124
  'Wyciskanie sztangi na skosie': 0.88, // 109
  'Wyciskanie sztangi głową w dół': 1.07, // 133
  'Wyciskanie hantli leżąc': 0.43, // 53 / hantla
  'Wyciskanie hantli na skosie': 0.4, // 50 / hantla
  'Wyciskanie hantli głową w dół': 0.43, // ~
  'Wyciskanie hantli neutralnym chwytem': 0.41, // ~
  'Rozpiętki z hantlami': 0.28, // 35
  'Rozpiętki na skosie z hantlami': 0.25, // ~
  'Pullover z hantlą': 0.4, // 49
  'Wyciskanie na maszynie': 0.99, // chest press 123
  'Wyciskanie izolateralne na maszynie': 0.99, // ~
  'Wyciskanie na skosie na maszynie': 0.88, // ~
  'Wyciskanie na suwnicy Smitha': 1, // ~
  'Wyciskanie na skosie na suwnicy Smitha': 0.88, // ~
  'Rozpiętki na maszynie (pec deck)': 0.96, // 119
  'Rozpiętki na wyciągach': 0.47, // cable fly 58
  'Krzyżowanie linek wyciągu dolnego': 0.47, // ~
  'Krzyżowanie linek wyciągu górnego': 0.47, // ~
  Pompki: 1.94, // 60 powt. = Advanced
  'Pompki na skosie': 2.2, // ~ łatwiejsze
  'Pompki na poręczach': 1.3, // jak dipy
  // Barki
  'Wyciskanie żołnierskie': 0.65, // 81
  'Wyciskanie hantli siedząc': 0.34, // 42 / hantla
  'Wyciskanie hantli nad głowę jednorącz': 0.34, // ~
  'Wyciskanie Arnolda': 0.27, // 34
  'Unoszenie hantli bokiem': 0.2, // 25
  'Unoszenie hantli przodem': 0.22, // 27
  'Unoszenie hantli w opadzie': 0.23, // 29
  'Przyciąganie sztangi wzdłuż tułowia': 0.68, // 84
  'Wyciskanie nad głowę na maszynie': 0.88, // 109
  'Wyciskanie izolateralne nad głowę na maszynie': 0.88, // ~
  'Wyciskanie nad głowę na suwnicy Smitha': 0.7, // ~
  'Odwrotne rozpiętki na maszynie': 0.6, // ~
  'Unoszenie bokiem na maszynie': 0.5, // ~
  'Face pull': 0.56, // 69
  'Unoszenie bokiem na wyciągu': 0.22, // 27
  'Odwodzenie w tył na wyciągu': 0.18, // ~
  'Rotacja wewnętrzna ramienia na wyciągu': 0.15, // ~
  'Rotacja zewnętrzna ramienia na wyciągu': 0.12, // ~
  // Biceps
  'Uginanie ramion ze sztangą stojąc': 0.51, // 63
  'Uginanie ramion ze sztangą łamaną': 0.48, // EZ 60
  'Uginanie ramion na modlitewniku': 0.49, // 61
  'Uginanie hantli naprzemiennie': 0.26, // 32 / hantla
  'Uginanie hantli siedząc': 0.26, // ~
  'Uginanie hantli na ławce skośnej': 0.23, // ~
  'Uginanie koncentryczne': 0.24, // 30
  'Uginanie młotkowe': 0.27, // 33
  'Uginanie młotkowe na ławce skośnej': 0.24, // ~
  'Uginanie ramion na wyciągu': 0.59, // 73
  'Uginanie młotkowe na wyciągu z liną': 0.59, // ~
  'Uginanie bayesian na wyciągu': 0.27, // ~ jednorącz
  'Uginanie ramion na maszynie': 0.55, // ~
  'Uginanie ramion na modlitewniku na maszynie': 0.5, // ~
  'Podciąganie podchwytem wąsko': 1.1, // ~ podciąganie
  // Plecy
  'Martwy ciąg': 1.58, // 196
  'Martwy ciąg z trap barem': 1.67, // 207
  'Wiosłowanie sztangą': 0.92, // 114
  'Wiosłowanie Pendlaya': 0.92, // 114
  'Wiosłowanie sztangą podchwytem': 0.95, // ~
  'Wiosłowanie T-bar': 0.9, // 111
  'Szrugsy ze sztangą': 1.41, // 175
  'Szrugsy na suwnicy Smitha': 1.41, // ~
  'Szrugsy z hantlami': 0.51, // 63 / hantla
  'Szrugsy Kelso': 0.45, // ~
  'Wiosłowanie hantlą': 0.48, // 59
  'Wiosłowanie hantlą z podparciem klatki': 0.42, // ~
  'Wiosłowanie hantlami na ławce skośnej': 0.42, // ~
  'Podciąganie nachwytem': 1.08, // +54 kg = Advanced
  'Podciąganie neutralnym chwytem': 1.1, // ~
  'Podciąganie podchwytem': 1.1, // ~
  'Prostowanie grzbietu na ławce rzymskiej': 1.2, // ~
  'Wiosłowanie na maszynie': 1.15, // 142
  'Wiosłowanie na maszynie neutralnym chwytem': 1.15, // ~
  'Przyciąganie na maszynie': 0.87, // ~ jak ściąganie
  'Ściąganie izolateralne wąskim chwytem na maszynie': 0.87, // ~
  'Pullover na maszynie': 0.7, // ~
  'Ściąganie drążka do klatki': 0.87, // 108
  'Ściąganie drążka podchwytem': 0.87, // ~
  'Ściąganie drążka wąskim chwytem': 0.87, // ~
  'Ściąganie drążka jednorącz na wyciągu': 0.45, // ~
  'Pullover na wyciągu': 0.44, // ~
  'Wiosłowanie na wyciągu siedząc': 0.9, // 112
  'Wiosłowanie jednorącz na wyciągu': 0.48, // ~
  // Triceps
  'Wyciskanie sztangi wąskim chwytem': 0.94, // 116
  'Wyciskanie francuskie': 0.48, // 59
  'Wyciskanie francuskie hantlami': 0.22, // ~ / hantla
  'Prostowanie ramienia hantlą nad głową': 0.27, // 33
  'Prostowanie ramienia w opadzie z hantlą': 0.23, // 28
  'Dipy na poręczach': 1.3, // +81 kg = Advanced
  'Dipy z obciążeniem': 1.3, // ~
  'Dipy na ławce': 1.6, // ~ łatwiejsze
  'Pompki diamentowe': 1.55, // ~
  'Dipy na maszynie z talerzami': 1.3, // ~
  'Prostowanie ramion na maszynie': 0.65, // ~
  'Prostowanie ramion na wyciągu': 0.65, // 80
  'Prostowanie ramion na wyciągu z drążkiem V': 0.65, // ~
  'Prostowanie ramion liną na wyciągu': 0.6, // ~
  'Prostowanie ramion liną znad głowy na wyciągu': 0.55, // ~
  'Prostowanie ramienia jednorącz na wyciągu': 0.3, // ~
  // Przedramiona
  'Uginanie nadgarstków': 0.6, // 74
  'Uginanie nadgarstków z hantlą': 0.3, // ~
  'Prostowanie nadgarstków': 0.4, // ~
  'Uginanie odwrotne ze sztangą': 0.46, // 57
  'Spacer farmera': null,
  'Zwis na drążku': null,
  'Zwis na drążku jednorącz': null,
  // Brzuch
  'Spięcia brzucha na wyciągu klęcząc': 0.78, // 97
  'Allahy na wyciągu': 0.78, // ~
  'Spięcia brzucha na maszynie': 0.8, // ~
  Brzuszki: 1.72, // ~
  'Brzuszki na ławce skośnej w dół': 1.6, // ~
  'Brzuszki na ławce skośnej w dół z obciążeniem': 1.6, // ~
  'Unoszenie nóg w zwisie': 1.2, // ~
  'Unoszenie kolan w zwisie': 1.5, // ~
  'Unoszenie nóg leżąc': 1.7, // ~
  'Kółko do brzucha (rollout)': 1.1, // ~
  Plank: null,
  'Deska boczna': null,
  Rowerek: null,
  'Russian twist': null,
  'Russian twist z obciążeniem': null,
  // Czworogłowe
  'Przysiad ze sztangą': 1.35, // 168
  'Przysiad przedni': 1.07, // 133
  'Wykroki ze sztangą': 0.94, // 116
  'Wykroki z hantlami': 0.36, // 45 / hantla
  'Przysiad bułgarski': 0.38, // 47
  'Przysiad goblet': 0.48, // 59
  'Wejścia na podwyższenie': 0.36, // ~
  'Hack squat': 1.72, // 213
  'Prostowanie nóg na maszynie': 1.13, // 140
  'Prostowanie nóg jednonóż na maszynie': 0.56, // ~
  'Przysiad na maszynie': 1.5, // ~
  'Przysiad na suwnicy Smitha': 1.35, // ~
  'Przysiad pendulum': 1.6, // ~
  'Przywodzenie nóg na maszynie (adduktor)': 1.17, // 145
  'Wypychanie na suwnicy': 2.49, // 309
  'Wypychanie jednonóż na suwnicy': 1.25, // ~
  // Dwugłowe uda
  'Martwy ciąg rumuński': 1.31, // 163
  'Martwy ciąg na prostych nogach': 1.37, // 170
  'Martwy ciąg rumuński z hantlami': 0.49, // 61 / hantla
  'Dzień dobry (good morning)': 0.98, // 122
  'Nordic curl': 0.86, // ~
  'Uginanie nóg leżąc': 0.73, // 90
  'Uginanie nóg siedząc': 0.9, // 112
  'Uginanie nóg jednonóż na maszynie': 0.4, // ~
  'Uginanie nóg stojąc jednonóż': 0.4, // ~
  // Pośladki
  'Hip thrust ze sztangą': 1.72, // 213
  'Hip thrust na maszynie': 1.72, // ~
  'Hip thrust z hantlą': 1.72, // ~
  'Martwy ciąg sumo': 1.76, // 218
  'Przysiad sumo': 0.5, // ~
  'Wykroki chodzone': 0.36, // ~
  'Mostek biodrowy': 1.3, // ~
  'Odkopy na maszynie': 0.6, // ~
  'Odwodzenie nóg na maszynie (abduktor)': 1.09, // 135
  'Odwodzenie nogi na maszynie': 0.5, // ~
  'Odkopy na wyciągu': 0.3, // ~
  'Odwodzenie nogi na wyciągu': 0.2, // ~
  // Łydki
  'Wspięcia na palce stojąc': 1.67, // 207
  'Wspięcia na palce na maszynie hack': 1.67, // ~
  'Wspięcia na palce w pochyleniu (donkey)': 1.67, // ~
  'Wspięcia na palce na suwnicy': 2, // ~
  'Wspięcia na palce siedząc': 1.11, // 138
  'Wspięcia na palce ze sztangą': 1.47, // 182
  'Wspięcia na palce z hantlami': 0.47, // 58 / hantla
  'Wspięcia na palce jednonóż': 1.2, // ~
};

// Własne ćwiczenia (spoza listy): mnożnik partii (dawne proporcje progów partii do klatki).
export const GROUP_FACTOR = {
  Klatka: 1, Plecy: 1.8, Barki: 0.68, Biceps: 0.48, Triceps: 0.88, Przedramiona: 0.44,
  Brzuch: 0.4, Czworogłowe: 1.44, 'Dwugłowe uda': 1.36, Pośladki: 1.6, Łydki: 1.28,
};

// Wyciąg i maszyna (decyzja właściciela, „stara zasada”): siła liczy się jako 50% (wyciąg) / 70% (maszyna)
// ciężaru po układzie bloczków i porównuje się z głównym wolnym ciężarem partii (GROUP_FACTOR),
// a nie z normami maszyn (w normach wyciągi wychodziły mocniej niż sztanga).
export const EQUIP_FACTOR = { wyciąg: 0.5, maszyna: 0.7 };

export const isMachine = (equipment) => equipment in EQUIP_FACTOR;

// mnożnik ćwiczenia; null = nie liczy się do ludzika
export function exFactor(name, group, equipment) {
  const eq = EQUIP_FACTOR[equipment];
  if (eq) return GROUP_FACTOR[group] ? GROUP_FACTOR[group] / eq : null;
  if (name in EX_FACTOR) return EX_FACTOR[name];
  return GROUP_FACTOR[group] ?? null;
}
