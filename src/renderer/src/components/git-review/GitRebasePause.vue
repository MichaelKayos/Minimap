<script setup lang="ts">
import { computed, ref } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useGitActionsStore } from '../../stores/git-actions'
const props = defineProps<{ working: WorkingState }>()
const emit = defineEmits<{ refresh: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const actions = useGitActionsStore()
const text = ref('')
const error = ref('')
const staged = computed(() =>
  props.working.changes.some((file) => file.staging !== 'unstaged' && file.change !== 'conflict')
)
async function submit() {
  const { head, rebasePause: pause } = props.working
  if (!head || !pause) return
  const edit = pause.split
    ? { mode: 'split' as const, head }
    : { mode: 'part' as const, head, message: text.value, stamp: pause.stamp }
  const result = await actions.run({ kind: 'interactive-rebase', edit })
  if (result.ok) {
    text.value = ''
    error.value = ''
  } else error.value = messages.value.gitActions.reasons[result.reason]
  emit('refresh')
}
</script>
<template>
  <div v-if="working.rebasePause" class="pause">
    <button v-if="working.rebasePause.split" class="button small" :disabled="!!actions.running" @click="submit">
      {{ c.split }}
    </button>
    <template v-else>
      <small>{{ c.splitHint }}</small>
      <textarea v-model="text" :placeholder="c.message" :aria-label="c.message" maxlength="8192" />
      <button class="button small" :disabled="!!actions.running || !staged || !text.trim()" @click="submit">
        {{ c.recordPart }}
      </button>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
<style scoped>
.pause {
  padding: 6px 12px;
}
textarea {
  width: 100%;
  background: var(--inset);
  color: var(--text);
  font: inherit;
  border: 1px solid var(--field-line);
}
</style>
