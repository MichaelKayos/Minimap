import type { AbsolutePath, ConnectionId, SessionId } from '../../shared/brands'
import type { PreviewRequest } from '../../shared/sessions/native-preview'
import { noStoredTabs } from '../../shared/browser'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import type { BrowserHost } from '../ports/browser-host'
import type { CaptureStore } from '../ports/capture-store'
import type { WindowConnection } from '../ports/connection'
import type { Disposable } from '../ports/disposable'
import { createGuestTabs, type GuestTabs } from './guest-tabs'
import { createSourceResolver } from './sources'

type Dependencies = Parameters<typeof createGuestTabs>[0]
export type GuestParts = Pick<Dependencies, 'watcher' | 'scopeOf' | 'log' | 'tabStore'> & {
  browserHost: (log: Dependencies['log'], consoleLine: (tabId: string, line: string) => void) => BrowserHost
}
/**
 * Was das Studio den Gästen gibt (erweiterungen/30): seine Quellen (Prototypen, registrierte Dev-Herkünfte) und die
 * dauerhafte Ablage der Aufnahmen. Ohne Anmeldung öffnen nur Chat-Tabs; Studio-Tabs sind `blocked-origin`, und die
 * Tabs des Studios werden weder gelesen noch gemerkt.
 */
interface StudioRegistration {
  activeMarking?(root: AbsolutePath): Promise<number | undefined>
  resolve: Dependencies['resolve']
  captureStore: CaptureStore
}
type Owner = Parameters<GuestTabs['openTab']>[0]
type Permit = {
  root: AbsolutePath
  page: WindowConnection
  sessionId: SessionId
  origin: string
  approved: () => boolean
  console: string
  cleanup: Disposable
}
type Guest = { grant: Permit }
type Shot = { root: AbsolutePath; epoch: number; png: Uint8Array; guest?: Guest }
const blocked = { reason: 'blocked-origin' } as const

// Erst die abgeschlossene Aufnahme erhält die Bindung an diese konkrete
// Instanz eines Prüftabs. Die Dokumentgeneration allein ist nicht eindeutig.
function previewImages() {
  const images = new Map<string, Shot>()
  const store: CaptureStore = {
    usage: async (root) =>
      [...images.values()].reduce((sum, item) => sum + (item.root === root ? item.png.length : 0), 0),
    async save(root, info, png) {
      if (images.size >= 16) images.delete(images.keys().next().value!)
      images.set(info.captureId, { root, epoch: info.documentEpoch, png })
      return { ok: true }
    },
    async remove(root, id) {
      if (images.get(id)?.root === root) images.delete(id)
      return { ok: true }
    },
    link: async () => ({ reason: 'unavailable' }),
    removeLinked: async () => ({ reason: 'unavailable' })
  }
  function bind(id: string, guest: Guest) {
    const image = images.get(id)
    if (!image || image.root !== guest.grant.root) return false
    image.guest = guest
    return true
  }
  function take(id: string, guest: Guest, epoch: number) {
    const found = images.get(id)
    if (found?.guest !== guest || found.epoch !== epoch) return
    images.delete(id)
    return found.png
  }
  function forget(guest: Guest) {
    for (const [id, image] of images) if (image.guest === guest) images.delete(id)
  }
  return { store, take, bind, forget, clear: () => images.clear() }
}

type Verify = (owner: Owner, tabId: string) => Guest | undefined
function guarded(studio: GuestTabs, verify: Verify): GuestTabs {
  async function use<T>(owner: Owner, id: string, action: () => Promise<T>) {
    if (studio.tabKind(id) === 'studio') return action()
    const guest = verify(owner, id)
    if (!guest) return blocked
    const value = await action()
    return verify(owner, id) === guest ? value : blocked
  }
  return {
    ...studio,

    navigate: (owner, id, action, allowed) => use(owner, id, () => studio.navigate(owner, id, action, allowed)),
    history: (owner, id, direction) => use(owner, id, () => studio.history(owner, id, direction)),
    place(owner, id, geometry) {
      if (studio.tabKind(id) === 'studio' || verify(owner, id)) studio.place(owner, id, geometry)
    },
    freeze: (owner, id) => use(owner, id, () => studio.freeze(owner, id)),
    hide(owner, id, frozen) {
      if (studio.tabKind(id) === 'studio' || verify(owner, id)) studio.hide(owner, id, frozen)
    },
    thaw(owner, id) {
      if (studio.tabKind(id) === 'studio' || verify(owner, id)) studio.thaw(owner, id)
    },
    hover: (owner, at) => use(owner, at.tabId, () => studio.hover(owner, at)),
    pick: (owner, at) => use(owner, at.tabId, () => studio.pick(owner, at)),
    pickNode: (owner, at) => use(owner, at.tabId, () => studio.pickNode(owner, at)),
    candidates: (owner, at) => use(owner, at.tabId, () => studio.candidates(owner, at)),
    reanchor: (owner, at) => use(owner, at.tabId, () => studio.reanchor(owner, at))
  }
}

const unavailable = { reason: 'unavailable' } as const

/** Die Ablage des angemeldeten Studios; ohne Anmeldung geht keine Aufnahme eines Studio-Tabs. */
function studioCaptures(current: () => CaptureStore | undefined): CaptureStore {
  return {
    usage: async (root) => (await current()?.usage(root)) ?? unavailable,
    save: async (root, info, png) => (await current()?.save(root, info, png)) ?? unavailable,
    remove: async (root, id) => (await current()?.remove(root, id)) ?? unavailable,
    link: async (root, id, noteId) => (await current()?.link(root, id, noteId)) ?? unavailable,
    removeLinked: async (root, noteId) => (await current()?.removeLinked(root, noteId)) ?? unavailable
  }
}

/**
 * Die Gäste des Kerns (erweiterungen/30): Chat-Tabs der Vorschau nativer Sessions laufen ohne Studio. Das Studio
 * meldet sich mit `register` an und bekommt Studio-Tabs; `dispose` der Anmeldung schließt nur sie.
 */
export function previewGuests(parts: GuestParts) {
  let registered: StudioRegistration | undefined
  const pages = new Map<ConnectionId, Permit>()
  const guests = new Map<string, Guest>()
  const captures = previewImages()
  let agentLog: ((id: string, line: string) => void) | undefined
  const host = parts.browserHost(parts.log, (id, line) => {
    const guest = guests.get(id)
    if (!guest || !valid(guest.grant)) return
    const permit = guest.grant
    const text = stripVTControlCharacters(line.slice(-16000)) + '\n'
    permit.console = (permit.console + text).slice(-16000)
    agentLog?.(id, text)
  })
  const studio = createGuestTabs({
    ...parts,
    host,
    resolve: async (owner, source, id) => (registered ? registered.resolve(owner, source, id) : blocked),
    captureStore: studioCaptures(() => registered?.captureStore),
    chat: {
      captureStore: captures.store,
      async resolve(owner, source, id) {
        const grant = pages.get(owner.id)
        if (!grant || grant.sessionId !== id || source.kind !== 'url' || !valid(grant)) return blocked
        const resolve = createSourceResolver({
          environmentOf: () => grant.root,
          registeredOrigin: async (_, origin) => (origin === grant.origin ? {} : undefined),
          fileRoot: async () => grant.root
        })
        const result = await resolve(owner, source, id)
        return valid(grant) ? result : blocked
      }
    }
  })
  const listening = host.on((event) => {
    if (event.kind === 'closed') forget(event.tabId)
  })
  function valid(grant: Permit) {
    return pages.get(grant.page.id) === grant && grant.approved()
  }
  function verify(owner: Owner, id: string) {
    const guest = guests.get(id)
    return guest?.grant.page.id === owner.id && valid(guest.grant) ? guest : undefined
  }
  function forget(id: string) {
    const guest = guests.get(id)
    if (guest) captures.forget(guest)
    guests.delete(id)
  }
  const close = studio.closeTab
  studio.closeTab = async (owner, id) => {
    if (guests.get(id)?.grant.page.id === owner.id) forget(id)
    await close(owner, id)
  }
  function revoke(grant: Permit) {
    if (pages.get(grant.page.id) !== grant) return
    pages.delete(grant.page.id)
    grant.cleanup.dispose()
    for (const [id, guest] of guests) {
      if (guest.grant === grant)
        void studio.closeTab(grant.page, id).catch((error) => parts.log.error('Vorschautab schließen', error))
    }
  }
  function release(page: WindowConnection, sessionId: SessionId) {
    const grant = pages.get(page.id)
    if (grant?.sessionId === sessionId) revoke(grant)
  }
  function allow(
    page: WindowConnection,
    sessionId: SessionId,
    root: AbsolutePath,
    origin: string,
    approved: () => boolean
  ) {
    const last = pages.get(page.id)
    if (last?.sessionId === sessionId && last.root === root && last.origin === origin && valid(last)) return
    if (last) revoke(last)
    const scope = parts.scopeOf(page)
    const cleanup = { dispose: () => revoke(grant) }
    const grant: Permit = {
      root,
      page,
      sessionId,
      origin,
      approved,
      console: '',
      cleanup: { dispose: () => scope.disown(cleanup) }
    }
    pages.set(page.id, grant)
    scope.own(cleanup)
  }
  const originalOpen = studio.openTab
  studio.openTab = async (owner, tab) => {
    if (studio.tabKind(tab.tabId)) return blocked
    if (!tab.chat && registered) return originalOpen(owner, tab)
    const grant = pages.get(owner.id)
    if (!tab.check || !grant || !valid(grant) || tab.prototypeId !== grant.sessionId || guests.has(tab.tabId))
      return blocked
    if (tab.source.kind !== 'url' || tab.source.origin !== grant.origin) return blocked
    const guest = { grant }
    guests.set(tab.tabId, guest)
    const result = await originalOpen(owner, { ...tab, chat: true })
    if (verify(owner, tab.tabId) !== guest) {
      if (guests.get(tab.tabId) === guest) await studio.closeTab(owner, tab.tabId)
      else if (!studio.tabKind(tab.tabId)) await host.close(tab.tabId)
      return blocked
    }
    if ('reason' in result) forget(tab.tabId)
    return result
  }
  const rawTab = studio.checkTab
  studio.checkTab = (id) => {
    const tab = rawTab(id)
    if (studio.tabKind(id) === 'studio') return tab
    return tab && verify(tab.owner, id) ? tab : undefined
  }
  const capture = studio.capture
  studio.capture = async (owner, root, area) => {
    if (studio.tabKind(area.tabId) === 'studio') return capture(owner, root, area)
    const guest = verify(owner, area.tabId)
    if (!guest || guest.grant.root !== root) return blocked
    const result = await capture(owner, root, area)
    if ('reason' in result) return result
    const current = studio.checkTab(area.tabId)
    if (
      verify(owner, area.tabId) === guest &&
      current?.guest.documentEpoch === area.documentEpoch &&
      captures.bind(result.captureId, guest)
    )
      return result
    await captures.store.remove(root, result.captureId)
    return { reason: 'stale-document' }
  }
  function take(grant: Permit, action: Extract<PreviewRequest['action'], { kind: 'capture' }>) {
    const guest = verify(grant.page, action.tabId)
    const tab = studio.checkTab(action.tabId)
    if (guest?.grant !== grant || !tab || tab.guest.crashed || tab.guest.documentEpoch !== action.epoch) return
    if (tab.source?.kind !== 'url' || tab.source.origin !== grant.origin) return
    return captures.take(action.captureId, guest, action.epoch)
  }
  function current(page: WindowConnection, sessionId: SessionId) {
    const permit = pages.get(page.id)
    if (permit?.sessionId !== sessionId) return
    if (valid(permit)) return permit
    revoke(permit)
  }
  // Die Tabs des Studios merkt nur ein angemeldetes Studio (`APP_FILES.browserTabs`).
  const { restore, save } = studio
  studio.restore = (root) => (registered ? restore(root) : noStoredTabs())
  studio.save = (root, stored) => (registered ? save(root, stored) : false)
  function register(registration: StudioRegistration): Disposable {
    registered = registration
    return {
      dispose() {
        if (registered !== registration) return
        registered = undefined
        void studio.closeStudioTabs().catch((error) => parts.log.error('Studio-Tabs schließen', error))
      }
    }
  }
  function dispose() {
    listening.dispose()
    for (const grant of pages.values()) revoke(grant)
    captures.clear()
    studio.dispose()
  }
  return {
    studio: guarded(studio, verify),
    async activeMarking(root: AbsolutePath) {
      const current = registered
      const gap = await current?.activeMarking?.(root)
      return current === registered ? gap : undefined
    },
    isChat: (id: string) => studio.tabKind(id) === 'chat',
    host,
    verify,
    allow,
    release,
    take,
    current,
    register,
    dispose,
    consoleForAgent(listener: NonNullable<typeof agentLog>) {
      agentLog = listener
    }
  }
}

/** Die Gäste des Kerns, wie der Zusammenbau und das Studio sie sehen (erweiterungen/36). */
export type PreviewGuests = ReturnType<typeof previewGuests>
