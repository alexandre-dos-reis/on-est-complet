<script lang="ts">
  import { app } from "../lib/state.svelte.ts";
  import StayCard from "./StayCard.svelte";

  // Reprise telle quelle de l'original : deux colonnes, maisons repérées par leur nom.
  let mine = $derived(app.stays.filter(s => s.profile_id === app.user?.id));
  let fresneyHouse = $derived(app.houses.find(h => h.name.toLowerCase().includes("fresney")));
  let notreDameHouse = $derived(app.houses.find(h => {
    const n = h.name.toLowerCase();
    return n.includes("notre") || n.includes("pré") || n.includes("pre");
  }));
  let fresneyStays = $derived(fresneyHouse
    ? mine.filter(s => s.house_id === fresneyHouse.id)
    : mine.filter(s => (s.houses?.name || "").toLowerCase().includes("fresney")));
  let notreDameStays = $derived(notreDameHouse
    ? mine.filter(s => s.house_id === notreDameHouse.id)
    : mine.filter(s => !fresneyStays.includes(s)));

  let columns = $derived([
    { cls: "fresney", name: fresneyHouse?.name || "Fresney", stays: fresneyStays },
    { cls: "notre-dame", name: notreDameHouse?.name || "Notre-Dame-du-Pré", stays: notreDameStays }
  ]);
</script>

<section class="card tint-violet">
  <h2>Mes séjours</h2>
  <p style="color:var(--text-muted);font-size:0.85rem;margin-top:-6px;">
    Vos séjours classés par maison. Cliquez sur l'un de vos séjours pour le modifier.
  </p>
  {#if mine.length}
    <div class="my-stays-grid">
      {#each columns as col (col.cls)}
        <div class="house-column">
          <h3 class="house-column-header {col.cls}">{col.name}</h3>
          {#each col.stays as stay (stay.id)}
            <StayCard {stay} />
          {:else}
            <p style="color:var(--text-muted);font-size:0.88rem;margin:0;">Aucun séjour enregistré.</p>
          {/each}
        </div>
      {/each}
    </div>
  {:else}
    <p style="color:var(--text-muted);">Vous n'avez aucun séjour enregistré pour l'instant.</p>
  {/if}
</section>
