<script setup lang="ts">
/**
 * Das sichtbare xterm-Terminal unter einer laufenden Git-Aktion
 * (git-integration/08, I6): klappt auf, sobald Git nach einer Anmeldung,
 * Passphrase oder einem Host-Schlüssel fragt (`running.open`). Schreibt die
 * gesammelte Ausgabe und leitet Tasten und Größe direkt an `useGitActionsStore`.
 */
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useXterm } from '../../composables/use-xterm'
import { useGitActionsStore } from '../../stores/git-actions'
import { useOverlaysStore } from '../../stores/overlays'

const t = useMessages()
const actions = useGitActionsStore()
const overlays = useOverlaysStore()
const host = useTemplateRef('host')
const { terminal, open, fit } = useXterm(host)
const cleanups: (() => void)[] = []

onMounted(async () => {
  if (!(await open()) || !host.value) return
  fit()
  let written = 0
  const flush = (text: string): void => {
    if (text.length < written) {
      terminal.reset()
      written = 0
    }
    const chunk = text.slice(written)
    if (chunk) {
      terminal.write(chunk)
      written = text.length
    }
  }
  if (actions.running) flush(actions.running.output)
  cleanups.push(
    watch(
      () => actions.running?.output ?? '',
      (next) => flush(next)
    )
  )
  const input = terminal.onData((data) => actions.input(data))
  const resize = terminal.onResize(({ cols, rows }) => actions.resize(cols, rows))
  cleanups.push(
    () => input.dispose(),
    () => resize.dispose()
  )
  actions.resize(terminal.cols, terminal.rows)
  if (!overlays.covered) terminal.focus()
})

onUnmounted(() => {
  for (const cleanup of cleanups) cleanup()
})
</script>

<template>
  <div class="run-term" role="region" :aria-label="t.gitSync.terminalLabel">
    <div ref="host" class="host" />
  </div>
</template>

<style scoped>
.run-term {
  position: relative;
  flex-shrink: 0;
  height: 140px;
  margin: 4px 8px 0 14px;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow: hidden;
}

.host {
  position: absolute;
  inset: 6px 8px;
  overflow: hidden;
}
</style>
