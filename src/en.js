// Angielskie teksty aplikacji. Kluczem jest polski tekst z kodu (t('...')).
// Brak wpisu = aplikacja pokaże polski tekst, więc nic się nie wysypie.

export const GROUP_EN = {
  Klatka: 'Chest',
  Plecy: 'Back',
  Barki: 'Shoulders',
  Biceps: 'Biceps',
  Triceps: 'Triceps',
  Przedramiona: 'Forearms',
  Brzuch: 'Abs',
  Czworogłowe: 'Quads',
  'Dwugłowe uda': 'Hamstrings',
  Pośladki: 'Glutes',
  Łydki: 'Calves',
};

export const EQUIP_EN = {
  sztanga: 'Barbell',
  hantle: 'Dumbbells',
  maszyna: 'Machine',
  wyciąg: 'Cable',
  'masa ciała': 'Bodyweight',
};

// formy angielskie: [liczba pojedyncza, mnoga], klucz to polska forma pojedyncza
export const PLURAL_EN = {
  ćwiczenie: ['exercise', 'exercises'],
  trening: ['workout', 'workouts'],
  seria: ['set', 'sets'],
  tydzień: ['week', 'weeks'],
};

export const EN = {
  // nawigacja i tytuły
  Start: 'Home',
  Wyniki: 'Results',
  Trening: 'Workout',
  Ćwiczenia: 'Exercises',
  Ekipa: 'Crew',
  Profil: 'Profile',
  Kalendarz: 'Calendar',
  Dziennik: 'Journal',
  Konto: 'Account',

  // ogólne
  'Ładuję…': 'Loading…',
  'Błąd:': 'Error:',
  Ty: 'You',
  Zapisz: 'Save',
  Anuluj: 'Cancel',
  Zamknij: 'Close',
  Wróć: 'Resume',
  Wstecz: 'Back',
  Gotowe: 'Done',
  'Zapisano.': 'Saved.',
  'Nie udało się zapisać:': 'Could not save:',
  Język: 'Language',
  Wyloguj: 'Log out',
  brak: 'none',

  // logowanie
  Siłownia: 'Gym',
  'Treningi i progres ekipy.': 'Workouts and progress of the crew.',
  Logowanie: 'Log in',
  Rejestracja: 'Sign up',
  'Imię lub ksywka (widoczne dla ekipy)': 'Name or nickname (visible to the crew)',
  'E-mail': 'E-mail',
  'Hasło (min. 6 znaków)': 'Password (min. 6 characters)',
  'Kod zaproszenia (dostajesz go od właściciela)': 'Invite code (you get it from the owner)',
  'Zapamiętaj mnie na tym urządzeniu': 'Remember me on this device',
  'Chwila…': 'One moment…',
  Zaloguj: 'Log in',
  'Załóż konto': 'Create account',
  'Nieprawidłowy kod zaproszenia.': 'Invalid invite code.',

  // start
  'Masz trwający trening. Zastąpić go?': 'You have a workout in progress. Replace it?',
  'Nie masz trwającego treningu.': 'You have no workout in progress.',
  'Zacznij trening': 'Start workout',
  'Trwa trening': 'Workout in progress',
  'w sesji': 'in this session',
  'Ostatnie treningi': 'Recent workouts',
  'Jeszcze nic tu nie ma. Kliknij zielony plus na dole i zacznij pierwszy trening.':
    'Nothing here yet. Tap the green plus at the bottom to start your first workout.',
  Powtórz: 'Repeat',
  objętość: 'volume',

  // regeneracja
  'Gotowość do treningu': 'Training readiness',
  Prawie: 'Almost',
  Regeneruje: 'Recovering',
  'Zapisz pierwszy trening, a pokażę, które partie są już wypoczęte.':
    'Log your first workout and I will show which muscle groups are rested.',
  'Dziś najlepiej:': 'Best today:',
  'Wszystkie partie jeszcze regenerują, dziś lżejszy dzień albo odpoczynek.':
    'All muscle groups are still recovering, so go light today or rest.',
  'bez treningu od {n} dni': 'not trained for {n} days',
  ostatnio: 'last trained',
  'jeszcze ok.': 'still about',
  'Szacunek z czasu i liczby serii, bez uwzględnienia snu i stresu. Traktuj jako podpowiedź.':
    'An estimate from time and number of sets, ignoring sleep and stress. Treat it as a hint.',
  dziś: 'today',
  wczoraj: 'yesterday',
  '{n} dni temu': '{n} days ago',
  '{n} tyg. temu': '{n} wk ago',

  // wyniki
  Rekordy: 'Records',
  'Ranking siły': 'Strength ranking',
  Progres: 'Progress',
  'Rekord ekipy:': 'Crew record:',
  'Twój:': 'Yours:',
  'powt.': 'reps',
  'Brak wyników. Zapisz pierwszy trening, a rekordy pojawią się tutaj.':
    'No results yet. Log your first workout and records will show up here.',
  'Suma szacowanych maksów z wyciskania leżąc, przysiadu i martwego ciągu, podzielona przez masę ciała. Strzałka porównuje z wynikiem sprzed 30 dni.':
    'Sum of estimated 1RMs for bench press, squat and deadlift, divided by body weight. The arrow compares with 30 days ago.',
  'Brak danych. Potrzebna jest waga w profilu i trening z którymś z trzech bojów.':
    'No data yet. You need your weight in the profile and a workout with one of the three lifts.',
  nowy: 'new',
  'Bez wagi w profilu (nie ma ich w rankingu):': 'No weight in profile (not in the ranking):',
  Wyciskanie: 'Bench',
  Przysiad: 'Squat',
  Martwy: 'Deadlift',
  Osoba: 'Person',
  Ostatnie: 'Recent',
  Najsilniejsze: 'Strongest',
  'Ta osoba nie ma jeszcze zapisanych treningów.': 'This person has no logged workouts yet.',
  'Nowy rekord': 'New record',
  'Start: {v}': 'Baseline: {v}',
  'powt. (najlepsza seria)': 'reps (best set)',
  'kg szac. max': 'kg e1RM',
  'Najlepsza seria (powtórzenia)': 'Best set (reps)',
  'Szacowany max na jedno powtórzenie': 'Estimated one-rep max',
  'Przy układzie bloczków N:1 liczymy siłę na uchwycie (ciężar na stosie ÷ N), żeby zmiana układu nie wyglądała jak spadek formy.':
    'With an N:1 pulley setup we use the force at the handle (stack weight ÷ N), so changing the setup does not look like a drop in form.',
  'Ostatnie wpisy': 'Latest entries',
  'Potrzeba co najmniej dwóch treningów z tym ćwiczeniem, żeby narysować wykres.':
    'You need at least two workouts with this exercise to draw a chart.',
  'Wykres progresu': 'Progress chart',

  // ćwiczenia
  'Szukaj ćwiczenia…': 'Search exercises…',
  Wszystkie: 'All',
  'Cały sprzęt': 'All equipment',
  własne: 'custom',
  'Nic nie znaleziono.': 'Nothing found.',
  'Własne ćwiczenie': 'Custom exercise',
  '+ Dodaj własne ćwiczenie': '+ Add custom exercise',
  Nazwa: 'Name',
  'Partia mięśni': 'Muscle group',
  Sprzęt: 'Equipment',
  Typ: 'Type',
  złożone: 'compound',
  izolowane: 'isolation',
  Ćwiczenie: 'Exercise',

  // trening
  'Czas treningu': 'Workout time',
  'Dodaj pierwsze ćwiczenie.': 'Add your first exercise.',
  Seria: 'Set',
  seria: 'set',
  'kg (stos)': 'kg (stack)',
  'Powt.': 'Reps',
  '+ Dodaj serię': '+ Add set',
  '+ Dodaj ćwiczenie': '+ Add exercise',
  '+ Superseria': '+ Superset',
  'Usuń ćwiczenie': 'Remove exercise',
  'Usuń serię': 'Remove set',
  'Opcje ćwiczenia': 'Exercise options',
  'Odhacz serię': 'Mark set done',
  'Cofnij odhaczenie serii': 'Undo set done',
  'Seria rozgrzewkowa, kliknij by zmienić na zwykłą': 'Warm-up set, tap to make it a normal set',
  'Zwykła seria, kliknij by oznaczyć jako rozgrzewkową': 'Normal set, tap to mark as warm-up',
  'Wpisz przynajmniej jedną serię z powtórzeniami.': 'Enter at least one set with reps.',
  'Żadna seria nie jest odhaczona. Zapisać wszystkie wypełnione serie?':
    'No set is ticked. Save all filled-in sets?',
  '{n} wypełnionych serii nie ma ptaszka. Zapisać je też?': '{n} filled-in sets are not ticked. Save them too?',
  'Porzucić ten trening? Wpisane serie przepadną.': 'Discard this workout? Logged sets will be lost.',
  'Zapisuję…': 'Saving…',
  'Zakończ trening': 'Finish workout',
  'Porzuć trening': 'Discard workout',
  'Przerwa minęła': 'Rest is over',
  Przerwa: 'Rest',
  'Kolejna seria': 'Next set',
  Pomiń: 'Skip',
  'Wybierz ćwiczenie': 'Choose exercise',

  // superseria
  Superseria: 'Superset',
  'Runda {n}': 'Round {n}',
  '+ Dodaj rundę': '+ Add round',
  'Superseria: wybierz ćwiczenia': 'Superset: choose exercises',
  'Kolejność w superserii': 'Superset order',
  'Zaznacz dwa lub więcej ćwiczeń. Kolejność ustawisz w następnym kroku.':
    'Select two or more exercises. You will set the order in the next step.',
  'Wybierz co najmniej 2': 'Choose at least 2',
  'Dalej ({n} {w})': 'Next ({n} {w})',
  'Tak będziesz wykonywać ćwiczenia w każdej rundzie. Strzałkami zmienisz kolejność.':
    'This is the order you will do the exercises in every round. Use the arrows to change it.',
  'Przesuń wyżej': 'Move up',
  'Przesuń niżej': 'Move down',
  'Dodaj superserię': 'Add superset',
  'Wykonaj wcześniej': 'Do earlier',
  'Wykonaj później': 'Do later',
  'Wyjmij z superserii': 'Remove from superset',

  // bloczki
  'Układ bloczków': 'Pulley setup',
  'Domyślnie 1:1 (jedna linka). Dotyczy tylko wyciągów i maszyn z bloczkami. W polu kg wpisuj ciężar ze stosu.':
    'Default is 1:1 (single cable). Only applies to cable and pulley machines. Enter the stack weight in the kg field.',
  Układ: 'Setup',
  'Ciężar na stosie': 'Stack weight',
  'Siła na uchwycie': 'Force at handle',
  'To wartości idealne, bez strat mechanicznych. Aplikacja nie przelicza ciężaru między różnymi maszynami ani między wyciągiem a wolnym ciężarem, zmienia tylko to, co sam wybierzesz tutaj.':
    'These are ideal values, without mechanical losses. The app does not convert weight between different machines or between cable and free weights. It only changes what you choose here.',

  // podgląd treningu
  'Twój trening': 'Your workout',
  'czas treningu': 'workout time',
  rozgrzewka: 'warm-up',
  najlepsza: 'best',

  // ekipa i kalendarz
  Aktywność: 'Activity',
  Tydzień: 'Week',
  'Nikt jeszcze nic nie zapisał. Pierwszy trening wpada tutaj.': 'Nobody has logged anything yet. The first workout lands here.',
  REKORD: 'RECORD',
  'Ranking od poniedziałku do niedzieli. Liczy się liczba treningów, potem serie i objętość. Seria to kolejne tygodnie z co najmniej jednym treningiem.':
    'Ranking from Monday to Sunday. Number of workouts counts first, then sets and volume. A streak is consecutive weeks with at least one workout.',
  '{n} {w} z rzędu': '{n} {w} in a row',
  'bez serii': 'no streak',
  'Cała ekipa': 'Whole crew',
  'Tylko ja': 'Only me',
  'Poprzedni miesiąc': 'Previous month',
  'Następny miesiąc': 'Next month',
  'treningi:': 'workouts:',
  'bez treningów': 'no workouts',
  'W tym miesiącu:': 'This month:',
  'w tym twoich': 'of which yours',
  'Tego dnia nikt nie trenował.': 'Nobody trained on this day.',
  trening: 'workout',

  // dziennik
  'Nie udało się wczytać dziennika:': 'Could not load the journal:',
  'Wpisz sen albo kroki.': 'Enter sleep or steps.',
  'Sen nie może być dłuższy niż 24 godziny.': 'Sleep cannot be longer than 24 hours.',
  Dzień: 'Day',
  'Sen (godziny)': 'Sleep (hours)',
  'np. 7,5': 'e.g. 7.5',
  Kroki: 'Steps',
  'np. 8000': 'e.g. 8000',
  'Wpisy widzisz tylko ty, nikt z ekipy ich nie zobaczy.': 'Only you can see these entries, nobody in the crew can.',
  'Ostatnie 7 dni': 'Last 7 days',
  'średni sen': 'average sleep',
  'średnio kroków': 'average steps',
  Wpisy: 'Entries',
  'h snu': 'h of sleep',
  kroków: 'steps',

  // profil
  'Imię lub ksywka': 'Name or nickname',
  'Masa ciała (kg), potrzebna do rankingu siły': 'Body weight (kg), needed for the strength ranking',
  'np. 82,5': 'e.g. 82.5',
  'Twoja waga nie jest nigdzie wyświetlana innym, służy tylko do wyliczenia rankingu.':
    'Your weight is never shown to others, it is only used to calculate the ranking.',
};
