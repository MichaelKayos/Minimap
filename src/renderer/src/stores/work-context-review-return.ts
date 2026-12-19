/**
 * Prüfung aus dem Reiter „Reviews“ öffnen und dorthin zurückkehren (M15, Ticket 76; D49, D53).
 * Geöffnet wird die vorhandene Prüfseite aus PR #68 über `openReview(path)`; erst dort wechselt
 * die Seitenleiste zur Ticketliste (Bereich Feature Backlog). Der Ursprung gilt je Fenster und
 * wird nicht gespeichert. Die Navigation ändert weder Git-Ordner noch Schreibziel, Freigaben oder
 * Prüfstatus: Hier wird nur der Hauptbereich gewechselt und der Bereich der Seitenleiste gewählt.
 */
import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { afterNavigation, returnTarget, type ReviewOrigin, type ReviewRestore } from '../work-contexts/review-return'
import { useDrawerStore } from './drawer'
import { useEnvironmentStore } from './environment'
import { useReviewChatStore } from './review-chat'
import { useSidebarStore } from './sidebar'
import { useViewStore } from './view'
import { useWorkContextsStore } from './work-contexts'
import { useWorkflowNavigationStore } from './workflow-navigation'

export const useReviewReturnStore = defineStore('work-context-review-return', () => {
  const mainView = useViewStore()
  const environment = useEnvironmentStore()
  const sidebar = useSidebarStore()
  const drawer = useDrawerStore()
  const contexts = useWorkContextsStore()
  const navigation = useWorkflowNavigationStore()
  const reviewChat = useReviewChatStore()

  const origin = shallowRef<ReviewOrigin>()
  /** Was der Reiter beim Zurückkommen einlöst (`take`). */
  const restore = shallowRef<ReviewRestore>()
  /** Der Ursprung war verschwunden: Die Übersicht zeigt es als Hinweis. */
  const lost = ref(false)

  /** Das Feature Backlog wurde aus dem Reiter gewählt: Seine Seitenleiste kommt erst, wenn es steht. */
  let toBacklog = false

  /** Den Bereich der Seitenleiste erst wählen, wenn der Hauptbereich gewechselt hat (wie `use-ribbon-areas.ts`). */
  function showArea(area: 'features' | 'workContexts'): void {
    const folder = environment.environment?.path
    if (folder) sidebar.setArea(folder, area)
  }

  mainView.onNavigated(({ before, after }) => {
    if (after.kind !== 'review') lost.value = false
    // Eine nicht eingelöste Wiederherstellung gilt nur für den nächsten Wechsel.
    restore.value = undefined
    if (toBacklog && after.kind === 'features') showArea('features')
    toBacklog = false
    const entering = origin.value?.entered === false
    const next = afterNavigation(origin.value, before, after)
    origin.value = next.origin
    if (entering && next.origin?.entered) showArea('features')
    if (!next.restore) return
    restore.value = next.restore
    showArea('workContexts')
    // Der Prüfchat gehört zur Prüfseite: Rechts kehrt der vorherige Inhalt zurück (Ticket 77).
    reviewChat.close()
    // Schmal bleibt die Prüfliste frei; der Entwurf rechts bleibt erhalten (D53).
    if (drawer.narrow) drawer.closeRightDrawer()
  })

  /** Merkt den Rückweg zu diesem Arbeitsstand für die Prüfseite von `path`, die als Nächstes kommt. */
  function arm(contextId: string, path: string, scroll: number): boolean {
    const folder = environment.environment?.path
    if (!folder) return false
    origin.value = { environment: folder, contextId, focus: path, scroll, entered: false }
    return true
  }

  /** Öffnet die Prüfung eines Tickets mit Rückweg zu diesem Arbeitsstand. */
  function open(contextId: string, path: string, scroll: number): void {
    if (arm(contextId, path, scroll)) navigation.openReview(path)
  }

  /**
   * Zurück zum Aufrufer nach einer Einzelentscheidung (Ticket 77, D52): zum Arbeitsstand, wenn die
   * Prüfung dort geöffnet wurde, sonst zur Prüfliste im Feature Backlog.
   */
  function leave(): void {
    reviewChat.close()
    if (origin.value?.entered) void back()
    else navigation.showFeatures()
  }

  /** Die ordnerweite Prüfliste im Feature Backlog, mit ihrer Seitenleiste; ohne Ursprung. */
  function backlog(): void {
    toBacklog = true
    navigation.showFeatures()
  }

  /** Zurück zum Ursprung; ist er verschwunden, zur Übersicht der Arbeitsstände mit Hinweis. */
  async function back(): Promise<boolean> {
    const from = origin.value
    if (!from) return false
    const folder = environment.environment?.path
    if (returnTarget(from, folder, contexts.exists) === 'context')
      return mainView.navigate([{ type: 'park' }, { type: 'workContext', id: from.contextId }])
    origin.value = undefined
    const shown = await mainView.navigate([{ type: 'park' }, { type: 'workContext' }])
    if (shown) showArea('workContexts')
    lost.value = shown
    return shown
  }

  /** Die Wiederherstellung für diesen Stand, einmal. */
  function take(contextId: string): ReviewRestore | undefined {
    const found = restore.value
    if (found?.contextId !== contextId) return undefined
    restore.value = undefined
    return found
  }

  return { origin, restore, lost, arm, open, leave, backlog, back, take }
})
