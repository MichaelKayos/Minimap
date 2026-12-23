/**
 * Versionshistorie und erneute Prüfung im App-Rahmen (agent-driven-interactions/17, Q34): Liste der Fassungen,
 * Vergleich mit der gezeigten, Wiederherstellung als neuer Stand und die Markierung getragener Antworten. Status immer
 * als Wort.
 */
export const interactionVersions = {
  history: 'Versionshistorie',
  entry: (version: number) => `Version ${version}`,
  current: 'Aktuell',
  restoredFrom: (version: number) => `Wiederhergestellt aus Version ${version}`,
  compare: 'Vergleichen',
  diff: (version: number, current: number) => `Version ${version} zu Version ${current}`,
  unchanged: 'Keine Unterschiede',
  restore: 'Als neuen Stand öffnen',
  restored: (version: number) => `Als Version ${version} übernommen`,
  loading: 'Versionen werden geladen',
  close: 'Schließen',
  recheck: (count: number) => (count === 1 ? '1 Antwort erneut prüfen' : `${count} Antworten erneut prüfen`),
  recheckOne: 'Erneut prüfen',
  reviewed: 'Geprüft',
  /** Warum Vergleich oder Wiederherstellung nicht ging. */
  failed: {
    conflict: 'Neuere Version vorhanden',
    closed: 'Bereits beantwortet',
    unsupported: 'Für eigene Seiten nicht verfügbar',
    other: 'Nicht möglich'
  }
}

export type InteractionVersionsMessages = typeof interactionVersions
