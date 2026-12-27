<script setup lang="ts">
import { computed, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { buildAnnouncement } from '../../sessions/build-announcement'
import { announce } from '../../composables/use-announcer'
import { useMessages } from '../../composables/use-i18n'
import { startsInTerminal as startsInAppTerminal, unfinishedBuild } from '../../frame/workspace-view'
import { useNewSessionStore } from '../../stores/new-session'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import PaneTerminal from '../terminal/PaneTerminal.vue'

defineProps<{ sessions: Session[] }>()

const mainView = useViewStore()
const terminals = useTerminalsStore()
const newSessions = useNewSessionStore()
const t = useMessages()

/** Der Aufbau der neuen Session, solange sie startet. */
const baseShownBuild = computed(() => (mainView.newSessionShown ? terminals.newSession?.build : undefined))
// Jeder sichtbare Aufbau sagt Schritte, Abschluss und Fehler im Live-Bereich an (T17).
watch(baseShownBuild, (next, previous) => announce(buildAnnouncement(previous, next, t.value)))
/** Der Start läuft im Terminal der App, weil Claude Code dort selbst nach einer Bestätigung fragt. */
const startsInTerminal = computed(() =>
  startsInAppTerminal({ newSessionShown: mainView.newSessionShown, newSession: terminals.newSession })
)
/** Die Anfrage des Starts im Terminal der App; sonst keine. */
const startRequestId = computed(() => (startsInTerminal.value ? terminals.newSession!.requestId : undefined))
/** Die Schritte des Aufbaus, solange er läuft oder scheiterte; startet sie im Terminal der App, das Terminal. */
const baseSteps = computed(() => (startsInTerminal.value ? undefined : unfinishedBuild(baseShownBuild.value)))
</script>

<template>
  <PaneTerminal
    v-if="mainView.newSessionShown"
    :placement="undefined"
    :placement-style="undefined"
    headed
    :session-id="undefined"
    :sessions="sessions"
    :build="baseShownBuild?.restartBlocked ? baseShownBuild : baseSteps"
    fade="steps"
    :failure="terminals.newSession?.failure"
    :pane="undefined"
    takes-keys
    :start-request-id="startRequestId"
    @ready="newSessions.startInTerminal"
    @retry="newSessions.retryNewSession"
    @confirm="newSessions.confirmNewSession"
    @anyway="newSessions.startAnyway"
    @run="newSessions.runSetup"
    @cancel="newSessions.cancelNewSession"
    @key="(event) => terminals.typeAhead(event, undefined)"
  />
</template>
