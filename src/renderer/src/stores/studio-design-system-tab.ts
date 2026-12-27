import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import {
  linkedPrototypeRows,
  openDesignSystem,
  openPrototype,
  pendingCount,
  specimenMissing
} from '../studio/design-system-tab'
import { specimenRequest } from '../studio/design-system-start'
import { studioRow } from '../studio/studio-rows'
import { m } from '../composables/use-i18n'
import { useBrowserTabsStore } from './browser-tabs'
import { useNewSessionStore } from './new-session'
import { useSessionsStore } from './sessions'
import { useStudioStore } from './studio'
import { useStudioDesignSystemsStore } from './studio-design-systems'
import { useStudioNotesStore } from './studio-notes'

/** Der Reiter der Spalte neben der Musterseite (D25). */
type DesignSystemColumnTab = 'notes' | 'prototypes'

/**
 * Ein Designsystem als Tab der Browser-Ansicht (design-systems/07, D7, D9,
 * D25, D29): welches der aktive Tab zeigt, seine verknüpften Prototypen für
 * „Prototypen (n)“, die Zahl „n nicht übernommen“ und welcher Reiter der
 * Spalte gilt. Reicht der Platz nicht (N6), ist „Prototypen (n)“ ein Reiter
 * der rechten Leiste (`studio-notes.sidebarTab`); Spalte und Leiste zeigen
 * dann denselben Reiter. Eine Session startet nur über den Dialog „Neue Session“.
 */
export const useStudioDesignSystemTabStore = defineStore('studio-design-system-tab', () => {
  const tabs = useBrowserTabsStore()
  const studio = useStudioStore()
  const designSystems = useStudioDesignSystemsStore()
  const sessions = useSessionsStore()
  const notes = useStudioNotesStore()
  const column = ref<DesignSystemColumnTab>('notes')

  const open = computed(() =>
    tabs.active?.chat ? undefined : openDesignSystem(tabs.active?.prototypeId, studio.prototypes, designSystems.systems)
  )
  const system = computed(() => open.value?.system)
  /** Ein Prototyp als Tab, auch eine Dev-URL: Die Leiste zeigt sein Designsystem (design-systems/09, D11). */
  const prototype = computed(() =>
    tabs.active?.chat ? undefined : openPrototype(tabs.active?.prototypeId, studio.prototypes, designSystems.systems)
  )
  const rows = computed(() =>
    open.value
      ? linkedPrototypeRows(
          open.value.system,
          studio.prototypes,
          designSystems.snapshot.tokensWaiting,
          sessions.sessions ?? []
        )
      : []
  )
  const pending = computed(() => pendingCount(rows.value))
  const isDefault = computed(() => !!system.value && designSystems.defaultId === system.value.id)
  const hasSession = computed(() => !!open.value && studioRow(open.value.record, sessions.sessions ?? []).hasSession)
  /** Statt der Seite „Musterseite fehlt“ (D29); `loads`: der Tab zeigt den Gast und keine Fehlerfläche. */
  const missing = (loads: boolean): boolean => !!system.value && specimenMissing(system.value, hasSession.value, loads)
  const prototypesInSidebar = computed(() => !!open.value && notes.inSidebar && notes.sidebarTab === 'prototypes')

  // Die rechte Leiste wählt einen Reiter: Die Spalte zeigt denselben, sobald sie wieder daneben steht.
  watch(
    () => notes.sidebarTab,
    (tab) => {
      if (tab !== 'chat') column.value = tab
    }
  )
  // Ohne Designsystem gibt es keinen Reiter „Prototypen“; die Leiste zeigt dann die Rückmeldungen.
  watch(
    () => !!open.value,
    (here) => {
      if (!here && notes.sidebarTab === 'prototypes') notes.sidebarTab = 'notes'
    }
  )

  /** „n nicht übernommen“: zeigt „Prototypen“, in der Spalte oder als Reiter der rechten Leiste. */
  function showPrototypes(): void {
    column.value = 'prototypes'
    notes.columnClosed = false
    if (notes.inSidebar) notes.sidebarTab = 'prototypes'
  }

  /**
   * „Session starten …“ an „Musterseite fehlt“ (D21, D29): der Dialog „Neue
   * Session“ mit dem Startauftrag des Designsystems; die Session gehört danach
   * zu seiner Datei, kein neuer Ordner, keine neue Datei.
   */
  function startSession(): void {
    const here = open.value
    if (!here) return
    useNewSessionStore().openDialog({
      name: here.system.name ?? here.record.name,
      prompt: specimenRequest(here.system, m().studio.designSystems.start),
      prototype: here.record.id,
      expectedSession: here.record.session ?? null
    })
  }

  return {
    column,
    open,
    system,
    prototype,
    rows,
    pending,
    isDefault,
    hasSession,
    missing,
    prototypesInSidebar,
    showPrototypes,
    startSession
  }
})
