import { For, Show, createMemo } from "solid-js";
import { app, form, setForm, selectedHouse, saveStay, cancelEditStay } from "../lib/state.ts";
import type { MealChoice, Room } from "../lib/types.ts";
import { ZONE_STYLES, MEMBER_LABELS, formatBedDescription, formatDateFr, getDatesBetween } from "../lib/format.ts";

const MEAL_KEYS = ["lu", "di"] as const;

function openDatePicker(input: HTMLInputElement) {
  if (typeof input.showPicker === "function") {
    try { input.showPicker(); } catch (_e) {}
  }
}

export function Reservation() {
  // Chambres de la maison, regroupées par étage/zone dans l'ordre d'apparition.
  const zones = createMemo(() => {
    const map = new Map<string, Room[]>();
    for (const r of app.rooms.filter(r => r.house_id === app.houseId)) {
      const name = r.floor_or_zone || "Autres chambres";
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(r);
    }
    return [...map];
  });

  const mealDates = createMemo(() => getDatesBetween(form.start, form.end));

  const mealOf = (d: string): MealChoice => form.meals[d] ?? { lu: true, di: true };
  function toggleMeal(d: string, key: keyof MealChoice) {
    const meal = { ...mealOf(d) };
    meal[key] = !meal[key];
    setForm(f => { f.meals[d] = meal; });
  }

  function toggleAttendee(id: string, on: boolean) {
    setForm(f => { f.attendeeIds = on ? [...f.attendeeIds, id] : f.attendeeIds.filter(x => x !== id); });
  }

  function toggleRoom(id: string, on: boolean) {
    setForm(f => { f.roomIds = on ? [...f.roomIds, id] : f.roomIds.filter(x => x !== id); });
  }

  function onSubmit(e: SubmitEvent) {
    e.preventDefault();
    saveStay();
  }

  return (
    <section class="card tint-turquoise">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <h2 style="margin:0;">Réservation</h2>
        <Show when={!form.open}>
          <button type="button" onClick={() => setForm(f => { f.open = true; })}>Nouvelle réservation</button>
        </Show>
      </div>

      <Show when={form.open}>
        <div id="stay-form-card" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <h3 style="margin:0;font-size:1rem;color:var(--text-violet-strong);">
              {form.editingId ? "Modifier le séjour" : "Nouvelle réservation"}
            </h3>
            <button type="button" class="secondary small" onClick={() => cancelEditStay()}>Fermer</button>
          </div>
          <form novalidate onSubmit={onSubmit} style="margin-top:12px;">
            <div class="row">
              <div class="col">
                <label for="start-date">Date d'arrivée</label>
                <input
                  id="start-date"
                  type="date"
                  value={form.start}
                  onInput={e => { const v = e.currentTarget.value; setForm(f => { f.start = v; }); }}
                  onClick={e => openDatePicker(e.currentTarget)}
                />
              </div>
              <div class="col">
                <label for="end-date">Date de départ</label>
                <input
                  id="end-date"
                  type="date"
                  value={form.end}
                  onInput={e => { const v = e.currentTarget.value; setForm(f => { f.end = v; }); }}
                  onClick={e => openDatePicker(e.currentTarget)}
                />
              </div>
            </div>

            <h3>Personnes présentes sur ce séjour</h3>
            <div class="row">
              <For
                each={app.members}
                fallback={<p style="color:var(--text-muted);font-size:0.9rem;">Ajoutez les membres de votre foyer dans l'onglet « Mon foyer » pour les retrouver ici.</p>}
              >
                {m => (
                  <label style="font-weight:500;background:var(--bg-subtle);border:1px solid var(--border);padding:7px 11px;border-radius:8px;cursor:pointer;">
                    <input
                      type="checkbox"
                      checked={form.attendeeIds.includes(m.id)}
                      onChange={e => toggleAttendee(m.id, e.currentTarget.checked)}
                    />
                    {" "}{m.first_name} ({(MEMBER_LABELS[m.member_type] || m.member_type).toLowerCase()})
                  </label>
                )}
              </For>
            </div>

            <h3>Chambres souhaitées</h3>
            <div>
              <For each={zones()}>
                {([zoneName, zoneRooms], idx) => {
                  const style = () => ZONE_STYLES[idx() % ZONE_STYLES.length];
                  return (
                    <div class="zone-row" style={{ background: style().bg, "border-color": style().border }}>
                      <div class="zone-title" style={{ color: style().title }}>{zoneName}</div>
                      <div class="zone-rooms">
                        <For each={zoneRooms}>
                          {r => {
                            const beds = () => formatBedDescription(r);
                            return (
                              <label class="room-pill">
                                <input
                                  type="checkbox"
                                  checked={form.roomIds.includes(r.id)}
                                  onChange={e => toggleRoom(r.id, e.currentTarget.checked)}
                                />
                                <span>
                                  <strong>{r.name}</strong>
                                  <Show when={beds()}>
                                    <span style="color:var(--text-muted);font-size:0.84rem;"> ({beds()})</span>
                                  </Show>
                                </span>
                              </label>
                            );
                          }}
                        </For>
                      </div>
                    </div>
                  );
                }}
              </For>
            </div>

            <Show when={selectedHouse()?.has_meals}>
              <h3>Repas jour par jour</h3>
              <Show
                when={mealDates().length}
                fallback={<p style="color:var(--text-muted);font-size:0.88rem;">Choisissez une date d'arrivée et de départ pour sélectionner les repas.</p>}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Jour</th>
                      <th style="text-align:center;">Déjeuner</th>
                      <th style="text-align:center;">Dîner</th>
                    </tr>
                  </thead>
                  <tbody>
                    <For each={mealDates()} keyed={false}>
                      {d => (
                        <tr>
                          <td>{formatDateFr(d())}</td>
                          <For each={MEAL_KEYS}>
                            {key => (
                              <td class="meal-cell" onClick={() => toggleMeal(d(), key)}>
                                <input
                                  type="checkbox"
                                  checked={mealOf(d())[key]}
                                  onClick={e => e.stopPropagation()}
                                  onChange={() => toggleMeal(d(), key)}
                                />
                              </td>
                            )}
                          </For>
                        </tr>
                      )}
                    </For>
                  </tbody>
                </table>
              </Show>
            </Show>

            <div style="margin-top:12px;">
              <label for="stay-notes">Note (optionnel)</label>
              <input
                id="stay-notes"
                type="text"
                placeholder="Ex. arrivée vers 18h, besoin d'une chaise haute..."
                value={form.notes}
                onInput={e => { const v = e.currentTarget.value; setForm(f => { f.notes = v; }); }}
              />
            </div>

            <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit">{form.editingId ? "Enregistrer les modifications" : "Enregistrer le séjour"}</button>
            </div>
          </form>
        </div>
      </Show>
    </section>
  );
}
