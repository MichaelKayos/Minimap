import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import type { ViewportSize } from '../../../shared/browser'
import { api } from '../app/api'
import { coversGuest } from '../browser/covering'
import { createFreezer } from '../browser/freeze'
import { useAgentAccessStore } from '../stores/agent-access'
import { useDrawerStore } from '../stores/drawer'
import { useNoticesStore } from '../stores/notices'
import { useOverlaysStore } from '../stores/overlays'
import { useWhiteboardStore } from '../stores/whiteboard'

const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()))

/**
 * Jede Fläche der App über der Gastseite (Dialog, HTML-Menü, Schublade, Stapel der
 * Hinweise) friert sie ein: `freeze` → Bild malen → `hide`, beim Schließen `thaw`
 * und das Bild zwei Frames später weg (design-studio/09, Spike 03). Native Menüs
 * melden sich nirgends an und lösen nichts aus. Markieren (design-studio/13)
 * friert ebenso ein: Zeiger und Tasten landen auf der Fläche der App über dem
 * Bild, die Seite bekommt keine Eingabe.
 */
export function useGuestFreeze(options: {
  tabId: () => string | undefined
  /** Die Seite ist zu sehen (Tab mit Gast, Ansicht sichtbar). */
  showing: () => boolean
  ownerDialog?: () => boolean
  /** Eine eigene Fläche der App liegt über der Seite (Markieren, design-studio/13). */
  holding?: () => boolean
}) {
  const overlays = useOverlaysStore()
  const drawer = useDrawerStore()
  const notices = useNoticesStore()
  const access = useAgentAccessStore()
  const whiteboard = useWhiteboardStore()
  /** Die Aufnahme als `blob:`-Adresse (CSP `img-src 'self' blob:`). */
  const image = shallowRef<string>()
  /**
   * Die Aufnahme wurde abgewiesen: Die View ist ohne Bild verborgen. Die Gastfläche
   * meldet dann `shown: false` statt ihres Rechtecks und danach wieder das Rechteck.
   */
  const concealed = shallowRef(false)
  /** Was das gezeigte Bild ist: Dokumentgeneration und Layoutgröße der Seite (für das Markieren). */
  const seen = shallowRef<{ documentEpoch: number; viewport: ViewportSize; scroll?: { x: number; y: number } }>()
  let pending: typeof seen.value

  const covered = computed(
    () =>
      coversGuest({
        overlays: overlays.stack.length - Number(!!options.ownerDialog?.()),
        drawer: drawer.visible,
        rightDrawer: drawer.rightDrawerVisible,
        operations: notices.stackShown || access.access.requests.length > 0,
        // Ein Dialog mit eigener Gastseite liegt über dem Whiteboard.
        whiteboard: whiteboard.shown && !options.ownerDialog?.()
      }) ||
      (options.holding?.() ?? false)
  )

  function show(jpeg: Uint8Array | undefined): void {
    if (image.value) URL.revokeObjectURL(image.value)
    // Eine Seite, die noch lädt, kann eine leere Aufnahme liefern: Die Fläche bleibt dann leer, statt ein kaputtes Bild zu zeigen.
    image.value = jpeg?.length ? URL.createObjectURL(new Blob([jpeg.slice()], { type: 'image/jpeg' })) : undefined
    seen.value = jpeg ? pending : undefined
  }

  const freezer = createFreezer({
    freeze: async (tabId) => {
      const frozen = await api.browser.freeze({ tabId })
      pending =
        'reason' in frozen
          ? undefined
          : {
              documentEpoch: frozen.documentEpoch,
              viewport: frozen.viewport,
              ...(frozen.scroll && { scroll: frozen.scroll })
            }
      return frozen
    },
    hide: (tabId, frozenId) => void api.browser.hide({ tabId, frozenId }),
    thaw: (tabId) => void api.browser.thaw({ tabId }),
    conceal: () => {
      concealed.value = true
    },
    reveal: () => {
      concealed.value = false
    },
    show,
    frame
  })

  watch(
    () => [covered.value && options.showing(), options.tabId()] as const,
    ([cover, tabId]) => {
      if (cover && tabId) void freezer.cover(tabId)
      else void freezer.uncover()
    },
    { immediate: true }
  )
  onScopeDispose(() => {
    void freezer.uncover()
    show(undefined)
  })

  return {
    image,
    concealed,
    seen,
    /** Das Bild gehört zu einem älteren Dokument: neu einfrieren. */
    renew: () => {
      const tabId = options.tabId()
      if (tabId) void freezer.renew(tabId)
    }
  }
}
