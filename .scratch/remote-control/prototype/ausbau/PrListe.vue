<script setup lang="ts">
/** Das PR-Backlog aus GitHub, nach dem geordnet, was gerade geschieht: Was dich braucht, steht oben. */
import { computed, ref } from 'vue'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import { ciOf, laneOf, lanes, progressOf, type Lane } from './modell'
import { useRemote } from './steuerung'

const { route, go, prs, projects, synced, offline, texte } = useRemote()
const t = usePrMessages()
const project = ref('')
const groups = computed(() =>
  lanes
    .map((lane) => ({
      lane,
      rows: prs
        .filter((pr) => laneOf(pr) === lane && (!project.value || pr.project === project.value))
        .sort((a, b) => a.ago - b.ago)
    }))
    .filter((group) => group.rows.length)
)
const tone: Partial<Record<Lane, string>> = { question: 'status-needs-you', running: 'status-running' }
</script>

<template>
  <header class="top">
    <h1>{{ texte.tabs.prs }}</h1>
    <span class="synced">{{ offline ? texte.asOf : texte.synced(synced) }}</span>
  </header>
  <div class="scroll">
    <select v-if="projects.length > 1" v-model="project" class="project" :aria-label="texte.project">
      <option value="">{{ texte.allProjects }}</option>
      <option v-for="name in projects" :key="name">{{ name }}</option>
    </select>
    <p v-if="!prs.length" class="empty">{{ texte.noPrs }}</p>
    <section v-for="group in groups" :key="group.lane" :class="tone[group.lane]">
      <h2 class="status-label">
        <span v-if="tone[group.lane]" class="status-dot" /><span :class="{ 'status-word': tone[group.lane] }"
          >{{ texte.lane[group.lane] }} · {{ group.rows.length }}</span
        >
      </h2>
      <ul class="rows">
        <li v-for="pr in group.rows" :key="pr.number">
          <button
            type="button"
            class="row-button"
            :aria-current="route.pr === pr.number || undefined"
            @click="go({ tab: 'prs', pr: pr.number, prTab: 'overview' })"
          >
            <span class="row-title">{{ pr.title }}</span>
            <span v-if="pr.question" class="ask">{{ pr.question.subject }}</span>
            <span v-if="pr.tickets.length" class="progress"
              ><progress
                :value="progressOf(pr).done"
                :max="progressOf(pr).total"
                :aria-label="texte.tickets(progressOf(pr))"
              /><span>{{
                texte.tickets(progressOf(pr))
              }}</span></span
            >
            <span class="row-meta"
              ><span class="parts">
                <span>#{{ pr.number }} {{ pr.project }}</span>
                <span>{{ t.pullRequests.stages[pr.stage] }}</span>
                <span v-if="pr.checks.length" :class="{ bad: ciOf(pr) === 'failed' }">{{ texte.ci[ciOf(pr)] }}</span>
                <span v-if="pr.blocked">{{ pr.blocked }}</span> </span
              ><span class="end">{{ texte.minutes(pr.ago) }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.project {
  width: 100%;
}

h2 {
  display: flex;
}

.synced {
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.ask {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}
</style>
