import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_AUTOPILOT, type AutopilotConfig } from '@src/shared/autopilot/config'
import type { AutopilotView } from '@src/shared/autopilot/runs'
import { contract } from '@src/shared/contract'
import { draftOf } from '@src/renderer/src/autopilot/autopilot-settings'
import { useAutopilotStore } from '@src/renderer/src/stores/autopilot'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

const view = (fields: Partial<AutopilotView> = {}): AutopilotView => ({
  known: true,
  on: false,
  concurrency: 1,
  running: 0,
  trigger: { kind: 'set', column: 'ready' },
  starting: [],
  pickable: [],
  held: [],
  claimed: [],
  stuck: [],
  runs: [],
  ...fields
})

/** Die gespeicherte Konfiguration im Hauptprozess; `saveConfig` ersetzt sie. */
function savedConfig(start: AutopilotConfig = DEFAULT_AUTOPILOT) {
  const store = { config: start }
  api.answer(contract.autopilot.config, () => store.config)
  api.answer(contract.autopilot.saveConfig, (next) => void (store.config = next))
  return store
}

describe('Stand des Autopiloten im Speicher der Oberfläche', () => {
  it('holt den Stand und folgt jedem neuen, einmal angemeldet', async () => {
    api.answer(contract.autopilot.state, () => view({ running: 1 }))
    const store = useAutopilotStore()
    store.follow()
    store.follow()
    expect(api.autopilot.onChanged).toHaveBeenCalledTimes(1)
    await flushPromises()
    expect(store.view?.running).toBe(1)

    api.emit('autopilot.changed', view({ on: true }))
    expect(store.view?.on).toBe(true)
  })

  it('meldet dem Hauptprozess, ob der Dialog offen ist (Q47)', () => {
    const store = useAutopilotStore()
    store.dialogOpen(true)
    store.dialogOpen(false)
    expect(api.autopilot.dialog.mock.calls).toEqual([[{ open: true }], [{ open: false }]])
  })

  it('lädt die Konfiguration', async () => {
    savedConfig({ ...DEFAULT_AUTOPILOT, concurrency: 3 })
    const store = useAutopilotStore()
    await store.loadConfig()
    expect(store.config?.concurrency).toBe(3)
  })
})

describe('Schalter sofort, Einstellungen mit „Übernehmen“ (Q39)', () => {
  it('Einschalten liest die gespeicherte Konfiguration neu und ändert nur den Schalter', async () => {
    const main = savedConfig({ ...DEFAULT_AUTOPILOT, concurrency: 2 })
    const store = useAutopilotStore()
    // Ein veralteter Stand in der Oberfläche zählt nicht.
    store.config = { ...DEFAULT_AUTOPILOT, concurrency: 4 }
    expect(await store.switchTo(true)).toEqual({ ok: true })
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, concurrency: 2, on: true })
    expect(store.config).toEqual(main.config)
    expect(api.autopilot.resume).not.toHaveBeenCalled()
  })

  it('Einschalten nach „angehalten“ setzt auch fort', async () => {
    savedConfig()
    api.answer(contract.autopilot.state, () => view({ on: false, paused: { reason: 'start-failures', at: 1 } }))
    const store = useAutopilotStore()
    store.follow()
    await flushPromises()
    await store.switchTo(true)
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
  })

  it('Ausschalten scheitert als Ergebnis, nicht als Ausnahme', async () => {
    api.autopilot.config.mockRejectedValue(new Error('kaputt'))
    const result = await useAutopilotStore().switchTo(false)
    expect(result.ok).toBe(false)
  })

  it('„Übernehmen“ speichert den Entwurf mit dem gespeicherten Schalter', async () => {
    const main = savedConfig({ ...DEFAULT_AUTOPILOT, on: true })
    const store = useAutopilotStore()
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), concurrency: 3 }
    expect(await store.apply(draft)).toEqual({ ok: true })
    expect(main.config).toEqual({ ...DEFAULT_AUTOPILOT, concurrency: 3, on: true })
    expect(store.config).toEqual(main.config)
  })

  it('„Fortsetzen“ ruft den Hauptprozess', async () => {
    await useAutopilotStore().resume()
    expect(api.autopilot.resume).toHaveBeenCalledOnce()
  })
})

describe('„Erneut starten“ (Q36)', () => {
  it('merkt sich das Ticket, solange der Start läuft, und startet es nur einmal', async () => {
    let finish: (value: { sessionId: ReturnType<typeof sid> }) => void = () => undefined
    api.answer(contract.autopilot.retry, () => new Promise((resolve) => (finish = resolve)))
    const store = useAutopilotStore()
    const ticket = '.scratch/alpha/issues/02-zwei.md'
    const running = store.retry(ticket)
    void store.retry(ticket)
    expect(store.isRetrying(ticket)).toBe(true)
    await flushPromises()
    expect(api.autopilot.retry).toHaveBeenCalledOnce()
    finish({ sessionId: sid('neu') })
    expect(await running).toEqual({ sessionId: sid('neu') })
    expect(store.isRetrying(ticket)).toBe(false)
  })

  it('gibt den Grund zurück und merkt sich, warum kein Start versucht wurde, bis zum nächsten Versuch', async () => {
    const store = useAutopilotStore()
    const ticket = '.scratch/alpha/issues/02-zwei.md'
    api.answer(contract.autopilot.retry, () => ({ reason: 'starting' as const }))
    expect(await store.retry(ticket)).toEqual({ reason: 'starting' })
    expect(store.refusalOf(ticket)).toBe('starting')
    expect(store.refusalOf('.scratch/alpha/issues/03-drei.md')).toBeUndefined()

    api.answer(contract.autopilot.retry, () => ({ sessionId: sid('neu') }))
    await store.retry(ticket)
    expect(store.refusalOf(ticket)).toBeUndefined()
  })

  it('ein Fehlstart ist kein Grund für ein Wort: Ursache und Zeit stehen im Stand', async () => {
    const store = useAutopilotStore()
    const ticket = '.scratch/alpha/issues/02-zwei.md'
    api.answer(contract.autopilot.retry, () => ({ reason: 'prepare-failed' as const }))
    expect(await store.retry(ticket)).toEqual({ reason: 'prepare-failed' })
    expect(store.refusalOf(ticket)).toBeUndefined()
  })
})
