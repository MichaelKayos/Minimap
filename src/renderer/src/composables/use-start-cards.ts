import { computed, nextTick, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import { followValue } from '../../../shared/contract/follow-value'
import type { RecentEnvironment } from '../../../shared/environment'
import type { SessionOverviews } from '../../../shared/session'
import { api } from '../app/api'
import { doingText, type SandboxDoing } from '../start/sandbox-texts'
import { startCards, type ActionFailure, type StartCard } from '../start/start-page'
import { useSandboxStore } from '../stores/sandbox'
import { useDomEvent } from './use-dom-event'
import { useStartMessages } from './use-start-i18n'
import { useOrphans } from './use-orphans'
import { useSandboxChanges } from './use-sandbox-changes'
import { useSandboxRemoval } from './use-sandbox-removal'

interface StartCardsPage {
  environments: Readonly<Ref<RecentEnvironment[] | undefined>>
  overviews: Readonly<Ref<SessionOverviews>>
  /** Der Hinweis über der Liste. */
  failure: Ref<ActionFailure | undefined>
  /** Setzt die Tastatur auf den Eintrag an dieser Stelle; ist der Nutzer woanders, bleibt sie dort. */
  focusEntry: (index: number) => void
  /** Setzt sie auf den letzten Eintrag, wenn das Element mit dem Fokus verschwand. */
  refocus: () => Promise<void>
}

/**
 * Die Karten der Startseite: jede Umgebung mit Übersicht und Änderungen, soweit es sie schon gibt, verwaiste Sandboxes
 * zuerst (sandbox-projekt/06). Dazu „Behalten …“ der verwaisten und das Löschen jeder Sandbox (sandbox-projekt/08), samt
 * Rückfrage.
 */
export function useStartCards({ environments, overviews, failure, focusEntry, refocus }: StartCardsPage) {
  /** Erst nach der Liste; wer aus einer Sandbox zurückkommt, sieht ihren neuen Stand. */
  const { changes, load: loadChanges } = useSandboxChanges((path) => api.sandbox.changes(path))
  const { orphans, foreign, moving, look, follow, keep } = useOrphans({
    subscribe: (listener) => api.sandbox.onOrphansChanged(listener),
    request: () => api.sandbox.orphans(),
    foreignWriters: () => api.sandbox.foreignWriters(),
    keep: (path) => useSandboxStore().keepOrphan(path)
  })
  const cards = computed(() => startCards(environments.value, overviews.value, changes.value, orphans.value))
  const readChanges = () => void loadChanges(cards.value?.map(({ environment }) => environment))
  watch([environments, orphans], readChanges)
  watch(orphans, () => void look())
  useDomEvent('window', 'focus', () => {
    readChanges()
    void look()
  })

  const removal = useSandboxRemoval()
  /** Die Sandboxes, die Minimap gerade löscht, auch auf Wunsch eines anderen Fensters. */
  const removing = ref<ReadonlySet<string>>(new Set())

  /** Minimap verschiebt oder löscht gerade eine verwaiste: Solange geht an keiner etwas. */
  const working = computed(
    () => moving.value !== undefined || orphans.value.some(({ path }) => removing.value.has(path))
  )

  function doing(path: string): SandboxDoing | undefined {
    if (moving.value === path) return 'moving'
    return removing.value.has(path) ? 'removing' : undefined
  }
  const t = useStartMessages()
  const doingNow = computed(() => {
    for (const { environment } of cards.value ?? []) {
      const now = doing(environment.path)
      if (now) return `${environment.name}: ${doingText(t.value, now)}`
    }
    return ''
  })

  let unfollow: (() => void)[] = []
  onMounted(() => {
    const followRemoving = followValue(
      (listener: (paths: string[]) => void) => api.sandbox.onRemovingChanged(listener),
      () => api.sandbox.removing(),
      (paths) => (removing.value = new Set(paths))
    )
    unfollow = [follow(), followRemoving]
  })
  onUnmounted(() => unfollow.forEach((stop) => stop()))

  /**
   * Die Sandbox, deren Löschen gerade fragt. Verschwindet sie, oder ist sie inzwischen verwaist oder keine verwaiste mehr,
   * schließt sich die Frage: Die Zustimmung gälte sonst für etwas anderes.
   */
  const asked = computed(() => {
    const { value } = removal.question
    const card = value && cards.value?.find(({ environment }) => environment.path === value.path)
    if (!card || (card.orphan === undefined) !== (value.seen !== undefined)) return undefined
    const { path, name, seen = { changes: card.changes, work: { sessions: 0, terminals: 0 } } } = value
    return { path, name, ...seen }
  })

  // Sonst hielte die unsichtbare Frage jede weitere auf.
  watch([removal.question, asked], () => {
    if (!removal.question.value || asked.value) return
    removal.cancel()
    // Mit der Karte verschwand der Knopf, der fragte.
    void refocus()
  })

  let stopWaiting = (): void => {}
  onUnmounted(() => stopWaiting())

  /** Danach steht die Tastatur an derselben Stelle der Liste. */
  async function settle(path: string, act: (path: string) => Promise<ActionFailure | undefined>): Promise<void> {
    const index = cards.value?.findIndex(({ environment }) => environment.path === path) ?? 0
    failure.value = undefined
    failure.value = await act(path)
    await nextTick()
    focusEntry(index)
    stopWaiting()
    // Ihr Eintrag in „Zuletzt geöffnet“ geht erst mit der nächsten Liste und nähme den Fokus mit.
    stopWaiting = watch(
      cards,
      () => {
        if (cards.value?.some(({ environment }) => environment.path === path)) return
        stopWaiting()
        if (document.activeElement === document.body) focusEntry(index)
      },
      { flush: 'post' }
    )
  }

  return {
    cards,
    foreign,
    working,
    asked,
    /** Was Minimap gerade mit dieser Sandbox tut. */
    doing,
    /** Dasselbe Wort mit ihrem Namen, zum Vorlesen; leer, wenn nichts läuft. */
    doingNow,
    /** „Löschen“ einer verwaisten oder „Sandbox löschen …“. */
    async ask({ environment, orphan }: StartCard): Promise<void> {
      if (orphan) return removal.askOrphan(environment)
      failure.value = undefined
      const found = await removal.ask(environment)
      // Eine abgebrochene Frage antwortet spät und nähme sonst einen neueren Hinweis weg.
      if (found) failure.value = found
    },
    cancel: removal.cancel,
    keep: (path: string) => settle(path, keep),
    /** Nach der Zustimmung in der Rückfrage. */
    remove: (path: string) => settle(path, removal.remove)
  }
}
