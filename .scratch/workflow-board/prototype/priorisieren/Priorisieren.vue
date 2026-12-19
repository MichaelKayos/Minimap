<script setup lang="ts">
/**
 * Der Clickdummy workflow-board/59: das echte Fenster der App (`App.vue`) auf dem Feature Backlog. Der Rahmen hängt die
 * Liste mit Priorität (`PrioritaetsListe.vue`) per Teleport in die echte Seite und blendet dort die echte Liste aus,
 * die nach Dringlichkeit sortiert; bei aktiver Suche gilt wieder die echte Trefferliste. Kopf, Suche, Abschnitte,
 * Karten, Seitenleiste und Board sind echt. Was die App schreiben würde, steht im Protokoll des Panels.
 */
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch, watchEffect } from 'vue'
import App from '@src/renderer/src/App.vue'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { useBacklogSectionsStore } from '@src/renderer/src/stores/backlog-sections'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useClickdummy } from '@clickdummy/kit'
import { dataset } from './daten'
import { init, syncOnce } from './prioritaet'
import AutopilotZusaetze from './AutopilotZusaetze.vue'
import PrioritaetsListe from './PrioritaetsListe.vue'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'

const { state, load, record } = useClickdummy()
const actions = useSidebarActions()
const navigation = useWorkflowNavigationStore()
const board = useWorkflowStateStore()
const environments = useEnvironmentStore()
const draft = useTemplateRef('draft')
const sidebar = useSidebarStore()
const sections = useBacklogSectionsStore()
const workflowDialogs = useWorkflowDialogsStore()
init(dataset(), record)

const target = shallowRef<HTMLElement | null>(null)
const observer = new MutationObserver(() => {
  target.value = document.querySelector<HTMLElement>('.page.features > .body')
})
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

const searching = computed(() => navigation.featureQuery.trim() !== '')
watchEffect(() => document.body.classList.toggle('priorisieren-suche', searching.value))

/** Das Epic, an dem die Zustände spielen: viele Features, eines davon braucht dich. */
const epic = load ? 'plattform' : 'software-design'
/** Ein Feature mit Autopilot für Board und Dialog. */
const boardFeature = load ? 'plattform-1' : 'always-on-agents'

async function until(test: () => unknown): Promise<void> {
  for (let tries = 0; tries < 200 && !test(); tries++) await new Promise((resolve) => setTimeout(resolve, 25))
}

watch(
  state,
  async (name) => {
    await until(() => document.querySelector('.environment'))
    actions.features()
    const folder = environments.environment?.path
    if (folder) {
      // Die Seitenleiste zeigt das Feature Backlog; „Zu prüfen“ ist zugeklappt, damit die Epics oben stehen.
      sidebar.setArea(folder, 'features')
      if (!sections.collapsedOf(folder).includes('review')) sections.toggle(folder, 'review')
    }
    await until(() => board.snapshot && board.config)
    syncOnce(board.features)
    if (name === 'epic' || name === 'feature-ziehen') navigation.showEpic(epic)
    else if (name === 'board' || name === 'bearbeiten') navigation.showBoard(boardFeature)
    else navigation.showFeatures()
    if (name === 'bearbeiten') {
      await until(() => board.feature)
      workflowDialogs.show({ kind: 'edit-feature' })
      return
    }
    if (name === 'board') return
    navigation.featureQuery = name === 'suche' ? 'board' : ''
    await until(() => target.value)
    await nextTick()
    draft.value?.reset()
    if (name === 'epic-ziehen') {
      document.querySelector('[data-draft] #section-epics')?.scrollIntoView({ block: 'start' })
      draft.value?.freezeEpic('feature-backlog', 1)
    }
    if (name === 'feature-ziehen') {
      const members = board.features.filter((one) => one.epic === epic)
      const last = [...members].sort((a, b) => a.title.localeCompare(b.title)).at(-1)
      if (last) draft.value?.freezeFeature(last.id, 1)
    }
    if (name === 'weitere') document.querySelector('[data-draft] #section-loose')?.scrollIntoView({ block: 'start' })
    if (name === 'menue') {
      const first = board.features.find((one) => !one.epic)
      const row = first && document.querySelector<HTMLElement>(`[data-draft] [data-feature="${CSS.escape(first.id)}"]`)
      row?.scrollIntoView({ block: 'center' })
      await new Promise((resolve) => setTimeout(resolve, 100))
      if (first) draft.value?.openMenu(first.id)
    }
  },
  { immediate: true }
)
</script>

<template>
  <App />
  <AutopilotZusaetze />
  <Teleport v-if="target" :to="target">
    <PrioritaetsListe ref="draft" :environment-path="environments.environment?.path" />
  </Teleport>
</template>

<style>
/* Die echte Liste nach Dringlichkeit weicht dem Entwurf, außer beim Suchen. */
body:not(.priorisieren-suche) .page.features > .body > #feature-list:not([data-draft]),
body:not(.priorisieren-suche) .page.features > .body > .feature-list-empty,
body.priorisieren-suche [data-draft] {
  display: none;
}
</style>
