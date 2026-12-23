<script setup lang="ts">
import { openRequests } from '../../pull-requests/page'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { MapNode } from '../../../../shared/project-map'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useEnvironmentStore } from '../../stores/environment'
import { useMapPreferences, useProjectMapNavigation } from '../../stores/project-map-navigation'
import { useSessionsStore } from '../../stores/sessions'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useDrawerStore } from '../../stores/drawer'
import ProjectMap from './ProjectMap.vue'

const slots = usePluginSlotsStore()
const productStudio = computed(() => slots.panes.productStudio)
const props = defineProps<{ hidden?: boolean }>()
const env = useEnvironmentStore()
const folder = computed(() => env.environment?.path ?? '')
const { list, overview, days } = useMapPreferences(() => folder.value)
const actions = useSidebarActions()
const sessions = useSessionsStore()
const requests = usePullRequestsStore()
const { running } = usePluginStates()
const drawer = useDrawerStore()
const navigation = useProjectMapNavigation()
const t = useMessages()
const map = useTemplateRef('map')
const entry = ref('')
const issue = ref<'mapGap' | 'mapUnavailable'>()
const gap = computed(() => (issue.value ? t.value.sidebar.ribbon[issue.value] : undefined))
const covered = computed(() => !!props.hidden || !!entry.value)

watch(productStudio, (enabled) => {
  if (!enabled && entry.value) {
    issue.value = 'mapUnavailable'
    void back()
  }
})
function showStudio(node: MapNode) {
  if (!productStudio.value) {
    issue.value = 'mapUnavailable'
    return
  }
  if (!node.studio) {
    issue.value = 'mapGap'
    return
  }
  issue.value = undefined
  entry.value = node.studio
  drawer.close()
}
async function back() {
  entry.value = ''
  await nextTick()
  map.value?.restoreFocus()
}
watch(folder, () => {
  entry.value = ''
  issue.value = undefined
})
watch(
  [() => navigation.target, map, covered],
  () => {
    if (!map.value || covered.value || !navigation.target) return
    const id = navigation.take(folder.value)
    if (id) {
      drawer.close()
      map.value.focusNode(id)
    }
  },
  { flush: 'post' }
)

async function openRequest(path: string) {
  const project = folder.value
  if (!running.value.has('pull-requests')) return false
  if (!(await openRequests(actions)) || project !== folder.value) return false
  requests.open(path)
  return true
}

function openSession(path: string) {
  const session = sessions.sessions?.find((s) => s.id === path)
  if (session) actions.open(session)
  else issue.value = 'mapUnavailable'
}

const destinations = {
  feature: actions.openFeature,
  ticket: actions.openTicket,
  worktree: actions.openWorktree,
  session: openSession,
  pr: async (path: string) => {
    if (!(await openRequest(path))) issue.value = 'mapUnavailable'
  },
  idea: (_path: string, node: MapNode) => showStudio(node)
} satisfies Record<MapNode['stage'], (path: string, node: MapNode) => void | Promise<void>>

function open(node: MapNode) {
  issue.value = undefined
  if (!node.path) {
    issue.value = 'mapUnavailable'
    return
  }
  return destinations[node.stage](node.path, node)
}
</script>
<template>
  <section class="project-map-page" :aria-label="t.sidebar.ribbon.areas.projectMap">
    <ProjectMap
      v-show="!entry"
      v-if="folder"
      :key="folder"
      ref="map"
      :hidden="covered"
      :gap="gap"
      :days="days"
      v-model:list="list"
      v-model:overview="overview"
      @selected="issue = undefined"
      @open="open"
      @studio="showStudio"
    />
    <component
      :is="productStudio"
      v-if="entry && productStudio"
      :initial="entry"
      :environment="folder"
      :back-label="t.sidebar.ribbon.mapBack"
      @close="back"
    />
  </section>
</template>
<style scoped>
.project-map-page {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
</style>
