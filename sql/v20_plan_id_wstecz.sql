-- v20: starsze treningi (sprzed v19) dostają plan_id treningu z planu o tej samej nazwie (ta sama osoba,
-- bez rozróżniania wielkości liter). Tylko puste plan_id i tylko jednoznaczne dopasowania. Na prośbę właściciela.
-- Bezpieczne do ponownego uruchomienia.
update public.workouts w
set plan_id = p.id
from public.workout_plans p
where w.plan_id is null
  and p.user_id = w.user_id
  and lower(trim(p.name)) = lower(trim(w.name))
  and (select count(*) from public.workout_plans p2
       where p2.user_id = w.user_id and lower(trim(p2.name)) = lower(trim(w.name))) = 1;
