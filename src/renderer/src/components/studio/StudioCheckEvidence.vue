<script setup lang="ts">
/**
 * Die Belege aus dem Prüftab an einer Rückmeldung (design-studio/20, N4): je Beleg
 * der Befund, bestanden oder nicht als Wort, Herkunft, Zeit und Viewport.
 */
import { computed } from 'vue'
import type { CheckEvidence } from '../../../../shared/studio/check-tab'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ checks: readonly CheckEvidence[] }>()
const t = useMessages()

const proof = computed(() => t.value.studio.check.evidence)

function findingOf({ finding }: CheckEvidence): string {
  if (finding.kind === 'visible') return proof.value.visible(finding.name)
  if (finding.kind === 'route') return proof.value.route(finding.route)
  return proof.value.capture
}

/** Die Zeit des Belegs als Uhrzeit des Systems. */
const timeOf = (at: string): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <ul class="evidence" :aria-label="proof.heading" data-check-evidence>
    <li v-for="(evidence, index) in checks" :key="index">
      <span>{{ findingOf(evidence) }}</span>
      <span class="word">{{ evidence.passed ? proof.passed : proof.failed }}</span>
      <span class="mono">{{ evidence.origin }}</span>
      <span>{{ timeOf(evidence.at) }}</span>
      <span>{{ proof.viewport(evidence.viewport.width, evidence.viewport.height) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.evidence {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-s);
  list-style: none;
}

.evidence li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}

.evidence .word {
  color: var(--text);
  font-weight: 600;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>
