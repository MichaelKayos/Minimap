/**
 * `ENVIRONMENT.md` der Umgebung (ADR 0038): lesen, je Fenster beobachten und nach dem gezeigten Diff schreiben.
 * Beobachtet wird mit dem Wächter nur der Wurzelordner, Tiefe 0, nur diese Datei (`follow`, architecture/91).
 * Geschrieben wird nur gegen den Stand, den das Fenster gelesen hat; `version` `null` legt an und überschreibt nie.
 */
import { type AbsolutePath, childEntry, ROOT_ENTRY, type EntryPath } from '../../shared/brands'
import { environmentFile as contract } from '../../shared/contract/environment-file'
import { newEnvironmentText, withFields } from '../../shared/environment-file/edit'
import {
  ENVIRONMENT_FILE,
  type DocKey,
  type EnvironmentFields,
  type EnvironmentFileState,
  type EnvironmentProblem,
  type FieldKey,
  type EnvironmentWriteReason
} from '../../shared/environment-file/model'
import { fieldsValid, readEnvironmentText } from '../../shared/environment-file/read'
import type { DiffView } from '../../shared/git/diff-lines'
import { follow, type Follower } from '../../shared/util/follow'
import { lineDiff } from '../../shared/util/line-diff'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import { publish } from '../page/publish'
import type { Connection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatch, FileWatcher } from '../ports/file-watcher'
import type { Logger } from '../ports/logger'

/** So lange sammelt der Wächter Meldungen, bevor er liest. */
const COLLECT_MS = 100

type Files = Pick<EnvironmentFiles, 'readText' | 'kind' | 'update'>

/** Warum die Datei nicht zu lesen ist; ein Verweis an ihrer Stelle zählt als `outside`. */
const READ_PROBLEMS: Partial<Record<string, EnvironmentProblem>> = { outside: 'outside', 'too-large': 'too-large' }

/** Der Stand der Datei mit ihrem Text. */
async function readFile(
  files: Files,
  environment: AbsolutePath
): Promise<{ state: EnvironmentFileState; text?: string }> {
  const read = await files.readText(environment, ENVIRONMENT_FILE)
  if ('reason' in read) {
    const there = typeof (await files.kind(environment, ENVIRONMENT_FILE, { follow: false })) === 'string'
    if (!there) return { state: { state: 'missing' } }
    const problem = READ_PROBLEMS[read.reason] ?? (read.reason === 'missing' ? 'outside' : 'unreadable')
    return { state: { state: 'invalid', problem, version: null } }
  }
  const parsed = readEnvironmentText(read.text)
  const state: EnvironmentFileState =
    parsed.kind === 'ok'
      ? { state: 'valid', fields: parsed.fields, invalid: parsed.invalid, version: read.version }
      : { state: 'invalid', problem: parsed.problem, version: read.version }
  return { state, text: read.text }
}

/** Was eine neue Datei unter `docs` nennt, wenn es dort liegt. */
const DOC_GUESSES: [DocKey, EntryPath][] = [
  ['product', childEntry(ROOT_ENTRY, 'PRODUCT.md')],
  ['glossary', childEntry(ROOT_ENTRY, 'GLOSSARY.md')],
  ['decisions', childEntry(ROOT_ENTRY, 'docs', 'adr')],
  ['design', childEntry(ROOT_ENTRY, 'DESIGN.md')],
  ['architecture', childEntry(ROOT_ENTRY, 'docs', 'architecture.md')]
]
const BACKLOG = childEntry(ROOT_ENTRY, '.scratch')

const folderName = (environment: AbsolutePath): string => environment.split(/[\\/]/).filter(Boolean).at(-1) ?? ''

type Change = { fields: EnvironmentFields; version: string | null }

/** Ungültig gelesene Felder, die der Entwurf leer lässt: Sie bleiben in der Datei, wie sie stehen. */
function untouched(invalid: readonly FieldKey[], fields: EnvironmentFields): FieldKey[] {
  const empty: Record<FieldKey, boolean> = {
    name: fields.name === null,
    backlog: fields.backlog === null,
    whiteboards: !fields.whiteboards,
    setup: fields.setup.length === 0,
    docs: Object.values(fields.docs).every((value) => !value)
  }
  return invalid.filter((key) => empty[key])
}
type Written = { text: string } | { reason: EnvironmentWriteReason }

/** Der Text nach dem Schreiben, gegen den gelesenen Stand, ohne zu schreiben. */
function nextText(current: string | undefined, change: Change, title: string): Written {
  if (!fieldsValid(change.fields)) return { reason: 'invalid-fields' }
  if (change.version === null) {
    return current === undefined ? { text: newEnvironmentText(change.fields, title) } : { reason: 'exists' }
  }
  if (current === undefined) return { reason: 'changed' }
  // Eine ungültige Datei schreibt Minimap nicht, auch wenn das Fenster es versucht (ADR 0038).
  const read = readEnvironmentText(current)
  if (read.kind === 'problem') return { reason: 'invalid-head' }
  const text = withFields(current, change.fields, untouched(read.invalid, change.fields))
  // Auch der eigene Text muss sich wieder lesen lassen, etwa wenn der Kopf über die Grenze wächst.
  return text === undefined || readEnvironmentText(text).kind === 'problem' ? { reason: 'invalid-head' } : { text }
}

const WRITE_REASONS: Partial<Record<string, EnvironmentWriteReason>> = {
  changed: 'changed',
  exists: 'exists',
  missing: 'changed',
  outside: 'refused'
}

/** Die Datei je Fenster: höchstens ein Wächter, er endet mit dem Fenster oder beim nächsten `watch`. */
class FileOfWindow implements Disposable {
  follower: Follower | undefined
  watch: FileWatch | undefined
  revision = 0

  dispose(): void {
    this.follower?.close()
    this.watch?.close()
    this.follower = undefined
    this.watch = undefined
  }
}

interface EnvironmentFileParts {
  files: Files
  watcher: FileWatcher
  scopeOf: ScopeOf
  log: Pick<Logger, 'error'>
}

export function createEnvironmentFile({ files, watcher, scopeOf, log }: EnvironmentFileParts) {
  const windows = new WindowPart<FileOfWindow>()

  /** Ab jetzt meldet das Fenster den Stand der Datei, sofort und nach jeder Änderung. */
  function watch(environment: AbsolutePath, connection: Connection): void {
    const part = windows.of(scopeOf(connection), () => new FileOfWindow())
    part.dispose()
    const follower = follow<EnvironmentFileState>({
      read: async () => (await readFile(files, environment)).state,
      same: (previous, next) => JSON.stringify(previous) === JSON.stringify(next),
      publish: (state, revision) => publish(connection, contract.state, { revision, state }),
      revision: () => ++part.revision,
      collectMs: COLLECT_MS,
      failed: (error) => log.error('ENVIRONMENT.md ließ sich nicht lesen', { error })
    })
    part.follower = follower
    part.watch = watcher.watch(
      environment,
      { depth: 0, keep: [{ depth: 0, name: 'ENVIRONMENT.md' }] },
      (event) => {
        if (event.kind === 'touched' || event.kind === 'rescan') follower.touch()
      },
      { environment, owner: 'environment-file' }
    )
    void follower.refresh()
  }

  /** Das Fenster zeigt die Datei nicht mehr: Wächter und Lesen enden. */
  function unwatch(connection: Connection): void {
    windows.of(scopeOf(connection), () => new FileOfWindow()).dispose()
  }

  /** Die Felder einer neuen Datei aus dem, was im Ordner liegt. */
  async function proposal(environment: AbsolutePath): Promise<EnvironmentFields> {
    const kinds = await Promise.all(DOC_GUESSES.map(([, entry]) => files.kind(environment, entry)))
    const docs: EnvironmentFields['docs'] = {}
    DOC_GUESSES.forEach(([key, entry], at) => {
      if (kinds[at] === 'file' || kinds[at] === 'folder') docs[key] = entry
    })
    const backlog = (await files.kind(environment, BACKLOG)) === 'folder' ? BACKLOG : null
    return { name: folderName(environment) || null, docs, backlog, whiteboards: null, setup: [] }
  }

  async function preview(
    environment: AbsolutePath,
    change: Change
  ): Promise<{ diff: DiffView } | { reason: EnvironmentWriteReason }> {
    const { state, text } = await readFile(files, environment)
    const version = state.state === 'missing' ? null : state.version
    if (change.version !== null && version !== change.version) return { reason: 'changed' }
    const next = nextText(text, change, change.fields.name ?? folderName(environment))
    return 'reason' in next ? next : { diff: lineDiff(text ?? '', next.text) }
  }

  async function save(
    environment: AbsolutePath,
    change: Change
  ): Promise<{ ok: true } | { reason: EnvironmentWriteReason }> {
    if (!fieldsValid(change.fields)) return { reason: 'invalid-fields' }
    let refusal: EnvironmentWriteReason | undefined
    const title = change.fields.name ?? folderName(environment)
    const result = await files.update(
      environment,
      ENVIRONMENT_FILE,
      (current) => {
        const next = nextText(current, change, title)
        if ('reason' in next) refusal = next.reason
        return 'text' in next ? next.text : undefined
      },
      { expect: change.version === null ? 'absent' : { version: change.version } }
    )
    if (refusal) return { reason: refusal }
    if ('reason' in result) return { reason: WRITE_REASONS[result.reason] ?? 'failed' }
    return { ok: true }
  }

  return { watch, unwatch, proposal, preview, save }
}

export type EnvironmentFile = ReturnType<typeof createEnvironmentFile>
