<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { lineIds, selectableHunks } from '../../../../shared/git/partial-index'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
const props = defineProps<{ target: GitDiffTarget; source: string }>()
const emit = defineEmits<{ refresh: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const actions = useGitActionsStore()
const hunks = computed(() => selectableHunks(props.source, props.target.path))
const hunk = ref(0)
const part = computed(() => hunks.value[hunk.value])
const lines = ref<number[]>([])
const feedback = ref('')
const staged = computed(() => props.target.kind === 'staged')
const allowed = computed(() => lines.value.length > 0 && lines.value.length <= 4096 && !actions.running)
function all() {
  lines.value = part.value ? lineIds(part.value) : []
}
watch(
  () => props.source,
  () => {
    hunk.value = 0
    all()
  },
  { immediate: true }
)
watch(hunk, all)
async function apply() {
  if (!allowed.value) return
  const selection = {
    staged: staged.value,
    source: props.source,
    path: props.target.path,
    hunk: hunk.value,
    lines: [...lines.value]
  }
  const result = await actions.run({ kind: 'partial-index', selection })
  feedback.value = result.ok
    ? messages.value.gitActions.revision.done
    : messages.value.gitActions.reasons[result.reason]
  emit('refresh')
}
</script>
<template>
  <details v-if="part" class="partial">
    <summary>{{ c.partial }}</summary>
    <select v-model="hunk" :aria-label="c.hunk">
      <option v-for="(item, index) in hunks" :key="index" :value="index">{{ item.header }}</option>
    </select>
    <div class="lines">
      <template v-for="(line, index) in part.lines" :key="index">
        <label v-if="line[0] !== ' '"
          ><input v-model="lines" type="checkbox" :value="index" /><code>{{ line }}</code></label
        >
      </template>
    </div>
    <button class="button small" @click="all">{{ c.hunk }}</button>
    <button class="button small" :disabled="!allowed" @click="apply">
      {{ staged ? c.unstage : c.stage }} · {{ lines.length }}
    </button>
    <p v-if="feedback" role="status">{{ feedback }}</p>
  </details>
</template>
<style scoped>
.partial {
  padding: 0 12px;
  max-height: 52%;
  overflow: auto;
}
.partial summary,
.partial label {
  padding: 5px 0;
}
.partial label {
  display: flex;
  align-items: baseline;
  gap: 6px;
  cursor: pointer;
}
.partial label:hover {
  background: var(--hover);
}
code {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  min-width: 0;
  font: var(--text-s) var(--mono);
}
select {
  width: 100%;
  padding: 5px;
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
}
button {
  margin: 4px 6px 6px 0;
}
</style>
