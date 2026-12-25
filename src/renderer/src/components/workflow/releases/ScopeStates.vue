<script setup lang="ts">
/** „1 braucht dich“, „2 laufen“ und „1 blockiert“ unter dem Fortschritt (UC4); ohne alle drei nichts. */
import { useMessages } from '../../../composables/use-i18n'
import type { ScopeStates } from '../../../workflow/releases-view'
import EpicChips from '../EpicChips.vue'
import RiskWord from './RiskWord.vue'

defineProps<{ states: ScopeStates }>()

const t = useMessages()
</script>

<template>
  <p v-if="states.needsYou || states.running || states.blocked" class="states">
    <EpicChips :attention="states" />
    <RiskWord
      v-if="states.blocked"
      class="blocked"
      :risk="{ icon: 'lock', word: t.workflow.releases.risks.blocked(states.blocked) }"
    />
  </p>
</template>

<style scoped>
.states {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 0;
}

.blocked {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
