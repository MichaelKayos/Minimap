<script setup lang="ts">
/**
 * Ein Zeitraum ohne Tokens (kosten/06): „Keine Tokens in den letzten 7 Tagen“, der letzte aktive
 * Tag und „Alles anzeigen“; im ganzen Zeitraum ohne Knopf.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { formatDay } from '../../costs/format'
import { emptyTitle, type CostRange } from '../../costs/range'

const props = defineProps<{
  range: CostRange
  /** Der letzte Tag mit Tokens (`JJJJ-MM-TT`), wenn es einen gibt. */
  lastActiveDay?: string | undefined
}>()
const emit = defineEmits<{ showAll: [] }>()
const t = useMessages()
const title = computed(() => emptyTitle(props.range))
const lastActive = computed(() =>
  props.lastActiveDay ? t.value.costs.empty.lastActive(formatDay(props.lastActiveDay, 'long')) : ''
)
</script>

<template>
  <div class="cost-empty">
    <p>
      <strong>{{ title }}</strong>
      <span v-if="lastActive">{{ lastActive }}</span>
    </p>
    <button v-if="range !== 'all'" type="button" class="button" @click="emit('showAll')">
      {{ t.costs.actions.showAll }}
    </button>
  </div>
</template>

<style scoped>
.cost-empty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 20px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.cost-empty p {
  margin: 0;
  color: var(--muted);
}

.cost-empty strong {
  display: block;
  margin-bottom: 2px;
  color: var(--text);
  font-weight: 600;
}
</style>
