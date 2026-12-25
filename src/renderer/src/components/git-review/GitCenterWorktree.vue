<script setup lang="ts">
import { computed } from 'vue'
import { worktreeName, type WorktreeView } from '../../../../shared/git/worktrees'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import { usePluginStates } from '../../composables/use-plugin-states'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { worktreeStateText } from '../../sessions/worktree-facts'
import { ownerParts, sessionPreview, sessionsIn } from '../../sessions/worktree-list'
import { sessionStatusWord, titleOf } from '../../sessions/status'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useSessionsStore } from '../../stores/sessions'
const props = defineProps<{ tree: WorktreeView }>()
const messages = useGitCenterMessages()
const { running } = usePluginStates()
const actions = useSidebarActions()
const workflow = useWorkflowStateStore()
const sessions = useSessionsStore()
const owner = computed(() =>
  ownerParts(props.tree.owner, (id) => workflow.features.find((item) => item.id === id)?.title)
)
const preview = computed(() => sessionPreview(sessionsIn(sessions.sessions, props.tree.path)))
const available = computed(() => running.value.has('worktrees') && props.tree.state?.kind !== 'missing')
</script>
<template>
  <div class="tree">
    <button class="row" :disabled="!available" @click="actions.openWorktree(tree.path)">
      <bdi>{{ tree.branch ?? messages.gitBar.detached }}</bdi>
      <small>{{ worktreeStateText(tree) || messages.gitCenter.unknown }}</small>
      <small v-if="owner">{{ owner.feature }} {{ owner.number }}</small>
    </button>
    <small v-for="session in preview.shown" :key="session.id"
      >{{ sessionStatusWord(session.status) }} · {{ titleOf(session) }}</small
    >
    <small v-if="preview.more">{{ messages.sidebar.worktreeList.more(preview.more) }}</small>
    <details class="path">
      <summary :title="tree.path">{{ worktreeName(tree.path) }}</summary>
      <bdi>{{ tree.path }}</bdi>
    </details>
  </div>
</template>
<style scoped>
.tree button.row {
  padding: 3px 0;
}
.tree button:disabled {
  cursor: default;
}
</style>
