<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { confirmsInTerminal, type Failure } from '../../../shared/failure'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import {
  currentStep, isComplete, isSlow, shownSteps, stepDuration, stepLabel, stepLine, type Build
} from '../start-steps'
import { terminalFontReady } from '../terminal-font'
import { terminalLookFor } from '../terminal-look'

/**
 * Der Aufbau einer Session als Liste von Schritten, auf der Fläche des
 * Terminals: gleicher Hintergrund, Innenabstand und Schrift. Liegt über dem
 * Terminal, bis dessen Bild steht. Ein gescheiterter Schritt zeigt seine
 * Meldung und „Erneut versuchen“; braucht Claude Code eine Bestätigung, auch
 * „In Minimap bestätigen“ (dann fragt es im Terminal der App selbst).
 */
const props = defineProps<{
  build: Build
  /** Der gescheiterte Start. Seine Art entscheidet, ob „In Minimap bestätigen“ hilft. */
  failure?: Failure | undefined
  /** Nimmt vor dem ersten Bild die Tastatur. */
  takesKeys?: boolean
}>()
const emit = defineEmits<{ retry: []; confirm: []; key: [event: KeyboardEvent] }>()

const { fontFamily, fontSize } = terminalLookFor(api.host)
const root = useTemplateRef('root')
const t = useMessages()
const now = ref(performance.now())
let ticker: ReturnType<typeof setInterval> | undefined

const shown = computed(() => shownSteps(props.build))
const current = computed(() => currentStep(props.build))
const slow = computed(() => isSlow(props.build, now.value))
/** Einmal je Schritt angesagt: nur der laufende oder gescheiterte. */
const announcement = computed(() => current.value ? stepLine(props.build) : '')
const confirms = computed(() => !!props.failure && confirmsInTerminal(props.failure))

function tick(): void {
  now.value = performance.now()
  if (isComplete(props.build) || props.build.failure !== undefined) stopTicking()
}

function stopTicking(): void {
  clearInterval(ticker)
  ticker = undefined
}

watch(() => props.build, () => {
  now.value = performance.now()
  ticker ??= setInterval(tick, 200)
}, { immediate: true })

function keydown(event: KeyboardEvent): void {
  if (event.target !== root.value) return
  emit('key', event)
}

/**
 * Ein Klick auf die Schritte nimmt dem Terminal nicht die Tastatur (T3). Nur
 * Meldung und Knöpfe eines gescheiterten Schritts nehmen den Klick an.
 */
function mousedown(event: MouseEvent): void {
  if (event.target instanceof Element && event.target.closest('.failure')) return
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
    <p class="announcement" role="status">{{ announcement }}</p>
    <ol class="steps" :aria-label="t.start.steps.label">
      <li v-for="step in shown" :key="step.key" :class="step.state">
        <span class="mark" aria-hidden="true"></span>
        <span class="label">{{ stepLabel(step, build) }}<template v-if="step.state === 'running'"> …</template><span
          v-if="stepDuration(step, now)" class="duration"> {{ stepDuration(step, now) }}</span></span>
        <template v-if="step.state === 'failed'">
          <div class="failure">
            <p role="alert">{{ build.failure }}</p>
            <section v-if="confirms" aria-labelledby="confirm-title">
              <h2 id="confirm-title">{{ t.start.steps.confirmTitle }}</h2>
              <p>{{ t.start.steps.confirmText }}</p>
            </section>
            <div class="actions">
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

.announcement {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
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
  width: .8em;
  height: .8em;
  box-sizing: border-box;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  content: '';
  animation: turn .9s linear infinite;
}

.failed {
  color: var(--text);
}

.failed .mark::before {
  color: var(--red);
  content: '✕';
}

.duration {
  margin-inline-start: .6em;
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
  opacity: .7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.failure h2 {
  margin: 14px 0 0;
  color: var(--text);
  font-size: 14px;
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
  to { transform: rotate(1turn); }
}

@media (prefers-reduced-motion: reduce) {
  .running .mark::before { animation: none; }
}
</style>
