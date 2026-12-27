/**
 * Vertrag für die Whiteboard-Bibliothek (whiteboards/06): zwei getrennte
 * Speicherbereiche. „Projekt“ liegt in der Umgebung des Fensters (Boards als
 * `*.canvas` irgendwo im Projekt, neue am Speicherort aus `ENVIRONMENT.md`, geteilte
 * Metadaten in `.minimap/whiteboards/index.json`), „Persönlich“ im Profil der App.
 * Pfade gelten relativ zur Wurzel des Bereichs. Anheftungen und Reihenfolge
 * liegen in beiden Bereichen nur im Profil.
 */
import * as v from 'valibot'
import { FILE_REASONS, type FileProblem, type FileReason, type Refused } from '../file-problem'
import type { EntryPath } from '../brands'
import type { CanvasState } from '../canvas/model'
import { canvas, canvasFilePreview, canvasSaveResult, canvasState, MAX_CANVAS_FILES } from './canvas'
import { event, message, request, schemaOf } from './define'
import { entry, fileProblemFields, filledEntry, MAX_PATH, path as nodePath } from './values'

/** Die Speicherbereiche, in der Reihenfolge des Umschalters; der Einstieg startet im Projekt. */
export const WHITEBOARD_SCOPES = ['project', 'personal'] as const

/** Ein Speicherbereich der Whiteboards: `project` (Umgebung, über Git geteilt) oder `personal` (Profil). */
export type WhiteboardScope = (typeof WHITEBOARD_SCOPES)[number]

/** So lang darf ein Name eines Boards, einer Gruppe oder einer Vorlage sein. */
const MAX_WHITEBOARD_NAME = 200

const whiteboardScope = v.picklist(WHITEBOARD_SCOPES)
const id = v.pipe(v.string(), v.maxLength(MAX_PATH))
const name = v.pipe(v.string(), v.maxLength(MAX_WHITEBOARD_NAME))

/**
 * Ein Board des Bereichs. `id` ist stabil: aus dem Index, sonst der Pfad beim
 * ersten Fund (ein Board ohne Metadaten steht nicht im Index). `path` relativ
 * zur Wurzel des Bereichs, `name` der Dateiname ohne `.canvas`.
 */
interface WhiteboardSummary {
  id: string
  path: string
  name: string
  archived: boolean
  group?: string | undefined
}

/** Eine Gruppe; `parent` fehlt auf der obersten Ebene. */
export interface WhiteboardGroup {
  id: string
  name: string
  parent?: string | undefined
}

/** Eine Vorlage des Bereichs (Projektvorlagen werden geteilt). */
export interface WhiteboardTemplate {
  id: string
  name: string
  path: string
}

/** Persönliche Priorisierung einer Ansicht: angeheftete Boards und die manuelle Reihenfolge, je als IDs. */
export interface WhiteboardView {
  pinned: string[]
  order: string[]
}

/**
 * Die Bibliothek eines Bereichs. `views` je Ansicht (`all`, `ungrouped` oder
 * eine Gruppen-ID), immer aus dem Profil, nie aus dem Projektindex.
 * `truncated`: Die Suche nach Boards hat an ihrer Grenze aufgehört. `folder` ist der Ordner neuer
 * Boards; er fehlt, wenn sich `ENVIRONMENT.md` gerade nicht lesen lässt, dann scheitert Anlegen.
 */
export interface WhiteboardLibrary {
  scope: WhiteboardScope
  folder?: EntryPath
  boards: WhiteboardSummary[]
  groups: WhiteboardGroup[]
  templates: WhiteboardTemplate[]
  views: Record<string, WhiteboardView>
  truncated: boolean
}

/** Nach dem Anlegen: das neue Board, oder warum nicht (`exists` bei gleichem Namen im selben Bereich). */
export type WhiteboardCreateResult = { board: WhiteboardSummary } | FileProblem

/** Die Vorlage gibt es nicht mehr: kein Eintrag im Index oder keine Datei (whiteboard-vorlagen/02). */
type TemplateGone = { refused: 'gone' }

/**
 * Nach dem Anlegen aus einer Vorlage: wie `WhiteboardCreateResult`, oder die Vorlage fehlt (`gone`) oder ergäbe
 * anderes als die Vorschau (`changed`), weil sie oder die erreichbaren Dateien sich geändert haben.
 */
export type WhiteboardFromTemplateResult = WhiteboardCreateResult | { refused: 'gone' | 'changed' }

/**
 * Was ein Board aus der Vorlage enthielte, mit den Bezügen am Ziel geprüft: der Text der Kopie und
 * die IDs der Knoten, die ihren Bezug verlieren (neutrale Platzhalter, Gruppen ohne ihr Bild). `hash` steht für
 * diesen Text; das Anlegen nennt ihn. Oder warum nicht.
 */
export type WhiteboardTemplatePreview = { text: string; neutral: string[]; hash: string } | FileProblem | TemplateGone

/** Der Stand eines im Editor offenen Boards, vom Wächter des Fensters (whiteboard-canvas/01). */
interface WhiteboardUpdate {
  scope: WhiteboardScope
  path: string
  state: CanvasState
}

/** Nach einer Änderung der Metadaten: erledigt, oder warum nicht. Nie in einem anderen Bereich. */
export type WhiteboardMetaResult = { ok: true } | FileProblem

/**
 * Warum eine Änderung am Gruppenbaum nicht ging (whiteboards/04): `empty` kein Name, `taken` der
 * Name steht unter demselben Elternknoten schon, `gone` Gruppe oder Ziel gibt es nicht mehr,
 * `loop` das Ziel ist die Gruppe selbst oder einer ihrer Nachfahren.
 */
const WHITEBOARD_GROUP_REASONS = ['empty', 'taken', 'gone', 'loop'] as const

export type WhiteboardGroupReason = (typeof WHITEBOARD_GROUP_REASONS)[number]

/** Nach einer Änderung am Gruppenbaum oder einer Zuordnung: die ID der Gruppe bzw. des Boards, oder warum nicht. */
export type WhiteboardGroupResult = { ok: true; id: string } | FileProblem | { refused: WhiteboardGroupReason }

/** Die Arten ersetzter Bezüge in der Vorschau einer Übertragung (whiteboards/07). */
const REPLACED_KINDS = ['file', 'link', 'session'] as const

/** Ein Bezug, der im Ziel ein neutraler Platzhalter wird: Knoten, Art und ein kurzer Name aus der Quelle. */
export interface ReplacedReference {
  id: string
  kind: (typeof REPLACED_KINDS)[number]
  label: string
}

/**
 * Warum eine Übertragung nicht ging: ein Grund des Datei-Ports (`changed` die Quelle hat sich seit
 * der Vorschau geändert, `exists` der Name ist im Ziel vergeben) oder `gone` die Gruppe des Ziels
 * gibt es nicht mehr.
 */
export type WhiteboardTransferReason = FileReason | 'gone'

/** Die Vorschau einer Übertragung oder einer neuen Vorlage: das Board, wie es dort stünde, der gelesene Stand der Quelle und was ersetzt wird. */
export type WhiteboardTransferPreviewResult =
  | { ok: true; text: string; hash: string; replaced: ReplacedReference[] }
  | Refused<FileReason>

/**
 * Was mit der Quelle geschah: `kept` beim Kopieren, `removed` nach dem Verschieben, `remove-failed`
 * wenn sie sich nicht entfernen ließ; dann stehen beide Stände in ihrem Bereich.
 */
export type WhiteboardTransferSource = 'kept' | 'removed' | 'remove-failed'

/** Nach einer Übertragung: das neue Board im Ziel und was mit der Quelle geschah, oder warum nicht. */
export type WhiteboardTransferResult =
  | { ok: true; board: WhiteboardSummary; source: WhiteboardTransferSource }
  | Refused<WhiteboardTransferReason>

const summary = schemaOf<WhiteboardSummary>()(
  v.object({ id, path: v.string(), name, archived: v.boolean(), group: v.optional(id) })
)
const ids = v.array(id)
const library = schemaOf<WhiteboardLibrary>()(
  v.object({
    scope: whiteboardScope,
    folder: v.exactOptional(entry),
    boards: v.array(summary),
    groups: v.array(v.object({ id, name, parent: v.optional(id) })),
    templates: v.array(v.object({ id, name, path: v.string() })),
    views: v.record(v.string(), v.object({ pinned: ids, order: ids })),
    truncated: v.boolean()
  })
)
const problem = v.object(fileProblemFields)
const createResult = schemaOf<WhiteboardCreateResult>()(v.union([v.object({ board: summary }), problem]))
const gone = v.object({ refused: v.literal('gone') })
const fromTemplateResult = schemaOf<WhiteboardFromTemplateResult>()(
  v.union([v.object({ board: summary }), problem, v.object({ refused: v.picklist(['gone', 'changed']) })])
)
const templatePreview = schemaOf<WhiteboardTemplatePreview>()(
  v.union([v.object({ text: v.string(), neutral: v.array(v.string()), hash: v.string() }), problem, gone])
)
const metaResult = schemaOf<WhiteboardMetaResult>()(v.union([v.object({ ok: v.literal(true) }), problem]))
const groupResult = schemaOf<WhiteboardGroupResult>()(
  v.union([v.object({ ok: v.literal(true), id }), problem, v.object({ refused: v.picklist(WHITEBOARD_GROUP_REASONS) })])
)
/** So viele IDs nimmt eine Ansicht beim Schreiben höchstens an, wie beim Lesen (`views.ts`). */
const MAX_VIEW_IDS = 5_000
const viewIds = v.pipe(v.array(v.pipe(id, v.nonEmpty())), v.maxLength(MAX_VIEW_IDS))
const groupFields = { scope: whiteboardScope, name: v.pipe(name, v.nonEmpty()), parent: v.optional(id) }
/** So viele ersetzte Bezüge nennt die Vorschau höchstens. */
const MAX_REPLACED = 200
const transferPreviewResult = schemaOf<WhiteboardTransferPreviewResult>()(
  v.union([
    v.object({
      ok: v.literal(true),
      text: v.string(),
      hash: v.string(),
      replaced: v.pipe(
        v.array(v.object({ id: v.string(), kind: v.picklist(REPLACED_KINDS), label: v.string() })),
        v.maxLength(MAX_REPLACED)
      )
    }),
    v.object({ reason: v.picklist(FILE_REASONS) })
  ])
)
const transferResult = schemaOf<WhiteboardTransferResult>()(
  v.union([
    v.object({ ok: v.literal(true), board: summary, source: v.picklist(['kept', 'removed', 'remove-failed']) }),
    v.object({ reason: v.picklist([...FILE_REASONS, 'gone']) })
  ])
)
/** Quelle und Ziel einer Übertragung: Bereich und Pfad der Quelle, Bereich des Ziels. */
const transferFields = { from: whiteboardScope, path: filledEntry, to: whiteboardScope }
const update = schemaOf<WhiteboardUpdate>()(v.object({ scope: whiteboardScope, path: v.string(), state: canvasState }))

export const whiteboardLibrary = {
  /** Boards, Gruppen, Vorlagen und die persönliche Priorisierung eines Bereichs. Schreibt nichts. */
  library: request('whiteboard-library.library', {
    in: v.object({ scope: whiteboardScope }),
    out: library,
    reads: true
  }),
  /** Der Inhalt eines Boards im Bereich `scope`. */
  read: request('whiteboard-library.read', {
    in: v.object({ scope: whiteboardScope, path: filledEntry }),
    out: canvasState,
    reads: true
  }),
  /**
   * Schreibt ein Board, wenn es im Bereich `scope` noch den Stand `baseHash`
   * hat. Ein Ziel außerhalb der Wurzel des Bereichs oder ohne `.canvas` weist
   * es ab; scheitert das Schreiben, bleibt das Ziel, wie es ist.
   */
  save: request('whiteboard-library.save', {
    in: v.object({ ...canvas.save.input.entries, scope: whiteboardScope, path: filledEntry }),
    out: canvasSaveResult
  }),
  /** Legt ein leeres Board an: im Projekt am Speicherort aus `ENVIRONMENT.md`, persönlich im Profil. */
  create: request('whiteboard-library.create', {
    in: v.object({ scope: whiteboardScope, name: v.pipe(name, v.nonEmpty()) }),
    out: createResult
  }),
  /**
   * Was ein Board aus der Vorlage `id` enthielte (whiteboard-vorlagen/02): die Kopie mit den Bezügen
   * am Ort neuer Boards geprüft. Schreibt nichts.
   */
  previewFromTemplate: request('whiteboard-library.preview-from-template', {
    in: v.object({ scope: whiteboardScope, id: v.pipe(id, v.nonEmpty()) }),
    out: templatePreview,
    reads: true
  }),
  /**
   * Legt ein Board als unabhängige Kopie der Vorlage `id` an, am selben Ort wie `create`. Die Bezüge
   * prüft der Hauptprozess dabei erneut: Ergäbe die Kopie anderes als die Vorschau `hash`, legt er nichts an
   * (`changed`). Der Arbeitsablauf einer Arbeitsvorlage bleibt aus.
   */
  createFromTemplate: request('whiteboard-library.create-from-template', {
    in: v.object({
      scope: whiteboardScope,
      name: v.pipe(name, v.nonEmpty()),
      id: v.pipe(id, v.nonEmpty()),
      hash: v.pipe(v.string(), v.maxLength(MAX_PATH))
    }),
    out: fromTemplateResult
  }),
  /** Setzt das Archiv-Kennzeichen eines Boards im Index seines Bereichs. */
  setArchived: request('whiteboard-library.set-archived', {
    in: v.object({ scope: whiteboardScope, id, path: filledEntry, archived: v.boolean() }),
    out: metaResult
  }),
  /** Legt eine Gruppe an, unter `parent` oder auf der obersten Ebene (whiteboards/04). Die ID vergibt die App. */
  createGroup: request('whiteboard-library.create-group', { in: v.object(groupFields), out: groupResult }),
  /** Benennt eine Gruppe um und hängt sie unter `parent` (ohne: oberste Ebene); ID, Kinder und Priorisierung bleiben. */
  updateGroup: request('whiteboard-library.update-group', { in: v.object({ ...groupFields, id }), out: groupResult }),
  /** Löst eine Gruppe auf: Kinder rücken zum Elternknoten, ihre Boards zu „Ohne Gruppe“; keine Datei ändert sich. */
  dissolveGroup: request('whiteboard-library.dissolve-group', {
    in: v.object({ scope: whiteboardScope, id }),
    out: groupResult
  }),
  /** Ordnet ein Board einer Gruppe zu, ohne `group` keiner; nur im Index, die Datei bleibt. */
  setBoardGroup: request('whiteboard-library.set-board-group', {
    in: v.object({ scope: whiteboardScope, id, path: filledEntry, group: v.optional(id) }),
    out: groupResult
  }),
  /**
   * Die Vorschau einer Übertragung in den anderen Bereich (whiteboards/07): liest die Quelle und
   * rechnet ihre Bezüge auf den Ordner neuer Boards im Ziel um, ohne etwas zu schreiben.
   */
  transferPreview: request('whiteboard-library.transfer-preview', {
    in: v.object(transferFields),
    out: transferPreviewResult,
    reads: true
  }),
  /**
   * Kopiert oder verschiebt ein Board in den anderen Bereich, wenn die Quelle noch den Stand `hash`
   * der Vorschau hat. Ein vergebener Name überschreibt nichts. Verschieben entfernt die Quelle erst,
   * wenn das Ziel geschrieben und gelesen ist; ihre Anheftungen fallen mit ihr weg.
   */
  transfer: request('whiteboard-library.transfer', {
    in: v.object({
      ...transferFields,
      name: v.pipe(name, v.nonEmpty()),
      id,
      hash: v.pipe(v.string(), v.maxLength(MAX_PATH)),
      group: v.optional(id),
      move: v.boolean()
    }),
    out: transferResult
  }),
  /** Was die Vorlage aus dem Board `path` enthielte, mit den Bezügen, die dort neutral werden. Schreibt nichts. */
  previewTemplate: request('whiteboard-library.preview-template', {
    in: v.object({ scope: whiteboardScope, path: filledEntry }),
    out: transferPreviewResult,
    reads: true
  }),
  /**
   * Sichert ein Board als Vorlage im selben Bereich (whiteboard-vorlagen/01): eine eigene Datei mit dem
   * Layout, zulässige Bezüge bleiben, die anderen werden neutrale Platzhalter. Die ID vergibt die App.
   */
  saveTemplate: request('whiteboard-library.save-template', {
    in: v.object({ scope: whiteboardScope, path: filledEntry, name: v.pipe(name, v.nonEmpty()) }),
    out: groupResult
  }),
  /** Benennt eine Vorlage um; nur ihr Name im Index ändert sich. */
  renameTemplate: request('whiteboard-library.rename-template', {
    in: v.object({ scope: whiteboardScope, id, name: v.pipe(name, v.nonEmpty()) }),
    out: groupResult
  }),
  /** Entfernt eine Vorlage: ihren Eintrag im Index und ihre Datei im Ordner der Vorlagen. */
  removeTemplate: request('whiteboard-library.remove-template', {
    in: v.object({ scope: whiteboardScope, id }),
    out: groupResult
  }),
  /**
   * Anheftungen und Reihenfolge einer Ansicht (`all`, `ungrouped` oder Gruppen-ID, whiteboards/05).
   * Nur im Profil dieser Person; Projektindex und Arbeitsbaum bleiben unverändert.
   */
  setView: request('whiteboard-library.set-view', {
    in: v.object({ scope: whiteboardScope, view: v.pipe(id, v.nonEmpty()), pinned: viewIds, order: viewIds }),
    out: metaResult
  }),
  /**
   * Das Board, das der Editor dieses Fensters zeigt, ohne `path` keines. Sein
   * Inhalt kommt über `update`, danach bei jeder Änderung (whiteboard-canvas/01).
   */
  show: message('whiteboard-library.show', {
    in: v.object({ scope: whiteboardScope, path: v.optional(filledEntry) }),
    reads: true
  }),
  update: event('whiteboard-library.update', update, { role: 'state' }),
  /**
   * Die Dateiknoten im Ausschnitt des offenen Boards, Pfade wie im Knoten (whiteboard-canvas/04).
   * Sie gelten ab der Umgebung des Fensters, im Projekt ab dem Vault des Boards. Ersetzt die bisherigen.
   */
  watchFiles: message('whiteboard-library.watch-files', {
    in: v.object({
      scope: whiteboardScope,
      path: filledEntry,
      files: v.pipe(v.array(nodePath), v.maxLength(MAX_CANVAS_FILES))
    }),
    reads: true
  }),
  /** Der neue Stand von Dateiknoten des offenen Boards, wie `canvas.files`: zuerst alle, danach je Datei. */
  files: event(
    'whiteboard-library.files',
    v.object({ scope: whiteboardScope, path: v.string(), files: v.record(v.string(), canvasFilePreview) }),
    { role: 'state' }
  )
}
