// Zmienione nazwy wspólnych ćwiczeń (stara → nowa). Kod działa z obiema, bo baza zmienia się dopiero przy publikacji.
export const RENAMED = {
  'Wypychanie na suwnicy': 'Wypychanie na suwnicy skośnej',
  'Unoszenie hantli w opadzie': 'Odwrotne rozpiętki z hantlami',
  'Wyciskanie hantli siedząc': 'Wyciskanie hantli nad głowę siedząc',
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
export const exSearchText = (e) => `${e.name} ${e.name_en || ''} ${e.owner_id ? '' : ALIASES[canonEx(e.name)] || ''}`.toLowerCase();
