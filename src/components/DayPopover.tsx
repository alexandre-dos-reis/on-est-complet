import { useEffect, useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { useApp, selectedHouse, closeDayPopover } from "../lib/state.ts";
import { formatDayLabelShort } from "../lib/format.ts";

function Names({ list }: { list: string[] }) {
  return (
    <ul class="day-popover-list">
      {list.length ? list.map((name, i) => <li key={i}>{name}</li>) : <li style="color:#64748b;">Personne</li>}
    </ul>
  );
}

export function DayPopover() {
  const app = useApp();
  const pop = useRef<HTMLDivElement>(null);
  const house = selectedHouse(app);
  const anchor = app.dayPopover;
  const date = anchor?.date;

  // Qui est présent, qui déjeune, qui dîne le jour sélectionné.
  const day = useMemo(() => {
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
  }, [app.stays, app.houseId, date, house?.has_meals]);

  // Placement à côté de la case cliquée, en restant dans l'écran (après rendu, pour connaître la hauteur).
  useLayoutEffect(() => {
    const el = pop.current;
    if (!anchor || !el) return;
    const popWidth = Math.min(300, window.innerWidth - 24);
    const popHeight = el.offsetHeight || 200;

    let left = anchor.cellRight + 10;
    if (left + popWidth > window.innerWidth - 12) left = anchor.cellLeft - popWidth - 10;
    if (left < 12) left = Math.max(12, (window.innerWidth - popWidth) / 2);

    let top = anchor.cellTop - 8;
    if (top + popHeight > window.innerHeight - 12) top = window.innerHeight - popHeight - 12;
    if (top < 64) top = 64;

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [anchor, day]);

  // Clic ailleurs dans la page : on ferme la fenêtre.
  useEffect(() => {
    if (!anchor) return;
    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !pop.current?.contains(target) &&
        !target.closest(".week-day-cell.clickable") &&
        !target.closest(".stay-bar-segment")
      ) {
        closeDayPopover();
      }
    };
    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [anchor]);

  if (!anchor) return null;

  return (
    <div class="day-popover" ref={pop}>
      <div class="day-popover-header">
        <span>{formatDayLabelShort(anchor.date)}</span>
        <button type="button" class="day-popover-close" onClick={closeDayPopover}>✕</button>
      </div>
      <div class="day-subcard-presence">
        <div class="day-subcard-title">Présences</div>
        <Names list={day.presence} />
      </div>
      {house?.has_meals && (
        <div class="day-subcard-meals">
          <div class="day-subcard-title">Repas</div>
          <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:2px;">Déjeuner</div>
          <Names list={day.lunch} />
          <div style="font-weight:700;font-size:0.81rem;color:#334155;margin-top:6px;">Dîner</div>
          <Names list={day.dinner} />
        </div>
      )}
    </div>
  );
}
