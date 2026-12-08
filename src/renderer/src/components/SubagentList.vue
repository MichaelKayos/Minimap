<script setup lang="ts">
import { computed } from 'vue'
import type { Subagent } from '../../../shared/session'
import { useMessages } from '../i18n'
import { subagentCount, subagentTooltip } from '../session-facts'
import { subagentLabel, subagentName } from '../status'

/**
 * Die Subagents einer Session mit Name und Subagent-Status: in der Kachel als
 * Liste, in der Leseansicht als Zeile. Beides ist begrenzt hoch und scrollt.
 * Im Vollbild stehen sie in der Kopfzeile (Feinschliff 10).
 */
const props = defineProps<{
  /** Fehlt, wenn sich nichts über sie sagen lässt. */
  subagents?: Subagent[] | undefined
  row?: boolean
  /** Eine feste Zeile („3 Subagents · 1 läuft“) statt der Liste; die Namen stehen im Tooltip. Die Kachel bleibt so gleich hoch. */
  compact?: boolean
}>()
const t = useMessages()

/** „3 Subagents · 1 läuft“, ohne laufende „· fertig“, wenn alle fertig sind. */
const summary = computed(() => {
  const all = props.subagents ?? []
  const running = all.filter((subagent) => subagent.status === 'running').length
  const state = running
    ? `${running} ${subagentLabel('running')}`
    : all.every((subagent) => subagent.status === 'finished') ? subagentLabel('finished') : ''
  return [subagentCount(all), state].filter(Boolean).join(' · ')
})
</script>

<template>
  <p
    v-if="compact && subagents?.length"
    class="subagents compact"
    :title="subagentTooltip(subagents)"
  >{{ summary }}</p>
  <ul v-else-if="subagents?.length" class="subagents" :class="{ row }" :aria-label="t.environment.subagents.label">
    <li v-for="subagent in subagents" :key="subagent.id">
      <!-- Der Name stammt vom Model: nur als Text. -->
      <bdi class="name" :title="subagentName(subagent)">{{ subagentName(subagent) }}</bdi>
      <span class="state" :class="`subagent-${subagent.status}`" :title="t.environment.subagents.status">
        {{ subagentLabel(subagent.status) }}
      </span>
    </li>
  </ul>
  <!-- Ohne Subagents nichts, weder „–“ noch „keine Subagents“: Auf vielen Kacheln wäre das nur Rauschen (L3, L4, sessions/40). -->
</template>

<style scoped>
.subagents {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 16px;
  list-style: none;
}

/* In der Kachel eine Zeile, die sich kürzt: Die Kachel wächst nicht mit der Zahl der Subagents. */
.subagents.compact {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* In der Kachel: eingerückt, dreieinhalb Zeilen. Die angeschnittene zeigt, dass mehr folgt. */
ul.subagents:not(.row) {
  flex-shrink: 0;
  max-height: 56px;
  padding: 0 0 0 10px;
  overflow: hidden auto;
}

li {
  display: flex;
  gap: 6px;
  min-width: 0;
}

.name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.state {
  flex-shrink: 0;
}

/* In der Leseansicht: eine Zeile, nur wenn es Subagents gibt. */
.subagents.row {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 18px;
  box-sizing: border-box;
  height: 28px;
  padding: 0 12px;
  overflow: auto hidden;
  white-space: nowrap;
  background: var(--base);
  border-bottom: 1px solid var(--line);
  scrollbar-width: thin;
}

.row li {
  flex-shrink: 0;
}

/* Ein Punkt vor dem Zustand trennt die Einträge, in der Kachel wie in der Zeile (app-rahmen/21, F7). */
.state::before {
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-inline-end: 4px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.row .name {
  max-width: 40ch;
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .state::before {
    border: 1px solid CanvasText;
  }
}
</style>
