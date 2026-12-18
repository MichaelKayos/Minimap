<script setup lang="ts">
/**
 * Der Platz der Karte „Neue Session“ im Raster (SessionOverview.vue), dahinter,
 * was neben ihr steht, solange es keine Kacheln gibt: Laden, Fehler, leeres
 * Raster (RasterNotice.vue) oder „keine Treffer“ der Filter.
 */
import RasterNotice from '../frame/RasterNotice.vue'
import NewSessionCard from './NewSessionCard.vue'
import SessionFilterNoMatch from './SessionFilterNoMatch.vue'

defineProps<{
  /** Wo die Session startet (`newSessionWorktreeOf`). */
  worktree: string | undefined
  compact: boolean
  empty: boolean
  /** Die Filter lassen nichts übrig. */
  noMatch: boolean
}>()
const emit = defineEmits<{ cleared: [] }>()
</script>

<template>
  <NewSessionCard :worktree="worktree" :compact="compact" />
  <RasterNotice :empty="empty" />
  <SessionFilterNoMatch v-if="noMatch" class="filter-empty" @cleared="emit('cleared')" />
</template>

<style scoped>
.filter-empty {
  grid-column: 1 / -1;
  align-self: start;
}
</style>
