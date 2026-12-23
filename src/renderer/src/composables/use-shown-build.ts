/**
 * Der Aufbau des Terminals einer Session an einem Platz, der es zeigt: im Feld (`LayoutPane.vue`) und in der rechten
 * Seitenleiste (`RightSidebarContent.vue`). `build` ist er, solange er läuft oder scheiterte; danach ist das Terminal
 * zu sehen. Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
 */
import { computed, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { unfinishedBuild } from '../frame/workspace-view'
import { useTerminalsStore } from '../stores/terminals'
import { buildAnnouncement } from '../sessions/build-announcement'
import { announce } from './use-announcer'
import { useMessages } from './use-i18n'

export function useShownBuild(terminalId: () => SessionId | undefined) {
  const terminals = useTerminalsStore()
  const t = useMessages()
  const shownBuild = computed(() => {
    const id = terminalId()
    return id ? terminals.builds.get(id) : undefined
  })
  watch(shownBuild, (next, previous) => announce(buildAnnouncement(previous, next, t.value)))
  return { build: computed(() => unfinishedBuild(shownBuild.value)) }
}
