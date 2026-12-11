<script setup lang="ts">
/**
 * Die Hinweise eines Tickets auf Karte und Zeile (`hintsOf`), dazu „im
 * Worktree <Name>“, wenn seine Fassung aus einem Worktree stammt
 * (worktree-management/12). Ohne eigenen Rahmen: Karte und Zeile legen sie in ihren.
 */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import BoardHint from './BoardHint.vue'
import BoardWorktreeHint from './BoardWorktreeHint.vue'
import { hintsOf } from '../../workflow/board-view'

const props = defineProps<{ ticket: Ticket }>()
const t = useMessages()
const hints = computed(() => hintsOf(props.ticket, t.value.workflow.board))
</script>

<template>
  <BoardHint v-for="hint in hints" :key="hint.key" :hint="hint" />
  <BoardWorktreeHint v-if="ticket.worktree" :worktree="ticket.worktree" />
</template>
