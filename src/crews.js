// Ekipy (v42): każdy może być w kilku ekipach; dołączenie kodem, założenie nowej, wyjście.
// Wybrana ekipa w zakładce Ekipa i w rankingu jest pamiętana na tym urządzeniu.
import { supabase } from './supabase';

const SEL = 'silownia_crew';
const LAST_SHARE = 'silownia_share_crews';
let cache = null;
const subs = new Set();

const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* brak localStorage nie psuje działania */
  }
};

// [{ id, name, code, owner, members: [user_id], active }]: najaktywniejsza ekipa pierwsza
// (treningi udostępnione ekipie w ostatnich 30 dniach), przy remisie po nazwie
export function fetchCrews(force = false) {
  if (cache && !force) return cache;
  cache = Promise.all([supabase.from('crews').select('id,name,code,crew_members(user_id,joined_at)'), supabase.rpc('crew_activity')]).then(
    ([{ data, error }, act]) => {
      if (error) {
        cache = null;
        return [];
      }
      const n = Object.fromEntries((act.data || []).map((x) => [x.crew_id, Number(x.n) || 0]));
      return (data || [])
        .map((c) => ({
          id: c.id,
          name: c.name,
          code: c.code,
          members: (c.crew_members || []).map((m) => m.user_id),
          joined: Object.fromEntries((c.crew_members || []).map((m) => [m.user_id, m.joined_at])), // pierwsze dołączenie każdej osoby
          active: n[c.id] || 0,
        }))
        .sort((a, b) => b.active - a.active || a.name.localeCompare(b.name, 'pl'));
    }
  );
  return cache;
}

const changed = () => {
  cache = null;
  subs.forEach((f) => f());
};
export const onCrewsChange = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function selectedCrew(crews) {
  const id = read(SEL);
  return crews.find((c) => c.id === id) || crews[0] || null;
}
export function selectCrew(id) {
  write(SEL, id);
  subs.forEach((f) => f());
}

// ekipy zaznaczone przy ostatnim udostępnianiu (domyślne przy następnym treningu)
export function lastShareCrews(crews) {
  let ids = [];
  try {
    ids = JSON.parse(read(LAST_SHARE) || '[]');
  } catch {
    ids = [];
  }
  const ok = ids.filter((id) => crews.some((c) => c.id === id));
  if (ok.length) return ok;
  const sel = selectedCrew(crews);
  return sel ? [sel.id] : [];
}
export const rememberShareCrews = (ids) => write(LAST_SHARE, JSON.stringify(ids));

const msg = (e) => (/kodem|kod/i.test(e?.message || '') ? 'Nie ma ekipy z takim kodem.' : 'Nie udało się. Spróbuj jeszcze raz.');

export async function createCrew(name) {
  const { data, error } = await supabase.rpc('create_crew', { p_name: name });
  if (error) return { error: msg(error) };
  selectCrew(data.id);
  changed();
  return { crew: data };
}
export async function joinCrew(code) {
  const { data, error } = await supabase.rpc('join_crew', { p_code: code });
  if (error) return { error: msg(error) };
  selectCrew(data.id);
  changed();
  return { crew: data };
}
export async function renameCrew(id, name) {
  const { error } = await supabase.from('crews').update({ name: name.trim().slice(0, 40) }).eq('id', id);
  if (!error) changed();
  return error;
}
// wyjście: członkostwo uśpione (po powrocie wszystko jak przed wyjściem); ostatnia osoba = ekipa znika sama
export async function leaveCrew(id) {
  const { error } = await supabase.rpc('leave_crew', { p_crew: id });
  if (!error) changed();
  return error;
}

// dane jednej ekipy: tylko jej członkowie; feed = treningi udostępnione tej ekipie (z jej opisem)
export function crewData(data, crew) {
  if (!data || !crew) return data;
  const ids = new Set(crew.members);
  return {
    ...data,
    profiles: data.profiles.filter((p) => ids.has(p.id)),
    workouts: data.workouts.filter((w) => ids.has(w.user_id)),
  };
}
// trening w feedzie tej ekipy? (starsze, bez wskazanej ekipy: tak)
export function sharedTo(w, crewId) {
  const wc = w.workout_crews || [];
  return wc.length === 0 || wc.some((x) => x.crew_id === crewId);
}
// opis dla tej ekipy (pusty = zwykły opis treningu)
export function noteFor(w, crewId) {
  const x = (w.workout_crews || []).find((c) => c.crew_id === crewId);
  return x?.note ?? w.note;
}

// „wydarzenia” ekipy (feed, kalendarz, tydzień, wyzwania): tylko od mojego pierwszego dołączenia do tej ekipy;
// moje własne treningi zawsze. Rankingi i porównania siły liczą całe wyniki osób (bez tego filtra).
export function sinceJoin(data, crew, meId) {
  const since = crew?.joined?.[meId] ? new Date(crew.joined[meId]).getTime() : 0;
  if (!data || !since) return data;
  return { ...data, workouts: data.workouts.filter((w) => w.user_id === meId || new Date(w.started_at).getTime() >= since) };
}
