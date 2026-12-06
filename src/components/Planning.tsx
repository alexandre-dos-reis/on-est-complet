import { For, Show, createMemo, createSignal } from "solid-js";
import { app, setApp, closeDayPopover } from "../lib/state.ts";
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
  if (app.dayPopover?.date === date) return closeDayPopover();

  const cell = document.querySelector(`.week-day-cell.clickable[data-date="${date}"]`);
  const rect = cell?.getBoundingClientRect();
  const anchor = rect
    ? { date, cellRight: rect.right, cellLeft: rect.left, cellTop: rect.top }
    : { date, cellRight: event.clientX + 12, cellLeft: event.clientX - 12, cellTop: event.clientY };
  setApp(s => { s.dayPopover = anchor; });
}

function openSummary(event: MouseEvent, stayId: string) {
  event.stopPropagation();
  closeDayPopover();
  setApp(s => { s.summaryStayId = stayId; });
}

export function Planning() {
  const [monthOffset, setMonthOffset] = createSignal(0);
  const [monthsCount, setMonthsCount] = createSignal(6);

  const months = createMemo(() => {
    const houseStays = app.stays.filter(s => s.house_id === app.houseId);
    return buildPlanningMonths(new Date(), monthOffset(), monthsCount(), houseStays);
  });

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
        <For each={months()}>
          {month => (
            <div class="month-card">
              <div class="month-title">{month.label}</div>
              <div class="cal-weekdays">
                <For each={WEEKDAYS}>{w => <div>{w}</div>}</For>
              </div>
              <div class="month-weeks">
                <For each={month.weeks}>
                  {week => {
                    const padding = `${26 + week.extraLaneSpace}px`;
                    return (
                      <div class="week-block">
                        <div class="week-days-grid">
                          <For each={week.days} keyed={false}>
                            {iso => (
                              <Show
                                when={iso()}
                                fallback={<div class="week-day-cell empty" style={{ "padding-bottom": padding }}></div>}
                              >
                                {d => (
                                  <div
                                    class={["week-day-cell", "clickable", { today: d() === todayIso, "selected-day": app.dayPopover?.date === d() }]}
                                    data-date={d()}
                                    style={{ "padding-bottom": padding }}
                                    onClick={e => selectDay(e, d())}
                                  >
                                    <div class="cal-day-num">{Number(d().slice(8))}</div>
                                  </div>
                                )}
                              </Show>
                            )}
                          </For>
                        </div>
                        <div class="week-bars-overlay">
                          <For each={week.lanes}>
                            {lane => (
                              <div class="week-bar-lane">
                                <div
                                  class={["stay-bar-segment", { "start-cap": lane.startCap, "end-cap": lane.endCap }]}
                                  style={{
                                    "grid-column": `${lane.startCol + 1} / ${lane.endCol + 2}`,
                                    background: lane.palette.bg,
                                    color: lane.palette.text
                                  }}
                                  onClick={e => selectDay(e, lane.fallbackDay)}
                                >
                                  <Show when={lane.showName}>
                                    <span class="stay-bar-name" title="Voir le récapitulatif du séjour" onClick={e => openSummary(e, lane.stay.id)}>{lane.name}</span>
                                  </Show>
                                </div>
                              </div>
                            )}
                          </For>
                        </div>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>
          )}
        </For>
      </div>

      <div style="margin-top:16px;text-align:center;">
        <button type="button" class="secondary" onClick={showMore}>Afficher les mois suivants (+6 mois)</button>
      </div>
    </section>
  );
}
