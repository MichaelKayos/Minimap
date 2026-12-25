<script setup lang="ts">
/** Was an einer lesbaren Release-Datei nicht taugt, als Wort mit den Feldern; ohne Problem nichts. */
import type { ReleaseProblem } from '../../../../../shared/releases/model'
import { problemText } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'

defineProps<{ problems: readonly ReleaseProblem[] }>()
</script>

<template>
  <p v-if="problems.length" class="release-problems"><AppIcon name="warning" />{{ problemText(problems) }}</p>
</template>

<style scoped>
.release-problems {
  display: flex;
  align-items: baseline;
  gap: 5px;
  margin: 0;
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.ui-icon {
  flex: none;
  width: 12px;
  height: 12px;
  color: var(--muted);
}
</style>
