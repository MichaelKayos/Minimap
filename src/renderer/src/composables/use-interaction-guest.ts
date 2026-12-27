import { computed, onScopeDispose, ref, watch } from 'vue'
import type { Failure } from '../../../shared/failure'
import type { GuestEnd } from '../../../shared/interactions/frame'
import { useInteractionsStore } from '../stores/interactions'
import { useWhiteboardStore } from '../stores/whiteboard'

/**
 * Der Gast einer Frage im App-Rahmen (agent-driven-interactions/04): öffnet ihn
 * zu jeder Fassung neu und schließt ihn mit dem Rahmen. `tabId` ist `undefined`,
 * solange er lädt, und `false`, wenn er nicht öffnen konnte oder an ein anderes
 * Fenster ging; scheiterte die Anfrage selbst, steht der Fehler in `failure`.
 * Überholen sich zwei Aufrufe, zählt nur die Antwort des letzten.
 *
 * Endet der Gast, während der Rahmen offen bleibt (`ended`, Ticket 09), ist `tabId` `false`; einen entladenen
 * holt der Rahmen von selbst zurück, sobald er sichtbar ist (`hidden`), mit seinem Checkpoint. Einen
 * abgestürzten oder beendeten lädt erst der Nutzer neu. Ein Baustein eines Kurztyps hat keinen Gast: `open`
 * zeigt ihn nur in diesem Fenster (`local`, Ticket 11), Sperre und Übernahme bleiben dieselben.
 * `covered`: Das Whiteboard liegt darüber, der Rahmen verbirgt den Gast.
 */
export function useInteractionGuest(
  interactionId: () => string,
  version: () => number,
  life: { ended?: () => GuestEnd | undefined; hidden?: () => boolean | undefined } = {}
) {
  const store = useInteractionsStore()
  const tabId = ref<string | false>()
  /** Ein Baustein ohne Gast (Ticket 11) ist in diesem Fenster gezeigt; `tabId` ist dann `false`. */
  const local = ref(false)
  const failure = ref<Failure>()
  let latest = 0

  async function open(): Promise<void> {
    const call = ++latest
    tabId.value = undefined
    local.value = false
    failure.value = undefined
    const opened = await store.openGuest(interactionId())
    if (call !== latest) return
    if ('kind' in opened) failure.value = opened
    local.value = 'local' in opened
    tabId.value = 'tabId' in opened ? opened.tabId : false
  }

  /** Der Gast gehört nicht mehr diesem Fenster; ein laufendes Öffnen zählt nicht mehr. */
  function lose(): void {
    latest++
    tabId.value = false
    local.value = false
  }

  // Zwei Quellen statt eines neuen Arrays je Lauf: Sonst öffnete jede neue Auswahl den Gast neu.
  watch([interactionId, version], open, { immediate: true })
  watch(
    () => [life.ended?.(), Boolean(life.hidden?.())] as const,
    ([ended, hidden]) => {
      if (ended === 'unloaded' && !hidden) void open()
      else if (ended && tabId.value !== false) lose()
    }
  )
  onScopeDispose(() => store.closeGuest(interactionId()))

  // Die native Ansicht läge über dem Whiteboard und nähme seine Klicks (app-whiteboards/04).
  const whiteboard = useWhiteboardStore()
  const covered = computed(() => whiteboard.shown)

  return { tabId, local, failure, covered, open, lose }
}
