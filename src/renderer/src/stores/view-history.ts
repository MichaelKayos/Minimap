import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import {
  canBack,
  canForward,
  empty,
  go,
  push,
  replaceCurrent,
  type History,
  type Resolves,
  type View
} from '../shell/view-history'

/** Was die Umgebung dem Verlauf leiht: zeigen, lesen und prüfen (`use-view-history.ts`). */
export interface ViewHistoryHost {
  /** Ob die Ansicht noch zu zeigen ist (die Session gibt es noch, das Feature auch). */
  resolves: Resolves
  /**
   * Zeigt die Ansicht, so wie es sie heute noch gibt. `true`: Der Wechsel ist
   * durch; `false`: Er kam nicht zustande, etwa nach „Abbrechen“ in der Rückfrage.
   */
  show(view: View): Promise<boolean>
  /** Die Ansicht, die jetzt zu sehen ist. */
  current(): View | undefined
}

/**
 * Der Verlauf der Ansichten dieses Fensters (app-rahmen/30). Die Titelzeile
 * (`TitleBar.vue`, in `App.vue`) trägt Zurück und Vor, die Umgebung
 * (`EnvironmentView.vue`) kennt ihre Ansichten: Hier treffen sich beide, wie
 * beim Knopf der Seitenleiste (`drawer.ts`).
 */
export const useViewHistoryStore = defineStore('viewHistory', () => {
  const history = shallowRef<History>(empty)
  const host = shallowRef<ViewHistoryHost>()
  /** Während eines Wechsels per Zurück oder Vor zählt, was dabei sichtbar wird, nicht als neue Ansicht. */
  let restoring = false

  const resolves: Resolves = (view) => host.value?.resolves(view) ?? false
  const hasBack = computed(() => !!host.value && canBack(history.value, resolves))
  const hasForward = computed(() => !!host.value && canForward(history.value, resolves))

  /** Die Umgebung zeigt eine neue Ansicht. */
  function record(view: View): void {
    if (!restoring) history.value = push(history.value, view)
  }

  async function step(direction: -1 | 1): Promise<void> {
    const attached = host.value
    if (!attached || restoring) return
    const target = go(history.value, direction, resolves)
    if (!target) return
    const before = history.value
    history.value = target.history
    restoring = true
    let shown = false
    try {
      shown = await attached.show(target.view)
    } finally {
      restoring = false
    }
    // Der Wechsel kam nicht zustande, etwa weil eine Datei mit Änderungen „Abbrechen“ hörte: alles bleibt.
    if (!shown) {
      history.value = before
      return
    }
    // Der Eintrag hält, was jetzt zu sehen ist: ohne Inhalte, die es nicht mehr gibt (app-rahmen/44).
    const now = attached.current()
    if (now) history.value = replaceCurrent(history.value, now)
  }

  /** Ein Schritt zurück. */
  const back = (): Promise<void> => step(-1)
  /** Ein Schritt vor. */
  const forward = (): Promise<void> => step(1)

  /** Die Umgebung meldet sich an; sie meldet sich beim Schließen ab, und der Verlauf beginnt neu. */
  function attach(next: ViewHistoryHost): () => void {
    host.value = next
    history.value = empty
    return () => {
      if (host.value !== next) return
      host.value = undefined
      history.value = empty
    }
  }

  return { hasBack, hasForward, record, back, forward, attach }
})
