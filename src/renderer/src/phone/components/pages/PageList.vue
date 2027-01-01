<script setup lang="ts">
/** Alle Berichte des gewählten Projekts, die neuesten zuerst, und ob seine Chats welche anlegen dürfen. */
import UEmpty from '@nuxt/ui/components/Empty.vue'
import { FileText } from '@lucide/vue'
import { computed } from 'vue'
import { useChosenProject } from '../../composables/use-chosen-project'
import { useConnection } from '../../composables/use-connection'
import { usePageList } from '../../composables/use-pages'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenTop from '../frame/ScreenTop.vue'
import ScreenView from '../frame/ScreenView.vue'
import GroupTitle from '../ui/GroupTitle.vue'
import LoadingState from '../ui/LoadingState.vue'
import StaleNotice from '../ui/StaleNotice.vue'
import PageAccess from './PageAccess.vue'
import PageRetention from './PageRetention.vue'
import PageRow from './PageRow.vue'

const t = useRemoteText()
const { online, device } = useConnection()
const { navigation } = usePhone()
const { list, fresh, failed, refresh, saving, problem, allow } = usePageList()
const chosen = useChosenProject(() => (list.value?.projects ?? []).map(({ name }) => name))
const rows = computed(() =>
  (list.value?.rows ?? []).filter(
    ({ purpose, project }) => purpose === 'report' && (!chosen.value || project === chosen.value)
  )
)
const projects = computed(() =>
  (list.value?.projects ?? []).filter(({ name }) => !chosen.value || name === chosen.value)
)
const locked = computed(() => saving.value || !online.value || !fresh.value || failed.value)
const problemOf = (project: string) => (problem.value?.project === project ? problem.value.reason : undefined)
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenTop :title="t.reports.title" @back="navigation.toProjects()">
        <span v-if="chosen" class="truncate">{{ chosen }}</span>
      </ScreenTop>
    </template>
    <ScreenContent>
      <LoadingState v-if="!list" :text="t.waits.pages" form="rows" :failed="failed" @retry="refresh" />
      <template v-else>
        <StaleNotice :stale="failed" @retry="refresh" />
        <UEmpty v-if="!rows.length" :icon="FileText" :title="t.reports.empty" variant="naked" />
        <ul v-else class="-mx-2 my-0 list-none p-0">
          <li v-for="page in rows" :key="page.id">
            <PageRow :page="page" :shows-project="!chosen" @open="navigation.openPage(page)" />
          </li>
        </ul>
        <section v-if="projects.length" class="-mx-2 mt-4" aria-labelledby="page-access">
          <GroupTitle id="page-access">{{ t.reports.access }}</GroupTitle>
          <PageAccess
            v-for="project in projects"
            :key="project.id"
            :project="project"
            :changeable="device.control"
            :locked="locked"
            :problem="problemOf(project.id)"
            @allow="allow(project.id, $event)"
          />
        </section>
        <PageRetention :retention="list.retention" />
      </template>
    </ScreenContent>
  </ScreenView>
</template>
