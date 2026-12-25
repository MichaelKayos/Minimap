import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_FILES } from '@src/main/ports/app-data'
import { environment, harness, ok } from './trigger-harness'

/** Der Auslöser auf `ready-for-agent` fragt vor dem Start den Anschluss, der Tickets reserviert (workflows/28). */

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'ticket-claim-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const path = '.scratch/f/issues/01-t.md'
async function setup(trigger: Record<string, unknown> = { kind: 'ticket', path }) {
  const flow = harness(directory, trigger)
  const dispose = vi.fn()
  flow.claims.claim.mockResolvedValue({ dispose })
  ok(await flow.activate())
  const become = (stamp: string) => {
    flow.source.stamp = stamp
    return flow.deliver('ticket.changed', { environment, ticket: path })
  }
  const entry = () => ok(flow.monitor.triggers.status()).entries[0]
  return { flow, dispose, become, entry }
}

describe('Reservierung des Tickets vor dem Lauf', () => {
  it('reserviert das Ticket und gibt es erst frei, wenn der Lauf im Journal steht', async () => {
    const { flow, dispose, become, entry } = await setup()
    let runsAtRelease = 0
    dispose.mockImplementation(() => (runsAtRelease = flow.list().length))
    await become('ready')
    expect(flow.claims.claim).toHaveBeenCalledWith(path)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(runsAtRelease).toBe(1)
    expect(entry()).not.toHaveProperty('notStarted')
  })

  it('startet nichts, wenn das Ticket gehalten wird, und nennt den Grund bis zum nächsten Start', async () => {
    const { flow, become, entry } = await setup()
    flow.claims.claim.mockResolvedValueOnce({ reason: 'held' })
    await become('ready')
    expect(flow.list()).toEqual([])
    expect(entry()).toMatchObject({ status: 'active', notStarted: 'held' })
    // Das Ereignis ist verbraucht: Ein weiteres ohne neuen Zustand holt den Lauf nicht nach.
    await become('ready')
    expect(flow.list()).toEqual([])
    // Das Wort steht nicht in der Ablage: Eine ältere App läse sie mit einem fremden Feld gar nicht.
    expect(readFileSync(join(directory, APP_FILES.workflowTriggers), 'utf8')).not.toContain('notStarted')
    await become('other')
    await become('ready')
    expect(flow.list()).toHaveLength(1)
    expect(entry()).not.toHaveProperty('notStarted')
  })

  it('verbraucht das Ereignis nicht, solange der Stand unbekannt ist, und startet einmal, sobald er bekannt ist', async () => {
    const { flow, become, entry } = await setup()
    flow.claims.claim.mockResolvedValue({ reason: 'unknown' })
    await become('ready')
    await flow.monitor.listed()
    expect(flow.list()).toEqual([])
    expect(entry()).toMatchObject({ status: 'active', notStarted: 'unknown' })
    flow.claims.claim.mockResolvedValue({ dispose: vi.fn() })
    await Promise.all([flow.monitor.listed(), flow.monitor.listed()])
    expect(flow.list()).toHaveLength(1)
    expect(entry()).not.toHaveProperty('notStarted')
    const { reads } = flow.source
    await flow.monitor.listed()
    expect(flow.source.reads).toBe(reads)
  })

  it('nennt einen anderen Rechner als Halter und verbraucht das Ereignis', async () => {
    const { flow, become, entry } = await setup()
    flow.claims.claim.mockResolvedValueOnce({ reason: 'remote' })
    await become('ready')
    await flow.monitor.tick()
    await flow.monitor.listed()
    expect(flow.list()).toEqual([])
    expect(entry()).toMatchObject({ status: 'active', notStarted: 'remote' })
  })

  it('wartet auf einen Autopiloten ohne Fenster und fragt mit der Uhr nach, bis das Ticket frei ist', async () => {
    const { flow, become, entry } = await setup()
    flow.claims.claim.mockResolvedValue({ reason: 'headless' })
    await become('ready')
    await flow.monitor.tick()
    expect(flow.list()).toEqual([])
    expect(entry()).toMatchObject({ status: 'active', notStarted: 'headless' })
    flow.claims.claim.mockResolvedValue({ dispose: vi.fn() })
    await flow.monitor.tick()
    expect(flow.list()).toHaveLength(1)
    expect(entry()).not.toHaveProperty('notStarted')
    const { reads } = flow.source
    await flow.monitor.tick()
    expect(flow.source.reads).toBe(reads)
  })

  it('holt den Start nach einem Neustart der App beim Öffnen nach', async () => {
    const { flow, become } = await setup()
    flow.claims.claim.mockResolvedValueOnce({ reason: 'unknown' })
    await become('ready')
    await flow.fresh().open()
    expect(flow.list()).toHaveLength(1)
  })

  it('wartet nicht weiter, wenn das Ticket inzwischen nicht mehr bereit ist', async () => {
    const { flow, become, entry } = await setup()
    flow.claims.claim.mockResolvedValueOnce({ reason: 'unknown' })
    await become('ready')
    flow.source.stamp = 'baseline'
    await flow.monitor.listed()
    expect(flow.list()).toEqual([])
    expect(entry()).not.toHaveProperty('notStarted')
  })

  it('gibt das Ticket nach einem gescheiterten Start frei', async () => {
    const { flow, dispose, become, entry } = await setup()
    flow.claims.claim.mockImplementationOnce(async () => {
      // Zwischen Reservierung und Start ändert sich die freigegebene Fassung.
      flow.document.file = 'changed'
      return { dispose }
    })
    await become('ready')
    expect(flow.list()).toEqual([])
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(entry()?.status).toBe('paused')
  })

  it('fragt vor dem Wiederholen einer gescheiterten Aufgabe und lehnt mit Grund ab, wenn das Ticket gehalten wird', async () => {
    const { flow, dispose, become } = await setup()
    vi.mocked(flow.actor.execute).mockResolvedValueOnce({ value: { kind: 'fail' } })
    await become('ready')
    const last = () => flow.list()[0]!.run.checkpoints.at(-1)!
    await vi.waitFor(() => expect(last().state.status).toBe('failed'))
    flow.claims.claim.mockClear()
    dispose.mockClear()
    const { runId } = flow.list()[0]!.run
    const { invocationId } = last().state.pending[0]!
    const retry = () => flow.monitor.control({ kind: 'retry', runId, sequence: last().sequence, invocationId })
    flow.claims.claim.mockResolvedValueOnce({ reason: 'held' })
    expect(await retry()).toEqual({ reason: 'held' })
    flow.claims.claim.mockResolvedValueOnce({ reason: 'unknown' })
    expect(await retry()).toEqual({ reason: 'ticket-unknown' })
    flow.claims.claim.mockResolvedValueOnce({ reason: 'headless' })
    expect(await retry()).toEqual({ reason: 'ticket-unknown' })
    flow.claims.claim.mockResolvedValueOnce({ reason: 'remote' })
    expect(await retry()).toEqual({ reason: 'ticket-remote' })
    expect(last().state.status).toBe('failed')
    expect(await retry()).toEqual({ runId })
    expect(dispose).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(last().state.status).toBe('completed'))
  })

  it('steht sich beim Steuern nicht selbst im Weg: Ein Lauf, der sein Ticket hält, fragt nicht', async () => {
    const { flow, become } = await setup()
    vi.mocked(flow.actor.execute).mockReturnValue(new Promise(() => {}))
    await become('ready')
    flow.claims.claim.mockClear()
    flow.claims.claim.mockResolvedValue({ reason: 'held' })
    const { runId, checkpoints } = flow.list()[0]!.run
    expect(await flow.monitor.control({ kind: 'stop', runId, sequence: checkpoints.length })).toEqual({ runId })
    expect(flow.claims.claim).not.toHaveBeenCalled()
  })

  it('lässt ein Ereignis hinter dem eigenen Lauf warten; ist dessen Aufgabe nach einem Neustart unklar, hält sie das Ticket', async () => {
    const { flow, become, entry } = await setup()
    vi.mocked(flow.actor.execute).mockReturnValue(new Promise(() => {}))
    await become('ready')
    flow.claims.claim.mockClear()
    flow.claims.claim.mockResolvedValue({ reason: 'held' })
    await become('other')
    await become('ready')
    await flow.monitor.tick()
    expect(flow.claims.claim).not.toHaveBeenCalled()
    expect(entry()).toMatchObject({ queued: 1 })
    expect(entry()).not.toHaveProperty('notStarted')
    const monitor = flow.fresh()
    await monitor.tick()
    expect(flow.list()).toHaveLength(1)
    expect(ok(monitor.triggers.status()).entries[0]).toMatchObject({ queued: 0, notStarted: 'held' })
  })

  it('fragt für andere Auslöser nicht', async () => {
    const { flow } = await setup({ kind: 'file', path: 'docs/a.md' })
    flow.source.stamp = 'new'
    await flow.deliver('files.changed', { environment, folder: 'docs' })
    expect(flow.list()).toHaveLength(1)
    expect(flow.claims.claim).not.toHaveBeenCalled()
  })
})
