<script setup lang="ts">
/** Alle Sessions auf dem Rechner, nach Status gruppiert: Was dich braucht, steht oben. */
import { computed, ref } from 'vue'
import { Lock } from '@lucide/vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import NativeProviderMark from '@src/renderer/src/components/sessions/NativeProviderMark.vue'
import { statusClass, statusCountWord, waitingWord } from '@src/renderer/src/sessions/status'
import type { RemoteSession } from './modell'
import { useRemote } from './steuerung'

const { route, go, sessions, projects, readOnlyReason, offline, texte } = useRemote()
const project = ref('')
const order = ['needs-you', 'running', 'free'] as const
const groups = computed(() =>
  order
    .map((status) => ({
      status,
      rows: sessions
        .filter((session) => session.status === status && (!project.value || session.project === project.value))
        .sort((a, b) => a.ago - b.ago)
    }))
    .filter((group) => group.rows.length)
)
const waitingFor = (session: RemoteSession): string | undefined => {
  const word = waitingWord({ status: session.status, waitingFor: session.waitingFor })
  return word && word.charAt(0).toUpperCase() + word.slice(1)
}
</script>

<template>
  <header class="top">
    <h1>{{ texte.tabs.sessions }}</h1>
    <button type="button" class="button" :class="{ primary: !route.session && !route.form }" :disabled="offline" @click="go({ tab: 'sessions', form: {} })">
      <AppIcon name="plus" />{{ texte.newSession }}
    </button>
  </header>
  <div class="scroll">
    <select v-if="projects.length > 1" v-model="project" class="project" :aria-label="texte.project">
      <option value="">{{ texte.allProjects }}</option>
      <option v-for="name in projects" :key="name">{{ name }}</option>
    </select>
    <p v-if="!groups.length" class="empty">Keine laufenden Sessions</p>
    <section v-for="group in groups" :key="group.status" :class="statusClass(group.status)">
      <h2 class="status-label">
        <span class="status-dot" /><span class="status-word"
          >{{ group.rows.length }} {{ statusCountWord(group.status, group.rows.length) }}</span
        >
      </h2>
      <ul class="rows">
        <li v-for="session in group.rows" :key="session.id">
          <button
            type="button"
            class="row-button"
            :aria-current="route.session === session.id || undefined"
            @click="go({ tab: 'sessions', session: session.id })"
          >
            <span class="row-title">{{ session.title }}</span>
            <span v-if="waitingFor(session)" class="waiting">{{ waitingFor(session) }}</span>
            <span class="row-meta"
              ><span class="parts">
              <span class="word"><NativeProviderMark :provider="session.provider" />{{ session.project }}</span>
              <span class="word"
                ><Lock v-if="readOnlyReason(session)" :size="13" role="img" :aria-label="texte.readOnly" />{{
                  texte.place[session.place]
                }}</span
              >
              </span><span class="end">{{ texte.minutes(session.ago) }}</span>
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

.waiting {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}
</style>
