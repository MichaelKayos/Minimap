<script setup lang="ts">
import { computed, useTemplateRef, defineAsyncComponent } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { hasFailed, isStarting, sessionOf, startStatusText, startTitle } from '../../sessions/session-facts'
import type { PaneId } from '../../../../shared/pane'
import { endingStatus, statusClass, statusHint } from '../../sessions/status'
import { useNoticesStore } from '../../stores/notices'
import { stopOption, useTerminalsStore } from '../../stores/terminals'
import { useSessionsStore } from '../../stores/sessions'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneMenu from '../frame/PaneMenu.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import ResumeButton from './ResumeButton.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import SessionPluginEntry from './SessionPluginEntry.vue'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import type { SessionId } from '../../../../shared/brands'

/**
 * Die Kopfzeile eines Feldes mit einer Session (app-rahmen/38, sessions/65), in
 * einer Zeile: Zeichen, Titel und Status als Wort mit Punkt; rechts Raster-Popup,
 * Vergrößern, ⋯ (Umbenennen, Beenden, Teilen, Vergrößern, Schließen) und ✕. Die
 * Angaben der Session stehen in der Fußzeile unter dem Terminal (SessionFooter.vue).
 * Unter 330 px stehen Raster-Popup und Vergrößern nur noch im ⋯-Menü.
 */
const NativeTerminalLink = defineAsyncComponent(() => import('./NativeTerminalLink.vue'))
const props = defineProps<{
  /** Ohne ID: die neue Session, solange sie startet. */
  sessionId?: SessionId | undefined
  sessions: Session[]
  /** In welchem Feld des Hauptbereichs die Kopfzeile steht. */
  pane?: PaneId | undefined
  reading?: boolean
  takeOver?: boolean
}>()
defineEmits<{ 'take-over': [] }>()

const terminals = useTerminalsStore()
const inventory = useSessionsStore()

const mainView = useViewStore()
const notices = useNoticesStore()
const slots = usePluginSlotsStore()
const t = useMessages()
const session = computed(() => sessionOf(props.sessions, props.sessionId))
const handle = usePaneHandle(() => props.pane)
const paneMenu = useTemplateRef('paneMenu')
/** Der Aufbau dieser Session; ohne ID der der neuen. */
const build = computed(() =>
  props.sessionId === undefined ? terminals.newSession?.build : terminals.builds.get(props.sessionId)
)
/**
 * Eine neue Session heißt „startet“, bis ihr Terminal das erste Bild zeigt,
 * oder „gescheitert“. Die Kopfzeile wechselt dabei nichts (L2, L5, T7).
 */
const starting = computed(() => props.sessionId === undefined || isStarting(build.value))
const failed = computed(
  () => starting.value && hasFailed(build.value, props.sessionId === undefined && !!terminals.newSession?.failure)
)
/** Solange sie beendet wird: „wird beendet …“ mit Kreis statt des Statusworts. */
const ending = computed(() => endingStatus(notices.stopPhaseOf(props.sessionId)))
const statusText = computed(
  () =>
    ending.value?.text ??
    (startStatusText(session.value?.status, build.value, {
      starting: starting.value,
      failed: failed.value
    }) ||
      inventory.statusFallback(props.sessionId))
)
/** Der gewünschte Name, sonst „Neue Session“, bleibt, bis die Session einen Titel hat. */
const titleText = computed(() => startTitle(session.value, build.value, starting.value))
/** Bis die Session bekannt ist, stehen ihre Knöpfe schon da, ausgegraut. */
const placeholderButtons = computed(() => starting.value && !session.value && !props.reading)
/** Beenden geht, außer in der Leseansicht. */
const stoppable = computed(() => {
  const option = session.value && stopOption(session.value)
  return !!option && !option.blocked && !props.reading
})
const statusTitle = computed(
  () => ending.value?.title ?? statusHint(session.value?.status) ?? t.value.environment.sessionHeader.status
)
const showSplit = computed(() => !!props.sessionId || placeholderButtons.value)
const showMenu = computed(() => props.pane !== undefined || !!session.value)
/** Bei geteilter Ansicht hebt der Tastaturfokus dieses Feld hervor. */
const active = computed(() => mainView.isSplit && props.pane !== undefined && mainView.activePane === props.pane)
</script>

<template>
  <header
    class="bar"
    :class="[statusClass(session?.status), { 'active-pane': active }]"
    v-bind="handle"
    @contextmenu="paneMenu?.openAt($event)"
  >
    <div class="bar-content">
      <h1 class="title" :title="titleText">
        <AppIcon v-if="reading" name="history" />
        <svg v-else class="line-icon small title-icon" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" rx="1.5" />
          <path d="m4.5 6 2 2-2 2m4 0h3" />
        </svg>
        <bdi class="truncate">{{ titleText }}</bdi>
      </h1>
      <span class="status-word" :class="{ empty: !statusText, busy: !!ending }" :title="statusTitle"
        ><span v-if="ending" class="spinner small" aria-hidden="true"></span>{{ statusText }}</span
      >
      <div class="actions">
        <SessionPluginEntry v-if="sessionId && !reading" :session-id="sessionId" />
        <component
          v-if="sessionId && !reading && slots.panes.devBrowserEntry"
          :is="slots.panes.devBrowserEntry"
          :session-id="sessionId"
        />
        <NativeTerminalLink :id="sessionId" />
        <button v-if="takeOver" type="button" class="button take-over" @click="$emit('take-over')">
          {{ t.environment.sessionHeader.takeOver }}
        </button>
        <ResumeButton :session="session" />
        <SplitSessionButton v-if="showSplit" :pane="pane" :disabled="!sessionId" />
        <MaximizeButton :pane="pane" />
        <!-- Bis die Session bekannt ist, steht ⋯ schon da, ausgegraut. -->
        <button
          v-if="placeholderButtons"
          type="button"
          class="button quiet square pane-more"
          disabled
          :aria-label="t.environment.pane.more"
        >
          <AppIcon name="more" />
        </button>
        <PaneMenu
          v-else-if="showMenu"
          ref="paneMenu"
          :pane="pane"
          :session="session"
          :stoppable="stoppable"
          :popup="!!sessionId"
        />
        <PaneCloseButton :pane="pane" :show-close="mainView.canClosePane(pane)" @close="terminals.closePane(pane)" />
      </div>
    </div>
  </header>
</template>

<style scoped>
/* Die Vorschau im Raster nutzt für die Terminalgröße denselben Platzbedarf. */
.bar {
  box-sizing: border-box;
  flex: 0 0 var(--header-height);
  min-width: 0;
  padding-inline: var(--reading-inline, 12px);
  overflow: hidden;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
  container-type: inline-size;
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

/* Eine Zeile: Titel und Status links, die Knöpfe rechts; nichts bricht um. */
.bar-content {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

/* Wird es eng, kürzt nur der Titel: Das Statuswort bleibt ganz, dafür fallen vorher Knöpfe weg. */
.title {
  display: flex;
  flex: 0 100 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-base);
  font-weight: 670;
  line-height: 1.3;
}

.title > :not(bdi) {
  flex: none;
}

.title bdi {
  min-width: 0;
}

.status-word {
  flex: none;
  color: var(--status-color, var(--muted));
  font-size: var(--text-s);
  white-space: nowrap;
}

/* Ohne Statuswort steht nichts neben dem Titel. */
.status-word.empty {
  display: none;
}

/* Derselbe Punkt wie auf der Kachel (app-rahmen/21, F4); beim Beenden steht dort der Kreis. */
.status-word.busy::before {
  content: none;
}

.status-word.busy .spinner {
  display: inline-block;
  margin-inline-end: 5px;
  vertical-align: -1px;
}

.status-word::before {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 5px;
  border-radius: 50%;
  background: currentColor;
  content: '';
  vertical-align: 1px;
}

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  margin-inline-start: auto;
}

/* Wie ■ auf der Kachel: Beenden zeigt unter der Maus, dass es etwas beendet (F25). */
.actions .stop:hover:not(:disabled) {
  color: var(--red);
}

.actions :deep(.button) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 29px;
  padding: 3px 7px;
  font-size: var(--text-s);
  white-space: nowrap;
}

/*
 * „Übernehmen“ hat kein Zeichen: Im schmalen Feld fällt es weg, damit das Statuswort ganz bleibt.
 * Dasselbe Kopieren von `/bg` bietet die Leseansicht darunter (HandoverPanel.vue).
 */
@container (max-width: 520px) {
  .actions .take-over {
    display: none;
  }
}

/* „Fortsetzen“ nur noch als Zeichen: Der Name verdrängt sonst den Titel. */
@container (max-width: 390px) {
  .bar-content {
    gap: 6px;
  }
  .actions :deep(.resume) {
    justify-content: center;
    min-width: 29px;
    padding-inline: 6px;
  }
  .actions :deep(.resume-label) {
    display: none;
  }
}

/* Noch schmaler: Das Raster-Popup steht nur noch im ⋯-Menü (Vorschlag aus dem Clickdummy). */
@container (max-width: 330px) {
  .actions :deep(.split-session),
  .actions :deep(.maximize-pane) {
    display: none;
  }
  .title {
    font-size: var(--text-m);
  }
}

/* Ganz schmal (ein Feld hat mindestens 240 px): Die Knöpfe rücken zusammen, das Zeichen vor dem Titel fällt weg. */
@container (max-width: 245px) {
  .bar-content {
    gap: 4px;
  }
  .title > :not(bdi) {
    display: none;
  }
  .actions {
    gap: 2px;
  }
  .actions :deep(.button) {
    min-height: 24px;
    padding-inline: 5px;
  }
}

/* Im Kontrastmodus von Windows fällt die Füllung weg; der Rand hält den Punkt sichtbar (U25). */
@media (forced-colors: active) {
  .status-word::before {
    border: 1px solid CanvasText;
  }
}
</style>
