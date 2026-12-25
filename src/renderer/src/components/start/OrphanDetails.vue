<script setup lang="ts">
import type { SandboxChangesReply } from '../../../../shared/sandbox/changes'
import type { OrphanedSandbox } from '../../../../shared/sandbox/orphan'
import { useStartMessages } from '../../composables/use-start-i18n'
import { lossTexts } from '../../start/sandbox-texts'

/** Die Angaben einer verwaisten Sandbox in `StartCardDetails.vue`: Zustand, Grund, Änderungen und Worktrees. */
defineProps<{
  orphan: OrphanedSandbox
  changes?: SandboxChangesReply | undefined
  /** Dort arbeitet Fremdes, oder es lässt sich nicht nachsehen. */
  foreign?: boolean
}>()
const t = useStartMessages()
</script>

<template>
  <span class="state-word status-label">
    <span class="status-dot" aria-hidden="true"></span>
    <span class="status-word">{{ orphan.notDeleted ? t.sandbox.orphan.notDeleted : t.sandbox.orphan.orphaned }}</span>
  </span>
  <!-- Ist dort jetzt vielleicht jemand, sagt „war in Benutzung“ nichts mehr dazu. -->
  <span v-if="orphan.notDeleted && !(foreign && orphan.notDeleted === 'foreign-writer')" class="reason">
    {{ t.sandbox.orphan.notDeletedReason[orphan.notDeleted] }}
  </span>
  <span v-if="foreign">{{ t.sandbox.orphan.outside }}</span>
  <template v-if="changes">
    <span v-for="text in lossTexts(t, changes)" :key="text" class="changes">{{ text }}</span>
  </template>
</template>
