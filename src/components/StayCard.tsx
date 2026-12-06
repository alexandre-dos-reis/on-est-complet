import { Show } from "solid-js";
import { app, startEditStay, deleteStay } from "../lib/state.ts";
import { formatDateFr, sortedMeals } from "../lib/format.ts";
import type { Stay } from "../lib/types.ts";

export function StayCard(props: { stay: Stay }) {
  const isMine = () => props.stay.profile_id === app.user?.id;
  const houseClass = () => (app.houses.findIndex(h => h.id === props.stay.house_id) <= 0 ? "house-a" : "house-b");
  const roomNames = () => (props.stay.stay_rooms || []).map(x => x.rooms?.name).filter(Boolean).join(", ");
  const people = () => (props.stay.stay_attendees || []).map(a => a.attendee_name).join(", ");
  const mealsSummary = () =>
    sortedMeals(props.stay)
      .map(m => {
        const labels = [m.lunch_count > 0 && "Déj", m.dinner_count > 0 && "Dîn"].filter(Boolean);
        return labels.length ? `${formatDateFr(m.meal_date)} (${labels.join(", ")})` : "";
      })
      .filter(Boolean)
      .join(" • ");

  return (
    <div
      class={["stay-item", houseClass(), { editable: isMine() }]}
      onClick={() => isMine() && startEditStay(props.stay.id)}
    >
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
        <div><strong>{formatDateFr(props.stay.start_date)} → {formatDateFr(props.stay.end_date)}</strong></div>
        <Show when={isMine()}>
          <div style="display:flex;gap:6px;">
            <button type="button" class="secondary small" onClick={e => { e.stopPropagation(); startEditStay(props.stay.id); }}>Modifier</button>
            <button type="button" class="danger small" onClick={e => { e.stopPropagation(); deleteStay(props.stay.id); }}>Supprimer</button>
          </div>
        </Show>
      </div>
      <div style="margin-top:7px;font-size:0.88rem;"><strong>Chambres :</strong> {roomNames() || "-"}</div>
      <div style="font-size:0.88rem;"><strong>Participants :</strong> {people() || "-"}</div>
      <Show when={mealsSummary()}>
        <div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;"><strong>Repas :</strong> {mealsSummary()}</div>
      </Show>
      <Show when={props.stay.notes}>
        <div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">Note : {props.stay.notes}</div>
      </Show>
    </div>
  );
}
