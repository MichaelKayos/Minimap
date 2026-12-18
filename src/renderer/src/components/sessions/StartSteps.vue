<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'
import { confirmsInTerminal, startsAnyway, type Failure } from '../../../../shared/failure'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInterval } from '../../composables/use-dom-event'
import {
  isComplete,
  isSlow,
  shownSteps,
  stepDetails,
  stepDuration,
  stepText,
  type Build
} from '../../sessions/start-steps'
import { terminalFontReady } from '../../composables/use-terminal-font'
import { terminalLookFor } from '../../terminal/terminal-look'
import StartApproval from './StartApproval.vue'
import StartFailure from './StartFailure.vue'
import StartIncomplete from './StartIncomplete.vue'
import StartStop from './StartStop.vue'

/**
 * Der Aufbau einer Session als Liste von Schritten, auf der Fläche des
 * Terminals: gleicher Hintergrund, Innenabstand und Schrift. Liegt über dem
 * Terminal, bis dessen Bild steht. Ein gescheiterter Schritt zeigt seine
 * Meldung und „Erneut versuchen“; braucht Claude Code eine Bestätigung, auch
 * „In Minimap bestätigen“ (dann fragt es im Terminal der App selbst). Scheitert
 * die Vorbereitung eines neuen Worktrees, stattdessen „Abbrechen“ und „Trotzdem
 * starten“; ihre Ausgabe lässt sich aufklappen (worktree-management/06).
 * Warten ihre Befehle auf Zustimmung, stehen sie da mit „Ohne Vorbereitung
 * starten“ und „Ausführen“ (Q34). Scheitert das Anlegen, steht Git's erste
 * Zeile zugeklappt darunter; steht der Worktree halb, „Entfernen“ und „Erneut
 * anlegen“ (worktree-management/17). An den laufenden Schritten Anlegen,
 * Kopieren, Vorbereiten steht „Abbrechen“, ein abgebrochener nennt, wie es
 * weitergeht (worktree-management/19).
 */
const props = defineProps<{
  build: Build
  /** Der gescheiterte Start. Seine Art entscheidet, ob „In Minimap bestätigen“ hilft. */
  failure?: Failure | undefined
  /** Nimmt vor dem ersten Bild die Tastatur. */
  takesKeys?: boolean
}>()
const emit = defineEmits<{
  retry: []
  confirm: []
  anyway: []
  run: []
  cancel: []
  key: [event: KeyboardEvent]
}>()

const { fontFamily, fontSize } = terminalLookFor(api.host)
const root = useTemplateRef('root')
const t = useMessages()
const now = ref(performance.now())

const shown = computed(() => shownSteps(props.build))
/** Schrift wie das Terminal; unsichtbar, bis sie geladen ist. */
const rootStyle = computed(() => ({
  fontFamily,
  fontSize: `${fontSize}px`,
  visibility: terminalFontReady.value ? undefined : ('hidden' as const)
}))
const slow = computed(() => isSlow(props.build, now.value))
const confirms = computed(() => !!props.failure && confirmsInTerminal(props.failure))
const anyway = computed(() => !!props.failure && startsAnyway(props.failure))
/**
 * Aufgeklappt: die Ausgabe der Vorbereitung, nach einem Scheitern von selbst;
 * Git's Zeile unter einem gescheiterten Anlegen, anfangs zu.
 */
const opened = reactive({ output: false, gitMessage: false })
watch(
  anyway,
  (failed) => {
    if (failed) opened.output = true
  },
  { immediate: true }
)

watch(
  () => props.build,
  () => (now.value = performance.now())
)
// Die Uhr für „dauert länger“ läuft, bis der Aufbau fertig oder gescheitert ist.
useInterval(
  () => (now.value = performance.now()),
  200,
  () => !isComplete(props.build) && props.build.failure === undefined
)

/** Was unter dem Schritt aufgeklappt ist. */
function openDetails(step: Build['steps'][number]) {
  return stepDetails(step, props.build).filter(({ key }) => opened[key])
}

function keydown(event: KeyboardEvent): void {
  if (event.target !== root.value) return
  emit('key', event)
}

/**
 * Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3). Nur
 * Meldung und Knöpfe eines gescheiterten Schritts und die Ausgabe nehmen den Klick an.
 */
function mousedown(event: MouseEvent): void {
  if (
    event.target instanceof Element &&
    event.target.closest(
      '.failure, .approval, .incomplete-actions, .stop-actions, .cancelled-actions, .output-toggle, .step-output'
    )
  )
    return
  event.preventDefault()
  if (props.takesKeys) root.value?.focus({ preventScroll: true })
}

onMounted(() => {
  if (props.takesKeys) root.value?.focus({ preventScroll: true })
})
</script>

<template>
  <!-- `data-takes-typing`: Getippte Zeichen gehen in den Vorab-Puffer, auch `?` (util/typing-target.ts). -->
  <div
    ref="root"
    class="start-steps"
    :style="rootStyle"
    tabindex="-1"
    data-takes-typing
    @keydown="keydown"
    @mousedown="mousedown"
  >
    <!-- Angesagt wird im Live-Bereich des Fensters (use-announcer.ts), nicht hier. -->
    <ol class="steps" :aria-label="t.start.steps.label">
      <li v-for="step in shown" :key="step.key" :class="step.state">
        <span class="mark" aria-hidden="true"></span>
        <span class="visually-hidden">{{ t.start.steps.state[step.state] }}: </span>
        <span class="label"
          >{{ stepText(step, build)
          }}<span v-if="stepDuration(step, now)" class="duration"> {{ stepDuration(step, now) }}</span
          ><button
            v-for="detail in stepDetails(step, build)"
            :key="detail.key"
            type="button"
            class="output-toggle"
            :aria-expanded="opened[detail.key]"
            @click="opened[detail.key] = !opened[detail.key]"
          >
            {{ t.start.steps[detail.key] }}
          </button></span
        >
        <pre v-for="detail in openDetails(step)" :key="detail.key" class="step-output output-block">{{
          detail.text
        }}</pre>
        <StartIncomplete v-if="step.state === 'incomplete'" :reason="build.failure" />
        <StartStop :step="step" :build="build" :anyway="anyway" />
        <StartApproval
          v-if="step.state === 'asking'"
          :commands="build.failure"
          :origins="build.setupOrigins"
          @anyway="emit('anyway')"
          @run="emit('run')"
          @cancel="emit('cancel')"
        />
        <StartFailure
          v-if="step.state === 'failed'"
          :reason="build.failure"
          :confirms="confirms"
          :anyway="anyway"
          @retry="emit('retry')"
          @confirm="emit('confirm')"
          @anyway="emit('anyway')"
          @cancel="emit('cancel')"
        />
      </li>
    </ol>
    <p v-if="slow" class="slow">{{ t.start.steps.slow }}</p>
    <!-- Was schon getippt ist. Es kommt nach dem ersten Bild als Eingefügtes an. -->
    <p v-if="build.typed" class="typed" :aria-label="t.start.steps.typed">{{ build.typed }}</p>
  </div>
</template>

<style scoped>
/* Wie die Fläche des Terminals: Hintergrund aus terminal-look.ts, Innenabstand aus TerminalPane.vue. */
.start-steps {
  position: absolute;
  inset: 0;
  z-index: 1;
  box-sizing: border-box;
  padding: 12px;
  overflow: auto;
  color: var(--muted);
  background: var(--base);
  line-height: 1.6;
  outline: 0;
}

.steps {
  display: grid;
  /* Die Dauer steht direkt hinter dem Text des Schritts (L6). */
  grid-template-columns: 1.4em minmax(0, 70ch);
  gap: 0 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: contents;
}

.mark {
  display: inline-grid;
  place-items: center;
}

.open .mark::before {
  content: '·';
}

.done {
  color: var(--text);
}

.done .mark::before {
  color: var(--green);
  content: '✓';
}

.running {
  color: var(--text);
}

.running .mark::before {
  width: 0.8em;
  height: 0.8em;
  box-sizing: border-box;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  content: '';
  animation: turn 0.9s linear infinite;
}

.failed {
  color: var(--text);
}

.failed .mark::before {
  color: var(--red);
  content: '✕';
}

/* Die Befehle der Vorbereitung warten auf Zustimmung (Q34). */
.asking {
  color: var(--text);
}

.asking .mark::before {
  color: var(--accent);
  content: '?';
}

/* Halb angelegt (worktree-management/17): wie gescheitert. */
.incomplete {
  color: var(--text);
}

.incomplete .mark::before {
  color: var(--red);
  content: '✕';
}

/* Mit „Abbrechen“ beendet (worktree-management/19). */
.cancelled {
  color: var(--text);
}

.cancelled .mark::before {
  color: var(--muted);
  content: '■';
}

/* Gescheitert oder ohne Vorbereitung gestartet: übergangen (worktree-management/06, Q34). */
.declined,
.skipped {
  color: var(--muted);
}

.declined .mark::before {
  content: '–';
}

.skipped .mark::before {
  color: var(--red);
  content: '✕';
}

/* Die aufklappbare Ausgabe der Vorbereitung, wie im Clickdummy. */
.output-toggle {
  margin-inline-start: 0.8em;
  padding: 0 6px;
  color: var(--accent);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: var(--text-s) var(--sans);
  cursor: pointer;
}

.output-toggle:hover {
  background: var(--hover);
}

/* Dazu `.output-block` (styles/components.css). */
.step-output {
  grid-column: 2 / -1;
  max-width: 90ch;
  max-height: 20em;
  margin: 2px 0 8px;
  background: var(--inset);
  overflow-wrap: anywhere;
}

.duration {
  margin-inline-start: 0.6em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.typed {
  margin: 14px 0 0 calc(1.4em + 10px);
  max-width: 70ch;
  color: var(--muted);
  opacity: 0.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.slow {
  margin: 10px 0 0 calc(1.4em + 10px);
}

@keyframes turn {
  to {
    transform: rotate(1turn);
  }
}

@media (prefers-reduced-motion: reduce) {
  .running .mark::before {
    animation: none;
  }
}
</style>
