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
import {
  MAX_PROTOTYPE_NAME,
  PROTOTYPE_KINDS,
  PROTOTYPE_SCHEMA_VERSION,
  prototypeNameSchema
} from '../studio/prototype-file'
import { prototypeSourceSchema } from '../studio/source'
import { prototypeId, resolvedSource } from '../studio/visual-check-schemas'
import { event, none, nothing, request, schemaOf } from './define'
import { path, revision, sessionId } from './values'

// Mit der Prüfspalte geteilt (`visual-check`, erweiterungen/36).
export type { ResolvedSource } from '../studio/visual-check-schemas'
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
  source: v.nullable(prototypeSourceSchema),
  /** Aus welcher Interaktion (mit Titel) und Fassung kopiert (agent-driven-interactions/20); nur Anzeige. */
  origin: v.optional(
    v.object({
      interactionId: v.pipe(v.string(), v.maxLength(64)),
      title: v.optional(v.pipe(v.string(), v.maxLength(200))),
      version: count,
      copiedAt: isoTime
    })
  ),
  prototypeKind: v.optional(v.picklist(PROTOTYPE_KINDS)),
  designSystem: v.optional(
    v.object({
      id: v.pipe(
        v.string(),
        v.check((id) => isStudioId('ds', id))
      ),
      guidanceHash: v.nullable(version)
    })
  )
})
const newer = v.object({
  kind: v.literal('newer'),
  file: fileName,
  version,
  openNotes: count,
  session: v.optional(sessionId),
  id: v.pipe(v.string(), v.maxLength(200)),
  name: v.optional(shownName),
  schemaVersion: v.pipe(v.number(), v.minValue(PROTOTYPE_SCHEMA_VERSION + 1))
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

export const studio = {
  inventory: request('studio.inventory', { in: v.object({ environment: path }), out: v.string(), reads: true }),
  evidence: request('studio.evidence', {
    in: v.object({ environment: path }),
    out: v.union([
      v.object({ reason: v.literal('unavailable') }),
      v.object({
        sources: v.array(
          v.object({
            path: v.string(),
            line: v.number(),
            revision: v.string(),
            kind: v.picklist(['code', 'test', 'docs'])
          })
        )
      })
    ]),
    reads: true
  }),
  model: request('studio.model', {
    in: v.object({ environment: path, command: v.pipe(v.string(), v.maxLength(1000000)) }),
    out: v.string()
  }),
  /** Das Fenster zeigt das Studio; der Stand kommt über `snapshot`. */
  show: request('studio.show', { in: none, out: nothing, reads: true }),
  snapshot: event('studio.snapshot', snapshot, { role: 'state' }),
  /**
   * Legt einen Prototyp an. Die ID entsteht einmal je Absicht in der
   * Oberfläche; ein zweiter Aufruf mit ihr bekommt `exists` (S7). Die
   * Verknüpfung mit dem Standard setzt der Hauptprozess (D11), nie die Oberfläche.
   * Nur eine Fassung der Ideation nennt ihr Designsystem (design-systems/11,
   * D19): `designSystem` verknüpft mit ihm, wenn es es gibt (sonst `missing`),
   * `null` („Keins“) mit keinem; ohne das Feld gilt der Standard, aber nur
   * für einen Prototyp ohne Quelle: Eine geöffnete Datei bleibt ohne (D37).
   */
  create: request('studio.create', {
    in: v.object({
      id: prototypeId,
      name: prototypeNameSchema,
      source: v.nullable(prototypeSourceSchema),
      designSystem: v.optional(
        v.nullable(
          v.pipe(
            v.string(),
            v.check((id) => isStudioId('ds', id))
          )
        )
      )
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
