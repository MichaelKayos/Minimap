<script setup lang="ts">
/**
 * Der Pfad einer Datei in der Ansicht eines Worktrees und im Kopf ihres Diffs
 * (worktree-management/30): bei Umbenennung `alt → neu`, vorgelesen „alt nach neu“.
 */
import { useMessages } from '../../composables/use-i18n'

defineProps<{ path: string; from: string | null | undefined }>()

const t = useMessages()
</script>

<template>
  <template v-if="from"
    ><bdi>{{ from }}</bdi><span class="rename-arrow" aria-hidden="true">→</span
    ><span class="visually-hidden">{{ ` ${t.environment.worktree.details.renamedTo} ` }}</span></template
  ><bdi>{{ path }}</bdi>
</template>

<style scoped>
.rename-arrow {
  margin: 0 0.35em;
}
</style>
