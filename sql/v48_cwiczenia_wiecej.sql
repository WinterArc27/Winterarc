-- v48: więcej ćwiczeń siłowych (25 nowych ruchów + 7 popularnych odmian). Bez cardio.
-- Bezpieczne do ponownego uruchomienia (pomija ćwiczenia, które już istnieją).
-- Nowe ćwiczenia nie mają zdjęcia (public/ex/) ani progów do wyniku 0–100 (src/standards.js).
insert into public.exercises (name, name_en, muscle_group, equipment, kind, unilateral)
select v.name, v.name_en, v.muscle_group, v.equipment, v.kind, v.unilateral from (values
  ('Wyciskanie na wyciągach stojąc', 'Standing Cable Chest Press', 'Klatka', 'wyciąg', 'zlozone', true),
  ('Wyciskanie Svend', 'Svend Press', 'Klatka', 'hantle', 'izolowane', false),
  ('Ściąganie prostymi rękami', 'Straight-Arm Pulldown', 'Plecy', 'wyciąg', 'izolowane', false),
  ('Podciąganie australijskie', 'Inverted Row', 'Plecy', 'masa ciała', 'zlozone', false),
  ('Landmine press', 'Landmine Press', 'Barki', 'sztanga', 'zlozone', false),
  ('Y-raise', 'Y-Raise', 'Barki', 'hantle', 'izolowane', true),
  ('Przysiad Zercher', 'Zercher Squat', 'Czworogłowe', 'sztanga', 'zlozone', false),
  ('Sissy squat', 'Sissy Squat', 'Czworogłowe', 'masa ciała', 'izolowane', false),
  ('Glute-ham raise', 'Glute-Ham Raise', 'Dwugłowe uda', 'masa ciała', 'zlozone', false),
  ('Uginanie nóg na piłce', 'Stability Ball Leg Curl', 'Dwugłowe uda', 'masa ciała', 'izolowane', false),
  ('Pull-through na wyciągu', 'Cable Pull-Through', 'Pośladki', 'wyciąg', 'zlozone', false),
  ('Wykroki boczne', 'Lateral Lunge', 'Pośladki', 'hantle', 'zlozone', true),
  ('Wspięcia na piszczele', 'Tibialis Raise', 'Łydki', 'masa ciała', 'izolowane', false),
  ('Wałek do nadgarstków', 'Wrist Roller', 'Przedramiona', 'sztanga', 'izolowane', false),
  ('Dragon flag', 'Dragon Flag', 'Brzuch', 'masa ciała', 'izolowane', false),
  ('Pallof press', 'Pallof Press', 'Brzuch', 'wyciąg', 'izolowane', true),
  ('Wood chop na wyciągu', 'Cable Wood Chop', 'Brzuch', 'wyciąg', 'izolowane', true),
  ('Hollow body hold', 'Hollow Body Hold', 'Brzuch', 'masa ciała', 'izolowane', false),
  ('Kettlebell swing', 'Kettlebell Swing', 'Pośladki', 'hantle', 'zlozone', false),
  ('Turecka pobudka', 'Turkish Get-Up', 'Barki', 'hantle', 'zlozone', true),
  ('Zarzut sztangi (clean)', 'Barbell Clean', 'Plecy', 'sztanga', 'zlozone', false),
  ('Rwanie sztangi (snatch)', 'Barbell Snatch', 'Barki', 'sztanga', 'zlozone', false),
  ('Thruster', 'Barbell Thruster', 'Czworogłowe', 'sztanga', 'zlozone', false),
  ('Burpees', 'Burpee', 'Klatka', 'masa ciała', 'zlozone', false),
  ('Spacer niedźwiedzia', 'Bear Crawl', 'Barki', 'masa ciała', 'zlozone', false),
  ('Ściąganie drążka do klatki na maszynie', 'Lat Pulldown Machine', 'Plecy', 'maszyna', 'zlozone', false),
  ('Wiosłowanie na maszynie z oparciem klatki', 'Chest-Supported Row Machine', 'Plecy', 'maszyna', 'zlozone', false),
  ('Hip thrust jednonóż', 'Single-Leg Hip Thrust', 'Pośladki', 'masa ciała', 'zlozone', true),
  ('Martwy ciąg rumuński jednonóż z hantlą', 'Single-Leg Dumbbell RDL', 'Dwugłowe uda', 'hantle', 'zlozone', true),
  ('Spider curl', 'Spider Curl', 'Biceps', 'hantle', 'izolowane', true),
  ('JM press', 'JM Press', 'Triceps', 'sztanga', 'zlozone', false),
  ('Wyciskanie sztangi nad głowę siedząc', 'Seated Barbell Overhead Press', 'Barki', 'sztanga', 'zlozone', false)
) as v(name, name_en, muscle_group, equipment, kind, unilateral)
where not exists (select 1 from public.exercises x where x.name = v.name and x.owner_id is null);
