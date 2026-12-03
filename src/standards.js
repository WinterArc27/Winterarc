import { canonEx } from './exNames.js';
// Normy siły dla ludzika i wyniku 0–100 (wybór właściciela: wszystko wprost ze Strength Level).
// Źródło: strengthlevel.com, mężczyzna 80 kg, szacowany max (1RM) w kg:
// [Novice, Intermediate, Advanced, Elite] → nasze progi Średniozaawansowany, Zaawansowany, Pro, Bóg
// (poniżej Novice = Nowicjusz). Próg = kg ÷ 80, czyli mnożnik masy ciała.
// Hantle: ciężar jednej hantli. Wyciąg/maszyna: ciężar ze stosu (po układzie bloczków).
// Masa ciała (pompki, dipy, podciąganie…): liczy się masa ciała + dodatek, więc normy powtórzeń
// przeliczone wzorem Epleya (80 × (1 + powt./30)), a normy z obciążeniem jako 80 + dodatek.
// Bez normy na stronie = oszacowane z podobnego ćwiczenia (oznaczone ~).
// null = ćwiczenie nie liczy się do ludzika (czas, dystans, skręty).
const S = {
  // Klatka
  'Wyciskanie sztangi leżąc': [75, 98, 124, 151],
  'Wyciskanie sztangi na skosie dodatnim': [66, 87, 109, 134],
  'Wyciskanie sztangi głową w dół': [79, 104, 133, 164],
  'Wyciskanie hantli leżąc': [28, 40, 53, 68],
  'Wyciskanie hantli na skosie dodatnim': [29, 39, 50, 62],
  'Wyciskanie hantli głową w dół': [28, 40, 53, 68], // ~ leżąc
  'Wyciskanie hantli neutralnym chwytem': [27, 38, 51, 65], // ~
  'Rozpiętki z hantlami': [15, 24, 35, 47],
  'Rozpiętki na skosie dodatnim z hantlami': [17, 26, 37, 49],
  'Pullover z hantlą': [24, 35, 49, 65],
  'Wyciskanie na maszynie': [61, 89, 123, 160],
  'Wyciskanie izolateralne na maszynie': [61, 89, 123, 160], // ~
  'Wyciskanie na skosie dodatnim na maszynie': [54, 78, 108, 141], // ~
  'Wyciskanie na suwnicy Smitha': [72, 95, 120, 148],
  'Wyciskanie na skosie dodatnim na suwnicy Smitha': [63, 84, 106, 130], // ~
  'Rozpiętki na maszynie (pec deck)': [63, 89, 119, 152],
  'Rozpiętki na wyciągach': [19, 36, 58, 84],
  'Krzyżowanie linek wyciągu dolnego': [19, 36, 58, 84], // ~
  'Krzyżowanie linek wyciągu górnego': [19, 36, 58, 84], // ~
  Pompki: [133, 181, 240, 304], // 20 / 38 / 60 / 84 powt.
  'Pompki na skosie': [149, 211, 288, 371], // ~ łatwiejsze
  'Pompki na poręczach': [107, 133, 161, 191], // jak dipy
  // Barki
  'Wyciskanie żołnierskie': [46, 62, 81, 101],
  'Wyciskanie hantli nad głowę siedząc': [25, 34, 44, 54],
  'Wyciskanie hantli nad głowę jednorącz': [22, 31, 42, 54], // ~ stojąc
  'Wyciskanie Arnolda': [16, 24, 34, 44],
  'Unoszenie hantli bokiem': [10, 16, 25, 34],
  'Unoszenie hantli przodem': [10, 17, 27, 38],
  'Odwrotne rozpiętki z hantlami': [9, 17, 29, 42],
  'Przyciąganie sztangi wzdłuż tułowia': [39, 59, 84, 111],
  'Wyciskanie nad głowę na maszynie': [50, 76, 109, 145],
  'Wyciskanie izolateralne nad głowę na maszynie': [50, 76, 109, 145], // ~
  'Wyciskanie nad głowę na suwnicy Smitha': [48, 66, 87, 110], // ~
  'Odwrotne rozpiętki na maszynie': [46, 67, 92, 119],
  'Unoszenie bokiem na maszynie': [41, 61, 84, 111],
  'Face pull': [29, 47, 69, 95],
  'Unoszenie bokiem na wyciągu': [8, 16, 27, 39],
  'Odwodzenie w tył na wyciągu': [10, 22, 39, 60],
  'Rotacja wewnętrzna ramienia na wyciągu': [6, 11, 18, 26], // ~
  'Rotacja zewnętrzna ramienia na wyciągu': [4, 8, 13, 19], // ~
  // Biceps
  'Uginanie ramion ze sztangą stojąc': [33, 46, 63, 80],
  'Uginanie ramion ze sztangą łamaną': [35, 46, 60, 75],
  'Uginanie ramion na modlitewniku': [31, 45, 61, 78],
  'Uginanie hantli naprzemiennie': [14, 22, 32, 42],
  'Uginanie hantli siedząc': [14, 22, 32, 42], // ~
  'Uginanie hantli na ławce skośnej': [14, 20, 26, 33],
  'Uginanie koncentryczne': [14, 22, 30, 40],
  'Uginanie młotkowe': [16, 24, 33, 42],
  'Uginanie młotkowe na ławce skośnej': [14, 21, 28, 36], // ~
  'Uginanie ramion na wyciągu': [33, 51, 73, 98],
  'Uginanie młotkowe na wyciągu z liną': [28, 44, 63, 85],
  'Uginanie bayesian na wyciągu': [14, 22, 32, 43], // ~ jednorącz
  'Uginanie ramion na maszynie': [39, 57, 79, 102],
  'Uginanie ramion na modlitewniku na maszynie': [39, 57, 79, 102], // ~
  'Podciąganie podchwytem wąsko': [96, 114, 135, 155], // jak podciąganie podchwytem
  // Plecy
  'Martwy ciąg': [119, 155, 196, 239],
  'Martwy ciąg z trap barem': [130, 166, 207, 251],
  'Wiosłowanie sztangą': [66, 88, 114, 141],
  'Wiosłowanie Pendlaya': [70, 91, 114, 138],
  'Wiosłowanie sztangą podchwytem': [77, 101, 129, 159],
  'Wiosłowanie T-bar': [58, 82, 111, 143],
  'Szrugsy ze sztangą': [85, 126, 175, 230],
  'Szrugsy na suwnicy Smitha': [85, 126, 175, 230], // ~
  'Szrugsy z hantlami': [28, 44, 63, 84],
  'Szrugsy Kelso': [24, 37, 54, 71], // ~
  'Szrugsy Kelso na T-bar': [48, 74, 108, 142], // ~ (dwie hantle z „Szrugsy Kelso” na jednym gryfie)
  'Wiosłowanie hantlą': [30, 43, 59, 76],
  'Wiosłowanie hantlą z podparciem klatki': [24, 37, 53, 71],
  'Wiosłowanie hantlami na ławce skośnej': [24, 37, 53, 71], // ~
  'Podciąganie nachwytem': [94, 113, 134, 156], // +14 / +33 / +54 / +76 kg
  'Podciąganie neutralnym chwytem': [101, 117, 139, 160], // 8 / 14 / 22 / 30 powt.
  'Podciąganie podchwytem': [96, 114, 135, 155], // +16 / +34 / +55 / +75 kg
  'Prostowanie grzbietu na ławce rzymskiej': [120, 157, 203, 248], // 15 / 29 / 46 / 63 powt.
  'Wiosłowanie na maszynie': [72, 104, 142, 184],
  'Wiosłowanie na maszynie neutralnym chwytem': [72, 104, 142, 184], // ~
  'Przyciąganie na maszynie': [64, 85, 108, 133], // ~ ściąganie
  'Ściąganie izolateralne wąskim chwytem na maszynie': [64, 85, 108, 133], // ~
  'Pullover na maszynie': [34, 54, 77, 104], // ~
  'Ściąganie drążka do klatki': [64, 85, 108, 133],
  'Ściąganie drążka podchwytem': [64, 85, 108, 133], // ~
  'Ściąganie drążka wąskim chwytem': [64, 85, 108, 133], // ~
  'Ściąganie drążka jednorącz na wyciągu': [32, 43, 54, 67], // ~
  'Pullover na wyciągu': [34, 54, 77, 104], // straight-arm pulldown
  'Wiosłowanie na wyciągu siedząc': [65, 87, 112, 140],
  'Wiosłowanie jednorącz na wyciągu': [36, 48, 62, 77], // ~
  // Triceps
  'Wyciskanie sztangi wąskim chwytem': [72, 93, 116, 140],
  'Wyciskanie francuskie': [30, 43, 59, 76],
  'Wyciskanie francuskie hantlami': [12, 21, 31, 42],
  'Prostowanie ramienia hantlą nad głową': [12, 22, 33, 47],
  'Prostowanie ramienia w opadzie z hantlą': [10, 18, 28, 40],
  'Dipy na poręczach': [107, 133, 161, 191], // +27 / +53 / +81 / +111 kg
  'Dipy z obciążeniem': [107, 133, 161, 191],
  'Dipy na ławce': [117, 163, 213, 272], // 14 / 31 / 50 / 72 powt.
  'Pompki diamentowe': [109, 144, 179, 219], // 11 / 24 / 37 / 52 powt.
  'Dipy na maszynie z talerzami': [60, 90, 125, 165], // ~
  'Prostowanie ramion na maszynie': [50, 73, 102, 133],
  'Prostowanie ramion na wyciągu': [36, 56, 80, 107],
  'Prostowanie ramion na wyciągu z drążkiem V': [36, 56, 80, 107], // ~
  'Prostowanie ramion liną na wyciągu': [30, 46, 66, 89],
  'Prostowanie ramion liną znad głowy na wyciągu': [26, 43, 64, 87],
  'Prostowanie ramienia jednorącz na wyciągu': [15, 24, 35, 46], // ~
  // Przedramiona
  'Uginanie nadgarstków': [21, 44, 74, 110],
  'Uginanie nadgarstków z hantlą': [15, 27, 41, 58],
  'Prostowanie nadgarstków': [16, 40, 74, 115],
  'Uginanie odwrotne ze sztangą': [26, 40, 57, 76],
  'Spacer farmera': null,
  'Zwis na drążku': null,
  'Zwis na drążku jednorącz': null,
  // Brzuch
  'Spięcia brzucha na wyciągu klęcząc': [44, 68, 97, 130],
  'Allahy na wyciągu': [44, 68, 97, 130], // ~
  'Spięcia brzucha na maszynie': [49, 76, 109, 146],
  Brzuszki: [139, 213, 299, 395], // 22 / 50 / 82 / 118 powt.
  'Brzuszki na ławce skośnej w dół': [120, 173, 232, 301], // ~
  'Brzuszki na ławce skośnej w dół z obciążeniem': [120, 173, 232, 301], // ~
  'Unoszenie nóg w zwisie': [104, 125, 155, 183], // 9 / 17 / 28 / 38 powt.
  'Unoszenie kolan w zwisie': [104, 133, 171, 211], // 9 / 20 / 34 / 49 powt.
  'Unoszenie nóg leżąc': [112, 157, 213, 277], // 12 / 29 / 50 / 74 powt.
  'Kółko do brzucha (rollout)': [100, 136, 179, 225], // 7 / 21 / 37 / 54 powt.
  Plank: null,
  'Deska boczna': null,
  Rowerek: null,
  'Russian twist': null,
  'Russian twist z obciążeniem': null,
  // Czworogłowe
  'Przysiad ze sztangą': [101, 132, 168, 206],
  'Przysiad przedni': [79, 104, 133, 163],
  'Wykroki ze sztangą': [55, 82, 116, 153],
  'Wykroki z hantlami': [18, 30, 45, 62],
  'Przysiad bułgarski': [22, 33, 47, 63],
  'Przysiad goblet': [26, 41, 59, 80],
  'Wejścia na podwyższenie': [18, 30, 45, 62], // ~ wykroki
  'Hack squat': [102, 152, 213, 280],
  'Prostowanie nóg na maszynie': [72, 103, 140, 180],
  'Prostowanie nóg jednonóż na maszynie': [36, 52, 70, 90], // ~
  'Przysiad na maszynie': [84, 118, 158, 202], // ~ Smith
  'Przysiad na suwnicy Smitha': [84, 118, 158, 202],
  'Przysiad pendulum': [92, 137, 192, 252], // ~
  'Przywodzenie nóg na maszynie (adduktor)': [67, 102, 145, 192],
  'Wypychanie na suwnicy skośnej': [162, 230, 309, 395],
  'Wypychanie jednonóż na suwnicy': [78, 126, 187, 255],
  // Dwugłowe uda
  'Martwy ciąg rumuński': [92, 125, 163, 203],
  'Martwy ciąg na prostych nogach': [94, 130, 170, 215],
  'Martwy ciąg rumuński z hantlami': [30, 44, 61, 79],
  'Dzień dobry (good morning)': [53, 84, 122, 165],
  'Nordic curl': [85, 93, 104, 117], // ~ 2 / 5 / 9 / 14 powt.
  'Uginanie nóg leżąc': [46, 66, 90, 116],
  'Uginanie nóg siedząc': [58, 83, 112, 144],
  'Uginanie nóg jednonóż na maszynie': [29, 42, 56, 72], // ~
  'Uginanie nóg stojąc jednonóż': [25, 46, 73, 105],
  // Pośladki
  'Hip thrust ze sztangą': [96, 149, 213, 285],
  'Hip thrust na maszynie': [96, 149, 213, 285], // ~
  'Hip thrust z hantlą': [96, 149, 213, 285], // ~
  'Martwy ciąg sumo': [135, 174, 218, 265],
  'Przysiad sumo': [26, 41, 59, 80], // ~ goblet
  'Wykroki chodzone': [18, 30, 45, 62], // ~ wykroki
  'Mostek biodrowy': [115, 183, 265, 359], // 13 / 38 / 70 / 104 powt.
  'Odkopy na maszynie': [30, 55, 90, 130], // ~
  'Odwodzenie nóg na maszynie (abduktor)': [63, 95, 135, 179],
  'Odwodzenie nogi na maszynie': [32, 48, 68, 90], // ~
  'Odkopy na wyciągu': [23, 49, 86, 131],
  'Odwodzenie nogi na wyciągu': [8, 18, 32, 48], // ~
  // Łydki
  'Wspięcia na palce stojąc': [88, 141, 207, 282],
  'Wspięcia na palce na maszynie hack': [88, 141, 207, 282], // ~
  'Wspięcia na palce w pochyleniu (donkey)': [24, 56, 94, 138],
  'Wspięcia na palce na suwnicy': [136, 204, 286, 377],
  'Wspięcia na palce siedząc': [57, 93, 138, 188],
  'Wspięcia na palce ze sztangą': [85, 129, 182, 241],
  'Wspięcia na palce z hantlami': [21, 37, 58, 83],
  'Wspięcia na palce jednonóż': [101, 123, 152, 187], // ~ 8 / 16 / 27 / 40 powt.
};

export const STANDARDS = S;
const BW = 80; // normy podane dla 80 kg masy ciała

// Własne ćwiczenia (spoza listy): normy głównego ćwiczenia partii.
const GROUP_REF = {
  Klatka: 'Wyciskanie sztangi leżąc', Plecy: 'Wiosłowanie sztangą', Barki: 'Wyciskanie żołnierskie',
  Biceps: 'Uginanie ramion ze sztangą stojąc', Triceps: 'Wyciskanie francuskie', Przedramiona: 'Uginanie odwrotne ze sztangą',
  Brzuch: 'Spięcia brzucha na wyciągu klęcząc', Czworogłowe: 'Przysiad ze sztangą', 'Dwugłowe uda': 'Martwy ciąg rumuński',
  Pośladki: 'Hip thrust ze sztangą', Łydki: 'Wspięcia na palce stojąc',
};

// wyciąg i maszyna (do priorytetu wolnego ciężaru)
export const isMachine = (equipment) => equipment === 'wyciąg' || equipment === 'maszyna';

// progi ćwiczenia jako mnożniki masy ciała; null = nie liczy się do ludzika
export function exThresholds(name, group) {
  name = canonEx(name);
  const kg = name in S ? S[name] : S[GROUP_REF[group]];
  return kg ? kg.map((v) => v / BW) : null;
}
