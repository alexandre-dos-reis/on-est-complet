// Fonctions pures (dates, libellés, couleurs), sans dépendance à Svelte ni au DOM.
import type { MemberType, Room, Stay } from "./types.ts";

export type Palette = { bg: string; text: string };

export interface PlanningLane {
  stay: Stay;
  startCol: number;
  endCol: number;
  startCap: boolean;
  endCap: boolean;
  showName: boolean;
  fallbackDay: string | null;
  name: string;
  palette: Palette;
}

export interface PlanningWeek {
  days: (string | null)[];
  lanes: PlanningLane[];
  extraLaneSpace: number;
}

export interface PlanningMonth {
  key: string;
  label: string;
  weeks: PlanningWeek[];
}

export const ZONE_STYLES = [
  { bg: "rgba(20, 184, 166, 0.14)", border: "#14b8a6", title: "#5eead4" },
  { bg: "rgba(139, 92, 246, 0.15)", border: "#a78bfa", title: "#ddd6fe" },
  { bg: "rgba(190, 24, 93, 0.18)", border: "#be185d", title: "#f9a8d4" },
  { bg: "rgba(6, 182, 212, 0.14)", border: "#22d3ee", title: "#67e8f9" },
  { bg: "rgba(157, 23, 77, 0.18)", border: "#db2777", title: "#fbcfe8" }
];

const HOUSEHOLD_BAR_PALETTE: Palette[] = [
  { bg: "#14b8a6", text: "#061816" },
  { bg: "#9f7aea", text: "#140929" },
  { bg: "#be185d", text: "#fff1f6" },
  { bg: "#0284c7", text: "#061826" },
  { bg: "#7c3aed", text: "#f5f3ff" },
  { bg: "#0d9488", text: "#051917" }
];

export const MEMBER_LABELS: Record<MemberType, string> = { adult: "Adulte", child: "Enfant", baby: "Bébé" };

export function getHouseholdColor(key: string | null | undefined): Palette {
  const str = String(key || "foyer");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return HOUSEHOLD_BAR_PALETTE[hash % HOUSEHOLD_BAR_PALETTE.length];
}

export function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function getDatesBetween(startStr: string, endStr: string): string[] {
  if (!startStr || !endStr || endStr < startStr) return [];
  const dates: string[] = [];
  const cur = new Date(startStr + "T00:00:00");
  const end = new Date(endStr + "T00:00:00");
  while (cur <= end && dates.length < 62) {
    // Date locale : toISOString() passerait en UTC et décalerait d'un jour en France.
    dates.push(toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate()));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export function formatDateFr(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function formatDayLabelShort(isoDate: string): string {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString("fr-FR", { weekday: "long" });
  const monthShort = dt.toLocaleDateString("fr-FR", { month: "short" });
  return `${weekday} ${d} ${monthShort}`;
}

export function formatBedDescription(r: Room): string {
  const parts: string[] = [];
  if (r.double_beds) parts.push(`${r.double_beds} ${r.double_beds > 1 ? "lits doubles" : "lit double"}`);
  if (r.single_beds) parts.push(`${r.single_beds} ${r.single_beds > 1 ? "lits simples" : "lit simple"}`);
  if (r.baby_beds) parts.push(`${r.baby_beds} ${r.baby_beds > 1 ? "lits bébé" : "lit bébé"}`);
  return parts.join(", ");
}

/** Repas triés par date, sans muter le tableau d'origine (état de l'app). */
export function sortedMeals(stay: Stay) {
  return [...(stay.stay_meals || [])].sort((a, b) => a.meal_date.localeCompare(b.meal_date));
}

/**
 * Construit les mois du planning : semaines (7 cases, null hors du mois)
 * et, pour chaque semaine, une « lane » par séjour qui la traverse.
 */
export function buildPlanningMonths(now: Date, monthOffset: number, monthsCount: number, stays: Stay[]): PlanningMonth[] {
  const months: PlanningMonth[] = [];
  for (let i = 0; i < monthsCount; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + monthOffset + i, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const firstWeekday = (d.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const weeks: (string | null)[][] = [];
    let currentWeek: (string | null)[] = new Array(7).fill(null);
    let col = firstWeekday;
    for (let day = 1; day <= daysInMonth; day++) {
      currentWeek[col] = toIsoDate(year, month, day);
      col++;
      if (col === 7) {
        weeks.push(currentWeek);
        currentWeek = new Array(7).fill(null);
        col = 0;
      }
    }
    if (currentWeek.some(Boolean)) weeks.push(currentWeek);

    months.push({
      key: `${year}-${month}`,
      label: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
      weeks: weeks.map(days => {
        const validDays = days.filter((d): d is string => d !== null);
        const weekStart = validDays[0];
        const weekEnd = validDays[validDays.length - 1];
        const weekStays = stays.filter(s => s.start_date <= weekEnd && s.end_date >= weekStart);
        const lanes = weekStays.map((stay): PlanningLane => {
          let startCol = -1;
          let endCol = -1;
          for (let c = 0; c < 7; c++) {
            const day = days[c];
            if (day && stay.start_date <= day && stay.end_date >= day) {
              if (startCol === -1) startCol = c;
              endCol = c;
            }
          }
          return {
            stay,
            startCol,
            endCol,
            startCap: stay.start_date >= weekStart,
            endCap: stay.end_date <= weekEnd,
            showName: stay.start_date >= weekStart && stay.start_date <= weekEnd,
            fallbackDay: days[startCol],
            name: stay.profiles?.account_name || "Réservé",
            palette: getHouseholdColor(stay.profile_id || stay.profiles?.account_name || stay.id)
          };
        }).filter(l => l.startCol !== -1);
        const lanesCount = Math.max(1, weekStays.length);
        return { days, lanes, extraLaneSpace: lanesCount > 1 ? (lanesCount - 1) * 23 : 0 };
      })
    });
  }
  return months;
}
