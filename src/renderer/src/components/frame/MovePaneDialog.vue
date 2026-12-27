<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import type { Edge, Pane } from '../../frame/layout'
import { titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ pane: PaneId }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const view = useViewStore()
const sessions = useSessionsStore()
const shells = useShellsStore()

const target = ref<PaneId>('root')
const edge = ref<Edge>('left')
const edges: Edge[] = ['left', 'right', 'top', 'bottom']
const words = computed(() => t.value.environment.pane.move)
const targets = computed(() =>
  view.panes.flatMap((pane, index) => (pane.id === props.pane ? [] : [{ id: pane.id, title: fieldTitle(pane, index) }]))
)

const titleByKind: Record<NonNullable<Pane['content']>['kind'], (content: never) => string> = {
  file: (content: Extract<NonNullable<Pane['content']>, { kind: 'file' }>) => content.path,
  ticketCopy: (content: Extract<NonNullable<Pane['content']>, { kind: 'ticketCopy' }>) => content.path,
  worktreeFile: (content: Extract<NonNullable<Pane['content']>, { kind: 'worktreeFile' }>) => content.path,
  gitDiff: (content: Extract<NonNullable<Pane['content']>, { kind: 'gitDiff' }>) => content.target.path,
  worktreeDiff: (content: Extract<NonNullable<Pane['content']>, { kind: 'worktreeDiff' }>) => content.target.path,
  gitRemoteBranches: () => t.value.gitBranches.remote.title,
  workflowRun: (content: Extract<NonNullable<Pane['content']>, { kind: 'workflowRun' }>) => content.title,
  shell: (content: Extract<NonNullable<Pane['content']>, { kind: 'shell' }>) => shells.titleOf(content.shell),
  session: (content: Extract<NonNullable<Pane['content']>, { kind: 'session' }>) =>
    titleOf(sessions.sessions?.find(({ id }) => id === content.id))
}

function fieldTitle({ content }: Pane, index: number): string {
  return content ? titleByKind[content.kind](content as never) : words.value.field(index + 1)
}

function move(): void {
  void view.navigate({ type: 'move', pane: props.pane, target: target.value, edge: edge.value })
  emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog move-pane-dialog"
    aria-labelledby="move-pane-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="move-pane-title">{{ words.title }}</h1>
    </header>
    <form @submit.prevent="move">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ words.target }}</span>
          <select v-model="target" autofocus>
            <option value="root">{{ words.outer }}</option>
            <option v-for="candidate in targets" :key="candidate.id" :value="candidate.id">
              {{ candidate.title }}
            </option>
          </select>
        </label>
        <label class="field">
          <span class="caption">{{ words.position }}</span>
          <select v-model="edge">
            <option v-for="position in edges" :key="position" :value="position">{{ words.edges[position] }}</option>
          </select>
        </label>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">{{ t.sessionDialogs.cancel }}</button>
        <button type="submit" class="button primary">{{ words.submit }}</button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.move-pane-dialog {
  width: min(460px, calc(100vw - 24px));
}

.fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  padding: 14px 16px;
}

select {
  width: 100%;
  min-width: 0;
}
</style>
