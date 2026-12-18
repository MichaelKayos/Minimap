<script setup lang="ts">
/**
 * Die Hinweise eines Tickets auf Karte und Zeile (`hintsOf`), dazu die der Erweiterungen (`ticketHints`,
 * erweiterungen/08; die Worktrees: „im Worktree <Name>“, worktree-management/12). Ohne eigenen Rahmen: Karte und
 * Zeile legen sie in ihren.
 */
import { computed } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import BoardHint from './BoardHint.vue'
import { hintsOf } from '../../workflow/board-view'

const props = defineProps<{ ticket: Ticket }>()
const t = useMessages()
const slots = usePluginSlotsStore()
const hints = computed(() => hintsOf(props.ticket, t.value.workflow.board))
</script>

<template>
  <BoardHint v-for="hint in hints" :key="hint.key" :hint="hint" />
  <component :is="hint" v-for="(hint, index) in slots.ticketHints" :key="`plugin-hint-${index}`" :ticket="ticket" />
</template>
