<script setup lang="ts">
/** Die Inbox: Unterhaltungen mit Agenten, zuerst, was dich braucht. Das Archiv steht nur zur Wahl, wenn etwas darin liegt. */
import { computed, ref } from 'vue'
import { Archive } from '@lucide/vue'
import { usePhone } from '../../composables/use-phone'
import { useProjectFilter } from '../../composables/use-project-filter'
import { useRemoteText } from '../../composables/use-remote-text'
import { inboxGroups } from '../../inbox/inbox-list'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenView from '../frame/ScreenView.vue'
import FilterChip from '../pulls/FilterChip.vue'
import ProjectFilter from '../pulls/ProjectFilter.vue'
import NoProject from '../ui/NoProject.vue'
import LoadingState from '../ui/LoadingState.vue'
import InboxRow from './InboxRow.vue'

const { navigation, opened, inbox } = usePhone()
const { list, failed } = inbox
const { selected } = opened
const t = useRemoteText()
const { project, names } = useProjectFilter(() => [...new Set(list.value?.projects.map(({ name }) => name))])
const own = computed(() => (list.value?.rows ?? []).filter((row) => !project.value || row.project === project.value))
const hasArchive = computed(() => own.value.some(({ archived }) => archived))
const shelf = ref<'open' | 'archive'>('open')
/** Wurde das Letzte zurückgeholt, gibt es kein Archiv mehr anzusehen. */
const archive = computed(() => shelf.value === 'archive' && hasArchive.value)
const shelves = computed(() => [
  { value: 'open' as const, name: t.value.inbox.chats },
  { value: 'archive' as const, name: t.value.inbox.archive }
])
const groups = computed(() => inboxGroups(own.value, archive.value))
const words = computed(() => ({
  needsYou: t.value.inbox.needsYou,
  chats: t.value.inbox.chats,
  archived: t.value.inbox.archive
}))
const projects = computed(() =>
  (list.value?.projects ?? []).filter(({ name }) => !project.value || name === project.value)
)
const unread = computed(() => projects.value.filter(({ contacts }) => !contacts))
const reachable = computed(() => projects.value.some(({ contacts }) => contacts?.length))
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="t.tabs.inbox" root />
      <div v-if="names.length > 1 || hasArchive" class="chips" role="group" :aria-label="t.pulls.filter.name">
        <FilterChip
          v-if="hasArchive"
          :label="t.inbox.archive"
          :value="archive ? 'archive' : 'open'"
          :options="shelves"
          always
          @pick="shelf = $event ?? 'open'"
        >
          <template #icon><Archive :size="16" aria-hidden="true" /></template>
        </FilterChip>
        <ProjectFilter v-model="project" :projects="names" />
      </div>
    </template>
    <ScreenContent>
      <LoadingState v-if="!list" :failed="failed" @retry="inbox.refresh" />
      <template v-else>
        <p v-for="{ id, name } in unread" :key="id" class="quiet" role="status">
          {{ names.length > 1 ? `${name}: ${t.inbox.unread}` : t.inbox.unread }}
        </p>
        <section v-for="group in groups" :key="group.kind" :class="{ 'status-needs-you': group.kind === 'needsYou' }">
          <h2 class="status-label">
            <span v-if="group.kind === 'needsYou'" class="status-dot" /><span
              :class="{ 'status-word': group.kind === 'needsYou' }"
              >{{ words[group.kind] }} · {{ group.rows.length }}</span
            >
          </h2>
          <ul class="rows">
            <li v-for="row in group.rows" :key="row.id">
              <InboxRow
                :row="row"
                :selected="row.id === selected"
                :named="names.length > 1 && !project"
                @open="navigation.openInbox(row)"
              />
            </li>
          </ul>
        </section>
        <NoProject v-if="!groups.length && !projects.length" />
        <div v-else-if="!groups.length && !unread.length" class="empty">
          <p>{{ reachable ? t.inbox.empty : t.inbox.noAgent }}</p>
          <button v-if="!reachable" type="button" class="button" @click="navigation.openAgents()">
            {{ t.agents.title }}
          </button>
        </div>
      </template>
    </ScreenContent>
  </ScreenView>
</template>

<style scoped>
h2 {
  display: flex;
}
</style>
