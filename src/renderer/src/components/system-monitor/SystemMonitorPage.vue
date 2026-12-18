<script setup lang="ts">
/**
 * Die Seite „Systemmonitor“ (systemmonitor/01, Spec Q24–Q28): die Prozesse von
 * Electron mit Art, CPU, Speicher und einer Linie der letzten 60 s, darunter
 * die Terminals je Ordner (systemmonitor/02), zuletzt die Zeile „Claude Code“
 * als Schätzung, nicht von Minimap (systemmonitor/03), oben die Summe. Nur zum Ansehen,
 * keine Aktion an einem Prozess; „Zeigen“ springt zum Terminal (Q25). Alles als Wort,
 * keine Farbe für eine Bewertung (Q27). Gemessen wird nur, solange die Seite
 * sichtbar ist (`use-system-monitor.ts`).
 *
 * Tastatur: „Raster“, dann die Tabelle als Fläche, die mit den Pfeiltasten rollt.
 */
import { computed } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { useSystemMonitor } from '../../composables/use-system-monitor'
import { monitorRows, totalText } from '../../system-monitor/monitor-rows'
import { terminalRows } from '../../system-monitor/terminal-rows'
import { claudeCodeRow } from '../../system-monitor/claude-code-row'
import SystemMonitorHead from './SystemMonitorHead.vue'
import SystemMonitorProcess from './SystemMonitorProcess.vue'
import SystemMonitorTerminals from './SystemMonitorTerminals.vue'
import SystemMonitorOutside from './SystemMonitorOutside.vue'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

const props = withDefaults(defineProps<{ hidden?: boolean }>(), { hidden: false })
defineEmits<{ back: [] }>()

/** Die Fläche der Linie je Zeile, in Einheiten des `viewBox`. */
const LINE = { width: 60, height: 16 }

const t = useMessages()
const { snapshot, history } = useSystemMonitor(() => props.hidden)
// `t` im computed: Ein Wechsel der Sprache schreibt die Werte neu.
const total = computed(() => (t.value && snapshot.value ? totalText(snapshot.value) : ''))
const rows = computed(() => (t.value && snapshot.value ? monitorRows(snapshot.value, history.value) : []))
const terminals = computed(() => (t.value && snapshot.value ? terminalRows(snapshot.value, history.value) : []))
const claudeCode = computed(() =>
  t.value && snapshot.value ? claudeCodeRow(snapshot.value, history.value) : undefined
)
</script>

<template>
  <section class="page has-back system-monitor" aria-labelledby="system-monitor-title">
    <header>
      <button
        type="button"
        class="button quiet back back-link"
        :title="shortcut.titled(t.sessionDialogs.lists.backToGrid, 'go-backToGrid')"
        @click="$emit('back')"
      >
        <AppIcon name="back" /> {{ t.sessionDialogs.lists.grid }}
      </button>
      <h1 id="system-monitor-title" class="page-title">{{ t.systemMonitor.title }}</h1>
      <p class="intro">{{ t.systemMonitor.intro }}</p>
      <p v-if="snapshot" class="total">{{ total }}</p>
    </header>
    <!-- Eine Fläche im Tabulator, damit die Tabelle auch ohne Maus rollt. -->
    <div class="body" tabindex="0" role="region" :aria-label="t.systemMonitor.region">
      <LoadingNotice v-if="!snapshot" :label="t.systemMonitor.waiting" />
      <table v-else class="monitor-table">
        <caption class="visually-hidden">
          {{ t.systemMonitor.caption }}
        </caption>
        <SystemMonitorHead />
        <tbody>
          <SystemMonitorProcess v-for="row in rows" :key="row.pid" :row="row" :line="LINE" />
        </tbody>
      </table>
      <SystemMonitorTerminals v-if="snapshot" :groups="terminals" :line="LINE" />
      <SystemMonitorOutside v-if="claudeCode" :row="claudeCode" :line="LINE" />
    </div>
  </section>
</template>

<style scoped src="./system-monitor.css"></style>
