<script lang="ts">
  import { app, closeDayPopover } from "../lib/state.svelte.ts";
  import { buildPlanningMonths, toIsoDate } from "../lib/format.ts";

  const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

  let monthOffset = $state(0);
  let monthsCount = $state(6);

  let houseStays = $derived(app.stays.filter(s => s.house_id === app.houseId));
  let months = $derived(buildPlanningMonths(new Date(), monthOffset, monthsCount, houseStays));
  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  function shift(delta: number) {
    closeDayPopover();
    monthOffset += delta;
  }

  function reset() {
    closeDayPopover();
    monthOffset = 0;
    monthsCount = 6;
  }

  function showMore() {
    closeDayPopover();
    monthsCount += 6;
  }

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
    app.dayPopover = rect
      ? { date, cellRight: rect.right, cellLeft: rect.left, cellTop: rect.top }
      : { date, cellRight: event.clientX + 12, cellLeft: event.clientX - 12, cellTop: event.clientY };
  }

  function openSummary(event: MouseEvent, stayId: string) {
    event.stopPropagation();
    closeDayPopover();
    app.summaryStayId = stayId;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<section class="card tint-violet">
  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
    <h2 style="margin:0;">Planning des séjours</h2>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <button type="button" class="secondary small" onclick={() => shift(-1)}>← Mois précédent</button>
      <button type="button" class="secondary small" onclick={reset}>Aujourd'hui</button>
      <button type="button" class="secondary small" onclick={() => shift(1)}>Mois suivant →</button>
    </div>
  </div>

  <div class="planning-grid">
    {#each months as month (month.key)}
      <div class="month-card">
        <div class="month-title">{month.label}</div>
        <div class="cal-weekdays">
          {#each WEEKDAYS as w (w)}<div>{w}</div>{/each}
        </div>
        <div class="month-weeks">
          {#each month.weeks as week, wi (wi)}
            {@const padding = `${26 + week.extraLaneSpace}px`}
            <div class="week-block">
              <div class="week-days-grid">
                {#each week.days as iso, di (di)}
                  {#if iso}
                    <div
                      class="week-day-cell clickable"
                      class:today={iso === todayIso}
                      class:selected-day={app.dayPopover?.date === iso}
                      data-date={iso}
                      style:padding-bottom={padding}
                      onclick={e => selectDay(e, iso)}
                    >
                      <div class="cal-day-num">{Number(iso.slice(8))}</div>
                    </div>
                  {:else}
                    <div class="week-day-cell empty" style:padding-bottom={padding}></div>
                  {/if}
                {/each}
              </div>
              <div class="week-bars-overlay">
                {#each week.lanes as lane (lane.stay.id)}
                  <div class="week-bar-lane">
                    <div
                      class="stay-bar-segment"
                      class:start-cap={lane.startCap}
                      class:end-cap={lane.endCap}
                      style="grid-column:{lane.startCol + 1} / {lane.endCol + 2};background:{lane.palette.bg};color:{lane.palette.text};"
                      onclick={e => selectDay(e, lane.fallbackDay)}
                    >
                      {#if lane.showName}
                        <span class="stay-bar-name" title="Voir le récapitulatif du séjour" onclick={e => openSummary(e, lane.stay.id)}>{lane.name}</span>
                      {/if}
                    </div>
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </div>

  <div style="margin-top:16px;text-align:center;">
    <button type="button" class="secondary" onclick={showMore}>Afficher les mois suivants (+6 mois)</button>
  </div>
</section>
