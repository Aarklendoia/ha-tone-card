import * as mdi from "../node_modules/@mdi/js/mdi.js";

// --- ha-icon minimal (dans HA c'est fourni par le frontend) ----------------
const camel = (n) => "mdi" + n.replace(/^mdi:/, "").split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("");
customElements.define("ha-icon", class extends HTMLElement {
  static observedAttributes = ["icon"];
  set icon(v) { this._icon = v; this.render(); } get icon() { return this._icon; }
  attributeChangedCallback(_, __, v) { this.icon = v; }
  connectedCallback() { this.style.display = "inline-flex"; this.render(); }
  get root() { return this.shadowRoot ?? this.attachShadow({ mode: "open" }); }
  render() {
    const p = mdi[camel(this._icon || "")] ?? "";
    this.root.innerHTML = `<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="${p}"/></svg>`;
  }
});
customElements.define("ha-card", class extends HTMLElement {});

// --- États simulés ----------------------------------------------------------
const AIR_MODES = ["Off", "Heating comfort", "Heating eco", "Heating program A", "Heating program B", "Cooling comfort", "Cooling boost", "Cooling program C", "Cooling program D"];
const TOUG_MODES = ["Off", "Confort Chauffage", "Eco Chauffage", "Prog A Chauffage", "Prog B Chauffage", "Confort Clim", "Boost Clim", "Prog C Clim", "Prog D Clim"];
const s = (entity_id, state, attributes = {}) => [entity_id, { entity_id, state: String(state), attributes }];
const climate = (id, name, cur, target, mode) =>
  s(id, mode, { friendly_name: name, current_temperature: cur, temperature: mode === "off" ? null : target, hvac_modes: ["off", "heat", "cool"], min_temp: 16, max_temp: 31, target_temp_step: 1 });

const states = Object.fromEntries([
  // aldes_usb
  s("select.aldes_global_air_mode", "Heating comfort", { options: AIR_MODES, friendly_name: "Global air mode" }),
  s("binary_sensor.chauffe_sejour", "on", { friendly_name: "Chauffe séjour" }),
  s("binary_sensor.chauffe_cuisine", "on", { friendly_name: "Chauffe cuisine" }),
  s("binary_sensor.chauffe_chambre", "on", { friendly_name: "Chauffe chambre (thermostat arrêté)" }),
  s("binary_sensor.chauffe_bureau", "off", { friendly_name: "Chauffe bureau" }),
  s("binary_sensor.clim_sejour", "on", { friendly_name: "Clim séjour" }),
  climate("climate.aldes_k1", "K1", 20.5, 21, "heat"),
  climate("climate.aldes_k2", "K2", 19.2, 19, "heat"),
  climate("climate.aldes_k3", "K3", 18.1, 20, "off"),
  climate("climate.aldes_k4", "K4", 21.4, 20, "heat"),
  ["sensor.aldes_last_message", { entity_id: "sensor.aldes_last_message", state: "Thermostat K2: Change confirmed.", attributes: {}, last_changed: new Date(Date.now() - (location.hash.includes("oldmsg") ? 3600_000 : 60_000)).toISOString() }],
  s("select.aldes_dhw_mode", "On", { options: ["Off", "On", "Boost"] }),
  // aldes_usb ≥ 0.5.2 : jauge en cinq niveaux ; #pct pour l'ancien pourcentage.
  s("sensor.aldes_dhw_level", location.hash.includes("pct") ? 68 : 3, { unit_of_measurement: location.hash.includes("pct") ? "%" : "/5" }),
  s("sensor.aldes_heating_energy", 1834.2, { unit_of_measurement: "kWh" }),
  s("sensor.aldes_cooling_energy", 212.7, { unit_of_measurement: "kWh" }),
  s("sensor.aldes_dhw_energy", 642.1, { unit_of_measurement: "kWh" }),
  s("sensor.aldes_total_energy", 2689, { unit_of_measurement: "kWh" }),
  s("sensor.aldes_heating_cost", 412.6, { unit_of_measurement: "€" }),
  s("sensor.aldes_cooling_cost", 47.9, { unit_of_measurement: "€" }),
  s("sensor.aldes_dhw_cost", 144.4, { unit_of_measurement: "€" }),
  s("sensor.aldes_total_cost", 604.9, { unit_of_measurement: "€" }),
  s("sensor.aldes_vacation_departure", "2026-12-20T08:00:00+00:00", {}),
  s("sensor.aldes_vacation_return", "2027-01-03T17:00:00+00:00", {}),
  s("button.aldes_clear_vacation", "unknown", {}),
  s("datetime.aldes_vacation_departure_draft", "2026-12-20T08:00:00+00:00", {}),
  s("datetime.aldes_vacation_return_draft", "2027-01-03T17:00:00+00:00", {}),
  s("button.aldes_program_vacation", "unknown", {}),
  s("binary_sensor.aldes_data_available", "on", {}),
  // #halted : envoi incertain, la passerelle attend un redémarrage (aldes_usb ≥ 0.6.0).
  s("sensor.aldes_protocol_status", location.hash.includes("halted") ? "tx_halted_restart_required" : "ready", {}),
  s("button.aldes_restart", "unknown", {}),
  // #clock : horloge de la PAC décalée de plus de 2 min (aldes_usb ≥ 0.8.0).
  s("binary_sensor.aldes_clock_out_of_sync", location.hash.includes("clock") ? "on" : "off", { device_class: "problem" }),
  s("sensor.aldes_household_composition", "4", {}),
  // Chauffe ECS (aldes_usb ≥ 0.8.0, expérimental) : inconnue hors suivi technique (#idle).
  s("binary_sensor.aldes_dhw_heating", location.hash.includes("idle") ? "unknown" : "on", {}),
  // Rapport en cours (aldes_usb ≥ 0.5.2) : #idle pour un suivi technique arrêté, mesures gardées en grisé.
  s("sensor.aldes_active_report", location.hash.includes("idle") ? "0x21" : "0x24", {}),
  s("sensor.aldes_compressor_frequency", 42, { unit_of_measurement: "Hz" }),
  s("sensor.aldes_compressor_target_frequency", 50, { unit_of_measurement: "Hz" }),
  s("sensor.aldes_compressor_outlet_temperature", 71.5, { unit_of_measurement: "°C" }),
  s("sensor.aldes_gas_line_th3_temperature", 18.2, { unit_of_measurement: "°C" }),
  s("sensor.aldes_outdoor_exchanger_thor1_temperature", -1.4, { unit_of_measurement: "°C" }),
  s("button.aldes_report_switch_to_technical_monitoring_0x24", "unknown", {}),
  s("button.aldes_report_switch_to_normal_monitoring_0x21", "unknown", {}),
  s("sensor.aldes_hp_temperature", 48.6, { unit_of_measurement: "°C" }),
  s("sensor.aldes_three_way_valve_1_2_actual_angle", 88, { unit_of_measurement: "°" }),
  s("sensor.aldes_three_way_valve_1_2_target_angle", 90, { unit_of_measurement: "°" }),
  s("sensor.aldes_three_way_valve_1_4_actual_angle", 0, { unit_of_measurement: "°" }),
  s("sensor.aldes_three_way_valve_1_4_target_angle", 0, { unit_of_measurement: "°" }),
  s("sensor.aldes_indoor_fan_speed", "unknown", {}),
  s("sensor.toug_frequence_compresseur", "unknown", {}),
  s("sensor.toug_defaut_unite_exterieure", location.hash.includes("fault") ? "0012" : "0000", {}),
  s("sensor.toug_protection_compresseur", location.hash.includes("fault") ? "0004" : "0000", {}),
  s("sensor.toug_etat_circuit_frigo", location.hash.includes("fault") ? "Position Sécurité" : "Coil AIR", {}),
  s("sensor.toug_ecs_ligne_liquide_th4", 41.25, { unit_of_measurement: "°C" }),
  s("sensor.toug_echangeur_air_crosse_th5", 33.5, { unit_of_measurement: "°C" }),
  s("sensor.toug_echangeur_air_capillaire_th6", 30.75, { unit_of_measurement: "°C" }),
  s("sensor.toug_position_detendeur_eev1", 240, { unit_of_measurement: "Pls" }),
  s("sensor.toug_niveau_ventilateur_exterieur", 5, {}),
  s("sensor.toug_temps_cumul_compresseur_on", 15_840_000, { unit_of_measurement: "s" }),
  s("sensor.toug_debit_air_cible", 620, { unit_of_measurement: "m³/h" }),
  s("sensor.toug_pression_statique_cible", 80, { unit_of_measurement: "Pa" }),
  s("sensor.aldes_active_heating_setback", 2, { unit_of_measurement: "°C" }),
  s("sensor.aldes_peak_energy_tariff", 0.150000005960464, { unit_of_measurement: "EUR/kWh" }),
  s("sensor.aldes_off_peak_energy_tariff", 0.119999997317791, { unit_of_measurement: "EUR/kWh" }),
  s("sensor.outdoor", 4.3, { unit_of_measurement: "°C" }),
  // TOUG
  s("select.mode_air", "Confort Clim", { options: TOUG_MODES }),
  s("sensor.aiguillage_vanne", "Air", {}),
  s("sensor.toug_defauts", location.hash.includes("fault") ? "25, 30" : "Aucun", {}),
  s("sensor.toug_etat_filtre", location.hash.includes("fault") ? "Mauvais" : "Moyen", {}),
  s("binary_sensor.toug_etat_degivrage", "on", {}),
  s("binary_sensor.toug_resistance_appoint", "on", { friendly_name: "Résistance appoint" }),
  s("switch.toug_forcage_60", "on", { friendly_name: "Forçage 60°" }),
  s("number.thermostat_k1a", 24, { friendly_name: "Thermostat K1a", min: 22, max: 31, step: 1 }),
  s("number.thermostat_k2", 25, { friendly_name: "Thermostat K2", min: 22, max: 31, step: 1 }),
  s("sensor.temperature_sejour", 26.4, { unit_of_measurement: "°C" }),
  s("sensor.temperature_chambre", 25.1, { unit_of_measurement: "°C" }),
  s("sensor.humidite_sejour", 52, { unit_of_measurement: "%" }),
  s("binary_sensor.canal_k1a", "on", { friendly_name: "Canal K1a" }),
  s("binary_sensor.canal_k1b", "off", { friendly_name: "Canal K1b" }),
  s("binary_sensor.canal_k2", "on", { friendly_name: "Canal K2" }),
  s("number.toug_consigne_ecs", 52, { min: 7, max: 61, step: 0.1, unit_of_measurement: "°C" }),
  s("sensor.toug_volume_restant_ecs", 148, { unit_of_measurement: "L" }),
  s("select.toug_mode_ecs", "On", { options: ["Off", "On", "Boost"] }),
  s("sensor.toug_conso_chauffage_appoint", 38.4, { unit_of_measurement: "kWh", state_class: "total_increasing" }),
  s("sensor.toug_conso_eau_chaude_appoint", 12.1, { unit_of_measurement: "kWh", state_class: "total_increasing" }),
  s("sensor.toug_conso_chauffage", 2210.5, { unit_of_measurement: "kWh", state_class: "total_increasing" }),
  s("sensor.toug_conso_eau_chaude", 810.2, { unit_of_measurement: "kWh", state_class: "total_increasing" }),
  s("switch.toug_hors_gel", "off", {}),
  s("sensor.toug_progr_a", "Lundi : 6h-8h, 18h-22h\nMardi : 6h-8h, 18h-22h\nMercredi : 6h-8h, 12h-14h, 18h-22h\nJeudi : 6h-8h, 18h-22h\nVendredi : 6h-8h, 18h-23h\nSamedi : 8h-23h\nDimanche : 8h-22h"),
  s("sensor.toug_progr_c", "Lundi : (aucune)\nMardi : (aucune)\nMercredi : (aucune)\nJeudi : (aucune)\nVendredi : (aucune)\nSamedi : 14h-20h\nDimanche : 14h-20h"),
  s("sensor.toug_temperature_haut", 78.4, { unit_of_measurement: "°C" }),
  s("sensor.toug_temperature_bas", 63.1, { unit_of_measurement: "°C" }),
  s("sensor.pac_puissance", 1480, { unit_of_measurement: "W", device_class: "power", state_class: "measurement" }),
  s("sensor.aldes_program_a_schedule", "Mon-Fri 07:00-09:00, 17:00-22:00; Sat-Sun 08:00-23:00"),
  s("sensor.aldes_program_b_schedule", "Mon-Fri 07:00-09:00, 12:00-14:00, 17:00-22:00; Sat-Sun 08:00-23:00"),
  s("sensor.aldes_program_c_schedule", "Mon-Fri 14:00-20:00; Sat-Sun Comfort"),
  s("sensor.aldes_program_d_schedule", "C=Comfort .=Off; Mon .......CC...CC...CCCC...; Tue .......CC...CC...CCCC...; Wed ........CCCCCCCC........; Thu .......CC...CC...CCCC...; Fri .......CC...CC...CCCC...; Sat Off; Sun ..........CCCCCC........"),
]);

const log = (...a) => (document.getElementById("log").textContent += a.join(" ") + "\n");
const cards = [];
// Registres : depuis aldes_usb 0.7.0, l'équipement est un sous-appareil relié à la passerelle (version du firmware).
// #oldfw et #newfw simulent un firmware hors de la série suivie par la carte.
const FW = location.hash.includes("oldfw") ? "0.6.1" : location.hash.includes("newfw") ? "0.9.0" : "0.8.0";
const devices = {
  aldes_gw: { id: "aldes_gw", manufacturer: "guix77", sw_version: `${FW} (ESPHome 2026.11.0)` },
  aldes_eq: { id: "aldes_eq", via_device_id: "aldes_gw" },
};
const GATEWAY_ENTITY = /_(last_message|data_available|protocol_status|restart|active_report|report_\w+)$/;
const entities = Object.fromEntries(
  Object.keys(states)
    .filter((id) => id.split(".")[1].startsWith("aldes_"))
    .map((id) => [id, { entity_id: id, device_id: GATEWAY_ENTITY.test(id) ? "aldes_gw" : "aldes_eq" }]),
);
const hass = () => ({
  states: { ...states },
  entities,
  devices,
  language: "fr",
  locale: { language: "fr" },
  themes: { darkMode: location.hash.includes("dark") },
  async callWS(msg) {
    if (msg.type === "history/history_during_period") {
      // Suivi technique lancé il y a 3 h, arrêté il y a 2 h ; les mesures gardent leur valeur (aldes_usb ≥ 0.5.2).
      const now = Date.now() / 1000, out = {};
      for (const id of msg.entity_ids) {
        out[id] = id === "sensor.aldes_active_report"
          ? [{ s: "0x21", lu: now - 86400 }, { s: "0x24", lu: now - 3 * 3600 }, { s: "0x21", lu: now - 2 * 3600 }]
          : [{ s: String(states[id]?.state), lu: now - 2.5 * 3600 }];
      }
      return out;
    }
    if (msg.type !== "recorder/statistics_during_period") return {};
    if (msg.types?.includes("change")) {
      // Une ligne par pas : variation proportionnelle à l'index actuel, pour des ordres de grandeur crédibles.
      const step = { hour: 3600_000, day: 86400_000, month: 30 * 86400_000 }[msg.period];
      const start = Date.parse(msg.start_time), out = {};
      for (const id of msg.statistic_ids) {
        const rows = [];
        for (let t = start; t + step <= Date.now() || !rows.length; t += step) rows.push({ start: t, end: t + step, change: Number(states[id].state) / 2000 * (step / 3600_000) * (0.6 + Math.random() * 0.8) });
        out[id] = rows;
      }
      await new Promise((r) => setTimeout(r, 300));
      return out;
    }
    // 24 h simulées par pas de 5 min : cycles du compresseur et une relance d'eau chaude.
    const start = Date.parse(msg.start_time), rows = [];
    for (let t = start; t < Date.now(); t += 300_000) {
      const h = (t - start) / 3600_000;
      const mean = Math.max(0, 700 + 500 * Math.sin(h * 1.3) + 350 * Math.sin(h * 4.1) + (h > 17 && h < 18.5 ? 1400 : 0));
      rows.push({ start: t, end: t + 300_000, mean });
    }
    return { [msg.statistic_ids[0]]: rows };
  },
  async callService(domain, service, data, target) {
    log("→", `${domain}.${service}`, JSON.stringify(target), JSON.stringify(data));
    if (domain === "esphome" && service === "toug_change_prog") {
      // La TOUG relit la télécommande toutes les 10 s : le capteur change un peu plus tard.
      const sid = `sensor.toug_progr_${data.prog.toLowerCase()}`;
      setTimeout(() => { states[sid] = { ...states[sid], state: data.dataset }; const h = hass(); cards.forEach((c) => (c.hass = h)); }, 3000);
      return;
    }
    const id = target.entity_id, e = states[id];
    if (domain === "select") states[id] = { ...e, state: data.option };
    if (domain === "select") states["sensor.aldes_last_message"] = { ...states["sensor.aldes_last_message"], state: "Air mode: Change confirmed.", last_changed: new Date().toISOString() };
    if (domain === "climate" && service === "set_hvac_mode") states[id] = { ...e, state: data.hvac_mode, attributes: { ...e.attributes, temperature: data.hvac_mode === "off" ? null : e.attributes.temperature ?? 20 } };
    if (domain === "climate" && service === "set_temperature") states[id] = { ...e, attributes: { ...e.attributes, temperature: data.temperature } };
    if (domain === "switch") states[id] = { ...e, state: service === "turn_on" ? "on" : "off" };
    if (domain === "number") states[id] = { ...e, state: String(data.value) };
    if (domain === "datetime") states[id] = { ...e, state: new Date(data.datetime).toISOString() };
    if (id === "button.aldes_program_vacation") {
      states["sensor.aldes_vacation_departure"] = { ...states["sensor.aldes_vacation_departure"], state: states["datetime.aldes_vacation_departure_draft"].state };
      states["sensor.aldes_vacation_return"] = { ...states["sensor.aldes_vacation_return"], state: states["datetime.aldes_vacation_return_draft"].state };
    }
    if (id === "button.aldes_report_switch_to_technical_monitoring_0x24" || id === "button.aldes_report_switch_to_normal_monitoring_0x21") {
      const k = "sensor.aldes_active_report";
      states[k] = { ...states[k], state: id.endsWith("0x24") ? "0x24" : "0x21", last_changed: new Date().toISOString() };
    }
    if (id === "button.aldes_restart") {
      setTimeout(() => { states["sensor.aldes_protocol_status"] = { ...states["sensor.aldes_protocol_status"], state: "ready" }; const h = hass(); cards.forEach((c) => (c.hass = h)); }, 3000);
    }
    if (id === "button.aldes_clear_vacation") {
      for (const k of ["sensor.aldes_vacation_departure", "sensor.aldes_vacation_return"]) states[k] = { ...states[k], state: "unknown" };
    }
    const h = hass(); cards.forEach((c) => (c.hass = h));
  },
});

const CONFIGS = [
  {
    type: "custom:tone-card", name: "PAC maison", model: "aquaair", variant: "reversible", power: 5,
    air_mode: "select.aldes_global_air_mode", outdoor_temperature: "sensor.outdoor", power_sensor: "sensor.pac_puissance", last_message: "sensor.aldes_last_message", heating_setback: "sensor.aldes_active_heating_setback", data_available: "binary_sensor.aldes_data_available", gateway_status: "sensor.aldes_protocol_status", gateway_restart: "button.aldes_restart", clock_out_of_sync: "binary_sensor.aldes_clock_out_of_sync",
    dhw_mode: "select.aldes_dhw_mode", dhw_level: "sensor.aldes_dhw_level", household: "sensor.aldes_household_composition", dhw_heating: "binary_sensor.aldes_dhw_heating",
    energy: { heating: "sensor.aldes_heating_energy", cooling: "sensor.aldes_cooling_energy", dhw: "sensor.aldes_dhw_energy", total: "sensor.aldes_total_energy" },
    cost: { heating: "sensor.aldes_heating_cost", cooling: "sensor.aldes_cooling_cost", dhw: "sensor.aldes_dhw_cost", total: "sensor.aldes_total_cost" },
    vacation: { departure: "sensor.aldes_vacation_departure", return: "sensor.aldes_vacation_return", clear: "button.aldes_clear_vacation", departure_input: "datetime.aldes_vacation_departure_draft", return_input: "datetime.aldes_vacation_return_draft", program: "button.aldes_program_vacation" },
    tariffs: { peak: "sensor.aldes_peak_energy_tariff", off_peak: "sensor.aldes_off_peak_energy_tariff" },
    technical: { compressor_frequency: "sensor.aldes_compressor_frequency", compressor_target_frequency: "sensor.aldes_compressor_target_frequency", compressor_outlet_temperature: "sensor.aldes_compressor_outlet_temperature", gas_temperature: "sensor.aldes_gas_line_th3_temperature", outside_exchanger_temperature: "sensor.aldes_outdoor_exchanger_thor1_temperature", hp_temperature: "sensor.aldes_hp_temperature", monitoring_start: "button.aldes_report_switch_to_technical_monitoring_0x24", monitoring_stop: "button.aldes_report_switch_to_normal_monitoring_0x21", active_report: "sensor.aldes_active_report", valve_12_actual_angle: "sensor.aldes_three_way_valve_1_2_actual_angle", valve_12_target_angle: "sensor.aldes_three_way_valve_1_2_target_angle", valve_14_actual_angle: "sensor.aldes_three_way_valve_1_4_actual_angle", valve_14_target_angle: "sensor.aldes_three_way_valve_1_4_target_angle", indoor_fan_speed: "sensor.aldes_indoor_fan_speed" },
    programs: { a: "sensor.aldes_program_a_schedule", b: "sensor.aldes_program_b_schedule", c: "sensor.aldes_program_c_schedule", d: "sensor.aldes_program_d_schedule" },
    rooms: [
      { name: "Séjour", climate: "climate.aldes_k1", icon: "mdi:sofa-outline", active: "binary_sensor.chauffe_sejour" },
      { name: "Cuisine", climate: "climate.aldes_k2", active: "binary_sensor.chauffe_cuisine" },
      { name: "Chambre", climate: "climate.aldes_k3", icon: "mdi:bed-outline", active: "binary_sensor.chauffe_chambre" },
      { name: "Bureau", climate: "climate.aldes_k4", active: "binary_sensor.chauffe_bureau" },
    ],
  },
  {
    type: "custom:tone-card", name: "TOUG AquaAIR", model: "aquaair", variant: "reversible", power: 6,
    air_mode: "select.mode_air", valve: "sensor.aiguillage_vanne", technical: { compressor_frequency: "sensor.toug_frequence_compresseur", dhw_liquid_temperature: "sensor.toug_ecs_ligne_liquide_th4", exchanger_bend_temperature: "sensor.toug_echangeur_air_crosse_th5", exchanger_capillary_temperature: "sensor.toug_echangeur_air_capillaire_th6", expansion_valve_position: "sensor.toug_position_detendeur_eev1", outdoor_fan_level: "sensor.toug_niveau_ventilateur_exterieur", compressor_runtime: "sensor.toug_temps_cumul_compresseur_on", target_airflow: "sensor.toug_debit_air_cible", target_static_pressure: "sensor.toug_pression_statique_cible", refrigerant_state: "sensor.toug_etat_circuit_frigo" }, faults: "sensor.toug_defauts", outdoor_fault: "sensor.toug_defaut_unite_exterieure", compressor_protection: "sensor.toug_protection_compresseur", filter: "sensor.toug_etat_filtre", defrost: "binary_sensor.toug_etat_degivrage",
    vacation: { frost_protection: "switch.toug_hors_gel" },
    programs: { a: "sensor.toug_progr_a", c: "sensor.toug_progr_c", edit_action: "esphome.toug_change_prog" },
    dhw_mode: "select.toug_mode_ecs", dhw_setpoint: "number.toug_consigne_ecs", dhw_volume: "sensor.toug_volume_restant_ecs",
    dhw_temperature_top: "sensor.toug_temperature_haut", dhw_temperature_bottom: "sensor.toug_temperature_bas",
    dhw_backup_heater: "binary_sensor.toug_resistance_appoint", dhw_force_60: "switch.toug_forcage_60",
    energy: { heating: "sensor.toug_conso_chauffage", dhw: "sensor.toug_conso_eau_chaude", heating_backup: "sensor.toug_conso_chauffage_appoint", dhw_backup: "sensor.toug_conso_eau_chaude_appoint" },
    rooms: [
      { name: "Séjour", setpoint: "number.thermostat_k1a", temperature: "sensor.temperature_sejour", humidity: "sensor.humidite_sejour", active: "binary_sensor.clim_sejour", vents: ["binary_sensor.canal_k1a", "binary_sensor.canal_k1b"] },
      { name: "Chambre", setpoint: "number.thermostat_k2", temperature: "sensor.temperature_chambre", vents: "binary_sensor.canal_k2" },
    ],
  },
];

await customElements.whenDefined("tone-card");
const grid = document.getElementById("grid");
if (location.hash.includes("dark")) document.body.classList.add("dark");
for (const cfg of CONFIGS) {
  const el = document.createElement("tone-card");
  el.setConfig(cfg);
  el.hass = hass();
  grid.appendChild(el);
  cards.push(el);
}
if (location.hash.includes("open")) setTimeout(() => cards.forEach((c) => c.shadowRoot.querySelector("details")?.setAttribute("open", "")), 50);
window.cards = cards;
