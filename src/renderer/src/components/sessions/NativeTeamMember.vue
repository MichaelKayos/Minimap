<script setup lang="ts">
import { computed, ref } from 'vue'
import { isOccupied } from '../../../../shared/sessions/native-reason'
import type { TeamMember, TeamEvidence } from '../../../../shared/sessions/native-team'
import { isProjectStop } from '../../../../shared/cli-calls/types'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { api } from '../../app/api'
import NativeTeamEvidence from './NativeTeamEvidence.vue'
const props = defineProps<{ member: TeamMember; disabled: boolean }>()
defineEmits<{ open: []; stop: []; pick: [items: string[]] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeTeam)
const failure = computed(() => {
  const { failure: reason } = props.member
  if (isProjectStop(reason)) return messages.value.failures.refusals[reason]
  return isOccupied(reason) ? t.value.conflict : t.value.failed
})
const proof = ref<TeamEvidence>()
const loading = ref(false)
const failed = ref(false)
const changes = ref<string[]>([])
const include = ref(false)
const selection = computed(() => {
  const parts =
    proof.value?.items
      .filter((item) => changes.value.includes(item.key))
      .map((item) => item.label + '\n' + item.text) ?? []
  if (include.value) parts.unshift(props.member.result)
  return parts
})
async function inspect() {
  if (loading.value) return
  loading.value = true
  changes.value = []
  const reply = await api.native
    .teamEvidence({ sessionId: props.member.sessionId, scope: 'turn', commandId: props.member.id })
    .catch(() => undefined)
  proof.value = reply && 'value' in reply ? reply.value : undefined
  failed.value = !proof.value
  loading.value = false
}
</script>
<template>
  <article>
    <div class="summary">
      <strong>{{ member.title }}</strong><span class="state" :class="member.state">{{ t.states[member.state] }}</span>
    </div>
    <p>{{ providerName(member.providerId, messages.providerSettings) }} · <bdi>{{ member.cwd }}</bdi></p>
    <p v-if="member.pending">{{ t.pending }} · {{ member.pending }}</p>
    <p v-if="member.activity" class="truncate" :title="member.activity">{{ member.activity }}</p>
    <p v-if="member.failure" role="alert">{{ failure }}</p>
    <details v-if="member.result">
      <summary>{{ t.result }}</summary>
      <pre>{{ member.result }}</pre>
      <small v-if="member.partial">{{ t.partial }}</small>
      <label v-if="!member.runId"><input type="checkbox" v-model="include" :disabled="disabled" />{{ t.result }}</label>
    </details>
    <NativeTeamEvidence v-if="proof" :evidence="proof" v-model="changes" />
    <p v-if="failed" role="alert">{{ t.error }}</p>
    <div class="buttons">
      <button v-if="!member.unstarted" type="button" class="button quiet" @click="$emit('open')">{{ t.open }}</button>
      <button v-if="member.runId" type="button" class="button stop" :disabled="disabled" @click="$emit('stop')">
        {{ t.stop }}
      </button>
      <button v-else-if="member.files.length" type="button" class="button" :disabled="loading" @click="inspect">
        {{ t.changes }} ({{ member.files.length }})
      </button>
      <button
        v-if="selection.length"
        type="button"
        class="button"
        :disabled="disabled"
        @click="$emit('pick', selection)"
      >
        {{ t.share }}
      </button>
    </div>
  </article>
</template>
<style scoped>
article {
  padding: 12px;
  min-width: 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.summary,
.buttons {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.summary {
  justify-content: space-between;
}
.state {
  font-size: var(--text-s);
  color: var(--muted);
}
.running {
  color: var(--accent);
}
.waiting,
.failed,
[role='alert'] {
  color: var(--amber);
}
.completed {
  color: var(--green);
}
p {
  font-size: var(--text-s);
  margin: 4px 0;
  color: var(--muted);
}
summary {
  cursor: pointer;
}
details {
  margin-block: 8px;
}
pre {
  font: inherit;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  max-height: 22vh;
  overflow: auto;
  margin: 6px 0;
}
.buttons {
  margin-top: 8px;
}
.button {
  padding: 3px 6px;
  min-height: 28px;
  font-size: var(--text-s);
  white-space: normal;
}
</style>
