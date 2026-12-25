<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useDialogsStore } from '../../stores/dialogs'
import { useWorktreesStore } from '../../stores/worktrees'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { usePluginStates } from '../../composables/use-plugin-states'
import { reportError } from '../../errors/report-error'
const props = defineProps<{ hash: string }>()
const dialogs = useDialogsStore()
const store = useWorktreesStore()
const messages = useGitCenterMessages()
const { running } = usePluginStates()
const enabled = computed(() => running.value.has('worktrees') && store.available)
const busy = ref(false)
const notice = ref('')
let alive = true
onBeforeUnmount(() => {
  alive = false
})
async function create() {
  if (busy.value || !enabled.value) return
  const words = messages.value.gitCenter
  busy.value = true
  notice.value = ''
  try {
    const preview = await store.previewFromCommit(props.hash)
    if (!preview) {
      notice.value = words.treeFailed
      return
    }
    if (!alive) return
    const confirmed = await dialogs.confirm({
      title: words.createTree,
      body: [words.treeHint, preview.base, preview.expected.branch, preview.expected.path].join('\n'),
      action: words.createTree,
      preferCancel: true
    })
    if (!confirmed || !alive || !enabled.value) return
    const result = await store.createFromCommit(preview)
    notice.value = result.ok ? result.path : [words.treeFailed, result.incomplete].filter(Boolean).join(' · ')
  } catch (error) {
    reportError('Worktree aus Commit anlegen', error)
    notice.value = words.treeFailed
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <button v-if="enabled" class="button small new-tree" :disabled="busy" @click="create">
    {{ messages.gitCenter.createTree }}
  </button>
  <small v-if="notice" role="status">{{ notice }}</small>
</template>
