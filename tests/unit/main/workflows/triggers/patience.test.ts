/**
 * Was sich gerade nicht sagen lässt, wartet, und das Ereignis bleibt; was so bleibt, setzt die Aktivierung mit einem Grund
 * aus (workflows/74).
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environment, harness, ok } from './trigger-harness'

vi.setConfig({ testTimeout: 20_000 })

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'patience-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const moved = { environment, ticket: '.scratch/a/issues/01-a.md', from: 'backlog', to: 'done' }

async function setup(trigger: Record<string, unknown> = { kind: 'event', event: 'ticket.moved' }) {
  const context = harness(directory, trigger)
  ok(await context.activate())
  const row = () => ok(context.monitor.triggers.status()).entries[0]
  const startsOnce = async () => {
    await context.monitor.tick()
    await vi.waitFor(() => expect(context.list()).toHaveLength(1))
    await context.monitor.tick()
    expect(context.list()).toHaveLength(1)
    expect(row()).toMatchObject({ status: 'active' })
  }
  return { ...context, row, startsOnce }
}
type Context = Awaited<ReturnType<typeof setup>>

describe('Vorübergehend', () => {
  it.each<[string, (context: Context) => void, (context: Context) => void]>([
    [
      'der Anbieter geprüft wird',
      ({ source }) => Object.assign(source, { connected: false, checking: true }),
      ({ source }) => Object.assign(source, { connected: true, checking: false })
    ],
    [
      'während der Prüfung ein anderer Anbieter einspringt',
      ({ source }) => Object.assign(source, { fingerprint: 'other', checking: true }),
      ({ source }) => Object.assign(source, { fingerprint: 'allowed', checking: false })
    ],
    [
      'die Datei der Fassung gesperrt ist',
      ({ source }) => void (source.broken = 'locked'),
      ({ source }) => void (source.broken = undefined)
    ],
    [
      'das Laufjournal nicht lesbar ist',
      ({ source }) => void source.unreadable.add('runs'),
      ({ source }) => source.unreadable.clear()
    ],
    [
      'die Freigaben nicht lesbar sind',
      ({ source }) => void source.unreadable.add('policy'),
      ({ source }) => source.unreadable.clear()
    ],
    [
      'die Aktivierungen nicht lesbar sind',
      ({ source }) => void source.unreadable.add('triggers'),
      ({ source }) => source.unreadable.clear()
    ]
  ])('wartet, solange %s, und startet danach einmal', async (_name, disturb, repair) => {
    const context = await setup()
    disturb(context)
    await context.deliver('ticket.moved', moved)
    await context.monitor.tick()
    repair(context)
    expect(context.list()).toHaveLength(0)
    expect(context.row()).toMatchObject({ status: 'active' })
    expect(context.row()).not.toHaveProperty('reason')
    await context.startsOnce()
  })

  it('verliert auch das Ereignis davor nicht, wenn ein späteres dazukommt', async () => {
    const context = await setup()
    context.source.broken = 'locked'
    await context.deliver('ticket.moved', moved)
    await context.deliver('ticket.moved', { ...moved, to: 'review' })
    context.source.broken = undefined
    await context.monitor.tick()
    await vi.waitFor(async () => {
      await context.monitor.tick()
      expect(context.list()).toHaveLength(2)
    })
  })

  it('liest einen Zustand, der gerade nicht lesbar ist, mit dem nächsten Takt noch einmal', async () => {
    const context = await setup({ kind: 'file', path: 'docs/a.md' })
    context.source.stamp = undefined
    await context.deliver('files.changed', { environment, folder: 'docs' })
    expect(context.row()).toMatchObject({ status: 'active' })
    context.source.stamp = 'new'
    await context.startsOnce()
  })
})

describe('Dauerhaft', () => {
  it.each<[string, (context: Context) => void]>([
    ['provider', ({ source }) => void (source.connected = false)],
    ['missing', ({ source }) => void (source.broken = 'missing')],
    ['missing', ({ source }) => void (source.broken = 'integrity')],
    ['version', ({ document }) => void (document.file = 'other')],
    [
      'unassigned',
      ({ document }) => {
        const start = document.definition.nodes[0]
        if (start) start.settings = { trigger: { kind: 'event', event: 'ticket.moved', owner: 'human:someone' } }
      }
    ]
  ])('setzt mit %s aus', async (reason, change) => {
    const context = await setup()
    change(context)
    await context.deliver('ticket.moved', moved)
    expect(context.row()).toMatchObject({ status: 'paused', reason })
    expect(context.list()).toHaveLength(0)
  })
})
