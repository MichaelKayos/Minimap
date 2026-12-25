/**
 * Ein Board in den anderen Speicherbereich kopieren oder verschieben (whiteboards/07, Spec
 * Entscheidungen 7, 8, 15 und 16).
 *
 * Die Vorschau liest die Quelle und rechnet ihre Bezüge auf das Ziel um (`transfer-policy.ts`,
 * `carryReferences`), ohne zu schreiben. Die Übertragung prüft danach in dieser Reihenfolge:
 *
 * 1. Die Quelle hat noch den Stand der Vorschau, sonst `changed` (Änderung von außen).
 * 2. Das Ziel entsteht nur, wo noch nichts liegt (`exists`); nichts wird überschrieben.
 * 3. Das Ziel wird zurückgelesen und verglichen; erst dann gilt es als geschrieben.
 * 4. Gruppe und Index des Ziels: ein alter Eintrag unter demselben Pfad fällt weg, die gewählte
 *    Gruppe kommt dazu. Gibt es die Gruppe nicht mehr (`gone`), geht das eigene Ziel wieder.
 * 5. Nur beim Verschieben: die Quelle löschen, wenn sie noch den gelesenen Stand hat. Erst danach
 *    fallen ihr Indexeintrag und ihre Anheftungen weg. Scheitert das Löschen, bleiben beide Stände
 *    in ihrem Bereich (`remove-failed`).
 *
 * Relative Bezüge eines persönlichen Boards gelten nur im Projekt, aus dem sie stammen: Der persönliche
 * Index merkt sich diese Umgebung (`origin`). In einem anderen Projekt oder ohne bekannte Herkunft
 * würde derselbe Pfad eine fremde Datei meinen; er wird ein Platzhalter.
 *
 * Das Ziel beginnt in jeder Ansicht ohne Pin. Eine Kopie lässt die Quelle samt Priorisierung, wie
 * sie ist. Referenzierte Dateien werden nie mitkopiert, nur ihre Bezüge umgerechnet.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import { CANVAS_EDIT_BYTES } from '../../../../../shared/canvas/model'
import { parseCanvas } from '../../../../../shared/canvas/parse'
import { serializeCanvas } from '../../../../../shared/canvas/serialize'
import type {
  WhiteboardTransferPreviewResult,
  WhiteboardTransferResult,
  WhiteboardTransferSource
} from '../../../../../shared/contract/whiteboard-library'
import type { FileReason, Refused } from '../../../../../shared/file-problem'
import { canvasEntry, whiteboardNameOf } from '../../../../../shared/whiteboard/file-name'
import { newBoardPath } from '../../../../../shared/whiteboards/board-name'
import { carryReferences } from '../../../../../shared/whiteboards/references'
import { replacedReferences } from '../../../../../shared/whiteboards/transfer'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import type { createCanvasFile } from '../../../../whiteboards'
import type { boardEntries } from './board-entries'
import type { createIndexStore } from './index-store'
import { transferPolicy } from './transfer-policy'

/** Ein Bereich: das Projekt einer Umgebung oder das Profil. */
type Place = Parameters<ReturnType<typeof createIndexStore>['change']>[0]

interface TransferParts {
  files: EnvironmentFiles
  /** Indexeinträge und Ansichten der Boards beider Bereiche. */
  entries: ReturnType<typeof boardEntries>
  rootOf(place: Place): AbsolutePath
  /** Der Ordner neuer Boards, relativ zur Wurzel des Bereichs, oder warum er sich nicht lesen lässt. */
  boardFolder(place: Place): Promise<EntryPath | Refused<FileReason>>
  /** Legt eine Datei an, wo noch keine liegt; der Ordner entsteht mit. */
  createIn(place: Place, file: Parameters<typeof createCanvasFile>[2]): ReturnType<typeof createCanvasFile>
  /** Die Umgebung, aus der die Bezüge eines persönlichen Boards stammen. */
  personalOrigin(path: string): Promise<string | undefined>
}

/** Was übertragen wird: Quelle und Ziel; einer der beiden Bereiche ist das Projekt mit der Umgebung des Fensters. */
interface TransferRequest {
  from: Place
  to: Place
  source: { id: string; path: EntryPath }
}

/** Die Bestätigung: Name und Gruppe im Ziel, der Stand der Vorschau und ob die Quelle danach geht. */
interface TransferChoice {
  name: string
  hash: string
  group: string | undefined
  move: boolean
}

/** Ein Board im Ordner neuer Boards des Ziels: Von dort aus rechnet die Vorschau die Bezüge. */
const PROBE_FILE = 'board.canvas'

const refused = <R extends string>(reason: R): Refused<R> => ({ reason })

const environmentOf = (place: Place): AbsolutePath | undefined =>
  place.scope === 'project' ? place.environment : undefined

export function whiteboardTransfer(parts: TransferParts) {
  const { files, entries, rootOf, boardFolder, createIn, personalOrigin } = parts

  /** Die Umgebung, in der die Dateiknoten der Quelle gelten; ins Projekt nur, wenn sie von dort stammen. */
  async function sourceEnvironment({ from, to, source }: TransferRequest): Promise<AbsolutePath | undefined> {
    const environment = environmentOf(from) ?? environmentOf(to)
    if (from.scope === 'project') return environment
    return (await personalOrigin(source.path)) === environment ? environment : undefined
  }

  /**
   * Das Board, wie es im Ziel stünde, mit dem gelesenen Stand der Quelle; oder warum nicht. Die
   * Bezüge hängen nur vom Ordner neuer Boards im Ziel ab, nicht vom Namen: Die Vorschau gilt für
   * jeden Namen, der im Dialog noch kommt.
   */
  async function carried(request: TransferRequest, folder: EntryPath) {
    const { from, to, source } = request
    if (from.scope === to.scope || !canvasEntry(source.path)) return refused('outside')
    const read = await files.readText(rootOf(from), source.path, { maxBytes: CANVAS_EDIT_BYTES })
    if (!('text' in read)) return refused(read.reason)
    const parsed = parseCanvas(read.text)
    if (!parsed.ok) return refused('not-text')
    const policy = await transferPolicy(files, parsed.file.doc, await sourceEnvironment(request), {
      source: { scope: from.scope, path: source.path },
      target: { scope: to.scope, path: childEntry(folder, PROBE_FILE) }
    })
    const { doc, neutral } = carryReferences(parsed.file.doc, policy)
    return {
      hash: read.version,
      text: serializeCanvas({ ...parsed.file, doc }),
      replaced: replacedReferences(parsed.file.doc, neutral)
    }
  }

  async function transferPreview(request: TransferRequest): Promise<WhiteboardTransferPreviewResult> {
    const folder = await boardFolder(request.to)
    if (typeof folder === 'object') return folder
    const result = await carried(request, folder)
    if ('reason' in result) return result
    return { ok: true, text: result.text, hash: result.hash, replaced: result.replaced }
  }

  /** Schreibt das Ziel, wo noch nichts liegt, und liest es zurück; sonst der Grund, und kein eigenes Ziel bleibt. */
  async function writeTarget(to: Place, file: Parameters<typeof createCanvasFile>[2]) {
    const made = await createIn(to, file)
    if ('reason' in made) return made
    const root = rootOf(to)
    const back = await files.readText(root, made.entry, { maxBytes: CANVAS_EDIT_BYTES })
    if ('text' in back && back.text === file.text) return { version: back.version }
    await files.remove(root, made.entry, { expect: { version: made.version } })
    return refused('failed')
  }

  /** Entfernt die Quelle, wenn sie noch den gelesenen Stand hat; danach ihren Indexeintrag und ihre Anheftungen. */
  async function removeSource(request: TransferRequest, hash: string): Promise<WhiteboardTransferSource> {
    const { from, source } = request
    const removed = await files.remove(rootOf(from), source.path, { expect: { version: hash } })
    if (removed !== 'removed') return 'remove-failed'
    await entries.remove(from, source)
    return 'removed'
  }

  async function transfer(request: TransferRequest, choice: TransferChoice): Promise<WhiteboardTransferResult> {
    const folder = await boardFolder(request.to)
    if (typeof folder === 'object') return folder
    const target = newBoardPath(folder, choice.name)
    if (target === undefined) return refused('outside')
    const board = await carried(request, folder)
    if ('reason' in board) return board
    if (board.hash !== choice.hash) return refused('changed')
    const written = await writeTarget(request.to, { folder, names: [choice.name.trim()], text: board.text })
    if ('reason' in written) return written
    const indexed = await entries.begin(request.to, target, {
      group: choice.group,
      origin: environmentOf(request.from)
    })
    if (indexed) {
      await files.remove(rootOf(request.to), target, { expect: { version: written.version } })
      return indexed
    }
    const source = choice.move ? await removeSource(request, choice.hash) : 'kept'
    return {
      ok: true,
      board: {
        id: target,
        path: target,
        name: whiteboardNameOf(target),
        archived: false,
        ...(choice.group !== undefined ? { group: choice.group } : {})
      },
      source
    }
  }

  return { transferPreview, transfer }
}
