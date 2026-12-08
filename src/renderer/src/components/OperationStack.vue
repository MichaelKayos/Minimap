<script setup lang="ts">
/**
 * Der Stapel unten rechts (EnvironmentView.vue): Hinweise des Fensters,
 * Sessions, die gerade beendet werden, und das Ergebnis mit „Fortsetzen“.
 * Solange die Maus darauf liegt, bleiben die Hinweise stehen.
 */
import { computed } from 'vue'
import { useMessages } from '../i18n'
import { stopPhaseLabel } from '../status'
import { useStartupStore } from '../stores/startup'
import { useTerminalsStore } from '../stores/terminals'
import AppIcon from './AppIcon.vue'
import LoadingNotice from './LoadingNotice.vue'

const terminals = useTerminalsStore()
/** „Fortsetzen“ nach dem Beenden ist aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
const startup = useStartupStore()
const t = useMessages()

const shown = computed(() => !!terminals.pendingStops.size || !!terminals.stopNotice || !!terminals.notice)
const stopResult = computed(() => (terminals.stopNotice?.success ? t.value.environment.view.stopped : t.value.environment.view.stopFailed))
</script>

<template>
  <aside
    v-if="shown"
    class="operation-stack"
    :aria-label="t.environment.view.operations"
    @mouseenter="terminals.holdNotices(true)"
    @mouseleave="terminals.holdNotices(false)"
  >
    <section v-if="terminals.notice" class="operation window-notice" role="status">
      <p>{{ terminals.notice.text }}</p>
      <p v-if="terminals.notice.detail" class="notice-detail">{{ terminals.notice.detail }}</p>
      <button type="button" class="button quiet" @click="terminals.closeNotice">{{ t.environment.view.closeNotice }}</button>
    </section>
    <section v-for="[id, pending] in terminals.pendingStops" :key="id" class="operation">
      <strong>{{ pending.title }}</strong>
      <LoadingNotice :label="stopPhaseLabel(pending.phase)" />
    </section>
    <section v-if="terminals.stopNotice" class="operation" role="status">
      <strong>{{ terminals.stopNotice.title }}</strong>
      <p>{{ stopResult }}</p>
      <!-- Rückgängig: Die Unterhaltung blieb, sie läuft wieder an. -->
      <button
        v-if="terminals.stopNotice.success"
        type="button"
        class="button quiet undo-stop"
        :disabled="!!startup.sessionBlock"
        :title="startup.sessionBlockText"
        @click="terminals.undoStop"
      >
        <AppIcon name="play" />
        {{ t.sessionDialogs.resume.resume }}
      </button>
    </section>
  </aside>
</template>

<style scoped>
.operation-stack {
  position: absolute;
  right: 12px;
  bottom: 42px;
  z-index: 24;
  display: grid;
  gap: 6px;
  width: min(340px, calc(100vw - 24px));
  pointer-events: none;
}

.operation {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
}

.operation p {
  margin: 0;
  color: var(--muted);
}

/*
 * Der Stapel lässt Klicks durch. Hinweise nicht: Sie haben Knöpfe, und solange
 * die Maus auf ihnen liegt, bleiben sie stehen.
 */
.operation[role='status'] {
  pointer-events: auto;
  justify-items: start;
}

.operation .notice-detail {
  font-family: var(--mono);
  font-size: var(--text-s);
  /* Etwa eine Zeile je Eintrag, der sich nicht löschen ließ. */
  white-space: pre-line;
}
</style>
