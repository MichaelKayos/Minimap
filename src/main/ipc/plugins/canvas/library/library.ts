/**
 * Die zwei Speicherbereiche der Whiteboards (whiteboards/06, Entscheidungen 7,
 * 9, 15). Jeder Bereich hat eine Wurzel, und jeder Zugriff geht über den
 * Datei-Port gegen genau diese Wurzel: Ein Ziel außerhalb weist der Port ab
 * (`outside`), ein Schreiben trägt den gelesenen Stand (`baseHash`) und gilt
 * nur im genannten Bereich. Scheitert es, weicht die App nie auf den anderen aus.
 *
 * - Projekt: die Umgebung. Boards überall im Projekt, neue am Speicherort aus
 *   `ENVIRONMENT.md` (`whiteboardLocation`), Metadaten in `.minimap/whiteboards/index.json`.
 * - Persönlich: der Ordner `whiteboards/` im Profil für die Boards, der Index
 *   in `whiteboards-personal.json` (App-Daten). Kein Teil davon gelangt ins Projekt.
 *
 * Lesen schreibt nie: Ein Board ohne Indexeintrag bekommt seinen Pfad als ID,
 * ein Eintrag entsteht erst mit der ersten Änderung seiner Metadaten.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../../../../shared/brands'
import type { CanvasSaveResult, CanvasState } from '../../../../../shared/canvas/model'
import type {
  WhiteboardCreateResult,
  WhiteboardLibrary,
  WhiteboardMetaResult,
  WhiteboardScope,
  WhiteboardView
} from '../../../../../shared/contract/whiteboard-library'
import { ENVIRONMENT_FILE } from '../../../../../shared/environment-file/model'
import { fileProblem, type FileReason, type Refused } from '../../../../../shared/file-problem'
import { canvasEntry } from '../../../../../shared/whiteboard/file-name'
import { isInFolder } from '../../../../../shared/whiteboard/path-match'
import { newBoardPath } from '../../../../../shared/whiteboards/board-name'
import { inTemplateFolder } from '../../../../../shared/whiteboards/template-path'
import { readCanvas, saveCanvas } from '../file'
import type { WhiteboardProfile } from '../../../../ports/whiteboard-profile'
import type { EnvironmentFiles } from '../../../../ports/environment-files'
import { createCanvasFile, findBoards, whiteboardLocation } from '../../../../whiteboards'
import { boardEntries, boardLister } from './board-entries'
import { originOf, parseIndexText, PROJECT_INDEX, readIndex, withBoard } from './index-file'
import { createIndexStore } from './index-store'
import { whiteboardGroups } from './library-groups'
import { whiteboardTemplateUse } from './library-template-use'
import { whiteboardTemplates } from './library-templates'
import { whiteboardTransfer } from './library-transfer'
import { forgetInViews, setView, viewsOf } from './views'

/** Der Ordner der persönlichen Boards im Profil. */
export const PERSONAL_FOLDER = childEntry(ROOT_ENTRY, 'whiteboards')

/** Ein Bereich mit seiner Wurzel; im Projekt die Umgebung des Fensters. */
export type WhiteboardPlace =
  | { scope: 'project'; environment: AbsolutePath }
  | { scope: Extract<WhiteboardScope, 'personal'> }

interface LibraryParts {
  files: EnvironmentFiles
  /** Index und Ansichten im Profil. */
  stored: WhiteboardProfile
  /** Das Profil (Nutzerdatenordner) und darin `whiteboards/`, die Wurzel der persönlichen Boards. */
  profile: { folder: AbsolutePath; boards: AbsolutePath }
  /** Vergibt die ID einer neuen Gruppe; Tests geben feste IDs. */
  newId?: () => string
}

type NewCanvas = Parameters<typeof createCanvasFile>[2]

/** Was ein neues Board enthält: eine leere JSON Canvas. */
const EMPTY_BOARD = `${JSON.stringify({ nodes: [], edges: [] }, null, 2)}\n`

export function createWhiteboardLibrary({ files, stored, profile, newId = () => crypto.randomUUID() }: LibraryParts) {
  const indexStore = createIndexStore({ files, stored })
  const rootOf = (place: WhiteboardPlace): AbsolutePath =>
    place.scope === 'project' ? place.environment : profile.boards

  async function rawIndex(place: WhiteboardPlace): Promise<unknown> {
    if (place.scope === 'project') {
      const read = await files.readText(place.environment, PROJECT_INDEX)
      return parseIndexText('text' in read ? read.text : undefined)
    }
    return stored.index.read() ?? {}
  }

  /** Woher die Bezüge eines persönlichen Boards oder einer Vorlage stammen (`originOf`); im Projekt immer aus ihm selbst. */
  const personalOrigin = async (path: string): Promise<string | undefined> =>
    originOf(await rawIndex({ scope: 'personal' }), path)

  const entries = boardEntries({ stored, store: indexStore, rawIndexOf: rawIndex })

  async function library(place: WhiteboardPlace): Promise<WhiteboardLibrary> {
    const named = await boardFolder(place)
    // Lässt sich der Speicherort gerade nicht lesen, zeigt die Bibliothek trotzdem, was es gibt; nur Anlegen geht nicht.
    const folder = typeof named === 'object' ? undefined : named
    const [found, index] = await Promise.all([
      findBoards(files, rootOf(place), folder),
      rawIndex(place).then(readIndex)
    ])
    // Vorlagen sind keine Boards (whiteboard-vorlagen/01): weder im Ordner der Vorlagen noch als Vorlage eingetragen.
    const templatePaths = new Set(index.templates.map((template) => template.path))
    // Liegt der Speicherort selbst im Ordner der Vorlagen, sind dort nur die eingetragenen welche.
    const ownBoards = folder && inTemplateFolder(place.scope, `${folder}/`) ? folder : undefined
    const isTemplate = (path: string) =>
      templatePaths.has(path) || (inTemplateFolder(place.scope, path) && !(ownBoards && isInFolder(ownBoards, path)))
    return {
      scope: place.scope,
      ...(folder !== undefined && { folder }),
      boards: found.paths.filter((path) => !isTemplate(path)).map(boardLister(index)),
      groups: index.groups,
      // Auch eine Vorlage ohne Datei steht da: Ihre Kachel nennt den Grund, Entfernen gibt den Namen frei.
      templates: index.templates,
      views: viewsOf(stored.views, place.scope, place.scope === 'project' ? place.environment : undefined),
      truncated: found.truncated
    }
  }

  async function read(place: WhiteboardPlace, path: EntryPath): Promise<CanvasState> {
    if (!canvasEntry(path)) return { kind: 'unavailable', reason: 'outside' }
    return readCanvas(files, rootOf(place), path)
  }

  async function save(
    place: WhiteboardPlace,
    input: { path: EntryPath; baseHash: string; text: string; create: boolean }
  ): Promise<CanvasSaveResult> {
    const { path, baseHash, text, create } = input
    if (!canvasEntry(path)) return { kind: 'failed', ...fileProblem('outside', path) }
    return saveCanvas(files, rootOf(place), path, baseHash, text, create)
  }

  /** Der Ordner neuer Boards, relativ zur Wurzel des Bereichs; im Projekt der Speicherort aus `ENVIRONMENT.md`. */
  async function boardFolder(place: WhiteboardPlace): Promise<EntryPath | Refused<FileReason>> {
    return place.scope === 'project' ? whiteboardLocation(files, place.environment) : ROOT_ENTRY
  }

  /** Legt eine Datei des Bereichs unter dem ersten freien Namen an; überschreibt nie (`createCanvasFile`). */
  async function createIn(place: WhiteboardPlace, file: NewCanvas): ReturnType<typeof createCanvasFile> {
    if (place.scope === 'personal') {
      const made = await files.makeFolder(profile.folder, PERSONAL_FOLDER, { parents: true })
      if (typeof made === 'object') return made
    }
    return createCanvasFile(files, rootOf(place), file)
  }

  /** Legt ein leeres Board an; ein persönliches merkt sich `environment`, die Umgebung des Fensters, als Herkunft. */
  async function create(
    place: WhiteboardPlace,
    name: string,
    environment?: AbsolutePath
  ): Promise<WhiteboardCreateResult> {
    const folder = await boardFolder(place)
    if (typeof folder === 'object') return fileProblem(folder.reason, ENVIRONMENT_FILE)
    // Derselbe Name wie im Dialog (whiteboard-canvas/02); ein unbrauchbarer legt nichts an.
    const entry = newBoardPath(folder, name)
    if (entry === undefined) return fileProblem('outside', name)
    const made = await createIn(place, { folder, names: [name.trim()], text: EMPTY_BOARD })
    if ('reason' in made) return fileProblem(made.reason, entry)
    return { board: await entries.begun(place, entry, environment) }
  }

  async function setArchived(
    place: WhiteboardPlace,
    board: { id: string; path: EntryPath },
    archived: boolean
  ): Promise<WhiteboardMetaResult> {
    if (!canvasEntry(board.path)) return fileProblem('outside', board.path)
    const written = await indexStore.change(
      place,
      (raw) => ({ index: withBoard(raw, board, { archived }) }),
      board.path
    )
    // Archivieren weist nichts ab; ein Grund des Gruppenbaums kommt hier nicht vor.
    return 'refused' in written ? fileProblem('failed', board.path) : written
  }

  /** Anheftungen und Reihenfolge einer Ansicht (whiteboards/05): nur im Profil, nie im Projekt. */
  const setBoardView = (place: WhiteboardPlace, view: string, value: WhiteboardView): WhiteboardMetaResult =>
    setView(stored.views, place, view, value)

  const groups = whiteboardGroups(indexStore, newId, {
    // Spec Entscheidung 14: Im Ziel ohne Pin, aus der alten Ansicht ganz heraus, „Alle“ bleibt.
    boardMoved: (place, board, from, to) =>
      void forgetInViews(stored.views, place, { boards: [board], unorder: [from], unpin: [to] }),
    groupDissolved: (place, group, boards) =>
      void forgetInViews(stored.views, place, { boards, drop: [group], unpin: ['ungrouped'] })
  })

  return {
    library,
    read,
    save,
    create,
    setArchived,
    setView: setBoardView,
    ...groups,
    ...whiteboardTemplates({ files, store: indexStore, rootOf, createIn, newId, personalOrigin }),
    ...whiteboardTemplateUse({
      files,
      rootOf,
      boardFolder,
      createIn,
      begun: entries.begun,
      personalOrigin,
      templatesOf: async (place) => readIndex(await rawIndex(place)).templates
    }),
    ...whiteboardTransfer({ files, entries, rootOf, boardFolder, createIn, personalOrigin })
  }
}
