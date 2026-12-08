/**
 * Plannings hebdomadaires des programmes A..D, ramenés à une grille 7 jours × 24 heures
 * (true = Confort ; sinon Éco pour A/B, Arrêt pour C/D).
 *
 * Formats reconnus :
 * - aldes_usb (components/aldes_usb/schedule_format.h) : jours identiques consécutifs regroupés,
 *   « Mon-Fri 07:00-09:00, 17:00-22:00; Sat-Sun Comfort; … », avec « Eco » / « Off » pour une
 *   journée sans Confort. Au-delà de 255 caractères : « C=Comfort .=Eco; Mon CCC…...; … ».
 * - TOUG : une ligne par jour, « Lundi : 7h-9h, 17h-22h ».
 */

export type WeekGrid = boolean[][];

const EN_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FR_DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const emptyWeek = (): WeekGrid => Array.from({ length: 7 }, () => Array<boolean>(24).fill(false));

const fill = (day: boolean[], from: number, to: number) => {
  for (let h = Math.max(0, from); h < Math.min(24, to); h++) day[h] = true;
};

const parseAldes = (text: string): WeekGrid | undefined => {
  const week = emptyWeek();
  let found = false;
  for (const part of text.split(/;\s*/)) {
    if (/^C=/.test(part)) continue;
    const m = part.match(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:-(Mon|Tue|Wed|Thu|Fri|Sat|Sun))? (.+)$/);
    if (!m) return undefined;
    const first = EN_DAYS.indexOf(m[1]);
    const last = m[2] ? EN_DAYS.indexOf(m[2]) : first;
    const body = m[3].trim();
    const hours = Array<boolean>(24).fill(false);
    if (body === "Comfort") hours.fill(true);
    else if (/^[C.]{24}$/.test(body)) [...body].forEach((c, h) => (hours[h] = c === "C"));
    else if (body !== "Eco" && body !== "Off") {
      const ranges = [...body.matchAll(/(\d{2}):00-(\d{2}):00/g)];
      if (!ranges.length) return undefined;
      for (const r of ranges) fill(hours, Number(r[1]), Number(r[2]));
    }
    for (let d = first; d <= last; d++) week[d] = [...hours];
    found = true;
  }
  return found ? week : undefined;
};

const parseToug = (text: string): WeekGrid | undefined => {
  const week = emptyWeek();
  let found = false;
  for (const line of text.split(/\n+/)) {
    const m = line.trim().match(/^([a-zé]+)\s*:\s*(.*)$/i);
    const d = m ? FR_DAYS.indexOf(m[1].toLowerCase()) : -1;
    if (d < 0) continue;
    for (const r of m![2].matchAll(/(\d{1,2})h\d{0,2}\s*-\s*(\d{1,2})h/g)) fill(week[d], Number(r[1]), Number(r[2]));
    found = true;
  }
  return found ? week : undefined;
};

/** Grille de la semaine, ou undefined si le texte n'est pas reconnu. */
export function parseSchedule(text: string): WeekGrid | undefined {
  const s = text.trim();
  if (!s) return undefined;
  return /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun|C=)/.test(s) ? parseAldes(s) : parseToug(s);
}

/** Plages de Confort d'une journée, « 07:00-09:00, 17:00-22:00 ». */
export function dayRanges(day: boolean[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (let h = 0; h < 24; ) {
    if (!day[h]) {
      h++;
      continue;
    }
    const from = h;
    while (h < 24 && day[h]) h++;
    out.push({ from, to: h });
  }
  return out;
}
