/**
 * Vertrag für `ENVIRONMENT.md` (ADR 0038): der Stand der Datei der Umgebung des Fensters als Ereignis, der Diff vor
 * dem Schreiben und das Schreiben nach Bestätigung, gegen den gelesenen Stand. Die Umgebung ist die des Fensters,
 * nie ein Pfad aus der Anfrage.
 */
import * as v from 'valibot'
import {
  ENVIRONMENT_PROBLEMS,
  ENVIRONMENT_WRITE_REASONS,
  FIELD_KEYS,
  LIMITS,
  type EnvironmentFields,
  type EnvironmentFileState
} from '../environment-file/model'
import { diffView } from './git'
import { event, message, none, request, schemaOf } from './define'

const version = v.pipe(v.string(), v.maxLength(128))
const docPath = v.exactOptional(v.pipe(v.string(), v.maxLength(LIMITS.path)))
const text = (max: number) => v.nullable(v.pipe(v.string(), v.maxLength(max)))

const fields = schemaOf<EnvironmentFields>()(
  v.strictObject({
    name: text(LIMITS.text),
    docs: v.strictObject({
      product: docPath,
      glossary: docPath,
      decisions: docPath,
      design: docPath,
      architecture: docPath
    }),
    backlog: text(LIMITS.path),
    whiteboards: v.exactOptional(text(LIMITS.path)),
    setup: v.pipe(v.array(v.pipe(v.string(), v.maxLength(LIMITS.text))), v.maxLength(LIMITS.setup))
  })
)

const state = schemaOf<EnvironmentFileState>()(
  v.variant('state', [
    v.object({ state: v.literal('missing') }),
    v.object({ state: v.literal('valid'), fields, invalid: v.array(v.picklist(FIELD_KEYS)), version }),
    v.object({ state: v.literal('invalid'), problem: v.picklist(ENVIRONMENT_PROBLEMS), version: v.nullable(version) })
  ])
)

/** Was geschrieben werden soll: `version` `null` legt die Datei an und überschreibt nie eine vorhandene. */
const change = v.strictObject({ fields, version: v.nullable(version) })
const reason = v.object({ reason: v.picklist(ENVIRONMENT_WRITE_REASONS) })

export const environmentFile = {
  /** Ab jetzt meldet `state` den Stand der Datei der Umgebung dieses Fensters, sofort und nach jeder Änderung. */
  watch: message('environment-file.watch', { in: none, reads: true }),
  unwatch: message('environment-file.unwatch', { in: none, reads: true }),
  state: event('environment-file.state', v.object({ revision: v.number(), state }), { role: 'state' }),
  /** Die Felder einer neuen Datei aus dem, was im Ordner liegt. Liest nur. */
  proposal: request('environment-file.proposal', { in: none, out: v.union([fields, reason]), reads: true }),
  /** Der Diff, wenn diese Felder geschrieben würden. Liest nur. */
  preview: request('environment-file.preview', {
    in: change,
    out: v.union([v.object({ diff: diffView }), reason]),
    reads: true
  }),
  /** Schreibt nach dem gezeigten Diff, gegen den Stand, den das Fenster gelesen hat. */
  save: request('environment-file.save', { in: change, out: v.union([v.object({ ok: v.literal(true) }), reason]) })
}
