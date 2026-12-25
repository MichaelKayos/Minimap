/** Nachholtermine eines Zeitplans (workflows/74): Was zugesagt ist, startet, auch wenn der nächste Termin dazukommt. */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { WorkflowOutcome } from '@src/main/workflows'
import { harness, ok } from './trigger-harness'

vi.setConfig({ testTimeout: 20_000 })

const MINUTE = 60_000
let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'schedule-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

/** Ein Zeitplan, dessen Läufe erst enden, wenn der Test es sagt. */
async function setup(missed: string, limit = 3) {
  const context = harness(directory, { kind: 'schedule', minutes: 1, missed, limit })
  const { monitor, source, actor, list } = context
  const open: Array<() => void> = []
  vi.mocked(actor.execute).mockImplementation(
    () => new Promise<{ value: WorkflowOutcome }>((done) => void open.push(() => done({ value: { kind: 'complete' } })))
  )
  ok(await context.activate())
  const row = () => ok(monitor.triggers.status()).entries[0]
  const later = async (minutes: number) => {
    source.now += minutes * MINUTE
    await monitor.tick()
  }
  /** Beendet den laufenden Lauf und lässt den nächsten starten. */
  const finish = async () => {
    const before = list().length
    await vi.waitFor(() => expect(open).toHaveLength(before))
    open.at(-1)?.()
    await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('completed'))
    await monitor.tick()
  }
  const keys = () => list().map(({ run }) => Number(run.occurrence?.key) / MINUTE)
  const first = (row()?.next ?? 0) / MINUTE
  return { ...context, row, later, finish, keys, first }
}

it('startet alle zugesagten Termine nacheinander, auch wenn der nächste Termin dazwischenkommt', async () => {
  const { later, finish, keys, first, row } = await setup('bounded')
  await later(5)
  await later(1)
  expect(keys()).toHaveLength(1)
  for (let count = 0; count < 4; count++) await finish()
  // Fünf verpasst, die letzten drei zugesagt, danach der jüngste reguläre.
  expect(keys().toReversed()).toEqual([first + 2, first + 3, first + 4, first + 5])
  expect(row()).toMatchObject({ status: 'active' })
})

it('begrenzt, was wartet: Reguläre Termine ersetzen einander', async () => {
  const { later, finish, keys, first } = await setup('bounded')
  await later(5)
  for (let count = 0; count < 4; count++) await later(1)
  for (let count = 0; count < 5; count++) await finish().catch(() => undefined)
  expect(keys().toReversed()).toEqual([first + 2, first + 3, first + 4, first + 8])
})

it('hält auch den Termin, den ein Mensch zum Nachholen wählte', async () => {
  const { monitor, later, finish, keys, first, row } = await setup('ask')
  await later(1)
  await later(4)
  const waiting = row()
  if (!waiting) throw new Error('Aktivierung fehlt')
  ok(await monitor.triggers.catchUp({ file: waiting.file, decision: 'latest', next: waiting.next }))
  await later(1)
  for (let count = 0; count < 2; count++) await finish()
  expect(keys().toReversed()).toEqual([first, first + 4, first + 5])
})
