import { useEffect, useMemo } from "preact/hooks";
import { useApp, useForm, setForm, selectedHouse, saveStay, cancelEditStay } from "../lib/state.ts";
import type { MealChoice } from "../lib/types.ts";
import { ZONE_STYLES, MEMBER_LABELS, formatBedDescription, formatDateFr, getDatesBetween } from "../lib/format.ts";

const MEAL_KEYS = ["lu", "di"] as const;

const toggleIn = (list: string[], id: string, on: boolean) =>
  on ? (list.includes(id) ? list : [...list, id]) : list.filter(x => x !== id);

function openDatePicker(input: HTMLInputElement) {
  if (typeof input.showPicker === "function") {
    try { input.showPicker(); } catch (_e) {}
  }
}

export function Reservation() {
  const app = useApp();
  const form = useForm();
  const house = selectedHouse(app);

  // Chambres de la maison, regroupées par étage/zone dans l'ordre d'apparition.
  const zones = useMemo(() => {
    const map = new Map<string, typeof app.rooms>();
    for (const r of app.rooms.filter(r => r.house_id === app.houseId)) {
      const name = r.floor_or_zone || "Autres chambres";
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(r);
    }
    return [...map];
  }, [app.rooms, app.houseId]);

  const mealDates = useMemo(() => getDatesBetween(form.start, form.end), [form.start, form.end]);

  const mealOf = (d: string): MealChoice => form.meals[d] ?? { lu: true, di: true };
  function toggleMeal(d: string, key: keyof MealChoice) {
    const meal = { ...mealOf(d) };
    meal[key] = !meal[key];
    setForm({ meals: { ...form.meals, [d]: meal } });
  }

  // Ouverture en modification : on fait défiler jusqu'au formulaire une fois affiché.
  useEffect(() => {
    if (app.scrollToFormTick > 0) {
      document.getElementById("stay-form-card")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [app.scrollToFormTick]);

  function onSubmit(e: SubmitEvent) {
    e.preventDefault();
    saveStay();
  }

  return (
    <section class="card tint-turquoise">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <h2 style="margin:0;">Réservation</h2>
        {!form.open && (
          <button type="button" onClick={() => setForm({ open: true })}>Nouvelle réservation</button>
        )}
      </div>

      {form.open && (
        <div id="stay-form-card" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <h3 style="margin:0;font-size:1rem;color:var(--text-violet-strong);">
              {form.editingId ? "Modifier le séjour" : "Nouvelle réservation"}
            </h3>
            <button type="button" class="secondary small" onClick={() => cancelEditStay()}>Fermer</button>
          </div>
          <form noValidate onSubmit={onSubmit} style="margin-top:12px;">
            <div class="row">
              <div class="col">
                <label for="start-date">Date d'arrivée</label>
                <input
                  id="start-date"
                  type="date"
                  value={form.start}
                  onInput={e => setForm({ start: e.currentTarget.value })}
                  onClick={e => openDatePicker(e.currentTarget)}
                />
              </div>
              <div class="col">
                <label for="end-date">Date de départ</label>
                <input
                  id="end-date"
                  type="date"
                  value={form.end}
                  onInput={e => setForm({ end: e.currentTarget.value })}
                  onClick={e => openDatePicker(e.currentTarget)}
                />
              </div>
            </div>

            <h3>Personnes présentes sur ce séjour</h3>
            <div class="row">
              {app.members.length ? (
                app.members.map(m => (
                  <label key={m.id} style="font-weight:500;background:var(--bg-subtle);border:1px solid var(--border);padding:7px 11px;border-radius:8px;cursor:pointer;">
                    <input
                      type="checkbox"
                      checked={form.attendeeIds.includes(m.id)}
                      onChange={e => setForm({ attendeeIds: toggleIn(form.attendeeIds, m.id, e.currentTarget.checked) })}
                    />
                    {" "}{m.first_name} ({(MEMBER_LABELS[m.member_type] || m.member_type).toLowerCase()})
                  </label>
                ))
              ) : (
                <p style="color:var(--text-muted);font-size:0.9rem;">Ajoutez les membres de votre foyer dans l'onglet « Mon foyer » pour les retrouver ici.</p>
              )}
            </div>

            <h3>Chambres souhaitées</h3>
            <div>
              {zones.map(([zoneName, zoneRooms], idx) => {
                const style = ZONE_STYLES[idx % ZONE_STYLES.length];
                return (
                  <div key={zoneName} class="zone-row" style={{ background: style.bg, borderColor: style.border }}>
                    <div class="zone-title" style={{ color: style.title }}>{zoneName}</div>
                    <div class="zone-rooms">
                      {zoneRooms.map(r => {
                        const beds = formatBedDescription(r);
                        return (
                          <label key={r.id} class="room-pill">
                            <input
                              type="checkbox"
                              checked={form.roomIds.includes(r.id)}
                              onChange={e => setForm({ roomIds: toggleIn(form.roomIds, r.id, e.currentTarget.checked) })}
                            />
                            <span>
                              <strong>{r.name}</strong>
                              {beds && <span style="color:var(--text-muted);font-size:0.84rem;"> ({beds})</span>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {house?.has_meals && (
              <>
                <h3>Repas jour par jour</h3>
                {mealDates.length ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Jour</th>
                        <th style="text-align:center;">Déjeuner</th>
                        <th style="text-align:center;">Dîner</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mealDates.map(d => (
                        <tr key={d}>
                          <td>{formatDateFr(d)}</td>
                          {MEAL_KEYS.map(key => (
                            <td key={key} class="meal-cell" onClick={() => toggleMeal(d, key)}>
                              <input
                                type="checkbox"
                                checked={mealOf(d)[key]}
                                onClick={e => e.stopPropagation()}
                                onChange={() => toggleMeal(d, key)}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p style="color:var(--text-muted);font-size:0.88rem;">Choisissez une date d'arrivée et de départ pour sélectionner les repas.</p>
                )}
              </>
            )}

            <div style="margin-top:12px;">
              <label for="stay-notes">Note (optionnel)</label>
              <input
                id="stay-notes"
                type="text"
                placeholder="Ex. arrivée vers 18h, besoin d'une chaise haute..."
                value={form.notes}
                onInput={e => setForm({ notes: e.currentTarget.value })}
              />
            </div>

            <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit">{form.editingId ? "Enregistrer les modifications" : "Enregistrer le séjour"}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
