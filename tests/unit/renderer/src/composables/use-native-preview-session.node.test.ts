import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import type { BrowserTab } from '@src/renderer/src/browser/tabs'
import { m } from '@src/renderer/src/composables/use-i18n'
import { useNativePreviewSession, type PreviewServices } from '@src/renderer/src/composables/use-native-preview-session'
import { newDraft } from '@src/renderer/src/sessions/native-queue'
import type { CommentRequest } from '@src/renderer/src/stores/browser-marking'
import { MAX_PROMPT } from '@src/shared/contract/values'
import type { SessionId } from '@src/shared/brands'
import type { PreviewState } from '@src/shared/sessions/native-preview'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

const session = '027b2e9a-bffc-4d8c-89e2-10665685212b' as SessionId
const stopped = { scripts: [{ id: 'dev' }], server: 'stopped' } as unknown as PreviewState
const running = { ...stopped, server: 'running' } as PreviewState
const ownTab = {
  id: 'tab-1',
  chat: true,
  check: true,
  prototypeId: session,
  viewport: { kind: 'fit' },
  opened: true,
  source: { kind: 'url', origin: 'http://localhost:3000', route: '/' },
  guest: { tabId: 'tab-1', documentEpoch: 3, url: 'http://localhost:3000/a?b' }
} as unknown as BrowserTab
const nativeActions = () => m().nativeActions

type Mocked = { [K in keyof PreviewServices]: ReturnType<typeof vi.fn> }

function setup(options: { images?: boolean } = {}) {
  const tabs = shallowRef<BrowserTab[]>([])
  const draft = newDraft()
  const services: Mocked = {
    request: vi.fn(async () => stopped),
    screen: vi.fn(async () => undefined),
    remember: vi.fn(),
    tabs: vi.fn(() => tabs.value),
    active: vi.fn(() => tabs.value[0]),
    activeFrame: vi.fn(() => ({ width: 800, height: 600, scale: 1 })),
    openCheckTab: vi.fn(async () => {
      tabs.value = [ownTab]
      return 'tab-1'
    }),
    setViewport: vi.fn(),
    closeTab: vi.fn(async () => undefined),
    close: vi.fn()
  }
  const desk = useNativePreviewSession(
    {
      session,
      previous: undefined,
      current: () => session,
      disabled: () => false,
      draft: () => draft,
      images: () => options.images ?? false
    },
    services as unknown as PreviewServices
  )
  return { desk, services, tabs, draft }
}

describe('useNativePreviewSession: Vorschau einer nativen Session (infrastructure/24)', () => {
  it('verwirft eine ältere Antwort, die nach einer neueren eintrifft', async () => {
    const { desk, services } = setup()
    const late = deferred<PreviewState | undefined>()
    services.request.mockReturnValueOnce(late.promise).mockResolvedValueOnce(running)
    const first = desk.poll()
    await desk.poll()
    late.resolve({ ...stopped, output: 'alt' } as PreviewState)
    await first
    expect(desk.state.value?.server).toBe('running')
  })

  it('behält die Skripte aus Prüfen und Starten, wenn eine andere Antwort keine bringt', async () => {
    const { desk, services } = setup()
    await desk.run({ kind: 'status' })
    services.request.mockResolvedValueOnce({ ...running, scripts: [] })
    await desk.poll()
    expect(desk.state.value?.scripts).toEqual(stopped.scripts)
  })

  it('pollt nur mit Stand, ohne laufende Anfrage, bei offenem Tab oder laufendem Server', async () => {
    const { desk, services, tabs } = setup()
    expect(desk.canPoll()).toBe(false)
    await desk.run({ kind: 'status' })
    expect(desk.canPoll()).toBe(false)
    services.request.mockResolvedValueOnce(running)
    await desk.run({ kind: 'start', script: 'dev', confirmed: true } as never)
    expect(desk.canPoll()).toBe(true)
    const answer = deferred<PreviewState | undefined>()
    services.request.mockReturnValueOnce(answer.promise)
    const stopping = desk.run({ kind: 'stop' })
    expect(desk.canPoll()).toBe(false)
    answer.resolve(stopped)
    await stopping
    expect(desk.canPoll()).toBe(false)
    tabs.value = [ownTab]
    expect(desk.canPoll()).toBe(true)
  })

  it('meldet einen belegten Prüftab (occupied) und fragt nichts an', async () => {
    const { desk, services, tabs } = setup()
    tabs.value = [{ id: 'tab-2', check: true, viewport: ownTab.viewport, opened: true }]
    desk.address.value = 'http://localhost:3000/'
    await desk.open()
    expect(desk.problem.value).toBe(m().nativeDesk.occupied)
    expect(services.request).not.toHaveBeenCalled()
  })

  it('nimmt nur lokale Adressen und öffnet sie nach der Freigabe im Prüftab', async () => {
    const { desk, services } = setup()
    desk.address.value = 'https://example.com/'
    await desk.open()
    expect(desk.problem.value).toBe(nativeActions().local)
    desk.address.value = 'http://localhost:3000/'
    await desk.open()
    expect(services.request).toHaveBeenCalledWith(session, { kind: 'allow', origin: 'http://localhost:3000' })
    expect(services.openCheckTab).toHaveBeenCalled()
    expect(desk.problem.value).toBe('')
    expect(desk.busy.value).toBe(false)
  })

  it('meldet failed, wenn der Server nicht antwortet, und öffnet dann keinen Tab', async () => {
    const { desk, services } = setup()
    services.request.mockResolvedValueOnce(undefined)
    desk.address.value = 'http://localhost:3000/'
    await desk.open()
    expect(desk.problem.value).toBe(nativeActions().failed)
    expect(services.openCheckTab).not.toHaveBeenCalled()
  })

  it('hängt ohne Bildrechte keinen Ausschnitt an (limit), mit ihnen das Bild', async () => {
    const area = {
      kind: 'area',
      seq: 1,
      tabId: 'tab-1',
      documentEpoch: 3,
      area: { x: 0, y: 0, width: 10, height: 10 },
      capture: { captureId: 'c1' }
    } as unknown as CommentRequest
    const without = setup()
    without.tabs.value = [ownTab]
    await without.desk.add(area)
    expect(without.desk.problem.value).toBe(nativeActions().limit)
    expect(without.services.close).not.toHaveBeenCalled()

    const allowed = setup({ images: true })
    allowed.tabs.value = [ownTab]
    allowed.services.request.mockResolvedValueOnce({ image: new Uint8Array([1]) })
    await allowed.desk.add(area)
    expect(allowed.draft.attachments).toHaveLength(1)
    expect(allowed.services.close).toHaveBeenCalledWith(true)
  })

  it('hängt den ganzen Bildschirm an oder meldet failed, wenn die Aufnahme fehlt', async () => {
    const shot = {
      kind: 'area',
      seq: 2,
      tabId: 'tab-1',
      documentEpoch: 3,
      area: { x: 0, y: 0, width: 800, height: 600 },
      capture: { captureId: 'c2' }
    } as unknown as CommentRequest
    const taken = setup({ images: true })
    taken.tabs.value = [ownTab]
    taken.services.screen.mockResolvedValueOnce(shot)
    taken.services.request.mockResolvedValueOnce({ image: new Uint8Array([1]) })
    await taken.desk.add(undefined, true)
    expect(taken.services.screen).toHaveBeenCalledWith('tab-1', 3, { width: 800, height: 600, scale: 1 })
    expect(taken.draft.attachments).toHaveLength(1)

    const missing = setup({ images: true })
    missing.tabs.value = [ownTab]
    await missing.desk.add(undefined, true)
    expect(missing.desk.problem.value).toBe(nativeActions().failed)
    expect(missing.services.close).not.toHaveBeenCalled()
  })

  it('nimmt ohne offenen Tab keine Aufnahme', async () => {
    const { desk, services } = setup({ images: true })
    await desk.add(undefined, true)
    expect(services.screen).not.toHaveBeenCalled()
  })

  it('meldet limit, wenn die Belege den Entwurf über die Grenze brächten', async () => {
    const { desk, services, draft } = setup()
    draft.text = 'x'.repeat(MAX_PROMPT)
    desk.feedback.value = 'Noch etwas'
    await desk.add()
    expect(desk.problem.value).toBe(nativeActions().limit)
    expect(services.close).not.toHaveBeenCalled()
  })

  it('hängt Rückmeldung und Adresse ohne Suche an und schließt mit Fokus', async () => {
    const { desk, services, tabs, draft } = setup()
    tabs.value = [ownTab]
    desk.feedback.value = 'Knopf fehlt'
    await desk.add()
    expect(draft.text).toContain('Knopf fehlt')
    expect(draft.text).toContain('"url":"http://localhost:3000/a"')
    expect(services.close).toHaveBeenCalledWith(true)
  })

  it('meldet changed, wenn die Auswahl zu einem anderen Dokument gehört', async () => {
    const { desk, tabs } = setup()
    tabs.value = [ownTab]
    await desk.add({ kind: 'elements', seq: 1, tabId: 'tab-1', documentEpoch: 2, targets: [] })
    expect(desk.problem.value).toBe(nativeActions().changed)
  })

  it('gibt beim Abbau den Server frei, schließt den eigenen Tab und merkt sich die Adresse', async () => {
    const { desk, services, tabs } = setup()
    tabs.value = [ownTab]
    desk.dispose()
    await vi.waitFor(() => expect(services.closeTab).toHaveBeenCalledWith('tab-1'))
    expect(services.request).toHaveBeenCalledWith(session, { kind: 'release' })
    expect(services.remember).toHaveBeenCalledWith(session, 'http://localhost:3000/a', ownTab.viewport)
    expect(desk.blocked()).toBe(true)
    await desk.run({ kind: 'status' })
    expect(services.request).toHaveBeenCalledTimes(1)
  })
})
