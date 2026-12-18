<script setup lang="ts">
import type { ReviewLine } from '../../git-bar/review-files'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ line: ReviewLine }>()
const t = useMessages()
const sides = ['old', 'new'] as const
function lineLabel(side: 'old' | 'new', number: number | null) {
  return number === null ? undefined : t.value.gitBar.review[side](number)
}
</script>
<template>
  <td v-for="side in sides" :key="side" class="number" :aria-label="lineLabel(side, line[side])">{{ line[side] }}</td>
</template>
