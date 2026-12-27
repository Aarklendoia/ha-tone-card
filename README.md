# T.One Card

<p align="center">
  <img src="docs/screenshot-light.png" alt="T.One Card, thème clair" width="420">
  <img src="docs/screenshot-dark.png" alt="T.One Card, thème sombre" width="420">
</p>

Carte Lovelace pour les pompes à chaleur air/air **Aldes T.One® AIR** et **T.One® AquaAIR**.
Elle affiche les visuels officiels Aldes et les caractéristiques constructeur. Elle pilote :

- le **mode global** (Confort / Éco / Programmes A-B en chauffage, Confort / Boost / Programmes C-D en clim, Arrêt) ;
- chaque **pièce** : température, humidité, consigne en ±1 °C (le mode chauffage / clim est global, il suit la PAC), flamme ou flocon quand la pièce chauffe ou refroidit, état des **bouches motorisées** (TOUG) ;
- l'**eau chaude** (AquaAIR) : niveau du ballon, températures haut et bas, mode Arrêt / Marche / Boost, et l'état du **routeur solaire** (TOUG) ;
- l'**énergie et les coûts** (chauffage, froid, ECS, total), pour le jour, la semaine, le mois, l'année ou depuis la mise en service ;
- les **programmes** A à D : planning de la semaine heure par heure, modifiable depuis la carte avec la TOUG ;
- les **vacances** : dates de départ et de retour, programmation depuis la carte et annulation, mode hors-gel ;
- une section **Technique** : fréquence du compresseur, températures du circuit frigorifique, ventilateur.

Deux passerelles locales sont prises en charge :

| Passerelle | Mode global | Pièces | Bouches |
|---|---|---|---|
| [esphome-aldes-usb-gateway](https://github.com/guix77/esphome-aldes-usb-gateway) (`aldes_usb`) | `select` « Global air mode » | `climate` K1…K6 | non exposées |
| [TOUG](https://github.com/djtef/toug) | `select.mode_air` | `number.thermostat_k*` + capteurs, ou `climate` template | `binary_sensor` « Canal K* » ou « Commande K* » |

La carte ne code aucun libellé de mode en dur. Elle lit les `options` du select et reconnaît les libellés anglais (`Heating comfort`, `Cooling program C`…) comme français (`Confort Chauffage`, `Prog C Clim`…). Elle renvoie à l'entité la chaîne exacte que celle-ci a déclarée.

## Installation

### HACS (dépôt personnalisé)

1. HACS › menu ⋮ › *Dépôts personnalisés* : ajoutez `https://github.com/Aarklendoia/ha-tone-card`, catégorie *Dashboard*.
2. Installez **T.One Card**, puis rechargez le navigateur.

### Manuelle

1. Téléchargez `tone-card.js` depuis la [dernière release](https://github.com/Aarklendoia/ha-tone-card/releases/latest).
2. Copiez-le dans `/config/www/tone-card/`.
3. Ajoutez la ressource `/local/tone-card/tone-card.js` (type *module*).

Pour construire le fichier vous-même : `npm ci && npm run build` (→ `dist/tone-card.js`).

## Exemple : aldes_usb (AquaAIR)

Depuis aldes_usb 0.7.0, la passerelle crée deux appareils dans Home Assistant : l'équipement Aldes (*T.One AquaAIR* ou *T.One AIR* : modes, pièces, eau chaude, énergie, mesures) et la passerelle elle-même (*Aldes Gateway* : *Last message*, *Data available*, *Protocol status*, *Restart*, rapports 0x21, 0x23 et 0x24). Leurs entités n'ont donc pas le même préfixe. La configuration automatique les retrouve sur les deux appareils. Lors d'une mise à jour depuis une version antérieure, Home Assistant conserve en principe les identifiants existants, et la carte n'a rien à changer. Ses exemples ci-dessous correspondent à une nouvelle installation. Si des entités de la carte deviennent indisponibles, réassociez-les, ou supprimez la carte et ajoutez-la de nouveau pour profiter de la détection.

```yaml
type: custom:tone-card
name: PAC maison
model: aquaair          # air | aquaair
variant: reversible     # reversible | heating
power: 5                # 4 | 5 | 6 | 8 (8 kW : AIR uniquement)
air_mode: select.t_one_aquaair_global_air_mode
outdoor_temperature: sensor.exterieur
last_message: sensor.aldes_gateway_last_message
data_available: binary_sensor.aldes_gateway_data_available
gateway_status: sensor.aldes_gateway_protocol_status
gateway_restart: button.aldes_gateway_restart
dhw_mode: select.t_one_aquaair_dhw_mode
dhw_level: sensor.t_one_aquaair_dhw_level
household: sensor.t_one_aquaair_household_composition
energy:
  heating: sensor.t_one_aquaair_heating_energy
  cooling: sensor.t_one_aquaair_cooling_energy
  dhw: sensor.t_one_aquaair_dhw_energy
  total: sensor.t_one_aquaair_total_energy
cost:
  heating: sensor.t_one_aquaair_heating_cost
  cooling: sensor.t_one_aquaair_cooling_cost
  dhw: sensor.t_one_aquaair_dhw_cost
  total: sensor.t_one_aquaair_total_cost
vacation:
  departure: sensor.t_one_aquaair_vacation_departure
  return: sensor.t_one_aquaair_vacation_return
  clear: button.t_one_aquaair_clear_vacation
  departure_input: datetime.t_one_aquaair_vacation_departure_draft
  return_input: datetime.t_one_aquaair_vacation_return_draft
  program: button.t_one_aquaair_program_vacation
rooms:
  - name: Séjour
    icon: mdi:sofa-outline
    climate: climate.t_one_aquaair_k1
  - name: Chambre
    climate: climate.t_one_aquaair_k2
```

## Exemple : TOUG

```yaml
type: custom:tone-card
model: aquaair
power: 6
air_mode: select.mode_air
valve: sensor.aiguillage_vanne          # Air / Standby / ECS
dhw_temperature_top: sensor.toug_aquaair_temperature_haut
dhw_temperature_bottom: sensor.toug_aquaair_temperature_bas
rooms:
  - name: Séjour
    setpoint: number.thermostat_k1a      # consigne envoyée via number.set_value
    temperature: sensor.temperature_piece_principale
    vents: [binary_sensor.canal_k1a, binary_sensor.canal_k1b]
  - name: Chambre
    climate: climate.chambre             # ou un climate template
    vents: binary_sensor.canal_k2
```

## Options

| Clé | Description |
|---|---|
| `model`, `variant`, `power` | Choisissent le visuel et la fiche technique. Avec `variant: heating`, les modes clim sont masqués. |
| `image` | URL d'un visuel personnalisé, ou `false` pour le masquer. |
| `air_mode` | Select du mode global. |
| `outdoor_temperature`, `valve`, `last_message` | Pastilles d'état de l'en-tête. |
| `energy_period` | Période affichée à l'ouverture dans la section Énergie : `day`, `week`, `month`, `year` ou `total` (index des compteurs, par défaut). Les boutons de la section permettent d'en changer. Les périodes viennent des statistiques long terme de Home Assistant, arrêtées à la dernière heure pleine. |
| `heating_setback` | Réduit de chauffage appliqué par la PAC (aldes_usb : `active_heating_setback`). Pastille « Réduit −2 °C » en chauffage quand il est supérieur à 0. La passerelle le reçoit parfois avec un rapport de retard. |
| `outdoor_fault`, `compressor_protection` | TOUG uniquement : « Défaut unité extérieure » (pastille rouge avec le code) et « Protection compresseur » (pastille orange). Les codes sont bruts (hexadécimal) ; `0000` ne déclenche rien. |
| `faults`, `filter`, `defrost` | Alertes de la PAC dans l'en-tête (entités TOUG « Défauts », « État Filtre », « Etat dégivrage ») : codes de défaut, filtre à surveiller (Moyen) ou à changer (Mauvais), dégivrage en cours. |
| `message_timeout` | Minutes pendant lesquelles le dernier message de la passerelle reste affiché après son arrivée (`10` par défaut, `0` pour le garder). |
| `data_available`, `gateway_status` | Santé de la passerelle (aldes_usb : `binary_sensor` *Data available* et `sensor` *Protocol status*, détectés automatiquement). Une pastille rouge apparaît seulement en cas de problème : passerelle hors ligne, erreur durable (redémarrage requis, liaison PAC perdue, stockage, acquisition suspendue ; erreurs USB des versions ≤ 0.5.2 et reprise bloquée des versions ≤ 0.4.1) ou plus de données fraîches de la PAC (« Passerelle muette »). Les états transitoires, pendant une commande, ne sont pas signalés. |
| *(automatique)* | Version du firmware aldes_usb, lue sur l'appareil passerelle de Home Assistant. Cette version de la carte suit la série 0.8 d'aldes_usb ; tant que le projet est en 0.x, chaque version mineure peut renommer ou déplacer des entités. Une pastille orange « aldes_usb 0.7.0 : trop ancien » ou « … : trop récent » apparaît dans l'en-tête quand le firmware sort de cette série : mettez alors à jour la passerelle ou la carte. Rien n'est affiché avec la TOUG ou quand la version est inconnue. |
| `gateway_restart` | Bouton *Restart* de la passerelle (aldes_usb ≥ 0.6.0, détecté automatiquement). Quand un envoi vers la PAC est resté incertain (`tx_halted_restart_required`), la passerelle refuse toute commande jusqu'à son redémarrage : l'alerte « Redémarrage requis » propose alors « Redémarrer », après confirmation (vérifiez d'abord les réglages de la PAC). |
| `clock_out_of_sync` | Horloge de la PAC décalée (aldes_usb ≥ 0.8.0 : `binary_sensor` *Clock out of sync*, détecté automatiquement). Une pastille orange « Horloge PAC décalée » apparaît dans l'en-tête quand l'horloge de la PAC s'écarte de plus de 2 minutes de l'heure de la passerelle : les programmes et les vacances se décalent alors d'autant. Remettez la PAC à l'heure depuis la télécommande. |
| `power_sensor` | Puissance électrique (W), affichée en pastille et en courbe des dernières 24 h. La courbe lit les statistiques du recorder (moyennes sur 5 min), ou l'historique si le capteur n'a pas de `state_class`. |
| `dhw_mode`, `dhw_level`, `dhw_temperature_top`, `dhw_temperature_bottom` | Eau chaude (AquaAIR). La jauge `dhw_level` s'affiche en pourcentage, ou en cinq niveaux quand son unité est « /5 » (aldes_usb ≥ 0.5.2) : 1 est le ballon vide, 5 le ballon plein, et 2 à 4 donnent 25, 50 et 75 %, avec une graduation par quart. Le niveau brut reste visible au survol. |
| `energy.*`, `cost.*` | Clés `heating`, `cooling`, `dhw`, `total`. Depuis aldes_usb 0.8.0, les capteurs de coût sont désactivés par défaut hors mode développeur (une passerelle mise à jour garde leur état actuel) : pour afficher les coûts, activez-les dans Home Assistant puis renseignez-les dans la carte. |
| `programs.refresh` | Bouton qui redemande les plannings à la PAC (aldes_usb : « Report: Weekly schedules (0x23) », du paquet développeur, détecté automatiquement). aldes_usb oublie les plannings à chaque redémarrage de la passerelle, mise à jour comprise : la section Programmes indique alors « Non lus » et propose de les relire. |
| `programs.edit_action` | Action qui écrit un programme ; un crayon apparaît alors sur chaque grille. On touche ou glisse sur les heures pour les basculer, puis Envoyer appelle l'action avec `prog` (A à D) et `dataset` (56 caractères hexadécimaux, format de la télécommande). TOUG : `esphome.<nœud>_change_prog`. aldes_usb ne sait pas encore écrire les programmes. |
| `vacation.frost_protection` | Interrupteur hors-gel (TOUG : switch « Hors-gel », des vacances sans date de retour). Une ligne du bandeau Vacances l'active ou le désactive. |
| `energy.heating_backup`, `energy.dhw_backup` | Consommation de l'appoint électrique (TOUG : « Conso chauffage appoint », « Conso eau chaude appoint »), additionnée dans une tuile « Appoint ». |
| `programs.a` … `programs.d` | Plannings des programmes A, B (chauffage), C et D (clim), affichés en grilles semaine × heure dans une section repliée par défaut, dont le titre indique le programme en cours. Formats lus : capteurs `program_x_schedule` d'aldes_usb, et texte « Lundi : 7h-9h, 17h-22h » de la TOUG. Un texte non reconnu est affiché tel quel. |
| `vacation.departure`, `vacation.return`, `vacation.clear` | Bandeau vacances : dates programmées et bouton d'annulation. |
| `vacation.departure_input`, `vacation.return_input`, `vacation.program` | Programmation des vacances : la carte écrit les dates saisies dans les deux entités `datetime`, puis appuie sur le bouton `program` s'il est configuré. aldes_usb : `vacation_departure_draft`, `vacation_return_draft` et `program_vacation`, détectés automatiquement. Le départ doit être dans le futur et le retour après le départ. Sans ces entités, le bandeau n'apparaît que si des dates sont définies. |
| `rooms[]` | `name`, `icon`, `climate`, `temperature`, `humidity`, `setpoint` (number), `active` (binary_sensor), `vents` (un ou plusieurs binary_sensor). |
| `rooms[].active` | `binary_sensor` actif quand la pièce chauffe ou refroidit : une flamme (chauffage) ou un flocon (clim) apparaît alors dans l'angle en haut à droite de la pièce, selon le mode en cours. Ni aldes_usb ni la TOUG ne fournissent cette information par pièce : il s'agit d'un capteur à créer dans Home Assistant, par exemple un template qui compare température et consigne et vérifie que le groupe extérieur tourne. |
| `rooms[].vents` | TOUG uniquement, deux sources possibles. « Canal K1a »… : canaux actifs lus par la télécommande, toutes les bouches (à préférer). « Commande K1a »… : 12 V détecté sur l'alimentation de la bouche, 6 bouches au plus et 4 avec le routeur solaire ; les vérins étant thermiques, une bouche sans tension n'est pas forcément fermée. La carte affiche donc « active » ou « au repos ». aldes_usb n'expose pas encore les bouches. |
| `dhw_heating` | Production d'eau chaude en cours (aldes_usb ≥ 0.8.0, AquaAIR : `binary_sensor` *DHW heating*, détecté automatiquement). Pastille « Chauffe en cours » dans la section Eau chaude. Indicateur expérimental du paquet développeur : la passerelle ne le publie que pendant le suivi technique (rapport 0x24), et la pastille n'apparaît pas en dehors. |
| `dhw_backup_heater`, `dhw_force_60` | Routeur solaire ECS, TOUG uniquement (montage `toug_aquaair_routeur`) : `binary_sensor` « Résistance appoint » (la PAC demande l'appoint, le routeur passe à 100 %) et `switch` « Forçage 60° » (ballon au-delà de 60 °C, sondes simulées). Pastilles « Appoint en cours » et « Solaire > 60 °C » dans la section Eau chaude, en lecture seule : la TOUG pilote le forçage elle-même. Une alerte « Ballon » apparaît dès 78 °C sur une sonde (sécurité thermique KT°1 à 80 °C). |
| `household` | Composition du foyer réglée dans la PAC (aldes_usb ≥ 0.6.1, AquaAIR : `sensor` *Household composition*, de « 2 » à « 5+ » personnes), affichée en lecture seule dans la section Eau chaude. L'entité est désactivée par défaut hors mode développeur : activez-la dans Home Assistant. |
| `dhw_setpoint`, `dhw_volume` | AquaAIR (TOUG) : consigne d'eau chaude réglable par ± 1 °C (number « Consigne ECS ») et volume d'eau chaude restant (« Volume restant ECS »). |
| `tariffs.peak`, `tariffs.off_peak` | Tarifs de l'énergie réglés dans la PAC, affichés sous les coûts (aldes_usb : `peak_energy_tariff`, `off_peak_energy_tariff` ; TOUG : « Tarif HP » et « Tarif HC », ou « Tarif Kwh » seul dans `peak`). |
| `technical.*` | Section repliable « Technique » : `compressor_frequency`, `compressor_target_frequency`, `compressor_current`, `compressor_outlet_temperature`, `gas_temperature`, `outside_exchanger_temperature`, `indoor_fan_speed`. Seules les mesures disponibles s'affichent ; aldes_usb ne les reçoit qu'en suivi technique (rapport 0x24). Également `dhw_liquid_temperature` (Th4), `exchanger_bend_temperature` (Th5), `exchanger_capillary_temperature` (Th6) et `dhw_exchanger_pressure` (TOUG, ou aldes_usb ≥ 0.4.3 avec le paquet développeur). AquaAIR avec aldes_usb : `hp_temperature` (≥ 0.4.3) et les vannes trois voies `valve_12_actual_angle`, `valve_12_target_angle`, `valve_14_actual_angle`, `valve_14_target_angle` (≥ 0.5.0), affichées « angle réel / angle visé ». Avec aldes_usb, ces mesures viennent du paquet développeur et ne sont publiées que pendant le suivi technique : `monitoring_start` et `monitoring_stop` (boutons « Report: Switch to technical monitoring (0x24) » et « … normal monitoring (0x21) », détectés automatiquement) ajoutent un bouton pour le lancer, après un avertissement (énergie non relevée, réglages parfois refusés, K1 modifié de 1 °C le temps du retour), puis pour l'arrêter. Hors suivi, la carte affiche en grisé le dernier relevé, avec sa date. Depuis aldes_usb 0.5.2, les mesures gardent leur dernière valeur hors suivi : `active_report` (capteur « Active report », détecté automatiquement) indique alors si le suivi est en cours (`0x24` avec des données fraîches), et son historique date la fin du dernier suivi. Avec les versions précédentes, les mesures passent à « inconnu » et la carte relit leur dernière valeur dans l'historique de Home Assistant (30 jours). La section, comme celle des programmes, n'apparaît pas si le firmware ne fournit pas ces entités (firmware standard sans paquet développeur). La configuration automatique reconnaît les noms d'entités d'aldes_usb 0.4.3 et suivants (`gas_line_th3_temperature`, `outdoor_exchanger_thor1_temperature`, `air_coil_th5_temperature`…) comme les anciens. TOUG uniquement : `expansion_valve_position` (EEV1), `outdoor_fan_level`, `target_airflow`, `target_air_speed`, `target_static_pressure`, `compressor_runtime` (affiché en heures) et `refrigerant_state` (« État du circuit frigo » ; une alerte apparaît dans l'en-tête en « Position Sécurité »). |
| `show_specs`, `show_energy`, `show_power_graph`, `show_programs`, `show_technical` | `true` par défaut. |

Un éditeur visuel est fourni. Il permet aussi d'ajouter, de réordonner et de supprimer les pièces.

## Comportement des consignes

La PAC ne travaille qu'en degrés entiers, et les passerelles refusent les demi-degrés, les rafales de commandes et les requêtes qui combinent mode et consigne. La carte affiche donc les consignes et les températures extérieure et du ballon en degrés entiers, et n'envoie que des valeurs entières. Les températures des pièces passent au dixième dès que la passerelle les mesure ainsi (aldes_usb ≥ 0.5.1) ; toutes les pièces suivent alors le même format, pour rester alignées. Elle regroupe les clics ± et n'envoie la consigne qu'après 0,9 s sans nouveau clic. Le mode et la consigne partent dans deux appels séparés. Les refus sont signalés par la passerelle dans son entité « Last message » : configurez `last_message` pour les voir s'afficher. La passerelle aldes_usb écrit ces messages en anglais ; la carte les traduit en français quand Home Assistant est en français, et affiche tel quel un message qu'elle ne connaît pas (le texte d'origine reste visible au survol).

## Visuels

Les visuels du T.One AIR et du T.One AquaAIR sont des rendus officiels Aldes, détourés (sans le socle blanc) et intégrés au fichier de la carte : aucun accès réseau n'est nécessaire pour les afficher. Les sources retouchées sont dans `assets/`. Les photos des accessoires (thermostat sans fil, bouche motorisée, grille de reprise, commande centralisée) sont chargées depuis le CDN d'Aldes, `assets.aldes.fr`. Si une image ne se charge pas, une silhouette SVG la remplace.

Les caractéristiques techniques proviennent des fiches produit publiées sur aldes.fr (relevé de décembre 2026).

## Retours de test

Vous testez la carte sur votre T.One ? Ouvrez une issue avec le modèle [« Retour de test »](https://github.com/Aarklendoia/ha-tone-card/issues/new?template=retour-de-test.yml) : passerelle, versions, parties essayées, ce qui va et ce qui ne va pas. Les retours des utilisateurs TOUG sont particulièrement utiles pour la modification des programmes, qui n'a pas encore été essayée sur une vraie TOUG.

## Développement

```bash
npm run watch
python3 -m http.server 8765   # puis http://localhost:8765/dev/index.html (#dark, #open)
```

`dev/mock.js` simule les entités aldes_usb et TOUG. Il journalise aussi les appels de service sous les cartes.

Les messages de commit suivent [Conventional Commits](https://www.conventionalcommits.org/) : release-please en tire la version, le changelog et la release, à laquelle le workflow joint `tone-card.js`.
