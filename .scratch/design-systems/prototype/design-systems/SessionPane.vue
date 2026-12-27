<script setup lang="ts">
/**
 * Rechte Seitenleiste (Q9, D9): die Session des aktiven Tabs mit Statuswort; das Terminal ist simuliert und zeigt,
 * was Minimap tippt (Q10): den Verweis auf die Auftragsdatei. Ohne Session „Keine Session“ und „Neue Session …“.
 */
import { computed } from 'vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { useModel } from './model'

const { model } = useModel()
const app = useMessages()
const s = model.state
const system = computed(() => model.system(s.active))
const prototype = computed(() => model.prototype(s.active))
const target = computed(() => system.value ?? prototype.value)
const session = computed(() => target.value?.session)
const lines = computed(() => {
  if (system.value)
    return [
      `> Bearbeite den Auftrag .minimap/studio/handoffs/ho-01jfx7r2kd.md`,
      `● Lese ${system.value.linkedFile ?? system.value.folder + '/DESIGN.md'}`,
      '● Badge „Überfällig“: danger auf #c23934, Kontrast 5,1 : 1',
      '● preview.html: Badge-Zustände ergänzt',
      '● Ergebnis unter ## Ergebnis eingetragen'
    ]
  const p = prototype.value
  if (!p) return []
  const linked = model.system(p.designSystem)
  if (!linked || (p.relation !== 'current' && p.delivery !== 'sent')) return ['● Bereit']
  return [
    `> Bearbeite den Auftrag .minimap/studio/handoffs/ho-${p.id}.md`,
    `● Designsystem: ${linked.linkedFile ?? linked.folder + '/DESIGN.md'}, verbindlich`,
    '● Leitlinie „Tabellen dicht, Beträge rechtsbündig“ übernommen'
  ]
})
</script>

<template>
  <div class="session-pane">
    <header class="pane-head" :class="statusClass(session?.status)">
      <span v-if="session" class="status-dot" aria-hidden="true"></span>
      <strong class="title">{{ session?.title ?? app.studio.sidebar.noSession }}</strong>
      <span v-if="session" class="status-word">{{ sessionStatusWord(session.status) }}</span>
    </header>
    <div v-if="session" class="terminal" aria-hidden="true">
      <p v-for="(line, i) in lines" :key="i">{{ line }}</p>
    </div>
    <div v-else class="none">
      <button type="button" class="button" @click="target && model.startSession(target)">{{ app.studio.menu.newSession }}</button>
    </div>
  </div>
</template>

<style scoped>
.session-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.pane-head {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 40px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
}

.title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-word {
  flex: none;
  color: var(--muted);
  font-size: var(--text-s);
}

.terminal {
  flex: 1;
  padding: 10px 12px;
  overflow: auto;
  font-family: var(--mono);
  font-size: var(--text-s);
  background: var(--inset);
}

.terminal p {
  margin: 0 0 6px;
  overflow-wrap: anywhere;
}

.none {
  display: grid;
  flex: 1;
  place-items: center;
}
</style>
