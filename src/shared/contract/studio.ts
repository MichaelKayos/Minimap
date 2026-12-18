/**
 * Vertrag für den Bereich Studio (design-studio/08, Q7, Q17): die Prototypen
 * der Umgebung des Fensters, ihr Anlegen, Ändern, Löschen und die Zuordnung zu
 * einer Session. Geschrieben wird nur im Hauptprozess (S2).
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { CLICKDUMMY_FILE } from '../studio/clickdummy'
import { isStudioId } from '../studio/ids'
import { STUDIO_WRITE_REASONS, type StudioSnapshot, type StudioWriteReason } from '../studio/model'
import { MAX_PROTOTYPE_NAME, STUDIO_SCHEMA_VERSION, prototypeNameSchema } from '../studio/prototype-file'
import { prototypeSourceSchema } from '../studio/source'
import { event, none, nothing, request, schemaOf } from './define'
import { path, revision, sessionId } from './values'

const prototypeId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('pr', id))
)
/** Eine Datei unter `prototypes/`, wie sie heißt; neuere Fassungen dürfen andere IDs tragen. */
const fileName = v.pipe(v.string(), v.maxLength(200))
const version = v.pipe(v.string(), v.maxLength(200))
const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const isoTime = v.pipe(v.string(), v.isoTimestamp())
const shownName = v.pipe(v.string(), v.maxLength(MAX_PROTOTYPE_NAME))

const editable = v.object({
  kind: v.literal('editable'),
  file: fileName,
  version,
  openNotes: count,
  session: v.optional(sessionId),
  id: prototypeId,
  name: shownName,
  createdAt: isoTime,
  source: v.nullable(prototypeSourceSchema)
})
const newer = v.object({
  kind: v.literal('newer'),
  file: fileName,
  version,
  openNotes: count,
  session: v.optional(sessionId),
  id: v.pipe(v.string(), v.maxLength(200)),
  name: v.optional(shownName),
  schemaVersion: v.pipe(v.number(), v.minValue(STUDIO_SCHEMA_VERSION + 1))
})

const snapshot = schemaOf<StudioSnapshot>()(
  v.object({
    revision,
    prototypes: v.array(v.variant('kind', [editable, newer])),
    problems: v.array(
      v.object({ file: fileName, reason: v.picklist(['conflicted', 'invalid-format', 'invalid-fields']) })
    ),
    unset: v.array(
      v.object({
        path: v.pipe(
          path,
          v.check((value) => value.endsWith(`/${CLICKDUMMY_FILE}`))
        ),
        area: v.string(),
        topic: v.string()
      })
    )
  })
)

const writeReason = v.picklist(STUDIO_WRITE_REASONS)
export type StudioWriteResult = { ok: true } | Refused<StudioWriteReason>
const writeResult = schemaOf<StudioWriteResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: writeReason })])
)

/**
 * Wogegen die Quelle eines Prototyps gilt (S12): eine Datei mit dem Ordner,
 * gegen den ihr relativer Pfad aufgelöst ist (`session`: Worktree der Session,
 * `window`: Ordner des Fensters), oder eine Dev-URL. `none`: ohne Quelle.
 */
export type ResolvedSource =
  | { kind: 'file'; root: string; path: string; where: 'session' | 'window' }
  | { kind: 'url'; url: string }
  | { kind: 'none' }
const resolvedSource = schemaOf<ResolvedSource | Refused<'gone'>>()(
  v.union([
    v.object({ kind: v.literal('file'), root: path, path, where: v.picklist(['session', 'window']) }),
    v.object({ kind: v.literal('url'), url: path }),
    v.object({ kind: v.literal('none') }),
    v.object({ reason: v.literal('gone') })
  ])
)

export const studio = {
  /** Das Fenster zeigt das Studio; der Stand kommt über `snapshot`. */
  show: request('studio.show', { in: none, out: nothing, reads: true }),
  snapshot: event('studio.snapshot', snapshot),
  /**
   * Legt einen Prototyp an. Die ID entsteht einmal je Absicht in der
   * Oberfläche; ein zweiter Aufruf mit ihr bekommt `exists` (S7).
   */
  create: request('studio.create', {
    in: v.object({
      id: prototypeId,
      name: prototypeNameSchema,
      source: v.nullable(prototypeSourceSchema)
    }),
    out: writeResult
  }),
  /** Benennt um, nur gegen den gelesenen Stand (`version`). */
  rename: request('studio.rename', {
    in: v.object({ id: prototypeId, version, name: prototypeNameSchema }),
    out: writeResult
  }),
  /** Löscht die Datei, nur gegen den gelesenen Stand; eine neuere Fassung nie. */
  remove: request('studio.remove', { in: v.object({ id: prototypeId, version }), out: writeResult }),
  /** Ordnet eine Session zu (`null`: keine); lokal in den App-Daten (N14). */
  assign: request('studio.assign', {
    in: v.object({ id: prototypeId, session: v.nullable(sessionId), expected: v.optional(v.nullable(sessionId)) }),
    out: writeResult
  }),
  /** Wogegen die Quelle gilt (S12), für die Vorschau. */
  resolveSource: request('studio.resolve-source', {
    in: v.object({ id: prototypeId }),
    out: resolvedSource,
    reads: true
  })
}
