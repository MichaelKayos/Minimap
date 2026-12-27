<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { shortHash } from '../../git-bar/commit-labels'
import GitCenterPreview from './GitCenterPreview.vue'
import GitCenterCompare from './GitCenterCompare.vue'
import GitRebasePlan from './GitRebasePlan.vue'
import GitConflictEditor from './GitConflictEditor.vue'
import { useGitWorkingStore } from '../../stores/git-working'

import type { Inspection } from '../../../../shared/git/explore'
import type { CenterTool } from '../../git-bar/center-tools'

const props = defineProps<{ tool: CenterTool; refs: string[] }>()
defineEmits<{ close: []; history: [path: string, hash: string]; done: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const file = ref('path' in props.tool ? props.tool.path : '')
const blame = ref(false)
const preview = computed(() => {
  const tool = props.tool
  if (tool.kind !== 'tree') return undefined
  return { kind: blame.value ? ('blame' as const) : ('file' as const), hash: tool.hash, path: file.value }
})
const fileAction = computed(() => (blame.value ? c.value.file : c.value.blame))
const title = computed(() => c.value[props.tool.kind])
const working = useGitWorkingStore()
const conflict = computed(() => {
  const tool = props.tool
  return (
    tool.kind === 'versions' &&
    working.read.kind === 'read' &&
    working.read.state.changes.some((change) => change.path === tool.path && change.change === 'conflict')
  )
})
const stages = computed(
  () =>
    [
      { id: 1, label: c.value.common },
      { id: 2, label: c.value.ours },
      { id: 3, label: c.value.theirs }
    ] as const
)
const versions = computed(() => {
  const tool = props.tool
  if (tool.kind !== 'versions') return []
  const { path, hash } = tool
  const list: { label: string; query: Inspection }[] = []
  if (conflict.value) {
    for (const stage of stages.value) list.push({ label: stage.label, query: { kind: 'index', path, stage: stage.id } })
  } else {
    if (hash) list.push({ label: c.value.head + ' · ' + shortHash(hash), query: { kind: 'file', path, hash } })
    list.push({ label: c.value.index, query: { kind: 'index', path } })
  }
  list.push({ label: c.value.files, query: { kind: 'working', path } })
  return list
})
</script>
<template>
  <div class="toolbar">
    <strong>{{ title }}</strong>
    <button class="button small" @click="$emit('close')">{{ c.close }}</button>
  </div>
  <GitRebasePlan v-if="tool.kind === 'rebasePlan'" :hash="tool.hash" @done="$emit('done')" />
  <GitConflictEditor v-else-if="tool.kind === 'resolve'" :path="tool.path" />
  <GitCenterCompare v-else-if="tool.kind === 'compare'" :refs="refs" :base="tool.base" :tip="tool.tip" />
  <GitCenterPreview v-else-if="tool.kind === 'ignored'" :query="tool" />
  <template v-else-if="tool.kind === 'tree'">
    <small class="location">{{ shortHash(tool.hash) }} · {{ file }}</small>
    <template v-if="file">
      <div class="toolbar">
        <button
          class="button small"
          @click="
            file = '';
            blame = false
          "
        >
          {{ c.backFiles }}
        </button>
        <button class="button small" :aria-pressed="blame" @click="blame = !blame">
          {{ fileAction }}
        </button>
        <button class="button small" @click="$emit('history', file, tool.hash)">{{ c.fileLog }}</button>
      </div>
      <GitCenterPreview v-if="preview" :query="preview" />
    </template>
    <GitCenterPreview v-else :query="{ kind: 'tree', hash: tool.hash }" @open="file = $event" />
  </template>
  <template v-else>
    <small class="location">{{ tool.path }}</small>
    <div class="versions">
      <section v-for="version in versions" :key="version.label">
        <strong>{{ version.label }}</strong><GitCenterPreview :query="version.query" />
      </section>
    </div>
  </template>
</template>
<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 6px 12px;
}
.toolbar strong {
  flex: 1;
}
.location {
  padding: 4px 12px;
  user-select: text;
}
.versions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  grid-auto-rows: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}
.versions section {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--line);
  min-width: 0;
}
.versions strong {
  padding: 6px 12px;
  font-size: var(--text-s);
}
</style>
