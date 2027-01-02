import { readRoutineReply } from '@src/main/providers'
import { createStateSource } from '@src/main/page/state-source'
import { vi } from 'vitest'
import * as v from 'valibot'
import { createRoutines } from '@src/main/device-sessions'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import type { RoutineConfig, RoutineReply } from '@src/shared/remote/routines'
import { instanceId } from '@src/shared/sessions/provider-target'

export const root = absolutePath('/work/demo')
export const config: RoutineConfig = {
  name: 'Summary',
  capabilityProfile: 'read-only',
  prompt: 'Summarise',
  input: 'Notes',
  agent: '',
  trigger: 'ticket.created',
  time: '09:00',
  enabled: true
}
export function first(reply: RoutineReply) {
  if (!('rows' in reply) || !reply.rows[0]) throw new Error(JSON.stringify(reply))
  return reply.rows[0]
}
export async function setup(
  settings = config,
  options: Partial<Parameters<typeof createRoutines>[0]> = {},
  existing = false,
  owner = 'phone'
) {
  vi.useFakeTimers()
  let content: Record<string, unknown> | undefined
  let fail = false
  let hear: (event: CoreEvent) => void = () => {}
  const prompts: string[] = []
  const publish = vi.fn()
  const stop = vi.fn()
  const raw = createRoutines({
    devices: { list: () => [{ id: 'phone', start: true, control: true }], onChange: () => () => {} },
    folders: { claimWriter: async () => ({ value: { dispose() {} } }) },
    readRoutineReply,
    checks: createStateSource<[]>(),
    changes: createStateSource<[]>(),
    file: {
      read: () => ({ ok: true, value: content }),
      update(change) {
        if (fail) return { ok: false, reason: 'io' }
        content = JSON.parse(JSON.stringify(change(content)))
        return { ok: true }
      }
    },
    open: () => [root],
    signalFor: () => new AbortController().signal,
    closed: async () => false,
    agents: () => undefined,
    accounts: { of: () => v.parse(instanceId, 'claude'), hold: async () => undefined, stopIn: () => undefined },
    turnsFor: (id) =>
      id !== 'claude'
        ? undefined
        : {
            current: () => true,
            turns: {
              async *startTurn(input) {
                prompts.push(input.prompt)
                yield { kind: 'result', decision: { kind: 'reply', body: 'Answer' } }
              }
            }
          },
    lease: (_id, work) => work(),
    policy: { allows: (_, use) => use.autonomous === true },
    events: { publish },
    feed: {
      every(handler) {
        hear = handler
        return stop
      }
    },
    ...options
  })
  const service = {
    ...raw,
    order: (
      path: typeof root,
      action: Parameters<typeof raw.order>[1],
      allowed = () => true,
      device = owner,
      request?: string
    ) => raw.order(path, action, allowed, device, request)
  }
  const { id, revision } = first(
    await service.order(root, existing ? { kind: 'list' } : { kind: 'save', config: settings })
  )
  const target = { id, revision }
  const latest = async () => first(await service.order(root, { kind: 'list' })).runs[0]
  const ticket = (environment: string) =>
    hear({
      name: 'ticket.created',
      id: eventIdOf('boot', 1),
      at: Date.now(),
      payload: { environment, ticket: 'notes.md' }
    })
  return {
    service,
    target,
    latest,
    ticket,
    publish,
    prompts,
    stop,
    withoutLastFinished() {
      const rows = v.parse(v.array(v.record(v.string(), v.unknown())), content?.['rows'])
      for (const row of rows) delete row['lastFinished']
      content = { ...content, rows }
    },
    failWrite: () => {
      fail = true
    }
  }
}
