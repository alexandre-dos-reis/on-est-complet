<script lang="ts">
  import { app, startEditStay, deleteStay } from "../lib/state.svelte.ts";
  import { formatDateFr, sortedMeals } from "../lib/format.ts";
  import type { Stay } from "../lib/types.ts";

  let { stay }: { stay: Stay } = $props();

  let isMine = $derived(stay.profile_id === app.user?.id);
  let houseClass = $derived(app.houses.findIndex(h => h.id === stay.house_id) <= 0 ? "house-a" : "house-b");
  let roomNames = $derived((stay.stay_rooms || []).map(x => x.rooms?.name).filter(Boolean).join(", "));
  let people = $derived((stay.stay_attendees || []).map(a => a.attendee_name).join(", "));
  let mealsSummary = $derived(
    sortedMeals(stay)
      .map(m => {
        const labels = [m.lunch_count > 0 && "Déj", m.dinner_count > 0 && "Dîn"].filter(Boolean);
        return labels.length ? `${formatDateFr(m.meal_date)} (${labels.join(", ")})` : "";
      })
      .filter(Boolean)
      .join(" • ")
  );
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="stay-item {houseClass}" class:editable={isMine} onclick={() => isMine && startEditStay(stay.id)}>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
    <div><strong>{formatDateFr(stay.start_date)} → {formatDateFr(stay.end_date)}</strong></div>
    {#if isMine}
      <div style="display:flex;gap:6px;">
        <button type="button" class="secondary small" onclick={e => { e.stopPropagation(); startEditStay(stay.id); }}>Modifier</button>
        <button type="button" class="danger small" onclick={e => { e.stopPropagation(); deleteStay(stay.id); }}>Supprimer</button>
      </div>
    {/if}
  </div>
  <div style="margin-top:7px;font-size:0.88rem;"><strong>Chambres :</strong> {roomNames || "-"}</div>
  <div style="font-size:0.88rem;"><strong>Participants :</strong> {people || "-"}</div>
  {#if mealsSummary}
    <div style="font-size:0.82rem;color:var(--text-muted);margin-top:4px;"><strong>Repas :</strong> {mealsSummary}</div>
  {/if}
  {#if stay.notes}
    <div style="font-size:0.84rem;color:var(--text-muted);margin-top:4px;">Note : {stay.notes}</div>
  {/if}
</div>
