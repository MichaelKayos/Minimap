/** Zustände, Randfälle und Hinweis des Panels „Prototyp“. */
import type { EdgeCase } from '@clickdummy/kit'
import type { Reason } from './daten'

/** Zustände, in denen ein Zugriff scheiterte, mit ihrem Grund. */
const reasons: Record<string, Reason> = {
  'grund-az': 'program-missing',
  'grund-erweiterung': 'extension-missing',
  'grund-anmeldung': 'signed-out',
  'grund-zugriff': 'not-found-or-denied',
  'grund-zeit': 'timeout',
  'grund-netz': 'unavailable',
  abgebrochen: 'cancelled',
  abgemeldet: 'signed-out',
  'zu-viele': 'too-many'
}
export const reasonOf = (state: string): Reason | undefined => reasons[state]

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  verbinden: 'Verbinden · nicht verbunden',
  'verbinden-frage': 'Verbinden · Bestätigung',
  'verbinden-prueft': 'Verbinden · Prüfung läuft',
  'verbinden-fremd': 'Verbinden · aus dem Repository, unbestätigt',
  'verbinden-geaendert': 'Verbinden · nach einem Pull geändert',
  'grund-az': 'Grund · az fehlt',
  'grund-erweiterung': 'Grund · az-Erweiterung fehlt',
  'grund-anmeldung': 'Grund · nicht angemeldet',
  'grund-zugriff': 'Grund · nicht gefunden oder kein Zugriff',
  'grund-zeit': 'Grund · Zeitüberschreitung',
  'grund-netz': 'Grund · nicht erreichbar',
  neu: 'Backlog · noch nicht abgerufen',
  bestaetigt: 'Backlog · Dateien da, hier nie abgerufen',
  laeuft: 'Backlog · Abruf läuft',
  backlog: 'Backlog · Liste',
  abgebrochen: 'Backlog · Abruf abgebrochen',
  abgemeldet: 'Backlog · Abruf ohne Anmeldung',
  'zu-viele': 'Backlog · zu viele Work Items',
  leer: 'Backlog · nichts offen',
  ueberschreiben: 'Backlog · von Hand geänderte Dateien',
  datei: 'Backlog · Datei eines Work Items',
  trennen: 'Backlog · Trennen',
  prs: 'PRs · Übersicht',
  pr: 'PR · Checks rot',
  'pr-bestanden': 'PR · Checks bestanden',
  'pr-veraltet': 'PR · Lauf veraltet',
  'pr-unbekannt': 'PR · Ergebnis unbekannt',
  'pr-ohne-diff': 'PR · Diff nicht verfügbar',
  'pr-mehrdeutig': 'PR · Zuordnung mehrdeutig',
  'pr-ungeladen': 'PR · Azure-Stand unbekannt'
}

export const edgeCases: Record<string, EdgeCase> = {
  'ohne-origin': { label: 'origin zeigt nicht auf Azure DevOps' },
  'lange-namen': { label: 'Sehr lange Namen' }
}

export const hint =
  'Verbinden → bestätigen → Abrufen (läuft kurz, lässt sich abbrechen) → Überschreiben oder Behalten → eine Zeile ' +
  'öffnet die Datei. In der Liste: Pfeiltasten, Pos1, Ende, Enter. „PRs · Übersicht“ führt in jeden Azure-PR.'
