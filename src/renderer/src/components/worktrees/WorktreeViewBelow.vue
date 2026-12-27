<script setup lang="ts">
/**
 * Der Teil unter dem Raster in der Ansicht eines Worktrees oder des Hauptordners (worktree-management/09, 16, 29),
 * Beitrag der Kern-Erweiterung Worktrees (`worktreeView.below`, erweiterungen/08): Commits, Dateien und offene
 * Änderungen (`WorktreeDetails.vue`), die beendeten Sessions (`WorktreeEnded.vue`) und die Ansage, wenn der Schritt
 * des Worktrees wechselt (worktree-management/33).
 */
import type { Session } from '../../../../shared/session'
import { useStepAnnouncer } from '../../composables/use-step-announcer'
import WorktreeDetails from '../sessions/WorktreeDetails.vue'
import WorktreeEnded from '../sessions/WorktreeEnded.vue'

const props = defineProps<{
  /** Der Worktree, wie Git ihn nennt; `null` der Hauptordner. */
  path: string | null
  environmentPath: string
  /** Die Übersicht ist verborgen (Vollbild, Seite): Dann liest sie nicht und sagt nichts an. */
  hidden: boolean
  /** Die beendeten Sessions im Worktree. */
  ended: Session[]
}>()
const emit = defineEmits<{ open: [session: Session] }>()

useStepAnnouncer(
  () => ({ path: props.path }),
  () => props.hidden
)
</script>

<template>
  <WorktreeDetails :path="path" :environment-path="environmentPath" :hidden="hidden" />
  <WorktreeEnded :sessions="ended" @open="emit('open', $event)" />
</template>
