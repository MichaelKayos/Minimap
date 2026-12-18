<script setup lang="ts">
/**
 * Die Seiten des Hauptbereichs aus dem Register (`frame/pages.ts`, user-interface/10):
 * je Seite ihre Komponente. Unter einem Vollbild bleibt das Board nur
 * unsichtbar (`hidden`), damit es seinen Stand behält.
 */
import {
  computed,
  defineAsyncComponent,
  nextTick,
  useTemplateRef,
  watch,
  type Component,
  type ComponentPublicInstance
} from 'vue'
import { isSimplePage, type PageKind } from '../../frame/pages'
import { viaOf } from '../../frame/main-view'
import { useViewStore } from '../../stores/view'
import ArchiveList from '../sessions/ArchiveList.vue'
import EndedList from '../sessions/EndedList.vue'
import PageLoading from './PageLoading.vue'
import SettingsPage from './SettingsPage.vue'
// Klein und ohne Bibliothek: gleich geladen, so bekommt seine Überschrift den Fokus wie die der Einstellungen.
import SystemMonitorPage from '../system-monitor/SystemMonitorPage.vue'

/** Ab wann eine Seite, deren Code noch lädt, den Platzhalter zeigt: Kommt sie früher, blitzt nichts auf. */
const PAGE_LOADING_DELAY_MS = 300

// Erst beim Öffnen des Boards; bis dahin, nach `PAGE_LOADING_DELAY_MS`, ein Platzhalter mittig (workflow-board/56).
const WorkflowView = defineAsyncComponent({
  loader: () => import('../workflow/WorkflowView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

// Das Studio (design-studio/09) gehört erst beim Öffnen zum geladenen Code.
const StudioView = defineAsyncComponent({
  loader: () => import('../browser/StudioView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

// Die Inbox gehört erst beim Öffnen zum geladenen Code.
const InboxView = defineAsyncComponent({
  loader: () => import('../agent-inbox/InboxView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

const WorkflowsView = defineAsyncComponent({
  loader: () => import('../workflows/WorkflowsView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

const props = defineProps<{
  environmentPath: string
  hidden: boolean
  showPanel: (area: 'workspace' | 'worktrees' | 'explorer') => void
}>()
const emit = defineEmits<{ back: [] }>()

const mainView = useViewStore()
const current = useTemplateRef<ComponentPublicInstance>('current')

/** Je Seite ihre Komponente. Eine neue Seite ohne Angaben bekommt hier ihre Zeile. */
const components: Record<PageKind, Component> = {
  dashboard: defineAsyncComponent(() => import('../start/ProjectDashboard.vue')),
  review: defineAsyncComponent({
    loader: () => import('../workflow/ReviewPage.vue'),
    loadingComponent: PageLoading,
    delay: PAGE_LOADING_DELAY_MS
  }),
  archive: ArchiveList,
  ended: EndedList,
  inbox: InboxView,
  workflows: WorkflowsView,
  studio: StudioView,
  settings: SettingsPage,
  monitor: SystemMonitorPage,
  features: WorkflowView,
  board: WorkflowView
}

/** Die Seite, auch das Board unter einem Vollbild. */
const page = computed<PageKind | undefined>(() => mainView.page ?? viaOf(mainView.view)?.kind)
/**
 * Board und Workflows brauchen die Umgebung; Studio (die native View) und Systemmonitor (er misst
 * nur sichtbar), ob sie verdeckt sind; die anderen Seiten nichts.
 */
const pageProps = computed(() => {
  if (page.value === 'dashboard') return { showPanel: props.showPanel }
  if (page.value === 'features' || page.value === 'board' || page.value === 'workflows')
    return { environmentPath: props.environmentPath }
  return page.value === 'studio' || page.value === 'monitor' ? { hidden: props.hidden } : {}
})

/**
 * Zeigt sich eine Seite ohne Angaben, auch per Zurück und Vor, bekommt ihre Überschrift den
 * Fokus. Hat die Seite ihn schon selbst gesetzt (Einstellungen mit Sprung zu einer Gruppe,
 * app-rahmen/75), bleibt er dort.
 */
watch(
  () => mainView.page,
  async (kind) => {
    if (!isSimplePage(kind)) return
    await nextTick()
    if (mainView.page !== kind || props.hidden) return
    const root: unknown = current.value?.$el
    if (root instanceof HTMLElement && root.contains(document.activeElement)) return
    const heading = root instanceof HTMLElement ? root.querySelector<HTMLHeadingElement>('h1') : undefined
    if (heading) {
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
  }
)
</script>

<template>
  <component
    :is="components[page]"
    v-if="page"
    v-show="!hidden"
    ref="current"
    v-bind="pageProps"
    @back="emit('back')"
  />
</template>
