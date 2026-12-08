import type { ToneModel } from "./types";
import airImg from "../assets/tone-air.webp";
import aquaairImg from "../assets/tone-aquaair.webp";

/**
 * Visuels de l'unité : rendus officiels Aldes retouchés (assets/), intégrés au
 * bundle. Accessoires : chargés depuis le CDN Aldes. En cas d'erreur, la carte
 * bascule sur un SVG neutre.
 */
const CATALOGUE = "https://assets.aldes.fr/assets/media/Catalogue_Aldes/Corpo/Produits/02-Chauffage_PAC";

export const IMAGES = {
  // Unité intérieure + groupe extérieur, détourés sans socle, intégrés au bundle.
  air: airImg,
  aquaair: aquaairImg,
  thermostat: `${CATALOGUE}/02-PAC_Air_Air/TOne/TOne-AIR-AquaAIR-Thermostat_Accessoires_001_small.png`,
  vent: `${CATALOGUE}/03-PAC_Air_Air_Triple_Service/TOne-AquaAIR/TOne-AIR-AquaAIR-Bouche-Motorisee_Accessoires_001_small.png`,
  grille: `${CATALOGUE}/03-PAC_Air_Air_Triple_Service/TOne-AquaAIR/TOne-AIR-AquaAIR-Grille-Reprise_Accessoires_001_small.png`,
  control: `${CATALOGUE}/03-PAC_Air_Air_Triple_Service/TOne-AquaAIR/TOne-AquaAIR_Accessoires_001_small.png`,
} as const;

export function unitImage(model: ToneModel): string {
  return model === "aquaair" ? IMAGES.aquaair : IMAGES.air;
}

/** Silhouette de secours (unité intérieure + ballon optionnel). */
export function fallbackSvg(model: ToneModel): string {
  const tank =
    model === "aquaair"
      ? `<rect x="34" y="78" width="52" height="96" rx="4" fill="#e9ecef" stroke="#adb5bd"/>`
      : `<path d="M44 78v96M76 78v96M44 150h32" stroke="#adb5bd" stroke-width="3"/>`;
  return (
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 180"><rect x="30" y="6" width="60" height="72" rx="4" fill="#f1f3f5" stroke="#adb5bd"/><rect x="38" y="30" width="10" height="16" rx="2" fill="#343a40"/><rect x="56" y="14" width="3" height="56" rx="1.5" fill="#52c234"/>${tank}</svg>`,
    )
  );
}
