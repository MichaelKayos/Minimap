<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { setting } from '../../../workflows/forms'
import { gitOperations, gitActionSchema } from '../../../../../shared/workflows/git'
import * as v from 'valibot'
const props = defineProps<{ action: Record<string, unknown> }>()
const emit = defineEmits<{ change: [action: Record<string, unknown>] }>()
const t = useMessages()
const labels = computed(() => t.value.workflows.service)
const target = computed(() => setting(props.action, 'target').split(':'))
const operation = computed(() => target.value[0] ?? '')
const chooseBranch = computed(() => ['compare', 'merge', 'rebase'].includes(operation.value))
const valid = computed(() => v.is(gitActionSchema, props.action))
function select(name: string) {
  const ref = name === 'cleanup' ? 'worktree' : ['resolve', 'commit'].includes(name) ? 'HEAD' : ''
  emit('change', { kind: 'git', target: name + ':' + ref })
}
</script>
<template>
  <label class="field"
    ><span class="caption">{{ labels.operation }}</span>
    <select name="git-operation" :value="operation" @change="select(($event.target as HTMLSelectElement).value)">
      <option v-for="name in gitOperations" :key="name" :value="name">{{ labels[name] }}</option>
    </select></label
  >
  <label v-if="chooseBranch" class="field"
    ><span class="caption">{{ labels.branch }}</span>
    <input
      :value="target[1]"
      @change="emit('change', { kind: 'git', target: operation + ':' + ($event.target as HTMLInputElement).value })"
    />
  </label>
  <label v-if="operation === 'commit'" class="field"
    ><span class="caption">{{ labels.commitMessage }}</span>
    <textarea
      :value="setting(action, 'message')"
      rows="3"
      @change="emit('change', { ...action, message: ($event.target as HTMLTextAreaElement).value })"
    />
  </label>
  <p class="hint">{{ labels.gitHint }}</p>
  <p v-if="operation === 'cleanup'" class="hint">{{ labels.cleanupWarning }}</p>
  <p v-if="!valid" class="error" role="status">{{ labels.action }}</p>
</template>
