<script setup lang="ts">
import type { ReviewLine } from '../../git-bar/review-files'
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

/** `sides`: welche Spalten der Nummern stehen; ohne alle beide. */
const props = defineProps<{ line: ReviewLine; sides?: readonly ('old' | 'new')[] | undefined }>()
const t = useMessages()
const columns = computed(() => props.sides ?? (['old', 'new'] as const))
function lineLabel(side: 'old' | 'new', number: number | null) {
  return number === null ? undefined : t.value.gitBar.review[side](number)
}
</script>
<template>
  <td v-for="side in columns" :key="side" class="number" :aria-label="lineLabel(side, line[side])">{{ line[side] }}</td>
</template>
