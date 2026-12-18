<script setup lang="ts">
import { computed } from 'vue'
import type { MailJob } from '../../../../shared/sessions/native-mail'
import type { NativeMail } from '../../composables/use-native-mail'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ mail: NativeMail; disabled: boolean; job: MailJob }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const { sessionId, busy, act, reasonMessage } = props.mail
const locked = computed(() => props.disabled || busy.value)
const entry = computed(() => props.job.summaries.at(-1))
const priorResults = computed(() =>
  props.job.summaries.slice(0, -1).map((item) => ({ id: item.id, text: item.answer || t.value[item.status] }))
)
const heading = computed(() =>
  entry.value && entry.value.included.length < props.job.voices.length ? t.value.partial : t.value.summary
)
const action = computed(() => (props.job.summaries.length ? t.value.refresh : t.value.summarize))
function answers(job: MailJob) {
  return job.voices.filter((v) => v.status === 'answered').length
}
const newAnswers = computed(() => answers(props.job) > (entry.value?.included.length ?? 0))
const canSummarize = computed(() => {
  if (!entry.value) return newAnswers.value
  if (entry.value.status === 'failed') return true
  return entry.value.status === 'answered' && newAnswers.value
})
</script>
<template>
  <div v-if="entry" class="mail-summary">
    <details v-if="priorResults.length">
      <summary>{{ t.previous }}</summary>
      <p v-for="prior in priorResults" :key="prior.id">{{ prior.text }}</p>
    </details>
    <header>
      <strong>{{ heading }}</strong>
      <small>{{ entry.included.length }} {{ t.of }} {{ job.voices.length }} {{ t.included }}</small>
    </header>
    <small v-if="entry.status !== 'answered'" role="status">{{ t[entry.status] }}</small>
    <small v-if="entry.reason">{{ reasonMessage(entry.reason) }}</small>
    <p>{{ entry.answer }}</p>
    <small v-if="entry.partial">{{ messages.nativeTeam.partial }}</small>
    <small v-if="newAnswers" role="status">{{ t.late }}</small>
  </div>
  <button
    class="button"
    v-if="canSummarize"
    :disabled="locked"
    @click="act({ kind: 'summarize', sessionId, id: job.id, version: job.summaries.length })"
  >
    {{ action }}
  </button>
</template>
<style scoped>
.mail-summary {
  padding: 10px 0;
}
</style>
