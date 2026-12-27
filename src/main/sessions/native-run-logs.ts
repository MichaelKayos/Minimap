import { defaultPolicy, excluded, type LogPolicy } from '../../shared/sessions/log-policy'
import { retentionPlan, prune } from './log-retention'
import { fileEvidence } from './native-review'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { diffLimit, previewDiff, type SavedDiff } from '../../shared/sessions/native-diff'
import type { ChangeFile } from '../../shared/sessions/native-changes'
import type { NativeEntry } from './native-store'
import type { NativeObserver } from './native-observer'
import type { NativeConversation } from './native-conversation'
import type { NativeReply } from '../ports/native-agent-provider'

type Lookup = (root: AbsolutePath, id: SessionId) => NativeReply<Pick<NativeConversation, 'entry' | 'evidence'>>
function retain(entry: NativeEntry, commandId: string, item: ChangeFile) {
  if (item.origin !== 'agent' || item.sequence === null) return false
  const log = (entry.verifiedDiffs ??= [])
  let turn = log.find((row) => row.commandId === commandId)
  if (!turn) {
    turn = { commandId, files: [] }
    log.push(turn)
  }
  const view = previewDiff(item, diffLimit)
  const previous = turn.files.find((file) => file.path === view.path)
  if (previous && previous.sequence >= item.sequence) return false
  const next = turn.files.filter((file) => file !== previous)
  const change: SavedDiff['files'][number] = { ...view, verified: true, sequence: item.sequence }
  next.push(change)
  turn.files = bounded(next)
  return true
}

function bounded(files: SavedDiff['files']) {
  let remaining = diffLimit
  return files
    .sort((a, b) => a.sequence - b.sequence)
    .slice(-64)
    .map((file) => {
      const patch = file.patch.slice(0, remaining)
      remaining -= patch.length
      return { ...file, patch, clipped: file.clipped || patch.length < file.patch.length }
    })
}

/** Das Journal gehört der Session. Späte Prüfungen dürfen gelöschte oder ersetzte Sessions nie zurückbringen. */
export function createRunLogs(
  find: Lookup,
  save: (later: boolean, entry: NativeEntry) => unknown,
  entries: (root: AbsolutePath) => NativeReply<NativeEntry[]>
) {
  let policy: (() => boolean) | undefined
  const pending = new Map<Promise<void>, AbsolutePath>()
  let rules: (root: string) => LogPolicy = defaultPolicy
  function retainRunLogs(enabled: () => boolean, settings: (root: string) => LogPolicy = defaultPolicy) {
    rules = settings
    policy = enabled
    return {
      dispose() {
        if (policy === enabled) {
          policy = undefined
          rules = defaultPolicy
        }
      }
    }
  }
  const enabled = () => policy?.() ?? false
  function trim(root: AbsolutePath) {
    const limits = rules(root)
    if (!limits.days && !limits.bytes) return
    const all = entries(root)
    if ('value' in all)
      prune(all.value, retentionPlan(all.value, { ...limits, global: [], patterns: [] }, [], Date.now()).rows)
  }
  async function capture(
    root: AbsolutePath,
    id: SessionId,
    event: Extract<Parameters<NativeObserver>[1], { kind: 'tool' }>
  ) {
    const { sequence } = event
    const found = find(root, id)
    if ('reason' in found) return
    const { entry, evidence } = found.value
    const path = fileEvidence(entry.cwd, event)?.entry
    if (!path) return
    const previous = event.tool.previous
      ? fileEvidence(entry.cwd, { ...event, tool: { ...event.tool, target: event.tool.previous } })?.entry
      : undefined
    if (excluded(rules(root), path, previous)) {
      ;(entry.omittedDiffs ??= []).push(sequence)
      save(false, entry)
      return
    }
    const command = entry.conversation.history.at(-1)?.commandId
    if (!command) return
    const data = await evidence(command, sequence, 'latest-file')
    const file = data?.files.find((item) => item.sequence === sequence)
    if (!file || !enabled()) return
    const live = find(root, id)
    if ('reason' in live || live.value.entry !== entry || excluded(rules(root), path, previous)) return
    if (retain(entry, command, file)) {
      trim(root)
      save(false, entry)
    }
  }
  const observe: NativeObserver = ({ environment }, event) => {
    if (event.kind !== 'tool' || event.tool.action !== 'file' || event.tool.status !== 'completed') return
    if (event.tool.provenance === 'proposal' || !enabled()) return
    const task = capture(environment, event.sessionId, event)
    pending.set(task, environment)
    const release = () => pending.delete(task)
    void task.then(release, release)
  }
  function flush() {
    if (pending.size) return Promise.allSettled(pending.keys()).then(() => undefined)
  }
  return {
    observe,
    enabled,
    retainRunLogs,
    flush,
    busy: (root: AbsolutePath) => Array.from(pending.values()).includes(root)
  }
}
