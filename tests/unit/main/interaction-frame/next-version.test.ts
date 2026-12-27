// Ticket 12 (Q63): Eine neue Fassung in der Veröffentlichungsprüfung steht als eigenes Wort an der Frage; die gezeigte
// Fassung bleibt bis zum erfolgreichen Wechsel bedienbar, auch nach einer Sperre.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { createInteractionFrame } from '@src/main/interaction-frame'
import { createPublication, createStoredController } from '@src/main/interaction-mcp'
import type { PackageTrial } from '@src/main/ports/package-trial'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import { fakeBrowserHost } from '../../../fakes/browser-host'
import { fakePage } from '../../../fakes/connection'
import { fakeInteractionPackages } from '../../../fakes/interaction-packages'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { fakePackageDrafts } from '../../../fakes/package-drafts'
import { sessionA } from '../interaction-mcp/harness'

const ENV = '/projekt'
const I1 = interactionIdFrom('i1')!
const caller = { environmentId: ENV, principal: 'claude', sessionId: sessionA, runId: 'run-1' }
const PAGE = '<meta name="viewport" content="width=device-width"><script>minimap.select("layout", ["top"])</script>'
const question = {
  id: 'layout',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const content = (pkg: string) => ({ type: 'custom', package: pkg, question })

function setup(trial: PackageTrial) {
  let events = 0
  const controller = createStoredController(
    { now: Date.now, newId: () => I1, newEventId: () => eventIdFrom(`e${++events}`)! },
    memoryInteractionStore(Date.now).store
  )
  const drafts = fakePackageDrafts({ fragen: { 'index.html': PAGE }, kaputt: { 'index.html': '<p>x</p>' } })
  const publication = createPublication({ controller, drafts, trial })
  const frame = createInteractionFrame({
    controller,
    packages: fakeInteractionPackages(),
    host: fakeBrowserHost(),
    newInstance: () => 'g1',
    publication
  })
  const call = (tool: string, input: object) =>
    publication.call(caller, v.parse(interactionRequestSchema, { tool, input }), new AbortController().signal)
  return { frame, call, publication }
}

describe('Neue Fassung in der Prüfung', () => {
  it('zeigt Prüfung und Sperre, die gezeigte Fassung bleibt bedienbar bis zum Wechsel', async () => {
    const gate: { closed?: Promise<void> } = {}
    let release = (): void => undefined
    const { frame, call, publication } = setup({
      run: async () => {
        await gate.closed
        return { loaded: true, errors: 0, blocked: 0, answerPath: true, widths: [] }
      }
    })
    const changes: string[] = []
    publication.onChange((id) => void changes.push(id))
    await call('create_interaction', { requestKey: 'k1', content: content('fragen') })
    await frame.open(fakePage(1), I1)

    expect(
      await call('update_interaction', {
        requestKey: 'k2',
        interactionId: 'i1',
        baseVersion: 1,
        content: content('kaputt')
      })
    ).toMatchObject({ reason: 'check_failed' })
    expect(frame.items(ENV)[0]).toMatchObject({ version: 1, state: 'pending', nextVersion: 'blocked' })
    expect(changes).toContain(I1)
    // Die Fassung 1 bleibt bedienbar: Der Gast öffnet weiter.
    expect(await frame.open(fakePage(1), I1)).toEqual({ tabId: 'g1' })

    gate.closed = new Promise<void>((done) => (release = done))
    const pending = call('update_interaction', {
      requestKey: 'k3',
      interactionId: 'i1',
      baseVersion: 1,
      content: content('fragen')
    })
    await expect.poll(() => frame.items(ENV)[0]?.nextVersion).toBe('checking')
    expect(frame.items(ENV)[0]?.version).toBe(1)
    release()
    await pending
    expect(frame.items(ENV)[0]).toMatchObject({ version: 2 })
    expect(frame.items(ENV)[0]).not.toHaveProperty('nextVersion')
  })
})
