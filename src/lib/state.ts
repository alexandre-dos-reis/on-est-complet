// État partagé de l'app + actions Supabase. Les composants lisent l'état avec
// `useApp()` / `useForm()` et se redessinent quand `setApp` / `setForm` sont appelés.
// L'état est immuable : on le remplace, on ne le modifie jamais en place.
import type { User } from "@supabase/supabase-js";
import type { House, HouseholdMember, MealChoice, MemberType, Room, Stay } from "./types.ts";
import { sb } from "./supabase.ts";
import { getDatesBetween } from "./format.ts";
import { createStore, useStore } from "./store.ts";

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
  /** Incrémenté à chaque ouverture du formulaire en modification, pour faire défiler jusqu'à lui. */
  scrollToFormTick: number;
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

const appStore = createStore<AppState>({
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
  dayPopover: null,
  scrollToFormTick: 0
});

const formStore = createStore<StayForm>({
  open: false,
  editingId: null,
  start: "",
  end: "",
  notes: "",
  attendeeIds: [],
  roomIds: [],
  meals: {}
});

export const getApp = appStore.get;
export const setApp = appStore.set;
export const getForm = formStore.get;
export const setForm = formStore.set;
export const useApp = () => useStore(appStore);
export const useForm = () => useStore(formStore);

export function selectedHouse(app: AppState = getApp()): House | null {
  return app.houses.find(h => h.id === app.houseId) || null;
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

export function showMsg(text: string, isError = false) {
  if (isError) {
    setApp({ error: text });
    return;
  }
  clearTimeout(flashTimer);
  setApp({ flash: text || "" });
  if (text) flashTimer = setTimeout(() => setApp({ flash: "" }), 5000);
}

export function closeDayPopover() {
  if (getApp().dayPopover) setApp({ dayPopover: null });
}

export function switchTab(tab: string, persist = true) {
  const target: Tab = (VALID_TABS as readonly string[]).includes(tab) ? (tab as Tab) : "planning";
  if (persist) {
    try { window.localStorage.setItem(STORAGE_TAB_KEY, target); } catch (_e) {}
  }
  if (target !== "planning") closeDayPopover();
  setApp({ tab: target });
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
  setApp({ dayPopover: null, summaryStayId: null });
  await sb.auth.signOut();
}

export async function initApp(user: User) {
  if (getApp().user?.id === user.id && getApp().houses.length > 0) return;
  setApp({ user });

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
  setApp(s => ({
    houses,
    rooms: r || [],
    members,
    accountName: p?.account_name || "",
    houseId: houses.some(x => x.id === s.houseId) ? s.houseId : houses[0]?.id || ""
  }));

  let savedTab = "planning";
  try { savedTab = window.localStorage.getItem(STORAGE_TAB_KEY) || "planning"; } catch (_e) {}
  switchTab(savedTab, false);

  setForm({ attendeeIds: members.map(x => x.id) });
  await changeHouse(getApp().houseId);
}

// --- Foyer ----------------------------------------------------------------

export async function saveProfile(name: string) {
  const { user } = getApp();
  if (!user) return;
  if (!name) return showMsg("Merci d'indiquer un nom de foyer.", true);
  const { error } = await sb.from("profiles").upsert({ id: user.id, account_name: name });
  if (error) showMsg(error.message, true);
  else showMsg("Nom du foyer enregistré.");
}

/** Renvoie true si le membre a été ajouté. */
export async function addHouseholdMember(first_name: string, member_type: MemberType): Promise<boolean> {
  const { user, members } = getApp();
  if (!user) return false;
  if (!first_name) {
    showMsg("Merci d'indiquer un prénom.", true);
    return false;
  }
  const { data, error } = await sb.from("household_members").insert({
    profile_id: user.id,
    first_name,
    member_type,
    sort_order: members.length + 1
  }).select().single();
  if (error) {
    showMsg(error.message, true);
    return false;
  }
  const next = [...getApp().members, data];
  setApp({ members: next });
  if (!getForm().editingId) setForm({ attendeeIds: next.map(x => x.id) });
  return true;
}

export async function deleteHouseholdMember(id: string) {
  const { error } = await sb.from("household_members").delete().eq("id", id);
  if (error) return showMsg(error.message, true);
  const next = getApp().members.filter(m => m.id !== id);
  setApp({ members: next });
  if (!getForm().editingId) setForm({ attendeeIds: next.map(x => x.id) });
}

// --- Séjours --------------------------------------------------------------

export async function changeHouse(id: string) {
  setApp({ houseId: id });
  if (!selectedHouse()) return;
  closeDayPopover();
  if (getForm().editingId) cancelEditStay(false);
  setForm({ roomIds: [], meals: {} });
  await loadAllStays();
}

export async function loadAllStays() {
  const { data, error } = await sb
    .from("stays")
    .select("*, houses(id, name, has_meals), profiles(account_name), stay_attendees(*), stay_rooms(room_id, rooms(name)), stay_meals(*)")
    .order("start_date", { ascending: true });
  if (error) return showMsg(error.message, true);
  setApp({ stays: data || [] });
}

export function startEditStay(stayId: string) {
  const { stays, user, houseId } = getApp();
  const stay = stays.find(s => s.id === stayId);
  if (!stay || stay.profile_id !== user?.id) return;

  if (stay.house_id && stay.house_id !== houseId) setApp({ houseId: stay.house_id });

  setForm({
    open: true,
    editingId: stay.id,
    start: stay.start_date,
    end: stay.end_date,
    notes: stay.notes || "",
    attendeeIds: (stay.stay_attendees || []).map(a => a.household_member_id).filter((id): id is string => !!id),
    roomIds: (stay.stay_rooms || []).map(r => r.room_id),
    meals: Object.fromEntries(
      (stay.stay_meals || []).map(m => [m.meal_date, { lu: m.lunch_count > 0, di: m.dinner_count > 0 }])
    )
  });

  switchTab("calendar");
  setApp(s => ({ scrollToFormTick: s.scrollToFormTick + 1 }));
}

export function cancelEditStay(resetUi = true) {
  setForm(resetUi
    ? { editingId: null, start: "", end: "", notes: "", roomIds: [], meals: {}, attendeeIds: getApp().members.map(x => x.id), open: false }
    : { editingId: null, open: false });
}

export async function saveStay() {
  const house = selectedHouse();
  const { user, members, rooms } = getApp();
  if (!house || !user) return;
  const form = getForm();
  const { start: start_date, end: end_date } = form;
  const notes = form.notes.trim() || null;

  if (!start_date || !end_date) {
    return showMsg("Merci de renseigner une date d'arrivée et une date de départ.", true);
  }
  if (end_date < start_date) {
    return showMsg("La date de départ doit être postérieure ou égale à la date d'arrivée.", true);
  }

  const selectedAttendees = members.filter(m => form.attendeeIds.includes(m.id));
  if (!selectedAttendees.length) {
    return showMsg("Merci de sélectionner au moins une personne présente sur ce séjour.", true);
  }

  // Seules les chambres de la maison sélectionnée comptent (comme les cases affichées).
  const selectedRooms = rooms
    .filter(r => r.house_id === house.id && form.roomIds.includes(r.id))
    .map(r => r.id);
  if (!selectedRooms.length) {
    return showMsg("Sélectionne au moins une chambre pour ce séjour.", true);
  }

  const attendeesCount = selectedAttendees.length || 1;
  const editingId = form.editingId;
  let stayId = editingId;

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

  await sb.from("stay_attendees").insert(selectedAttendees.map(m => ({
    stay_id: stayId,
    household_member_id: m.id,
    attendee_name: m.first_name,
    member_type: m.member_type
  })));

  if (house.has_meals) {
    const mealRows = getDatesBetween(start_date, end_date).map(d => {
      const meal = form.meals[d] ?? { lu: true, di: true };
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
  if (getForm().editingId === stayId) cancelEditStay(true);
  await loadAllStays();
}
