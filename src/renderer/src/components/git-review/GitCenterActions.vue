<script setup lang="ts">
import { computed, nextTick } from 'vue'
import { useGitWorkingStore } from '../../stores/git-working'
import { useGitBarStore } from '../../stores/git-bar'
import { useGitSyncStore } from '../../stores/git-sync'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import type { CenterTool } from '../../git-bar/center-tools'
import { shortHash } from '../../git-bar/commit-labels'
import GitCenterNewTree from './GitCenterNewTree.vue'
const props = defineProps<{
  hash: string | undefined
  head: string | null
  target: GitDiffTarget | undefined
  pinned: string
}>()
defineEmits<{ pin: [hash: string]; compare: []; tool: [value: CenterTool]; history: [path: string, hash: string] }>()
const messages = useGitCenterMessages()
const working = useGitWorkingStore()
const bar = useGitBarStore()
const sync = useGitSyncStore()
const actions = useGitActionsStore()
const canPublish = computed(
  () => props.hash && working.read.kind === 'read' && working.read.state.upstream && working.read.state.review?.push
)
async function publish() {
  const through = props.hash
  if (!through || !canPublish.value) return
  // Die Leiste besitzt die Zielauswahl und das sichtbare Terminal für die Anmeldung.
  if (!bar.open) bar.toggle()
  await nextTick()
  if (bar.open && through === props.hash) await sync.push({ through })
}
const c = computed(() => messages.value.gitCenter)
const revision = computed(() => props.hash ?? props.head)
const conflictPath = computed(() => {
  const file = props.target
  if (!file || file.kind !== 'unstaged' || working.read.kind !== 'read') return undefined
  return working.read.state.changes.find((change) => change.path === file.path && change.change === 'conflict')?.path
})
const tracked = computed(() =>
  props.target && props.target.kind !== 'stash' && props.target.kind !== 'untracked' ? props.target : undefined
)
</script>
<template>
  <div class="commands">
    <button
      v-if="conflictPath"
      class="button small primary"
      @click="$emit('tool', { kind: 'resolve', path: conflictPath })"
    >
      {{ c.resolve }}
    </button>
    <small v-if="pinned" class="base"
      >{{ c.base }} · {{ shortHash(pinned) }}
      <button class="button small" @click="$emit('pin', '')">{{ c.releaseBase }}</button></small
    >
    <button v-if="revision" class="button small" @click="$emit('tool', { kind: 'tree', hash: revision, path: '' })">
      {{ c.tree }}
    </button>
    <template v-if="hash"
      ><GitCenterNewTree :key="hash" :hash="hash" />
      <button class="button small" @click="$emit('tool', { kind: 'rebasePlan', hash })">
        {{ c.rebasePlan }}
      </button>
      <button v-if="hash !== pinned" class="button small" @click="$emit('pin', hash)">
        {{ c.choose }}
      </button>
      <button class="button small" @click="$emit('compare')">{{ c.compare }}</button></template
    >
    <button v-if="canPublish" class="button small" :disabled="!!actions.running" @click="publish">
      {{ messages.gitSync.through.action }}
    </button>
    <template v-if="tracked">
      <button v-if="revision" class="button small" @click="$emit('history', tracked.path, revision)">
        {{ c.fileLog }}
      </button>
      <button
        v-if="revision"
        class="button small"
        @click="$emit('tool', { kind: 'tree', hash: revision, path: tracked.path })"
      >
        {{ c.file }}
      </button>
      <button
        v-if="!hash"
        class="button small"
        @click="$emit('tool', { kind: 'versions', path: tracked.path, hash: head })"
      >
        {{ c.versions }}
      </button>
    </template>
  </div>
</template>
<style scoped>
.base {
  width: 100%;
}
.commands {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  padding: 4px 12px 8px;
}
</style>
