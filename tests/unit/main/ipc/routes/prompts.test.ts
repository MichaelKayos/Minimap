import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { describe, expect, it, vi } from 'vitest'
import { routePrompts } from '@src/main/ipc/routes/prompts'
import { createPrompts } from '@src/main/prompts'
import type { Connection } from '@src/main/ports/connection'
import { AGENT_OPERATIONS } from '@src/shared/agent-api/catalog'
import { prompts as contract } from '@src/shared/contract/prompts'
import { Failed } from '@src/shared/failure'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { memoryAppData } from '@tests/fakes/app-data'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

function setup() {
  const { appData } = memoryAppData()
  const prompts = createPrompts({
    file: jsonCallFiles(appData).prompts,
    language: () => 'de',
    log: { info: vi.fn(), warn: vi.fn() }
  })
  const page = fakePage(1)
  const harness = routeHarness<Connection>((router) => routePrompts(router, prompts, { pages: () => [page] }))
  return { harness, page }
}

describe('Vertrag prompts.* (cli-aufrufe/15)', () => {
  it('jeder Eintrag nimmt nur Fenster an', () => {
    for (const entry of Object.values(contract)) expect(entry.clients, entry.channel).toEqual(['window'])
  })

  it.each(['extension-host', 'local'] as const)(
    'weist %s beim Schreiben und Lesen ab, ohne zu speichern',
    async (kind) => {
      const { harness, page } = setup()
      const sender = fakeConnection(`${kind}-1`, kind)
      const input = { id: 'mail.summary', language: 'de', text: 'Knapp.' } as const
      for (const call of [
        harness.call(contract.setOverride, input, sender),
        harness.call(contract.resetOverride, { id: 'mail.summary', language: 'de' }, sender),
        harness.call(contract.texts, undefined, sender)
      ])
        await expect(call).rejects.toSatisfy((error) => error instanceof Failed && error.failure.kind === 'refused')
      const { texts } = await harness.call(contract.texts, undefined, page)
      expect(texts.find((text) => text.id === 'mail.summary' && text.language === 'de')?.state).toBe('default')
    }
  )

  it('die Agenten-API und damit die CLI minimap kennen keine Operation auf Prompttexten', () => {
    expect(AGENT_OPERATIONS.map((operation) => operation.id).filter((id) => id.startsWith('prompts'))).toEqual([])
  })

  it('ein Fenster überschreibt, liest und setzt zurück; jede Änderung geht an die offenen Seiten', async () => {
    const { harness, page } = setup()
    const input = { id: 'mail.summary', language: 'de', text: 'Knapp.' } as const
    await expect(harness.call(contract.setOverride, input, page)).resolves.toEqual({ saved: true })
    const { language, texts } = await harness.call(contract.texts, undefined, page)
    expect(language).toBe('de')
    expect(texts.find((text) => text.id === 'mail.summary' && text.language === 'de')).toMatchObject({
      text: 'Knapp.',
      default: PROMPT_CATALOGUE.texts.de['mail.summary'],
      state: 'overridden'
    })
    expect(page.send).toHaveBeenCalledWith(contract.changed.channel, { id: 'mail.summary', language: 'de' })
    await expect(
      harness.call(contract.setOverride, { ...input, id: 'delivery.rework', text: 'ohne Spalte' }, page)
    ).resolves.toEqual({ reason: 'placeholder-missing' })
    await expect(harness.call(contract.setOverride, { ...input, text: 'x'.repeat(20_001) }, page)).resolves.toEqual({
      reason: 'too-large'
    })
    await expect(harness.call(contract.resetOverride, { id: 'mail.summary', language: 'de' }, page)).resolves.toEqual({
      saved: true
    })
  })
})
