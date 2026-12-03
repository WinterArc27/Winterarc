-- v36: trzy wspólne ćwiczenia z nazwami jak na Strength Level (po polsku). Bezpieczne do ponownego uruchomienia.
-- Uruchomić dopiero po publikacji kodu z src/exNames.js (stary kod szuka progów i grafik po starych nazwach).
update exercises set name = 'Wypychanie na suwnicy skośnej', name_en = 'Sled Leg Press'
  where owner_id is null and name = 'Wypychanie na suwnicy';
update exercises set name = 'Odwrotne rozpiętki z hantlami', name_en = 'Dumbbell Reverse Fly'
  where owner_id is null and name = 'Unoszenie hantli w opadzie';
update exercises set name = 'Wyciskanie hantli nad głowę siedząc'
  where owner_id is null and name = 'Wyciskanie hantli siedząc';
