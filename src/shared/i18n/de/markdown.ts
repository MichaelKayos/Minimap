import { callouts } from './callouts'
/** Texte im HTML aus dem Arbeits-Thread der Vorschau. */
export const markdown = {
  callouts,
  editBlock: 'Absatz bearbeiten',
  modeLabel: 'Markdown öffnen in',
  doubleClick: 'Absatz mit Doppelklick bearbeiten',
  modes: { read: 'Lesen', split: 'Geteilt', source: 'Quelltext' },
  issues: 'Ungeklärte Links',
  ambiguous: 'Mehrere Treffer. Ziel auswählen.',
  incomplete: 'Die Dateiliste ist unvollständig.',
  createTitle: 'Leere Markdown-Datei anlegen?',
  create: 'Datei anlegen',
  createFailed: 'Datei konnte nicht angelegt werden.',
  openHere: 'Im Feld öffnen',
  openBeside: 'Daneben öffnen',
  openBackground: 'Daneben im Hintergrund öffnen',
  limitedTarget: 'Das Sprungziel fehlt in der gekürzten Vorschau. Öffne die vollständige Datei im Standardprogramm.',
  missingLine: 'Zeile nicht gefunden.',
  missingHeading: 'Überschrift nicht gefunden.',
  missingTarget: 'Das Ziel fehlt oder liegt außerhalb der Umgebung.',
  /** Überschrift der Eigenschaften aus dem Kopf (Frontmatter). */
  properties: 'Eigenschaften',
  rawYaml: 'YAML-Quelltext',
  unsupportedYaml: 'Dieser YAML-Kopf lässt sich nicht als Eigenschaften anzeigen. Hier steht der Quelltext.',
  emptyDocument: 'Diese Datei ist leer.',
  emptyHint: 'Im Quelltext kannst du mit dem Schreiben beginnen.',
  readingStats: (words: number, minutes: number) =>
    `${words} ${words === 1 ? 'Wort' : 'Wörter'} · ${minutes} Min. Lesezeit`,
  empty: 'Leer',
  image: (name: string) => `Bild: ${name}`,
  embedded: 'eingebettet',
  imageProblem: {
    missing: 'Datei nicht gefunden',
    'not-a-file': 'Keine Datei',
    outside: 'Ziel außerhalb der Umgebung oder gesperrt',
    'too-large': 'Bild zu groß oder Grenze für Bilder erreicht',
    type: 'Bildtyp nicht unterstützt oder unpassend',
    failed: 'Bild nicht lesbar',
    external: 'Externes Bild wartet auf Freigabe',
    base: 'Kein eindeutiger Dateipfad'
  },
  diagramPosition: (line: number, column: number) =>
    column > 0 ? `Zeile ${line}, Spalte ${column} · ` : `Zeile ${line} · `,
  footnote: (number: number) => `Fußnote ${number}`,
  backToNote: (number: number) => `Zurück zum Verweis auf Fußnote ${number}`,
  formulaFailed: 'Die Formel ist nicht darstellbar. Hier steht der Quelltext.',
  diagramFailed: (error: string) => `Diagramm nicht darstellbar: ${error}`
}
