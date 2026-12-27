<script setup lang="ts">
/**
 * Der Stapel unten rechts (EnvironmentView.vue): Hinweise des Fensters,
 * Sessions, die gerade beendet werden, und das Ergebnis mit „Fortsetzen“.
 * Solange die Maus darauf liegt, bleiben die Hinweise stehen. Zuoberst eine offene Anfrage der
 * Agenten-API (`AccessRequests.vue`, agenten-zugriff/17). Der Stapel steht links neben einer offenen rechten
 * Seitenleiste.
 */
import { computed } from 'vue'
import { useFollowers } from '../../composables/use-followers'
import { useMessages } from '../../composables/use-i18n'
import { stopPhaseLabel } from '../../sessions/status'
import { useAgentSteeringStore } from '../../stores/agent-steering'
import { useStartupStore } from '../../stores/startup'
import { useNoticesStore } from '../../stores/notices'
import { useSessionMenuStore } from '../../stores/session-menu'
import AppIcon from '../ui/AppIcon.vue'
import AccessSuggestion from '../agent-access/AccessSuggestion.vue'
import AccessRequests from '../agent-access/AccessRequests.vue'
import { useAgentAccessStore } from '../../stores/agent-access'
import LoadingNotice from '../ui/LoadingNotice.vue'

const notices = useNoticesStore()

const sessionMenu = useSessionMenuStore()
/** „Fortsetzen“ nach dem Beenden ist aus, solange Claude Code nicht bereit ist (app-rahmen/32). */
const startup = useStartupStore()
const t = useMessages()

/** Hinweise des Fensters: die Meldungen und die gescheiterte Verknüpfung, je mit eigenem Schließen nach Art. */
const windowNotices = computed(() =>
  (['window', 'link-failed'] as const).flatMap((kind) => {
    const item = notices.ofKind(kind)
    return item ? [item] : []
  })
)
/** Was unter den Karten steht. */
const below = computed(() =>
  JSON.stringify([windowNotices.value, [...notices.pendingStops.keys()], notices.stopNotice?.title])
)
const access = useAgentAccessStore()
const steering = useAgentSteeringStore()
useFollowers([{ follow: () => access.follow() }])
const shown = computed(() => notices.stackShown || access.access.requests.length > 0 || !!steering.suggestion)
const stopResult = computed(() =>
  notices.stopNotice?.success ? t.value.environment.view.stopped : t.value.environment.view.stopFailed
)
</script>

<template>
  <aside
    v-if="shown"
    class="operation-stack"
    :aria-label="t.environment.view.operations"
    @mouseenter="notices.hold('pointer', true)"
    @mouseleave="notices.hold('pointer', false)"
    @focusin="notices.hold('focus', true)"
    @focusout="notices.hold('focus', false)"
  >
    <AccessSuggestion />
    <AccessRequests :below />
    <section v-for="item in windowNotices" :key="item.id" class="operation window-notice" role="status">
      <p>{{ item.text }}</p>
      <p v-if="item.detail" class="notice-detail">{{ item.detail }}</p>
      <button type="button" class="button quiet" @click="notices.close(item.id)">
        {{ t.environment.view.closeNotice }}
      </button>
    </section>
    <section v-for="[id, pending] in notices.pendingStops" :key="id" class="operation">
      <strong>{{ pending.title }}</strong>
      <LoadingNotice :label="stopPhaseLabel(pending.phase)" />
    </section>
    <section v-if="notices.stopNotice" class="operation" role="status">
      <strong>{{ notices.stopNotice.title }}</strong>
      <p>{{ stopResult }}</p>
      <!-- Rückgängig: Die Unterhaltung blieb, sie läuft wieder an. -->
      <button
        v-if="notices.stopNotice.success"
        type="button"
        class="button quiet undo-stop"
        :disabled="!!startup.sessionBlock"
        :title="startup.sessionBlockText"
        @click="sessionMenu.undoStop"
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
  right: calc(var(--right-track, 0px) + 12px);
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
