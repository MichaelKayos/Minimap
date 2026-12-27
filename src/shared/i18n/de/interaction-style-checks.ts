/**
 * Prüfung und Übergabe der Stilauswahl im App-Rahmen (agent-driven-interactions/48): Zustände und Breiten der Probe,
 * Kontrast und Überlauf mit Umfang und Grenzen, Abweichungen von der Grundrichtung, bisherige Stände und die Übergabe
 * der Designregeln. Status immer als Wort.
 */
import type { StyleRuleWords } from '../../interactions/quick/style-rules'
import { interactionStyle } from './interaction-style'

/** Die Wörter des DESIGN.md-Entwurfs; nur Text, den die App selbst schreibt. */
const rules: StyleRuleWords = {
  heading: (subject) => `Designregeln: ${subject}`,
  direction: interactionStyle.direction,
  properties: interactionStyle.properties,
  values: interactionStyle.values,
  targets: interactionStyle.targets,
  locked: interactionStyle.lockedValue,
  colors: 'Farben',
  color: { ground: 'Grund', text: 'Text', accent: 'Akzent' },
  changes: (label) => `Abweichungen von ${label}`,
  change: (name, from, to, areas) => `${name}: ${from} → ${to} (${areas})`,
  unchanged: 'Keine Abweichungen',
  comment: (target) => `Kommentar zu ${target}`
}

export const interactionStyleChecks = {
  state: 'Zustand',
  states: { ready: 'Mit Daten', empty: 'Leer', loading: 'Lädt', error: 'Fehler', long: 'Langer Text' },
  width: 'Breite',
  widths: { wide: 'Breit', narrow: 'Schmal' },
  /** Die Beispieldaten in den Zuständen ohne Zahlen; in jeder Richtung dieselben. */
  sample: {
    empty: 'Noch keine Rückmeldungen',
    loading: 'Rückmeldungen werden geladen',
    error: 'Rückmeldungen nicht verfügbar',
    longTitle: 'Rückmeldungen zum Import für das internationale Pilotteam aus allen Standorten',
    longRow: 'Datumsformate in importierten Tabellen mit gemischten Regionaleinstellungen'
  },
  check: 'Prüfen',
  checked: 'Geprüft',
  contrast: 'Kontrast',
  pairs: { text: 'Text auf Grund', accent: 'Akzent auf Grund' },
  ratio: (ratio: number) => `${ratio.toFixed(2).replace('.', ',')} : 1`,
  passes: (min: number) => `mindestens ${String(min).replace('.', ',')}`,
  fails: (min: number) => `unter ${String(min).replace('.', ',')}`,
  notMeasured: 'Nicht gemessen',
  overflow: 'Überlauf',
  noOverflow: 'Kein Überlauf',
  overflowing: (count: number) => (count === 1 ? '1 Element breiter als die Fläche' : `${count} Elemente breiter`),
  measured: (width: number, count: number) => `${width} px · ${count} Elemente`,
  scope: 'Umfang',
  scopeValue: (state: string, width: string) => `2 Farbpaare · aktuelle Probe · ${state} · ${width}`,
  limits: 'Grenzen',
  limitsValue: 'ohne Fokusrahmen, Zoom, Bilder, große Schrift und fremde Oberflächen',
  changes: (label: string) => `Abweichungen von ${label}`,
  change: (name: string, from: string, to: string) => `${name}: ${from} → ${to}`,
  unchanged: 'Keine Abweichungen',
  areas: (names: readonly string[]) => `Betroffen: ${names.join(', ')}`,
  rounds: 'Stände',
  round: (n: number, label: string) => `Stand ${n} · ${label}`,
  restoredFrom: (n: number) => `aus Stand ${n}`,
  current: 'Aktuell',
  restore: 'Wiederherstellen',
  restoreName: (n: number) => `Stand ${n} wiederherstellen`,
  rules,
  rulesHeading: 'Designregeln',
  showRules: 'Designregeln ansehen',
  hideRules: 'Designregeln schließen',
  ruleTargets: { project: 'Projekt', studio: 'Studio' },
  review: 'Übergabe prüfen',
  loading: 'Änderung wird berechnet',
  diff: (path: string) => `Geplante Änderung an ${path}`,
  newFile: 'Neue Datei',
  newPrototype: 'Neuer Prototyp ohne Quelle',
  confirm: 'Übergeben',
  cancel: 'Abbrechen',
  done: 'Übergeben',
  unchangedFile: 'Bereits übergeben',
  changed: 'Datei geändert, Vorschau neu berechnet',
  failed: {
    unauthorized: 'Ziel außerhalb des Projekts',
    unsupported: 'Ziel ist kein Textdokument',
    unavailable: 'Ziel nicht erreichbar',
    conflict: 'Frage geändert',
    other: 'Übergabe nicht möglich'
  }
}

export type InteractionStyleCheckMessages = typeof interactionStyleChecks
