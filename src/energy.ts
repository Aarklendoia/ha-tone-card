import type { HomeAssistant } from "./types";

/** Période affichée dans la section Énergie ; « total » = index des compteurs. */
export type EnergyPeriod = "day" | "week" | "month" | "year" | "total";
export const ENERGY_PERIODS: EnergyPeriod[] = ["day", "week", "month", "year", "total"];

interface StatRow {
  start: number;
  change?: number | null;
}

/** Début de la période en heure locale : minuit, lundi, 1er du mois, 1er janvier. */
export function periodStart(period: Exclude<EnergyPeriod, "total">, now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === "week") d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (period === "month") d.setDate(1);
  if (period === "year") d.setMonth(0, 1);
  return d;
}

/**
 * Consommation (ou coût) de chaque compteur depuis le début de la période,
 * d'après les statistiques long terme du recorder (type « change »).
 * Un compteur sans statistiques est absent du résultat.
 */
export async function fetchPeriodChanges(
  hass: HomeAssistant,
  ids: string[],
  period: Exclude<EnergyPeriod, "total">,
): Promise<Record<string, number>> {
  const stats = await hass.callWS<Record<string, StatRow[]>>({
    type: "recorder/statistics_during_period",
    start_time: periodStart(period).toISOString(),
    statistic_ids: ids,
    period: period === "day" ? "hour" : period === "year" ? "month" : "day",
    types: ["change"],
  });
  const out: Record<string, number> = {};
  for (const id of ids) {
    const rows = stats[id];
    if (rows?.length) out[id] = rows.reduce((sum, r) => sum + (typeof r.change === "number" ? r.change : 0), 0);
  }
  return out;
}
