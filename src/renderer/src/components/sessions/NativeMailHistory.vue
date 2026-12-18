<script setup lang="ts">
import { computed } from 'vue'
import { Users, AtSign, GitBranch } from '@lucide/vue'
import type { MailJob } from '../../../../shared/sessions/native-mail'
import type { NativeMail } from '../../composables/use-native-mail'
import { useMessages } from '../../composables/use-i18n'
import NativeMailVoice from './NativeMailVoice.vue'
import NativeMailSummary from './NativeMailSummary.vue'
const props = defineProps<{ mail: NativeMail; disabled: boolean }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const { state, sessionId, error, mode } = props.mail
function answers(job: MailJob) {
  return job.voices.filter((v) => v.status === 'answered').length
}
function icon(job: MailJob) {
  if (job.voices.length > 1) return Users
  return job.voices[0]?.target.kind === 'new' ? GitBranch : AtSign
}
function title(job: MailJob) {
  if (job.sessionId !== sessionId) return t.value.from + ' ' + job.name
  if (job.voices.length > 1) return t.value.group
  return job.voices[0]?.target.kind === 'new' ? t.value.new : t.value.message
}
</script>
<template>
  <div class="mail-history">
    <section class="mail-job" v-for="job in state?.jobs" :key="job.id">
      <header>
        <component :is="icon(job)" />
        <strong>{{ t[job.actor] }} · {{ title(job) }}</strong>
        <small v-if="job.voices.length > 1"
          >{{ answers(job) }} {{ t.of }} {{ job.voices.length }} {{ t.answers }}</small
        >
      </header>
      <p>{{ job.text }}</p>
      <NativeMailVoice
        v-for="voice in job.voices"
        :key="voice.messageId"
        :voice="voice"
        :job="job"
        :mail="mail"
        :disabled="disabled"
      />
      <NativeMailSummary v-if="job.sessionId === sessionId" :mail="mail" :job="job" :disabled="disabled" />
    </section>
    <p v-if="!mode && error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.mail-history {
  max-width: 760px;
  margin: auto;
  padding: 12px;
  overflow-wrap: anywhere;
  user-select: text;
}
.mail-job {
  border-top: 1px solid var(--line);
  padding: 16px 0;
}
.mail-history :deep(header) {
  display: flex;
  gap: 4px 8px;
  align-items: center;
  flex-wrap: wrap;
}
.mail-history :deep(svg) {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--accent);
}
.mail-history :deep(small),
.mail-history :deep(summary) {
  color: var(--muted);
  font-size: var(--text-s);
}
.mail-history :deep(summary) {
  cursor: pointer;
}
.mail-history :deep(p) {
  white-space: pre-wrap;
  max-height: 22rem;
  overflow: auto;
  line-height: 1.55;
  margin: 6px 0 12px;
}
</style>
