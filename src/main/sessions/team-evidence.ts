import { openRequests } from '../../shared/sessions/native-session'
import { createHash } from 'node:crypto'
import type { ChangeFile, ChangeQuery } from '../../shared/sessions/native-changes'
import type { TeamMember, TeamEvidence } from '../../shared/sessions/native-team'
import type { NativeEntry } from './native-store'
type Item = TeamEvidence['items'][number]
const limit = 16000
const maxItems = 80

function add(items: TeamEvidence, key: unknown[], kind: Item['kind'], name: string, body: string, partial = false) {
  if (items.items.length >= maxItems) {
    items.partial = true
    return
  }
  const label = name.slice(0, 500)
  const text = body.slice(0, limit)
  const digest = createHash('sha256')
    .update(JSON.stringify([key, kind, name, body]))
    .digest('hex')
  items.items.push({ key: digest, kind, label, text, partial: partial || body.length > limit || name.length > 500 })
}
function changes(items: TeamEvidence, file: ChangeFile) {
  if (file.state === 'unavailable' || file.origin === 'mixed') {
    items.partial = true
    return
  }
  for (const [index, hunk] of file.hunks.entries()) {
    if (items.items.length >= maxItems) {
      items.partial = true
      break
    }
    const removed = hunk.removed.map((line) => '-' + line)
    const added = hunk.added.map((line) => '+' + line)
    add(
      items,
      [file.entry, file.version, index],
      'change',
      file.entry + ':' + hunk.start,
      [...removed, ...added].join('\n')
    )
  }
}
export function collectEvidence(entry: NativeEntry, query: ChangeQuery, files: ChangeFile[], partial: boolean) {
  const result: TeamEvidence = { items: [], partial }
  for (const file of files) changes(result, file)
  const history = entry.conversation.history
  const turns =
    query.scope === 'turn'
      ? [history.find((turn) => turn.commandId === query.commandId) ?? (!query.commandId ? history.at(-1) : undefined)]
      : history
  for (const turn of turns.slice().reverse()) {
    for (const event of turn?.events ?? []) {
      if (
        event.kind !== 'tool' ||
        event.tool.action !== 'command' ||
        !['completed', 'failed'].includes(event.tool.status)
      )
        continue
      const { target, status, exitCode, output } = event.tool
      add(
        result,
        [entry.conversation.snapshot.sequence, event.sequence],
        'check',
        target ?? event.tool.actionId,
        [status, exitCode, output?.text].filter((x) => x !== undefined).join('\n'),
        output?.truncated
      )
    }
  }
  return result
}

// Beim Abbruch zwischen Startbeleg und Löschen bleibt das leere Kind ohne eigenen Fehler zurück.
function unstarted({ parentLink, conversation }: NativeEntry, failures: NativeEntry['failedTeam']) {
  if (!parentLink || parentLink.failure || conversation.history.length || conversation.snapshot.phase === 'active')
    return
  return failures?.find(
    (row) => row.unstarted && row.id === parentLink.id && row.sessionId === conversation.snapshot.sessionId
  )
}

// Nur der beauftragte Lauf darf Ergebnisse liefern. Weitere Gespräche im Kind bleiben privat.
export function member(entry: NativeEntry, failures?: NativeEntry['failedTeam']): TeamMember | undefined {
  const link = entry.parentLink
  if (!link || !(link.kind === 'task' || link.kind === 'review')) return
  const { snapshot, history } = entry.conversation
  const rejected = unstarted(entry, failures)
  if (rejected) return rejected
  const turn = history.find((row) => row.commandId === link.id)
  const started = turn?.events.find((event) => event.kind === 'started')
  const active = snapshot.phase === 'active' && snapshot.runId === started?.runId ? snapshot : undefined
  const info: TeamMember = {
    id: link.id,
    kind: link.kind,
    sessionId: snapshot.sessionId,
    providerId: snapshot.providerId,
    cwd: entry.cwd,
    title: entry.title ?? '',
    state: link.failure ? 'failed' : 'unknown',
    pending: active ? openRequests(active).length : 0,
    activity: '',
    result: '',
    partial: false,
    files: []
  }
  if (link.failure) info.failure = link.failure
  if (active) {
    info.runId = active.runId
    info.state = openRequests(active).length ? 'waiting' : 'running'
  }
  summarize(turn?.events ?? [], info)
  return info
}
function activity(
  tool: Extract<NativeEntry['conversation']['history'][number]['events'][number], { kind: 'tool' }>['tool'],
  info: TeamMember,
  files: Set<string>
) {
  const { action, target, status } = tool
  info.activity = target?.slice(0, 500) ?? ''
  if (target && action === 'file' && status === 'completed') files.add(target)
}
function summarize(events: NativeEntry['conversation']['history'][number]['events'], info: TeamMember) {
  const files = new Set<string>()
  for (const event of events) {
    if (event.kind === 'text-delta') {
      if (info.result.length + event.text.length > limit) info.partial = true
      info.result += event.text.slice(0, limit - info.result.length)
    }
    if (event.kind === 'tool') activity(event.tool, info, files)
    if (event.kind === 'failed') info.failure = event.reason
    if (event.kind === 'completed' || event.kind === 'interrupted' || event.kind === 'failed') info.state = event.kind
  }
  info.files = [...files]
}
