<script setup lang="ts">
/**
 * „im Worktree <Name>“ an einem Ticket, dessen Fassung aus einem Worktree stammt (worktree-management/12, 23):
 * Beitrag der Kern-Erweiterung Worktrees zu den Hinweisen an einem Ticket (`ticketHints`, erweiterungen/08) in der
 * Zeile des Boards, in den Details und über der Kopie eines Tickets. Ohne Worktree nichts.
 */
import BoardWorktreeHint from '../workflow/BoardWorktreeHint.vue'

defineProps<{ ticket: { worktree?: string | undefined } }>()
</script>

<template>
  <BoardWorktreeHint v-if="ticket.worktree" :worktree="ticket.worktree" />
</template>
