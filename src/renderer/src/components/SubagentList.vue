<script setup lang="ts">
import type { Subagent } from '../../../shared/session'
import { useMessages } from '../i18n'
import { subagentLabel } from '../status'

/**
 * Die Subagents einer Session mit Name und Subagent-Status: in der Kachel als
 * Liste, im Vollbild als Zeile. Beides ist begrenzt hoch und scrollt, damit
 * viele Subagents dem Terminal keinen Platz nehmen.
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
      <bdi class="name" :title="subagent.name">{{ subagent.name }}</bdi>
      <span class="state" :class="`subagent-${subagent.status}`" :title="t.environment.subagents.status">
        {{ subagentLabel(subagent.status) }}
      </span>
    </li>
  </ul>
  <p v-else class="subagents" :class="{ row }">{{ subagents ? t.environment.subagents.none : '–' }}</p>
</template>

<style scoped>
.subagents {
  margin: 0;
  color: var(--muted);
  font-size: 11.5px;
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

/* Im Vollbild: immer genau eine Zeile. Davon hängt die Größe aller Terminals ab. */
.subagents.row {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 18px;
  box-sizing: border-box;
  height: var(--subagent-row-height);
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
</style>
