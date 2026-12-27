/**
 * Vorlagen eines Speicherbereichs verwalten (whiteboard-vorlagen/01, Entscheidungen 1 bis 3 und 8):
 * ein Board als Vorlage sichern, umbenennen, entfernen.
 *
 * Sichern schreibt direkt das Layout als eigene Datei in den Ordner der Vorlagen des Bereichs
 * (`TEMPLATE_FOLDER`) und trägt sie in den Index ein. Die Vorlage ist eine unabhängige Kopie:
 * Ändern der Vorlage berührt weder die Quelle noch bestehende Boards. Zulässige Bezüge bleiben,
 * die anderen werden neutrale Platzhalter (`shared/whiteboards/references.ts`), die Vorschau zeigt
 * sie vorher nach derselben Regel; persönliche
 * Ausgaben, Freigaben, Regeln und Sessions gehen nicht mit. Im Projekt teilt Git Datei und
 * Indexeintrag; persönlich bleibt beides im Profil.
 *
 * Umbenennen ändert nur den Namen im Index. Entfernen trägt zuerst aus dem Index aus und löscht
 * dann die Datei, aber nur im Ordner der Vorlagen, nie ein Board.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import { CANVAS_EDIT_BYTES } from '../../../../../shared/canvas/model'
import { parseCanvas } from '../../../../../shared/canvas/parse'
import { serializeCanvas } from '../../../../../shared/canvas/serialize'
import type {
  WhiteboardGroupResult,
  WhiteboardTransferPreviewResult
} from '../../../../../shared/contract/whiteboard-library'
import { fileProblem } from '../../../../../shared/file-problem'
import { canvasEntry, countedName } from '../../../../../shared/whiteboard/file-name'
import { carryReferences } from '../../../../../shared/whiteboards/references'
import { inTemplateFolder, newTemplatePath, TEMPLATE_FOLDER } from '../../../../../shared/whiteboards/template-path'
import { replacedReferences } from '../../../../../shared/whiteboards/transfer'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { createCanvasFile } from '../../../../whiteboards'
import { readIndex } from './index-file'
import type { createIndexStore, IndexWrite } from './index-store'
import { withNewTemplate, withoutTemplate, withTemplateName } from './index-templates'
import { templatePolicy } from './template-policy'

type IndexStore = ReturnType<typeof createIndexStore>
/** Ein Bereich: das Projekt einer Umgebung oder das Profil. */
type WhiteboardPlace = Parameters<IndexStore['change']>[0]

interface TemplateParts {
  files: EnvironmentFiles
  store: IndexStore
  rootOf(place: WhiteboardPlace): AbsolutePath
  /** Legt eine Datei an, wo noch keine liegt; der Ordner entsteht mit. */
  createIn(place: WhiteboardPlace, file: Parameters<typeof createCanvasFile>[2]): ReturnType<typeof createCanvasFile>
  newId(): string
  /** Die Umgebung, aus der die Bezüge eines persönlichen Boards stammen. */
  personalOrigin(path: string): Promise<string | undefined>
}

/** Woraus eine Vorlage entsteht: das Board und die Umgebung des Fensters für Dateibezüge. */
interface TemplateSource {
  source: EntryPath
  environment: AbsolutePath | undefined
}

/**
 * Ein Name für die Vorschau, solange der Name offen ist: Welche Dateien die Vorlage erreicht, hängt
 * nur vom Ordner der Vorlagen ab.
 */
const PREVIEW_FILE = 'preview.canvas'

/**
 * Die Datei einer Vorlage, nur direkt im Ordner der Vorlagen und als `.canvas`: Ein Eintrag, der
 * auf ein Board oder anderswohin zeigt, löscht nichts.
 */
export function templateFile(place: WhiteboardPlace, path: string): EntryPath | undefined {
  if (!canvasEntry(path) || !inTemplateFolder(place.scope, path)) return undefined
  const name = path.slice(TEMPLATE_FOLDER[place.scope].length + 1)
  return name.includes('/') ? undefined : childEntry(TEMPLATE_FOLDER[place.scope], name)
}

/** So viele Dateinamen probiert das Sichern, bevor es aufgibt. */
const MAX_FILE_TRIES = 20

const withId = (written: IndexWrite, id: string): WhiteboardGroupResult =>
  'ok' in written ? { ok: true, id } : written

export function whiteboardTemplates({ files, store, rootOf, createIn, newId, personalOrigin }: TemplateParts) {
  /** Das Layout des Boards für die Vorlage unter `target` mit dem gelesenen Stand und den ersetzten Bezügen, oder warum nicht. */
  async function layoutOf(place: WhiteboardPlace, input: TemplateSource, target: EntryPath) {
    if (!canvasEntry(input.source) || inTemplateFolder(place.scope, input.source))
      return fileProblem('outside', input.source)
    const read = await files.readText(rootOf(place), input.source, { maxBytes: CANVAS_EDIT_BYTES })
    if (!('text' in read)) return fileProblem(read.reason, input.source)
    const parsed = parseCanvas(read.text)
    if (!parsed.ok) return fileProblem('not-text', input.source)
    const environment = place.scope === 'project' ? place.environment : input.environment
    const policy = await templatePolicy(files, parsed.file.doc, {
      scope: place.scope,
      environment,
      source: input.source,
      target
    })
    const { doc, neutral } = carryReferences(parsed.file.doc, policy)
    return {
      text: serializeCanvas({ ...parsed.file, doc }),
      hash: read.version,
      replaced: replacedReferences(parsed.file.doc, neutral)
    }
  }

  /** Was die Vorlage enthielte; schreibt nichts. */
  async function previewTemplate(
    place: WhiteboardPlace,
    input: TemplateSource
  ): Promise<WhiteboardTransferPreviewResult> {
    const layout = await layoutOf(place, input, childEntry(TEMPLATE_FOLDER[place.scope], PREVIEW_FILE))
    return 'reason' in layout ? { reason: layout.reason } : { ok: true, ...layout }
  }

  async function saveTemplate(
    place: WhiteboardPlace,
    input: TemplateSource & { name: string }
  ): Promise<WhiteboardGroupResult> {
    if (!input.name.trim()) return { refused: 'empty' }
    const first = newTemplatePath(place.scope, input.name)
    if (first === undefined) return fileProblem('outside', input.name)
    const layout = await layoutOf(place, input, first)
    if ('reason' in layout) return layout
    // Nach einem Umbenennen trägt eine Datei noch den alten Namen: Dann heißt die neue „Name 2“, „Name 3“ …
    const names = Array.from({ length: MAX_FILE_TRIES }, (_, at) => countedName(input.name.trim(), at + 1))
    const made = await createIn(place, { folder: TEMPLATE_FOLDER[place.scope], names, text: layout.text })
    if ('reason' in made) return fileProblem(made.reason, first)
    const target = made.entry
    const id = newId()
    // Die Bezüge einer persönlichen Vorlage stammen, woher die ihres Boards stammen.
    const origin = place.scope === 'personal' ? await personalOrigin(input.source) : undefined
    const template = { id, name: input.name, path: target, origin }
    const indexed = await store.change(place, (raw) => withNewTemplate(raw, template), '')
    // Ohne Eintrag bliebe die Datei verwaist: Sie geht wieder, der Grund des Index zählt.
    if (!('ok' in indexed)) await files.remove(rootOf(place), target)
    return withId(indexed, id)
  }

  async function renameTemplate(place: WhiteboardPlace, id: string, name: string): Promise<WhiteboardGroupResult> {
    return withId(await store.change(place, (raw) => withTemplateName(raw, id, name), ''), id)
  }

  async function removeTemplate(place: WhiteboardPlace, id: string): Promise<WhiteboardGroupResult> {
    let path: string | undefined
    const written = await store.change(
      place,
      (raw) => {
        path = readIndex(raw).templates.find((template) => template.id === id)?.path
        return withoutTemplate(raw, id)
      },
      ''
    )
    if (!('ok' in written)) return written
    const file = path === undefined ? undefined : templateFile(place, path)
    if (file === undefined) return { ok: true, id }
    const removed = await files.remove(rootOf(place), file)
    return removed === 'removed' || removed.reason === 'missing' ? { ok: true, id } : fileProblem(removed.reason, file)
  }

  return { previewTemplate, saveTemplate, renameTemplate, removeTemplate }
}
