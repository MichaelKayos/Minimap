<script setup lang="ts">
import { computed } from 'vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { ChangeQuery } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { useNativeTeam } from '../../composables/use-native-team'
import NativeTeamFields from './NativeTeamFields.vue'
import DefaultAgentChoice from './DefaultAgentChoice.vue'
import NativeTeamEvidence from './NativeTeamEvidence.vue'
const props = defineProps<{
  snapshot: NativeSnapshot
  disabled: boolean
  review?: ChangeQuery | undefined
  cwd?: string | undefined
}>()
const emit = defineEmits<{ changed: []; sending: [busy: boolean] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeTeam)
const labels = computed(() => messages.value.nativeOptions)
const {
  agent,
  providers,
  places,
  folder,
  data,
  model,
  access,
  evidence,
  selected,
  goal,
  role,
  preview,
  busy,
  checking,
  error,
  approved,
  commands,
  text,
  tooLong,
  target,
  conflict,
  ready,
  launch
} = useNativeTeam(
  props,
  () => emit('changed'),
  (busy) => emit('sending', busy)
)
const rights = computed(() => {
  if (access.value === 'approval') return labels.value.fileApproval
  if (access.value === 'shell') return labels.value.askFirst
  return labels.value.profiles['read-only']
})
const hint = computed(() => {
  if (error.value) return error.value
  if (conflict.value) return t.value.conflict
  if (tooLong.value) return t.value.oversized
  if (!checking.value && agent.value && !model.value) return t.value.emptyProvider
  return ''
})
</script>
<template>
  <section>
    <h2>{{ t.task }}</h2>
    <p>{{ review ? t.reviewHint : t.note }}</p>
    <template v-if="preview">
      <strong>{{ providerName(agent, messages.providerSettings) }} · {{ model }} · {{ rights }}</strong>
      <div class="path">{{ target?.path }}</div>
      <pre>{{ text }}</pre>
    </template>
    <template v-else>
      <NativeTeamFields
        :providers="providers"
        :places="places"
        :data="data"
        :review="!!review"
        :approved="!!approved"
        :commands="!!commands"
        v-model:agent="agent"
        v-model:model="model"
        v-model:folder="folder"
        v-model:goal="goal"
        v-model:access="access"
      />
      <DefaultAgentChoice v-if="!review" v-model="role" :disabled="disabled || busy" />
      <NativeTeamEvidence v-if="evidence" :evidence="evidence" v-model="selected" />
    </template>
    <p v-if="access === 'shell'" class="warning">{{ labels.shellWarning }}</p>
    <p v-if="hint" role="alert">{{ hint }}</p>
    <div class="buttons">
      <button v-if="preview" type="button" class="button" :disabled="busy" @click="preview = false">
        {{ t.cancel }}
      </button>
      <button v-if="preview" type="button" class="button primary launch" :disabled="!ready" @click="launch">
        {{ t.start }}
      </button>
      <button v-else type="button" class="button preview" :disabled="!ready" @click="preview = true">
        {{ t.preview }}
      </button>
    </div>
  </section>
</template>
<style scoped>
section {
  min-width: 0;
  padding: 16px;
  overflow-wrap: anywhere;
}
h2 {
  font-size: var(--text-base);
  margin: 0;
}
p {
  color: var(--muted);
  margin: 6px 0 12px;
}
.path {
  color: var(--muted);
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  max-height: 34vh;
  overflow: auto;
  background: var(--inset);
  padding: 10px;
  border-radius: var(--radius-m);
  font: var(--text-m)/1.5 var(--mono);
}
.buttons {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 12px;
  justify-content: flex-end;
}
[role='alert'],
.warning {
  color: var(--amber);
}
</style>
