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
import { providePageHeading } from '../../composables/use-page-heading'
import { headingFocusKey, isUserPage, pageWantsHidden, type PageKind } from '../../frame/pages'
import { viaOf } from '../../frame/view-reducer'
import { useViewStore } from '../../stores/view'
import ArchiveList from '../sessions/ArchiveList.vue'
import EndedList from '../sessions/EndedList.vue'
import PageLoading from './PageLoading.vue'
import SettingsPage from '../settings/SettingsPage.vue'
import ExtensionPage from '../extensions/ExtensionPage.vue'
import type { CorePlugins } from '../../../../shared/plugins'
import type { PagesOf } from '../../../../shared/plugins/registry'
import { pluginPages } from '../../plugins'

/** Ab wann eine Seite, deren Code noch lädt, den Platzhalter zeigt: Kommt sie früher, blitzt nichts auf. */
const PAGE_LOADING_DELAY_MS = 300

// Erst beim Öffnen des Boards; bis dahin, nach `PAGE_LOADING_DELAY_MS`, ein Platzhalter mittig (workflow-board/56).
const WorkflowView = defineAsyncComponent({
  loader: () => import('../workflow/WorkflowView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

const WorkflowsView = defineAsyncComponent({
  loader: () => import('../workflows/WorkflowsView.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

// Arbeitsstände (M15, Ticket 53): Übersicht und Editor, erst beim Öffnen geladen.
const WorkContextPage = defineAsyncComponent({
  loader: () => import('../work-contexts/WorkContextPage.vue'),
  loadingComponent: PageLoading,
  delay: PAGE_LOADING_DELAY_MS
})

/** Die Seiten der Kern-Erweiterungen (erweiterungen/03): gleich geladen oder erst beim Öffnen; welche fehlt, prüft `rendererPlugins`. */
const pluginComponents = Object.fromEntries(
  pluginPages.map(([kind, page]) => [
    kind,
    'component' in page
      ? page.component
      : defineAsyncComponent({ loader: page.load, loadingComponent: PageLoading, delay: PAGE_LOADING_DELAY_MS })
  ])
) as Record<PagesOf<CorePlugins>, Component>

const props = defineProps<{ environmentPath: string; hidden: boolean }>()
const emit = defineEmits<{ back: [] }>()

const mainView = useViewStore()
const current = useTemplateRef<ComponentPublicInstance>('current')

/** Je Seite ihre Komponente. Eine neue Seite ohne Angaben bekommt hier ihre Zeile. */
const components: Record<PageKind, Component> = {
  imports: defineAsyncComponent({
    loader: () => import('../outside-import/ImportView.vue'),
    loadingComponent: PageLoading,
    delay: PAGE_LOADING_DELAY_MS
  }),
  review: defineAsyncComponent({
    loader: () => import('../workflow/ReviewPage.vue'),
    loadingComponent: PageLoading,
    delay: PAGE_LOADING_DELAY_MS
  }),
  // Die Kosten (kosten/06) laden erst beim Öffnen.
  costs: defineAsyncComponent({
    loader: () => import('../costs/CostsPage.vue'),
    loadingComponent: PageLoading,
    delay: PAGE_LOADING_DELAY_MS
  }),
  archive: ArchiveList,
  ended: EndedList,
  workflows: WorkflowsView,
  projectMap: defineAsyncComponent({
    loader: () => import('../project-map/ProjectMapPage.vue'),
    loadingComponent: PageLoading,
    delay: PAGE_LOADING_DELAY_MS
  }),
  settings: SettingsPage,
  ...pluginComponents,
  features: WorkflowView,
  board: WorkflowView,
  workContext: WorkContextPage
}

/** Die Seite, auch das Board unter einem Vollbild. */
const page = computed<PageKind | undefined>(() => mainView.page ?? viaOf(mainView.view)?.kind)
/**
 * Board und Workflows brauchen die Umgebung; Seiten mit `hidden` (Studio, die native View;
 * Systemmonitor: er misst nur sichtbar), ob sie verdeckt sind; die anderen Seiten nichts.
 */
const pageProps = computed(() => {
  // Die Seite einer Nutzer-Erweiterung (erweiterungen/10) erfährt, welche sie ist.
  if (isUserPage(page.value)) return { page: page.value }
  if (page.value === 'features' || page.value === 'board' || page.value === 'workflows')
    return { environmentPath: props.environmentPath }
  if (page.value === 'workContext') {
    const shown = mainView.view
    return { id: shown.kind === 'workContext' ? shown.id : undefined, hidden: props.hidden }
  }
  return pageWantsHidden(page.value) ? { hidden: props.hidden } : {}
})

/** Hat die Seite den Fokus schon oder setzt sie ihn selbst? */
function keepsFocus(root: HTMLElement): boolean {
  return (
    root.contains(document.activeElement) || !!(current.value as { ownsFocus?: () => boolean } | null)?.ownsFocus?.()
  )
}

/** Der Schlüssel der gezeigten Seite, wenn ihre Überschrift den Fokus bekommen soll. */
const focusKey = () => (mainView.page ? headingFocusKey(mainView.view) : undefined)

/**
 * Gilt `key` noch und ist die Seite sichtbar, bekommt die Überschrift den Fokus (`found`, sonst die erste `h1`
 * der Seite). Hat die Seite ihn schon selbst gesetzt oder setzt sie ihn selbst (`ownsFocus`: Einstellungen mit
 * Strg+, im Filter der Seitenleiste, app-rahmen/84), bleibt er dort.
 */
function focusHeading(key: string, found?: HTMLElement): void {
  if (focusKey() !== key || props.hidden) return
  const root: unknown = current.value?.$el
  if (!(root instanceof HTMLElement) || keepsFocus(root)) return
  const heading = found ?? root.querySelector<HTMLHeadingElement>('h1')
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
}

/**
 * Zeigt sich eine Seite ohne Angaben oder eine Kostenseite (`headingFocusKey`), auch per Zurück
 * und Vor, bekommt ihre Überschrift den Fokus.
 */
watch(focusKey, async (key) => {
  if (key === undefined) return
  await nextTick()
  focusHeading(key)
})

// Eine Seite, deren Code erst lädt (Kostenseiten), meldet ihre Überschrift, sobald sie da ist (`usePageHeading`).
providePageHeading((heading) => {
  const key = focusKey()
  if (key !== undefined) focusHeading(key, heading)
})
</script>

<template>
  <component
    :is="isUserPage(page) ? ExtensionPage : components[page]"
    v-if="page"
    v-show="!hidden"
    ref="current"
    v-bind="pageProps"
    @back="emit('back')"
  />
</template>
