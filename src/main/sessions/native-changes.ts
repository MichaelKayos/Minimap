import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { EntryPath } from '../../shared/brands'
import type {
  ChangeAction,
  ChangeFile,
  ChangeQuery,
  ChangeRequest,
  NativeChangeSet
} from '../../shared/sessions/native-changes'
import type { NativeReply } from '../ports/native-agent-provider'
import type { GitPublishRequest, GitPublishOutcome, GitPublishStatus } from '../../shared/sessions/native-git'
import type { Disposable } from '../ports/disposable'
import type { IndexFile, NativeIndex } from '../ports/native-index'
import type { NativeEntry } from './native-store'
import type { ContextFiles } from './native-context'
import { fileEvidence } from './native-review'
import { checkpoints, workingText } from './native-checkpoints'
import { changeHunks, selectedText } from './change-hunks'

type History = NativeEntry['conversation']['history']
type Evidence = NonNullable<ReturnType<typeof fileEvidence>>
type Text = string | null
type Claim = (writer: boolean) => Promise<NativeReply<Disposable>>
const stale = { reason: 'invalid-input' } as const
const unsupported = { reason: 'unsupported' } as const
const busy = { reason: 'busy' } as const
const denied = { reason: 'permission-required' } as const
const maxFiles = 64
function state(before: Text, after: Text): ChangeFile['state'] {
  if (before === null) return 'added'
  return after === null ? 'deleted' : 'modified'
}
function file(
  entry: EntryPath,
  origin: ChangeFile['origin'],
  sequence: number | null,
  before: Text | undefined,
  after: Text | undefined,
  actions: ChangeAction[]
): ChangeFile {
  const version = createHash('sha256')
    .update(JSON.stringify([entry, origin, sequence, before, after, actions]))
    .digest('hex')
  if (before === undefined || after === undefined)
    return { entry, origin, sequence, version, before: null, after: null, state: 'unavailable', hunks: [], actions: [] }
  return {
    entry,
    origin,
    sequence,
    version,
    before,
    after,
    state: state(before, after),
    hunks: changeHunks(before, after),
    actions
  }
}
function grouped(cwd: NativeEntry['cwd'], history: History) {
  const groups = new Map<EntryPath, Evidence[]>()
  let partial = false
  for (const turn of history)
    for (const event of turn.events) {
      if (event.kind !== 'tool' || event.tool.status !== 'completed') continue
      if (event.tool.action === 'command') partial = true
      const item = fileEvidence(cwd, event)
      if (!item) continue
      const group = groups.get(item.entry) ?? []
      group.push(item)
      groups.set(item.entry, group)
    }
  return { groups, partial }
}
function selected(history: History, q: ChangeQuery) {
  if (q.scope !== 'turn') return history
  if (q.since) {
    const start = history.findIndex((turn) => turn.commandId === q.commandId)
    return start < 0 ? [] : history.slice(start)
  }
  return q.commandId ? history.filter((turn) => turn.commandId === q.commandId) : history.slice(-1)
}
async function ordinary(files: ContextFiles, cwd: NativeEntry['cwd'], entry: EntryPath) {
  if (!files.resolve || /(^|\/)\.git(\/|$)/i.test(entry)) return false
  const resolved = await files.resolve(cwd, entry)
  if (resolved.kind === 'absent') return resolved.path === join(cwd, entry)
  return resolved.kind === 'entry' && resolved.target === resolved.path && resolved.path === join(cwd, entry)
}
async function restore(files: ContextFiles, cwd: NativeEntry['cwd'], item: ChangeFile, text: Text) {
  const current = await workingText(files, cwd, item.entry)
  if (current === undefined || (current?.text ?? null) !== item.after || !(await ordinary(files, cwd, item.entry)))
    return false
  if (text === null)
    return !!current && (await files.remove?.(cwd, item.entry, { expect: { version: current.version } })) === 'removed'
  const result = await files.update?.(cwd, item.entry, () => text, {
    expect: current ? { version: current.version } : 'absent',
    maxBytes: 131072
  })
  return !!result && !('reason' in result)
}

export function nativeChanges(
  entry: NativeEntry,
  files: ContextFiles | undefined,
  index: NativeIndex | undefined,
  claim: Claim,
  blocked: () => boolean
) {
  const points = checkpoints(entry, files)
  /** Historische Prüfstände ohne Zugriff auf die heutige Arbeitskopie oder Schreibrechte. */
  async function evidence(commandId: string, revision: number, scope: 'turn' | 'latest-file' = 'turn') {
    const turn = entry.conversation.history.find((t) => t.commandId === commandId)
    if (!turn || turn.events.at(-1)?.sequence !== revision) return
    const { groups, partial } = grouped(entry.cwd, [turn])
    const changes = []
    for (const [path, events] of Array.from(groups).slice(-maxFiles)) {
      if (scope === 'latest-file' && events.at(-1)?.event.sequence !== revision) continue
      const pair = await points.collect(events)
      const verified = pair?.verified && events.every((item) => item.event.tool.provenance !== 'proposal')
      changes.push(
        file(
          path,
          verified ? 'agent' : 'mixed',
          events.at(-1)!.event.sequence,
          verified ? pair?.before : undefined,
          verified ? pair?.after : undefined,
          []
        )
      )
    }
    return { files: changes, partial: partial || groups.size > maxFiles }
  }
  // Ein von uns zurückgenommener Block ändert den erwarteten Endstand.
  // Nur exakt diese Folge von Werkzeugaktionen darf ihn weiterverwenden.
  const restored = new Map<string, Text>()
  function revision(path: EntryPath, sequence: number | null, before: Text) {
    return createHash('sha256')
      .update(JSON.stringify([path, sequence, before]))
      .digest('hex')
  }
  const { cwd } = entry
  let modifying = false

  async function recorded(events: Evidence[]) {
    const last = events.at(-1)!
    const path = last.entry
    const pair = await points.collect(events)
    if (pair) {
      const key = revision(path, last.event.sequence, pair.before)
      if (restored.has(key)) pair.after = restored.get(key) ?? null
    }
    const current = files && (await workingText(files, cwd, path))
    const matches = pair?.verified && current !== undefined && (current?.text ?? null) === pair.after
    const actions: ChangeAction[] = []
    if (matches && pair.before !== pair.after && files?.update && (await ordinary(files, cwd, path)))
      actions.push('revert')
    return file(path, matches ? 'agent' : 'mixed', last.event.sequence, pair?.before, pair?.after, actions)
  }

  async function workspace(item: IndexFile) {
    const path = item.entry
    const before = item.added ? null : await index?.read(cwd, path, item.staged ? 'head' : 'index')
    const after = await workingSide(item)
    const actions: ChangeAction[] = []
    if (before !== after && before !== undefined && after !== undefined) actions.push(item.staged ? 'unstage' : 'stage')
    return file(path, 'workspace', null, before, after, actions)
  }
  async function workingSide(item: IndexFile) {
    if (item.deleted) return null
    if (item.staged) return index?.read(cwd, item.entry, 'index')
    if (!files || !(await ordinary(files, cwd, item.entry))) return
    const content = await workingText(files, cwd, item.entry)
    return content ? index?.clean(cwd, item.entry, content.text) : undefined
  }

  async function list(q: ChangeQuery, only?: EntryPath): Promise<NativeReply<NativeChangeSet>> {
    const { history } = entry.conversation
    const result: NativeChangeSet = {
      cwd,
      files: [],
      partial: false,
      turns: history.map(({ commandId, prompt }) => ({ commandId, prompt: prompt.slice(0, 160) }))
    }
    if (q.scope === 'worktree') {
      const data = await index?.list(cwd)
      if (!data) return unsupported
      result.partial = data.partial
      const items = data.files.filter((item) => !only || item.entry === only)
      for (let i = 0; i < items.length; i += 4)
        result.files.push(...(await Promise.all(items.slice(i, i + 4).map(workspace))))
    } else {
      const { groups, partial } = grouped(cwd, selected(history, q))
      result.partial = partial || groups.size > maxFiles
      const items = Array.from(groups)
        .slice(-maxFiles)
        .filter(([path]) => !only || path === only)
      for (const [, events] of items) result.files.push(await recorded(events))
    }
    if (result.files.some((item) => item.state === 'unavailable')) result.partial = true
    return { value: result }
  }

  async function revert(item: ChangeFile, text: Text): Promise<NativeReply<true>> {
    if (!files || !(await restore(files, cwd, item, text))) return stale
    restored.set(revision(item.entry, item.sequence, item.before), text)
    if (restored.size > 32) restored.delete(restored.keys().next().value!)
    return { value: true }
  }
  async function modify(q: ChangeRequest, allowed: () => boolean): Promise<NativeReply<true>> {
    const fresh = await list(q, q.entry)
    if (!allowed()) return denied
    if ('reason' in fresh) return fresh
    const item = fresh.value.files.find((f) => f.entry === q.entry && f.version === q.version)
    if (!item || !item.actions.includes(q.action) || blocked()) return stale
    if (q.hunk !== undefined && !item.hunks[q.hunk]) return stale
    const text = selectedText(item.before, item.after, item.hunks, q.hunk, q.action !== 'stage')
    if (q.action === 'revert') return revert(item, text)
    const expected = q.action === 'stage' ? item.before : item.after
    if (!(await index?.apply(cwd, item.entry, expected, text))) return stale
    return { value: true }
  }
  async function changes(q: ChangeQuery) {
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      return await list(q)
    } finally {
      lease.value.dispose()
    }
  }
  async function gitStatus(base: string | null, allowed: () => boolean): Promise<NativeReply<GitPublishStatus>> {
    if (!allowed()) return denied
    const lease = await claim(false)
    if ('reason' in lease) return lease
    try {
      const state = index?.publish ? await index.publish.status(cwd, base) : unsupported
      return allowed() ? state : denied
    } finally {
      lease.value.dispose()
    }
  }
  async function write<T>(allowed: () => boolean, act: () => Promise<NativeReply<T>>): Promise<NativeReply<T>> {
    if (!allowed()) return denied
    if (modifying || blocked()) return busy
    modifying = true
    try {
      const lease = await claim(true)
      if ('reason' in lease) return lease
      try {
        if (!allowed()) return denied
        if (blocked()) return busy
        return await act()
      } finally {
        lease.value.dispose()
      }
    } finally {
      modifying = false
    }
  }
  return {
    changes,
    evidence,
    changeFile: (q: ChangeRequest, allowed = () => true) => write(allowed, () => modify(q, allowed)),
    gitStatus,
    gitAction: (q: GitPublishRequest, allowed: () => boolean) =>
      write<GitPublishOutcome>(allowed, async () =>
        index?.publish ? index.publish.act(cwd, q, allowed) : unsupported
      ),
    points,
    get modifying() {
      return modifying
    }
  }
}
