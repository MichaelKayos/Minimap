import { useReadingPositionsStore } from './reading-positions'
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import {
  remember,
  restoredReading,
  addJump,
  type ViewHistoryEntry,
  canBack,
  canForward,
  empty,
  exactHistoryView,
  go,
  historyView,
  push,
  pushWorkspace,
  replaceCurrent,
  type History,
  type Resolves,
  type View
} from '../frame/view-history'

/** Was die Umgebung dem Verlauf leiht: zeigen, lesen und prüfen (`use-view-history.ts`). */
export interface ViewHistoryHost {
  /** Ob die Ansicht noch zu zeigen ist (die Session gibt es noch, das Feature auch). */
  resolves: Resolves
  /**
   * Zeigt die Ansicht, so wie es sie heute noch gibt. `true`: Der Wechsel ist
   * durch; `false`: Er kam nicht zustande, etwa nach „Abbrechen“ in der Rückfrage.
   */
  show(view: ViewHistoryEntry): Promise<boolean>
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
  const positions = useReadingPositionsStore()
  const history = shallowRef<History>(empty)
  const host = shallowRef<ViewHistoryHost>()
  /** Während eines Wechsels per Zurück oder Vor zählt, was dabei sichtbar wird, nicht als neue Ansicht. */
  let restoring: { before: History } | undefined

  const resolves: Resolves = (view) => host.value?.resolves(view) ?? false
  const hasBack = computed(() => !!host.value && canBack(history.value, resolves))
  const hasForward = computed(() => !!host.value && canForward(history.value, resolves))
  /** Die Ansicht, die Zurück zeigen würde, etwa für den Namen eines Zurück-Links (kosten/06). */
  const previous = computed(() => (host.value ? go(history.value, -1, resolves)?.view : undefined))

  function snapshot(): History {
    const now = history.value
    const entry = now.entries[now.index]
    const reading = entry && positions.capture(entry)
    return reading ? remember(now, reading) : now
  }

  function jump(): void {
    if (!restoring) history.value = addJump(snapshot())
  }

  /** Die Umgebung zeigt eine neue Ansicht. */
  function record(view: View): void {
    if (!restoring) history.value = push(snapshot(), view)
  }

  /** Anwenden bleibt im Verlauf, der Wechsel zu einer anderen Ansicht beginnt einen eigenen. */
  function recordWorkspace(mode: 'record' | 'reset', before: View, after: View): void {
    const base = restoring?.before ?? history.value
    restoring = undefined
    history.value = mode === 'reset' ? push(empty, exactHistoryView(after)) : pushWorkspace(base, before, after)
  }

  async function step(direction: -1 | 1): Promise<void> {
    const attached = host.value
    if (!attached || restoring) return
    const before = snapshot()
    const target = go(before, direction, resolves)
    if (!target) return
    const pending = { before }
    history.value = target.history
    restoring = pending
    let shown = false
    let current: boolean
    try {
      shown = await attached.show(target.view)
    } finally {
      current = restoring === pending
      if (current) restoring = undefined
    }
    if (!current) return
    // Der Wechsel kam nicht zustande, etwa weil eine Datei mit Änderungen „Abbrechen“ hörte: alles bleibt.
    if (!shown) {
      history.value = before
      return
    }
    settle(target.view, attached.current(), direction)
  }

  /** Behalte nur die tatsächlich wiederhergestellten Inhalte und ihre Lesestelle (app-rahmen/44). */
  function settle(target: ViewHistoryEntry, now: View | undefined, direction: -1 | 1): void {
    if (!now) return
    const settled = target.kind === 'open' && target.restoreShares ? exactHistoryView(now) : historyView(now)
    if (!settled) return
    const reading = restoredReading(history.value, settled, direction)
    const entry: ViewHistoryEntry = settled
    if (reading && (entry.kind === 'open' || entry.kind === 'detail')) {
      positions.restore(reading)
      const positioned: ViewHistoryEntry = { ...entry, reading }
      history.value = replaceCurrent(history.value, positioned)
      return
    }
    history.value = replaceCurrent(history.value, entry)
  }

  /** Ein Schritt zurück. */
  const back = (): Promise<void> => step(-1)
  /** Ein Schritt vor. */
  const forward = (): Promise<void> => step(1)

  /** Die Umgebung meldet sich an; sie meldet sich beim Schließen ab, und der Verlauf beginnt neu. */
  function attach(next: ViewHistoryHost): () => void {
    host.value = next
    restoring = undefined
    history.value = empty
    return () => {
      if (host.value !== next) return
      host.value = undefined
      restoring = undefined
      history.value = empty
    }
  }

  return { hasBack, hasForward, previous, jump, record, recordWorkspace, back, forward, attach }
})
