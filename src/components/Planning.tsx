import { useMemo, useState } from "preact/hooks";
import { useApp, getApp, setApp, closeDayPopover } from "../lib/state.ts";
import { buildPlanningMonths, toIsoDate } from "../lib/format.ts";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

// Un clic sur une barre de séjour doit ouvrir le jour qui est sous le curseur.
function resolveClickedDayIso(event: MouseEvent, fallbackIso: string | null): string | null {
  const target = event.target as HTMLElement;
  const directCell = target.closest<HTMLElement>(".week-day-cell.clickable");
  if (directCell?.dataset?.date) return directCell.dataset.date;

  const barEl = target.closest<HTMLElement>(".stay-bar-segment");
  const weekBlock = barEl?.closest(".week-block");
  if (barEl && weekBlock) {
    const prev = barEl.style.pointerEvents;
    barEl.style.pointerEvents = "none";
    const under = document.elementFromPoint(event.clientX, event.clientY);
    barEl.style.pointerEvents = prev;
    const cellUnder = under?.closest<HTMLElement>(".week-day-cell.clickable");
    if (cellUnder?.dataset?.date) return cellUnder.dataset.date;
    for (const c of weekBlock.querySelectorAll<HTMLElement>(".week-day-cell.clickable")) {
      const r = c.getBoundingClientRect();
      if (event.clientX >= r.left && event.clientX <= r.right && c.dataset.date) return c.dataset.date;
    }
  }
  return fallbackIso;
}

function selectDay(event: MouseEvent, fallbackIso: string | null) {
  event.stopPropagation();
  const date = resolveClickedDayIso(event, fallbackIso);
  if (!date) return;
  if (getApp().dayPopover?.date === date) return closeDayPopover();

  const cell = document.querySelector(`.week-day-cell.clickable[data-date="${date}"]`);
  const rect = cell?.getBoundingClientRect();
  setApp({
    dayPopover: rect
      ? { date, cellRight: rect.right, cellLeft: rect.left, cellTop: rect.top }
      : { date, cellRight: event.clientX + 12, cellLeft: event.clientX - 12, cellTop: event.clientY }
  });
}

function openSummary(event: MouseEvent, stayId: string) {
  event.stopPropagation();
  closeDayPopover();
  setApp({ summaryStayId: stayId });
}

export function Planning() {
  const app = useApp();
  const [monthOffset, setMonthOffset] = useState(0);
  const [monthsCount, setMonthsCount] = useState(6);

  const months = useMemo(() => {
    const houseStays = app.stays.filter(s => s.house_id === app.houseId);
    return buildPlanningMonths(new Date(), monthOffset, monthsCount, houseStays);
  }, [app.stays, app.houseId, monthOffset, monthsCount]);

  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  function shift(delta: number) {
    closeDayPopover();
    setMonthOffset(o => o + delta);
  }

  function reset() {
    closeDayPopover();
    setMonthOffset(0);
    setMonthsCount(6);
  }

  function showMore() {
    closeDayPopover();
    setMonthsCount(c => c + 6);
  }

  return (
    <section class="card tint-violet">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <h2 style="margin:0;">Planning des séjours</h2>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="secondary small" onClick={() => shift(-1)}>← Mois précédent</button>
          <button type="button" class="secondary small" onClick={reset}>Aujourd'hui</button>
          <button type="button" class="secondary small" onClick={() => shift(1)}>Mois suivant →</button>
        </div>
      </div>

      <div class="planning-grid">
        {months.map(month => (
          <div key={month.key} class="month-card">
            <div class="month-title">{month.label}</div>
            <div class="cal-weekdays">
              {WEEKDAYS.map(w => <div key={w}>{w}</div>)}
            </div>
            <div class="month-weeks">
              {month.weeks.map((week, wi) => {
                const padding = `${26 + week.extraLaneSpace}px`;
                return (
                  <div key={wi} class="week-block">
                    <div class="week-days-grid">
                      {week.days.map((iso, di) =>
                        iso ? (
                          <div
                            key={di}
                            class={`week-day-cell clickable${iso === todayIso ? " today" : ""}${app.dayPopover?.date === iso ? " selected-day" : ""}`}
                            data-date={iso}
                            style={{ paddingBottom: padding }}
                            onClick={e => selectDay(e, iso)}
                          >
                            <div class="cal-day-num">{Number(iso.slice(8))}</div>
                          </div>
                        ) : (
                          <div key={di} class="week-day-cell empty" style={{ paddingBottom: padding }}></div>
                        )
                      )}
                    </div>
                    <div class="week-bars-overlay">
                      {week.lanes.map(lane => (
                        <div key={lane.stay.id} class="week-bar-lane">
                          <div
                            class={`stay-bar-segment${lane.startCap ? " start-cap" : ""}${lane.endCap ? " end-cap" : ""}`}
                            style={{
                              gridColumn: `${lane.startCol + 1} / ${lane.endCol + 2}`,
                              background: lane.palette.bg,
                              color: lane.palette.text
                            }}
                            onClick={e => selectDay(e, lane.fallbackDay)}
                          >
                            {lane.showName && (
                              <span class="stay-bar-name" title="Voir le récapitulatif du séjour" onClick={e => openSummary(e, lane.stay.id)}>{lane.name}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div style="margin-top:16px;text-align:center;">
        <button type="button" class="secondary" onClick={showMore}>Afficher les mois suivants (+6 mois)</button>
      </div>
    </section>
  );
}
