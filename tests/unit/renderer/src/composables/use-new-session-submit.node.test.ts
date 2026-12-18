import { describe, expect, it, vi } from 'vitest'
import { useNewSessionSubmit, type SubmitServices } from '@src/renderer/src/composables/use-new-session-submit'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import { emptyNewSessionInput } from '@src/renderer/src/sessions/new-session-form'
import type { Session } from '@src/shared/session'
import type { ProviderTarget } from '@src/shared/sessions/provider-offer'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const target = { instanceId: 'claude', kind: 'terminal' } as ProviderTarget
const session = { id: 's1' } as Session
const preset = {
  ticket: { path: 'f/issues/02.md', label: '#02', moveTo: { id: 'build', title: 'Bauen' } }
} as DialogPreset

type Way = 'terminal' | 'direct' | 'native'

function setup(way: Way = 'terminal', options: { folder?: boolean; link?: boolean; blocked?: boolean } = {}) {
  const input = { ...emptyNewSessionInput(), name: 'Neu', prompt: 'Los', folder: 'src' }
  const agent = { canStart: true, accepted: false, start: vi.fn(async () => session) }
  const services = {
    launchDirect: vi.fn(async () => true as unknown),
    remember: vi.fn(),
    showAgent: vi.fn(),
    start: vi.fn(),
    close: vi.fn()
  }
  const form = useNewSessionSubmit(
    {
      preset,
      input,
      native: () => way === 'native',
      direct: () => way === 'direct',
      selected: () => target,
      startBlocked: () => options.blocked ?? false,
      terminalReady: () => true,
      moveTicket: () => true,
      link: () => undefined,
      agent: () => agent,
      settleFolder: () => options.folder ?? true,
      settleLink: () => options.link ?? true,
      requestedWorktree: () => undefined
    },
    services as unknown as SubmitServices
  )
  return { form, services, agent }
}

describe('useNewSessionSubmit (Neue Session starten)', () => {
  it('im Terminal geht die Anfrage mit dem Ticket und seiner Zielspalte an das Raster', () => {
    const { form, services } = setup()
    form.submit()
    expect(services.start).toHaveBeenCalledWith(expect.objectContaining({ name: 'Neu', prompt: 'Los' }), {
      path: 'f/issues/02.md',
      stage: 'build'
    })
  })

  it('gesperrt, mit unpassendem Ordner oder offener Verknüpfung startet nichts', () => {
    for (const options of [{ blocked: true }, { folder: false }, { link: false }]) {
      const { form, services } = setup('terminal', options)
      form.submit()
      expect(services.start).not.toHaveBeenCalled()
    }
  })

  it('im Chat startet der Teil „Agent“, merkt den Anbieter und öffnet die Session mit dem Ticket', async () => {
    const { form, services, agent } = setup('native')
    form.submit()
    await vi.waitFor(() => expect(services.showAgent).toHaveBeenCalled())
    expect(agent.start).toHaveBeenCalledWith('Neu', 'Los')
    expect(services.remember).toHaveBeenCalledWith(target)
    expect(services.showAgent).toHaveBeenCalledWith(session, { path: 'f/issues/02.md', stage: 'build' })
  })

  it('direkt in einer Shell: schließt nach dem Start, bleibt mit Hinweis offen, wenn es scheitert', async () => {
    const ok = setup('direct')
    ok.form.submit()
    await vi.waitFor(() => expect(ok.services.close).toHaveBeenCalled())
    expect(ok.services.launchDirect).toHaveBeenCalledWith(target, { name: 'Neu', prompt: 'Los', folder: 'src' })
    expect(ok.form.directFailed.value).toBe(false)
    for (const answer of [() => Promise.resolve(false), () => Promise.reject(new Error('weg'))]) {
      const failing = setup('direct')
      failing.services.launchDirect.mockImplementationOnce(answer)
      failing.form.submit()
      await vi.waitFor(() => expect(failing.form.directFailed.value).toBe(true))
      expect(failing.services.close).not.toHaveBeenCalled()
      expect(failing.form.directPending.value).toBe(false)
    }
  })

  it('während des direkten Starts ist er gesperrt', async () => {
    const { form, services } = setup('direct')
    const answer = deferred<unknown>()
    services.launchDirect.mockReturnValueOnce(answer.promise)
    form.submit()
    expect(form.directPending.value).toBe(true)
    answer.resolve(true)
    await vi.waitFor(() => expect(form.directPending.value).toBe(false))
  })
})
