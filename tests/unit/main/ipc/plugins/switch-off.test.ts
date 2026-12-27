/**
 * Die Rückfragen vor dem Abschalten einer Kern-Erweiterung (erweiterungen/07, 08): Jedes Fenster eines Ordners
 * schließt ihre Felder ab, das schaltende zuerst; dann fragt das schaltende nach ihrer laufenden Arbeit wie beim
 * Beenden. Ein „Abbrechen“ lässt sie an.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSwitchOff } from '@src/main/ipc/plugins/switch-off'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { app } from '@src/shared/contract/app'
import { fakePage } from '@tests/fakes/connection'

const scopes = createConnectionScopes(vi.fn())
afterEach(() => scopes.dispose())

type Page = ReturnType<typeof fakePage>

function setUp(work: readonly string[] = []) {
  const [settings, other] = [fakePage(1), fakePage(2)]
  const askSwitchOff = vi.fn(async () => true)
  const switchOff = createSwitchOff({
    registry: { environmentPages: () => [other, settings].map((page) => ({ page }) as never), focusPage: vi.fn() },
    scopes,
    dialog: { message: vi.fn() },
    contributions: { runningWorkOf: () => work },
    quit: { askSwitchOff }
  })
  return { settings, other, askSwitchOff, switchOff }
}

/** Die Frage nach den Feldern, die `page` zuletzt bekam. */
function asked(page: Page): { requestId: number; plugin: string } | undefined {
  const calls = page.send.mock.calls.filter(([channel]) => channel === app.pluginLeaving.channel)
  return calls.at(-1)?.[1] as { requestId: number; plugin: string } | undefined
}

const tick = () => new Promise((done) => setTimeout(done, 0))

describe('Rückfragen vor dem Abschalten (erweiterungen/08)', () => {
  it('fragt erst das schaltende Fenster, dann die übrigen; ohne laufende Arbeit darf sie danach aus', async () => {
    const { settings, other, askSwitchOff, switchOff } = setUp()
    const answer = switchOff.mayDisable('canvas', settings)
    await tick()
    expect(asked(settings)?.plugin).toBe('canvas')
    expect(asked(other)).toBeUndefined()

    switchOff.panesAnswered(asked(settings)!.requestId, true, settings)
    await tick()
    expect(asked(other)?.plugin).toBe('canvas')
    // Antworten darf nur das gefragte Fenster.
    switchOff.panesAnswered(asked(other)!.requestId, false, settings)
    switchOff.panesAnswered(asked(other)!.requestId, true, other)

    await expect(answer).resolves.toBe(true)
    expect(askSwitchOff).not.toHaveBeenCalled()
  })

  it('bricht ein Fenster ab, bleibt sie an, und kein weiteres wird gefragt', async () => {
    const { settings, other, askSwitchOff, switchOff } = setUp(['1 Inbox-Turn wird beendet.'])
    const answer = switchOff.mayDisable('canvas', other)
    await tick()
    switchOff.panesAnswered(asked(other)!.requestId, false, other)

    await expect(answer).resolves.toBe(false)
    expect(asked(settings)).toBeUndefined()
    expect(askSwitchOff).not.toHaveBeenCalled()
  })

  it('mit laufender Arbeit fragt das schaltende Fenster wie beim Beenden, mit ihrem Namen und ihren Sätzen', async () => {
    const { settings, other, askSwitchOff, switchOff } = setUp(['2 Inbox-Turns werden beendet.'])
    askSwitchOff.mockResolvedValueOnce(false)
    const answer = switchOff.mayDisable('inbox', settings)
    await tick()
    switchOff.panesAnswered(asked(settings)!.requestId, true, settings)
    await tick()
    switchOff.panesAnswered(asked(other)!.requestId, true, other)

    await expect(answer).resolves.toBe(false)
    expect(askSwitchOff).toHaveBeenCalledWith(settings, 'Inbox', ['2 Inbox-Turns werden beendet.'], expect.anything())
  })

  it('ein Fenster, das schließt, solange es gefragt ist, hält das Abschalten nicht auf', async () => {
    const { settings, other, switchOff } = setUp()
    const answer = switchOff.mayDisable('canvas', settings)
    await tick()
    scopes.endScopeOf(settings)
    await tick()
    switchOff.panesAnswered(asked(other)!.requestId, true, other)
    await expect(answer).resolves.toBe(true)
  })
})
