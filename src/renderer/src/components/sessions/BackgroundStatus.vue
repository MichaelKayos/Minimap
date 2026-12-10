<script setup lang="ts">
/**
 * Der Statusbereich unten rechts (app-rahmen/32): solange nach dem Start noch
 * etwas geprüft oder geladen wird, ein Ladeindikator mit dem Wort dazu; ist
 * nichts mehr offen, verschwindet er. Scheiterte die Prüfung von Claude Code,
 * steht dort eine Warnung, die das Fenster zur Fehlerbehebung öffnet.
 * Angesagt wird nur das Scheitern, über den Live-Bereich (`stores/startup.ts`).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStartupStore } from '../../stores/startup'
import AppIcon from '../frame/AppIcon.vue'

const startup = useStartupStore()
const t = useMessages()
/** Die Warnung, solange nicht gerade neu geprüft wird. */
const warning = computed(() => startup.claudeUnavailable && !startup.checking)
/** Das Erste, was noch läuft; mehrere nacheinander, nie zugleich. */
const label = computed(() => {
  const first = startup.running[0]
  return first ? t.value.environment.background[first] : undefined
})
</script>

<template>
  <div v-if="warning || label" class="background-status">
    <button
      v-if="warning"
      type="button"
      class="claude-warning"
      :title="t.environment.background.claudeUnavailableTitle"
      aria-haspopup="dialog"
      @click="startup.openTroubleshooting()"
    >
      <AppIcon name="warning" />
      <span>{{ t.environment.background.claudeUnavailable }}</span>
    </button>
    <p v-else class="working" :data-task="startup.running[0]">
      <span class="indicator spinner" aria-hidden="true"></span>
      <span>{{ label }}</span>
    </p>
  </div>
</template>

<style scoped>
/*
 * Auf der Höhe der Fußzeile einer Umgebung (30 px, EnvironmentView.vue), an
 * ihrem rechten Rand; dort steht sonst nichts. Auf der Startseite ebenso.
 */
.background-status {
  position: fixed;
  right: 12px;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  height: 30px;
  max-width: min(360px, 60vw);
  font-size: var(--text-s);
  pointer-events: none;
}

.working,
.claude-warning {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  margin: 0;
  pointer-events: auto;
}

.working {
  padding: 0 4px;
  color: var(--muted);
}

.working span:last-child,
.claude-warning span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Rot wie Fehler, nicht Amber: Amber heißt „braucht dich“ (DESIGN.md). */
.claude-warning {
  height: 24px;
  padding: 0 9px;
  color: var(--red);
  font: inherit;
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-round);
  cursor: pointer;
}

.claude-warning:hover {
  border-color: var(--red);
}

.claude-warning .ui-icon {
  width: 14px;
  height: 14px;
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.indicator {
  width: 11px;
  height: 11px;
}
</style>
