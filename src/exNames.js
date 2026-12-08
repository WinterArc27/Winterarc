// Zmienione nazwy wspólnych ćwiczeń (stara → nowa). Kod działa z obiema, bo baza zmienia się dopiero przy publikacji.
export const RENAMED = {
  'Wypychanie na suwnicy': 'Wypychanie na suwnicy skośnej',
  'Unoszenie hantli w opadzie': 'Odwrotne rozpiętki z hantlami',
  'Wyciskanie hantli siedząc': 'Wyciskanie hantli nad głowę siedząc',
  'Wyciskanie izolateralne na maszynie': 'Wyciskanie izolateralne na maszynie z talerzami',
  'Wyciskanie izolateralne nad głowę na maszynie': 'Wyciskanie izolateralne nad głowę na maszynie z talerzami',
  'Wyciskanie hantli neutralnym chwytem': 'Wyciskanie hantli leżąc', // scalone (v38)
  'Wiosłowanie na maszynie neutralnym chwytem': 'Wiosłowanie na maszynie', // scalone (v38)
  'Pompki na poręczach': 'Dipy na poręczach', // scalone (v38)
  'Dipy z obciążeniem': 'Dipy na poręczach', // scalone (v38)
  'Brzuszki na ławce skośnej w dół z obciążeniem': 'Brzuszki na ławce skośnej w dół', // scalone (v38)
  'Russian twist z obciążeniem': 'Russian twist', // scalone (v38)
  'Wspięcia na palce na maszynie hack': 'Wspięcia na palce stojąc', // scalone (v38)
  'Przyciąganie na maszynie': 'Ściąganie drążka do klatki', // scalone (v37)
  'Wyciskanie sztangi na skosie': 'Wyciskanie sztangi na skosie dodatnim',
  'Wyciskanie hantli na skosie': 'Wyciskanie hantli na skosie dodatnim',
  'Rozpiętki na skosie z hantlami': 'Rozpiętki na skosie dodatnim z hantlami',
  'Wyciskanie na skosie na maszynie': 'Wyciskanie na skosie dodatnim na maszynie',
  'Wyciskanie na skosie na suwnicy Smitha': 'Wyciskanie na skosie dodatnim na suwnicy Smitha',
};
export const canonEx = (name) => RENAMED[name] || name;

// Dodatkowe słowa do wyszukiwarki (nazwy ze Strength Level i dawne nazwy)
const ALIASES = {
  'Martwy ciąg z trap barem': 'Martwy ciąg z hex barem hex bar deadlift',
  'Wiosłowanie sztangą': 'Wiosłowanie w opadzie bent over row',
  'Allahy na wyciągu': 'Spięcia brzucha na wyciągu stojąc standing cable crunch',
  'Wypychanie na suwnicy skośnej': 'Wypychanie na suwnicy sled leg press',
  'Odwrotne rozpiętki z hantlami': 'Unoszenie hantli w opadzie dumbbell reverse fly',
  'Wyciskanie hantli nad głowę siedząc': 'Wyciskanie hantli siedząc',
};
const OLD = Object.fromEntries(Object.entries(RENAMED).map(([a, b]) => [b, a])); // nowa → dawna nazwa (też do wyszukiwania)
export const exSearchText = (e) => {
  const n = canonEx(e.name);
  return `${e.name} ${e.name_en || ''} ${e.owner_id ? '' : `${ALIASES[n] || ''} ${OLD[n] || ''}`}`.toLowerCase();
};
