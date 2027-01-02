import type { sessionsStart, sessionsEnd, sessionsRename } from '../../../shared/agent-api/operations/manage-sessions'
import { createHash } from 'node:crypto'
import { isOwner } from '../../../shared/agent-api/caller'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import type { SessionRecord } from '../../../shared/sessions/session-record'
import { callerScope, type OperationHandler } from '../gate'
import { writerOf } from './turns'
import type { SessionReaders } from './handlers'

type Start = OperationHandler<typeof sessionsStart>
type Edit = OperationHandler<typeof sessionsEnd>
export interface SessionCommands {
  start(
    root: AbsolutePath,
    input: Parameters<Start['run']>[0]['input'],
    signal: AbortSignal,
    by?: string
  ): ReturnType<Start['run']>
  edit(
    root: AbsolutePath,
    row: SessionRecord,
    name?: string
  ): Promise<{ ok: true; value: { session: SessionId } } | { reason: 'unavailable' | 'session-busy' | 'not-found' }>
}
const unavailable = { reason: 'unavailable' } as const
const missing = { reason: 'not-found' } as const
const denied = { reason: 'not-owner' } as const
export function sessionCommands(parts?: SessionReaders) {
  async function find(root: AbsolutePath, id: SessionId) {
    if (parts?.lookup) return parts.lookup(root, id)
    await parts?.refresh(root)
    const row = parts?.register.get(id)
    return row?.place.environment === root ? row : undefined
  }
  const start: Start = {
    scope: callerScope,
    async run({ caller, input, signal, windowStart }) {
      if (windowStart) {
        if (
          !isOwner(caller) ||
          signal.aborted ||
          input.kind !== 'native' ||
          String(input.provider) !== windowStart.provider
        )
          return denied
        const reply = await windowStart.run(caller.environment, signal)
        windowStart.reply = reply
        return 'value' in reply ? { ok: true, value: { session: reply.value.snapshot.sessionId } } : unavailable
      }
      if (input.kind === 'native' && !input.prompt.trim() && !input.source) return { reason: 'no-history' as const }
      if (!parts?.commands) return unavailable
      const root = caller.environment
      if (input.source && !(await find(root, input.source))) return missing
      if (signal.aborted) return unavailable
      if (!input.request) return parts.commands.start(root, input, signal, writerOf(caller))
      const by = writerOf(caller)
      const request = createHash('sha256')
        .update(JSON.stringify([root, by, input.request]))
        .digest('hex')
      return parts.commands.start(root, { ...input, request }, signal, by)
    }
  }
  async function edit({ caller, input, signal }: Parameters<Edit['run']>[0], name?: string) {
    if (!parts?.commands) return unavailable
    const row = await find(caller.environment, input.session)
    if (!row) return missing
    if (signal.aborted) return unavailable
    if (name === undefined && row.holder === 'external' && !row.origin.catalogStart) return denied
    if (
      row.kind === 'shell' ||
      (row.kind === 'terminal' && row.lifecycle !== 'ended' && !isOwner(caller) && name !== undefined)
    )
      return denied
    return parts.commands.edit(caller.environment, row, name)
  }
  const end: Edit = { scope: callerScope, run: (request) => edit(request) }
  const rename: OperationHandler<typeof sessionsRename> = {
    scope: callerScope,
    run: (request) => edit(request, request.input.name)
  }
  return { 'sessions.start': start, 'sessions.end': end, 'sessions.rename': rename }
}
