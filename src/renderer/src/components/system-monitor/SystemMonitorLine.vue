<script setup lang="ts">
/**
 * Die Linie der CPU der letzten 60 s in einer Zeile des Systemmonitors. Für
 * Screenreader steht `label` statt der Linie da.
 */
import { HISTORY_MS, sparkline, type HistorySample } from '../../system-monitor/monitor-rows'

defineProps<{ samples: readonly HistorySample[]; label: string; line: { width: number; height: number } }>()
</script>

<template>
  <svg role="img" :aria-label="label" :viewBox="`0 0 ${line.width} ${line.height}`" preserveAspectRatio="none">
    <polyline :points="sparkline(samples, HISTORY_MS, line)" />
  </svg>
</template>

<style scoped src="./system-monitor.css"></style>
