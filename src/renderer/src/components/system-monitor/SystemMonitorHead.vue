<script setup lang="ts">
/** Der Kopf der Tabellen auf der Seite „Systemmonitor“: dieselben sechs Spalten für Minimap, Terminals und Claude Code. */
import { useMessages } from '../../composables/use-i18n'

const t = useMessages()
</script>

<template>
  <thead>
    <tr>
      <th scope="col">{{ t.systemMonitor.columns.process }}</th>
      <th scope="col">{{ t.systemMonitor.columns.kind }}</th>
      <th scope="col" class="number">{{ t.systemMonitor.columns.pid }}</th>
      <th scope="col" class="number">{{ t.systemMonitor.columns.cpu }}</th>
      <th scope="col" class="number">{{ t.systemMonitor.columns.memory }}</th>
      <th scope="col">{{ t.systemMonitor.columns.history }}</th>
    </tr>
  </thead>
</template>

<style scoped src="./system-monitor.css"></style>
