<script setup lang="ts">
/** Der Anfang: eine Idee oder ein gewünschtes Ergebnis beschreiben. Darunter, was noch im Gespräch ist. */
import { computed, ref } from 'vue'
import { useRemote } from './steuerung'

const { route, go, ideas, begin, openProjects, offline, rights, texte } = useRemote()
const text = ref('')
const project = ref(openProjects.value[0] ?? '')
const running = computed(() => ideas.filter((idea) => idea.pr === undefined))
const blocked = computed(() => offline || !rights.start || !text.value.trim() || !project.value)
function submit(): void {
  if (!blocked.value) go({ tab: 'idea', idea: begin(text.value.trim(), project.value) })
}
const stand = (idea: (typeof ideas)[number]): string =>
  idea.thinking ? texte.idea.thinking : (idea.open[0]?.subject ?? texte.idea.ready)
</script>

<template>
  <header class="top">
    <h1>{{ texte.idea.heading }}</h1>
  </header>
  <div class="scroll">
    <form @submit.prevent="submit">
      <textarea v-model="text" rows="6" :placeholder="texte.idea.placeholder" :aria-label="texte.idea.placeholder" />
      <div class="line">
        <select v-model="project" :aria-label="texte.project">
          <option v-for="name in openProjects" :key="name">{{ name }}</option>
        </select>
        <button class="button" :class="{ primary: !route.idea }" :disabled="blocked">{{ texte.idea.begin }}</button>
      </div>
      <p v-if="!rights.start" class="right">
        {{ texte.noRight }}
        <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
      </p>
    </form>
    <section v-if="running.length">
      <h2>{{ texte.idea.talking }}</h2>
      <ul class="rows">
        <li v-for="idea in running" :key="idea.id">
          <button
            type="button"
            class="row-button"
            :aria-current="route.idea === idea.id || undefined"
            @click="go({ tab: 'idea', idea: idea.id })"
          >
            <span class="row-title">{{ idea.title }}</span>
            <span class="stand" :class="{ 'status-needs-you status-word': idea.open.length }">{{ stand(idea) }}</span>
            <span class="row-meta"
              ><span>{{ idea.project }}</span
              ><span>{{ texte.idea.decided(idea.decisions.length) }}</span></span
            >
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
textarea {
  display: block;
  width: 100%;
  resize: vertical;
}

.line {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.line select {
  flex: 1;
  min-width: 0;
}

.right {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stand {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}

.stand:not(.status-word) {
  color: var(--muted);
}
</style>
