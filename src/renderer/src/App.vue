<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue'
import type { QuitChoice, QuitQuestion } from '../../shared/contract/app'
import EnvironmentView from './components/frame/EnvironmentView.vue'
import BackgroundStatus from './components/sessions/BackgroundStatus.vue'
import ClaudeTroubleshootDialog from './components/dialogs/ClaudeTroubleshootDialog.vue'
import LoadingNotice from './components/frame/LoadingNotice.vue'
import QuitQuestionDialog from './components/dialogs/QuitQuestionDialog.vue'
import StartPage from './components/start/StartPage.vue'
import TitleBar from './components/frame/TitleBar.vue'
import { liveText } from './composables/use-announcer'
import { appView } from './shell/app-view'
import { useMessages } from './composables/use-i18n'
import { api } from './app/api'
import { measureStartup } from './shell/performance'
import { useEnvironmentStore } from './stores/environment'
import { useStartReportStore } from './stores/start-report'
import { useStartupStore } from './stores/startup'
import { receiveNotice } from './shell/window-notices'

// `null`: Dieses Fenster zeigt die Startseite. `undefined`: noch nicht bekannt.
const environments = useEnvironmentStore()
const environment = computed(() => environments.environment)
const t = useMessages()
const view = computed(() => appView(environment.value))
// Claude Code wird im Hintergrund geprüft; keine Ansicht wartet darauf (app-rahmen/32).
const startup = useStartupStore()
startup.follow()

// Immer zuhören: Hinweise warten, bis eine Ansicht sie zeigt (Nachlauf 02).
api.app.onNotice(receiveNotice)

// Die Rückfrage beim Beenden kann jedes Fenster treffen, auch die Startseite (app-rahmen/27).
const quitQuestion = shallowRef<QuitQuestion>()
api.app.onQuitQuestion((question) => (quitQuestion.value = question))
function answerQuit(requestId: number, choice: QuitChoice): void {
  if (quitQuestion.value?.requestId === requestId) quitQuestion.value = undefined
  api.app.answerQuit({ requestId, choice })
}

// Das erste Bild nach dem Einhängen: User Timing für Traces und der Zeitpunkt für die Zeile `start` (technik/151).
const startReport = useStartReportStore()
onMounted(async () => {
  measureStartup('minimap.start.first-paint', () => startReport.markFirstPaint())
  await environments.load()
})
</script>

<template>
  <!-- Die Titelzeile über jeder Ansicht (app-rahmen/28); darunter rollt nur die Ansicht. -->
  <!-- `data-claude`: der Stand der Prüfung, für die E2E (app-rahmen/32). -->
  <div class="app-frame" :data-claude="startup.claude?.state">
    <TitleBar :environment="view === 'environment' && environment ? environment : undefined" />
    <div class="app-view" :class="view === 'environment' ? 'fixed' : 'lined'">
      <LoadingNotice v-if="view === 'loading'" class="checking" :label="t.environment.app.opening" />
      <EnvironmentView v-else-if="view === 'environment' && environment" :environment="environment" />
      <StartPage v-else />
    </div>
  </div>
  <BackgroundStatus />
  <ClaudeTroubleshootDialog
    v-if="startup.troubleshooting && startup.problem"
    :problem="startup.problem"
    :checking="startup.checking"
    @retry="startup.recheck()"
    @close="startup.closeTroubleshooting()"
  />
  <QuitQuestionDialog v-if="quitQuestion" :key="quitQuestion.requestId" :question="quitQuestion" @answer="answerQuit" />
  <!-- Der eine Live-Bereich des Fensters: Schritte, Abschluss und Fehler (T17). -->
  <p id="live-region" class="visually-hidden" role="status">{{ liveText }}</p>
</template>

<style>
:root {
  color-scheme: dark;
  --base: #111419;
  --sidebar: #15191f;
  --surface: #1a1f27;
  --inset: #13171d;
  --hover: #242c36;
  --line: #2b333e;
  --text: #ebeff5;
  --muted: #a4afbf;
  --hidden: #7e899a;
  --accent: #b7ceff;
  --selected: #23344e;
  --amber: #f0bf78;
  --green: #83d6af;
  --blue: #a2bfff;
  --red: #ffa9ac;
  /*
   * Stufen-Töne der Spalten im Workflow-Board. Nie ein Status: Gelb, Blau,
   * Grün und Grau gehören den Sessions (DESIGN.md, „The Colour Is State Rule“).
   * Eine Spalte zeigt ihren Ton nur als Punkt neben dem Namen.
   */
  --stage-slate: #a4afbf;
  --stage-violet: #c6b0ec;
  --stage-teal: #76cdc6;
  --stage-orchid: #e3a8d5;
  --stage-moss: #b4cb8e;
  --stage-stone: #c0b5aa;
  /* Frühere Namen, bis die Komponenten die Stufen-Töne nutzen. */
  --violet: var(--stage-violet);
  --teal: var(--stage-teal);
  /* Linien: Rahmen von Dialogen, Felder, unter der Maus, hervorgehoben. */
  --line-strong: #45536b;
  --field-line: #414c5f;
  --line-hover: #53647d;
  --line-accent: #7896ca;
  /* Flächen für Hinweise und Hervorhebungen. */
  --backdrop: #0a0d13b8;
  --accent-bg: #1a2331;
  --amber-bg: #251f18;
  --amber-bg-strong: #362b1e;
  --amber-line: #685437;
  --amber-line-strong: #9c764c;
  --red-bg: #2b2023;
  --red-line: #704849;
  --frame-blue: #5876ad;
  --frame-green: #5a8872;
  --checker-light: #3a3a3a;
  --checker-dark: #2a2a2a;
  --logo-ground: #1e2530;
  --logo-line: #5a6578;
  /* Dateisymbole in Explorer, Suche und Vorschau. */
  --file-blue: #93bcff;
  --file-yellow: #e2c28e;
  --file-green: #8ad1b3;
  --file-orange: #e5b295;
  --file-purple: #d8b8ec;
  --file-red: #e8a7ae;
  --file-indigo: #bac6ed;
  --file-folder: #b5c7e4;
  --sans: 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif;
  --mono: 'Cascadia Mono', Consolas, Menlo, monospace;
  /* Schriftgrößen: nichts unter 12 px (U25). */
  --text-s: 12px;
  --text-m: 13px;
  --text-base: 14px;
  --text-l: 16px;
  --text-display: 29px;
  --radius-s: 4px;
  --radius-m: 7px;
  --radius-l: 12px;
  --radius-round: 999px;
  /* Die Titelzeile (TitleBar.vue); der Hauptprozess setzt die Fensterknöpfe gleich hoch (src/shared/title-bar.ts). */
  --title-bar-height: 40px;
  /*
   * Die Kanten jeder Seite im Hauptbereich (Sessions, Features, Board, Beendet,
   * Archiv): seitlich mit der Breite des Arbeitsbereichs, oben fest. Seiten mit
   * „← Zurück“ darüber beginnen höher, damit die Überschrift nicht absackt.
   */
  --page-inline: clamp(22px, 3.2cqw, 48px);
  --page-top: 28px;
  --page-top-back: 14px;
  scrollbar-color: #3c4656 transparent;
}

body {
  margin: 0;
  background: var(--base);
  color: var(--text);
  font: var(--text-base)/1.5 var(--sans);
}

button,
input,
select,
textarea {
  font: inherit;
}

.app-frame {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.app-view {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/*
 * Eine Umgebung scrollt nie als Ganzes: Explorer, Raster, Board, Features und
 * Leseansicht haben je ihren eigenen Scrollbereich. Ragt etwas über den Rand,
 * wird es abgeschnitten, statt Titelzeile und Seitenleiste aus dem Bild zu
 * schieben. `clip` statt `hidden`: Auch `scrollIntoView` und Fokus scrollen
 * den Rahmen so nicht.
 */
.app-view.fixed {
  overflow: clip;
}

/* Ohne Seitenleiste trennt die Linie unter der Titelzeile die ganze Breite. */
.app-view.lined {
  border-top: 1px solid var(--line);
}

/*
 * Ziehflächen kennen keinen z-index (ADR 0012): Solange ein modaler Dialog offen
 * ist, zieht die Titelzeile nicht, sonst zöge ein Klick auf den Hintergrund
 * über ihr das Fenster, statt den Dialog zu schließen.
 */
:root:has(dialog:modal) .title-bar {
  -webkit-app-region: no-drag;
}

.button,
button,
input,
select,
textarea,
[tabindex] {
  outline-offset: 3px;
}

:focus-visible {
  outline: 2px solid var(--accent);
}

::selection {
  color: white;
  background: #355484;
}

.button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  box-sizing: border-box;
  min-height: 34px;
  padding: 6px 11px;
  color: inherit;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  white-space: nowrap;
}

.button:hover:not(:disabled) {
  border-color: #46546a;
  background: var(--hover);
}

.button:disabled {
  color: var(--muted);
  opacity: 0.48;
  cursor: default;
}

.button.primary {
  border-color: #c3d6ff;
  background: #c3d6ff;
  color: #17233a;
  font-weight: 650;
}

.button.primary:hover:not(:disabled) {
  border-color: #d7e4ff;
  background: #d7e4ff;
}

/* Was sich nicht ohne Weiteres zurücknehmen lässt, etwa „Beenden“ im Dialog. */
.button.danger {
  border-color: var(--red);
  background: var(--red);
  color: #3a1214;
  font-weight: 650;
}

.button.danger:hover:not(:disabled) {
  border-color: #ffc4c6;
  background: #ffc4c6;
}

/* Die Taste an einem Knopf im Dialog: „Abbrechen Esc“, „Starten Strg+Enter“. */
.button kbd {
  padding: 1px 5px;
  font: var(--text-s)/1.5 var(--sans);
  white-space: nowrap;
  border: 1px solid currentColor;
  border-radius: var(--radius-s);
}

.button.quiet {
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}

.button.quiet:hover:not(:disabled) {
  background: var(--hover);
  color: var(--text);
}

.ui-icon {
  width: 16px;
  height: 16px;
  flex: none;
}

/* Für Bildschirmleser da, auf dem Bildschirm nicht (Hinweise, Ansagen). */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}

/* Ein Hinweis oben in einer Ansicht, in der Vorschau und auf der Leinwand. */
.notice-banner {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin: 12px 15px 0;
  padding: 8px 12px;
  color: var(--amber);
  background: var(--amber-bg);
  overflow-wrap: anywhere;
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
}

/*
 * Ein Zähler, der filtert: über dem Raster (StatusCounts.vue) und im Board
 * (workflow/BoardSummary.vue). Unter der Liste, damit die Regel so viel wiegt
 * wie zuvor die `scoped` Regel der Komponente. Hover, gedrückt und Abweichungen
 * stehen dort: So bleibt ihr Vorrang untereinander wie gehabt.
 */
:is(.counts, .summary) .count-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -3px -7px;
  padding: 3px 7px;
  color: inherit;
  font: inherit;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-round);
  cursor: pointer;
}

/*
 * Eine Zeile in den Bäumen der Seitenleiste: Explorer (FileExplorer.vue) und
 * Sessions (SessionTree.vue). Einzug 13px je Ebene, begrenzt; der Pfeil steht
 * bündig mit dem Umschalter darüber (sessions/42, app-rahmen/31; Zeile 30 px, Abstand 8 px). `:where` hält die
 * Regel leichter als die Regeln der Bäume selbst (Höhe, Hover, Auswahl, Notiz,
 * Art der Zeile): Sie gewinnen wie zuvor, egal in welcher Reihenfolge die Stile laden.
 */
:where(.side-panel) .row {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px 0 min(calc(8px + var(--depth) * 13px), 56%);
  overflow: hidden;
  color: var(--text);
  border-radius: var(--radius-s);
  font-size: var(--text-m);
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
}

/* Dreht sich, solange etwas lädt. Die Größe setzt, wer ihn zeigt; bei reduzierter Bewegung steht er still. */
.spinner {
  flex: none;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spinner-turn 0.9s linear infinite;
}

@keyframes spinner-turn {
  to {
    transform: rotate(1turn);
  }
}

@media (prefers-reduced-motion: reduce) {
  /* Global: Übergänge und Animationen enden sofort, auch wo eine Komponente keine eigene Regel hat. */
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }

  .spinner {
    animation: none;
  }

  /*
   * Die Schreibmarke im DOM-Zeichner von xterm.js (Windows) blinkt als CSS-Animation.
   * `cursorBlink` folgt dem Wunsch erst mit dem nächsten Bild (`blinkFollowsMotion`), CSS
   * sofort: Ein Terminal, das dazwischen den Fokus bekommt, blinkte sonst (technik/159).
   * `!important`, weil xterm.js die Animation mit sechs Klassen setzt.
   */
  .xterm .xterm-cursor.xterm-cursor-blink {
    animation: none !important;
  }
}

.checking {
  justify-content: center;
  padding: 64px 24px;
  text-align: center;
  color: var(--muted);
}
</style>
