<script setup lang="ts">
/** Worauf der Agent wartet. Die Knöpfe dazu stehen am unteren Rand (`DecisionDock`). */
import { computed } from 'vue'
import type { RemoteRequest } from '../../../../shared/remote'
import DiffTable from '../../components/ui/DiffTable.vue'
import { useMessages } from '../../composables/use-i18n'
import { changeSides, changeView } from '../change-view'
import { useRemoteText } from '../composables/use-remote-text'

const props = defineProps<{ request: RemoteRequest }>()
/** Die Antwort auf eine Frage: die gewählte oder ein eigener Text. */
const answer = defineModel<string>({ required: true })
const t = useRemoteText()
const messages = useMessages()
const change = computed(() => {
  const proposed = props.request.change
  return (
    proposed && {
      title: messages.value.nativeOptions.change[proposed.operation],
      view: changeView(proposed),
      sides: changeSides(proposed)
    }
  )
})
</script>

<template>
  <section class="request">
    <h2>{{ t[request.kind] }}</h2>
    <p class="subject" :class="{ code: request.kind !== 'question' }">{{ request.subject }}</p>
    <template v-if="change">
      <h2 class="change">{{ change.title }}</h2>
      <div class="patch"><DiffTable :view="change.view" :sides="change.sides" wrap /></div>
    </template>
    <template v-if="request.kind === 'question'">
      <div v-if="request.choices?.length" class="choices" role="radiogroup" :aria-label="t.reply">
        <label v-for="choice in request.choices" :key="choice"
          ><input v-model="answer" type="radio" name="answer" :value="choice" />{{ choice }}</label
        >
      </div>
      <textarea v-else v-model="answer" rows="2" maxlength="4000" :aria-label="t.reply" />
    </template>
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
}

.request .change {
  margin-top: 12px;
}

.subject {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.code {
  font: var(--text-m) / 1.5 var(--mono);
}

.patch {
  margin-top: 6px;
  padding: 6px 0;
  overflow-x: auto;
  font: var(--text-s) / 1.6 var(--mono);
  background: var(--inset);
  border-radius: var(--radius-m);
}

.choices {
  margin-top: 10px;
}

.choices > label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--amber-line);
}

textarea {
  width: 100%;
  margin-top: 10px;
}
</style>
