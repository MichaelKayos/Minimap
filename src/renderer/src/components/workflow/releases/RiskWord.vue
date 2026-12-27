<script setup lang="ts">
/** Ein Risiko eines Releases als Wort mit Symbol, ohne Statusfarbe: Bernstein heißt nur „braucht dich“ (`DESIGN.md`). */
import type { ReleaseRisk } from '../../../workflow/release-risks'
import AppIcon from '../../ui/AppIcon.vue'

defineProps<{ risk: Pick<ReleaseRisk, 'icon' | 'word'> }>()
</script>

<template>
  <span class="risk-word"><AppIcon :name="risk.icon" />{{ risk.word }}</span>
</template>

<style scoped>
.risk-word {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
}

.ui-icon {
  flex: none;
  width: 13px;
  height: 13px;
  color: var(--muted);
}
</style>
