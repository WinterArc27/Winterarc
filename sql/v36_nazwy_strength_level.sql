-- v36: trzy wspólne ćwiczenia z nazwami jak na Strength Level (po polsku). Bezpieczne do ponownego uruchomienia.
-- Uruchomić dopiero po publikacji kodu z src/exNames.js (stary kod szuka progów i grafik po starych nazwach).
update exercises set name = 'Wypychanie na suwnicy skośnej', name_en = 'Sled Leg Press'
  where owner_id is null and name = 'Wypychanie na suwnicy';
update exercises set name = 'Odwrotne rozpiętki z hantlami', name_en = 'Dumbbell Reverse Fly'
  where owner_id is null and name = 'Unoszenie hantli w opadzie';
update exercises set name = 'Wyciskanie hantli nad głowę siedząc'
  where owner_id is null and name = 'Wyciskanie hantli siedząc';
update exercises set name = 'Wyciskanie sztangi na skosie dodatnim'
  where owner_id is null and name = 'Wyciskanie sztangi na skosie';
update exercises set name = 'Wyciskanie hantli na skosie dodatnim'
  where owner_id is null and name = 'Wyciskanie hantli na skosie';
update exercises set name = 'Rozpiętki na skosie dodatnim z hantlami'
  where owner_id is null and name = 'Rozpiętki na skosie z hantlami';
update exercises set name = 'Wyciskanie na skosie dodatnim na maszynie'
  where owner_id is null and name = 'Wyciskanie na skosie na maszynie';
update exercises set name = 'Wyciskanie na skosie dodatnim na suwnicy Smitha'
  where owner_id is null and name = 'Wyciskanie na skosie na suwnicy Smitha';
update exercises set name = 'Wyciskanie izolateralne na maszynie z talerzami', name_en = 'Iso-Lateral Plate Loaded Chest Press'
  where owner_id is null and name = 'Wyciskanie izolateralne na maszynie';
update exercises set name = 'Wyciskanie izolateralne nad głowę na maszynie z talerzami', name_en = 'Iso-Lateral Plate Loaded Shoulder Press'
  where owner_id is null and name = 'Wyciskanie izolateralne nad głowę na maszynie';
