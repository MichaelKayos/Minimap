<script setup lang="ts">
/**
 * „im Worktree <Name>“ an einem Ticket, dessen Fassung aus einem Worktree stammt (worktree-management/12, 23):
 * Beitrag der Kern-Erweiterung Worktrees zu den Hinweisen an einem Ticket (`ticketHints`, erweiterungen/08) in der
 * Zeile des Boards, in den Details und über der Kopie eines Tickets. Der Kern gibt nur `TicketRef`
 * (erweiterungen/26); den Worktree liest der Hinweis selbst aus der Wurzel der gezeigten Fassung: Ist sie nicht der
 * Ordner des Fensters (oder kennt das Fenster keinen), ist sie ein Worktree. Sonst nichts.
 */
import { computed } from 'vue'
import { pathPlatformFor, sameFolder } from '../../../../shared/path-containment'
import { shownRoot, type TicketRef } from '../../../../shared/workflow/ticket-ref'
import { api } from '../../app/api'
import { useEnvironmentStore } from '../../stores/environment'
import BoardWorktreeHint from '../workflow/BoardWorktreeHint.vue'

const props = defineProps<{ ticket: TicketRef }>()
const environment = useEnvironmentStore()
const worktree = computed(() => {
  const root = shownRoot(props.ticket)
  const folder = environment.environment?.path
  if (!root || root === folder) return undefined
  if (folder !== undefined && sameFolder(root, folder, pathPlatformFor(api.host.id))) return undefined
  return root
})
</script>

<template>
  <BoardWorktreeHint v-if="worktree" :worktree="worktree" />
</template>
