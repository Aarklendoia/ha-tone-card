import { css } from "lit";

export const styles = css`
  :host {
    --tone-heat: var(--state-climate-heat-color, #ff8100);
    --tone-cool: var(--state-climate-cool-color, #2b9af9);
    --tone-off: var(--state-climate-off-color, #8a8a8a);
    --tone-brand: #52c234;
    --tone-dhw: #e0457b;
    --tone-radius: var(--ha-card-border-radius, 12px);
    --tone-chip-bg: rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.05);
  }
  ha-card {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: hidden;
  }
  .warning {
    color: var(--error-color);
    font-size: 0.85em;
  }

  /* --- En-tête ---------------------------------------------------- */
  .header {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .unit {
    flex: 0 0 auto;
    width: 140px;
    height: 140px;
    position: relative;
    cursor: pointer;
  }
  .unit img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.15));
  }
  .unit .led {
    position: absolute;
    right: 6px;
    bottom: 4px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--tone-off);
    box-shadow: 0 0 0 3px var(--card-background-color, #fff);
  }
  .unit .led.heat { background: var(--tone-heat); }
  .unit .led.cool { background: var(--tone-cool); }
  .title {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .title h1 {
    margin: 0;
    font-size: 1.35em;
    font-weight: 500;
    line-height: 1.2;
  }
  .title .sub {
    color: var(--secondary-text-color);
    font-size: 0.85em;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 10px 3px 6px;
    border-radius: 999px;
    background: var(--tone-chip-bg);
    font-size: 0.8em;
    white-space: nowrap;
  }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip.heat { color: var(--tone-heat); }
  .chip.cool { color: var(--tone-cool); }
  .chip.dhw { color: var(--tone-dhw); }
  .chip.warn { color: var(--warning-color, #ffa600); background: color-mix(in srgb, var(--warning-color, #ffa600) 14%, transparent); cursor: pointer; }
  .chip.alert { color: var(--error-color, #db4437); background: color-mix(in srgb, var(--error-color, #db4437) 12%, transparent); cursor: pointer; }
  .chip.clickable { cursor: pointer; }
  .chip.static { cursor: default; }
  .power-graph {
    height: 32px;
    cursor: pointer;
    color: var(--tone-off);
  }
  .power-graph.heat { color: var(--tone-heat); }
  .power-graph.cool { color: var(--tone-cool); }
  .power-graph svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .power-graph .area {
    fill: currentColor;
    fill-opacity: 0.15;
  }
  .power-graph .line {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .message {
    font-size: 0.8em;
    color: var(--secondary-text-color);
    font-style: italic;
  }

  /* --- Sections --------------------------------------------------- */
  .section {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .section-title {
    font-size: 0.75em;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--secondary-text-color);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .section-title ha-icon { --mdc-icon-size: 16px; }

  /* --- Modes globaux ---------------------------------------------- */
  .modes {
    container-type: inline-size;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 6px 8px;
    align-items: center;
  }
  .mode-group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .mode-label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.8em;
    color: var(--secondary-text-color);
    min-width: 84px;
  }
  .mode-label.heat ha-icon { color: var(--tone-heat); }
  .mode-label.cool ha-icon { color: var(--tone-cool); }
  .mode-label ha-icon { --mdc-icon-size: 18px; }
  /* Carte étroite : l'icône suffit à distinguer chauffage et clim, on garde la largeur pour les boutons. */
  @container (max-width: 400px) {
    .mode-label { min-width: 0; }
    .mode-label span { display: none; }
    .modes { column-gap: 6px; }
    .mode-group { gap: 4px; }
    .mode-group button.seg { padding: 5px 8px; }
    .seg-join { padding-left: 6px; }
    .seg-join button { padding: 3px 6px; min-width: 22px; }
    .mode-off { padding-left: 6px; }
    .mode-off button.seg { width: 38px; height: 38px; }
  }
  button.seg {
    font: inherit;
    font-size: 0.85em;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    background: none;
    color: var(--primary-text-color);
    padding: 5px 10px;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  button.seg ha-icon { --mdc-icon-size: 16px; }
  button.seg:hover { background: var(--tone-chip-bg); }
  button.seg[disabled] { opacity: 0.45; cursor: default; }
  button.seg.active { color: #fff; border-color: transparent; }
  button.seg.active.heat { background: var(--tone-heat); }
  button.seg.active.cool { background: var(--tone-cool); }
  button.seg.active.off { background: var(--tone-off); }
  button.seg.active.dhw { background: var(--tone-dhw); }
  .modes.with-off { grid-template-columns: auto 1fr auto; }
  .mode-off {
    grid-column: 3;
    align-self: stretch;
    display: flex;
    align-items: center;
    padding-left: 10px;
    border-left: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
  }
  .mode-off button.seg {
    width: 44px;
    height: 44px;
    padding: 0;
    justify-content: center;
  }
  .mode-off button.seg ha-icon { --mdc-icon-size: 22px; }
  .seg-join {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: 0.85em;
    border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    border-radius: 999px;
    padding: 2px 3px 2px 8px;
  }
  .seg-join ha-icon { --mdc-icon-size: 16px; margin-right: 2px; }
  .seg-join button {
    font: inherit;
    min-width: 26px;
    border: none;
    background: none;
    color: var(--primary-text-color);
    padding: 3px 8px;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .seg-join button:hover { background: var(--tone-chip-bg); }
  .seg-join button[disabled] { opacity: 0.45; cursor: default; }
  .seg-join button.active { color: #fff; }
  .seg-join button.active.heat { background: var(--tone-heat); }
  .seg-join button.active.cool { background: var(--tone-cool); }

  /* --- Programmes ------------------------------------------------ */
  details.programs-details { border-top: none; padding-top: 0; }
  details.programs-details .programs { margin-top: 8px; }
  .programs-refresh { margin-top: 8px; display: flex; }
  .program-now {
    text-transform: none;
    letter-spacing: normal;
    font-size: 1.1em;
    font-weight: 500;
    color: var(--tone-heat);
  }
  .program-now.cool { color: var(--tone-cool); }
  .programs {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: 8px;
  }
  .program {
    border: 1px solid var(--divider-color);
    border-radius: 10px;
    padding: 6px 8px 4px;
    cursor: pointer;
    --tone-prog: var(--tone-heat);
  }
  .program.cool { --tone-prog: var(--tone-cool); }
  .program.active { border-color: var(--tone-prog); }
  .program-head {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.85em;
    font-weight: 500;
    margin-bottom: 4px;
  }
  .program-head ha-icon { --mdc-icon-size: 16px; color: var(--tone-prog); }
  .program .badge {
    margin-left: auto;
    font-size: 0.8em;
    font-weight: 500;
    color: #fff;
    background: var(--tone-prog);
    border-radius: 8px;
    padding: 0 6px;
  }
  .week {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 4px;
    font-size: 0.65em;
    color: var(--secondary-text-color);
  }
  .week .days { display: grid; grid-template-rows: repeat(7, 11px); line-height: 11px; font-size: 0.9em; }
  .week svg { width: 100%; height: 77px; display: block; }
  .week rect.bg { fill: var(--divider-color); opacity: 0.6; }
  .week rect.on { fill: var(--tone-prog); }
  .week .hours { display: flex; justify-content: space-between; margin-top: 2px; }
  .program .icon-btn {
    margin-left: auto;
    background: none;
    border: 0;
    padding: 2px;
    border-radius: 50%;
    color: var(--secondary-text-color);
    cursor: pointer;
    display: inline-flex;
  }
  .program .icon-btn:hover { background: var(--tone-chip-bg); }
  .program .icon-btn ha-icon { color: inherit; }
  .program.edit { border-color: var(--tone-prog); cursor: default; }
  .week svg.editing { cursor: crosshair; touch-action: none; height: 126px; }
  .program.edit .week .days { grid-template-rows: repeat(7, 18px); line-height: 18px; }
  .week svg.waiting { opacity: 0.55; }
  .week line.tick { stroke: var(--card-background-color, var(--ha-card-background, #fff)); stroke-width: 1px; }
  .week line.tick.major { stroke-width: 2px; }
  .program-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 8px; }
  .program-actions .hint { flex: 1 1 100%; font-size: 0.8em; color: var(--secondary-text-color); }
  .program .raw { font-size: 0.8em; color: var(--secondary-text-color); white-space: pre-line; }

  /* --- Pièces ----------------------------------------------------- */
  .rooms {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }
  .room {
    --room-color: var(--tone-off);
    position: relative;
    border-radius: var(--tone-radius);
    padding: 10px 12px;
    background: linear-gradient(
      160deg,
      color-mix(in srgb, var(--room-color) 16%, transparent),
      color-mix(in srgb, var(--room-color) 4%, transparent)
    );
    border: 1px solid color-mix(in srgb, var(--room-color) 30%, transparent);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .room.heat { --room-color: var(--tone-heat); }
  .room.cool { --room-color: var(--tone-cool); }
  .room.unavailable { opacity: 0.5; }
  .room-head {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    min-width: 0;
  }
  .room-head ha-icon { --mdc-icon-size: 18px; color: var(--room-color); }
  .room-head .room-active {
    --mdc-icon-size: 22px;
    flex: none;
    animation: room-active 2s ease-in-out infinite;
  }
  @keyframes room-active {
    50% { transform: scale(0.88); opacity: 0.6; }
  }
  @media (prefers-reduced-motion: reduce) {
    .room-head .room-active { animation: none; }
  }
  .room-name {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }
  .room-temp {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .room-temp .big {
    font-size: 1.9em;
    font-weight: 400;
    line-height: 1;
  }
  .room-temp .hum {
    font-size: 0.8em;
    color: var(--secondary-text-color);
  }
  .setpoint {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--tone-chip-bg);
    border-radius: 999px;
    padding: 2px;
  }
  .setpoint button {
    border: none;
    background: none;
    color: var(--primary-text-color);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .setpoint button:hover { background: var(--tone-chip-bg); }
  .setpoint button[disabled] { opacity: 0.3; cursor: default; }
  .setpoint .value {
    font-size: 0.95em;
    font-weight: 500;
    color: var(--room-color);
  }
  .setpoint .value.pending { opacity: 0.6; }
  .vents {
    display: flex;
    gap: 4px;
    align-items: center;
    font-size: 0.75em;
    color: var(--secondary-text-color);
  }
  .vent {
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    color: var(--secondary-text-color);
  }
  .vent ha-icon { --mdc-icon-size: 18px; }
  .vent.open { color: var(--room-color); }
  .vent.open ha-icon { animation: blow 1.6s ease-in-out infinite; }
  @keyframes blow {
    50% { transform: translateY(-2px); opacity: 0.7; }
  }

  /* --- ECS -------------------------------------------------------- */
  .dhw {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .tank {
    position: relative;
    flex: 0 0 auto;
    width: 52px;
    height: 80px;
    border-radius: 14px;
    border: 2px solid var(--divider-color, rgba(0, 0, 0, 0.2));
    overflow: hidden;
    background: var(--tone-chip-bg);
  }
  .tank .fill {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    background: linear-gradient(0deg, color-mix(in srgb, var(--tone-dhw) 55%, #4fa3ff), var(--tone-dhw));
    transition: height 0.6s ease;
  }
  /* Niveau 1 : le quart du bas clignote sur la PAC ; ici, une pulsation lente. */
  .tank .fill.low { animation: dhw-low 2s ease-in-out infinite; }
  @keyframes dhw-low {
    50% { opacity: 0.35; }
  }
  @media (prefers-reduced-motion: reduce) {
    .tank .fill.low { animation: none; opacity: 0.6; }
  }
  .tank .tick {
    position: absolute;
    left: 0;
    right: 0;
    border-top: 1px solid color-mix(in srgb, var(--card-background-color, #fff) 70%, transparent);
  }
  .tank .pct {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
  .tank .pct span {
    padding: 1px 4px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--card-background-color, #fff) 75%, transparent);
    font-size: 0.75em;
    white-space: nowrap;
    font-weight: 600;
    line-height: 1.3;
    color: var(--primary-text-color);
  }
  .dhw-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dhw-temps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    font-size: 0.85em;
    color: var(--secondary-text-color);
  }
  .dhw-setpoint { display: inline-flex; align-items: center; gap: 6px; }
  .dhw-setpoint .setpoint { margin: 0; }
  .dhw-setpoint .setpoint .value { cursor: pointer; }
  .dhw-temps b { color: var(--primary-text-color); font-weight: 500; }

  /* --- Énergie ---------------------------------------------------- */
  .energy {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
    gap: 8px;
  }
  .stat {
    border-radius: var(--tone-radius);
    background: var(--tone-chip-bg);
    padding: 8px 10px;
    cursor: pointer;
  }
  .stat .label {
    font-size: 0.75em;
    color: var(--secondary-text-color);
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .stat .label ha-icon { --mdc-icon-size: 14px; }
  .stat.s-heat .label ha-icon { color: var(--tone-heat); }
  .stat.s-cool .label ha-icon { color: var(--tone-cool); }
  .stat.s-dhw .label ha-icon { color: var(--tone-dhw); }
  .stat.s-backup .label ha-icon { color: var(--warning-color, #ffa600); }
  .stat .value { font-size: 1.1em; font-weight: 500; }
  .stat .value small { font-size: 0.7em; font-weight: 400; color: var(--secondary-text-color); }
  .stat .cost { font-size: 0.75em; color: var(--secondary-text-color); }
  .energy.loading .stat { opacity: 0.5; }
  .tariffs {
    margin-top: 6px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
    font-size: 0.8em;
    color: var(--secondary-text-color);
  }
  .tariffs ha-icon { --mdc-icon-size: 16px; margin-right: -8px; }
  .tariffs span + span::before { content: "·"; margin-right: 14px; margin-left: -8px; }
  .tariffs span { cursor: pointer; }
  .tariffs b { color: var(--primary-text-color); font-weight: 500; }
  .energy.tech { margin-top: 8px; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); }
  .tech-now { text-transform: none; letter-spacing: normal; font-size: 1.1em; font-weight: 500; }
  .tech-now.on { color: var(--tone-brand); }
  .tech-monitor { margin-top: 8px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .tech-monitor .hint { flex: 1 1 100%; font-size: 0.8em; color: var(--secondary-text-color); }
  .energy.tech.stale .value { color: var(--secondary-text-color); }
  .tech-empty { margin-top: 8px; font-size: 0.85em; color: var(--secondary-text-color); font-style: italic; }
  .energy-title { flex-wrap: wrap; }
  .periods {
    margin-left: auto;
    display: inline-flex;
    border: 1px solid var(--divider-color);
    border-radius: 999px;
    overflow: hidden;
    text-transform: none;
    letter-spacing: 0;
  }
  .periods button {
    font: inherit;
    font-size: 1.1em;
    color: var(--secondary-text-color);
    background: none;
    border: 0;
    padding: 3px 9px;
    cursor: pointer;
  }
  .periods button + button { border-left: 1px solid var(--divider-color); }
  .periods button.active { color: #fff; background: var(--tone-brand); }

  .vacation > * + .vacation-row.frost { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--divider-color); }
  .vacation-row.frost .dates { cursor: pointer; }
  .vacation-row.frost.on ha-icon { color: var(--tone-cool); }
  /* --- Vacances --------------------------------------------------- */
  .vacation {
    padding: 8px 12px;
    border-radius: var(--tone-radius);
    background: color-mix(in srgb, var(--tone-brand) 12%, transparent);
    font-size: 0.9em;
  }
  .vacation-row { display: flex; align-items: center; gap: 10px; }
  .vacation ha-icon { color: var(--tone-brand); }
  .vacation .dates { flex: 1; }
  .vacation-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin: 10px 0 2px 34px;
  }
  .vacation-form label { display: flex; flex-direction: column; gap: 2px; font-size: 0.85em; color: var(--secondary-text-color); }
  .vacation-form input {
    font: inherit;
    font-size: 1.1em;
    color: var(--primary-text-color);
    background: var(--card-background-color);
    border: 1px solid var(--divider-color);
    border-radius: 8px;
    padding: 4px 6px;
  }
  .vacation-form .actions { display: flex; align-items: center; gap: 8px; flex-basis: 100%; justify-content: flex-end; }
  .vacation-form .error { color: var(--error-color, #db4437); font-size: 0.85em; margin-right: auto; }
  button.seg.primary { color: #fff; background: var(--tone-brand); border-color: transparent; }

  /* --- Caractéristiques ------------------------------------------- */
  details {
    border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
    padding-top: 8px;
  }
  summary {
    cursor: pointer;
    list-style: none;
    font-size: 0.75em;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--secondary-text-color);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  summary::-webkit-details-marker { display: none; }
  summary ha-icon { --mdc-icon-size: 16px; transition: transform 0.2s; }
  details[open] summary ha-icon.chevron { transform: rotate(90deg); }
  .specs {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 4px 12px;
    font-size: 0.85em;
    margin-top: 10px;
  }
  .specs dt { color: var(--secondary-text-color); }
  .specs dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
  .badge {
    display: inline-block;
    padding: 0 6px;
    border-radius: 4px;
    color: #fff;
    background: #00a651;
    font-weight: 600;
    font-size: 0.85em;
  }
  .badge.app { background: #4cb848; }
  .components {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: 8px;
    margin-top: 12px;
  }
  .component {
    text-align: center;
    font-size: 0.75em;
    color: var(--secondary-text-color);
  }
  .component img {
    width: 64px;
    height: 64px;
    object-fit: contain;
    display: block;
    margin: 0 auto 4px;
  }
  .powers {
    display: flex;
    gap: 4px;
  }
  .powers span {
    padding: 0 6px;
    border-radius: 4px;
    background: var(--tone-chip-bg);
  }
  .powers span.current {
    background: var(--tone-brand);
    color: #fff;
  }
`;
