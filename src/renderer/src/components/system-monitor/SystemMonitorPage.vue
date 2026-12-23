<script setup lang="ts">
/**
 * Die Seite „Systemmonitor“ (systemmonitor/01, Spec Q24–Q28): die Prozesse von
 * Electron mit Art, CPU, Speicher und einer Linie der letzten 60 s, darunter
 * die Terminals je Ordner (systemmonitor/02), zuletzt die Zeile „Claude Code“
 * als Schätzung, nicht von Minimap (systemmonitor/03), oben die Ressourcen: Arbeitsspeicher
 * des Rechners und was Minimap belegt (systemmonitor/04). Nur zum Ansehen,
 * keine Aktion an einem Prozess; „Zeigen“ springt zum Terminal (Q25). Alles als Wort,
 * keine Farbe für eine Bewertung (Q27). Gemessen wird nur, solange die Seite
 * sichtbar ist (`use-system-monitor.ts`).
 *
 * Die Seite ist die Übersicht ihres Ribbon-Bereichs (systemmonitor/04), darum ohne Weg
 * zurück zum Raster; die Seitenleiste zeigt ihre Abschnitte (`SidebarMonitorOutline.vue`).
 *
 * Tastatur: die Tabelle als Fläche, die mit den Pfeiltasten rollt.
 */
import { computed, defineAsyncComponent } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSystemMonitor } from '../../composables/use-system-monitor'
import { monitorRows, resourceRows } from '../../system-monitor/monitor-rows'
import { terminalRows } from '../../system-monitor/terminal-rows'
import { claudeCodeRow } from '../../system-monitor/claude-code-row'
import SystemMonitorTrace from './SystemMonitorTrace.vue'
import SystemMonitorHead from './SystemMonitorHead.vue'
import SystemMonitorProcess from './SystemMonitorProcess.vue'
import SystemMonitorTerminals from './SystemMonitorTerminals.vue'
import SystemMonitorOutside from './SystemMonitorOutside.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'

const props = withDefaults(defineProps<{ hidden?: boolean }>(), { hidden: false })

/** Die Fläche der Linie je Zeile, in Einheiten des `viewBox`. */
const LINE = { width: 60, height: 16 }

const t = useMessages()
// Die Überschrift erhält sofort den Fokus. Erst der erste Stand benötigt den Verlauf.
const ExtensionMeasurements = defineAsyncComponent(() => import('./ExtensionMeasurements.vue'))
const SystemMonitorHistory = defineAsyncComponent(() => import('./SystemMonitorHistory.vue'))
const { snapshot, history, traces } = useSystemMonitor(() => props.hidden)
// `t` im computed: Ein Wechsel der Sprache schreibt die Werte neu.
const resources = computed(() => (t.value && snapshot.value ? resourceRows(snapshot.value) : []))
const rows = computed(() => (t.value && snapshot.value ? monitorRows(snapshot.value, history.value) : []))
const terminals = computed(() => (t.value && snapshot.value ? terminalRows(snapshot.value, history.value) : []))
const claudeCode = computed(() =>
  t.value && snapshot.value ? claudeCodeRow(snapshot.value, history.value) : undefined
)
</script>

<template>
  <section class="page system-monitor" aria-labelledby="system-monitor-title">
    <header>
      <h1 id="system-monitor-title" class="page-title">{{ t.systemMonitor.title }}</h1>
      <p class="intro">{{ t.systemMonitor.intro }}</p>
      <dl v-if="snapshot" class="resources" :aria-label="t.systemMonitor.resources.title">
        <div v-for="row in resources" :key="row.key" class="resource" :data-resource="row.key">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
    </header>
    <!-- Eine Fläche im Tabulator, damit die Tabelle auch ohne Maus rollt. -->
    <div class="body" tabindex="0" role="region" :aria-label="t.systemMonitor.region">
      <LoadingNotice v-if="!snapshot" :label="t.systemMonitor.waiting" />
      <template v-else>
        <h2 id="system-monitor-app" class="section-title first">{{ t.systemMonitor.appTitle }}</h2>
        <table class="monitor-table" aria-labelledby="system-monitor-app">
          <caption class="visually-hidden">
            {{ t.systemMonitor.caption }}
          </caption>
          <SystemMonitorHead />
          <tbody>
            <SystemMonitorProcess v-for="row in rows" :key="row.pid" :row="row" :line="LINE" />
          </tbody>
        </table>
        <SystemMonitorTerminals :groups="terminals" :line="LINE" />
      </template>
      <SystemMonitorOutside v-if="claudeCode" :row="claudeCode" :line="LINE" />
      <SystemMonitorTrace v-if="snapshot?.observations?.length" :observations="snapshot.observations" />
      <ExtensionMeasurements v-if="snapshot?.extensionSamples?.length" :samples="snapshot.extensionSamples" />
      <SystemMonitorHistory v-if="snapshot" :history="traces" />
    </div>
  </section>
</template>

<style scoped src="./system-monitor.css"></style>
