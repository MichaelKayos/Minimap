<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight } from '@lucide/vue'
import type { MailJob, MailVoice } from '../../../../shared/sessions/native-mail'
import type { NativeMail } from '../../composables/use-native-mail'
import { useMessages } from '../../composables/use-i18n'
import { useSessionPanesStore } from '../../stores/session-panes'
import { api } from '../../app/api'
const props = defineProps<{ mail: NativeMail; disabled: boolean; job: MailJob; voice: MailVoice }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeMail)
const sessionPanes = useSessionPanesStore()
const { sessionId, busy, error, act, respond, reasonMessage } = props.mail
const opening = ref(false)
const locked = computed(() => props.disabled || busy.value || opening.value)
const destination = computed(() => target(props.job, props.voice))
const canVisit = computed(() => !!destination.value && !opening.value)
async function visit() {
  if (!canVisit.value) return
  const id = destination.value
  opening.value = true
  try {
    const list = await api.native.overview()
    const row = list.sessions.find((item) => item.id === id)
    if (row) await sessionPanes.openSession(row)
    else error.value = t.value.missing
  } catch {
    error.value = t.value.missing
  } finally {
    opening.value = false
  }
}
function target(job: MailJob, voice: MailVoice) {
  return job.sessionId === sessionId ? voice.sessionId : job.sessionId
}
function change(job: MailJob, voice: MailVoice, kind: 'cancel' | 'retry' | 'resume') {
  void act({ kind, id: job.id, sessionId, messageId: voice.messageId })
}
const outgoing = computed(() => props.job.sessionId === sessionId)
const peer = computed(() => (outgoing.value ? props.voice.name : props.job.name))
const canCancel = computed(() => ['waiting', 'paused'].includes(props.voice.status))
const canResume = computed(() => props.voice.status === 'paused' && props.job.actor === 'human')
const notes = computed<Partial<Record<MailVoice['status'], string>>>(() => ({
  waiting: t.value.after,
  paused: t.value.pauseNote,
  'needs-you': t.value.decisionNote,
  failed: t.value.failureNote
}))
const note = computed(() => notes.value[props.voice.status])
</script>
<template>
  <section class="mail-voice">
    <header>
      <button class="button quiet" :disabled="!canVisit" :title="messages.nativeTeam.open" @click="visit">
        {{ peer }} <ArrowUpRight />
      </button>
      <small role="status">{{ t[voice.status] }}</small>
      <template v-if="outgoing">
        <button class="button quiet" v-if="canCancel" :disabled="locked" @click="change(job, voice, 'cancel')">
          {{ t.cancel }}
        </button>
        <button class="button quiet" v-if="canResume" :disabled="locked" @click="change(job, voice, 'resume')">
          {{ t.resume }}
        </button>
        <button
          class="button quiet"
          v-if="voice.status === 'failed'"
          :disabled="locked"
          @click="change(job, voice, 'retry')"
        >
          {{ t.retry }}
        </button>
      </template>
      <button
        class="button quiet reply"
        v-if="target(job, voice) && voice.status === 'answered'"
        :disabled="locked"
        @click="respond(target(job, voice)!)"
      >
        {{ t.reply }}
      </button>
    </header>
    <small v-if="note">{{ note }}</small>
    <small v-if="voice.reason">{{ reasonMessage(voice.reason) }}</small>
    <p v-if="voice.answer">{{ voice.answer }}</p>
    <small v-if="voice.partial">{{ messages.nativeTeam.partial }}</small>
  </section>
</template>
<style scoped>
.mail-voice {
  padding-left: 12px;
  border-left: 2px solid var(--line-strong);
  margin: 10px 0;
}
.mail-voice .button {
  max-width: 100%;
  height: auto;
  white-space: normal;
  text-align: left;
  padding: 4px;
}
.reply {
  margin-left: auto;
}
</style>
