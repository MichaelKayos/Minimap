import { computed, ref, shallowRef } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { addressOf, type Viewport } from '../../../shared/browser'
import type { PreviewRequest, PreviewState } from '../../../shared/sessions/native-preview'
import { devUrlSource, sourceUrl } from '../../../shared/studio/source'
import type { BrowserTab } from '../browser/tabs'
import type { GuestFrame } from '../browser/viewport'
import { addEvidence, selectedDetails } from '../sessions/native-evidence'
import { evidenceText, publicAddress } from '../sessions/native-preview'
import type { CommentRequest } from '../stores/browser-marking'
import type { useBrowserTabsStore } from '../stores/browser-tabs'
import type { Draft } from '../stores/native-chat'
import type { useNativePreview } from '../stores/native-preview'
import { latest } from '../util/latest'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

type Preview = ReturnType<typeof useNativePreview>
type Action = PreviewRequest['action']

/** Was die Vorschau anfragt und öffnet; die Komponente reicht die Stores und `close` herein. */
export interface PreviewServices {
  request: Preview['request']
  screen: Preview['screen']
  remember: Preview['remember']
  tabs: () => readonly BrowserTab[]
  active: () => BrowserTab | undefined
  activeFrame: () => GuestFrame | undefined
  openCheckTab: ReturnType<typeof useBrowserTabsStore>['openCheckTab']
  setViewport: (viewport: Viewport) => void
  closeTab: (id: string) => Promise<unknown>
  /** Schließt die Vorschau; `focus` gibt den Fokus an den Entwurf zurück. */
  close: (focus?: boolean) => void
}

interface PreviewInputs {
  session: SessionId
  /** Adresse und Viewport vom letzten Mal in dieser Session. */
  previous: { address: string; viewport: Viewport } | undefined
  /** Die Session, die die Komponente gerade zeigt. */
  current: () => SessionId
  disabled: () => boolean
  draft: () => Draft
  /** Ob das Modell Bilder annimmt (`previewImages`). */
  images: () => boolean
}

/**
 * Die Vorschau einer nativen Session (infrastructure/24): Entwicklungsserver prüfen, starten und
 * beenden, die lokale Adresse im Prüftab öffnen, regelmäßig den Stand holen und Belege an den
 * Entwurf hängen. Nur die letzte Antwort auf `request` zählt. Nach dem Abbau, für eine andere
 * Session oder gesperrt (`blocked`) ändert keine Antwort mehr etwas. Gepollt wird nur, solange
 * nichts anderes läuft, ein Stand da ist und ein Tab offen ist oder der Server läuft.
 */
export function useNativePreviewSession(inputs: PreviewInputs, services: PreviewServices) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeActions)
  const { session, previous } = inputs
  const address = ref(previous?.address ?? '')
  const feedback = ref('')
  const included = ref('')
  const problem = ref('')
  const state = shallowRef<PreviewState>()
  let polling = false
  let disposed = false
  const next = latest()
  const blocked = () => disposed || inputs.disabled() || inputs.current() !== session
  const { busy, run: guarded } = createBusy(blocked)
  const tab = computed(() => {
    const active = services.active()
    return active?.chat && active.prototypeId === session ? active : undefined
  })
  /** Ob gepollt wird; `polling` ist absichtlich nicht reaktiv, damit der Takt beim Pollen nicht neu beginnt. */
  const canPoll = () => !busy.value && !polling && !!state.value && (!!tab.value || state.value.server !== 'stopped')

  async function request(action: Action) {
    const fresh = next()
    const result = await services.request(session, action)
    if (!fresh() || blocked()) return undefined
    if (!result) {
      problem.value = t.value.failed
      return undefined
    }
    const keep = action.kind === 'status' || action.kind === 'start'
    state.value = { ...result, scripts: keep ? result.scripts : (state.value?.scripts ?? []) }
    return result
  }

  async function run(action: Action): Promise<void> {
    await guarded(async () => {
      problem.value = ''
      await request(action)
    })
  }

  async function poll(): Promise<void> {
    polling = true
    try {
      await request({ kind: 'poll' })
    } finally {
      polling = false
    }
  }

  async function openTab(source: Exclude<ReturnType<typeof devUrlSource>, { reason: unknown }>): Promise<void> {
    problem.value = ''
    if (!(await request({ kind: 'allow', origin: source.origin }))) return
    const id = await services.openCheckTab(source, session, true, () => !blocked())
    if (blocked()) return
    if (typeof id !== 'string') {
      problem.value = t.value.failed
      return
    }
    if (previous?.address === sourceUrl(source)) services.setViewport(previous.viewport)
  }

  /** Öffnet die eingegebene Adresse im Prüftab; `occupied`, wenn schon ein Prüftab offen ist. */
  async function open(): Promise<void> {
    if (services.tabs().some((item) => item.check)) {
      problem.value = messages.value.nativeDesk.occupied
      return
    }
    const source = devUrlSource(address.value)
    if ('reason' in source) {
      problem.value = t.value.local
      return
    }
    await guarded(() => openTab(source))
  }

  /** Merkt sich die geöffnete Adresse samt Viewport für das nächste Mal. */
  function remember(): void {
    const current = tab.value
    if (current?.source?.kind !== 'url' || current.problem) return
    const source = devUrlSource(publicAddress(current.guest?.url) ?? addressOf(current.source))
    if ('reason' in source) return
    address.value = sourceUrl(source)
    services.remember(session, address.value, current.viewport)
  }

  /** Schließt den eigenen Prüftab und gibt die Freigabe des Servers zurück. */
  async function disconnect(): Promise<void> {
    remember()
    const own = services.tabs().find((item) => item.chat && item.prototypeId === session)
    const release = services.request(session, { kind: 'release' })
    if (own) await services.closeTab(own.id)
    await release
  }

  const current = (selection: CommentRequest) =>
    tab.value?.id === selection.tabId && tab.value.guest?.documentEpoch === selection.documentEpoch

  function evidence(selection?: CommentRequest): string {
    const frame = services.activeFrame()
    return evidenceText(feedback.value, t.value.evidence, {
      url: publicAddress(tab.value?.guest?.url),
      viewport: frame?.layout ?? (frame && { width: frame.width, height: frame.height }),
      selection: selection?.kind === 'elements' ? selectedDetails(selection.targets) : selection?.area,
      output: included.value || undefined
    })
  }

  /** Das Bild eines Ausschnitts; `undefined` mit gesetztem `problem`, wenn es nicht geht. */
  async function capture(selection: Extract<CommentRequest, { kind: 'area' }>) {
    if (!inputs.images()) {
      problem.value = t.value.limit
      return undefined
    }
    const { tabId, documentEpoch: epoch, capture } = selection
    const image = (await services.request(session, { kind: 'capture', tabId, epoch, captureId: capture.captureId }))
      ?.image
    if (!image || !current(selection)) {
      problem.value = t.value.changed
      return undefined
    }
    return image
  }

  async function attach(selection?: CommentRequest): Promise<void> {
    if (selection && !current(selection)) {
      problem.value = t.value.changed
      return
    }
    let image: Uint8Array | undefined
    if (selection?.kind === 'area') {
      image = await capture(selection)
      if (!image) return
    }
    if (blocked()) return
    if (!addEvidence(inputs.draft(), evidence(selection), image)) {
      problem.value = t.value.limit
      return
    }
    services.close(true)
  }

  async function shoot(): Promise<void> {
    const frame = services.activeFrame()
    const guest = tab.value?.guest
    if (!frame || !guest) return
    const shot = await services.screen(guest.tabId, guest.documentEpoch, frame.layout ?? frame)
    if (shot) await attach(shot)
    else problem.value = t.value.failed
  }

  /** Hängt Rückmeldung und Belege an den Entwurf: eine Auswahl, den ganzen Bildschirm oder nur den Text. */
  async function add(selection?: CommentRequest, screen = false): Promise<void> {
    await guarded(() => (screen ? shoot() : attach(selection)))
  }

  function dispose(): void {
    disposed = true
    void disconnect()
  }

  return {
    address,
    feedback,
    included,
    problem,
    state,
    busy,
    tab,
    canPoll,
    blocked,
    run,
    poll,
    open,
    disconnect,
    add,
    dispose
  }
}
