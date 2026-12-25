/**
 * Was ein Import im Basisordner schon vorfindet (Spec anforderungen-importieren,
 * Entscheidungen 1 und 7): vorhandene Ordner, Epics, die Quellpfade früherer
 * Importe aus `imported_from` und wo sie liegen. Rein; gelesen wird im
 * Hauptprozess (`src/main/workflow/requirements-import.ts`).
 */
import type { WorkflowEpic } from '../model'
import { featureInfo, frontmatterField, normalize, scalar, splitMarkdown } from '../markdown'
import type { ImportExisting, ImportedPlace } from './plan-model'
import { importPath } from './source'

/** Das Feld, das einen Import kennzeichnet: der Pfad der Quelldatei relativ zur Quelle. */
export const IMPORTED_FROM = 'imported_from'

/** Was im Basisordner steht, so wie der Hauptprozess es liest. */
export interface ExistingBoard {
  /** Die Namen im Basisordner (Ordner und Dateien). */
  names: readonly string[]
  /** `spec.md` je Feature-Ordner. */
  specs: readonly { folder: string; text: string }[]
  tickets: readonly { feature: string; number: string; markdown: string; path?: string }[]
  epics: readonly Pick<WorkflowEpic, 'id' | 'title'>[]
}

/** Das Feld mit der Kennung der Quelldatei (`fields.sourceId`). */
export const SOURCE_ID = 'source_id'

/** Ein Feld der Frontmatter als Text, leer ohne. */
function headField(markdown: string, key: string): string {
  const value = frontmatterField(splitMarkdown(normalize(markdown)).frontmatter, key)
  return typeof value === 'string' ? scalar(value).trim() : ''
}

/** Der Wert von `imported_from`, leer ohne. */
export function importedFrom(markdown: string): string {
  const value = headField(markdown, IMPORTED_FROM)
  return value ? importPath(value) : ''
}

/**
 * Der Ordner des Features „Ohne Feature“, erkannt am Marker `imported_bucket: "without-feature"` in `spec.md`, nicht
 * am Titel: So findet er sich in jeder Sprache der App wieder und nimmt weitere Tickets auf.
 */
export const withoutFeatureFolder = (specs: ExistingBoard['specs']): string | undefined =>
  specs.find(({ folder, text }) => featureInfo(folder, text).withoutFeature)?.folder

/** Der Stand für `planImport`. */
export function importExisting(board: ExistingBoard): ImportExisting {
  const places: Record<string, ImportedPlace> = {}
  const sourceIds = { feature: {} as Record<string, ImportedPlace>, ticket: {} as Record<string, ImportedPlace> }
  const lastNumbers: Record<string, number> = {}
  for (const { folder, text } of board.specs) {
    const path = importedFrom(text)
    if (!path) continue
    places[path] = { folder }
    const id = headField(text, SOURCE_ID)
    if (id) sourceIds.feature[id] = { folder }
  }
  for (const { feature, number, markdown, path: file } of board.tickets) {
    lastNumbers[feature] = Math.max(lastNumbers[feature] ?? 0, Number(number))
    const path = importedFrom(markdown)
    if (!path) continue
    const place = { folder: feature, number, ...(file ? { file: file.split('/').at(-1) } : {}) }
    places[path] = place
    const id = headField(markdown, SOURCE_ID)
    if (id) sourceIds.ticket[id] = place
  }
  return {
    featureFolders: board.names,
    epics: board.epics,
    importedFrom: Object.keys(places),
    places,
    sourceIds,
    lastNumbers,
    withoutFeatureFolder: withoutFeatureFolder(board.specs)
  }
}
