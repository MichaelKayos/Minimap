/**
 * Vertrag für die Release-Dateien unter `<Basisordner>/releases/plan/` (ADR 0042): ihr Stand als Ereignis, Anlegen und
 * Schreiben je mit dem Diff davor, gegen den gelesenen Stand (D8). Umgebung und Ordner sind die des Fensters, nie ein
 * Pfad aus der Anfrage. Werte prüft der Hauptprozess und nennt einen Grund; hier stehen nur Aufbau und Grenzen.
 */
import * as v from 'valibot'
import {
  MAX_RELEASE_BYTES,
  RELEASE_FOLDER_PROBLEMS,
  RELEASE_WRITE_REASONS,
  type NewRelease,
  type ReleaseChange,
  type ReleaseFile
} from '../releases/change'
import {
  RELEASE_FIELDS,
  RELEASE_INVALID_REASONS,
  RELEASE_STATUSES,
  type ReadRelease,
  type Release,
  type ReleaseCriterion,
  type ReleaseProblem
} from '../releases/model'
import { event, message, none, request, schemaOf } from './define'
import { diffView } from './git'
import { filledEntry, MAX_NAME, revision } from './values'

/** So viele Einträge hat eine Liste einer Änderung höchstens. */
const MAX_ENTRIES = 5_000
/** So viele Dateien ändert ein Schritt höchstens. */
const MAX_FILES = 200

const fixed = <const E extends v.ObjectEntries>(entries: E) => v.pipe(v.object(entries), v.readonly())
const list = <const S extends v.GenericSchema>(item: S) => v.pipe(v.array(item), v.readonly())
/** Eine Liste einer Änderung, veränderlich wie in `ReleaseFields`. */
const bounded = <const S extends v.GenericSchema>(item: S) => v.pipe(v.array(item), v.maxLength(MAX_ENTRIES))

const text = v.pipe(v.string(), v.maxLength(MAX_NAME))
const maybe = v.undefinedable(v.string())

const criterion = schemaOf<ReleaseCriterion>()(
  v.union([fixed({ title: text, ticket: text }), fixed({ title: text, done: v.boolean() })])
)

const release = schemaOf<Release>()(
  fixed({
    version: v.string(),
    name: maybe,
    plannedReleaseDate: maybe,
    releaseDate: maybe,
    status: v.picklist(RELEASE_STATUSES),
    scope: list(fixed({ kind: v.picklist(['epic', 'feature', 'ticket']), id: v.string() })),
    shipped: list(v.string()),
    criteria: list(criterion),
    followUps: list(v.string()),
    body: v.string()
  })
)

const problem = schemaOf<ReleaseProblem>()(
  v.union([
    fixed({ field: v.picklist(RELEASE_FIELDS), problem: v.literal('invalid') }),
    fixed({ field: v.picklist(RELEASE_FIELDS), problem: v.literal('invalid-entry'), entry: v.number() }),
    fixed({ field: v.literal('release_date'), problem: v.literal('missing') })
  ])
)

const read = schemaOf<ReadRelease>()(
  v.union([
    fixed({ state: v.literal('valid'), release }),
    fixed({ state: v.literal('partly-invalid'), release, problems: list(problem) }),
    fixed({
      state: v.literal('invalid'),
      reason: v.picklist(RELEASE_INVALID_REASONS)
    })
  ])
)

const file = schemaOf<ReleaseFile>()(
  fixed({ fileName: v.string(), path: filledEntry, hash: v.nullable(v.string()), read })
)

const newRelease = schemaOf<NewRelease>()(
  fixed({ version: text, name: v.nullable(text), plannedReleaseDate: v.nullable(text) })
)

const change = schemaOf<ReleaseChange>()(
  fixed({
    fileName: text,
    hash: v.pipe(v.string(), v.maxLength(128)),
    fields: fixed({
      name: v.exactOptional(v.nullable(text)),
      plannedReleaseDate: v.exactOptional(v.nullable(text)),
      releaseDate: v.exactOptional(v.nullable(text)),
      status: v.exactOptional(text),
      scope: v.exactOptional(bounded(fixed({ kind: text, id: text }))),
      shipped: v.exactOptional(bounded(text)),
      criteria: v.exactOptional(bounded(criterion)),
      followUps: v.exactOptional(bounded(text))
    }),
    releaseNotes: v.exactOptional(v.pipe(v.string(), v.maxLength(MAX_RELEASE_BYTES)))
  })
)
const changes = v.pipe(v.array(change), v.maxLength(MAX_FILES))

const fileDiff = v.object({ fileName: v.string(), diff: diffView })
const reason = v.picklist(RELEASE_WRITE_REASONS)
const refusal = v.object({ reason })
/** `fileName`: die Datei, an der es lag; `null`, wenn es an keiner einzelnen lag. */
const fileRefusal = v.object({ reason, fileName: v.nullable(v.string()) })

export const releases = {
  /** Ab jetzt meldet `state` den Stand der Release-Dateien dieses Fensters, sofort und nach jeder Änderung. */
  watch: message('releases.watch', { in: none, reads: true }),
  unwatch: message('releases.unwatch', { in: none, reads: true }),
  /** Ein Stand mit kleinerer `revision` als der letzte gilt nicht. */
  state: event(
    'releases.state',
    v.object({ revision, files: list(file), problem: v.nullable(v.picklist(RELEASE_FOLDER_PROBLEMS)) }),
    { role: 'state' }
  ),
  /** Der Diff eines neuen Releases. Liest nur. */
  previewCreate: request('releases.preview-create', {
    in: newRelease,
    out: v.union([fileDiff, refusal]),
    reads: true
  }),
  /** Legt nach dem gezeigten Diff `<version>.md` an, samt Ordner; überschreibt nie. */
  create: request('releases.create', {
    in: newRelease,
    out: v.union([v.object({ ok: v.literal(true), fileName: v.string() }), refusal])
  }),
  /** Je Datei der Diff, wenn diese Änderungen geschrieben würden, in ihrer Reihenfolge. Liest nur. */
  preview: request('releases.preview', {
    in: changes,
    out: v.union([v.object({ diffs: v.array(fileDiff) }), fileRefusal]),
    reads: true
  }),
  /**
   * Schreibt nach dem gezeigten Diff in der Reihenfolge der Änderungen, oder nichts, wenn sich eine Datei geändert hat.
   * Bricht es beim Schreiben ab, nimmt es Geschriebenes zurück; `written` nennt die Dateien, bei denen das nicht ging.
   */
  save: request('releases.save', {
    in: changes,
    out: v.union([
      v.object({ ok: v.literal(true) }),
      v.object({ ...fileRefusal.entries, written: v.array(v.string()) })
    ])
  })
}
