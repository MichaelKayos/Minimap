import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { checkCapability, type CheckScope, type CheckTabState } from '../../../shared/studio/check-tab'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'
import { useBrowserTabsStore } from './browser-tabs'
import { useStudioHandoffsStore } from './studio-handoffs'

/** Warum „Freigeben“ nicht ging, als Wort im Dialog. */
type ApproveProblem = 'no-check-tab' | 'no-identity' | 'tab'

/**
 * Der Prüftab und seine Freigabe in diesem Fenster (design-studio/20, Q19, S10,
 * N15, Clickdummy C08): ob „Prüftab freigeben“ an der Session des Prototyps
 * geht (Fähigkeit je Anbieter, Grund als Wort), der Dialog, „Freigeben“ mit
 * Umfang und „Widerrufen“. Entschieden wird im Hauptprozess.
 */
export const useStudioCheckStore = defineStore('studio-check', () => {
  const handoffs = useStudioHandoffsStore()
  const tabs = useBrowserTabsStore()
  const state = shallowRef<CheckTabState | null>(null)
  const dialogOpen = ref(false)
  const pending = ref(false)
  const problem = ref<ApproveProblem>()

  /**
   * Die Fähigkeit „MCP“ an der Session des letzten Auftrags: Ein Auftrag mit Lauf-ID
   * kam über den Agenten-Chat (Claude nativ, folgt nach PR 34), sonst Claude im Terminal.
   */
  const capability = computed(() => {
    const record = handoffs.snapshot.handoffs.find(({ id }) => id === handoffs.strip?.id)
    if (!record) return undefined
    return checkCapability(record.run === undefined ? 'claude-terminal' : 'claude-native', record.via)
  })
  /** Die Freigabe, wenn sie zur Session des letzten Auftrags gehört. */
  const current = computed(() => (state.value && state.value.session === handoffs.strip?.session ? state.value : null))

  function open(): void {
    problem.value = undefined
    dialogOpen.value = true
  }

  function close(): void {
    if (!pending.value) dialogOpen.value = false
  }

  /** „Freigeben“: öffnet den Prüftab (eigene Partition, zählt zu den 8 Tabs) und gibt ihn frei. */
  async function approve(scope: CheckScope): Promise<void> {
    const prototype = handoffs.prototype
    const session = handoffs.strip?.session
    if (pending.value || !prototype?.source || !session) return
    pending.value = true
    problem.value = undefined
    try {
      const tabId = await tabs.openCheckTab(prototype.source, prototype.id)
      if (typeof tabId !== 'string') {
        problem.value = 'tab'
        return
      }
      const result = await api.studioCheck.approve({ session, tabId, scope })
      if ('reason' in result) problem.value = result.reason
      else dialogOpen.value = false
    } catch (error) {
      reportError('Prüftab freigeben', error)
    } finally {
      pending.value = false
    }
  }

  async function revoke(): Promise<void> {
    await api.studioCheck.revoke().catch((error: unknown) => reportError('Prüftab widerrufen', error))
  }

  /** „Zum Prüftab“. */
  function show(): void {
    if (state.value) void tabs.activate(state.value.tabId)
  }

  const follow = followOnce(() => {
    const stop = api.studioCheck.onChanged((next) => {
      state.value = next
    })
    api.studioCheck
      .show()
      .then((next) => {
        state.value = next
      })
      .catch((error: unknown) => reportError('Prüftab zeigen', error))
    return [stop]
  })

  return { state, current, capability, dialogOpen, pending, problem, open, close, approve, revoke, show, follow }
})
