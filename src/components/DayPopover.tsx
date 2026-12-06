import { For, Show, createEffect, createMemo, onSettled } from "solid-js";
import { app, selectedHouse, closeDayPopover } from "../lib/state.ts";
import { formatDayLabelShort } from "../lib/format.ts";

function Names(props: { list: string[] }) {
  return (
    <ul class="day-popover-list">
      <For each={props.list} keyed={false} fallback={<li style="color:#64748b;">Personne</li>}>
        {name => <li>{name()}</li>}
      </For>
    </ul>
  );
}

export function DayPopover() {
  let pop: HTMLDivElement | undefined;

  // Qui est présent, qui déjeune, qui dîne le jour sélectionné.
  const day = createMemo(() => {
    const date = app.dayPopover?.date;
    const hasMeals = selectedHouse()?.has_meals;
    const result = { presence: [] as string[], lunch: [] as string[], dinner: [] as string[] };
    if (!date) return result;
    for (const s of app.stays) {
      if (s.house_id !== app.houseId || s.start_date > date || s.end_date < date) continue;
      const people = (s.stay_attendees || []).map(a => a.attendee_name).filter(Boolean);
      const members = people.length ? people : [s.profiles?.account_name || "Compte"];
      result.presence.push(...members);
      if (hasMeals) {
        const meal = (s.stay_meals || []).find(m => m.meal_date === date);
        if (meal && meal.lunch_count > 0) result.lunch.push(...members);
        if (meal && meal.dinner_count > 0) result.dinner.push(...members);
      }
    }
    return result;
  });

  // Placement à côté de la case cliquée, en restant dans l'écran (après rendu, pour connaître la hauteur).
  createEffect(
    () => {
      const a = app.dayPopover;
      void day();
      return a ? { right: a.cellRight, left: a.cellLeft, top: a.cellTop } : null;
    },
    anchor => {
      if (!anchor || !pop) return;
      const popWidth = Math.min(300, window.innerWidth - 24);
      const popHeight = pop.offsetHeight || 200;

      let left = anchor.right + 10;
      if (left + popWidth > window.innerWidth - 12) left = anchor.left - popWidth - 10;
      if (left < 12) left = Math.max(12, (window.innerWidth - popWidth) / 2);

      let top = anchor.top - 8;
      if (top + popHeight > window.innerHeight - 12) top = window.innerHeight - popHeight - 12;
      if (top < 64) top = 64;

      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
    }
  );

  // Clic ailleurs dans la page : on ferme la fenêtre.
  onSettled(() => {
    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        app.dayPopover &&
        !pop?.contains(target) &&
        !target.closest(".week-day-cell.clickable") &&
        !target.closest(".stay-bar-segment")
      ) {
        closeDayPopover();
      }
    };
    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  });

  return (
    <Show when={app.dayPopover}>
      {anchor => (
        <div class="day-popover" ref={el => (pop = el)}>
          <div class="day-popover-header">
            <span>{formatDayLabelShort(anchor().date)}</span>
            <button type="button" class="day-popover-close" onClick={closeDayPopover}>✕</button>
          </div>
          <div class="day-subcard-presence">
            <div class="day-subcard-title">Présences</div>
            <Names list={day().presence} />
          </div>
          <Show when={selectedHouse()?.has_meals}>
            <div class="day-subcard-meals">
              <div class="day-subcard-title">Repas</div>
              <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:2px;">Déjeuner</div>
              <Names list={day().lunch} />
              <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:6px;">Dîner</div>
              <Names list={day().dinner} />
            </div>
          </Show>
        </div>
      )}
    </Show>
  );
}
