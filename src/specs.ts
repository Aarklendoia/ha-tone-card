import type { ToneModel, TonePower, ToneVariant } from "./types";

/**
 * Caractéristiques constructeur relevées sur aldes.fr (décembre 2026).
 * Valeurs par puissance nominale (04 / 05 / 06 / 08 kW).
 */
export interface ToneSpecs {
  heating_7: number; // kW à +7/+20 °C
  heating_m7: number; // kW à -7/+20 °C
  cop_7: number;
  cop_m7: number;
  scop: number;
  cooling?: number; // kW à +35/+27 °C (réversible)
  eer?: number;
  seer?: number;
  airflow: string; // m³/h min/max
  noise_outdoor: number; // dB(A) à 4 m
  charge: number; // g de R32
}

const AIR: Record<TonePower, ToneSpecs> = {
  4: { heating_7: 4, heating_m7: 3.8, cop_7: 4.92, cop_m7: 3, scop: 4.4, cooling: 4, eer: 4, seer: 6.29, airflow: "100–1000", noise_outdoor: 38, charge: 1300 },
  5: { heating_7: 4.8, heating_m7: 4.6, cop_7: 4.55, cop_m7: 2.85, scop: 4.33, cooling: 4.5, eer: 3.9, seer: 6.23, airflow: "100–1000", noise_outdoor: 38, charge: 1300 },
  6: { heating_7: 6, heating_m7: 5.5, cop_7: 4.15, cop_m7: 2.6, scop: 4.19, cooling: 5, eer: 3.8, seer: 6.18, airflow: "100–1200", noise_outdoor: 42, charge: 1300 },
  8: { heating_7: 7.1, heating_m7: 6.4, cop_7: 4.2, cop_m7: 2.8, scop: 4.01, cooling: 7.1, eer: 3.75, seer: 6.11, airflow: "250–1200", noise_outdoor: 36, charge: 1800 },
};

const AQUA_NOISE: Record<number, number> = { 4: 37, 5: 37, 6: 39 };

export interface CommonSpecs {
  refrigerant: string;
  heating_range: string;
  cooling_range?: string;
  dhw_range?: string;
  energy_class: { heating: string; cooling?: string; dhw?: string };
  backup: string;
  indoor_noise: string;
  tank?: string;
  dhw_setpoint?: string;
  dhw_cop?: number;
  dimensions: string;
  powers: TonePower[];
}

export function getSpecs(model: ToneModel, power: TonePower): ToneSpecs | undefined {
  if (model === "aquaair") {
    if (power === 8) return undefined;
    return { ...AIR[power], noise_outdoor: AQUA_NOISE[power] };
  }
  return AIR[power];
}

/** Valeurs en texte libre, en français si Home Assistant est en français, en anglais sinon. */
export function getCommonSpecs(model: ToneModel, variant: ToneVariant, lang?: string): CommonSpecs {
  const reversible = variant === "reversible";
  const fr = !!lang?.startsWith("fr");
  if (model === "aquaair") {
    return {
      refrigerant: "R32 (PRG 675)",
      heating_range: "-20 / +20 °C",
      cooling_range: reversible ? "-15 / +43 °C" : undefined,
      dhw_range: "-5 / +30 °C",
      energy_class: { heating: "A+", cooling: reversible ? "A++" : undefined, dhw: "A+" },
      backup: fr ? "1500 W chauffage + 1500 W ECS" : "1500 W heating + 1500 W DHW",
      indoor_noise: "< 25 dB(A)",
      tank: fr ? "180 L émaillé · 240 L à 40 °C" : "180 L enamelled · 240 L at 40 °C",
      dhw_setpoint: "53 °C",
      dhw_cop: 3.3,
      dimensions: "1976 × 590 × 592 mm",
      powers: [4, 5, 6],
    };
  }
  return {
    refrigerant: "R32 (PRG 675)",
    heating_range: "-20 / +20 °C",
    cooling_range: reversible ? "-15 / +43 °C" : undefined,
    energy_class: { heating: "A+", cooling: reversible ? "A++" : undefined },
    backup: "1500 W",
    indoor_noise: "< 25 dB(A)",
    dimensions: fr ? "UE 750 × 510 × 526 mm" : "ODU 750 × 510 × 526 mm",
    powers: [4, 5, 6, 8],
  };
}
