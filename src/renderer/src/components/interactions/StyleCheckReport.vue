<script setup lang="ts">
/**
 * Das Ergebnis der lokalen Prüfung einer Probe (agent-driven-interactions/48): Kontrast je gemessenem Farbpaar mit
 * Grenze, Überlauf mit Breite und Zahl der gemessenen Elemente, dazu Umfang und Grenzen als knappe Felder. Status
 * als Wort, nicht nur als Farbe.
 */
import { computed } from 'vue'
import { CONTRAST_MIN } from '../../../../shared/interactions/quick/style-rules'
import { useMessages } from '../../composables/use-i18n'
import type { StyleCheck } from '../../interactions/style-checks'

const props = defineProps<{ check: StyleCheck }>()

const t = useMessages()
const words = computed(() => t.value.interactions.styleChecks)
// Ohne gemessenes Element (keine Breite, etwa verborgen) gibt es kein Ergebnis, auch kein „Kein Überlauf“.
const overflow = computed(() =>
  props.check.overflow.checked === 0
    ? words.value.notMeasured
    : props.check.overflow.overflowing === 0
      ? words.value.noOverflow
      : words.value.overflowing(props.check.overflow.overflowing)
)
</script>

<template>
  <dl class="style-check" data-test="style-check">
    <div v-for="row in check.contrast" :key="row.pair" class="row" :data-test="`style-contrast-${row.pair}`">
      <dt>{{ words.contrast }} · {{ words.pairs[row.pair] }}</dt>
      <dd>
        {{ words.ratio(row.ratio) }} ·
        <span :class="{ fails: !row.passes }">
          {{ row.passes ? words.passes(CONTRAST_MIN) : words.fails(CONTRAST_MIN) }}
        </span>
      </dd>
    </div>
    <div class="row" data-test="style-overflow">
      <dt>{{ words.overflow }}</dt>
      <dd>
        {{ words.measured(check.overflow.width, check.overflow.checked) }} ·
        <span :class="{ fails: check.overflow.overflowing > 0 }">{{ overflow }}</span>
      </dd>
    </div>
    <div class="row" data-test="style-check-scope">
      <dt>{{ words.scope }}</dt>
      <dd>{{ words.scopeValue(words.states[check.state], words.widths[check.width]) }}</dd>
    </div>
    <div class="row" data-test="style-check-limits">
      <dt>{{ words.limits }}</dt>
      <dd>{{ words.limitsValue }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.style-check {
  display: grid;
  gap: 4px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-s);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  min-width: 0;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.fails {
  color: var(--red);
  font-weight: 600;
}
</style>
