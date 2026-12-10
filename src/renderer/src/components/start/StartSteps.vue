<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { confirmsInTerminal, startsAnyway, type Failure } from '../../../../shared/failure'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import {
  isComplete,
  isSlow,
  shownSteps,
  showsOutput,
  stepDuration,
  stepText,
  type Build
} from '../../start/start-steps'
import { terminalFontReady } from '../../composables/use-terminal-font'
import { terminalLookFor } from '../../terminal/terminal-look'

/**
 * Der Aufbau einer Session als Liste von Schritten, auf der Fläche des
 * Terminals: gleicher Hintergrund, Innenabstand und Schrift. Liegt über dem
 * Terminal, bis dessen Bild steht. Ein gescheiterter Schritt zeigt seine
 * Meldung und „Erneut versuchen“; braucht Claude Code eine Bestätigung, auch
 * „In Minimap bestätigen“ (dann fragt es im Terminal der App selbst). Scheitert
 * die Vorbereitung eines neuen Worktrees, stattdessen „Abbrechen“ und „Trotzdem
 * starten“; ihre Ausgabe lässt sich aufklappen (worktree-management/06).
 * Warten ihre Befehle auf Zustimmung, stehen sie da mit „Ohne Vorbereitung
 * starten“ und „Ausführen“ (Q34).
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
let ticker: ReturnType<typeof setInterval> | undefined

const shown = computed(() => shownSteps(props.build))
const slow = computed(() => isSlow(props.build, now.value))
const confirms = computed(() => !!props.failure && confirmsInTerminal(props.failure))
const anyway = computed(() => !!props.failure && startsAnyway(props.failure))
/** Die Ausgabe der Vorbereitung ist aufgeklappt; nach einem Scheitern von selbst. */
const outputOpen = ref(false)
watch(
  anyway,
  (failed) => {
    if (failed) outputOpen.value = true
  },
  { immediate: true }
)

function tick(): void {
  now.value = performance.now()
  if (isComplete(props.build) || props.build.failure !== undefined) stopTicking()
}

function stopTicking(): void {
  clearInterval(ticker)
  ticker = undefined
}

watch(
  () => props.build,
  () => {
    now.value = performance.now()
    ticker ??= setInterval(tick, 200)
  },
  { immediate: true }
)

function keydown(event: KeyboardEvent): void {
  if (event.target !== root.value) return
  emit('key', event)
}

/**
 * Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3). Nur
 * Meldung und Knöpfe eines gescheiterten Schritts und die Ausgabe nehmen den Klick an.
 */
function mousedown(event: MouseEvent): void {
  if (event.target instanceof Element && event.target.closest('.failure, .approval, .output-toggle, .step-output'))
    return
  event.preventDefault()
  if (props.takesKeys) root.value?.focus({ preventScroll: true })
}

onMounted(() => {
  if (props.takesKeys) root.value?.focus({ preventScroll: true })
})
onUnmounted(stopTicking)
</script>

<template>
  <div
    ref="root"
    class="start-steps"
    :style="{ fontFamily, fontSize: `${fontSize}px`, visibility: terminalFontReady ? undefined : 'hidden' }"
    tabindex="-1"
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
            v-if="showsOutput(step, build)"
            type="button"
            class="output-toggle"
            :aria-expanded="outputOpen"
            @click="outputOpen = !outputOpen"
          >
            {{ t.start.steps.output }}
          </button></span
        >
        <pre v-if="showsOutput(step, build) && outputOpen" class="step-output">{{ build.output }}</pre>
        <div v-if="step.state === 'asking'" class="approval">
          <pre class="commands">{{ build.failure }}</pre>
          <div class="actions">
            <button type="button" class="button" @click="emit('anyway')">{{ t.start.steps.withoutSetup }}</button>
            <button type="button" class="button primary" @click="emit('run')">{{ t.start.steps.runSetup }}</button>
          </div>
        </div>
        <template v-if="step.state === 'failed'">
          <div class="failure">
            <p class="reason">{{ build.failure }}</p>
            <section v-if="confirms" aria-labelledby="confirm-title">
              <h2 id="confirm-title">{{ t.start.steps.confirmTitle }}</h2>
              <p>{{ t.start.steps.confirmText }}</p>
            </section>
            <div v-if="anyway" class="actions">
              <button type="button" class="button" @click="emit('cancel')">{{ t.start.steps.cancel }}</button>
              <button type="button" class="button primary" @click="emit('anyway')">
                {{ t.start.steps.startAnyway }}
              </button>
            </div>
            <div v-else class="actions">
              <button v-if="confirms" type="button" class="button primary" @click="emit('confirm')">
                {{ t.start.steps.confirmTitle }}
              </button>
              <button type="button" class="button" :class="{ primary: !confirms }" @click="emit('retry')">
                {{ t.start.steps.retry }}
              </button>
            </div>
          </div>
        </template>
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

.approval {
  grid-column: 2 / -1;
  max-width: 70ch;
  margin: 4px 0 12px;
  font-family: var(--sans);
}

.commands {
  margin: 6px 0 10px;
  padding: 8px 10px;
  overflow: auto;
  color: var(--text);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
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

.step-output {
  grid-column: 2 / -1;
  max-width: 90ch;
  max-height: 20em;
  margin: 2px 0 8px;
  padding: 8px 10px;
  overflow: auto;
  color: var(--muted);
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  font: var(--text-s) / 1.5 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.duration {
  margin-inline-start: 0.6em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.failure {
  grid-column: 2 / -1;
  max-width: 70ch;
  margin: 4px 0 12px;
  font-family: var(--sans);
}

.failure p {
  margin: 6px 0 10px;
  overflow-wrap: anywhere;
  /* Der Grund aus dem Terminal kommt in Zeilen (T8). */
  white-space: pre-line;
}

.typed {
  margin: 14px 0 0 calc(1.4em + 10px);
  max-width: 70ch;
  color: var(--muted);
  opacity: 0.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.failure h2 {
  margin: 14px 0 0;
  color: var(--text);
  font-size: var(--text-base);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
