/**
 * Die Zustellung nimmt die Prompttexte der Inbox aus dem Dienst (cli-aufrufe/18): Mit App-Sprache `de` geht der
 * deutsche Rahmen an den Turn; ohne Dienst gelten die englischen Vorgaben.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { deliveryProgress, fixtureRuntime, message, noReply, snapshot } from './delivery-fixture'

const root = absolutePath(join(tmpdir(), 'minimap-umgebung'))
let dir: string
const engines: DeliveryEngine[] = []

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'minimap-zusteller-sprache-'))
})

afterEach(async () => {
  await Promise.all(engines.splice(0).map((engine) => engine.close()))
  await rm(dir, { recursive: true, force: true })
})

async function firstPrompt(promptText?: DeliveryRuntime['promptText']): Promise<string | undefined> {
  const calls: TurnInput[] = []
  const runtime: DeliveryRuntime = {
    ...fixtureRuntime({
      async *startTurn(input) {
        calls.push(input)
        yield noReply
      }
    }),
    ...(promptText && { promptText })
  }
  const journal = await loadDeliveryJournal(
    inboxJournal((...names) => absolutePath(join(dir, ...names))),
    root
  )
  if ('reason' in journal) throw new Error(journal.reason)
  const engine = new DeliveryEngine(root, journal, runtime, deliveryProgress().publish)
  engines.push(engine)
  await engine.initialize()
  engine.resume()
  await engine.observe(snapshot([message(1)]))
  await vi.waitFor(() => expect(calls).toHaveLength(1))
  return calls[0]?.prompt
}

it('gibt dem Turn den deutschen Rahmen, wenn der Dienst Deutsch liefert', async () => {
  const prompt = await firstPrompt((id) => PROMPT_CATALOGUE.texts.de[id])
  expect(prompt).toMatch(/^Rolle:\n/)
  expect(prompt).toContain('\n\nErlaubte Empfänger: ')
  expect(prompt).toContain('\n\nAuftrag von human:owner:\n')
})

it('nimmt ohne Dienst die englischen Vorgaben', async () => {
  const prompt = await firstPrompt()
  expect(prompt).toMatch(/^Role:\n/)
  expect(prompt).toContain('\n\nAssignment from human:owner:\n')
})
