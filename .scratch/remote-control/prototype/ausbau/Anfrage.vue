<script setup lang="ts">
/** Worauf der Agent wartet. Mit `locked` steht sie nur da; `elsewhere`: Die Antwort gehört dorthin, wo die Session läuft. */
import { computed } from 'vue'
import DiffTable from '@src/renderer/src/components/ui/DiffTable.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { remoteText } from '@src/shared/i18n/remote'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import type { Request } from './modell'

const props = defineProps<{ request: Request; locked: boolean; elsewhere: boolean }>()
const t = useMessages()
const remote = remoteText('de')
/** Die gewählte Antwort; die Knöpfe dazu stehen am unteren Rand der Ansicht. */
const answer = defineModel<string>({ required: true })
const view = computed(() => (props.request.patch ? diffLinesOf(props.request.patch) : undefined))
</script>

<template>
  <section class="request">
    <h2>{{ remote[request.kind] }}</h2>
    <p class="subject" :class="{ path: request.kind !== 'question' }">{{ request.subject }}</p>
    <div v-if="view" class="patch"><DiffTable :view="view" :sides="['new']" wrap /></div>
    <ul v-if="request.choices && locked" class="choices">
      <li v-for="choice in request.choices" :key="choice">{{ choice }}</li>
    </ul>
    <div v-else-if="request.choices" class="choices">
      <label v-for="choice in request.choices" :key="choice"
        ><input v-model="answer" type="radio" :value="choice" />{{ choice }}</label
      >
    </div>
    <p v-if="elsewhere" class="there">{{ t.files.reading.answerThere }}</p>
  </section>
</template>

<style scoped>
.request {
  margin-top: 16px;
  padding: 14px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

.request h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 650;
}

.subject {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}

.path {
  font: var(--text-m) / 1.5 var(--mono);
}

.patch {
  margin-top: 10px;
  padding: 6px 0;
  overflow-x: auto;
  font: var(--text-s) / 1.6 var(--mono);
  background: var(--inset);
  border-radius: var(--radius-m);
}

.choices {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.choices > * {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  border-top: 1px solid var(--amber-line);
}

.choices input {
  min-height: 0;
}

.there {
  margin: 10px 0 0;
  font-weight: 600;
}
</style>
