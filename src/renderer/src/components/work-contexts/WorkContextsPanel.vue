<script setup lang="ts">
/**
 * Der Bereich Arbeitsstände der Seitenleiste (M15, Ticket 53; Clickdummy `side`): Kopfzeile mit
 * Plus zum Anlegen, darunter die Liste des Projekts dieses Fensters. Ein Fenster zeigt genau ein
 * Projekt (D50): Die Liste kommt aus dem Hauptprozess für den Ordner dieses Fensters. Die
 * Liste lädt, sobald der Bereich zum ersten Mal zu sehen ist. Unter dem Abschnitt der Stände
 * steht die Gruppe der Worktrees mit dem Hauptordner (Ticket 74, D46, ADR 0032), auch ohne Stände.
 */
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useWorkContextRows } from '../../composables/use-work-context-rows'
import { useWorkContextsStore } from '../../stores/work-contexts'
import SidebarHeading from '../frame/SidebarHeading.vue'
import PersonalWorkContext from './PersonalWorkContext.vue'
import WorkContextCreate from './WorkContextCreate.vue'
import WorkContextList from './WorkContextList.vue'
import WorkContextRelink from './WorkContextRelink.vue'
import { usePluginSlotsStore } from '../../stores/plugin-slots'

const props = defineProps<{ shown: boolean }>()

const contexts = useWorkContextsStore()
const actions = useSidebarActions()
const { running } = usePluginStates()
const { query, state, archive, rows, total } = useWorkContextRows()
const creating = ref(false)
const list = useTemplateRef('list')
const plugins = usePluginSlotsStore()
const worktreeGroup = useTemplateRef<{ focusList(): void }>('worktreeGroup')

watch(
  () => props.shown,
  (shown) => {
    if (shown && !contexts.loaded) void contexts.load()
  },
  { immediate: true }
)

async function created(id: string): Promise<void> {
  creating.value = false
  await actions.openWorkContext(id)
}

async function cancel(): Promise<void> {
  creating.value = false
  await nextTick()
  list.value?.focusList()
}

/** Das Plus der Kopfzeile oder „Neuer Arbeitsstand“ in der Übersicht. */
function create(): void {
  creating.value = true
}

defineExpose({
  focusList: () => list.value?.focusList(),
  /** „Gehe zu › Worktrees“: die Gruppe aufgeklappt, der Fokus in ihrer Liste. */
  focusWorktrees: () => worktreeGroup.value?.focusList(),
  create
})
</script>

<template>
  <section class="work-contexts-section" role="region" aria-labelledby="sidebar-heading-name-workContexts">
    <SidebarHeading area="workContexts" @add-work-context="create" />
    <WorkContextCreate v-if="creating" @created="created" @cancel="cancel" />
    <PersonalWorkContext v-if="running.has('pull-requests')" />
    <WorkContextRelink />
    <WorkContextList
      ref="list"
      v-model:query="query"
      v-model:state="state"
      v-model:archive="archive"
      :rows="rows"
      :total="total"
      @open="actions.openWorkContext"
    />
    <!-- Die Gruppe gehört zur Kern-Erweiterung Worktrees: abgeschaltet fehlt sie (erweiterungen/08). -->
    <component :is="plugins.panes.worktreeGroup" v-if="plugins.panes.worktreeGroup" ref="worktreeGroup" />
  </section>
</template>

<style scoped>
.work-contexts-section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
</style>
