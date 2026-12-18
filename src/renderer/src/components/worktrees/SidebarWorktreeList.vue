<script setup lang="ts">
/**
 * Der Bereich Worktrees der Seitenleiste als Liste der Kern-Erweiterung Worktrees (`sidebarLists`, erweiterungen/08):
 * die Liste der Worktrees (`WorktreeList.vue`, worktree-management/09), deren Klick die Ansicht eines Worktrees oder
 * eine Session öffnet, wie vorher im Rahmen. Bietet `focusList()` für „Gehe zu“ und die Schublade.
 */
import { useTemplateRef } from 'vue'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import WorktreeList from '../sessions/WorktreeList.vue'

const actions = useSidebarActions()
const list = useTemplateRef('list')

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <WorktreeList ref="list" @open-worktree="actions.openWorktree" @open-session="actions.open" />
</template>
