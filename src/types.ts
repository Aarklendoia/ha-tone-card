export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed?: string;
  last_updated?: string;
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  language?: string;
  locale?: { language: string };
  themes?: { darkMode?: boolean };
  services?: Record<string, Record<string, unknown>>;
  /** Registres d'entités et d'appareils fournis par le frontend (sous-ensemble). */
  entities?: Record<string, { entity_id: string; device_id?: string | null }>;
  devices?: Record<
    string,
    { id: string; via_device_id?: string | null; manufacturer?: string | null; sw_version?: string | null }
  >;
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: Record<string, unknown>,
  ): Promise<unknown>;
  callWS<T>(msg: Record<string, unknown>): Promise<T>;
}

export type ToneModel = "air" | "aquaair";
export type ToneVariant = "heating" | "reversible";
export type TonePower = 4 | 5 | 6 | 8;

export interface RoomConfig {
  /** Nom affiché (sinon friendly_name du climate). */
  name?: string;
  icon?: string;
  /** Thermostat de zone (aldes_usb : climate K1..K6, TOUG : template climate). */
  climate?: string;
  /** Température mesurée si différente de current_temperature du climate. */
  temperature?: string;
  humidity?: string;
  /** Consigne en entité number (TOUG : number.thermostat_k1a) si pas de climate. */
  setpoint?: string;
  /** Pièce en train de chauffer ou de refroidir : binary_sensor on = flamme ou flocon, selon le mode. */
  active?: string;
  /** Bouche(s) motorisée(s) de la pièce : binary_sensor on = active. TOUG : « Canal K1a » (canal actif lu par
   *  la télécommande) ou « Commande K1a » (12 V détecté sur la bouche ; vérin thermique, donc sans tension
   *  la bouche n'est pas forcément fermée). */
  vents?: string | string[];
}

export interface EnergyConfig {
  heating?: string;
  cooling?: string;
  dhw?: string;
  total?: string;
  /** Consommation de l'appoint électrique (TOUG : « Conso chauffage appoint », « Conso eau chaude appoint »). */
  heating_backup?: string;
  dhw_backup?: string;
}

/** Mesures techniques (aldes_usb : rapport 0x24 « technical monitoring » ; TOUG : capteurs de la télécommande). */
export interface TechnicalConfig {
  compressor_frequency?: string;
  compressor_target_frequency?: string;
  compressor_current?: string;
  compressor_outlet_temperature?: string;
  gas_temperature?: string;
  outside_exchanger_temperature?: string;
  indoor_fan_speed?: string;
  /** Sondes Th4 à Th6 et pression HP (TOUG ; aldes_usb ≥ 0.4.3, paquet développeur). */
  dhw_liquid_temperature?: string;
  exchanger_bend_temperature?: string;
  exchanger_capillary_temperature?: string;
  dhw_exchanger_pressure?: string;
  /** Température HP (aldes_usb ≥ 0.4.3 AquaAIR : « HP temperature »). */
  hp_temperature?: string;
  /** Vannes trois voies du circuit frigo, angles visé et réel (aldes_usb ≥ 0.5.0 AquaAIR). */
  valve_12_target_angle?: string;
  valve_12_actual_angle?: string;
  valve_14_target_angle?: string;
  valve_14_actual_angle?: string;
  /** TOUG uniquement (capteurs de la télécommande). */
  expansion_valve_position?: string;
  outdoor_fan_level?: string;
  target_airflow?: string;
  target_air_speed?: string;
  target_static_pressure?: string;
  /** Temps cumulé de marche du compresseur (TOUG : « Temps cumul compresseur ON »). */
  compressor_runtime?: string;
  /** Boutons du suivi technique (aldes_usb : « Report: Switch to technical monitoring (0x24) » / « … normal monitoring (0x21) »). */
  monitoring_start?: string;
  monitoring_stop?: string;
  /**
   * Rapport que lit la passerelle (aldes_usb : sensor « Active report », 0x21, 0x24… ou none).
   * Depuis aldes_usb 0.5.2, les mesures gardent leur dernière valeur hors suivi : c'est lui qui dit si elles sont en direct.
   */
  active_report?: string;
  /** État du circuit frigo (TOUG, texte) : une alerte apparaît en « Position Sécurité ». */
  refrigerant_state?: string;
}

export interface VacationConfig {
  /** Dates programmées (sensor timestamp ou datetime). */
  departure?: string;
  return?: string;
  /** Bouton qui annule les vacances. */
  clear?: string;
  /** Champs datetime où la carte écrit les nouvelles dates (aldes_usb : *_draft). */
  departure_input?: string;
  return_input?: string;
  /** Bouton qui envoie les dates saisies à la PAC (aldes_usb : program_vacation). */
  program?: string;
  /** Interrupteur hors-gel : vacances sans date de retour (TOUG : switch « Hors-gel »). */
  frost_protection?: string;
}

export interface ToneCardConfig {
  type: string;
  name?: string;
  model?: ToneModel;
  variant?: ToneVariant;
  power?: TonePower;
  /** URL d'image personnalisée, ou false pour masquer. */
  image?: string | false;
  /** select du mode global (aldes_usb : « Global air mode », TOUG : select.mode_air). */
  air_mode?: string;
  outdoor_temperature?: string;
  /** Puissance électrique instantanée (W), ex. compteur dédié. */
  power_sensor?: string;
  /** Plannings des programmes A..D (aldes_usb : sensor program_x_schedule). */
  programs?: {
    a?: string;
    b?: string;
    c?: string;
    d?: string;
    /** Bouton qui redemande les plannings à la PAC (aldes_usb : « Report: Weekly schedules (0x23) »).
     *  Les plannings sont inconnus après chaque redémarrage de la passerelle (mise à jour comprise). */
    refresh?: string;
    /** Action qui écrit un programme, appelée avec { prog: "A", dataset } (TOUG : esphome.<nœud>_change_prog). */
    edit_action?: string;
  };
  /** Aiguillage de la vanne (TOUG : Air / Standby / ECS). */
  valve?: string;
  last_message?: string;
  /** Santé de la passerelle (aldes_usb : binary_sensor data_available, sensor protocol_status). */
  data_available?: string;
  gateway_status?: string;
  /** Horloge de la PAC décalée de plus de 2 min (aldes_usb ≥ 0.8.0 : binary_sensor « Clock out of sync »). */
  clock_out_of_sync?: string;
  /** Bouton de redémarrage de la passerelle (aldes_usb ≥ 0.6.0 : button « Restart »).
   *  Proposé dans l'alerte « redémarrage requis » (protocol_status tx_halted_restart_required). */
  gateway_restart?: string;
  dhw_mode?: string;
  /** Jauge ECS : pourcentage, ou niveau 1 à 5 (unité « /5 », aldes_usb ≥ 0.5.2). */
  dhw_level?: string;
  dhw_temperature_top?: string;
  dhw_temperature_bottom?: string;
  /** Consigne d'eau chaude réglable (TOUG : number « Consigne ECS »). */
  dhw_setpoint?: string;
  /** Volume d'eau chaude restant (TOUG : « Volume restant ECS », en litres). */
  dhw_volume?: string;
  /** Routeur solaire ECS (TOUG uniquement) : la carte mère demande l'appoint (binary_sensor « Résistance appoint »). */
  dhw_backup_heater?: string;
  /** Routeur solaire ECS (TOUG uniquement) : sondes simulées à 60 °C, ballon au-delà de 60 °C (switch « Forçage 60° »). */
  dhw_force_60?: string;
  /** Composition du foyer réglée dans la PAC (aldes_usb ≥ 0.6.1 AquaAIR : « Household composition », 2 à 5+ personnes). */
  household?: string;
  /** Production d'eau chaude en cours (aldes_usb ≥ 0.8.0 AquaAIR, paquet développeur, expérimental : binary_sensor
   *  « DHW heating », publié seulement pendant le suivi technique). */
  dhw_heating?: string;
  energy?: EnergyConfig;
  cost?: EnergyConfig;
  vacation?: VacationConfig;
  technical?: TechnicalConfig;
  /** Tarifs de l'énergie réglés dans la PAC, affichés sous les coûts. */
  tariffs?: { peak?: string; off_peak?: string };
  rooms?: RoomConfig[];
  show_specs?: boolean;
  show_energy?: boolean;
  /** Courbe des 24 dernières heures de power_sensor sous les pastilles (true par défaut). */
  show_power_graph?: boolean;
  /** Période affichée par défaut dans la section Énergie (« total » par défaut). */
  energy_period?: "day" | "week" | "month" | "year" | "total";
  /** Réduit de chauffage en cours, en °C (aldes_usb : active_heating_setback). */
  heating_setback?: string;
  /** Capteur texte des défauts PAC (TOUG « Défauts », « Aucun » sans défaut). */
  faults?: string;
  /** État du filtre (TOUG « État Filtre » : Bon / Moyen / Mauvais). */
  filter?: string;
  /** Dégivrage en cours (TOUG « Etat dégivrage »). */
  defrost?: string;
  /** Codes de défaut de l'unité extérieure (TOUG uniquement : « Défaut unité extérieure »). */
  outdoor_fault?: string;
  /** Protection compresseur active (TOUG uniquement : « Protection compresseur », code brut). */
  compressor_protection?: string;
  /** Minutes pendant lesquelles last_message reste affiché (10 par défaut, 0 = toujours). */
  message_timeout?: number;
  /** Grilles hebdomadaires des programmes A..D (true par défaut). */
  show_programs?: boolean;
  /** Section repliable des mesures techniques (true par défaut). */
  show_technical?: boolean;
}
