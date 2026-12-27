<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue'
import { conflictBlocks, resolveBlocks, type Choice, type ConflictBlock } from '../../../../shared/git/conflict-blocks'
import { toLf, stripBom } from '../../../../shared/text-shape'
import { api } from '../../app/api'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitWorkingStore } from '../../stores/git-working'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { useDialogsStore } from '../../stores/dialogs'
import { useEnvironmentStore } from '../../stores/environment'
import { useGitCenterPosition } from '../../stores/git-center-position'
import GitCenterPreview from './GitCenterPreview.vue'
const props = defineProps<{ path: string }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const actions = useGitActionsStore()
const working = useGitWorkingStore()
const dialogs = useDialogsStore()
const position = useGitCenterPosition()
const key = JSON.stringify([useEnvironmentStore().environment?.path, props.path])
const snapshot = ref<{ before: string; index: string }>()
const result = ref('')
const loading = ref(false)
const warning = ref('')
const saved = ref(false)
const blocks = computed(() => conflictBlocks(result.value))
const editable = computed(() => snapshot.value && !saved.value)
const reloading = computed(() => loading.value || !!actions.running)
const disabled = computed(
  () => !snapshot.value || blocks.value?.length !== 0 || !!actions.running || saved.value || loading.value
)
async function read() {
  const path = props.path
  const index = await api.gitBar.inspect({ kind: 'unmerged', path })
  const file = await api.gitBar.inspect({ kind: 'working', path })
  if (!index.ok || index.truncated || !index.text || !file.ok || file.truncated) return
  if (!conflictBlocks(toLf(stripBom(file.text)))?.length) return
  return { before: file.text, index: index.text }
}
async function load(reset = false) {
  if (
    reset &&
    !(await dialogs.confirm({ title: c.value.replaceResult, action: c.value.reloadFile, preferCancel: true }))
  )
    return
  loading.value = true
  warning.value = ''
  try {
    const source = await read()
    if (!source) {
      warning.value = c.value.unsupportedResolution
      return
    }
    const draft = position.conflictDraft(key)
    snapshot.value = source
    saved.value = false
    result.value =
      !reset && draft?.before === source.before && draft.index === source.index
        ? draft.result
        : toLf(stripBom(source.before))
  } catch {
    warning.value = c.value.staleResolution
  } finally {
    loading.value = false
  }
}
function choose(block: ConflictBlock, choice: Choice) {
  result.value = resolveBlocks(result.value, [block], new Map([[block.start, choice]]))
}
async function save() {
  if (disabled.value || !snapshot.value) return
  const answer = await actions.run({
    kind: 'resolve-file',
    resolution: { ...snapshot.value, path: props.path, after: result.value }
  })
  if (!answer.ok) {
    warning.value =
      answer.reason === 'refused' ? c.value.staleResolution : messages.value.gitActions.reasons[answer.reason]
    return
  }
  saved.value = true
  warning.value = ''
  position.forgetConflict(key)
  await working.load()
}
onBeforeUnmount(() => {
  if (snapshot.value && !saved.value) position.keepConflict(key, { ...snapshot.value, result: result.value })
})
void load()
</script>
<template>
  <div class="resolution">
    <strong>{{ path }}</strong>
    <p v-if="loading">{{ messages.gitBar.loading }}</p>
    <p v-if="warning" role="alert">{{ warning }}</p>
    <p v-if="saved" role="status">{{ c.savedResolution }}</p>
    <template v-if="editable">
      <details>
        <summary>{{ c.common }}</summary>
        <GitCenterPreview :query="{ kind: 'index', path, stage: 1 }" />
      </details>
      <p v-if="!blocks">{{ c.unsupportedResolution }}</p>
      <p v-else role="status">{{ c.unresolved }} · {{ blocks.length }}</p>
      <article v-for="block in blocks" :key="block.start">
        <div class="sides">
          <section>
            <button class="button small" @click="choose(block, 'ours')">{{ block.left || c.oursSide }}</button>
            <pre>{{ block.ours.join('\n') }}</pre>
          </section>
          <section v-if="block.base">
            <button class="button small" @click="choose(block, 'base')">{{ c.common }}</button>
            <pre>{{ block.base.join('\n') }}</pre>
          </section>
          <section>
            <button class="button small" @click="choose(block, 'theirs')">{{ block.right || c.incomingSide }}</button>
            <pre>{{ block.theirs.join('\n') }}</pre>
          </section>
        </div>
        <button class="button small" @click="choose(block, 'both')">{{ c.both }}</button>
      </article>
      <label>{{ c.result }}<textarea v-model="result" spellcheck="false" :disabled="!!actions.running" /></label>
      <button class="button small primary" :disabled="disabled" @click="save">{{ c.writeResolution }}</button>
    </template>
    <button v-if="!saved" class="button small" :disabled="reloading" @click="load(!!snapshot)">
      {{ c.reloadFile }}
    </button>
  </div>
</template>
<style scoped>
.resolution {
  padding: 6px 12px;
  overflow: auto;
  min-height: 0;
}
.sides {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  gap: 6px;
}
article {
  border-block: 1px solid var(--line);
  padding-block: 8px;
}
.sides section {
  min-width: 0;
}
button {
  white-space: normal;
  overflow-wrap: anywhere;
  max-width: 100%;
  margin: 2px;
}
pre,
textarea {
  width: 100%;
  padding: 8px;
  font: var(--text-s)/1.5 var(--mono);
  background: var(--inset);
  color: var(--text);
  border: 1px solid var(--line);
  white-space: pre-wrap;
  user-select: text;
}
textarea {
  display: block;
  min-height: 165px;
  resize: vertical;
  tab-size: 4;
}
</style>
