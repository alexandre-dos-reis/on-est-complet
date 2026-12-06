import { For, Show } from "solid-js";
import { app, setApp } from "../lib/state.ts";
import { formatDateFr, sortedMeals } from "../lib/format.ts";

export function StaySummaryModal() {
  const stay = () => (app.summaryStayId ? app.stays.find(s => s.id === app.summaryStayId) : undefined);
  const close = () => setApp(s => { s.summaryStayId = null; });

  return (
    <Show when={stay()}>
      {st => {
        const houseName = () => st().houses?.name || app.houses.find(h => h.id === st().house_id)?.name || "Maison";
        const roomNames = () => (st().stay_rooms || []).map(x => x.rooms?.name).filter(Boolean).join(", ");
        const people = () => (st().stay_attendees || []).map(a => a.attendee_name).filter(Boolean).join(", ");
        const meals = () => sortedMeals(st());
        return (
          <div class="modal-backdrop" onClick={close}>
            <div class="modal-card" onClick={e => e.stopPropagation()}>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
                <h2 style="margin:0;">Récapitulatif du séjour</h2>
                <button type="button" class="secondary small" onClick={close}>✕</button>
              </div>
              <div style="font-size:0.9rem;">
                <div style="margin-bottom:8px;">
                  <span class="badge account">{st().profiles?.account_name || "Compte"}</span>
                  <span class="badge account">{houseName()}</span>
                </div>
                <div style="margin-bottom:6px;"><strong>Période :</strong> {formatDateFr(st().start_date)} → {formatDateFr(st().end_date)}</div>
                <div style="margin-bottom:6px;"><strong>Personnes :</strong> {people() || "-"}</div>
                <div style="margin-bottom:6px;"><strong>Chambres :</strong> {roomNames() || "-"}</div>
                <Show when={meals().length}>
                  <div style="margin-bottom:6px;">
                    <strong>Repas :</strong>
                    <ul style="margin:4px 0 0 18px;padding:0;">
                      <For each={meals()} keyed={m => m.meal_date}>
                        {m => {
                          const labels = () => [m().lunch_count > 0 && "Déjeuner", m().dinner_count > 0 && "Dîner"].filter(Boolean);
                          return (
                            <li>{formatDateFr(m().meal_date)} : {labels().length ? labels().join(" & ") : "Aucun repas"}</li>
                          );
                        }}
                      </For>
                    </ul>
                  </div>
                </Show>
                <Show when={st().notes}>
                  <div style="margin-top:8px;color:var(--text-muted);"><strong>Note :</strong> {st().notes}</div>
                </Show>
              </div>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
