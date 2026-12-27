/**
 * Der Austausch einer Fassung mit dem Studio (agent-driven-interactions/20, Q46) als reine Entscheidungen:
 * was sich kopieren lässt, wohin die Kopie im Projekt kommt und welchen Inhalt ein Studio-Stand als neue
 * Interaktion bekommt.
 *
 * - Hin: Nur eine Custom-Seite hat HTML; ihr eingefrorener Stand wird nach `.minimap/studio/imports/<Prototyp>/`
 *   kopiert. Ein Kurztyp rendert als Vue-Baustein (Q89) und hat keines: `unsupported`.
 * - Zurück: Ein Studio-Stand wird eine neue Custom-Seite mit genau einer Frage (übernehmen oder verwerfen) aus dem
 *   Katalog; die Option wählt der Rahmen (`answer: 'frame'`), denn ein Prototyp spricht `minimap.select` nicht. Der Inhalt nennt weder Dateien (`files`) noch Netzaufrufe (`network`): Rechte und Prüfzugänge entstehen
 *   an der neuen Interaktion neu, nie aus der Kopie.
 */
import { readCustomPage, STUDIO_IMPORTS_FOLDER, type CustomPage } from './custom-page'
import type { Content } from './interaction'

/** Der Ordner der Kopien im Projekt, neben `prototypes/` (eingecheckt wie die übrige Ablage, Q16). */
export { STUDIO_IMPORTS_FOLDER }

/**
 * Warum der Austausch nicht ging:
 * - `unsupported`: Kurztyp ohne HTML, Dev-URL oder Prototyp ohne Quelle.
 * - `missing`: Kein eingefrorener Stand dieser Fassung, oder die Datei des Prototyps fehlt.
 * - `unauthorized`: Die Frage gehört nicht zum Fenster, oder die Session des Prototyps hat gerade keine Bindung.
 * - `gone`: Prototyp oder Fassung gibt es nicht mehr.
 * - `too-large`: Der Stand passt nicht in eine Seite.
 * - `check_failed`: Die Veröffentlichungsprüfung (Ticket 12) hat den Stand gesperrt.
 * - `no-environment`: Das Fenster zeigt keine Umgebung.
 * - `failed`: sonst; die Ursache steht nicht im Ergebnis.
 */
export const STUDIO_EXCHANGE_REASONS = [
  'unsupported',
  'missing',
  'unauthorized',
  'gone',
  'too-large',
  'check_failed',
  'no-environment',
  'failed'
] as const
export type StudioExchangeReason = (typeof STUDIO_EXCHANGE_REASONS)[number]

/** Die Seite einer Fassung, wenn sie sich ins Studio kopieren lässt; sonst `unsupported`. */
export function copyablePage(content: Content): CustomPage | { reason: 'unsupported' } {
  const page = readCustomPage(content)
  return 'reason' in page ? { reason: 'unsupported' } : page
}

/** Der Pfad einer kopierten Datei im Projekt, relativ zur Umgebung. */
export const importPathOf = (prototypeId: string, entry: string): string =>
  `${STUDIO_IMPORTS_FOLDER}/${prototypeId}/${entry}`

/** Die Worte der Frage aus dem Katalog; der Agent schreibt sie nicht. */
export interface OfferWords {
  question: string
  adopt: string
  discard: string
}

/** Der Ort eines Studio-Stands relativ zum Arbeitsordner der Session: Ordner und HTML-Datei des Einstiegs. */
interface SnapshotFile {
  folder: string
  entry: string
}

/** Die Optionen der Frage; ihre IDs sind fest, damit die Antwort ohne Text auskommt. */
const OFFER_OPTIONS = ['adopt', 'discard'] as const

/**
 * Der Inhalt der neuen Interaktion: Liegt die Datei in einem Ordner, den ein Paket nennen darf (keine Punktordner;
 * eine Kopie unter `STUDIO_IMPORTS_FOLDER` darf es, die Seite legt die App an), friert die Veröffentlichung diesen
 * Ordner ein; sonst geht die Seite allein als Inline-HTML (`html`, höchstens
 * 256 KB), etwa ein Clickdummy unter `.scratch/`. `undefined`, wenn beides nicht geht; ohne `html` nur das Paket.
 */
export function offerContentOf(
  snapshot: SnapshotFile,
  html: string | undefined,
  words: OfferWords
): Content | undefined {
  const question = {
    id: 'stand',
    text: words.question,
    options: [
      { id: OFFER_OPTIONS[0], label: words.adopt },
      { id: OFFER_OPTIONS[1], label: words.discard }
    ]
  }
  const packaged: Content = {
    type: 'custom',
    package: snapshot.folder,
    entry: snapshot.entry,
    question,
    answer: 'frame'
  }
  if (snapshot.folder !== '' && !('reason' in readCustomPage(packaged))) return packaged
  if (html === undefined) return undefined
  const inline: Content = { type: 'custom', html, question, answer: 'frame' }
  return 'reason' in readCustomPage(inline) ? undefined : inline
}
