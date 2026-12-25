import type { INTERACTION_REASONS } from '../../interactions/reasons'

/** `invalid_input` heißt in der Agenten-API `invalid-input` und hat sein Wort im Kern. */
type OwnReason = Exclude<(typeof INTERACTION_REASONS)[number], 'invalid_input'>

/** Je Grund der Operationen der Interaktionsseiten ein Wort (agenten-zugriff/26), für CLI und Einstellungen › MCP-Server. */
export const interactionReasons: Readonly<Record<OwnReason, string>> = {
  unsupported: 'nicht unterstützt',
  unauthorized: 'nicht freigegeben',
  unavailable: 'nicht verfügbar',
  conflict: 'Konflikt',
  expired: 'abgelaufen',
  closed: 'geschlossen',
  limit_exceeded: 'Grenze überschritten',
  check_failed: 'Prüfung gescheitert'
}
