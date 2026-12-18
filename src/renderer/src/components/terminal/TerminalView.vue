<script setup lang="ts">
/**
 * Die Fläche eines Terminals (terminal/79, ADR 0026 Q41), für jede Art: Hier
 * zeichnet xterm, den der Kern `useTerminalView` aufbaut. Die Hüllen je Art
 * (`TerminalPane`, `ShellTerminal`, `StartTerminal`) legen sie in ihre Ansicht
 * und geben ihr Klasse und Aussehen; ihr scoped CSS gilt für dieses Element.
 */
import type { TerminalViewModel } from '../../composables/use-terminal-view'

defineProps<{ view: TerminalViewModel }>()
</script>

<template>
  <div :ref="view.place"></div>
</template>
