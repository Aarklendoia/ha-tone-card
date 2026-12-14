import type { HomeAssistant } from "./types";

/** Dernière valeur numérique connue d'une entité, avec son heure (ms). */
export interface LastValue {
  v: number;
  t: number;
}

/** Derniers relevés techniques, et l'heure de fin du dernier suivi quand la passerelle la donne. */
export interface LastReadings {
  values: Record<string, LastValue>;
  /** Fin du dernier passage du capteur de rapport sur le rapport du suivi (ms). */
  until?: number;
}

interface HistoryRow {
  s: string;
  lu?: number;
  lc?: number;
}

const rowTime = (r: HistoryRow) => (r.lu ?? r.lc ?? 0) * 1000;

/**
 * Derniers relevés techniques dans l'historique de Home Assistant.
 *
 * Avant 0.5.2, aldes_usb passait les mesures du rapport 0x24 à « inconnu » dès la fin du suivi technique :
 * le recorder a gardé la dernière valeur, et la fin de sa validité date le relevé.
 * Depuis 0.5.2, les mesures gardent leur valeur : seul le capteur « Active report » dit quand le suivi s'est arrêté.
 */
export async function fetchLastValues(
  hass: HomeAssistant,
  entityIds: string[],
  days: number,
  report?: { id: string; state: string },
): Promise<LastReadings> {
  if (!entityIds.length) return { values: {} };
  const hist = await hass.callWS<Record<string, HistoryRow[]>>({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - days * 86_400_000).toISOString(),
    entity_ids: report ? [...entityIds, report.id] : entityIds,
    minimal_response: true,
    no_attributes: true,
  });
  const values: Record<string, LastValue> = {};
  for (const id of entityIds) {
    const rows = hist[id] ?? [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const v = Number(rows[i].s);
      if (rows[i].s !== "" && Number.isFinite(v)) {
        // Heure de fin de validité (passage à « inconnu ») : c'est la mesure la plus récente qu'on ait.
        values[id] = { v, t: rowTime(rows[i + 1] ?? rows[i]) };
        break;
      }
    }
  }
  let until: number | undefined;
  if (report) {
    const rows = hist[report.id] ?? [];
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].s === report.state) {
        // Sortie du suivi : premier changement d'état qui suit. Sans lui, le suivi s'est interrompu sans retour.
        if (rows[i + 1]) until = rowTime(rows[i + 1]);
        break;
      }
    }
  }
  return { values, until };
}
