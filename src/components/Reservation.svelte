<script lang="ts">
  import { app, form, selectedHouse, saveStay, cancelEditStay } from "../lib/state.svelte.ts";
  import type { MealChoice } from "../lib/types.ts";
  import { ZONE_STYLES, MEMBER_LABELS, formatBedDescription, formatDateFr, getDatesBetween } from "../lib/format.ts";

  let house = $derived(selectedHouse());

  // Chambres de la maison, regroupées par étage/zone dans l'ordre d'apparition.
  let zones = $derived.by(() => {
    const map = new Map();
    for (const r of app.rooms.filter(r => r.house_id === app.houseId)) {
      const name = r.floor_or_zone || "Autres chambres";
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(r);
    }
    return [...map];
  });

  let mealDates = $derived(getDatesBetween(form.start, form.end));

  const MEAL_KEYS = ["lu", "di"] as const;
  const mealOf = (d: string): MealChoice => form.meals[d] ?? { lu: true, di: true };
  function toggleMeal(d: string, key: keyof MealChoice) {
    const meal = { ...mealOf(d) };
    meal[key] = !meal[key];
    form.meals[d] = meal;
  }

  function openDatePicker(input: HTMLInputElement) {
    if (typeof input.showPicker === "function") {
      try { input.showPicker(); } catch (_e) {}
    }
  }

  function onSubmit(e: SubmitEvent) {
    e.preventDefault();
    saveStay();
  }
</script>

<section class="card tint-turquoise">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
    <h2 style="margin:0;">Réservation</h2>
    {#if !form.open}
      <button type="button" onclick={() => (form.open = true)}>Nouvelle réservation</button>
    {/if}
  </div>

  {#if form.open}
    <div id="stay-form-card" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <h3 style="margin:0;font-size:1rem;color:var(--text-violet-strong);">
          {form.editingId ? "Modifier le séjour" : "Nouvelle réservation"}
        </h3>
        <button type="button" class="secondary small" onclick={() => cancelEditStay()}>Fermer</button>
      </div>
      <form novalidate onsubmit={onSubmit} style="margin-top:12px;">
        <div class="row">
          <div class="col">
            <label for="start-date">Date d'arrivée</label>
            <input id="start-date" type="date" bind:value={form.start} onclick={e => openDatePicker(e.currentTarget)} />
          </div>
          <div class="col">
            <label for="end-date">Date de départ</label>
            <input id="end-date" type="date" bind:value={form.end} onclick={e => openDatePicker(e.currentTarget)} />
          </div>
        </div>

        <h3>Personnes présentes sur ce séjour</h3>
        <div class="row">
          {#each app.members as m (m.id)}
            <label style="font-weight:500;background:var(--bg-subtle);border:1px solid var(--border);padding:7px 11px;border-radius:8px;cursor:pointer;">
              <input type="checkbox" value={m.id} bind:group={form.attendeeIds} />
              {m.first_name} ({(MEMBER_LABELS[m.member_type] || m.member_type).toLowerCase()})
            </label>
          {:else}
            <p style="color:var(--text-muted);font-size:0.9rem;">Ajoutez les membres de votre foyer dans l'onglet « Mon foyer » pour les retrouver ici.</p>
          {/each}
        </div>

        <h3>Chambres souhaitées</h3>
        <div>
          {#each zones as [zoneName, zoneRooms], idx (zoneName)}
            {@const style = ZONE_STYLES[idx % ZONE_STYLES.length]}
            <div class="zone-row" style:background={style.bg} style:border-color={style.border}>
              <div class="zone-title" style:color={style.title}>{zoneName}</div>
              <div class="zone-rooms">
                {#each zoneRooms as r (r.id)}
                  {@const beds = formatBedDescription(r)}
                  <label class="room-pill">
                    <input type="checkbox" value={r.id} bind:group={form.roomIds} />
                    <span>
                      <strong>{r.name}</strong>
                      {#if beds}<span style="color:var(--text-muted);font-size:0.84rem;">({beds})</span>{/if}
                    </span>
                  </label>
                {/each}
              </div>
            </div>
          {/each}
        </div>

        {#if house?.has_meals}
          <h3>Repas jour par jour</h3>
          {#if mealDates.length}
            <table>
              <thead>
                <tr>
                  <th>Jour</th>
                  <th style="text-align:center;">Déjeuner</th>
                  <th style="text-align:center;">Dîner</th>
                </tr>
              </thead>
              <tbody>
                {#each mealDates as d (d)}
                  <tr>
                    <td>{formatDateFr(d)}</td>
                    {#each MEAL_KEYS as key (key)}
                      <td class="meal-cell" onclick={() => toggleMeal(d, key)}>
                        <input
                          type="checkbox"
                          checked={mealOf(d)[key]}
                          onclick={e => e.stopPropagation()}
                          onchange={() => toggleMeal(d, key)}
                        />
                      </td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else}
            <p style="color:var(--text-muted);font-size:0.88rem;">Choisissez une date d'arrivée et de départ pour sélectionner les repas.</p>
          {/if}
        {/if}

        <div style="margin-top:12px;">
          <label for="stay-notes">Note (optionnel)</label>
          <input id="stay-notes" type="text" placeholder="Ex. arrivée vers 18h, besoin d'une chaise haute..." bind:value={form.notes} />
        </div>

        <div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap;">
          <button type="submit">{form.editingId ? "Enregistrer les modifications" : "Enregistrer le séjour"}</button>
        </div>
      </form>
    </div>
  {/if}
</section>
