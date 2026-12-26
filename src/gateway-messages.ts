/**
 * Traduction des messages de la passerelle aldes_usb (entité « Last message »).
 *
 * Le firmware publie ses messages en anglais, sous la forme « <sujet>: <état> »
 * (« Air mode: Change confirmed. ») ou d'une phrase seule (« Connected. Ready. »).
 * Le sujet et l'état sont traduits séparément. Un message inconnu, par exemple
 * après une mise à jour du firmware, reste affiché tel quel.
 * Relevé sur guix77/esphome-aldes-usb-gateway (components/aldes_usb), versions 0.7 à 0.8.1.
 */

const SUBJECTS_FR: Record<string, string> = {
  "Air mode": "Mode air",
  "Hot water mode": "Eau chaude",
  Vacation: "Vacances",
  Request: "Demande",
  "Connection check": "Test de connexion",
  "Diagnostic request": "Demande de diagnostic",
};

const MESSAGES_FR: Record<string, string> = {
  // Commandes
  "Request accepted. Waiting for delivery.": "Demande acceptée. En attente d'envoi.",
  "Sent. Waiting for confirmation.": "Envoyé. En attente de confirmation.",
  "Requested. Waiting for confirmation.": "Demandé. En attente de confirmation.",
  "Change confirmed.": "Modification confirmée.",
  "Sent but not confirmed. Check settings before retrying.": "Envoyé mais non confirmé. Vérifiez les réglages avant de réessayer.",
  "Requested but not confirmed. Check settings before retrying.": "Demandé mais non confirmé. Vérifiez les réglages avant de réessayer.",
  "Transmission uncertain. Check settings and restart the gateway.": "Envoi incertain. Vérifiez les réglages et redémarrez la passerelle.",
  "Delivery uncertain. Check settings before retrying.": "Envoi incertain. Vérifiez les réglages avant de réessayer.",
  "Already at this setting. No change needed.": "Réglage déjà en place. Aucun changement nécessaire.",
  "This setting is already in progress.": "Ce réglage est déjà en cours.",
  "Expired. Not sent within 90 seconds.": "Expiré. Non envoyé dans les 90 secondes.",
  "Queued for up to 90 seconds; latest waiting setting replaces earlier ones.":
    "En attente jusqu'à 90 s ; le dernier réglage demandé remplace les précédents.",
  "Temperature could not be saved. Check gateway storage.": "Température non enregistrée. Vérifiez le stockage de la passerelle.",
  "Not sent. Another operation is in progress; try again.": "Non envoyé. Une autre opération est en cours ; réessayez.",
  "Not sent. Storage error; check the gateway.": "Non envoyé. Erreur de stockage ; vérifiez la passerelle.",
  "Not sent. Transmission uncertain; restart the gateway.": "Non envoyé. Envoi précédent incertain ; redémarrez la passerelle.",
  "Not sent. Check the connection and try again.": "Non envoyé. Vérifiez la connexion et réessayez.",
  "Not sent. Waiting for current system data; try again.": "Non envoyé. Données du système en attente ; réessayez.",
  "Not sent. Choose a valid temperature.": "Non envoyé. Choisissez une température valide.",
  "Not sent. Select a valid mode.": "Non envoyé. Choisissez un mode valide.",
  "Not sent. This mode is not available.": "Non envoyé. Ce mode n'est pas disponible.",
  "Not sent. This setting is not supported.": "Non envoyé. Ce réglage n'est pas pris en charge.",
  "Not sent. This thermostat is not configured.": "Non envoyé. Ce thermostat n'est pas configuré.",
  "Not sent. Current zone or air mode is unknown.": "Non envoyé. Zone ou mode air actuel inconnu.",
  "Not sent. Change Off mode and temperature separately.": "Non envoyé. Changez le mode Arrêt et la température séparément.",
  "Not sent. Use Global air mode to select heating or cooling.": "Non envoyé. Choisissez chauffage ou clim avec le mode global.",
  "Not sent. No saved temperature; provide a target temperature in Home Assistant.":
    "Non envoyé. Aucune température enregistrée ; indiquez une consigne dans Home Assistant.",
  "Not sent. Saved temperature is outside current limits.": "Non envoyé. La température enregistrée sort des limites actuelles.",
  "Not sent. Check both dates, future departure and connection.":
    "Non envoyé. Vérifiez les deux dates, un départ dans le futur et la connexion.",
  "Not sent. Wait and try again.": "Non envoyé. Patientez puis réessayez.",
  "Cancelled. Gateway is shutting down.": "Annulé. La passerelle s'arrête.",
  "Cancelled. Incomplete PAC data; recovery required.": "Annulé. Données de la PAC incomplètes ; reprise nécessaire.",
  "Cancelled. Invalid PAC data; recovery required.": "Annulé. Données de la PAC invalides ; reprise nécessaire.",
  "Cancelled. Normal operation is unavailable; try again when ready.":
    "Annulé. Fonctionnement normal indisponible ; réessayez une fois rétabli.",
  "Cancelled. PAC setting or air mode changed externally.": "Annulé. Réglage de la PAC ou mode air modifié ailleurs.",
  "Cancelled. Previous delivery or application is uncertain; check settings.":
    "Annulé. L'envoi ou l'application précédente est incertain ; vérifiez les réglages.",
  "Cancelled. USB connection changed.": "Annulé. Connexion USB modifiée.",
  "Cancelled. USB connection interrupted.": "Annulé. Connexion USB interrompue.",
  "Cancelled. USB connection reset.": "Annulé. Connexion USB réinitialisée.",
  "Cancelled. USB receive continuity lost.": "Annulé. Continuité de réception USB perdue.",
  "Cancelled. USB submission failed.": "Annulé. Échec de l'envoi USB.",
  "Cancelled. Connection changed.": "Annulé. Connexion modifiée.",
  "Cancelled. Connection interrupted.": "Annulé. Connexion interrompue.",
  "Cancelled. TX request refused.": "Annulé. Demande d'envoi refusée.",
  "Another operation is in progress.": "Une autre opération est en cours.",
  "Another operation is in progress. Try again.": "Une autre opération est en cours. Réessayez.",
  "Invalid or ambiguous local date.": "Date locale invalide ou ambiguë.",
  "Vacation dates prepared. Press Program vacation to send both dates.":
    "Dates de vacances prêtes. Appuyez sur « Program vacation » pour envoyer les deux dates.",

  // Connexion
  "Starting. Waiting for connection.": "Démarrage. En attente de connexion.",
  "Connected. Ready.": "Connectée. Prête.",
  "Connection failed. Check the gateway and cable.": "Échec de connexion. Vérifiez la passerelle et le câble.",
  "Connection interrupted. Check the gateway and cable.": "Connexion interrompue. Vérifiez la passerelle et le câble.",
  "Connection lost. Check the gateway and cable.": "Connexion perdue. Vérifiez la passerelle et le câble.",
  "Connection problem. Waiting for recovery checks.": "Problème de connexion. Vérifications de reprise en attente.",
  "Connection restarted. Waiting for recovery checks.": "Connexion redémarrée. Vérifications de reprise en attente.",
  "Connection restored. Ready to try again.": "Connexion rétablie. Prête pour un nouvel essai.",
  "Connection restored. Waiting for confirmation.": "Connexion rétablie. En attente de confirmation.",
  "Connection recovering. Waiting for normal operation.": "Reprise de la connexion. En attente du fonctionnement normal.",
  "Connection recovery paused. It will retry automatically later.": "Reprise de la connexion en pause. Nouvel essai automatique plus tard.",
  "Transmission uncertain. Check settings and restart the gateway before sending again.":
    "Envoi incertain. Vérifiez les réglages et redémarrez la passerelle avant tout nouvel envoi.",
  "Connection check requested.": "Test de connexion demandé.",
  "Diagnostic request accepted.": "Demande de diagnostic acceptée.",
  "Storage error. Writes are disabled; check the gateway.": "Erreur de stockage. Écritures désactivées ; vérifiez la passerelle.",
  "USB transfer aborted; delivery unknown; no replay. USB restart in 30 s":
    "Transfert USB interrompu ; envoi incertain, pas de nouvel envoi. Redémarrage USB dans 30 s",

  // Acquisition et surveillance technique
  "Acquisition queued. Waiting for report 0x21 to stabilize.": "Acquisition en attente. Stabilisation du rapport 0x21 attendue.",
  "Acquisition started. User commands temporarily unavailable.": "Acquisition démarrée. Commandes momentanément indisponibles.",
  "Acquisition complete. Normal operation restored.": "Acquisition terminée. Fonctionnement normal rétabli.",
  "Partial acquisition. Normal operation restored; requested report not received.":
    "Acquisition partielle. Fonctionnement normal rétabli ; rapport demandé non reçu.",
  "Queued acquisition cancelled. Normal operation active.": "Acquisition en attente annulée. Fonctionnement normal.",
  "Normal operation active.": "Fonctionnement normal.",
  "Normal operation restored. Acquisition stopped.": "Fonctionnement normal rétabli. Acquisition arrêtée.",
  "Normal operation restored. Acquisition remains stopped.": "Fonctionnement normal rétabli. L'acquisition reste arrêtée.",
  "Return to normal operation requested.": "Retour au fonctionnement normal demandé.",
  "Returning to normal operation.": "Retour au fonctionnement normal.",
  "Return transaction in progress. Waiting for confirmation.": "Retour en cours. En attente de confirmation.",
  "Return journal error. Automatic acquisition suspended.": "Erreur du journal de retour. Acquisition automatique suspendue.",
  "Requested report received. Returning to normal operation.": "Rapport demandé reçu. Retour au fonctionnement normal.",
  "Requested report not received. Retrying after normal operation stabilized.":
    "Rapport demandé non reçu. Nouvel essai une fois le fonctionnement normal stabilisé.",
  "Requested report not received. Retrying technical monitoring.": "Rapport demandé non reçu. Nouvel essai de surveillance technique.",
  "Technical monitoring active. Use Report: Switch to normal monitoring (0x21) to exit.":
    "Surveillance technique active. Pour en sortir, utilisez « Report: Switch to normal monitoring (0x21) ».",
  "Temporary K1 confirmed. Waiting for 60 seconds of stability before restoration.":
    "K1 temporaire confirmé. 60 s de stabilité attendues avant la restauration.",
  "K1 restoration needs attention: mode changed.": "Restauration de K1 à vérifier : le mode a changé.",
  "K1 restoration not confirmed. Check K1; no automatic replay.":
    "Restauration de K1 non confirmée. Vérifiez K1 ; pas de nouvel envoi automatique.",
  "K1 restoration unresolved. Waiting for fresh report 0x21; check K1.":
    "Restauration de K1 non résolue. En attente d'un nouveau rapport 0x21 ; vérifiez K1.",
  "K1 reverted to the temporary setpoint after restoration. Check the thermostat or PAC interface; no automatic rewrite.":
    "K1 est revenu à la consigne temporaire après la restauration. Vérifiez le thermostat ou l'interface de la PAC ; pas de réécriture automatique.",
};

/** Motifs insérés dans « Acquisition not started », « Acquisition suspended » et « Restoration refused ». */
const REASONS_FR: Record<string, string> = {
  "gateway is shutting down": "la passerelle s'arrête",
  "user settings are waiting": "des réglages sont en attente d'envoi",
  "another operation is in progress": "une autre opération est en cours",
  "persistent storage is unavailable": "stockage de la passerelle indisponible",
  "transmissions halted; restart required": "envois arrêtés ; redémarrage nécessaire",
  "Transport is not connected": "liaison non connectée",
  "TX buffers pending": "envoi en cours",
  "stream bytes are awaiting processing": "données reçues en cours de traitement",
  "PAC report 0x21 is not ready or stabilized": "rapport 0x21 de la PAC pas encore prêt ou stabilisé",
  "no recent valid PAC report for the control request": "aucun rapport valide récent de la PAC",
  "connection changed; waiting for synchronization": "connexion modifiée ; synchronisation en attente",
  "control request could not be submitted; check connection and retry": "demande non transmise ; vérifiez la connexion et réessayez",
  "K1 is not configured": "K1 n'est pas configuré",
  "K1 is off or has no active setpoint": "K1 est arrêté ou sans consigne active",
  "K1 setpoint is not in 1 degree steps": "la consigne de K1 n'est pas un nombre entier de degrés",
  "PAC air mode is off or unknown": "mode air de la PAC arrêté ou inconnu",
  "effective temperature limits are invalid": "limites de température invalides",
  "K1 setpoint is outside the effective temperature limits": "la consigne de K1 sort des limites de température",
  "no 1 degree K1 variation fits the effective temperature limits": "aucune variation de 1 °C de K1 ne respecte les limites de température",
  "technical acquisition incomplete": "acquisition technique incomplète",
  "technical report stale or transport unavailable": "rapport technique périmé ou liaison indisponible",
  "technical monitoring interrupted by another report": "surveillance technique interrompue par un autre rapport",
  "fresh K1 or admissible variation unavailable": "valeur récente de K1 ou variation admissible indisponible",
  "return admission refused": "retour refusé",
  "persistent storage unavailable": "stockage de la passerelle indisponible",
  "settings transaction pending": "réglage en cours d'envoi",
  "connection unavailable": "connexion indisponible",
  "target outside effective temperature limits": "consigne hors des limites de température",
  "return journal commit failed": "échec d'écriture du journal de retour",
  "Connection changed during restore journal commit": "connexion modifiée pendant l'écriture du journal de restauration",
  "restore session admission refused": "restauration refusée par la session",
  "Connection changed during nudge journal commit": "connexion modifiée pendant l'écriture du journal de variation",
  "fresh report 0x24 K1 evidence changed during commit": "valeur de K1 (rapport 0x24) modifiée pendant l'écriture",
  "nudge session admission refused": "variation refusée par la session",
  "TX request refused": "demande d'envoi refusée",
  "stream bytes pending": "données reçues en attente de traitement",
  "stream bytes arrived during journal commit": "données reçues pendant l'écriture du journal",
  none: "cause non précisée",
};

/** Traduit le motif d'un refus ; un motif inconnu laisse tout le message en anglais. */
const withReason = (reason: string, fn: (fr: string) => string): string | undefined =>
  reason in REASONS_FR ? fn(REASONS_FR[reason]) : undefined;

/** Messages à valeur variable. */
const PATTERNS_FR: [RegExp, (m: RegExpMatchArray) => string | undefined][] = [
  [/^Acquisition not started: (.+)\.$/, (m) => withReason(m[1], (r) => `Acquisition non démarrée : ${r}.`)],
  [
    /^Acquisition suspended: (.+)\. Check active report and K1\.$/,
    (m) => withReason(m[1], (r) => `Acquisition suspendue : ${r}. Vérifiez le rapport actif et K1.`),
  ],
  [/^Restoration refused: (.+)$/, (m) => withReason(m[1], (r) => `Restauration de K1 refusée : ${r}.`)],
  [/^Connection recovering: (\d+) of 3 checks complete\.$/, (m) => `Reprise de la connexion : ${m[1]} vérification${m[1] === "1" ? "" : "s"} sur 3.`],
  [
    /^(-?\d+(?:\.\d+)?) C queued for up to 90 seconds; latest waiting setting replaces earlier ones\.$/,
    (m) => `${Math.round(Number(m[1]))} °C en attente jusqu'à 90 s ; le dernier réglage demandé remplace les précédents.`,
  ],
];

const subjectFr = (subject: string): string | undefined =>
  SUBJECTS_FR[subject] ?? (/^Thermostat K\d$/.test(subject) ? subject : undefined);

const sentenceFr = (text: string): string | undefined => {
  if (text in MESSAGES_FR) return MESSAGES_FR[text];
  for (const [re, fn] of PATTERNS_FR) {
    const m = text.match(re);
    if (m) return fn(m);
  }
  return undefined;
};

/** Traduit un message de la passerelle dans la langue de l'utilisateur, sinon le renvoie tel quel. */
export function gatewayMessage(message: string, language?: string): string {
  if (!language?.startsWith("fr")) return message;
  const whole = sentenceFr(message);
  if (whole) return whole;
  const m = message.match(/^([^:]+): (.+)$/);
  if (!m) return message;
  const subject = subjectFr(m[1]);
  const text = sentenceFr(m[2]);
  return subject && text ? `${subject} : ${text}` : message;
}
