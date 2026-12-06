<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import { formatDateFr, sortedMeals } from "../lib/format.ts";

  let stay = $derived(app.summaryStayId ? app.stays.find(s => s.id === app.summaryStayId) : null);
  let houseName = $derived(stay ? stay.houses?.name || app.houses.find(h => h.id === stay.house_id)?.name || "Maison" : "");
  let roomNames = $derived(stay ? (stay.stay_rooms || []).map(x => x.rooms?.name).filter(Boolean).join(", ") : "");
  let people = $derived(stay ? (stay.stay_attendees || []).map(a => a.attendee_name).filter(Boolean).join(", ") : "");
  let meals = $derived(stay ? sortedMeals(stay) : []);

  const close = () => (app.summaryStayId = null);
</script>

{#if stay}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="modal-backdrop" onclick={close}>
    <div class="modal-card" onclick={e => e.stopPropagation()}>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;">Récapitulatif du séjour</h2>
        <button type="button" class="secondary small" onclick={close}>✕</button>
      </div>
      <div style="font-size:0.9rem;">
        <div style="margin-bottom:8px;">
          <span class="badge account">{stay.profiles?.account_name || "Compte"}</span>
          <span class="badge account">{houseName}</span>
        </div>
        <div style="margin-bottom:6px;"><strong>Période :</strong> {formatDateFr(stay.start_date)} → {formatDateFr(stay.end_date)}</div>
        <div style="margin-bottom:6px;"><strong>Personnes :</strong> {people || "-"}</div>
        <div style="margin-bottom:6px;"><strong>Chambres :</strong> {roomNames || "-"}</div>
        {#if meals.length}
          <div style="margin-bottom:6px;">
            <strong>Repas :</strong>
            <ul style="margin:4px 0 0 18px;padding:0;">
              {#each meals as m (m.meal_date)}
                {@const labels = [m.lunch_count > 0 && "Déjeuner", m.dinner_count > 0 && "Dîner"].filter(Boolean)}
                <li>{formatDateFr(m.meal_date)} : {labels.length ? labels.join(" & ") : "Aucun repas"}</li>
              {/each}
            </ul>
          </div>
        {/if}
        {#if stay.notes}
          <div style="margin-top:8px;color:var(--text-muted);"><strong>Note :</strong> {stay.notes}</div>
        {/if}
      </div>
    </div>
  </div>
{/if}
