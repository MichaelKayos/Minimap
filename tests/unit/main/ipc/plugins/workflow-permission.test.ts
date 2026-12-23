import { createExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { readManifest } from '@src/shared/extension-api/manifest'
import { fakeConnection } from '@tests/fakes/connection'
import { probeManifest } from '@tests/support/user-probe'
import { it, expect, vi } from 'vitest'
import { createInterceptors } from '@src/main/workflows/intercept/registry'
import { setup, value } from '../../workflows/monitor/intercept-harness'

it('wartet auf das Register, hält nach Hostwechsel erneut an und startet erst nach Freigabe', async () => {
  const read = readManifest(probeManifest('wache', { intercepts: { run: { reasons: [] } } }))
  if ('reason' in read) throw new Error(read.reason)
  let resume!: () => void
  const waiting = new Promise<void>((resolve) => {
    resume = resolve
  })
  const host = createExtensionHost({
    start: () => ({ dispose: vi.fn(), onExit: vi.fn() }),
    parts: async () => {
      await waiting
      return [{ key: 'wache', id: 'wache', manifest: read.manifest, code: 'v1' }]
    },
    safeMode: false,
    disabled: () => [],
    notify: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  try {
    const ready = host.refresh()
    const { start, seen, last, monitor } = setup(
      createInterceptors(
        () => host.interceptors(),
        () => ready
      )
    )
    const pending = start()
    await Promise.resolve()
    expect(seen).toEqual([])
    resume()
    await ready
    const first = fakeConnection('extension-host:1', 'extension-host')
    host.opened(first)
    const runId = await pending
    expect(last(runId)?.interventions).toMatchObject([{ interceptor: 'wache', failure: 'permission' }])
    expect(first.send).not.toHaveBeenCalled()
    const approve = (sequence: number, authorize = 'wache') =>
      monitor.control({ kind: 'intercept', runId, sequence, authorize })
    expect(await approve(1, 'fremd')).toEqual({ reason: 'denied' })
    const next = fakeConnection('extension-host:2', 'extension-host')
    host.opened(next)
    value(await approve(1))
    expect(last(runId)).toMatchObject({ sequence: 2, kind: 'intercepted', interventions: [{ failure: 'permission' }] })
    expect(next.send).not.toHaveBeenCalled()
    expect(seen).toEqual([])
    const approved = approve(2)
    await vi.waitFor(() => expect(next.send).toHaveBeenCalledTimes(1))
    host.reply(0, { output: { allow: true } }, next)
    value(await approved)
    await vi.waitFor(() => expect(seen).toHaveLength(1))
  } finally {
    host.dispose()
  }
})

it('verwirft beim Entzug die ausstehende Aufgabenantwort vor dem Ausführungsadapter', async () => {
  const read = readManifest(probeManifest('wache', { intercepts: { task: { reasons: [] } } }))
  if ('reason' in read) throw new Error(read.reason)
  let allowed = true
  const host = createExtensionHost({
    start: () => ({ dispose: vi.fn(), onExit: vi.fn() }),
    parts: async () => [{ key: 'wache', id: 'wache', manifest: read.manifest, code: 'v1' }],
    mayIntercept: () => allowed,
    safeMode: false,
    disabled: () => [],
    notify: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  try {
    await host.refresh()
    const connection = fakeConnection('extension-host:1', 'extension-host')
    host.opened(connection)
    const { start, seen, last, monitor } = setup(createInterceptors(() => host.interceptors()))
    const runId = await start()
    await vi.waitFor(() => expect(last(runId)?.interventions?.at(-1)?.failure).toBe('permission'))
    const sequence = last(runId)!.sequence
    value(await monitor.control({ kind: 'intercept', runId, sequence, authorize: 'wache' }))
    await vi.waitFor(() => expect(connection.send).toHaveBeenCalledTimes(1))
    allowed = false
    host.reply(0, { output: { allow: true } }, connection)
    await vi.waitFor(() => expect(last(runId)?.interventions?.at(-1)?.failure).toBe('crash'))
    expect(last(runId)?.blockedBy).toBe('interceptor')
    expect(seen).toEqual([])
  } finally {
    host.dispose()
  }
})
