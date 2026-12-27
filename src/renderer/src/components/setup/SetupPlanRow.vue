<script setup lang="ts">
import type { SetupPlanItem } from '../../../../shared/setup/model'
import { useMessages } from '../../composables/use-i18n'
import { splitPath, type SetupRow } from '../../setup/plan-groups'

/**
 * Eine Zeile in `SetupPlanList`: ein Pfad und was damit geschieht, oder ein
 * Ordner mit mehreren neuen Namen. Aussehen: `.plan` in `SetupPlanList.vue`.
 */
defineProps<{ row: SetupRow }>()
const t = useMessages()

const rowKey = (item: SetupPlanItem): string => `${item.kind}:${item.path}`
</script>

<template>
  <li v-if="row.kind === 'item'" :class="`action-${row.item.action}`">
    <code
      ><span class="dir">{{ splitPath(row.item).folder }}</span
      ><span class="name">{{ splitPath(row.item).name }}</span></code
    >
    <span v-if="row.agent" class="agent">{{ t.setup.dialog.skillAgent[row.agent] }}</span>
    <!-- „wird angelegt“ sagt schon die Zahl im Kopf; für Screenreader steht es trotzdem an jeder Zeile. -->
    <span class="action" :class="{ 'visually-hidden': row.item.action === 'create' }">{{
      t.setup.dialog.action(row.item.action)
    }}</span>
  </li>
  <!-- Mehrere neue Dateien eines Ordners: der Ordner einmal, die Namen dahinter. -->
  <li v-else class="action-create folder-row">
    <code class="dir">{{ row.folder }}</code>
    <ul class="names">
      <li v-for="item in row.items" :key="rowKey(item)">
        <code class="name">{{ splitPath(item).name }}</code
        ><span class="visually-hidden">{{ t.setup.dialog.action(item.action) }}</span>
      </li>
    </ul>
  </li>
</template>
