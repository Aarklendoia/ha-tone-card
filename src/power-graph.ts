import { svg, type SVGTemplateResult } from "lit";
import type { HomeAssistant } from "./types";

export interface Point {
  /** Horodatage en ms. */
  t: number;
  v: number;
}

interface StatRow {
  start: number;
  mean?: number | null;
}

interface HistoryRow {
  s: string;
  lu?: number;
  lc?: number;
}

/** Ramène des mesures brutes à une valeur moyenne par tranche de `bucketMs`. */
const bucketize = (raw: Point[], start: number, bucketMs: number): Point[] => {
  const sums = new Map<number, { sum: number; n: number }>();
  for (const p of raw) {
    const k = Math.max(0, Math.floor((p.t - start) / bucketMs));
    const b = sums.get(k) ?? { sum: 0, n: 0 };
    b.sum += p.v;
    b.n += 1;
    sums.set(k, b);
  }
  return [...sums.entries()].sort(([a], [b]) => a - b).map(([k, b]) => ({ t: start + k * bucketMs, v: b.sum / b.n }));
};

/**
 * Puissance moyenne sur les `hours` dernières heures, par pas de 5 min.
 * Lit les statistiques du recorder (capteur avec state_class), sinon l'historique brut.
 */
export async function fetchPower(hass: HomeAssistant, entityId: string, hours: number): Promise<Point[]> {
  const end = Date.now();
  const start = end - hours * 3600_000;
  const startIso = new Date(start).toISOString();

  const stats = await hass
    .callWS<Record<string, StatRow[]>>({
      type: "recorder/statistics_during_period",
      start_time: startIso,
      statistic_ids: [entityId],
      period: "5minute",
      types: ["mean"],
    })
    .catch(() => ({}) as Record<string, StatRow[]>);
  const rows = (stats[entityId] ?? []).filter((r) => typeof r.mean === "number");
  if (rows.length > 1) return rows.map((r) => ({ t: r.start, v: r.mean as number }));

  const hist = await hass.callWS<Record<string, HistoryRow[]>>({
    type: "history/history_during_period",
    start_time: startIso,
    entity_ids: [entityId],
    minimal_response: true,
    no_attributes: true,
  });
  const raw = (hist[entityId] ?? [])
    .map((r) => ({ t: Math.max(start, (r.lu ?? r.lc ?? start / 1000) * 1000), v: Number(r.s) }))
    .filter((p) => Number.isFinite(p.v));
  return bucketize(raw, start, 5 * 60_000);
}

/** Courbe sans axe : l'aire sous la puissance, de 0 au maximum de la période. */
export function sparkline(points: Point[], from: number, to: number): SVGTemplateResult | undefined {
  if (points.length < 2) return undefined;
  const max = Math.max(...points.map((p) => p.v), 1);
  const W = 100;
  const H = 30;
  const x = (t: number) => (((t - from) / (to - from)) * W).toFixed(2);
  const y = (v: number) => (H - (Math.max(0, v) / max) * (H - 1)).toFixed(2);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.t)},${y(p.v)}`).join(" ");
  const area = `${line} L${x(points[points.length - 1].t)},${H} L${x(points[0].t)},${H} Z`;
  return svg`
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <path class="area" d=${area}></path>
      <path class="line" d=${line}></path>
    </svg>
  `;
}
