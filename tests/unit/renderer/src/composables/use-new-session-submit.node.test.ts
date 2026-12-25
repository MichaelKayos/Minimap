import { describe, expect, it, vi } from 'vitest'
import type { DirectStart } from '@src/renderer/src/composables/use-direct-start'
import { useNewSessionSubmit, type SubmitServices } from '@src/renderer/src/composables/use-new-session-submit'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import { emptyNewSessionInput, type NewSessionInput } from '@src/renderer/src/sessions/new-session-form'
import type { Session } from '@src/shared/session'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'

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

type Options = { folder?: boolean; link?: boolean; blocked?: boolean; input?: Partial<NewSessionInput> }

function setup(way: Way = 'terminal', options: Options = {}) {
  const input = { ...emptyNewSessionInput(), name: 'Neu', prompt: 'Los', folder: 'src', ...options.input }
  const agent = { canStart: true, accepted: false, start: vi.fn(async () => session) }
  const services = {
    launchDirect: vi.fn(async (): Promise<DirectStart> => ({ value: true })),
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
  return { form, services, agent, input }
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
    expect(ok.form.directFailure.value).toBeUndefined()
    const unavailable = { reason: 'unavailable' } as const
    for (const [answer, reason] of [
      [() => Promise.resolve(unavailable), 'unavailable'],
      [() => Promise.resolve({ reason: 'flag-unknown' } as const), 'flag-unknown'],
      [() => Promise.reject(new Error('weg')), 'unavailable']
    ] as const) {
      const failing = setup('direct')
      failing.services.launchDirect.mockImplementationOnce(answer)
      failing.form.submit()
      await vi.waitFor(() => expect(failing.form.directFailure.value).toBe(reason))
      expect(failing.services.close).not.toHaveBeenCalled()
      expect(failing.form.directPending.value).toBe(false)
    }
  })

  it('während des direkten Starts ist er gesperrt', async () => {
    const { form, services } = setup('direct')
    const answer = deferred<DirectStart>()
    services.launchDirect.mockReturnValueOnce(answer.promise)
    form.submit()
    expect(form.directPending.value).toBe(true)
    answer.resolve({ value: true })
    await vi.waitFor(() => expect(form.directPending.value).toBe(false))
  })

  describe('Bestätigung von `full` bei jedem Start (cli-aufrufe/41)', () => {
    const bypass: Partial<NewSessionInput> = { profile: 'full' }

    it('im Terminal mit „Ohne Rückfragen“ startet erst nach „Bestätigen“, mit genau dieser Wahl', () => {
      const { form, services } = setup('terminal', { input: bypass })
      form.submit()
      expect(services.start).not.toHaveBeenCalled()
      expect(form.fullPending.value).toBe(true)
      form.submit()
      expect(services.start).not.toHaveBeenCalled()
      form.confirmFull()
      expect(form.fullPending.value).toBe(false)
      expect(services.start).toHaveBeenCalledTimes(1)
      expect(services.start).toHaveBeenCalledWith(expect.objectContaining({ profile: 'full' }), expect.anything())
    })

    it('fragt bei jedem Start wieder, nichts bleibt gemerkt', () => {
      const { form, services } = setup('terminal', { input: bypass })
      form.submit()
      form.confirmFull()
      form.submit()
      expect(form.fullPending.value).toBe(true)
      expect(services.start).toHaveBeenCalledTimes(1)
    })

    it('„Abbrechen“ startet nichts; ein „Bestätigen“ danach auch nicht', () => {
      const { form, services } = setup('terminal', { input: bypass })
      form.submit()
      form.cancelFull()
      expect(form.fullPending.value).toBe(false)
      form.confirmFull()
      expect(services.start).not.toHaveBeenCalled()
    })

    it('gesperrt, mit unpassendem Ordner oder offener Verknüpfung fragt es gar nicht erst', () => {
      for (const options of [{ blocked: true }, { folder: false }, { link: false }]) {
        const { form } = setup('terminal', { ...options, input: bypass })
        form.submit()
        expect(form.fullPending.value).toBe(false)
      }
    })

    it('eine stehengebliebene Wahl fragt nicht, wo sie nicht mitgeht: Chat, direkt', async () => {
      for (const way of ['native', 'direct'] as const) {
        const { form } = setup(way, { input: bypass })
        form.submit()
        expect(form.fullPending.value).toBe(false)
      }
    })

    it('Gemini mit full (`agy -i`) fragt ebenso, andere Profile nicht', () => {
      const full = setup('terminal', { input: { providerId: 'gemini', profile: 'full' } })
      full.form.submit()
      expect(full.form.fullPending.value).toBe(true)
      expect(full.services.start).not.toHaveBeenCalled()
      full.form.confirmFull()
      expect(full.services.start).toHaveBeenCalledWith(
        expect.objectContaining({ providerId: 'gemini', profile: 'full' }),
        expect.anything()
      )
      const readOnly = setup('terminal', { input: { providerId: 'gemini', profile: 'read-only' } })
      readOnly.form.submit()
      expect(readOnly.form.fullPending.value).toBe(false)
    })

    it('ohne full startet es sofort', () => {
      const { form, services } = setup('terminal', { input: { profile: 'workspace' } })
      form.submit()
      expect(form.fullPending.value).toBe(false)
      expect(services.start).toHaveBeenCalledTimes(1)
    })
  })
})
