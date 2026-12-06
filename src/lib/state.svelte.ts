// État partagé de l'app + actions Supabase. Les composants lisent `app` / `form`
// et l'affichage se met à jour tout seul quand ces objets changent.
import { tick } from "svelte";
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

interface AppState {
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

interface StayForm {
  open: boolean;
  editingId: string | null;
  start: string;
  end: string;
  notes: string;
  attendeeIds: string[];
  roomIds: string[];
  meals: Record<string, MealChoice>;
}

export const app: AppState = $state({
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

export const form: StayForm = $state({
  open: false,
  editingId: null,
  start: "",
  end: "",
  notes: "",
  attendeeIds: [],
  roomIds: [],
  // { "2026-03-01": { lu: true, di: false } } ; une date absente = les deux repas cochés
  meals: {}
});

export function selectedHouse() {
  return app.houses.find(h => h.id === app.houseId) || null;
}

let flashTimer: ReturnType<typeof setTimeout> | undefined;

export function showMsg(text: string, isError = false) {
  if (isError) {
    app.error = text;
    return;
  }
  clearTimeout(flashTimer);
  app.flash = text || "";
  if (text) flashTimer = setTimeout(() => (app.flash = ""), 5000);
}

export function closeDayPopover() {
  app.dayPopover = null;
}

export function switchTab(tab: string, persist = true) {
  const target: Tab = (VALID_TABS as readonly string[]).includes(tab) ? (tab as Tab) : "planning";
  if (persist) {
    try { window.localStorage.setItem(STORAGE_TAB_KEY, target); } catch (_e) {}
  }
  if (target !== "planning") closeDayPopover();
  app.tab = target;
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
  closeDayPopover();
  app.summaryStayId = null;
  await sb.auth.signOut();
}

export async function initApp(user: User) {
  if (app.user?.id === user.id && app.houses.length > 0) return;
  app.user = user;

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

  app.houses = h || [];
  app.rooms = r || [];
  app.members = m || [];
  app.accountName = p?.account_name || "";
  if (!app.houses.some(x => x.id === app.houseId)) app.houseId = app.houses[0]?.id || "";

  let savedTab = "planning";
  try { savedTab = window.localStorage.getItem(STORAGE_TAB_KEY) || "planning"; } catch (_e) {}
  switchTab(savedTab, false);

  form.attendeeIds = app.members.map(x => x.id);
  await changeHouse(app.houseId);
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
  app.members.push(data);
  if (!form.editingId) form.attendeeIds = app.members.map(x => x.id);
  return true;
}

export async function deleteHouseholdMember(id: string) {
  const { error } = await sb.from("household_members").delete().eq("id", id);
  if (error) return showMsg(error.message, true);
  app.members = app.members.filter(m => m.id !== id);
  if (!form.editingId) form.attendeeIds = app.members.map(x => x.id);
}

// --- Séjours --------------------------------------------------------------

export async function changeHouse(id: string) {
  app.houseId = id;
  if (!selectedHouse()) return;
  closeDayPopover();
  if (form.editingId) cancelEditStay(false);
  form.roomIds = [];
  form.meals = {};
  await loadAllStays();
}

export async function loadAllStays() {
  const { data, error } = await sb
    .from("stays")
    .select("*, houses(id, name, has_meals), profiles(account_name), stay_attendees(*), stay_rooms(room_id, rooms(name)), stay_meals(*)")
    .order("start_date", { ascending: true });
  if (error) return showMsg(error.message, true);
  app.stays = data || [];
}

export function startEditStay(stayId: string) {
  const stay = app.stays.find(s => s.id === stayId);
  if (!stay || stay.profile_id !== app.user?.id) return;

  if (stay.house_id && stay.house_id !== app.houseId) app.houseId = stay.house_id;

  form.editingId = stay.id;
  form.start = stay.start_date;
  form.end = stay.end_date;
  form.notes = stay.notes || "";
  form.attendeeIds = (stay.stay_attendees || []).map(a => a.household_member_id).filter((id): id is string => !!id);
  form.roomIds = (stay.stay_rooms || []).map(r => r.room_id);
  form.meals = Object.fromEntries(
    (stay.stay_meals || []).map(m => [m.meal_date, { lu: m.lunch_count > 0, di: m.dinner_count > 0 }])
  );

  switchTab("calendar");
  form.open = true;
  tick().then(() => document.getElementById("stay-form-card")?.scrollIntoView({ behavior: "smooth" }));
}

export function cancelEditStay(resetUi = true) {
  form.editingId = null;
  if (resetUi) {
    form.start = "";
    form.end = "";
    form.notes = "";
    form.roomIds = [];
    form.meals = {};
    form.attendeeIds = app.members.map(x => x.id);
  }
  form.open = false;
}

export async function saveStay() {
  const house = selectedHouse();
  if (!house || !app.user) return;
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
      profile_id: app.user.id,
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
  if (form.editingId === stayId) cancelEditStay(true);
  await loadAllStays();
}
