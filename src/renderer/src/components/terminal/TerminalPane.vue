<script setup lang="ts">
import { m } from '../../composables/use-i18n'
import { useSessionTerminal, type SessionTerminalProps } from '../../composables/use-session-terminal'
import TerminalLinkLayer from './TerminalLinkLayer.vue'
import TerminalLostBanner from './TerminalLostBanner.vue'
import TerminalPasteNotice from './TerminalPasteNotice.vue'
import TerminalView from './TerminalView.vue'
import SessionReconnect from '../sessions/SessionReconnect.vue'

/**
 * Das Terminal einer Session: die Hülle um `TerminalView` (terminal/79); den
 * Ablauf (`claude attach`, Aufbau, Ende, Links, Ziehen) hält
 * `useSessionTerminal`. Dasselbe Terminal zieht zwischen Kachel und Vollbild
 * um und hat an beiden Orten dieselbe, volle Größe. Die Kachel zeigt davon
 * verkleinert die unteren Zeilen und lässt nur zusehen.
 */
const props = withDefaults(
  defineProps<SessionTerminalProps>(),
  // Ohne Angabe gilt die Tastatur des Hauptbereichs. Vue machte ein fehlendes Boolean sonst zu
  // `false`, und das Terminal bekäme nie die Tastatur.
  { sidebarActive: undefined }
)
const { view, terminalId, shown, restartBlocked, connectionLost, endedWith, pasteNotice, links, drop, retry } =
  useSessionTerminal(props)
const { linkTip, linkQuestion, answerLink } = links
const { dragOverTerminal } = drop
</script>

<template>
  <Teleport :to="target" :disabled="!target">
    <div
      class="pane terminal-surface"
      :class="{ preview: !fullscreen, 'drop-ready': dragOverTerminal }"
      :inert="!fullscreen"
      @dragover="drop.dragOver"
      @dragleave="drop.dragLeave"
      @drop="drop.drop"
      :data-terminal-session="sessionId"
      :data-terminal="terminalId"
    >
      <TerminalView class="host terminal-host" :class="{ waiting: !shown }" :view="view" />
      <TerminalPasteNotice v-if="pasteNotice" />
      <SessionReconnect v-if="fullscreen && restartBlocked" @retry="retry" />
      <TerminalLostBanner
        v-else-if="(connectionLost || endedWith) && shown"
        :message="connectionLost ? m().environment.terminal.connectionLost : endedWith!"
        :fullscreen="fullscreen"
        @reconnect="retry"
      />
    </div>
  </Teleport>
  <TerminalLinkLayer :tip="linkTip" :question="linkQuestion" @answer="answerLink" />
</template>

<style scoped>
/* Lage, Abstand und Vorschau in der Kachel: `.terminal-surface` in styles/components.css. */

/* Bis das Bild steht, unsichtbar in voller Größe. Dann rund 120 ms Überblenden. */
.host {
  transition: opacity 120ms ease-out;
}

.host.waiting {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .host {
    transition: none;
  }

  /* Die Bildlaufleiste von xterm.js blendet sonst weiter ein und aus (gesehen in der E2E unter macOS in CI). */
  .host :deep(.xterm .xterm-scrollable-element > .scrollbar) {
    transition: none;
  }
}
</style>
