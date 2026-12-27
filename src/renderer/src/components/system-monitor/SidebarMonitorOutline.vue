<script setup lang="ts">
/**
 * Die Abschnitte der Seite „Systemmonitor“ in der Seitenleiste (systemmonitor/04), wie die Gliederung der
 * Einstellungen: Minimap, Terminals, Nicht von Minimap. Ein Eintrag öffnet die Seite, wenn sie nicht steht, und
 * rollt zu seinem Abschnitt. Keine Werte hier: Gemessen wird nur, solange die Seite sichtbar ist (Q28).
 */
import { computed, nextTick, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useViewStore } from '../../stores/view'
import SidebarPlaceList from '../frame/SidebarPlaceList.vue'

const t = useMessages()
const view = useViewStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')

const rows = computed(() => {
  const words = t.value.systemMonitor
  return [
    { key: 'app', title: words.appTitle },
    { key: 'terminals', title: words.terminals.title },
    { key: 'outside', title: words.claudeCode.title }
  ]
})

async function open(key: string): Promise<void> {
  if (view.page !== 'monitor' && !(await actions.openPage('monitor'))) return
  await nextTick()
  document.getElementById(`system-monitor-${key}`)?.scrollIntoView({ block: 'start' })
}

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <SidebarPlaceList ref="list" :rows="rows" :label="t.systemMonitor.outline" empty="" @open="open" />
</template>
