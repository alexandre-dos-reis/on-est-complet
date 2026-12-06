// État partagé de l'app + actions Supabase. `app` et `form` sont des stores Solid :
// les composants les lisent directement (`app.houseId`) et seules les expressions
// qui lisent une valeur se mettent à jour quand `setApp` / `setForm` la modifient.
//
// Solid 2 : une écriture n'est visible en lecture qu'après le prochain « flush »
// (micro-tâche). Dans une même fonction, on ne relit donc jamais ce qu'on vient
// d'écrire : on passe la valeur en paramètre ou on la garde dans une variable.
//
// Ces stores sont au niveau du module : suffisant pour une app 100 % navigateur.
// Avec du SSR, il faudrait les créer dans un contexte (un état par requête).
import { createStore, flush, onSettled } from "solid-js";
import type { User } from "@supabase/supabase-js";
import type { House, HouseholdMember, MealChoice, MemberType, Room, Stay } from "./types.ts";
import { sb } from "./supabase.ts";
import { getDatesBetween } from "./format.ts";

const STORAGE_TAB_KEY = "on_est_complet_active_tab";
export const VALID_TABS = ["planning", "calendar", "stays", "household"] as const;
export type Tab = (typeof VALID_TABS)[number];

export interface DayPopoverAnchor {
  date: string;
  cellLeft: number;
  cellRight: number;
  cellTop: number;
}

export interface AppState {
  user: User | null;
  accountName: string;
  houses: House[];
  rooms: Room[];
  members: HouseholdMember[];
  stays: Stay[];
  houseId: string;
  tab: Tab;
  flash: string;
  error: string;
  summaryStayId: string | null;
  dayPopover: DayPopoverAnchor | null;
}

export interface StayForm {
  open: boolean;
  editingId: string | null;
  start: string;
  end: string;
  notes: string;
  attendeeIds: string[];
  roomIds: string[];
  // { "2026-03-01": { lu: true, di: false } } ; une date absente = les deux repas cochés
  meals: Record<string, MealChoice>;
}

export const [app, setApp] = createStore<AppState>({
  user: null,
  accountName: "",
  houses: [],
  rooms: [],
  members: [],
  stays: [],
  houseId: "",
  tab: "planning",
  flash: "",
  error: "",
  summaryStayId: null,
  dayPopover: null
});

export const [form, setForm] = createStore<StayForm>({
  open: false,
  editingId: null,
  start: "",
  end: "",
  notes: "",
  attendeeIds: [],
  roomIds: [],
  meals: {}
});

export function selectedHouse(id: string = app.houseId): House | null {
  return app.houses.find(h => h.id === id) || null;
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

export function showMsg(text: string, isError = false) {
  if (isError) {
    setApp(s => { s.error = text; });
    return;
  }
  clearTimeout(flashTimer);
  setApp(s => { s.flash = text || ""; });
  if (text) flashTimer = setTimeout(() => setApp(s => { s.flash = ""; }), 5000);
}

export function closeDayPopover() {
  if (app.dayPopover) setApp(s => { s.dayPopover = null; });
}

export function switchTab(tab: string, persist = true) {
  const target: Tab = (VALID_TABS as readonly string[]).includes(tab) ? (tab as Tab) : "planning";
  if (persist) {
    try { window.localStorage.setItem(STORAGE_TAB_KEY, target); } catch (_e) {}
  }
  if (target !== "planning") closeDayPopover();
  setApp(s => { s.tab = target; });
}

// --- Auth -----------------------------------------------------------------

export async function signIn(email: string, password: string) {
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) showMsg(error.message, true);
}

export async function signUp(email: string, password: string) {
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return showMsg(error.message, true);
  if (data.user) {
    await sb.from("profiles").upsert({ id: data.user.id, account_name: email.split("@")[0] });
  }
  showMsg("Compte créé ! Si la confirmation par e-mail est active, vérifie ta boîte mail, sinon connecte-toi.");
}

export async function signOut() {
  setApp(s => { s.dayPopover = null; s.summaryStayId = null; });
  await sb.auth.signOut();
}

export async function initApp(user: User) {
  if (app.user?.id === user.id && app.houses.length > 0) return;
  setApp(s => { s.user = user; });

  await sb.from("profiles").upsert(
    { id: user.id, account_name: (user.email ?? "").split("@")[0] },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const [{ data: h }, { data: r }, { data: p }, { data: m }] = await Promise.all([
    sb.from("houses").select("*").order("name"),
    sb.from("rooms").select("*").order("sort_order"),
    sb.from("profiles").select("*").eq("id", user.id).single(),
    sb.from("household_members").select("*").eq("profile_id", user.id).order("sort_order")
  ]);

  const houses = h || [];
  const members = m || [];
  const houseId = houses.some(x => x.id === app.houseId) ? app.houseId : houses[0]?.id || "";
  setApp(s => {
    s.houses = houses;
    s.rooms = r || [];
    s.members = members;
    s.accountName = p?.account_name || "";
  });
  // changeHouse relit `app.houses` tout de suite : on applique les écritures d'abord.
  flush();

  let savedTab = "planning";
  try { savedTab = window.localStorage.getItem(STORAGE_TAB_KEY) || "planning"; } catch (_e) {}
  switchTab(savedTab, false);

  setForm(f => { f.attendeeIds = members.map(x => x.id); });
  await changeHouse(houseId);
}

// --- Foyer ----------------------------------------------------------------

export async function saveProfile(name: string) {
  if (!app.user) return;
  if (!name) return showMsg("Merci d'indiquer un nom de foyer.", true);
  const { error } = await sb.from("profiles").upsert({ id: app.user.id, account_name: name });
  if (error) showMsg(error.message, true);
  else showMsg("Nom du foyer enregistré.");
}

/** Renvoie true si le membre a été ajouté. */
export async function addHouseholdMember(first_name: string, member_type: MemberType): Promise<boolean> {
  if (!app.user) return false;
  if (!first_name) {
    showMsg("Merci d'indiquer un prénom.", true);
    return false;
  }
  const { data, error } = await sb.from("household_members").insert({
    profile_id: app.user.id,
    first_name,
    member_type,
    sort_order: app.members.length + 1
  }).select().single();
  if (error) {
    showMsg(error.message, true);
    return false;
  }
  const ids = [...app.members.map(x => x.id), data.id];
  setApp(s => { s.members.push(data); });
  if (!form.editingId) setForm(f => { f.attendeeIds = ids; });
  return true;
}

export async function deleteHouseholdMember(id: string) {
  const { error } = await sb.from("household_members").delete().eq("id", id);
  if (error) return showMsg(error.message, true);
  const remaining = app.members.filter(m => m.id !== id);
  setApp(s => { s.members = remaining; });
  if (!form.editingId) setForm(f => { f.attendeeIds = remaining.map(x => x.id); });
}

// --- Séjours --------------------------------------------------------------

export async function changeHouse(id: string) {
  setApp(s => { s.houseId = id; });
  if (!selectedHouse(id)) return;
  closeDayPopover();
  if (form.editingId) cancelEditStay(false);
  setForm(f => { f.roomIds = []; f.meals = {}; });
  await loadAllStays();
}

export async function loadAllStays() {
  const { data, error } = await sb
    .from("stays")
    .select("*, houses(id, name, has_meals), profiles(account_name), stay_attendees(*), stay_rooms(room_id, rooms(name)), stay_meals(*)")
    .order("start_date", { ascending: true });
  if (error) return showMsg(error.message, true);
  setApp(s => { s.stays = data || []; });
}

export function startEditStay(stayId: string) {
  const stay = app.stays.find(s => s.id === stayId);
  if (!stay || stay.profile_id !== app.user?.id) return;

  if (stay.house_id && stay.house_id !== app.houseId) setApp(s => { s.houseId = stay.house_id; });

  setForm(f => {
    f.editingId = stay.id;
    f.start = stay.start_date;
    f.end = stay.end_date;
    f.notes = stay.notes || "";
    f.attendeeIds = (stay.stay_attendees || []).map(a => a.household_member_id).filter((id): id is string => !!id);
    f.roomIds = (stay.stay_rooms || []).map(r => r.room_id);
    f.meals = Object.fromEntries(
      (stay.stay_meals || []).map(m => [m.meal_date, { lu: m.lunch_count > 0, di: m.dinner_count > 0 }])
    );
    f.open = true;
  });

  switchTab("calendar");
  // Une fois le formulaire affiché (après le prochain rendu), on fait défiler jusqu'à lui.
  onSettled(() => {
    document.getElementById("stay-form-card")?.scrollIntoView({ behavior: "smooth" });
  });
}

export function cancelEditStay(resetUi = true) {
  const attendeeIds = app.members.map(x => x.id);
  setForm(f => {
    f.editingId = null;
    if (resetUi) {
      f.start = "";
      f.end = "";
      f.notes = "";
      f.roomIds = [];
      f.meals = {};
      f.attendeeIds = attendeeIds;
    }
    f.open = false;
  });
}

export async function saveStay() {
  const house = selectedHouse();
  const user = app.user;
  if (!house || !user) return;
  const { start: start_date, end: end_date } = form;
  const notes = form.notes.trim() || null;

  if (!start_date || !end_date) {
    return showMsg("Merci de renseigner une date d'arrivée et une date de départ.", true);
  }
  if (end_date < start_date) {
    return showMsg("La date de départ doit être postérieure ou égale à la date d'arrivée.", true);
  }

  const selectedAttendees = app.members.filter(m => form.attendeeIds.includes(m.id));
  if (!selectedAttendees.length) {
    return showMsg("Merci de sélectionner au moins une personne présente sur ce séjour.", true);
  }

  // Seules les chambres de la maison sélectionnée comptent (comme les cases affichées).
  const selectedRooms = app.rooms
    .filter(r => r.house_id === house.id && form.roomIds.includes(r.id))
    .map(r => r.id);
  if (!selectedRooms.length) {
    return showMsg("Sélectionne au moins une chambre pour ce séjour.", true);
  }

  const attendeesCount = selectedAttendees.length || 1;
  const editingId = form.editingId;
  let stayId = editingId;
  // Copies simples : les stores sont des proxies, on ne les envoie pas tels quels à Supabase.
  const attendeeRows = selectedAttendees.map(m => ({ id: m.id, first_name: m.first_name, member_type: m.member_type }));
  const mealChoices = Object.fromEntries(Object.entries(form.meals).map(([d, m]) => [d, { lu: m.lu, di: m.di }]));

  if (editingId) {
    const { error: updErr } = await sb.from("stays")
      .update({ house_id: house.id, start_date, end_date, notes })
      .eq("id", editingId);
    if (updErr) return showMsg(updErr.message, true);

    await sb.from("stay_rooms").delete().eq("stay_id", editingId);
    const { error: roomsErr } = await sb.from("stay_rooms").insert(
      selectedRooms.map(room_id => ({ stay_id: editingId, room_id }))
    );
    if (roomsErr) {
      await loadAllStays();
      return showMsg(roomsErr.message, true);
    }

    await sb.from("stay_attendees").delete().eq("stay_id", editingId);
    await sb.from("stay_meals").delete().eq("stay_id", editingId);
  } else {
    const { data: stay, error: stayErr } = await sb.from("stays").insert({
      house_id: house.id,
      profile_id: user.id,
      start_date,
      end_date,
      notes
    }).select().single();
    if (stayErr) return showMsg(stayErr.message, true);
    stayId = stay.id;

    const { error: roomsErr } = await sb.from("stay_rooms").insert(
      selectedRooms.map(room_id => ({ stay_id: stayId, room_id }))
    );
    if (roomsErr) {
      await sb.from("stays").delete().eq("id", stayId);
      return showMsg(roomsErr.message, true);
    }
  }

  await sb.from("stay_attendees").insert(attendeeRows.map(m => ({
    stay_id: stayId,
    household_member_id: m.id,
    attendee_name: m.first_name,
    member_type: m.member_type
  })));

  if (house.has_meals) {
    const mealRows = getDatesBetween(start_date, end_date).map(d => {
      const meal = mealChoices[d] ?? { lu: true, di: true };
      return {
        stay_id: stayId,
        meal_date: d,
        lunch_count: meal.lu ? attendeesCount : 0,
        dinner_count: meal.di ? attendeesCount : 0
      };
    });
    if (mealRows.length) await sb.from("stay_meals").insert(mealRows);
  }

  cancelEditStay(true);
  showMsg(editingId ? "Séjour mis à jour !" : "Séjour enregistré !");
  await loadAllStays();
}

export async function deleteStay(stayId: string) {
  const { error } = await sb.from("stays").delete().eq("id", stayId);
  if (error) return showMsg(error.message, true);
  if (form.editingId === stayId) cancelEditStay(true);
  await loadAllStays();
}
