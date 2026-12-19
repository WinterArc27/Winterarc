-- v46: funkcje ekip i pomocnicze tylko dla zalogowanych (niezalogowany nie może ich wywołać przez /rest/v1/rpc).
-- Zalogowani muszą je mieć (wywołują je zasady dostępu i aplikacja). Bezpieczne do ponownego uruchomienia.
revoke execute on function public.is_member(uuid) from anon, public;
revoke execute on function public.is_crewmate(uuid) from anon, public;
revoke execute on function public.can_read_workout(uuid) from anon, public;
revoke execute on function public.can_see_workout(uuid) from anon, public;
revoke execute on function public.new_crew_code() from anon, public;
revoke execute on function public.create_crew(text) from anon, public;
revoke execute on function public.join_crew(text) from anon, public;
revoke execute on function public.leave_crew(uuid) from anon, public;
revoke execute on function public.crew_activity() from anon, public;
revoke execute on function public.my_crewmates() from anon, public;
revoke execute on function public.readable_workouts() from anon, public;
revoke execute on function public.readable_workout_exercises() from anon, public;
grant execute on function public.is_member(uuid), public.is_crewmate(uuid), public.can_read_workout(uuid), public.can_see_workout(uuid),
  public.create_crew(text), public.join_crew(text), public.leave_crew(uuid), public.crew_activity(),
  public.my_crewmates(), public.readable_workouts(), public.readable_workout_exercises() to authenticated;
-- new_crew_code wołana tylko z create_crew (security definer), zalogowani nie potrzebują jej bezpośrednio
revoke execute on function public.new_crew_code() from authenticated;
