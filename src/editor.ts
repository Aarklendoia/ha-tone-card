import { LitElement, css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { HomeAssistant, RoomConfig, ToneCardConfig } from "./types";

const fire = (el: HTMLElement, config: ToneCardConfig) =>
  el.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));

const entity = (name: string, domain: string | string[]) => ({ name, selector: { entity: { domain } } });

const empty = (v: unknown) => v === undefined || v === null || v === "";

/** Ajoute à config ce que found apporte pour les champs vides, sous-objets compris ; compte les ajouts. */
function fillMissing(config: Record<string, any>, found: Record<string, any>): [Record<string, any>, number] {
  let added = 0;
  const out = { ...config };
  for (const [key, value] of Object.entries(found)) {
    if (empty(value)) continue;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const current = out[key];
      if (current !== undefined && (typeof current !== "object" || Array.isArray(current))) continue;
      const [merged, n] = fillMissing(current ?? {}, value);
      if (n) [out[key], added] = [merged, added + n];
    } else if (Array.isArray(value)) {
      // Les pièces : seulement si la carte n'en a aucune.
      if (!out[key]?.length && value.length) [out[key], added] = [value, added + value.length];
    } else if (empty(out[key])) {
      out[key] = value;
      added++;
    }
  }
  return [out, added];
}

const MAIN_SCHEMA = (aqua: boolean, L: Record<string, string>) => [
  { name: "name", selector: { text: {} } },
  {
    type: "grid",
    name: "",
    schema: [
      {
        name: "model",
        selector: { select: { mode: "dropdown", options: [{ value: "air", label: "T.One AIR" }, { value: "aquaair", label: "T.One AquaAIR" }] } },
      },
      {
        name: "variant",
        selector: { select: { mode: "dropdown", options: [{ value: "reversible", label: L.opt_reversible }, { value: "heating", label: L.opt_heating }] } },
      },
      {
        name: "power",
        selector: {
          select: {
            mode: "dropdown",
            options: (aqua ? [4, 5, 6] : [4, 5, 6, 8]).map((p) => ({ value: String(p), label: `${p} kW` })),
          },
        },
      },
    ],
  },
  entity("air_mode", "select"),
  { type: "grid", name: "", schema: [entity("outdoor_temperature", "sensor"), entity("valve", ["sensor", "text_sensor"])] },
  { type: "grid", name: "", schema: [entity("power_sensor", "sensor"), entity("last_message", ["sensor", "text_sensor"])] },
  entity("heating_setback", "sensor"),
  { name: "message_timeout", selector: { number: { min: 0, max: 1440, step: 1, mode: "box", unit_of_measurement: "min" } } },
  { type: "grid", name: "", schema: [entity("data_available", "binary_sensor"), entity("gateway_status", "sensor"), entity("gateway_restart", "button")] },
  entity("clock_out_of_sync", "binary_sensor"),
  { type: "grid", name: "", schema: [entity("faults", ["sensor", "text_sensor"]), entity("filter", "sensor"), entity("defrost", "binary_sensor")] },
  { type: "grid", name: "", schema: [entity("outdoor_fault", ["sensor", "text_sensor"]), entity("compressor_protection", ["sensor", "text_sensor"])] },
  ...(aqua
    ? [
        {
          type: "expandable",
          name: "",
          title: L.group_dhw,
          schema: [
            entity("dhw_mode", "select"),
            entity("dhw_level", "sensor"),
            { type: "grid", name: "", schema: [entity("dhw_temperature_top", "sensor"), entity("dhw_temperature_bottom", "sensor")] },
            { type: "grid", name: "", schema: [entity("dhw_setpoint", "number"), entity("dhw_volume", "sensor")] },
            { type: "grid", name: "", schema: [entity("household", ["sensor", "text_sensor"]), entity("dhw_heating", "binary_sensor")] },
            { type: "grid", name: "", schema: [entity("dhw_backup_heater", "binary_sensor"), entity("dhw_force_60", "switch")] },
          ],
        },
      ]
    : []),
  {
    type: "expandable",
    name: "energy",
    title: L.group_energy,
    schema: [
      { type: "grid", name: "", schema: ["heating", "cooling", "dhw", "total"].map((k) => entity(k, "sensor")) },
      { type: "grid", name: "", schema: ["heating_backup", "dhw_backup"].map((k) => entity(k, "sensor")) },
    ],
  },
  {
    type: "expandable",
    name: "cost",
    title: L.group_cost,
    schema: [{ type: "grid", name: "", schema: ["heating", "cooling", "dhw", "total"].map((k) => entity(k, "sensor")) }],
  },
  {
    type: "expandable",
    name: "tariffs",
    title: L.group_tariffs,
    schema: [{ type: "grid", name: "", schema: [entity("peak", "sensor"), entity("off_peak", "sensor")] }],
  },
  {
    type: "expandable",
    name: "programs",
    title: L.group_programs,
    schema: [
      { type: "grid", name: "", schema: ["a", "b", "c", "d"].map((k) => entity(k, "sensor")) },
      entity("refresh", "button"),
      { name: "edit_action", selector: { text: {} } },
    ],
  },
  {
    type: "expandable",
    name: "vacation",
    title: L.group_vacation,
    schema: [
      { type: "grid", name: "", schema: [entity("departure", "sensor"), entity("return", "sensor")] },
      { type: "grid", name: "", schema: [entity("departure_input", "datetime"), entity("return_input", "datetime")] },
      { type: "grid", name: "", schema: [entity("program", "button"), entity("clear", "button")] },
      entity("frost_protection", "switch"),
    ],
  },
  {
    type: "expandable",
    name: "technical",
    title: L.group_technical,
    schema: [
      {
        type: "grid",
        name: "",
        schema: [
          "compressor_frequency",
          "compressor_target_frequency",
          "compressor_current",
          "compressor_outlet_temperature",
          "gas_temperature",
          "outside_exchanger_temperature",
          "indoor_fan_speed",
          "dhw_liquid_temperature",
          "exchanger_bend_temperature",
          "exchanger_capillary_temperature",
          "hp_temperature",
          "dhw_exchanger_pressure",
          "valve_12_actual_angle",
          "valve_12_target_angle",
          "valve_14_actual_angle",
          "valve_14_target_angle",
          "expansion_valve_position",
          "outdoor_fan_level",
          "target_airflow",
          "target_air_speed",
          "target_static_pressure",
          "compressor_runtime",
          "refrigerant_state",
        ].map((k) => entity(k, "sensor")),
      },
      { type: "grid", name: "", schema: [entity("monitoring_start", "button"), entity("monitoring_stop", "button"), entity("active_report", "sensor")] },
    ],
  },
  {
    type: "expandable",
    name: "",
    title: L.group_display,
    schema: [
      { name: "image", selector: { text: {} } },
      { type: "grid", name: "", schema: [{ name: "show_specs", selector: { boolean: {} } }, { name: "show_energy", selector: { boolean: {} } }] },
      {
        name: "energy_period",
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "day", label: L.opt_day },
              { value: "week", label: L.opt_week },
              { value: "month", label: L.opt_month },
              { value: "year", label: L.opt_year },
              { value: "total", label: L.opt_total },
            ],
          },
        },
      },
      { type: "grid", name: "", schema: [{ name: "show_power_graph", selector: { boolean: {} } }, { name: "show_programs", selector: { boolean: {} } }] },
      { name: "show_technical", selector: { boolean: {} } },
    ],
  },
];

const ROOM_SCHEMA = [
  { type: "grid", name: "", schema: [{ name: "name", selector: { text: {} } }, { name: "icon", selector: { icon: {} } }] },
  entity("climate", "climate"),
  { type: "grid", name: "", schema: [entity("temperature", "sensor"), entity("humidity", "sensor")] },
  entity("setpoint", "number"),
  entity("active", "binary_sensor"),
  { name: "vents", selector: { entity: { domain: "binary_sensor", multiple: true } } },
];

const LABELS_FR = {
  name: "Nom",
  model: "Modèle",
  variant: "Version",
  power: "Puissance",
  air_mode: "Mode global (select)",
  outdoor_temperature: "Température extérieure",
  valve: "Aiguillage vanne (Air / ECS)",
  last_message: "Dernier message passerelle",
  message_timeout: "Masquer le message après (min, 0 = jamais)",
  data_available: "Données disponibles (binary_sensor)",
  clock_out_of_sync: "Horloge PAC décalée (aldes_usb ≥ 0.8.0)",
  gateway_status: "État du protocole (sensor)",
  gateway_restart: "Redémarrage passerelle (aldes_usb : button Restart)",
  household: "Composition du foyer (aldes_usb ≥ 0.6.1)",
  dhw_heating: "Chauffe de l'eau en cours (aldes_usb ≥ 0.8.0, expérimental)",
  heating_setback: "Réduit de chauffage en cours",
  dhw_setpoint: "Consigne eau chaude (number)",
  heating_backup: "Appoint électrique chauffage",
  frost_protection: "Hors-gel (switch)",
  refresh: "Bouton de relecture (aldes_usb : Report: Weekly schedules 0x23)",
  edit_action: "Action d'écriture (TOUG : esphome.<nœud>_change_prog)",
  dhw_backup: "Appoint électrique eau chaude",
  dhw_volume: "Volume d'eau chaude restant",
  dhw_backup_heater: "Routeur solaire : demande d'appoint (TOUG)",
  dhw_force_60: "Routeur solaire : forçage 60° (TOUG)",
  peak: "Tarif heures pleines (ou tarif unique)",
  off_peak: "Tarif heures creuses",
  faults: "Défauts PAC",
  filter: "État du filtre",
  defrost: "Dégivrage",
  power_sensor: "Puissance instantanée (W)",
  a: "Programme A",
  b: "Programme B",
  c: "Programme C",
  d: "Programme D",
  dhw_mode: "Mode ECS",
  dhw_level: "Niveau ECS (% ou /5)",
  dhw_temperature_top: "Température haut ballon",
  dhw_temperature_bottom: "Température bas ballon",
  heating: "Chauffage",
  cooling: "Froid",
  dhw: "ECS",
  total: "Total",
  departure: "Départ",
  return: "Retour",
  clear: "Bouton annuler vacances",
  departure_input: "Saisie du départ (datetime)",
  return_input: "Saisie du retour (datetime)",
  program: "Bouton programmer vacances",
  image: "Image (URL, vide = officielle)",
  show_specs: "Caractéristiques",
  show_energy: "Énergie",
  energy_period: "Période d'énergie par défaut",
  show_power_graph: "Courbe de puissance (24 h)",
  show_programs: "Programmes A à D",
  show_technical: "Section Technique",
  technical: "Mesures techniques",
  compressor_frequency: "Fréquence compresseur",
  compressor_target_frequency: "Fréquence visée compresseur",
  compressor_current: "Courant compresseur",
  compressor_outlet_temperature: "Température sortie compresseur",
  gas_temperature: "Température ligne gaz",
  outside_exchanger_temperature: "Température échangeur extérieur",
  indoor_fan_speed: "Vitesse ventilateur intérieur",
  dhw_liquid_temperature: "Th4 ligne liquide ECS",
  exchanger_bend_temperature: "Th5 échangeur (crosse)",
  exchanger_capillary_temperature: "Th6 échangeur (capillaire)",
  hp_temperature: "Température HP (AquaAIR)",
  dhw_exchanger_pressure: "Pression échangeur eau chaude",
  valve_12_actual_angle: "Vanne 3 voies 1/2, angle réel (AquaAIR)",
  valve_12_target_angle: "Vanne 3 voies 1/2, angle visé (AquaAIR)",
  valve_14_actual_angle: "Vanne 3 voies 1/4, angle réel (AquaAIR)",
  valve_14_target_angle: "Vanne 3 voies 1/4, angle visé (AquaAIR)",
  expansion_valve_position: "Détendeur EEV1 (TOUG)",
  outdoor_fan_level: "Ventilateur extérieur (TOUG)",
  target_airflow: "Débit d'air cible (TOUG)",
  target_air_speed: "Vitesse d'air cible (TOUG)",
  target_static_pressure: "Pression statique cible (TOUG)",
  compressor_runtime: "Temps de marche compresseur (TOUG)",
  refrigerant_state: "État du circuit frigo (TOUG)",
  monitoring_start: "Bouton début du suivi technique (aldes_usb, 0x24)",
  monitoring_stop: "Bouton fin du suivi technique (aldes_usb, 0x21)",
  active_report: "Rapport en cours (aldes_usb ≥ 0.5.2, « Active report »)",
  outdoor_fault: "Défaut unité extérieure (TOUG)",
  compressor_protection: "Protection compresseur (TOUG)",
  icon: "Icône",
  climate: "Thermostat (climate)",
  temperature: "Température mesurée",
  humidity: "Humidité",
  setpoint: "Consigne (number, TOUG)",
  active: "Chauffe ou clim en cours (binary_sensor)",
  vents: "Bouches (binary_sensor, TOUG)",
  opt_reversible: "Réversible",
  opt_heating: "Chauffage seul",
  opt_day: "Aujourd'hui",
  opt_week: "Cette semaine",
  opt_month: "Ce mois-ci",
  opt_year: "Cette année",
  opt_total: "Total des compteurs",
  group_dhw: "Eau chaude (AquaAIR)",
  group_energy: "Énergie",
  group_cost: "Coûts",
  group_tariffs: "Tarifs",
  group_programs: "Plannings des programmes",
  group_vacation: "Vacances",
  group_technical: "Mesures techniques",
  group_display: "Affichage",
  rooms_title: "Pièces / zones",
  room_zone: "Zone",
  room_up: "Monter",
  room_down: "Descendre",
  room_remove: "Supprimer",
  room_add: "Ajouter une pièce",
  autofill: "Compléter automatiquement",
  autofill_hint: "Cherche les entités de la passerelle pour les champs vides, sans toucher aux autres.",
  autofill_done: "champ(s) complété(s)",
  autofill_none: "Rien à compléter : aucune autre entité reconnue.",
};

/** Libellés de l'éditeur en anglais : mêmes clés que LABELS_FR, vérifiées par TypeScript. */
const LABELS_EN: Record<keyof typeof LABELS_FR, string> = {
  name: "Name",
  model: "Model",
  variant: "Version",
  power: "Power",
  air_mode: "Global mode (select)",
  outdoor_temperature: "Outdoor temperature",
  valve: "Valve position (Air / DHW)",
  last_message: "Last gateway message",
  message_timeout: "Hide the message after (min, 0 = never)",
  data_available: "Data available (binary_sensor)",
  clock_out_of_sync: "Heat pump clock out of sync (aldes_usb ≥ 0.8.0)",
  gateway_status: "Protocol status (sensor)",
  gateway_restart: "Gateway restart (aldes_usb: button Restart)",
  household: "Household composition (aldes_usb ≥ 0.6.1)",
  dhw_heating: "Water heating in progress (aldes_usb ≥ 0.8.0, experimental)",
  heating_setback: "Active heating setback",
  dhw_setpoint: "Hot water setpoint (number)",
  heating_backup: "Heating electric backup",
  frost_protection: "Frost protection (switch)",
  refresh: "Read-again button (aldes_usb: Report: Weekly schedules 0x23)",
  edit_action: "Write action (TOUG: esphome.<node>_change_prog)",
  dhw_backup: "Hot water electric backup",
  dhw_volume: "Remaining hot water volume",
  dhw_backup_heater: "Solar router: backup request (TOUG)",
  dhw_force_60: "Solar router: 60° forcing (TOUG)",
  peak: "Peak tariff (or single tariff)",
  off_peak: "Off-peak tariff",
  faults: "Heat pump faults",
  filter: "Filter state",
  defrost: "Defrost",
  power_sensor: "Instant power (W)",
  a: "Program A",
  b: "Program B",
  c: "Program C",
  d: "Program D",
  dhw_mode: "DHW mode",
  dhw_level: "DHW level (% or /5)",
  dhw_temperature_top: "Tank top temperature",
  dhw_temperature_bottom: "Tank bottom temperature",
  heating: "Heating",
  cooling: "Cooling",
  dhw: "DHW",
  total: "Total",
  departure: "Departure",
  return: "Return",
  clear: "Clear vacation button",
  departure_input: "Departure input (datetime)",
  return_input: "Return input (datetime)",
  program: "Program vacation button",
  image: "Image (URL, empty = official)",
  show_specs: "Specifications",
  show_energy: "Energy",
  energy_period: "Default energy period",
  show_power_graph: "Power curve (24 h)",
  show_programs: "Programs A to D",
  show_technical: "Technical section",
  technical: "Technical readings",
  compressor_frequency: "Compressor frequency",
  compressor_target_frequency: "Compressor target frequency",
  compressor_current: "Compressor current",
  compressor_outlet_temperature: "Compressor outlet temperature",
  gas_temperature: "Gas line temperature",
  outside_exchanger_temperature: "Outdoor exchanger temperature",
  indoor_fan_speed: "Indoor fan speed",
  dhw_liquid_temperature: "Th4 DHW liquid line",
  exchanger_bend_temperature: "Th5 exchanger (bend)",
  exchanger_capillary_temperature: "Th6 exchanger (capillary)",
  hp_temperature: "HP temperature (AquaAIR)",
  dhw_exchanger_pressure: "Hot water exchanger pressure",
  valve_12_actual_angle: "3-way valve 1/2, actual angle (AquaAIR)",
  valve_12_target_angle: "3-way valve 1/2, target angle (AquaAIR)",
  valve_14_actual_angle: "3-way valve 1/4, actual angle (AquaAIR)",
  valve_14_target_angle: "3-way valve 1/4, target angle (AquaAIR)",
  expansion_valve_position: "EEV1 expansion valve (TOUG)",
  outdoor_fan_level: "Outdoor fan (TOUG)",
  target_airflow: "Target airflow (TOUG)",
  target_air_speed: "Target air speed (TOUG)",
  target_static_pressure: "Target static pressure (TOUG)",
  compressor_runtime: "Compressor runtime (TOUG)",
  refrigerant_state: "Refrigerant circuit state (TOUG)",
  monitoring_start: "Start technical monitoring button (aldes_usb, 0x24)",
  monitoring_stop: "Stop technical monitoring button (aldes_usb, 0x21)",
  active_report: "Active report (aldes_usb ≥ 0.5.2)",
  outdoor_fault: "Outdoor unit fault (TOUG)",
  compressor_protection: "Compressor protection (TOUG)",
  icon: "Icon",
  climate: "Thermostat (climate)",
  temperature: "Measured temperature",
  humidity: "Humidity",
  setpoint: "Setpoint (number, TOUG)",
  active: "Heating or cooling now (binary_sensor)",
  vents: "Vents (binary_sensor, TOUG)",
  opt_reversible: "Reversible",
  opt_heating: "Heating only",
  opt_day: "Today",
  opt_week: "This week",
  opt_month: "This month",
  opt_year: "This year",
  opt_total: "Meter totals",
  group_dhw: "Hot water (AquaAIR)",
  group_energy: "Energy",
  group_cost: "Costs",
  group_tariffs: "Tariffs",
  group_programs: "Program schedules",
  group_vacation: "Vacation",
  group_technical: "Technical readings",
  group_display: "Display",
  rooms_title: "Rooms / zones",
  room_zone: "Zone",
  room_up: "Move up",
  room_down: "Move down",
  room_remove: "Remove",
  room_add: "Add a room",
  autofill: "Fill in automatically",
  autofill_hint: "Looks for the gateway's entities for the empty fields, leaving the others alone.",
  autofill_done: "field(s) filled in",
  autofill_none: "Nothing to fill in: no other entity recognised.",
};

/** Même règle que la carte : français si Home Assistant est en français, anglais sinon. */
const editorLabels = (lang?: string): Record<string, string> => (lang?.startsWith("fr") ? LABELS_FR : LABELS_EN);

@customElement("tone-card-editor")
export class ToneCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private _config?: ToneCardConfig;
  @state() private _autofillNote?: string;

  setConfig(config: ToneCardConfig) {
    this._config = config;
  }

  private get _labels(): Record<string, string> {
    return editorLabels(this.hass?.locale?.language ?? this.hass?.language);
  }

  private _label = (s: { name: string }) => this._labels[s.name] ?? s.name;

  private _mainChanged(ev: CustomEvent) {
    const value = { ...ev.detail.value };
    if (value.power !== undefined) value.power = Number(value.power);
    fire(this, { ...this._config!, ...value });
  }

  private _roomChanged(i: number, ev: CustomEvent) {
    const rooms = [...(this._config!.rooms ?? [])];
    rooms[i] = ev.detail.value as RoomConfig;
    fire(this, { ...this._config!, rooms });
  }

  private _move(i: number, delta: number) {
    const rooms = [...(this._config!.rooms ?? [])];
    const j = i + delta;
    if (j < 0 || j >= rooms.length) return;
    [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
    fire(this, { ...this._config!, rooms });
  }

  private _remove(i: number) {
    const rooms = (this._config!.rooms ?? []).filter((_, k) => k !== i);
    fire(this, { ...this._config!, rooms });
  }

  private _autofill() {
    const card = customElements.get("tone-card") as unknown as { getStubConfig(h: HomeAssistant): Partial<ToneCardConfig> };
    // model et variant ont toujours une valeur détectée : ils ne remplacent jamais un choix, même vide.
    const { model, variant, ...found } = card.getStubConfig(this.hass!);
    const [config, added] = fillMissing(this._config!, found);
    const L = this._labels;
    this._autofillNote = added ? `${added} ${L.autofill_done}` : L.autofill_none;
    if (added) fire(this, config as ToneCardConfig);
  }

  private _add() {
    fire(this, { ...this._config!, rooms: [...(this._config!.rooms ?? []), {}] });
  }

  render() {
    if (!this.hass || !this._config) return nothing;
    const data = {
      show_specs: true,
      show_energy: true,
      show_power_graph: true,
      show_programs: true,
      show_technical: true,
      ...this._config,
      power: this._config.power ? String(this._config.power) : undefined,
    };
    const rooms = this._config.rooms ?? [];
    const L = this._labels;
    return html`
      <div class="autofill">
        <button class="add" @click=${this._autofill}><ha-icon icon="mdi:auto-fix"></ha-icon> ${L.autofill}</button>
        <span>${this._autofillNote ?? L.autofill_hint}</span>
      </div>
      <ha-form
        .hass=${this.hass}
        .data=${data}
        .schema=${MAIN_SCHEMA(this._config.model === "aquaair", L)}
        .computeLabel=${this._label}
        @value-changed=${this._mainChanged}
      ></ha-form>
      <h3>${L.rooms_title}</h3>
      ${rooms.map(
        (room, i) => html`
          <div class="room">
            <div class="room-head">
              <b>${room.name || room.climate || `${L.room_zone} ${i + 1}`}</b>
              <span>
                <ha-icon-button .label=${L.room_up} ?disabled=${i === 0} @click=${() => this._move(i, -1)}>
                  <ha-icon icon="mdi:arrow-up"></ha-icon>
                </ha-icon-button>
                <ha-icon-button .label=${L.room_down} ?disabled=${i === rooms.length - 1} @click=${() => this._move(i, 1)}>
                  <ha-icon icon="mdi:arrow-down"></ha-icon>
                </ha-icon-button>
                <ha-icon-button .label=${L.room_remove} @click=${() => this._remove(i)}>
                  <ha-icon icon="mdi:delete-outline"></ha-icon>
                </ha-icon-button>
              </span>
            </div>
            <ha-form
              .hass=${this.hass}
              .data=${{ ...room, vents: room.vents === undefined ? [] : Array.isArray(room.vents) ? room.vents : [room.vents] }}
              .schema=${ROOM_SCHEMA}
              .computeLabel=${this._label}
              @value-changed=${(e: CustomEvent) => this._roomChanged(i, e)}
            ></ha-form>
          </div>
        `,
      )}
      <button class="add" @click=${this._add}><ha-icon icon="mdi:plus"></ha-icon> ${L.room_add}</button>
    `;
  }

  static styles = css`
    .autofill {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }
    .autofill .add {
      flex: none;
    }
    h3 {
      margin: 24px 0 8px;
      font-weight: 500;
    }
    .room {
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px 12px;
      margin-bottom: 12px;
    }
    .room-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .add {
      font: inherit;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      border: 1px dashed var(--divider-color);
      background: none;
      color: var(--primary-color);
      cursor: pointer;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "tone-card-editor": ToneCardEditor;
  }
}
