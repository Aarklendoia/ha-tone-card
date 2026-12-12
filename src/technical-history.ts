import type { HomeAssistant } from "./types";

/** Dernière valeur numérique connue d'une entité, avec son heure (ms). */
export interface LastValue {
  v: number;
  t: number;
}

interface HistoryRow {
  s: string;
  lu?: number;
  lc?: number;
}

/**
 * Dernière valeur numérique de chaque entité dans l'historique de Home Assistant.
 *
 * aldes_usb ne publie les mesures techniques (rapport 0x24) que pendant le suivi technique et les passe
 * à « inconnu » dès qu'il s'arrête. Le recorder, lui, a gardé les valeurs : on y relit le dernier relevé.
 */
export async function fetchLastValues(hass: HomeAssistant, entityIds: string[], days: number): Promise<Record<string, LastValue>> {
  if (!entityIds.length) return {};
  const hist = await hass.callWS<Record<string, HistoryRow[]>>({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - days * 86_400_000).toISOString(),
    entity_ids: entityIds,
    minimal_response: true,
    no_attributes: true,
  });
  const out: Record<string, LastValue> = {};
  for (const id of entityIds) {
    const rows = hist[id] ?? [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const v = Number(rows[i].s);
      if (rows[i].s !== "" && Number.isFinite(v)) {
        // Heure de fin de validité (passage à « inconnu ») : c'est la mesure la plus récente qu'on ait.
        const end = rows[i + 1] ?? rows[i];
        out[id] = { v, t: (end.lu ?? end.lc ?? 0) * 1000 };
        break;
      }
    }
  }
  return out;
}
