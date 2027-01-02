/** Beenden und der Stopp aus dem Fenster teilen die echte Reservierung der Terminalverwaltung. */
import { describe, expect, it, vi } from 'vitest'
import { Failed } from '@src/shared/failure'
import { deferred } from '@tests/support/deferred'
import { attachId, setup } from './quit-stop-fixture'

/** Erst wenn der betreffende Aufruf wirklich läuft, widerruft das Fenster seine Zustimmung. */
function hold(target: ReturnType<typeof setup>, step: 'pushNow' | 'closeTerminal' | 'listedAfresh') {
  const entered = deferred<void>()
  const resume = deferred<void>()
  const wait = async () => {
    entered.resolve()
    await resume.promise
  }
  if (step === 'pushNow') target.pushNow.mockImplementationOnce(wait)
  else if (step === 'closeTerminal')
    target.closeTerminal.mockImplementationOnce(async () => {
      await wait()
      return undefined
    })
  else
    target.listedAfresh.mockImplementationOnce(async () => {
      await wait()
      return { location: 'background', attachId }
    })
  return { entered: entered.promise, resume: () => resume.resolve() }
}

describe('Widerruf während eines Stopps beim Beenden', () => {
  it.each([false, true])('stoppt mit gültiger Zustimmung, direktes Terminal: %s', async (direct) => {
    const target = setup(direct)
    expect(await target.quit()).toBe(true)
    expect(target.closeTerminal).toHaveBeenCalledOnce()
    expect(target.cliStop).toHaveBeenCalledTimes(direct ? 0 : 1)
    await expect(target.stopSession.mock.results[0]!.value).resolves.toEqual({ ok: true, stopped: true })
  })

  it.each([
    { step: 'pushNow', direct: false },
    { step: 'closeTerminal', direct: false },
    { step: 'listedAfresh', direct: false },
    { step: 'pushNow', direct: true }
  ] as const)('während $step, direktes Terminal: $direct', async ({ step, direct }) => {
    const target = setup(direct)
    const blocked = hold(target, step)
    const quit = target.quit()
    await blocked.entered
    target.revoke()
    blocked.resume()
    expect(await quit).toBe(false)
    expect(target.closeTerminal).toHaveBeenCalledTimes(step === 'pushNow' ? 0 : 1)
    expect(target.cliStop).not.toHaveBeenCalled()
    expect(target.stopSession).toHaveBeenCalledOnce()
    await expect(target.stopSession.mock.results[0]!.value).resolves.toEqual({ ok: true, stopped: false })
  })

  it('meldet einen tatsächlichen Startfehler auch nach dem Widerruf', async () => {
    const entered = deferred<void>()
    const release = deferred<void>()
    const target = setup(false, {
      async stop() {
        entered.resolve()
        await release.promise
        throw new Failed('not-started', 'Start gescheitert')
      }
    })
    const quit = target.quit()
    await entered.promise
    target.revoke()
    release.resolve()
    expect(await quit).toBe(false)
    await expect(target.stopSession.mock.results[0]!.value).resolves.toEqual({
      ok: false,
      failure: { kind: 'not-started', message: 'Start gescheitert' }
    })
  })

  it.each(['Fenster', 'Beenden'])('führt einen geteilten manuellen Stopp einmal aus, zuerst %s', async (first) => {
    const target = setup()
    const blocked = hold(target, 'pushNow')
    // Die App wartet vor der Rückfrage auf alle schon laufenden Stopps.
    const asked = deferred<void>()
    const answer = deferred<{ choice: 'stop' }>()
    target.askQuit.mockImplementationOnce(() => {
      asked.resolve()
      return answer.promise
    })
    const quit = target.quit()
    await asked.promise
    const early = first === 'Fenster' ? target.manual() : undefined
    if (early) await blocked.entered
    answer.resolve({ choice: 'stop' })
    await blocked.entered
    const manual = early ?? target.manual()
    await vi.waitFor(() => expect(target.stopSession).toHaveBeenCalledTimes(2))
    target.revoke()
    blocked.resume()
    expect(await quit).toBe(false)
    expect(await manual).toEqual({ ok: true, stopped: true })
    expect(target.closeTerminal).toHaveBeenCalledOnce()
    expect(target.cliStop).toHaveBeenCalledExactlyOnceWith(attachId, expect.any(Function))
  })
})

it('wartet auch auf den manuellen Nachfolger, den ein schon widerrufener Stopp noch blockiert', async () => {
  const { registry, id } = setup()
  const entered = deferred<void>()
  const release = deferred<void>()
  const first = registry.stopSession(
    id,
    async (valid) => {
      expect(valid?.()).toBe(false)
      entered.resolve()
      await release.promise
      return { ok: true, stopped: false }
    },
    () => false
  )
  await entered.promise
  const next = registry.stopSession(
    id,
    async () => ({ ok: false, failure: { kind: 'busy', message: 'belegt' } }),
    () => true
  )
  const finished = registry.stopsSucceeded()
  release.resolve()
  expect(await first).toEqual({ ok: true, stopped: false })
  expect(await next).toMatchObject({ ok: false })
  expect(await finished).toBe(false)
})

it('ein automatischer Beitritt hebt den Widerruf nicht auf und prüft selbst neu', async () => {
  const { registry, id } = setup()
  const run = vi.fn(async () => ({ ok: false, failure: { kind: 'busy', message: 'Eingabe' } }) as const)
  const first = registry.stopSession(
    id,
    async (valid) => ({ ok: true, stopped: !!valid?.() }),
    () => false
  )
  const automatic = registry.stopSession(id, run)
  expect(await first).toEqual({ ok: true, stopped: false })
  expect(await automatic).toMatchObject({ ok: false })
  expect(run).toHaveBeenCalledOnce()
})
