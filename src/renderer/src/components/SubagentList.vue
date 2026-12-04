<script setup lang="ts">
import type { Subagent } from '../../../shared/session'
import { useMessages } from '../i18n'
import { subagentLabel, subagentName } from '../status'

/**
 * Die Subagents einer Session mit Name und Subagent-Status: in der Kachel als
 * Liste, in der Leseansicht als Zeile. Beides ist begrenzt hoch und scrollt.
 * Im Vollbild stehen sie in der Kopfzeile (Feinschliff 10).
 */
defineProps<{
  /** Fehlt, wenn sich nichts über sie sagen lässt. */
  subagents?: Subagent[] | undefined
  row?: boolean
}>()
const t = useMessages()
</script>

<template>
  <ul v-if="subagents?.length" class="subagents" :class="{ row }" :aria-label="t.environment.subagents.label">
    <li v-for="subagent in subagents" :key="subagent.id">
      <!-- Der Name stammt vom Model: nur als Text. -->
      <bdi class="name" :title="subagentName(subagent)">{{ subagentName(subagent) }}</bdi>
      <span class="state" :class="`subagent-${subagent.status}`" :title="t.environment.subagents.status">
        {{ subagentLabel(subagent.status) }}
      </span>
    </li>
  </ul>
  <!-- Ohne Wissen über Subagents nichts, kein „–“ (L3). In der Zeile auch ohne Subagents nichts (L4). -->
  <p v-else-if="subagents && !row" class="subagents">{{ t.environment.subagents.none }}</p>
</template>

<style scoped>
.subagents {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 16px;
  list-style: none;
}

/* In der Kachel: eingerückt, dreieinhalb Zeilen. Die angeschnittene zeigt, dass mehr folgt. */
ul.subagents:not(.row) {
  flex-shrink: 0;
  max-height: 56px;
  padding: 0 0 0 10px;
  overflow: hidden auto;
}

p.subagents:not(.row) {
  flex-shrink: 0;
  padding-left: 10px;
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

.row .state::before {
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
  .row .state::before {
    border: 1px solid CanvasText;
  }
}
</style>
