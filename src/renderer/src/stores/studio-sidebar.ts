import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { Session } from '../../../shared/session'
import { studioSidebar } from '../frame/studio-sidebar-follow'
import { useBrowserTabsStore } from './browser-tabs'
import { useSessionsStore } from './sessions'
import { useStudioStore } from './studio'
import { useSessionPanesStore } from './session-panes'
import { isReadOnly, useTerminalsStore } from './terminals'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'

/**
 * Die rechte Seitenleiste folgt dem aktiven Browser-Tab des Studios
 * (design-studio/16, Q9), nur solange das Studio zu sehen ist; außerhalb zeigt
 * sie, was der Nutzer hineingelegt hat. Jeder Tabwechsel lässt sie wieder
 * folgen; legt der Nutzer im Studio selbst etwas hinein (`stop`, aus
 * `right-sidebar.ts`), bleibt das bis zum nächsten Tabwechsel. Was sie zeigt,
 * rechnet `studioSidebar` aus.
 */
export const useStudioSidebarStore = defineStore('studioSidebar', () => {
  const tabs = useBrowserTabsStore()
  const studio = useStudioStore()
  const sessions = useSessionsStore()
  const terminals = useTerminalsStore()
  const sessionPanes = useSessionPanesStore()
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const following = ref(false)
  /** Zählt die Tabwechsel; die rechte Leiste gibt dabei ab, was sie von Hand hatte. */
  const switches = ref(0)

  watch(
    () => tabs.activeId,
    (id) => {
      following.value = id !== undefined
      switches.value += 1
    }
  )

  const inPane = (id: SessionId): boolean =>
    viewPanes.retainedPanes.some(({ content }) => content?.kind === 'session' && content.id === id)
  const isHere = (session: Session): boolean => isReadOnly(session) || terminals.openIds.includes(session.id)

  const state = computed(() =>
    studioSidebar(
      { following: following.value && view.page === 'studio', prototypeId: tabs.active?.prototypeId },
      studio.prototypes,
      sessions.sessions,
      { inPane, isHere }
    )
  )

  /** Was statt einer Session in der Leiste steht; nur im Studio, sonst ist sie leer. */
  const card = computed(() => {
    const now = state.value
    return view.page === 'studio' && (now.kind === 'no-session' || now.kind === 'in-pane') ? now : undefined
  })

  /** Der Nutzer belegt die Leiste von Hand. */
  function stop(): void {
    following.value = false
  }

  /** „Im Feld öffnen“: Das Feld der Session wird aktiv; hängt sie in einem anderen Fenster, zeigt sich dieses. */
  function openInPane(): void {
    const now = state.value
    if (now.kind === 'in-pane') void sessionPanes.open(now.session.id)
  }

  return { state, card, switches, stop, openInPane }
})
