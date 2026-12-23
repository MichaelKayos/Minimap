<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePersonalTargetStore } from '../../stores/personal-target'
import { useCheckoutSelectionStore } from '../../stores/checkout-selection'
const messages = useMessages()
const words = computed(() => messages.value.workContexts.personal)
const personal = usePersonalTargetStore()
const actions = useSidebarActions()
const selection = useCheckoutSelectionStore()
function open() {
  const pr = personal.current?.pr
  if (!pr?.contextId || !pr.worktree) return
  selection.choose(pr.worktree)
  void actions.openWorkContext(pr.contextId)
}
</script>
<template>
  <div v-if="personal.failed" role="status">
    {{ words.unavailable }}
    <button class="button quiet" @click="personal.refresh()">{{ words.retry }}</button>
  </div>
  <button
    v-else-if="personal.current"
    class="button quiet personal"
    :aria-pressed="personal.preferred === personal.current.pr.worktree"
    @click="open"
  >
    <strong>{{ words.title }}</strong>
    <span>{{ personal.current.pr.branch }}</span>
    <small>{{ words[personal.current.sync] }}</small>
  </button>
</template>
<style scoped>
.personal,
div {
  display: grid;
  justify-items: start;
  text-align: start;
  padding: 8px;
  white-space: normal;
  overflow-wrap: anywhere;
}
span,
small {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
