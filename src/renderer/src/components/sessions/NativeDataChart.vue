<script setup lang="ts">
import { computed } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { dataCellText, type ChartBar } from '../../sessions/native-data-view'

/** Das Balkendiagramm einer Datensicht: dieselben Zeilen wie die Tabelle, je Balken Wert mit Einheit und Status. */
const props = defineProps<{
  title: string
  bars: ChartBar[]
  unit: string | undefined
  selected: string | undefined
  states: Map<string, string>
  /** Ohne Belege (Ticket 44, berechnete Rangfolge): Balken nur zum Lesen, ohne Auswahl und ohne Statuswort. */
  plain?: boolean
}>()
const emit = defineEmits<{ select: [rowId: string] }>()

const messages = useMessages()
const t = computed(() => messages.value.nativeChat.blocks.data)
const values = computed(() =>
  props.bars.map((bar) => {
    const text = dataCellText(bar.value, currentLocale())
    return text === undefined ? t.value.missing : text + (props.unit ? ' ' + props.unit : '')
  })
)
</script>
<template>
  <ul class="compact-list bars" :aria-label="title">
    <li v-for="(bar, index) in bars" :key="bar.rowId">
      <span v-if="plain" class="bar">
        <span class="label">{{ bar.label }}</span
        ><span class="track" aria-hidden="true"><i :style="{ width: bar.share * 100 + '%' }" /></span
        ><span class="value">{{ values[index] }}</span>
      </span>
      <button
        v-else
        class="button quiet small"
        type="button"
        :aria-pressed="bar.rowId === selected"
        @click="emit('select', bar.rowId)"
      >
        <span class="label">{{ bar.label }}</span
        ><span class="track" aria-hidden="true"><i :style="{ width: bar.share * 100 + '%' }" /></span
        ><span class="value">{{ values[index] }}</span><span class="state">{{ states.get(bar.rowId) }}</span>
      </button>
    </li>
  </ul>
</template>
<style scoped>
.bars button,
.bars .bar {
  display: grid;
  grid-template-columns: minmax(6ch, 14ch) 1fr auto auto;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: start;
}
.track {
  height: 8px;
  border-radius: 2px;
  background: var(--line);
}
.track i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--accent);
}
.value {
  font-variant-numeric: tabular-nums;
}
.state {
  color: var(--muted);
  font-size: var(--text-s);
}
@media (forced-colors: active) {
  .track i {
    background: CanvasText;
  }
}
</style>
