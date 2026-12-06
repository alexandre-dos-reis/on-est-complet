import { useApp, startEditStay, deleteStay } from "../lib/state.ts";
import { formatDateFr, sortedMeals } from "../lib/format.ts";
import type { Stay } from "../lib/types.ts";

export function StayCard({ stay }: { stay: Stay }) {
  const app = useApp();

  const isMine = stay.profile_id === app.user?.id;
  const houseClass = app.houses.findIndex(h => h.id === stay.house_id) <= 0 ? "house-a" : "house-b";
  const roomNames = (stay.stay_rooms || []).map(x => x.rooms?.name).filter(Boolean).join(", ");
  const people = (stay.stay_attendees || []).map(a => a.attendee_name).join(", ");
  const mealsSummary = sortedMeals(stay)
    .map(m => {
      const labels = [m.lunch_count > 0 && "Déj", m.dinner_count > 0 && "Dîn"].filter(Boolean);
      return labels.length ? `${formatDateFr(m.meal_date)} (${labels.join(", ")})` : "";
    })
    .filter(Boolean)
    .join(" • ");

  return (
    <div class={`stay-item ${houseClass}${isMine ? " editable" : ""}`} onClick={() => isMine && startEditStay(stay.id)}>
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
        <div><strong>{formatDateFr(stay.start_date)} → {formatDateFr(stay.end_date)}</strong></div>
        {isMine && (
          <div style="display:flex;gap:6px;">
            <button type="button" class="secondary small" onClick={e => { e.stopPropagation(); startEditStay(stay.id); }}>Modifier</button>
            <button type="button" class="danger small" onClick={e => { e.stopPropagation(); deleteStay(stay.id); }}>Supprimer</button>
          </div>
        )}
      </div>
      <div style="margin-top:7px;font-size:0.88rem;"><strong>Chambres :</strong> {roomNames || "-"}</div>
      <div style="font-size:0.88rem;"><strong>Participants :</strong> {people || "-"}</div>
      {mealsSummary && (
        <div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;"><strong>Repas :</strong> {mealsSummary}</div>
      )}
      {stay.notes && (
        <div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">Note : {stay.notes}</div>
      )}
    </div>
  );
}
