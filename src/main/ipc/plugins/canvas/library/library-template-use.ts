/**
 * Ein Board aus einer Vorlage anlegen (whiteboard-vorlagen/02, Entscheidungen 3, 4 und 8): eine
 * unabhängige Kopie des Layouts unter eigenem Namen im Ordner neuer Boards des Bereichs.
 *
 * Die Bezüge prüft die Erstellung am Ziel erneut (`templatePolicy` mit der Vorlage als Quelle und
 * dem neuen Board als Ziel): Was dort nicht erreichbar oder nicht zulässig ist, wird ein neutraler
 * Platzhalter. Die Vorschau rechnet dasselbe, schreibt aber nichts. Ergibt das Anlegen etwas anderes
 * als die Vorschau, die die Person sah (`hash`), legt es nichts an (`{ refused: 'changed' }`). Den Inhalt rechnet immer der
 * Hauptprozess; die Oberfläche schickt nur die ID der Vorlage.
 *
 * Die Kopie ist ein reines Layout: Auch an einer Arbeitsvorlage bleibt der Arbeitsablauf aus. Was
 * `carryReferences` nicht mitnimmt (Sessions, Aufträge, Regeln, Freigaben), kommt nicht an, und
 * es entstehen weder Rollen noch Tickets noch Sessions; es entsteht genau eine Datei. Den Ablauf
 * nimmt erst „Arbeitsablauf hinzufügen“ dazu (whiteboard-vorlagen/04).
 *
 * Fehlt die Vorlage (kein Eintrag, keine Datei, ein Pfad außerhalb des Ordners der Vorlagen), heißt
 * das Ergebnis `{ refused: 'gone' }`, und nichts ist geschrieben.
 */
import { createHash } from 'node:crypto'
import { childEntry, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import { CANVAS_EDIT_BYTES } from '../../../../../shared/canvas/model'
import { parseCanvas } from '../../../../../shared/canvas/parse'
import { serializeCanvas } from '../../../../../shared/canvas/serialize'
import type {
  WhiteboardFromTemplateResult,
  WhiteboardTemplate,
  WhiteboardTemplatePreview
} from '../../../../../shared/contract/whiteboard-library'
import { ENVIRONMENT_FILE } from '../../../../../shared/environment-file/model'
import { fileProblem, type FileReason, type Refused } from '../../../../../shared/file-problem'
import { newBoardPath } from '../../../../../shared/whiteboards/board-name'
import { carryReferences } from '../../../../../shared/whiteboards/references'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { createCanvasFile } from '../../../../whiteboards'
import type { boardEntries } from './board-entries'
import type { createIndexStore } from './index-store'
import { templateFile } from './library-templates'
import { templatePolicy } from './template-policy'

/** Ein Bereich: das Projekt einer Umgebung oder das Profil. */
type WhiteboardPlace = Parameters<ReturnType<typeof createIndexStore>['change']>[0]

interface TemplateUseParts {
  files: EnvironmentFiles
  rootOf(place: WhiteboardPlace): AbsolutePath
  /** Der Ordner neuer Boards, relativ zur Wurzel des Bereichs, oder warum er sich nicht lesen lässt. */
  boardFolder(place: WhiteboardPlace): Promise<EntryPath | Refused<FileReason>>
  /** Legt eine Datei an, wo noch keine liegt; der Ordner entsteht mit. */
  createIn(place: WhiteboardPlace, file: Parameters<typeof createCanvasFile>[2]): ReturnType<typeof createCanvasFile>
  /** Das eben angelegte Board ohne Reste eines gelöschten am selben Pfad (`board-entries.ts`). */
  begun: ReturnType<typeof boardEntries>['begun']
  /** Die Umgebung, aus der die Bezüge einer persönlichen Vorlage stammen; das neue Board übernimmt sie. */
  personalOrigin(path: string): Promise<string | undefined>
  /** Die Vorlagen im Index des Bereichs. */
  templatesOf(place: WhiteboardPlace): Promise<WhiteboardTemplate[]>
}

/** Welche Vorlage, und die Umgebung des Fensters für Dateibezüge auf einem persönlichen Board. */
interface TemplateChoice {
  id: string
  environment: AbsolutePath | undefined
}

const GONE = { refused: 'gone' } as const

const hashOf = (text: string): string => createHash('sha256').update(text).digest('hex')

/**
 * Ein Name für die Vorschau, solange der Name fehlt: Welche Dateien das Board erreicht, hängt nur vom
 * Ordner ab (dem Vault, in dem es liegt), nicht vom Namen.
 */
const PREVIEW_FILE = 'preview.canvas'

export function whiteboardTemplateUse(parts: TemplateUseParts) {
  const { files, rootOf, boardFolder, createIn, begun, personalOrigin, templatesOf } = parts

  /** Die Datei der Vorlage; `undefined`, wenn es sie im Index des Bereichs nicht gibt. */
  async function sourceOf(place: WhiteboardPlace, id: string): Promise<EntryPath | undefined> {
    const template = (await templatesOf(place)).find((entry) => entry.id === id)
    return template && templateFile(place, template.path)
  }

  /** Die Kopie der Vorlage für `target`: Text und die IDs der neutralen Platzhalter, oder warum nicht. */
  async function copyFor(
    place: WhiteboardPlace,
    choice: TemplateChoice,
    target: EntryPath
  ): Promise<WhiteboardTemplatePreview> {
    const source = await sourceOf(place, choice.id)
    if (source === undefined) return GONE
    const read = await files.readText(rootOf(place), source, { maxBytes: CANVAS_EDIT_BYTES })
    if (!('text' in read)) return read.reason === 'missing' ? GONE : fileProblem(read.reason, source)
    const parsed = parseCanvas(read.text)
    if (!parsed.ok) return fileProblem('not-text', source)
    const environment = place.scope === 'project' ? place.environment : choice.environment
    const policy = await templatePolicy(files, parsed.file.doc, { scope: place.scope, environment, source, target })
    const carried = carryReferences(parsed.file.doc, policy)
    const text = serializeCanvas({ ...parsed.file, doc: carried.doc })
    return { text, neutral: carried.neutral, hash: hashOf(text) }
  }

  /** Was das Board aus der Vorlage enthielte; schreibt nichts. */
  async function previewFromTemplate(
    place: WhiteboardPlace,
    choice: TemplateChoice
  ): Promise<WhiteboardTemplatePreview> {
    const folder = await boardFolder(place)
    if (typeof folder === 'object') return fileProblem(folder.reason, ENVIRONMENT_FILE)
    return copyFor(place, choice, childEntry(folder, PREVIEW_FILE))
  }

  /** Legt das Board `name` als Kopie der Vorlage an, wie die Vorschau `hash` sie zeigte; überschreibt nie ein vorhandenes. */
  async function createFromTemplate(
    place: WhiteboardPlace,
    name: string,
    choice: TemplateChoice & { hash: string }
  ): Promise<WhiteboardFromTemplateResult> {
    const folder = await boardFolder(place)
    if (typeof folder === 'object') return fileProblem(folder.reason, ENVIRONMENT_FILE)
    const entry = newBoardPath(folder, name)
    if (entry === undefined) return fileProblem('outside', name)
    // Alles ist gelesen und geprüft, bevor etwas geschrieben wird.
    const copy = await copyFor(place, choice, entry)
    if (!('text' in copy)) return copy
    if (copy.hash !== choice.hash) return { refused: 'changed' }
    const source = place.scope === 'personal' ? await sourceOf(place, choice.id) : undefined
    const origin = source && (await personalOrigin(source))
    const made = await createIn(place, { folder, names: [name.trim()], text: copy.text })
    if ('reason' in made) return fileProblem(made.reason, entry)
    return { board: await begun(place, entry, origin) }
  }

  return { previewFromTemplate, createFromTemplate }
}
