import { useApp } from "../lib/state.ts";
import { StayCard } from "./StayCard.tsx";

export function MyStays() {
  const app = useApp();

  // Reprise telle quelle de l'original : deux colonnes, maisons repérées par leur nom.
  const mine = app.stays.filter(s => s.profile_id === app.user?.id);
  const fresneyHouse = app.houses.find(h => h.name.toLowerCase().includes("fresney"));
  const notreDameHouse = app.houses.find(h => {
    const n = h.name.toLowerCase();
    return n.includes("notre") || n.includes("pré") || n.includes("pre");
  });
  const fresneyStays = fresneyHouse
    ? mine.filter(s => s.house_id === fresneyHouse.id)
    : mine.filter(s => (s.houses?.name || "").toLowerCase().includes("fresney"));
  const notreDameStays = notreDameHouse
    ? mine.filter(s => s.house_id === notreDameHouse.id)
    : mine.filter(s => !fresneyStays.includes(s));

  const columns = [
    { cls: "fresney", name: fresneyHouse?.name || "Fresney", stays: fresneyStays },
    { cls: "notre-dame", name: notreDameHouse?.name || "Notre-Dame-du-Pré", stays: notreDameStays }
  ];

  return (
    <section class="card tint-violet">
      <h2>Mes séjours</h2>
      <p style="color:var(--text-muted);font-size:0.85rem;margin-top:-6px;">
        Vos séjours classés par maison. Cliquez sur l'un de vos séjours pour le modifier.
      </p>
      {mine.length ? (
        <div class="my-stays-grid">
          {columns.map(col => (
            <div key={col.cls} class="house-column">
              <h3 class={`house-column-header ${col.cls}`}>{col.name}</h3>
              {col.stays.length ? (
                col.stays.map(stay => <StayCard key={stay.id} stay={stay} />)
              ) : (
                <p style="color:var(--text-muted);font-size:0.88rem;margin:0;">Aucun séjour enregistré.</p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p style="color:var(--text-muted);">Vous n'avez aucun séjour enregistré pour l'instant.</p>
      )}
    </section>
  );
}
