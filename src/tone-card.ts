import { LitElement, html, nothing, svg, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { HassEntity, HomeAssistant, RoomConfig, ToneCardConfig, TonePower } from "./types";
import { FLAVOR_ICON, KIND_ICON, parseAirMode, parseDhwMode, type AirKind, type AirMode } from "./modes";
import { airModeLabel, dhwLabel, localizer, type LocalizeKey, type Localizer } from "./localize";
import { IMAGES, fallbackSvg, unitImage } from "./images";
import { getCommonSpecs, getSpecs } from "./specs";
import { styles } from "./styles";
import { fetchPower, sparkline, type Point } from "./power-graph";
import { ENERGY_PERIODS, fetchPeriodChanges, type EnergyPeriod } from "./energy";
import { gatewayMessage } from "./gateway-messages";
import { fetchLastValues, type LastReadings } from "./technical-history";
import { dayRanges, parseSchedule, toDataset, type WeekGrid } from "./schedule";
import "./editor";

const VERSION = "0.23.0"; // x-release-please-version
const SETPOINT_DEBOUNCE_MS = 900;
const POWER_HOURS = 24;
const POWER_REFRESH_MS = 5 * 60_000;
const MESSAGE_TIMEOUT_MIN = 10;
/** Délai d'observation d'une demande de rapport par aldes_usb. */
const REPORT_WAIT_MS = 180_000;
/** Profondeur de l'historique relu pour le dernier relevé technique. */
const TECH_HISTORY_DAYS = 30;
/** Clés de TechnicalConfig qui ne sont pas des mesures : boutons du suivi et rapport en cours. */
const TECH_CONTROLS = new Set(["monitoring_start", "monitoring_stop", "active_report"]);
/** Temps laissé à la passerelle pour redémarrer avant de reproposer le bouton. */
const RESTART_WAIT_MS = 60_000;
/** Rapport du suivi technique d'aldes_usb. */
const TECH_REPORT = "0x24";
/** Rapport de fonctionnement normal d'aldes_usb. */
const NORMAL_REPORT = "0x21";
/** Alerte ballon : la sécurité thermique KT°1 coupe à 80 °C, la TOUG coupe le routeur avant. */
const DHW_SAFETY_WARN = 78;
/** États d'un capteur de défauts qui signifient « aucun défaut ». */
const NO_FAULT = /^(|aucun|none|ok|0|0+x?0*|unknown)$/i;

console.info(`%c T.ONE-CARD %c ${VERSION} `, "color:#fff;background:#52c234;font-weight:700", "color:#52c234");

/** États d'erreur durables de protocol_status (aldes_usb) ; les états transitoires ne sont pas signalés. */
const GATEWAY_ERRORS: Record<string, LocalizeKey> = {
  persistence_error_tx_disabled: "gw_persistence",
  // aldes_usb ≥ 0.6.0 (USB natif d'ESPHome).
  tx_halted_restart_required: "gw_tx_halted",
  link_unavailable: "gw_link",
  // aldes_usb ≤ 0.5.2 (ancien pilote USB), pour les passerelles pas encore mises à jour.
  usb_restart_budget_exhausted: "gw_usb_exhausted",
  usb_off_restart_pending: "gw_usb_restart",
  usb_not_mounted: "gw_usb_missing",
  acquisition_suspended: "gw_acquisition",
  // aldes_usb ≤ 0.4.1.
  recovery_blocked: "gw_recovery",
};
/**
 * Série d'aldes_usb que suit cette version de la carte (noms d'entités, appareils). En 0.x, chaque version mineure
 * peut casser la compatibilité : une autre série déclenche un avertissement.
 */
const FIRMWARE_SERIES: [number, number] = [0, 8];
/** Erreur qui attend un redémarrage explicite de la passerelle avant toute nouvelle commande. */
const GATEWAY_RESTART_REQUIRED = "tx_halted_restart_required";

const isAvailable = (e?: HassEntity) => !!e && e.state !== "unavailable" && e.state !== "unknown";
/**
 * Entité fournie par la passerelle, même sans valeur pour l'instant (« unknown »).
 * Une entité du paquet développeur retirée du firmware reste dans Home Assistant en « unavailable » :
 * elle ne compte pas, et les sections qui en dépendent (programmes, technique) disparaissent.
 */
const isPresent = (e?: HassEntity) => !!e && e.state !== "unavailable";
const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

@customElement("tone-card")
export class ToneCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @state() private _config?: ToneCardConfig;
  /** Consignes en cours de saisie, avant envoi groupé. */
  @state() private _pending: Record<string, number> = {};
  private _timers: Record<string, number> = {};
  /** Puissance des dernières heures, rechargée toutes les 5 min. */
  @state() private _power?: Point[];
  private _powerFor?: string;
  private _powerAt = 0;
  /** Formulaire des vacances ouvert : dates au format datetime-local. */
  @state() private _energyPeriod?: EnergyPeriod;
  /** Consommations de la période choisie, par entité ; undefined pendant le chargement. */
  @state() private _energy?: Record<string, number>;
  private _energyFor?: string;
  private _energyAt = 0;
  /** Programme en cours d'édition : grille modifiée, valeur peinte pendant un glissé. */
  @state() private _progEdit?: { key: string; week: WeekGrid; paint?: boolean; busy?: boolean; error?: string };
  /** Programmes envoyés, affichés tels quels tant que le capteur n'a pas changé (60 s au plus). */
  @state() private _progSent: Record<string, { week: WeekGrid; text: string; at: number }> = {};
  /** Heure du dernier appui sur « Relire les programmes » (rapport 0x23 demandé). */
  @state() private _refreshAt = 0;
  /** Suivi technique : demande en cours (heure) et confirmation affichée avant de le lancer. */
  @state() private _monitorAt = 0;
  /** last_changed d'« Active report » au moment de la demande : l'attente cesse dès qu'il bouge. */
  private _monitorFrom?: string;
  private _refreshFrom?: string;
  @state() private _monitorAsk = false;
  /** Redémarrage de la passerelle : confirmation affichée, puis heure de la demande. */
  @state() private _restartAsk = false;
  @state() private _restartAt = 0;
  /** Dernier relevé technique lu dans l'historique, quand les mesures ne sont plus publiées. */
  @state() private _techLast?: LastReadings;
  private _techLastFor?: string;
  private _techLastAt = 0;
  @state() private _vacForm?: { dep: string; ret: string; error?: string; busy?: boolean };

  static styles = styles;

  static getConfigElement() {
    return document.createElement("tone-card-editor");
  }

  static getStubConfig(hass: HomeAssistant): Partial<ToneCardConfig> {
    const ids = Object.keys(hass.states);
    const airMode = ids.find((id) => {
      const opts: string[] = hass.states[id].attributes.options ?? [];
      return id.startsWith("select.") && opts.some((o) => /heating comfort|confort chauffage/i.test(o));
    });
    if (!airMode) return { model: "air", variant: "reversible", rooms: [] };

    // aldes_usb ≥ 0.7.0 : l'équipement Aldes (select, pièces, mesures) est un sous-appareil relié à la
    // passerelle (état, redémarrage, rapports). Les deux appareils n'ont pas le même préfixe d'entity_id :
    // on cherche donc les entités de l'appareil du select et de l'appareil par lequel il passe.
    const objPrefix = airMode.slice("select.".length).replace(/_?(global_air_mode|mode_air)$/, "");
    const namePrefix = String(hass.states[airMode].attributes.friendly_name ?? "").replace(/global air mode$/i, "").trim();
    const equipment = hass.devices?.[hass.entities?.[airMode]?.device_id ?? ""];
    const devices = new Set([equipment?.id, equipment?.via_device_id].filter(Boolean));
    const pool = devices.size
      ? Object.values(hass.entities ?? {})
          .filter((e) => e.device_id && devices.has(e.device_id) && e.entity_id in hass.states)
          .map((e) => e.entity_id)
      : undefined;
    const find = (domain: string, suffix: string) => {
      const id = `${domain}.${objPrefix}_${suffix}`;
      if (id in hass.states && (!pool || pool.includes(id))) return id;
      return pool?.find((p) => p === `${domain}.${suffix}` || (p.startsWith(`${domain}.`) && p.endsWith(`_${suffix}`)));
    };
    const dhwMode = find("select", "dhw_mode");
    const sum = (suffix: string) => ({
      heating: find("sensor", `heating_${suffix}`),
      cooling: find("sensor", `cooling_${suffix}`),
      dhw: find("sensor", `dhw_${suffix}`),
      total: find("sensor", `total_${suffix}`),
    });
    const prune = <T extends object>(o: T) =>
      Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
    const rooms = (pool ?? ids)
      .filter(
        (id) =>
          id.startsWith("climate.") &&
          (pool ||
            (namePrefix ? String(hass.states[id].attributes.friendly_name ?? "").startsWith(namePrefix) : /_k\d/.test(id))),
      )
      .map((climate) => {
        const temp = `sensor.${climate.slice("climate.".length)}_temperature`;
        return prune({ climate, temperature: temp in hass.states ? temp : undefined });
      });
    return prune({
      model: dhwMode ? ("aquaair" as const) : ("air" as const),
      variant: "reversible" as const,
      air_mode: airMode,
      outdoor_temperature: find("sensor", "outside_temperature"),
      last_message: find("sensor", "last_message"),
      heating_setback: find("sensor", "active_heating_setback"),
      faults: find("sensor", "defauts"),
      filter: find("sensor", "etat_filtre"),
      defrost: find("binary_sensor", "etat_degivrage"),
      outdoor_fault: find("sensor", "defaut_unite_exterieure"),
      compressor_protection: find("sensor", "protection_compresseur"),
      data_available: find("binary_sensor", "data_available"),
      gateway_status: find("sensor", "protocol_status"),
      clock_out_of_sync: find("binary_sensor", "clock_out_of_sync"),
      gateway_restart: find("button", "restart"),
      dhw_mode: dhwMode,
      dhw_level: find("sensor", "dhw_level"),
      dhw_temperature_top: find("sensor", "dhw_top_temperature"),
      dhw_temperature_bottom: find("sensor", "dhw_bottom_temperature"),
      dhw_backup_heater: find("binary_sensor", "resistance_appoint"),
      dhw_force_60: find("switch", "forcage_60"),
      household: find("sensor", "household_composition"),
      dhw_heating: find("binary_sensor", "dhw_heating"),
      energy: prune(sum("energy")),
      cost: prune(sum("cost")),
      vacation: prune({
        departure: find("sensor", "vacation_departure"),
        return: find("sensor", "vacation_return"),
        clear: find("button", "clear_vacation"),
        departure_input: find("datetime", "vacation_departure_draft"),
        return_input: find("datetime", "vacation_return_draft"),
        program: find("button", "program_vacation"),
        frost_protection: find("switch", "hors_gel"),
      }),
      tariffs: prune({
        peak: find("sensor", "peak_energy_tariff"),
        off_peak: find("sensor", "off_peak_energy_tariff"),
      }),
      // Noms des sondes depuis aldes_usb 0.4.3 ; les anciens restent reconnus.
      technical: prune({
        compressor_frequency: find("sensor", "compressor_frequency"),
        compressor_target_frequency: find("sensor", "compressor_target_frequency"),
        compressor_outlet_temperature: find("sensor", "compressor_outlet_temperature"),
        gas_temperature: find("sensor", "gas_line_th3_temperature") ?? find("sensor", "gas_temperature"),
        outside_exchanger_temperature:
          find("sensor", "outdoor_exchanger_thor1_temperature") ?? find("sensor", "outside_exchanger_temperature"),
        indoor_fan_speed: find("sensor", "indoor_fan_speed"),
        exchanger_bend_temperature: find("sensor", "air_coil_th5_temperature"),
        exchanger_capillary_temperature: find("sensor", "air_coil_th6_temperature"),
        dhw_liquid_temperature: find("sensor", "dhw_liquid_line_th4_temperature"),
        hp_temperature: find("sensor", "hp_temperature"),
        dhw_exchanger_pressure: find("sensor", "dhw_exchanger_pressure"),
        valve_12_target_angle: find("sensor", "three_way_valve_1_2_target_angle"),
        valve_12_actual_angle: find("sensor", "three_way_valve_1_2_actual_angle"),
        valve_14_target_angle: find("sensor", "three_way_valve_1_4_target_angle"),
        valve_14_actual_angle: find("sensor", "three_way_valve_1_4_actual_angle"),
        monitoring_start:
          find("button", "report_switch_to_technical_monitoring_0x24") ?? find("button", "report_switch_to_technical_monitoring"),
        monitoring_stop:
          find("button", "report_switch_to_normal_monitoring_0x21") ?? find("button", "report_switch_to_normal_monitoring"),
        active_report: find("sensor", "active_report"),
      }),
      programs: prune({
        a: find("sensor", "program_a_schedule"),
        b: find("sensor", "program_b_schedule"),
        c: find("sensor", "program_c_schedule"),
        d: find("sensor", "program_d_schedule"),
        refresh: find("button", "report_weekly_schedules_0x23") ?? find("button", "report_weekly_schedules"),
        // TOUG : action ESPHome change_prog du nœud, quand Home Assistant la connaît.
        edit_action: Object.keys(hass.services?.esphome ?? {})
          .filter((s) => s.endsWith("_change_prog"))
          .map((s) => `esphome.${s}`)[0],
      }),
      rooms,
    });
  }

  setConfig(config: ToneCardConfig): void {
    // setConfig peut précéder hass : on retombe alors sur la langue du navigateur.
    const t = localizer(this.hass?.locale?.language ?? this.hass?.language ?? navigator.language);
    if (!config) throw new Error(t("config_invalid"));
    if (config.rooms && !Array.isArray(config.rooms)) throw new Error(t("config_rooms_list"));
    this._config = {
      model: "air",
      variant: "reversible",
      show_specs: true,
      show_energy: true,
      ...config,
    };
  }

  getCardSize(): number {
    const rooms = this._config?.rooms?.length ?? 0;
    const programs = this._config?.programs && this._config.show_programs !== false ? 1 : 0;
    return 4 + programs + Math.ceil(rooms / 2) * 3 + (this._config?.model === "aquaair" ? 2 : 0);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  protected shouldUpdate(changed: PropertyValues): boolean {
    if (changed.has("_config") || changed.has("_pending") || changed.has("_power") || changed.has("_vacForm") || changed.has("_energy") || changed.has("_energyPeriod") || changed.has("_progEdit") || changed.has("_progSent") || changed.has("_refreshAt") || changed.has("_monitorAt") || changed.has("_monitorAsk") || changed.has("_restartAsk") || changed.has("_restartAt") || changed.has("_techLast")) return true;
    const old = changed.get("hass") as HomeAssistant | undefined;
    if (!old || !this.hass) return true;
    return this._entityIds().some((id) => old.states[id] !== this.hass!.states[id]);
  }

  protected willUpdate(): void {
    // Confirmation de redémarrage ouverte alors que l'erreur a disparu : on la referme, pour que la prochaine
    // erreur reparte du bouton « Redémarrer » au lieu d'afficher directement la confirmation.
    if (this._restartAsk && this._st(this._config?.gateway_status)?.state !== GATEWAY_RESTART_REQUIRED) {
      this._restartAsk = false;
    }
  }

  protected updated(): void {
    this._loadPower();
    this._loadEnergy();
    this._loadTechLast();
  }

  /** Ids des mesures techniques présentes (sans les boutons du suivi ni les entités disparues du firmware). */
  private _techIds(): string[] {
    return Object.entries(this._config?.technical ?? {})
      .filter(([k, v]) => v && !TECH_CONTROLS.has(k) && isPresent(this._st(v)))
      .map(([, v]) => v as string);
  }

  /**
   * Vrai si les mesures techniques sont en direct (aldes_usb : suivi technique actif).
   * aldes_usb ≥ 0.5.2 garde la dernière valeur des mesures hors suivi : on se fie alors au rapport en cours,
   * et aux données fraîches. Sans ce capteur (TOUG, anciennes versions), une mesure publiée suffit.
   */
  private _techLive(): boolean {
    const c = this._config;
    const report = this._st(c?.technical?.active_report);
    if (isPresent(report)) return report!.state === TECH_REPORT && this._st(c?.data_available)?.state !== "off";
    return this._techIds().some((id) => {
      const e = this._st(id);
      return isAvailable(e) && !Number.isNaN(Number(e!.state));
    });
  }

  /** last_changed du capteur « Active report » (aldes_usb), pour repérer un changement de rapport. */
  private _reportStamp(): string | undefined {
    return this._st(this._config?.technical?.active_report)?.last_changed;
  }

  /**
   * Vrai tant qu'une demande de rapport attend sa réponse. aldes_usb ≥ 0.6 fait l'aller-retour en une vingtaine de
   * secondes : on s'arrête dès qu'« Active report » change (ou, avec back, revient au rapport normal 0x21).
   * REPORT_WAIT_MS ne sert plus que de limite si rien ne bouge, et de seule règle sans ce capteur (TOUG).
   */
  private _awaitingReport(at: number, from: string | undefined, back = false): boolean {
    if (Date.now() - at >= REPORT_WAIT_MS) return false;
    const report = this._st(this._config?.technical?.active_report);
    if (!isPresent(report) || report!.last_changed === from) return true;
    return back && report!.state !== NORMAL_REPORT;
  }

  /** Hors suivi technique, relit dans l'historique la dernière valeur de chaque mesure. */
  private _loadTechLast(): void {
    const c = this._config;
    const ids = this._techIds();
    if (c?.show_technical === false || !ids.length || !this.hass?.callWS || this._techLive()) {
      this._techLastFor = undefined;
      if (this._techLast) this._techLast = undefined;
      return;
    }
    const key = ids.join(",");
    const now = Date.now();
    if (key === this._techLastFor && now - this._techLastAt < POWER_REFRESH_MS) return;
    this._techLastFor = key;
    this._techLastAt = now;
    const report = c?.technical?.active_report;
    fetchLastValues(this.hass, ids, TECH_HISTORY_DAYS, isPresent(this._st(report)) ? { id: report!, state: TECH_REPORT } : undefined)
      .then((r) => {
        if (this._techLastFor === key) this._techLast = r;
      })
      .catch(() => {
        if (this._techLastFor === key) this._techLast = { values: {} };
      });
  }

  private get _period(): EnergyPeriod {
    return this._energyPeriod ?? this._config?.energy_period ?? "total";
  }

  private _loadEnergy(): void {
    const c = this._config;
    const period = this._period;
    const ids = [...Object.values(c?.energy ?? {}), ...Object.values(c?.cost ?? {})].filter((x): x is string => !!x);
    if (!c?.show_energy || period === "total" || !ids.length || !this.hass?.callWS) {
      this._energyFor = undefined;
      return;
    }
    const key = `${period}|${ids.join(",")}`;
    const now = Date.now();
    if (key === this._energyFor && now - this._energyAt < POWER_REFRESH_MS) return;
    if (key !== this._energyFor) this._energy = undefined;
    this._energyFor = key;
    this._energyAt = now;
    fetchPeriodChanges(this.hass, ids, period)
      .then((r) => {
        if (this._energyFor === key) this._energy = r;
      })
      .catch(() => {
        if (this._energyFor === key) this._energy = {};
      });
  }

  private _loadPower(): void {
    const id = this._config?.show_power_graph === false ? undefined : this._config?.power_sensor;
    if (!id || !this.hass?.callWS) {
      this._power = undefined;
      this._powerFor = undefined;
      return;
    }
    const now = Date.now();
    if (id === this._powerFor && now - this._powerAt < POWER_REFRESH_MS) return;
    if (id !== this._powerFor) this._power = undefined;
    this._powerFor = id;
    this._powerAt = now;
    fetchPower(this.hass, id, POWER_HOURS)
      .then((points) => {
        if (this._powerFor === id) this._power = points;
      })
      .catch(() => {
        if (this._powerFor === id) this._power = [];
      });
  }

  /** Dernier message de la passerelle, tant qu'il a moins de message_timeout minutes. */
  private _freshMessage(): HassEntity | undefined {
    const msg = this._st(this._config!.last_message);
    clearTimeout(this._timers.__message);
    if (!isAvailable(msg) || !msg!.state) return undefined;
    const minutes = this._config!.message_timeout ?? MESSAGE_TIMEOUT_MIN;
    const changed = Date.parse(msg!.last_changed ?? "");
    if (!(minutes > 0) || Number.isNaN(changed)) return msg;
    const left = changed + minutes * 60_000 - Date.now();
    if (left <= 0) return undefined;
    // Redessine la carte quand le message expire, même si aucun état ne change d'ici là.
    this._timers.__message = window.setTimeout(() => this.requestUpdate(), left + 500);
    return msg;
  }

  connectedCallback(): void {
    super.connectedCallback();
    // Les minuteries sont coupées au détachement : recalcule l'expiration du message au retour.
    if (this._config) this.requestUpdate();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    Object.values(this._timers).forEach((t) => clearTimeout(t));
  }

  // ------------------------------------------------------------------ helpers

  private get _t(): Localizer {
    return localizer(this.hass?.locale?.language ?? this.hass?.language);
  }

  private _entityIds(): string[] {
    const c = this._config!;
    const ids = [
      c.air_mode, c.outdoor_temperature, c.power_sensor, c.valve, c.last_message, c.data_available, c.gateway_status, c.gateway_restart, c.clock_out_of_sync, c.faults, c.filter, c.defrost, c.outdoor_fault, c.compressor_protection, c.heating_setback,
      ...Object.values(c.programs ?? {}),
      c.dhw_mode, c.dhw_level, c.dhw_temperature_top, c.dhw_temperature_bottom, c.dhw_setpoint, c.dhw_volume, c.dhw_backup_heater, c.dhw_force_60, c.household, c.dhw_heating,
      ...Object.values(c.energy ?? {}), ...Object.values(c.cost ?? {}),
      ...Object.values(c.vacation ?? {}),
      ...Object.values(c.technical ?? {}),
      ...Object.values(c.tariffs ?? {}),
    ];
    for (const r of c.rooms ?? []) ids.push(r.climate, r.temperature, r.humidity, r.setpoint, r.active, ...asArray(r.vents));
    return ids.filter((x): x is string => !!x);
  }

  private _st(id?: string): HassEntity | undefined {
    return id ? this.hass?.states[id] : undefined;
  }

  private _fmt(id: string | undefined, digits?: number): string | undefined {
    const e = this._st(id);
    if (!isAvailable(e)) return undefined;
    const n = Number(e!.state);
    const unit = e!.attributes.unit_of_measurement ?? "";
    if (Number.isNaN(n)) return e!.state;
    const d = digits ?? (Math.abs(n) >= 100 ? 0 : 1);
    return `${n.toLocaleString(this.hass?.locale?.language, { maximumFractionDigits: d })}${unit ? ` ${unit}` : ""}`;
  }

  private _moreInfo(entityId?: string): void {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  private _call(domain: string, service: string, entity_id: string, data: Record<string, unknown> = {}) {
    return this.hass!.callService(domain, service, data, { entity_id });
  }

  private _airModes(): AirMode[] {
    const e = this._st(this._config!.air_mode);
    return ((e?.attributes.options as string[]) ?? []).map(parseAirMode);
  }

  private _currentAir(): AirMode | undefined {
    const e = this._st(this._config!.air_mode);
    return isAvailable(e) ? parseAirMode(e!.state) : undefined;
  }

  // ------------------------------------------------------------------ render

  protected render(): TemplateResult | typeof nothing {
    if (!this._config || !this.hass) return nothing;
    const c = this._config;
    return html`
      <ha-card>
        ${this._renderHeader()}
        ${c.air_mode ? this._renderModes() : nothing}
        ${c.show_programs !== false && c.programs ? this._renderPrograms() : nothing}
        ${this._renderVacation()}
        ${c.rooms?.length ? this._renderRooms() : nothing}
        ${c.model === "aquaair" && (c.dhw_mode || c.dhw_level) ? this._renderDhw() : nothing}
        ${c.show_energy && c.energy ? this._renderEnergy() : nothing}
        ${c.show_technical !== false && c.technical ? this._renderTechnical() : nothing}
        ${c.show_specs ? this._renderSpecs() : nothing}
      </ha-card>
    `;
  }

  private _renderHeader() {
    const c = this._config!;
    const t = this._t;
    const air = this._currentAir();
    const model = c.model === "aquaair" ? "T.One® AquaAIR" : "T.One® AIR";
    const sub = [c.variant === "heating" ? t("heating_only") : t("reversible"), c.power ? `${c.power} kW` : undefined]
      .filter(Boolean)
      .join(" · ");
    const valve = this._st(c.valve);
    const valveState = isAvailable(valve) ? valve!.state : undefined;
    const valveKey = valveState && /ecs|dhw/i.test(valveState) ? "valve_dhw" : valveState && /air/i.test(valveState) ? "valve_air" : "valve_standby";
    const msg = this._freshMessage();

    return html`
      <div class="header">
        ${c.image === false
          ? nothing
          : html`<div class="unit" @click=${() => this._moreInfo(c.air_mode)}>
              <img
                src=${c.image || unitImage(c.model!)}
                alt=${model}
                @error=${(ev: Event) => ((ev.target as HTMLImageElement).src = fallbackSvg(c.model!))}
              />
              <span class="led ${air?.kind ?? "off"}"></span>
            </div>`}
        <div class="title">
          <h1>${c.name ?? model}</h1>
          <div class="sub">${c.name ? `${model} · ` : ""}${sub}</div>
          <div class="chips">
            ${this._renderGatewayAlert()} ${this._renderFirmwareAlert()} ${this._renderUnitAlerts()}
            ${air
              ? html`<span class="chip ${air.kind}" @click=${() => this._moreInfo(c.air_mode)}>
                  <ha-icon .icon=${KIND_ICON[air.kind]}></ha-icon>
                  ${air.kind === "off" ? t("off") : `${t(air.kind)} · ${airModeLabel(t, air.kind, air.flavor, air.program)}`}
                </span>`
              : nothing}
            ${this._renderSetback(air?.kind)}
            ${this._fmt(c.outdoor_temperature, 0)
              ? html`<span class="chip" @click=${() => this._moreInfo(c.outdoor_temperature)}>
                  <ha-icon icon="mdi:home-thermometer-outline"></ha-icon>${t("outdoor")} ${this._fmt(c.outdoor_temperature, 0)}
                </span>`
              : nothing}
            ${this._fmt(c.power_sensor, 0)
              ? html`<span class="chip" @click=${() => this._moreInfo(c.power_sensor)}>
                  <ha-icon icon="mdi:flash-outline"></ha-icon>${this._fmt(c.power_sensor, 0)}
                </span>`
              : nothing}
            ${valveState
              ? html`<span class="chip ${valveKey === "valve_dhw" ? "dhw" : ""}" @click=${() => this._moreInfo(c.valve)}>
                  <ha-icon icon=${valveKey === "valve_dhw" ? "mdi:water-boiler" : valveKey === "valve_air" ? "mdi:fan" : "mdi:pause-circle-outline"}></ha-icon>
                  ${t("valve")} : ${t(valveKey)}
                </span>`
              : nothing}
          </div>
          ${this._renderPowerGraph(air?.kind)}
          ${msg
            ? html`<div class="message" title=${msg!.state}>${gatewayMessage(msg!.state, this.hass?.locale?.language ?? this.hass?.language)}</div>`
            : nothing}
        </div>
      </div>
    `;
  }

  /** Pastille d'alerte, seulement quand la passerelle est hors ligne, en erreur ou sans données fraîches. */
  private _renderGatewayAlert() {
    const c = this._config!;
    const t = this._t;
    const data = this._st(c.data_available);
    const status = this._st(c.gateway_status);
    let alert: { text: string; title: string; id: string } | undefined;
    let restart = false;
    if (data?.state === "unavailable" || status?.state === "unavailable") {
      alert = { text: t("gateway_offline"), title: t("gateway_offline_hint"), id: (data ?? status)!.entity_id };
    } else if (status && status.state in GATEWAY_ERRORS) {
      alert = { text: t(GATEWAY_ERRORS[status.state]), title: status.state, id: status.entity_id };
      // Le redémarrage n'est proposé que pour cette erreur, jamais avec « Passerelle hors ligne ».
      restart = status.state === GATEWAY_RESTART_REQUIRED;
    } else if (data?.state === "off") {
      alert = { text: t("gateway_silent"), title: t("gateway_silent_hint"), id: data.entity_id };
    }
    if (!alert) return nothing;
    const chip = html`<span class="chip alert" title=${alert.title} @click=${() => this._moreInfo(alert!.id)}>
      <ha-icon icon="mdi:alert-circle-outline"></ha-icon>${alert.text}
    </span>`;
    return restart ? html`${chip}${this._renderRestart()}` : chip;
  }

  /** Version d'aldes_usb lue dans le registre des appareils (sw_version « 0.7.0 (ESPHome 2026.11.0) »). */
  private _firmware(): { version: string; major: number; minor: number } | undefined {
    const c = this._config!;
    const h = this.hass;
    if (!h?.entities || !h.devices) return undefined;
    // Les entités de la passerelle sont sur son appareil ; depuis 0.7.0, le select est sur l'équipement, relié à elle.
    const gwEntity = [c.gateway_status, c.data_available, c.last_message].find((id) => id && h.entities![id]?.device_id);
    let device = gwEntity ? h.devices[h.entities[gwEntity]!.device_id!] : undefined;
    if (!device && c.air_mode) {
      const own = h.devices[h.entities[c.air_mode]?.device_id ?? ""];
      device = own?.via_device_id ? h.devices[own.via_device_id] : own;
    }
    if (device?.manufacturer !== "guix77") return undefined;
    const m = /^(\d+)\.(\d+)\.\d+/.exec(device.sw_version ?? "");
    return m ? { version: m[0], major: +m[1], minor: +m[2] } : undefined;
  }

  /** Pastille quand le firmware aldes_usb n'est pas de la série que suit la carte. */
  private _renderFirmwareAlert() {
    const fw = this._firmware();
    if (!fw) return nothing;
    const [major, minor] = FIRMWARE_SERIES;
    const cmp = fw.major - major || fw.minor - minor;
    if (cmp === 0) return nothing;
    const t = this._t;
    const series = `${major}.${minor}`;
    const old = cmp < 0;
    return html`<span
      class="chip warn"
      title=${`${t(old ? "fw_update_gateway" : "fw_update_card")} ${series}.`}
      @click=${() => this._moreInfo(this._config!.gateway_status ?? this._config!.air_mode)}
    >
      <ha-icon icon="mdi:chip"></ha-icon>aldes_usb ${fw.version} : ${t(old ? "fw_too_old" : "fw_too_new")}
    </span>`;
  }

  /**
   * Bouton « Redémarrer » de l'alerte tx_halted_restart_required (aldes_usb ≥ 0.6.0) : un envoi à la PAC est resté
   * incertain, la passerelle bloque les commandes jusqu'au redémarrage. On demande de vérifier les réglages avant.
   */
  private _renderRestart() {
    const id = this._config!.gateway_restart;
    // Un bouton n'a pas d'état avant son premier appui (« unknown ») : seule l'absence compte.
    if (!id || !isPresent(this._st(id))) return nothing;
    const t = this._t;
    if (Date.now() - this._restartAt < RESTART_WAIT_MS) {
      return html`<span class="chip"><ha-icon icon="mdi:restart"></ha-icon>${t("gw_restart_requested")}</span>`;
    }
    if (!this._restartAsk) {
      return html`<span class="chip alert" title=${t("gw_restart_hint")} @click=${() => (this._restartAsk = true)}>
        <ha-icon icon="mdi:restart"></ha-icon>${t("gw_restart")}
      </span>`;
    }
    const press = () => {
      this._restartAsk = false;
      this._restartAt = Date.now();
      this._call("button", "press", id).catch(() => (this._restartAt = 0));
      setTimeout(() => this.requestUpdate(), RESTART_WAIT_MS);
    };
    return html`<span class="chip warn static" title=${t("gw_restart_hint")}>${t("gw_restart_confirm")}</span>
      <span class="chip clickable" @click=${() => (this._restartAsk = false)}>${t("close")}</span>
      <span class="chip alert" @click=${press}><ha-icon icon="mdi:restart"></ha-icon>${t("gw_restart")}</span>`;
  }

  /** Réduit de chauffage appliqué par la PAC (Éco, plage Éco d'un programme). */
  private _renderSetback(kind?: AirKind) {
    const id = this._config!.heating_setback;
    const e = this._st(id);
    const n = isAvailable(e) ? Number(e!.state) : NaN;
    if (kind !== "heat" || !(n > 0)) return nothing;
    const v = n.toLocaleString(this.hass?.locale?.language, { maximumFractionDigits: 1 });
    return html`<span class="chip heat" title=${this._t("setback_hint")} @click=${() => this._moreInfo(id)}>
      <ha-icon icon="mdi:thermometer-chevron-down"></ha-icon>${this._t("setback")} −${v} ${e!.attributes.unit_of_measurement ?? "°C"}
    </span>`;
  }

  /** Pastilles d'état de la PAC : défauts, filtre encrassé, dégivrage en cours (entités TOUG). */
  private _renderUnitAlerts() {
    const c = this._config!;
    const t = this._t;
    const chips = [];
    const faults = this._st(c.faults);
    if (isAvailable(faults) && !NO_FAULT.test(faults!.state.trim())) {
      chips.push(html`<span class="chip alert" title=${faults!.state} @click=${() => this._moreInfo(c.faults)}>
        <ha-icon icon="mdi:alert-octagon-outline"></ha-icon>${t("faults")} ${faults!.state}
      </span>`);
    }
    const filter = this._st(c.filter);
    const filterLevel = isAvailable(filter) ? (/mauvais|bad|dirty|replace/i.test(filter!.state) ? "alert" : /moyen|medium|average/i.test(filter!.state) ? "warn" : undefined) : undefined;
    if (filterLevel) {
      chips.push(html`<span class="chip ${filterLevel}" title=${filter!.state} @click=${() => this._moreInfo(c.filter)}>
        <ha-icon icon="mdi:air-filter"></ha-icon>${t(filterLevel === "alert" ? "filter_replace" : "filter_check")}
      </span>`);
    }
    const outdoor = this._st(c.outdoor_fault);
    if (isAvailable(outdoor) && !NO_FAULT.test(outdoor!.state.trim())) {
      chips.push(html`<span class="chip alert" title=${`${t("outdoor_fault_hint")} : ${outdoor!.state}`} @click=${() => this._moreInfo(c.outdoor_fault)}>
        <ha-icon icon="mdi:alert-octagon"></ha-icon>${t("outdoor_fault")} ${outdoor!.state}
      </span>`);
    }
    const protection = this._st(c.compressor_protection);
    if (isAvailable(protection) && !NO_FAULT.test(protection!.state.trim())) {
      chips.push(html`<span class="chip warn" title=${protection!.state} @click=${() => this._moreInfo(c.compressor_protection)}>
        <ha-icon icon="mdi:shield-alert-outline"></ha-icon>${t("compressor_protection")}
      </span>`);
    }
    const refrigerant = this._st(c.technical?.refrigerant_state);
    if (isAvailable(refrigerant) && /s[ée]curit[ée]|safety/i.test(refrigerant!.state)) {
      chips.push(html`<span class="chip alert" title=${refrigerant!.state} @click=${() => this._moreInfo(c.technical?.refrigerant_state)}>
        <ha-icon icon="mdi:pipe-valve"></ha-icon>${t("refrigerant_safety")}
      </span>`);
    }
    // aldes_usb ≥ 0.8.0 : écart de plus de 2 min entre l'horloge de la PAC et l'heure de la passerelle.
    if (this._st(c.clock_out_of_sync)?.state === "on") {
      chips.push(html`<span class="chip warn" title=${t("clock_out_of_sync_hint")} @click=${() => this._moreInfo(c.clock_out_of_sync)}>
        <ha-icon icon="mdi:clock-alert-outline"></ha-icon>${t("clock_out_of_sync")}
      </span>`);
    }
    if (this._st(c.defrost)?.state === "on") {
      chips.push(html`<span class="chip cool" @click=${() => this._moreInfo(c.defrost)}>
        <ha-icon icon="mdi:snowflake-melt"></ha-icon>${t("defrost")}
      </span>`);
    }
    return chips;
  }

  private _renderPowerGraph(kind?: AirKind) {
    const id = this._config!.power_sensor;
    const points = this._power;
    if (!id || !points?.length) return nothing;
    const now = Date.now();
    const graph = sparkline(points, now - POWER_HOURS * 3600_000, now);
    if (!graph) return nothing;
    const lang = this.hass?.locale?.language;
    const unit = this._st(id)?.attributes.unit_of_measurement ?? "";
    const max = Math.max(...points.map((p) => p.v));
    return html`<div
      class="power-graph ${kind ?? "off"}"
      title="${POWER_HOURS} h · max ${Math.round(max).toLocaleString(lang)} ${unit}"
      @click=${() => this._moreInfo(id)}
    >
      ${graph}
    </div>`;
  }

  private _renderModes() {
    const t = this._t;
    const e = this._st(this._config!.air_mode);
    if (!e) return html`<div class="warning">${t("missing")} : ${this._config!.air_mode}</div>`;
    const modes = this._airModes();
    const current = e.state;
    const disabled = !isAvailable(e);
    const off = modes.find((m) => m.kind === "off");
    const groups: AirKind[] = ["heat", "cool"];
    const btn = (m: AirMode) => html`
      <button
        class="seg ${m.kind} ${m.option === current ? "active" : ""}"
        ?disabled=${disabled}
        title=${m.option}
        @click=${() => this._call("select", "select_option", e.entity_id, { option: m.option })}
      >
        <ha-icon .icon=${FLAVOR_ICON[m.flavor]}></ha-icon>${airModeLabel(t, m.kind, m.flavor, m.program)}
      </button>
    `;
    // Programmes regroupés dans une seule pastille (icône + lettres) et Arrêt en interrupteur rond dans sa propre
    // colonne, centré sur les lignes chauffage / clim : il s'applique aux deux, il n'appartient à aucune.
    const progs = (list: AirMode[]) => html`
      <span class="seg-join" title=${t("programs")}>
        <ha-icon icon=${FLAVOR_ICON.program}></ha-icon>
        ${list.map(
          (m) => html`<button
            class="${m.kind} ${m.option === current ? "active" : ""}"
            ?disabled=${disabled}
            title=${m.option}
            @click=${() => this._call("select", "select_option", e.entity_id, { option: m.option })}
          >${m.program}</button>`,
        )}
      </span>
    `;
    const rows = groups
      .map((kind) => ({ kind, list: modes.filter((m) => m.kind === kind) }))
      .filter(({ kind, list }) => list.length && !(kind === "cool" && this._config!.variant === "heating"));
    const offBtn = off
      ? html`<button
          class="seg off icon-only ${off.option === current ? "active" : ""}"
          ?disabled=${disabled}
          title=${t("off")}
          aria-label=${t("off")}
          @click=${() => this._call("select", "select_option", e.entity_id, { option: off.option })}
        ><ha-icon .icon=${FLAVOR_ICON.off}></ha-icon></button>`
      : nothing;
    return html`
      <div class="section">
        <div class="modes ${off && rows.length ? "with-off" : ""}">
          ${rows.map(({ kind, list }, i) => {
            const plain = list.filter((m) => m.flavor !== "program");
            const prog = list.filter((m) => m.flavor === "program" && m.program);
            return html`
              <div class="mode-label ${kind}" title=${t(kind)}><ha-icon .icon=${KIND_ICON[kind]}></ha-icon><span>${t(kind)}</span></div>
              <div class="mode-group">
                ${plain.map(btn)}${prog.length ? progs(prog) : nothing}
              </div>
              ${i === 0 && off ? html`<div class="mode-off" style="grid-row: 1 / span ${rows.length}">${offBtn}</div>` : nothing}
            `;
          })}
          ${off && !rows.length ? html`<div class="mode-label"></div><div class="mode-group">${btn(off)}</div>` : nothing}
        </div>
      </div>
    `;
  }

  private _renderPrograms() {
    const t = this._t;
    const c = this._config!;
    const fr = (this.hass?.locale?.language ?? this.hass?.language ?? "").startsWith("fr");
    const letters = fr ? ["L", "M", "M", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];
    const names = fr ? ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
    const air = this._currentAir();
    const active = air?.flavor === "program" ? air.program?.toLowerCase() : undefined;
    const wanted = (["a", "b", "c", "d"] as const).filter(
      (k) => isPresent(this._st(c.programs?.[k])) && !(c.variant === "heating" && (k === "c" || k === "d")),
    );
    const keys = wanted.filter((k) => isAvailable(this._st(c.programs?.[k])));
    if (!wanted.length) return nothing;
    // aldes_usb garde les plannings en RAM : ils repartent « inconnus » à chaque redémarrage de la passerelle
    // (mise à jour comprise) et ne reviennent qu'à la demande du rapport 0x23. On le dit au lieu de masquer la section.
    const refresh = c.programs?.refresh;
    const canRefresh = !!refresh && isPresent(this._st(refresh));
    const refreshing = canRefresh && this._awaitingReport(this._refreshAt, this._refreshFrom, true);
    if (!keys.length) {
      return html`<details class="programs-details">
        <summary><ha-icon class="chevron" icon="mdi:chevron-right"></ha-icon>${t("programs")}
          <span class="program-now">${t("programs_unknown_short")}</span></summary>
        <div class="tech-empty">${canRefresh ? t("programs_unknown") : t("programs_unknown_no_button")}</div>
        ${canRefresh
          ? html`<div class="programs-refresh">
              <button class="seg" ?disabled=${refreshing} @click=${() => this._refreshPrograms(refresh)}>
                <ha-icon icon="mdi:refresh"></ha-icon>${refreshing ? t("programs_refreshing") : t("programs_refresh")}
              </button>
            </div>`
          : nothing}
      </details>`;
    }

    const editAction = c.programs?.edit_action;
    const block = (k: (typeof keys)[number]) => {
      const id = c.programs![k]!;
      const text = this._st(id)!.state;
      const kind: AirKind = k === "a" || k === "b" ? "heat" : "cool";
      const edit = this._progEdit?.key === k ? this._progEdit : undefined;
      const sent = this._progSent[k];
      const waiting = !edit && sent && sent.text === text && Date.now() - sent.at < 60_000;
      const parsed = parseSchedule(text);
      const week = edit?.week ?? (waiting ? sent.week : parsed);
      const rest = t(kind === "heat" ? "eco" : "off");
      const body = week
        ? html`<div class="week">
            <div class="days">${letters.map((l) => html`<span>${l}</span>`)}</div>
            <svg
              viewBox="0 0 24 7"
              preserveAspectRatio="none"
              aria-hidden="true"
              class=${edit ? "editing" : waiting ? "waiting" : ""}
              @pointerdown=${edit ? (ev: PointerEvent) => this._paintStart(ev) : undefined}
              @pointermove=${edit ? (ev: PointerEvent) => this._paintMove(ev) : undefined}
              @pointerup=${edit ? () => this._paintEnd() : undefined}
              @pointercancel=${edit ? () => this._paintEnd() : undefined}
            >
              ${week.map((day, d) => {
                const ranges = dayRanges(day);
                const label = `${names[d]} ${ranges.length ? ranges.map((r) => `${hh(r.from)}-${hh(r.to)}`).join(", ") : rest}`;
                return svg`<g>
                  <title>${label}</title>
                  <rect class="bg" x="0" y=${d + 0.1} width="24" height="0.8"></rect>
                  ${ranges.map((r) => svg`<rect class="on" x=${r.from} y=${d + 0.1} width=${r.to - r.from} height="0.8"></rect>`)}
                </g>`;
              })}
              ${edit
                ? Array.from({ length: 23 }, (_, i) => svg`<line class=${(i + 1) % 6 ? "tick" : "tick major"} x1=${i + 1} x2=${i + 1} y1="0" y2="7" vector-effect="non-scaling-stroke"></line>`)
                : nothing}
            </svg>
            <div></div>
            <div class="hours"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
          </div>`
        : html`<div class="raw">${text}</div>`;
      const stop = (fn: () => void) => (ev: Event) => {
        ev.stopPropagation();
        fn();
      };
      return html`<div
        class="program ${kind} ${active === k ? "active" : ""} ${edit ? "edit" : ""}"
        @click=${() => !edit && this._moreInfo(id)}
      >
        <div class="program-head">
          <ha-icon icon="mdi:calendar-clock"></ha-icon>${t("program")} ${k.toUpperCase()}
          ${active === k ? html`<span class="badge">${t("active")}</span>` : nothing}
          ${editAction && parsed && !edit && !this._progEdit
            ? html`<button class="icon-btn" title=${t("program_edit")} @click=${stop(() => (this._progEdit = { key: k, week: week!.map((d) => [...d]) }))}>
                <ha-icon icon="mdi:pencil-outline"></ha-icon>
              </button>`
            : nothing}
        </div>
        ${body}
        ${edit
          ? html`<div class="program-actions">
              <span class="hint">${edit.error ?? t("program_edit_hint")}</span>
              <button class="seg" ?disabled=${edit.busy} @click=${stop(() => (this._progEdit = undefined))}>${t("close")}</button>
              <button class="seg primary" ?disabled=${edit.busy} @click=${stop(() => this._sendProgram(k, text))}>${t("vacation_send")}</button>
            </div>`
          : nothing}
      </div>`;
    };

    const current = active && keys.includes(active as (typeof keys)[number]) ? active : undefined;
    // Replié par défaut : quatre grilles prennent trop de hauteur sur mobile.
    return html`<details class="programs-details">
      <summary>
        <ha-icon class="chevron" icon="mdi:chevron-right"></ha-icon>${t("programs")}
        ${current
          ? html`<span class="program-now ${air!.kind}">${t("program")} ${current.toUpperCase()} · ${t("active")}</span>`
          : nothing}
      </summary>
      <div class="programs">${keys.map(block)}</div>
    </details>`;
  }

  /** Boutons du suivi technique (aldes_usb, rapport 0x24) : le lancer après confirmation, ou l'arrêter. */
  private _renderMonitoring(live: boolean) {
    const tech = this._config!.technical!;
    const t = this._t;
    const start = isPresent(this._st(tech.monitoring_start)) ? tech.monitoring_start : undefined;
    const stop = isPresent(this._st(tech.monitoring_stop)) ? tech.monitoring_stop : undefined;
    if (!start && !stop) return nothing;
    const waiting = this._awaitingReport(this._monitorAt, this._monitorFrom);
    const press = (id: string) => {
      this._monitorAsk = false;
      this._monitorFrom = this._reportStamp();
      this._monitorAt = Date.now();
      this._call("button", "press", id).catch(() => (this._monitorAt = 0));
      setTimeout(() => this.requestUpdate(), REPORT_WAIT_MS);
    };
    if (live) {
      return stop
        ? html`<div class="tech-monitor">
            <span class="hint">${t("monitoring_on")}</span>
            <button class="seg" ?disabled=${waiting} @click=${() => press(stop)}>
              <ha-icon icon="mdi:stop"></ha-icon>${waiting ? t("monitoring_requested") : t("monitoring_stop")}
            </button>
          </div>`
        : nothing;
    }
    if (!start) return nothing;
    if (this._monitorAsk) {
      return html`<div class="tech-monitor">
        <span class="hint">${t("monitoring_warning")}</span>
        <button class="seg" @click=${() => (this._monitorAsk = false)}>${t("close")}</button>
        <button class="seg primary" @click=${() => press(start)}><ha-icon icon="mdi:play"></ha-icon>${t("monitoring_start")}</button>
      </div>`;
    }
    return html`<div class="tech-monitor">
      <button class="seg" ?disabled=${waiting} @click=${() => (this._monitorAsk = true)}>
        <ha-icon icon="mdi:play"></ha-icon>${waiting ? t("monitoring_requested") : t("monitoring_start")}
      </button>
    </div>`;
  }

  private _refreshPrograms(id: string): void {
    this._refreshFrom = this._reportStamp();
    this._refreshAt = Date.now();
    this._call("button", "press", id).catch(() => (this._refreshAt = 0));
    this.requestUpdate();
    // Réaffiche le bouton au plus tard une fois le délai d'observation de la passerelle (180 s) écoulé.
    setTimeout(() => this.requestUpdate(), REPORT_WAIT_MS);
  }

  /** Case (jour, heure) sous le pointeur, dans la grille 24 × 7 en cours d'édition. */
  private _cellAt(ev: PointerEvent): { d: number; h: number } {
    const r = (ev.currentTarget as SVGElement).getBoundingClientRect();
    const h = Math.min(23, Math.max(0, Math.floor(((ev.clientX - r.left) / r.width) * 24)));
    const d = Math.min(6, Math.max(0, Math.floor(((ev.clientY - r.top) / r.height) * 7)));
    return { d, h };
  }

  private _paintCell(d: number, h: number, value: boolean) {
    const e = this._progEdit!;
    if (e.week[d][h] === value) return;
    const week = e.week.map((day) => [...day]);
    week[d][h] = value;
    this._progEdit = { ...e, week, error: undefined };
  }

  private _paintStart(ev: PointerEvent) {
    if (!this._progEdit || this._progEdit.busy) return;
    ev.preventDefault();
    (ev.currentTarget as SVGElement).setPointerCapture(ev.pointerId);
    const { d, h } = this._cellAt(ev);
    const paint = !this._progEdit.week[d][h];
    this._progEdit = { ...this._progEdit, paint };
    this._paintCell(d, h, paint);
  }

  private _paintMove(ev: PointerEvent) {
    const paint = this._progEdit?.paint;
    if (paint === undefined) return;
    const { d, h } = this._cellAt(ev);
    this._paintCell(d, h, paint);
  }

  private _paintEnd() {
    if (this._progEdit) this._progEdit = { ...this._progEdit, paint: undefined };
  }

  private async _sendProgram(key: string, previousText: string) {
    const e = this._progEdit;
    const action = this._config?.programs?.edit_action;
    if (!e || !action) return;
    const dot = action.indexOf(".");
    if (dot < 1) {
      this._progEdit = { ...e, error: this._t("program_bad_action") };
      return;
    }
    this._progEdit = { ...e, busy: true, error: undefined };
    try {
      await this.hass!.callService(action.slice(0, dot), action.slice(dot + 1), { prog: key.toUpperCase(), dataset: toDataset(e.week) });
      this._progSent = { ...this._progSent, [key]: { week: e.week, text: previousText, at: Date.now() } };
      this._progEdit = undefined;
      // Redessine à l'expiration de l'affichage provisoire si le capteur n'a toujours pas changé.
      window.setTimeout(() => this.requestUpdate(), 60_500);
    } catch (err) {
      this._progEdit = { ...e, busy: false, error: `${this._t("program_failed")} ${(err as Error)?.message ?? ""}`.trim() };
    }
  }

  /** Préfixe commun des friendly_name des pièces (« Aldes T.One AquaAIR 826ef8 »), à masquer. */
  private _roomPrefix(): string {
    const names = (this._config!.rooms ?? [])
      .map((r) => this._st(r.climate ?? r.setpoint)?.attributes.friendly_name as string | undefined)
      .filter((n): n is string => !!n);
    if (names.length < 2) return "";
    let words = names[0].split(" ");
    for (const n of names.slice(1)) {
      const w = n.split(" ");
      let i = 0;
      while (i < words.length && i < w.length - 1 && words[i] === w[i]) i++;
      words = words.slice(0, i);
    }
    return words.length ? words.join(" ") + " " : "";
  }

  private _renderVacation() {
    const v = this._config!.vacation;
    if (!v) return nothing;
    const dep = this._st(v.departure);
    const ret = this._st(v.return);
    const editable = !!this._st(v.departure_input) && !!this._st(v.return_input);
    const scheduled = isAvailable(dep) || isAvailable(ret);
    const frost = this._st(v.frost_protection);
    if (!scheduled && !editable && !frost) return nothing;
    const t = this._t;
    const fmt = (e?: HassEntity) =>
      isAvailable(e)
        ? new Date(e!.state).toLocaleString(this.hass?.locale?.language, { dateStyle: "medium", timeStyle: "short" })
        : "—";
    const form = this._vacForm;
    const btn = (id: string | undefined) => {
      const e = this._st(id);
      return !!e && e.state !== "unavailable";
    };
    return html`
      <div class="vacation">
        ${scheduled || editable ? html`<div class="vacation-row">
          <ha-icon icon="mdi:bag-suitcase-outline"></ha-icon>
          <div class="dates">
            <b>${t("vacation")}</b><br />
            ${scheduled ? html`${t("departure")} ${fmt(dep)} → ${t("return")} ${fmt(ret)}` : t("vacation_none")}
          </div>
          ${editable && !form
            ? html`<button class="seg" @click=${() => this._openVacation()}>
                ${t(scheduled ? "vacation_edit" : "vacation_program")}
              </button>`
            : nothing}
          ${scheduled && btn(v.clear) && !form
            ? html`<button class="seg" @click=${() => this._call("button", "press", v.clear!)}>${t("clear")}</button>`
            : nothing}
        </div>` : nothing}
        ${form
          ? html`<div class="vacation-form" style="color-scheme: ${this.hass?.themes?.darkMode ? "dark" : "light"}">
              <label>${t("departure")}
                <input type="datetime-local" step="60" .value=${form.dep}
                  @change=${(ev: Event) => (this._vacForm = { ...form, dep: (ev.target as HTMLInputElement).value, error: undefined })} />
              </label>
              <label>${t("return")}
                <input type="datetime-local" step="60" .value=${form.ret}
                  @change=${(ev: Event) => (this._vacForm = { ...form, ret: (ev.target as HTMLInputElement).value, error: undefined })} />
              </label>
              <div class="actions">
                ${form.error ? html`<span class="error">${form.error}</span>` : nothing}
                <button class="seg" ?disabled=${form.busy} @click=${() => (this._vacForm = undefined)}>${t("close")}</button>
                <button class="seg primary" ?disabled=${form.busy} @click=${() => this._sendVacation()}>${t("vacation_send")}</button>
              </div>
            </div>`
          : nothing}
        ${frost
          ? html`<div class="vacation-row frost ${frost.state === "on" ? "on" : ""}">
              <ha-icon icon="mdi:snowflake-thermometer"></ha-icon>
              <div class="dates" @click=${() => this._moreInfo(frost.entity_id)}>
                <b>${t("frost")}</b><br />
                ${frost.state === "on" ? t("frost_on") : t("frost_off")}
              </div>
              <button
                class="seg ${frost.state === "on" ? "" : "primary"}"
                ?disabled=${!isAvailable(frost)}
                @click=${() => this._call("switch", frost.state === "on" ? "turn_off" : "turn_on", frost.entity_id)}
              >${t(frost.state === "on" ? "frost_stop" : "frost_start")}</button>
            </div>`
          : nothing}
      </div>
    `;
  }

  private _openVacation() {
    const v = this._config!.vacation!;
    const local = (d: Date) => {
      const p = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    };
    const known = (id?: string) => {
      const e = this._st(id);
      const d = isAvailable(e) ? new Date(e!.state) : undefined;
      return d && !Number.isNaN(d.getTime()) ? d : undefined;
    };
    const dep = known(v.departure) ?? (() => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(8, 0, 0, 0);
      return d;
    })();
    const ret = known(v.return) ?? new Date(dep.getTime() + 7 * 86_400_000);
    this._vacForm = { dep: local(dep), ret: local(ret) };
  }

  private async _sendVacation() {
    const form = this._vacForm;
    const v = this._config!.vacation!;
    if (!form) return;
    const dep = new Date(form.dep);
    const ret = new Date(form.ret);
    if (Number.isNaN(dep.getTime()) || dep.getTime() <= Date.now()) {
      this._vacForm = { ...form, error: this._t("vacation_past") };
      return;
    }
    if (Number.isNaN(ret.getTime()) || ret <= dep) {
      this._vacForm = { ...form, error: this._t("vacation_order") };
      return;
    }
    this._vacForm = { ...form, busy: true, error: undefined };
    try {
      // La passerelle garde les deux dates en brouillon, puis le bouton les envoie ensemble.
      await this._call("datetime", "set_value", v.departure_input!, { datetime: dep.toISOString() });
      await this._call("datetime", "set_value", v.return_input!, { datetime: ret.toISOString() });
      if (v.program) await this._call("button", "press", v.program);
      this._vacForm = undefined;
    } catch (err) {
      this._vacForm = { ...form, busy: false, error: (err as Error)?.message ?? String(err) };
    }
  }

  private _renderRooms() {
    const prefix = this._roomPrefix();
    return html`
      <div class="section">
        <div class="section-title"><ha-icon icon="mdi:floor-plan"></ha-icon>${this._t("rooms")}</div>
        <div class="rooms">${this._config!.rooms!.map((r) => this._renderRoom(r, prefix))}</div>
      </div>
    `;
  }

  private _renderRoom(room: RoomConfig, prefix = "") {
    const t = this._t;
    const climate = this._st(room.climate);
    const setpointEntity = this._st(room.setpoint);
    const mainId = room.climate ?? room.setpoint ?? room.temperature;
    const main = this._st(mainId);
    if (mainId && !main) return html`<div class="room"><div class="warning">${t("missing")} : ${mainId}</div></div>`;

    const rawName: string = climate?.attributes.friendly_name ?? setpointEntity?.attributes.friendly_name ?? "—";
    const stripped = prefix && rawName.startsWith(prefix) ? rawName.slice(prefix.length) : rawName;
    const name = room.name ?? stripped.charAt(0).toUpperCase() + stripped.slice(1);
    const hvac = climate && isAvailable(climate) ? climate.state : undefined;
    const kind: AirKind = hvac === "heat" || hvac === "cool" ? hvac : hvac === "off" ? "off" : this._currentAir()?.kind ?? "off";

    const tempNum = room.temperature
      ? Number(this._st(room.temperature)?.state)
      : Number(climate?.attributes.current_temperature);
    // aldes_usb ≥ 0.5.1 mesure au dixième : on l'affiche dès qu'une pièce de la carte n'est plus en degrés entiers.
    const tenths = this._roomTenths();
    const humidity = this._fmt(room.humidity, 0);

    // Consigne : climate en priorité, sinon number (TOUG).
    const spId = climate ? climate.entity_id : setpointEntity?.entity_id;
    const spAttrs = climate?.attributes ?? setpointEntity?.attributes ?? {};
    const spServer = climate ? Number(climate.attributes.temperature) : Number(setpointEntity?.state);
    // La PAC n'accepte que des degrés entiers : consigne, pas et bornes sont arrondis.
    const sp = Math.round(spId && spId in this._pending ? this._pending[spId] : spServer);
    const step = Math.max(1, Math.round(Number(climate ? spAttrs.target_temp_step ?? 1 : spAttrs.step ?? 1) || 1));
    const min = Math.ceil(Number(spAttrs.min_temp ?? spAttrs.min ?? 5));
    const max = Math.floor(Number(spAttrs.max_temp ?? spAttrs.max ?? 35));
    const spEnabled = !!spId && Number.isFinite(sp) && kind !== "off" && isAvailable(climate ?? setpointEntity);

    const vents = asArray(room.vents);
    const active = kind !== "off" && this._st(room.active)?.state === "on";
    // Avec `active`, la flamme et le flocon disent « en cours » : l'icône par défaut ne les reprend pas.
    const icon = room.icon ?? (kind === "off" || room.active ? "mdi:thermostat" : KIND_ICON[kind]);

    return html`
      <div class="room ${kind} ${main && !isAvailable(main) ? "unavailable" : ""}">
        <div class="room-head" @click=${() => this._moreInfo(mainId)}>
          <ha-icon .icon=${icon}></ha-icon>
          <span class="room-name">${name}</span>
          ${active
            ? html`<ha-icon
                class="room-active"
                role="img"
                .icon=${KIND_ICON[kind]}
                title=${t(kind === "cool" ? "room_cooling" : "room_heating")}
                aria-label=${t(kind === "cool" ? "room_cooling" : "room_heating")}
                @click=${(ev: Event) => {
                  ev.stopPropagation();
                  this._moreInfo(room.active);
                }}
              ></ha-icon>`
            : nothing}
        </div>
        <div class="room-temp">
          <span class="big">${Number.isFinite(tempNum) ? `${tempNum.toLocaleString(this.hass?.locale?.language, { minimumFractionDigits: tenths ? 1 : 0, maximumFractionDigits: tenths ? 1 : 0 })}°` : "—"}</span>
          ${humidity ? html`<span class="hum"><ha-icon icon="mdi:water-percent" style="--mdc-icon-size:14px"></ha-icon>${humidity}</span>` : nothing}
        </div>
        ${spId
          ? html`<div class="setpoint" title=${t("setpoint")}>
              <button ?disabled=${!spEnabled || sp - step < min} @click=${() => this._nudge(spId, sp - step, !!climate)}>
                <ha-icon icon="mdi:minus"></ha-icon>
              </button>
              <span class="value ${spId in this._pending ? "pending" : ""}">
                ${kind === "off" ? t("off") : Number.isFinite(sp) ? `${sp}°` : "—"}
              </span>
              <button ?disabled=${!spEnabled || sp + step > max} @click=${() => this._nudge(spId, sp + step, !!climate)}>
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
            </div>`
          : nothing}
        ${vents.length
          ? html`<div class="vents">
              <span>${t("vents")}</span>
              ${vents.map((id) => {
                const v = this._st(id);
                const open = v?.state === "on";
                return html`<span
                  class="vent ${open ? "open" : ""}"
                  title="${v?.attributes.friendly_name ?? id} · ${open ? t("vent_open") : t("vent_closed")}"
                  @click=${() => this._moreInfo(id)}
                  ><ha-icon .icon=${open ? "mdi:hvac" : "mdi:hvac-off"}></ha-icon
                ></span>`;
              })}
            </div>`
          : nothing}
      </div>
    `;
  }

  /** Les passerelles refusent les demi-degrés et les rafales : on regroupe les clics. */
  private _nudge(entityId: string, value: number, isClimate: boolean) {
    value = Math.round(value);
    this._pending = { ...this._pending, [entityId]: value };
    clearTimeout(this._timers[entityId]);
    this._timers[entityId] = window.setTimeout(async () => {
      try {
        if (isClimate) await this._call("climate", "set_temperature", entityId, { temperature: value });
        else await this._call("number", "set_value", entityId, { value });
      } finally {
        const { [entityId]: _, ...rest } = this._pending;
        this._pending = rest;
      }
    }, SETPOINT_DEBOUNCE_MS);
  }

  private _renderDhw() {
    const c = this._config!;
    const t = this._t;
    const mode = this._st(c.dhw_mode);
    const level = this._st(c.dhw_level);
    // aldes_usb ≥ 0.5.2 : jauge en cinq niveaux (unité « /5 ») au lieu d'un pourcentage.
    // Manuel de la T.One AquaAIR (p. 6) : le bandeau a quatre quarts. Niveau 1 = moins de 20 %,
    // quart du bas clignotant ; 2 = 20 à 40 %, quart du bas fixe ; puis moitié, trois quarts, plein.
    // Le niveau 1 n'est donc pas un ballon vide : il reste de quoi prendre une douche.
    const steps = Number(/^\/\s*(\d+)$/.exec(level?.attributes.unit_of_measurement ?? "")?.[1]);
    const raw = isAvailable(level) ? Number(level!.state) : NaN;
    const stepped = steps > 1 && Number.isFinite(raw);
    const step = stepped ? Math.max(1, Math.min(steps, Math.round(raw))) : NaN;
    const low = stepped && step === 1;
    const pct = !Number.isFinite(raw)
      ? undefined
      : stepped
        ? (Math.max(1, step - 1) / (steps - 1)) * 100
        : Math.max(0, Math.min(100, raw));
    // Ce que dit le niveau : une fourchette, pas un pourcentage précis.
    const from = Math.round(((step - 1) / steps) * 100);
    const to = Math.round((step / steps) * 100);
    const label = !stepped
      ? pct !== undefined ? `${Math.round(pct)}%` : "—"
      : low ? `< ${to} %` : step === steps ? `> ${from} %` : `${from}–${to} %`;
    const options: string[] = mode?.attributes.options ?? [];
    const top = this._fmt(c.dhw_temperature_top, 0);
    const bottom = this._fmt(c.dhw_temperature_bottom, 0);
    const volume = this._fmt(c.dhw_volume, 0);
    // Composition du foyer (aldes_usb ≥ 0.6.1) : réglage de la PAC en lecture seule, « 2 » à « 5+ » personnes.
    const householdEntity = this._st(c.household);
    const household = isAvailable(householdEntity) ? `${householdEntity!.state} ${t("household_people")}` : undefined;
    // Consigne ECS (TOUG : number « Consigne ECS », 7 à 61 °C) réglée par pas de 1 °C.
    const spEntity = this._st(c.dhw_setpoint);
    const spId = c.dhw_setpoint;
    const sp = spId ? Math.round(spId in this._pending ? this._pending[spId] : Number(spEntity?.state)) : NaN;
    const spMin = Math.ceil(Number(spEntity?.attributes.min ?? 7));
    const spMax = Math.floor(Number(spEntity?.attributes.max ?? 61));
    const spEnabled = isAvailable(spEntity) && Number.isFinite(sp);
    // Routeur solaire (TOUG) : appoint demandé par la carte mère, sondes simulées au-delà de 60 °C,
    // et alerte avant la sécurité thermique KT°1 (80 °C, réarmement manuel).
    const hottest = Math.max(
      ...[c.dhw_temperature_top, c.dhw_temperature_bottom].map((id) => Number(this._st(id)?.state)).filter(Number.isFinite),
    );
    const status = [
      // aldes_usb ≥ 0.8.0 (expérimental) : inconnu hors suivi technique, la pastille n'apparaît alors pas.
      this._st(c.dhw_heating)?.state === "on"
        ? html`<span class="chip dhw" title=${t("dhw_heating_hint")} @click=${() => this._moreInfo(c.dhw_heating)}>
            <ha-icon icon="mdi:water-boiler"></ha-icon>${t("dhw_heating")}
          </span>`
        : undefined,
      hottest >= DHW_SAFETY_WARN
        ? html`<span class="chip alert" title=${t("dhw_safety_hint")} @click=${() => this._moreInfo(c.dhw_temperature_top)}>
            <ha-icon icon="mdi:thermometer-alert"></ha-icon>${t("dhw_safety")} ${Math.round(hottest)}°
          </span>`
        : undefined,
      this._st(c.dhw_backup_heater)?.state === "on"
        ? html`<span class="chip heat" title=${t("dhw_backup_heater_hint")} @click=${() => this._moreInfo(c.dhw_backup_heater)}>
            <ha-icon icon="mdi:heating-coil"></ha-icon>${t("dhw_backup_heater")}
          </span>`
        : undefined,
      this._st(c.dhw_force_60)?.state === "on"
        ? html`<span class="chip dhw" title=${t("dhw_force_60_hint")} @click=${() => this._moreInfo(c.dhw_force_60)}>
            <ha-icon icon="mdi:solar-power-variant"></ha-icon>${t("dhw_force_60")}
          </span>`
        : undefined,
    ].filter(Boolean);
    return html`
      <div class="section">
        <div class="section-title"><ha-icon icon="mdi:water-boiler"></ha-icon>${t("dhw")}</div>
        <div class="dhw">
          <div class="tank" @click=${() => this._moreInfo(c.dhw_level)} title=${steps > 1 && pct !== undefined ? `${t("level")} ${raw}/${steps}` : t("level")}>
            <div class="fill ${low ? "low" : ""}" style="height:${pct ?? 0}%"></div>
            ${steps > 2 ? Array.from({ length: steps - 2 }, (_, i) => html`<div class="tick" style="bottom:${((i + 1) / (steps - 1)) * 100}%"></div>`) : nothing}
            <div class="pct"><span>${label}</span></div>
          </div>
          <div class="dhw-info">
            ${top || bottom
              ? html`<div class="dhw-temps">
                  ${top ? html`<span>${t("top")} <b>${top}</b></span>` : nothing}
                  ${bottom ? html`<span>${t("bottom")} <b>${bottom}</b></span>` : nothing}
                </div>`
              : nothing}
            ${status.length ? html`<div class="chips">${status}</div>` : nothing}
            ${volume || spEntity || household
              ? html`<div class="dhw-temps">
                  ${volume ? html`<span @click=${() => this._moreInfo(c.dhw_volume)}>${t("dhw_volume")} <b>${volume}</b></span>` : nothing}
                  ${household
                    ? html`<span title=${t("household_hint")} @click=${() => this._moreInfo(c.household)}>${t("household")} <b>${household}</b></span>`
                    : nothing}
                  ${spEntity
                    ? html`<span class="dhw-setpoint">
                        ${t("setpoint")}
                        <span class="setpoint">
                          <button ?disabled=${!spEnabled || sp - 1 < spMin} @click=${() => this._nudge(spId!, sp - 1, false)}>
                            <ha-icon icon="mdi:minus"></ha-icon>
                          </button>
                          <span class="value ${spId! in this._pending ? "pending" : ""}" @click=${() => this._moreInfo(spId)}
                            >${Number.isFinite(sp) ? `${sp}°` : "—"}</span
                          >
                          <button ?disabled=${!spEnabled || sp + 1 > spMax} @click=${() => this._nudge(spId!, sp + 1, false)}>
                            <ha-icon icon="mdi:plus"></ha-icon>
                          </button>
                        </span>
                      </span>`
                    : nothing}
                </div>`
              : nothing}
            ${mode
              ? html`<div class="mode-group">
                  ${options.map((o) => {
                    const k = parseDhwMode(o);
                    return html`<button
                      class="seg ${k === "off" ? "off" : "dhw"} ${o === mode.state ? "active" : ""}"
                      ?disabled=${!isAvailable(mode)}
                      @click=${() => this._call("select", "select_option", mode.entity_id, { option: o })}
                    >
                      <ha-icon .icon=${k === "off" ? "mdi:power" : k === "boost" ? "mdi:rocket-launch-outline" : "mdi:water-thermometer"}></ha-icon>
                      ${dhwLabel(t, k)}
                    </button>`;
                  })}
                </div>`
              : nothing}
          </div>
        </div>
      </div>
    `;
  }

  private _renderEnergy() {
    const c = this._config!;
    const t = this._t;
    const lang = this.hass?.locale?.language;
    const period = this._period;
    type Tile = { ids: string[]; cost?: string; cls: string; icon: string; label: string; title?: string };
    const tile = (key: "heating" | "cooling" | "dhw" | "total", cls: string, icon: string, label: string): Tile | undefined =>
      c.energy?.[key] && this._st(c.energy[key]) ? { ids: [c.energy[key]!], cost: c.cost?.[key], cls, icon, label } : undefined;
    // Appoint électrique (TOUG) : chauffage et eau chaude additionnés dans une seule tuile.
    const backup = [c.energy?.heating_backup, c.energy?.dhw_backup].filter((id): id is string => !!id && !!this._st(id));
    const shown = [
      tile("heating", "s-heat", "mdi:fire", t("heat")),
      tile("cooling", "s-cool", "mdi:snowflake", t("cool")),
      tile("dhw", "s-dhw", "mdi:water-boiler", t("dhw")),
      backup.length ? { ids: backup, cls: "s-backup", icon: "mdi:heating-coil", label: t("backup_energy"), title: t("backup_hint") } : undefined,
      tile("total", "", "mdi:lightning-bolt", t("total")),
    ].filter((x): x is Tile => !!x);
    if (!shown.length) return nothing;
    // Valeur de la période : index du compteur pour « total », sinon variation lue dans les statistiques.
    const amount = (id: string | undefined): number | undefined => {
      const e = this._st(id);
      if (!e) return undefined;
      const n = period === "total" ? (isAvailable(e) ? Number(e.state) : NaN) : this._energy?.[id!];
      return n === undefined || Number.isNaN(n) ? undefined : n;
    };
    const format = (n: number | undefined, digits: number): string | undefined => {
      if (n === undefined) return undefined;
      const d = digits < 2 && Math.abs(n) >= 100 ? 0 : digits;
      return n.toLocaleString(lang, { maximumFractionDigits: d, minimumFractionDigits: period === "total" ? 0 : d });
    };
    const value = (id: string | undefined, digits: number) => format(amount(id), digits);
    const loading = period !== "total" && !this._energy;
    return html`
      <div class="section">
        <div class="section-title energy-title">
          <ha-icon icon="mdi:chart-bar"></ha-icon>${t("energy")}
          <div class="periods" role="tablist">
            ${ENERGY_PERIODS.map(
              (p) => html`<button
                role="tab"
                aria-selected=${p === period}
                class=${p === period ? "active" : ""}
                @click=${() => (this._energyPeriod = p)}
              >${t(`period_${p}` as LocalizeKey)}</button>`,
            )}
          </div>
        </div>
        <div class="energy ${loading ? "loading" : ""}">
          ${shown.map((i) => {
            const id = i.ids[0];
            const e = this._st(id)!;
            const parts = i.ids.map(amount);
            const v = format(parts.some((n) => n !== undefined) ? parts.reduce<number>((a, n) => a + (n ?? 0), 0) : undefined, period === "total" ? 0 : 1);
            const cost = value(i.cost, 2);
            const costUnit = this._st(i.cost)?.attributes.unit_of_measurement;
            return html`<div class="stat ${i.cls}" title=${i.title ?? ""} @click=${() => this._moreInfo(id)}>
              <div class="label"><ha-icon .icon=${i.icon}></ha-icon>${i.label}</div>
              <div class="value">${v ?? "—"} <small>${e.attributes.unit_of_measurement ?? ""}</small></div>
              ${cost ? html`<div class="cost">${cost}${costUnit ? ` ${costUnit}` : ""}</div>` : nothing}
            </div>`;
          })}
        </div>
        ${this._renderTariffs()}
      </div>
    `;
  }

  /** Tarifs de l'énergie connus de la PAC : heures pleines et heures creuses, ou tarif unique. */
  private _renderTariffs() {
    const c = this._config!;
    const t = this._t;
    const lang = this.hass?.locale?.language;
    const price = (id?: string) => {
      const e = this._st(id);
      const n = isAvailable(e) ? Number(e!.state) : NaN;
      if (Number.isNaN(n)) return undefined;
      const unit = String(e!.attributes.unit_of_measurement ?? "€/kWh").replace(/^EUR/, "€");
      return { id: id!, text: `${n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 3 })} ${unit}` };
    };
    const peak = price(c.tariffs?.peak);
    const off = price(c.tariffs?.off_peak);
    if (!peak && !off) return nothing;
    const item = (label: string, title: string, p: { id: string; text: string }) =>
      html`<span title=${title} @click=${() => this._moreInfo(p.id)}>${label} <b>${p.text}</b></span>`;
    return html`<div class="tariffs">
      <ha-icon icon="mdi:cash-clock"></ha-icon>
      ${peak && off
        ? [item(t("tariff_peak_short"), t("tariff_peak"), peak), item(t("tariff_off_peak_short"), t("tariff_off_peak"), off)]
        : item(t("tariff"), t("tariff"), (peak ?? off)!)}
    </div>`;
  }

  /** Vrai si une température de pièce a une décimale : toutes les pièces passent alors au dixième, pour rester alignées. */
  private _roomTenths(): boolean {
    return (this._config?.rooms ?? []).some((r) => {
      const n = r.temperature
        ? Number(this._st(r.temperature)?.state)
        : Number(this._st(r.climate)?.attributes.current_temperature);
      return Number.isFinite(n) && Math.round(n * 10) % 10 !== 0;
    });
  }

  private _renderTechnical() {
    const c = this._config!;
    const t = this._t;
    const tech = c.technical!;
    const lang = this.hass?.locale?.language;
    const live = this._techLive();
    // Hors suivi : dernier relevé, affiché grisé avec son heure. aldes_usb ≥ 0.5.2 garde les valeurs dans ses entités,
    // les versions précédentes les passent à « inconnu » : on les relit alors dans l'historique.
    const last = live ? undefined : this._techLast?.values;
    const num = (id?: string) => {
      const e = this._st(id);
      if (isAvailable(e) && !Number.isNaN(Number(e!.state))) return Number(e!.state);
      return id ? last?.[id]?.v : undefined;
    };
    const fmt = (n: number, d = 0) => n.toLocaleString(lang, { maximumFractionDigits: d });
    const unit = (id?: string, fallback = "") => this._st(id)?.attributes.unit_of_measurement ?? fallback;
    if (!this._techIds().length) return nothing;
    const lastAt = live ? 0 : (this._techLast?.until ?? Math.max(0, ...Object.values(last ?? {}).map((l) => l.t)));

    const freq = num(tech.compressor_frequency);
    const target = num(tech.compressor_target_frequency);
    const tiles: { icon: string; label: string; value: string; id: string }[] = [];
    if (freq !== undefined || target !== undefined) {
      const hz = unit(tech.compressor_frequency || tech.compressor_target_frequency, "Hz");
      tiles.push({
        icon: "mdi:sine-wave",
        label: t("compressor"),
        value: freq !== undefined && target !== undefined ? `${fmt(freq)} / ${fmt(target)} ${hz}` : `${fmt((freq ?? target)!)} ${hz}`,
        id: (freq !== undefined ? tech.compressor_frequency : tech.compressor_target_frequency)!,
      });
    }
    const add = (key: keyof typeof tech, icon: string, label: string, digits = 1) => {
      const n = num(tech[key]);
      if (n !== undefined) tiles.push({ icon, label, value: `${fmt(n, digits)} ${unit(tech[key])}`.trim(), id: tech[key]! });
    };
    add("compressor_current", "mdi:current-ac", t("compressor_current"));
    add("compressor_outlet_temperature", "mdi:thermometer-high", t("compressor_outlet"));
    add("gas_temperature", "mdi:thermometer-lines", t("gas_line"));
    add("outside_exchanger_temperature", "mdi:hvac", t("outside_exchanger"));
    add("indoor_fan_speed", "mdi:fan", t("indoor_fan"));
    add("dhw_liquid_temperature", "mdi:thermometer-water", t("dhw_liquid_temperature"), 1);
    add("exchanger_bend_temperature", "mdi:thermometer-lines", t("exchanger_bend_temperature"), 1);
    add("exchanger_capillary_temperature", "mdi:thermometer-lines", t("exchanger_capillary_temperature"), 1);
    add("hp_temperature", "mdi:thermometer-high", t("hp_temperature"), 1);
    add("dhw_exchanger_pressure", "mdi:gauge", t("dhw_exchanger_pressure"), 2);
    // Vannes trois voies (AquaAIR) : angle réel / angle visé, comme la fréquence du compresseur.
    for (const [v, actualKey, targetKey] of [
      ["valve_12", "valve_12_actual_angle", "valve_12_target_angle"],
      ["valve_14", "valve_14_actual_angle", "valve_14_target_angle"],
    ] as const) {
      const actual = num(tech[actualKey]);
      const goal = num(tech[targetKey]);
      if (actual === undefined && goal === undefined) continue;
      const deg = unit(tech[actualKey] || tech[targetKey], "°");
      const sep = deg === "°" ? "" : " ";
      tiles.push({
        icon: "mdi:pipe-valve",
        label: t(v),
        value:
          actual !== undefined && goal !== undefined
            ? `${fmt(actual)}${sep}${deg} / ${fmt(goal)}${sep}${deg}`
            : `${fmt((actual ?? goal)!)}${sep}${deg}`,
        id: (actual !== undefined ? tech[actualKey] : tech[targetKey])!,
      });
    }
    add("expansion_valve_position", "mdi:valve", t("expansion_valve_position"), 0);
    add("outdoor_fan_level", "mdi:fan", t("outdoor_fan_level"), 0);
    add("target_airflow", "mdi:weather-windy", t("target_airflow"), 0);
    add("target_air_speed", "mdi:speedometer", t("target_air_speed"), 0);
    add("target_static_pressure", "mdi:gauge", t("target_static_pressure"), 0);
    const runtime = num(tech.compressor_runtime);
    if (runtime !== undefined) {
      const perHour: Record<string, number> = { s: 3600, min: 60, h: 1, d: 1 / 24 };
      const hours = runtime / (perHour[unit(tech.compressor_runtime, "s")] ?? 3600);
      tiles.push({ icon: "mdi:timer-outline", label: t("compressor_runtime"), value: `${fmt(hours)} h`, id: tech.compressor_runtime! });
    }
    const refrigerant = this._st(tech.refrigerant_state);
    if (isAvailable(refrigerant)) {
      tiles.push({ icon: "mdi:pipe-valve", label: t("refrigerant_state"), value: refrigerant!.state, id: tech.refrigerant_state! });
    }

    const running = live && freq !== undefined && freq > 0;
    const when = lastAt
      ? new Date(lastAt).toLocaleString(lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
      : "";
    return html`<details class="tech-details">
      <summary>
        <ha-icon class="chevron" icon="mdi:chevron-right"></ha-icon>${t("technical")}
        ${live && freq !== undefined
          ? html`<span class="tech-now ${running ? "on" : ""}">${running ? `${t("compressor")} ${fmt(freq)} ${unit(tech.compressor_frequency, "Hz")}` : t("compressor_stopped")}</span>`
          : !live && tiles.length && when
            ? html`<span class="tech-now">${t("tech_last")} ${when}</span>`
            : nothing}
      </summary>
      ${this._renderMonitoring(live)}
      ${tiles.length
        ? html`<div class="energy tech ${live ? "" : "stale"}">
            ${tiles.map(
              (i) => html`<div class="stat" @click=${() => this._moreInfo(i.id)}>
                <div class="label"><ha-icon .icon=${i.icon}></ha-icon>${i.label}</div>
                <div class="value">${i.value}</div>
              </div>`,
            )}
          </div>`
        : html`<div class="tech-empty">${t("technical_empty")}</div>`}
    </details>`;
  }

  private _renderSpecs() {
    const c = this._config!;
    const t = this._t;
    const common = getCommonSpecs(c.model!, c.variant!, this.hass?.locale?.language ?? this.hass?.language);
    const s = c.power ? getSpecs(c.model!, c.power as TonePower) : undefined;
    const rev = c.variant === "reversible";
    const row = (label: string, value: unknown) =>
      value === undefined || value === null ? nothing : html`<dt>${label}</dt><dd>${value}</dd>`;
    const img = (src: string, label: string) => html`<div class="component">
      <img src=${src} alt=${label} loading="lazy" @error=${(e: Event) => ((e.target as HTMLElement).style.visibility = "hidden")} />${label}
    </div>`;
    return html`
      <details>
        <summary><ha-icon class="chevron" icon="mdi:chevron-right"></ha-icon>${t("specs")}</summary>
        <dl class="specs">
          <dt>${t("power")}</dt>
          <dd class="powers">${common.powers.map((p) => html`<span class=${p === c.power ? "current" : ""}>${p} kW</span>`)}</dd>
          ${s
            ? html`
                ${row(t("heating_power"), `${s.heating_7} kW (+7 °C) · ${s.heating_m7} kW (-7 °C)`)}
                ${row("COP", `${s.cop_7} (+7 °C) · ${s.cop_m7} (-7 °C)`)}
                ${row("SCOP", s.scop)}
                ${rev ? row(t("cooling_power"), `${s.cooling} kW`) : nothing}
                ${rev ? row("EER / SEER", `${s.eer} / ${s.seer}`) : nothing}
                ${row(t("airflow"), `${s.airflow} m³/h`)}
                ${row(t("noise_out"), `${s.noise_outdoor} dB(A)`)}
              `
            : nothing}
          ${row(t("noise_in"), common.indoor_noise)}
          ${row(t("refrigerant"), s ? `${common.refrigerant} · ${s.charge} g` : common.refrigerant)}
          ${row(t("range_heat"), common.heating_range)}
          ${row(t("range_cool"), common.cooling_range)}
          ${row(t("range_dhw"), common.dhw_range)}
          ${row(t("tank"), common.tank)}
          ${row(t("dhw_setpoint"), common.dhw_setpoint)}
          ${common.dhw_cop ? row("COP ECS (cycle L)", common.dhw_cop) : nothing}
          <dt>${t("energy_class")}</dt>
          <dd>
            <span class="badge" title=${t("heat")}>${common.energy_class.heating}</span>
            ${common.energy_class.cooling ? html`<span class="badge" title=${t("cool")}>${common.energy_class.cooling}</span>` : nothing}
            ${common.energy_class.dhw ? html`<span class="badge" title=${t("dhw")}>${common.energy_class.dhw}</span>` : nothing}
          </dd>
          ${row(t("backup"), common.backup)}
          ${row(t("dimensions"), common.dimensions)}
        </dl>
        <div class="components">
          ${img(IMAGES.thermostat, t("thermostat"))} ${img(IMAGES.vent, t("motorized_vent"))}
          ${img(IMAGES.grille, t("return_grille"))} ${img(IMAGES.control, t("central_control"))}
        </div>
      </details>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "tone-card": ToneCard;
  }
  interface Window {
    customCards?: { type: string; name: string; description: string; preview?: boolean; documentationURL?: string }[];
  }
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "tone-card",
  name: "Aldes T.One",
  // Enregistrée au chargement, avant hass : langue de la page (réglée par Home Assistant), sinon du navigateur.
  description: localizer(document.documentElement.lang || navigator.language)("card_description"),
  preview: true,
});
