<script setup lang="ts">
/**
 * Eine Zeile unter „Hängengeblieben“ im Reiter „Tickets“ (always-on-agents/08,
 * Q33, Q36, Q78, Q82): Ergebnis als Punkt und Wort, nach einem Fehlstart seine
 * Ursache als Wort aus dem Katalog und darunter die Befehle oder Dateien, die
 * sie betrifft, Zeit, Worktree, aufklappbare Ausgabe
 * und „Erneut starten“ („Startet …“); daneben, warum der letzte Versuch nichts
 * startete. Welche Ausgaben offen sind, hält der Reiter.
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { resultTone, type StuckRow } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { useAutopilotStore } from '../../stores/autopilot'
import { formatTime, formatWhen } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

const props = defineProps<{ row: StuckRow; expanded: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

const autopilot = useAutopilotStore()
const t = useMessages()

const path = computed(() => props.row.label.path)
const outputId = computed(() => `autopilot-output-${path.value.replace(/[^\w-]/g, '-')}`)
const retrying = computed(() => autopilot.isRetrying(path.value))
/** Die Ausgabe, wenn sie aufgeklappt ist. */
const shownOutput = computed(() => (props.expanded ? props.row.output : undefined))
/** Warum das letzte „Erneut starten“ nichts startete, als Wort. */
const refusal = computed(() => {
  const word = autopilot.refusalOf(path.value)
  return word && t.value.autopilot.tickets.refused[word]
})
</script>

<template>
  <AutopilotTicketRow :label="row.label" stacked>
    <span class="status" :class="resultTone(row.result)"
      ><span class="status-dot" aria-hidden="true"></span
      ><span class="status-word">{{ t.status.autopilotRun[row.result] }}</span></span
    >
    <span v-if="row.cause" class="cause">{{ row.cause }}</span>
    <time v-if="row.at !== undefined" :datetime="new Date(row.at).toISOString()" :title="formatTime(row.at)">{{
      formatWhen(row.at)
    }}</time>
    <span v-if="row.worktree" class="worktree"
      ><AppIcon name="branch" /><span class="worktree-name">{{ worktreeName(row.worktree) }}</span></span
    >
    <span class="push">
      <span v-if="refusal" class="refused">{{ refusal }}</span>
      <button
        v-if="row.output"
        type="button"
        class="button quiet output-toggle small"
        :aria-expanded="expanded"
        :aria-controls="outputId"
        @click="emit('toggle')"
      >
        {{ t.autopilot.tickets.output }}<AppIcon name="right" />
      </button>
      <button type="button" class="button retry small" :disabled="retrying" @click="autopilot.retry(path)">
        {{ retrying ? t.autopilot.tickets.retrying : t.autopilot.tickets.retry }}
      </button>
    </span>
    <template v-if="row.affected || shownOutput" #after>
      <ul v-if="row.affected" class="affected">
        <li v-for="(item, at) in row.affected" :key="at">{{ item }}</li>
      </ul>
      <pre v-if="shownOutput" :id="outputId" class="output output-block">{{ shownOutput }}</pre>
    </template>
  </AutopilotTicketRow>
</template>

<style scoped>
/* Ausgabe eines gescheiterten Schritts: `.output-block` (styles/components.css), wie im Aufbau (StartSteps.vue). */
.output {
  box-sizing: border-box;
  margin: 0 8px 6px;
  max-height: 160px;
  background: var(--base);
  line-height: 1.45;
}

/* Befehle oder Dateien der Ursache (Q82): Mono, eine je Zeile, unter der Zeile. */
.affected {
  margin: 0 8px 6px;
  padding: 0;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  list-style: none;
}

.affected li {
  overflow-wrap: anywhere;
}

.output-toggle .ui-icon {
  width: 12px;
  height: 12px;
  margin: 0 0 0 3px;
  transform: rotate(90deg);
  transition: transform 0.12s ease-out;
}

.output-toggle[aria-expanded='true'] .ui-icon {
  transform: rotate(-90deg);
}

.push {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-inline-start: auto;
}

@media (prefers-reduced-motion: reduce) {
  .output-toggle .ui-icon {
    transition: none;
  }
}
</style>
