<script setup lang="ts">
/** Kein Chat offen: die Sessions, nach Status gruppiert. Ein Gespräch mit Zweigen ist eine Zeile, daneben seine Mindmap. */
import { computed } from 'vue'
import { Network } from '@lucide/vue'
import { sessionStatusWord, statusClass } from '../../../sessions/status'
import { useConnection } from '../../composables/use-connection'
import { usePhone } from '../../composables/use-phone'
import { useProjectFilter } from '../../composables/use-project-filter'
import { useRemoteText } from '../../composables/use-remote-text'
import { leading, projectsOf, sessionGroups } from '../../sessions/session-groups'
import { treesOf } from '../../sessions/tree'
import NoProject from '../ui/NoProject.vue'
import LoadingState from '../ui/LoadingState.vue'
import SessionRow from './SessionRow.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenView from '../frame/ScreenView.vue'

const { navigation, opened, sessions, projects: available } = usePhone()
/** Fehlt, solange die erste Liste noch unterwegs ist. */
const { rows, failed } = sessions
const { selected } = opened
const t = useRemoteText()
const { device } = useConnection()
const { project, names: projects } = useProjectFilter(() => projectsOf(rows.value ?? []))
/** Am Rechner ist nichts offen, worin ein Chat beginnen könnte. */
const nowhere = computed(() => available.known.value !== undefined && !available.open.value.length)
const groups = computed(() =>
  sessionGroups((rows.value ?? []).filter((row) => !project.value || row.project === project.value))
)
/** Der Filter blendet aus, was in anderen Projekten wartet; die Zahl am Reiter zählt es mit. */
const elsewhere = computed(() => {
  if (!project.value) return 0
  const others = (rows.value ?? []).filter((row) => row.project !== project.value)
  return treesOf(others).filter(({ front }) => front.status === 'needs-you').length
})
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="t.tabs.chats" root>
        <span v-if="projects.length > 1" class="truncate">{{ project || t.allProjects }}</span>
        <span v-if="elsewhere" class="status-needs-you status-word">{{ t.elsewhere(elsewhere) }}</span>
        <template v-if="projects.length > 1" #pick>
          <select v-model="project" :aria-label="t.project">
            <option value="">{{ t.allProjects }}</option>
            <option v-for="name in projects" :key="name">{{ name }}</option>
          </select>
        </template>
      </ScreenHeader>
    </template>
    <ScreenContent>
      <LoadingState v-if="!rows" :failed="failed" @retry="sessions.refresh" />
      <NoProject v-else-if="!groups.length && device.start && nowhere" />
      <p v-else-if="!groups.length && device.start" class="empty">{{ t.idea.welcome }}</p>
      <div v-else-if="!groups.length" class="empty">
        <p>{{ t.noRight }}</p>
        <button type="button" class="button" @click="navigation.toSettings">{{ t.toDevice }}</button>
      </div>
      <section v-for="group in groups" :key="group.status" :class="statusClass(group.status)">
        <h2 class="status-label">
          <span class="status-dot" /><span class="status-word"
            >{{ leading(sessionStatusWord(group.status)) }} · {{ group.trees.length }}</span
          >
        </h2>
        <ul class="rows">
          <li v-for="{ root, front, members } in group.trees" :key="root.id">
            <SessionRow
              :row="front"
              :root="root"
              :selected="members.some(({ id }) => id === selected)"
              @open="navigation.go({ tab: 'chats', session: front })"
            />
            <button
              v-if="members.length > 1"
              type="button"
              class="button quiet map"
              :aria-label="t.tree.open(members.length - 1)"
              @click="navigation.go({ tab: 'chats', session: front, map: true })"
            >
              <Network :size="18" aria-hidden="true" />{{ members.length - 1 }}
            </button>
          </li>
        </ul>
      </section>
    </ScreenContent>
  </ScreenView>
</template>

<style scoped>
h2 {
  display: flex;
}

li {
  display: flex;
  gap: 12px;
  align-items: center;
}

li > :first-child {
  flex: 1;
  min-width: 0;
}

.map {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  margin-right: -8px;
  padding: 0 10px;
}
</style>
