<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckCheck,
  ChevronRight,
  CircleCheck,
  Columns3,
  Files,
  GitBranch,
  GitFork,
  History,
  Inbox,
  Lightbulb,
  MessagesSquare,
  PanelsTopLeft
} from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'
import { useProjectSummary } from '../../composables/use-project-summary'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useEnvironmentStore } from '../../stores/environment'
import { useViewStore } from '../../stores/view'
import { useGitBarStore } from '../../stores/git-bar'
import { sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import { formatTime, formatWhen } from '../../util/format'
import ProjectComposer from './ProjectComposer.vue'

defineProps<{ showPanel: (area: 'workspace' | 'explorer' | 'worktrees') => void }>()
const t = useMessages()
const words = computed(() => t.value.dashboard)
const areas = computed(() => t.value.sidebar.ribbon.areas)
const environment = useEnvironmentStore()
const view = useViewStore()
const git = useGitBarStore()
const actions = useSidebarActions()
const project = useProjectSummary()
const expanded = ref(false)
const sessionNote = computed(() =>
  project.sessions?.length ? '' : project.sessions ? words.value.empty : words.value.unknown
)
const reviewNote = computed(() =>
  project.reviews?.length ? '' : project.reviews ? words.value.clear : words.value.unavailable
)
const fileStatus = computed(() => {
  if (!project.changes) return ''
  return project.changes.length ? words.value.changed(project.changes.length) : words.value.clean
})
const reviewToggle = computed(() => (expanded.value ? words.value.less : words.value.more))
const canExpand = computed(() => (project.reviews?.length ?? 0) > 3)
const visibleSessions = computed(() =>
  project.sessions?.slice(0, 3).map((session) => ({
    session,
    title: titleOf(session),
    status: sessionStatusWord(session.status) || words.value.unknown
  }))
)
const reviews = computed(() => (expanded.value ? project.reviews : project.reviews?.slice(0, 3)))
const recent = computed(() =>
  [
    ...project.recentSessions.map((s) => ({
      key: 's' + s.id,
      time: s.lastActivity,
      title: titleOf(s),
      area: areas.value.sessions,
      open: () => actions.open(s)
    })),
    ...project.recentWorktrees.map((w) => ({
      key: 'w' + w.path,
      time: w.since,
      title: w.branch ?? w.path,
      area: areas.value.worktrees,
      open: () => actions.openWorktree(w.path)
    })),
    ...project.recentCommits.map((c) => ({
      key: 'c' + c.hash,
      time: c.time,
      title: c.subject,
      area: words.value.commit,
      open: openGit
    }))
  ]
    .sort((a, b) => b.time - a.time)
    .slice(0, 5)
)
function openGit() {
  if (!git.open) git.toggle()
}
</script>
<template>
  <div class="project-dashboard">
    <div class="home">
      <ProjectComposer v-if="environment.environment" :project="environment.environment" />
      <nav :aria-label="t.sidebar.ribbon.label">
        <button type="button" @click="showPanel('workspace')"><PanelsTopLeft />{{ areas.workspace }}</button>
        <button type="button" @click="actions.allSessions()"><MessagesSquare />{{ areas.sessions }}</button>
        <button type="button" @click="actions.features()"><Columns3 />{{ words.board }}</button>
        <button type="button" @click="showPanel('explorer')"><Files />{{ areas.explorer }}</button>
        <button type="button" @click="showPanel('worktrees')"><GitFork />{{ areas.worktrees }}</button>
        <button type="button" @click="actions.inbox()"><Inbox />{{ areas.inbox }}</button>
        <button type="button" @click="actions.studio()"><Lightbulb />{{ areas.studio }}</button>
      </nav>
      <div class="summary">
        <h1 :title="environment.environment?.path">{{ environment.environment?.name }} · {{ words.name }}</h1>
        <button v-if="project.branch || project.changes" type="button" @click="openGit">
          <GitBranch /><b>{{ project.branch }}</b>
          <span>{{ fileStatus }}</span>
        </button>
        <button v-if="view.parked" type="button" class="push" @click="actions.workspace()">
          {{ words.resume }}<ChevronRight />
        </button>
      </div>
      <div class="columns">
        <section>
          <h2>
            <MessagesSquare />{{ areas.sessions }}<small v-if="project.sessions">{{ project.sessions.length }}</small>
            <button type="button" class="push" @click="actions.allSessions()">
              {{ t.sidebar.nav.allSessions }}<ChevronRight />
            </button>
          </h2>
          <p v-if="sessionNote">{{ sessionNote }}</p>
          <button
            v-for="{ session: s, title, status } in visibleSessions"
            :key="s.id"
            class="row"
            type="button"
            @click="actions.open(s)"
          >
            <span class="session" :class="statusClass(s.status)"><i class="status-dot" />{{ status }}</span>
            <b :title="title">{{ title }}</b
            ><small :title="formatTime(s.lastActivity)">{{ formatWhen(s.lastActivity) }}</small>
          </button>
        </section>
        <section>
          <h2>
            <CheckCheck />{{ words.review }}<small v-if="project.reviews">{{ project.reviews.length }}</small>
            <button v-if="canExpand" type="button" class="push" :aria-expanded="expanded" @click="expanded = !expanded">
              {{ reviewToggle }}<ChevronRight />
            </button>
          </h2>
          <p v-if="reviewNote">{{ reviewNote }}</p>
          <button
            v-for="ticket in reviews"
            :key="ticket.path"
            class="row"
            type="button"
            @click="actions.openTicket(ticket.path)"
          >
            <b :title="ticket.title">{{ ticket.title }}</b><small>{{ ticket.feature }} · {{ ticket.number }}</small>
          </button>
        </section>
      </div>
      <section v-if="project.since !== undefined" class="timeline">
        <h2>
          <History />{{ words.since }} <span>{{ formatTime(project.since) }}</span>
          <button v-if="recent.length" type="button" class="push" @click="project.markSeen()">
            <CircleCheck />{{ words.seen }}
          </button>
        </h2>
        <button v-for="entry in recent" :key="entry.key" type="button" class="row" @click="entry.open()">
          <small class="event-time" :title="formatTime(entry.time)">{{ formatWhen(entry.time) }}</small
          ><b :title="entry.title">{{ entry.title }}</b><small>{{ entry.area }}</small>
        </button>
      </section>
    </div>
  </div>
</template>
<style scoped src="./project-dashboard.css"></style>
