<script setup lang="ts">
import { confirmsInTerminal, type Failure } from '../../../shared/failure'
import type { StartPhase } from '../../../shared/session-progress'
import type { TerminalSize } from '../../../shared/terminal'
import { startPhaseLabel } from '../status'
import AppIcon from './AppIcon.vue'
import LoadingNotice from './LoadingNotice.vue'
import StartTerminal from './StartTerminal.vue'

/**
 * Das Vollbild einer neuen Session, solange sie keine ID hat: während des
 * Starts und, wenn er scheitert, mit der Meldung.
 */
defineProps<{
  phase: StartPhase
  failure?: Failure | undefined
  /** Der Start läuft im Terminal unten; `requestId` ist seine Nummer. */
  inTerminal?: boolean | undefined
  requestId: number
  /** Der Name aus dem Dialog, wenn es einen gibt. */
  name?: string | undefined
}>()
defineEmits<{ back: []; retry: []; confirm: []; terminalReady: [size: TerminalSize] }>()
</script>

<template>
  <div class="new-session-view">
    <header class="bar">
      <button type="button" class="button quiet back" title="Zurück zum Raster" @click="$emit('back')">
        <AppIcon name="back" /> Raster
      </button>
    </header>
    <div v-if="failure" class="state">
      <h1 class="title">Die neue Session ließ sich nicht starten.</h1>
      <p class="failure" role="alert">{{ failure.message }}</p>
      <section v-if="confirmsInTerminal(failure)" class="confirm" aria-labelledby="confirm-title">
        <h2 id="confirm-title">In Minimap bestätigen</h2>
        <p>
          Minimap startet die Session noch einmal in einem Terminal hier im Fenster. Dort fragt Claude Code
          selbst nach, etwa ob du dem Ordner vertraust oder ohne jede Rückfrage arbeiten willst. Entscheide
          dort; die Session startet danach von selbst.
        </p>
        <div class="actions">
          <button type="button" class="button primary" @click="$emit('confirm')">In Minimap bestätigen</button>
        </div>
      </section>
      <div class="actions">
        <button
          type="button"
          class="button"
          :class="{ primary: !confirmsInTerminal(failure) }"
          @click="$emit('retry')"
        >
          Erneut versuchen
        </button>
      </div>
    </div>
    <!-- Sieht aus wie eine laufende Session: Kopfzeile und Terminal. Claude Code
         fragt darin selbst, etwa nach dem Vertrauen in den Ordner. -->
    <div v-else-if="inTerminal" class="in-terminal">
      <header class="session-bar">
        <h1 class="session-title">
          <svg class="title-icon" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="2" y="3" width="12" height="10" rx="1.5" />
            <path d="m4.5 6 2 2-2 2m4 0h3" />
          </svg>
          <bdi>{{ name || 'Unbenannte Session' }}</bdi>
        </h1>
        <p class="facts"><span class="status-word">startet</span></p>
      </header>
      <StartTerminal :request-id="requestId" @ready="$emit('terminalReady', $event)" />
    </div>
    <div v-else class="state">
      <h1 class="title">Neue Session wird gestartet</h1>
      <LoadingNotice class="progress" :label="startPhaseLabel[phase]" />
      <p>Der Start läuft weiter, wenn du zum Raster zurückkehrst.</p>
    </div>
  </div>
</template>

<style scoped>
.new-session-view {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.new-session-view:has(.in-terminal) {
  height: 100%;
}

.bar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  min-height: 48px;
  box-sizing: border-box;
  padding: 6px 14px;
  border-bottom: 1px solid var(--line);
}

.back {
  padding-inline: 8px;
}

.state {
  max-width: 70ch;
  min-height: 0;
  padding: 28px 22px;
  overflow: auto;
}

.title {
  margin: 0;
  font-size: 27px;
  line-height: 1.2;
  letter-spacing: -0.035em;
}

.state p {
  margin: 8px 0 14px;
  color: var(--muted);
}

.failure {
  overflow-wrap: anywhere;
}

.progress {
  margin: 14px 0 0;
}

.in-terminal {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

/* Wie die Kopfzeile einer Session (SessionHeader.vue). */
.session-bar {
  display: flex;
  flex: 0 0 var(--header-height, 62px);
  flex-direction: column;
  justify-content: center;
  box-sizing: border-box;
  min-width: 0;
  padding: 0 12px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.session-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: 15px;
  font-weight: 670;
  line-height: 1.3;
}

.session-title bdi {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.title-icon {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.facts {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 11.5px;
}

.status-word::before {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-inline-end: 5px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.confirm h2 {
  margin: 20px 0 0;
  font-size: 16px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
