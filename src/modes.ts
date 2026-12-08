/**
 * Interprétation des options du select de mode global.
 *
 * aldes_usb : "Off", "Heating comfort", "Heating eco", "Heating program A",
 *             "Heating program B", "Cooling comfort", "Cooling boost",
 *             "Cooling program C", "Cooling program D"
 * TOUG      : "Off", "Confort Chauffage", "Eco Chauffage", "Prog A Chauffage",
 *             "Prog B Chauffage", "Confort Clim", "Boost Clim", "Prog C Clim", "Prog D Clim"
 *
 * On lit toujours les options réelles de l'entité : la carte ne renvoie que des
 * chaînes que l'appareil a lui-même déclarées.
 */
export type AirKind = "off" | "heat" | "cool";
export type AirFlavor = "off" | "comfort" | "eco" | "boost" | "program";

export interface AirMode {
  option: string;
  kind: AirKind;
  flavor: AirFlavor;
  program?: string;
}

export function parseAirMode(option: string): AirMode {
  const s = option.toLowerCase();
  if (/^(off|arr[eê]t|stop)$/.test(s.trim())) return { option, kind: "off", flavor: "off" };
  const prog = s.match(/prog(?:ram(?:me)?)?\.?\s*([a-d])\b/);
  // Programmes A/B = chauffage, C/D = clim, même si le libellé l'omet.
  let kind: AirKind = /cool|clim|froid|refroid/.test(s)
    ? "cool"
    : /heat|chauff/.test(s)
      ? "heat"
      : prog && "cd".includes(prog[1])
        ? "cool"
        : "heat";
  const flavor: AirFlavor = prog
    ? "program"
    : /eco|éco/.test(s)
      ? "eco"
      : /boost/.test(s)
        ? "boost"
        : "comfort";
  return { option, kind, flavor, program: prog?.[1].toUpperCase() };
}

export const FLAVOR_ICON: Record<AirFlavor, string> = {
  off: "mdi:power",
  comfort: "mdi:sofa-outline",
  eco: "mdi:leaf",
  boost: "mdi:rocket-launch-outline",
  program: "mdi:calendar-clock",
};

export const KIND_ICON: Record<AirKind, string> = {
  off: "mdi:power",
  heat: "mdi:fire",
  cool: "mdi:snowflake",
};

export type DhwKind = "off" | "on" | "boost";

export function parseDhwMode(option: string): DhwKind {
  const s = option.toLowerCase();
  if (/boost/.test(s)) return "boost";
  if (/^(off|arr[eê]t)$/.test(s.trim())) return "off";
  return "on";
}
