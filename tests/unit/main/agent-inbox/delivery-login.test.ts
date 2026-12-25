/** Zustellungen ohne Nutzer in einem abgemeldeten Konto (mehrere-konten/04, D14). */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { inboxAttention } from '@src/shared/agent-inbox/questions'
import { absolutePath } from '@src/shared/brands'
import { deliveryProgress, fixtureRuntime, message, snapshot } from './delivery-fixture'

let dir = ''
let engine: DeliveryEngine | undefined
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'minimap-anmeldung-'))
})
afterEach(async () => {
  await engine?.close()
  await rm(dir, { recursive: true, force: true })
})

async function build(status: 'signed-out' | 'unknown') {
  const root = absolutePath('/projekt')
  const journal = await loadDeliveryJournal(
    inboxJournal((...parts) => absolutePath(join(dir, ...parts))),
    root
  )
  if ('reason' in journal) throw new Error(journal.reason)
  const runtime = fixtureRuntime()
  runtime.provider.authStatus.mockResolvedValue(status)
  engine = new DeliveryEngine(root, journal, runtime, deliveryProgress().publish)
  await engine.initialize()
  engine.resume()
  return { engine, runtime }
}

it('hält abgemeldet an, braucht dich und läuft nach der Anmeldung weiter', async () => {
  const { engine, runtime } = await build('signed-out')
  const source = snapshot([message(1)])
  await engine.observe(source)
  await vi.waitFor(() =>
    expect(engine.snapshot().deliveries[0]).toMatchObject({ status: 'blocked', reason: 'signed-out', attempt: 0 })
  )
  expect(inboxAttention(source, engine.snapshot()).map(({ kind }) => kind)).toContain('signed-out')
  runtime.provider.authStatus.mockResolvedValue('signed-in')
  await engine.observe(source)
  await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
})

it('stellt zu, wenn die Anmeldung nicht lesbar ist', async () => {
  const { engine } = await build('unknown')
  await engine.observe(snapshot([message(1)]))
  await vi.waitFor(() => expect(engine.snapshot().deliveries[0]?.status).toBe('completed'))
})
