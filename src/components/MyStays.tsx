import { For, Show, createMemo } from "solid-js";
import { app } from "../lib/state.ts";
import { StayCard } from "./StayCard.tsx";

export function MyStays() {
  // Reprise telle quelle de l'original : deux colonnes, maisons repérées par leur nom.
  const mine = createMemo(() => app.stays.filter(s => s.profile_id === app.user?.id));
  const fresneyHouse = createMemo(() => app.houses.find(h => h.name.toLowerCase().includes("fresney")));
  const notreDameHouse = createMemo(() => app.houses.find(h => {
    const n = h.name.toLowerCase();
    return n.includes("notre") || n.includes("pré") || n.includes("pre");
  }));
  const fresneyStays = createMemo(() => {
    const house = fresneyHouse();
    return house
      ? mine().filter(s => s.house_id === house.id)
      : mine().filter(s => (s.houses?.name || "").toLowerCase().includes("fresney"));
  });
  const notreDameStays = createMemo(() => {
    const house = notreDameHouse();
    return house
      ? mine().filter(s => s.house_id === house.id)
      : mine().filter(s => !fresneyStays().includes(s));
  });

  const columns = createMemo(() => [
    { cls: "fresney", name: fresneyHouse()?.name || "Fresney", stays: fresneyStays() },
    { cls: "notre-dame", name: notreDameHouse()?.name || "Notre-Dame-du-Pré", stays: notreDameStays() }
  ]);

  return (
    <section class="card tint-violet">
      <h2>Mes séjours</h2>
      <p style="color:var(--text-muted);font-size:0.85rem;margin-top:-6px;">
        Vos séjours classés par maison. Cliquez sur l'un de vos séjours pour le modifier.
      </p>
      <Show
        when={mine().length}
        fallback={<p style="color:var(--text-muted);">Vous n'avez aucun séjour enregistré pour l'instant.</p>}
      >
        <div class="my-stays-grid">
          <For each={columns()} keyed={col => col.cls}>
            {col => (
              <div class="house-column">
                <h3 class={["house-column-header", col().cls]}>{col().name}</h3>
                <For
                  each={col().stays}
                  fallback={<p style="color:var(--text-muted);font-size:0.88rem;margin:0;">Aucun séjour enregistré.</p>}
                >
                  {stay => <StayCard stay={stay} />}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>
    </section>
  );
}
