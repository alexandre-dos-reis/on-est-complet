<script lang="ts">
  import { app, selectedHouse, closeDayPopover } from "../lib/state.svelte.ts";
  import { formatDayLabelShort } from "../lib/format.ts";

  let pop = $state<HTMLDivElement>();
  let house = $derived(selectedHouse());

  // Qui est présent, qui déjeune, qui dîne le jour sélectionné.
  let day = $derived.by(() => {
    const date = app.dayPopover?.date;
    const result = { presence: [] as string[], lunch: [] as string[], dinner: [] as string[] };
    if (!date) return result;
    for (const s of app.stays) {
      if (s.house_id !== app.houseId || s.start_date > date || s.end_date < date) continue;
      const people = (s.stay_attendees || []).map(a => a.attendee_name).filter(Boolean);
      const members = people.length ? people : [s.profiles?.account_name || "Compte"];
      result.presence.push(...members);
      if (house?.has_meals) {
        const meal = (s.stay_meals || []).find(m => m.meal_date === date);
        if (meal && meal.lunch_count > 0) result.lunch.push(...members);
        if (meal && meal.dinner_count > 0) result.dinner.push(...members);
      }
    }
    return result;
  });

  // Placement à côté de la case cliquée, en restant dans l'écran (après rendu, pour connaître la hauteur).
  $effect(() => {
    const anchor = app.dayPopover;
    void day;
    if (!anchor || !pop) return;
    const popWidth = Math.min(300, window.innerWidth - 24);
    const popHeight = pop.offsetHeight || 200;

    let left = anchor.cellRight + 10;
    if (left + popWidth > window.innerWidth - 12) left = anchor.cellLeft - popWidth - 10;
    if (left < 12) left = Math.max(12, (window.innerWidth - popWidth) / 2);

    let top = anchor.cellTop - 8;
    if (top + popHeight > window.innerHeight - 12) top = window.innerHeight - popHeight - 12;
    if (top < 64) top = 64;

    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  });

  function onDocumentClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    if (
      app.dayPopover &&
      !pop?.contains(target) &&
      !target.closest(".week-day-cell.clickable") &&
      !target.closest(".stay-bar-segment")
    ) {
      closeDayPopover();
    }
  }
</script>

<svelte:document onclick={onDocumentClick} />

{#snippet names(list: string[])}
  <ul class="day-popover-list">
    {#each list as name, i (i)}
      <li>{name}</li>
    {:else}
      <li style="color:#64748b;">Personne</li>
    {/each}
  </ul>
{/snippet}

{#if app.dayPopover}
  <div class="day-popover" bind:this={pop}>
    <div class="day-popover-header">
      <span>{formatDayLabelShort(app.dayPopover.date)}</span>
      <button type="button" class="day-popover-close" onclick={closeDayPopover}>✕</button>
    </div>
    <div class="day-subcard-presence">
      <div class="day-subcard-title">Présences</div>
      {@render names(day.presence)}
    </div>
    {#if house?.has_meals}
      <div class="day-subcard-meals">
        <div class="day-subcard-title">Repas</div>
        <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:2px;">Déjeuner</div>
        {@render names(day.lunch)}
        <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:6px;">Dîner</div>
        {@render names(day.dinner)}
      </div>
    {/if}
  </div>
{/if}
