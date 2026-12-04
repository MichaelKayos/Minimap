/**
 * Der Aufbau einer Session, vom Klick auf „Neue Session“ oder vom Öffnen bis
 * zum ersten ruhigen Bild des Terminals: Schritte mit Zustand und Zeiten.
 * Reine Funktionen, die Zeit kommt von außen.
 */
import type { StartPhase } from '../../shared/session-progress'
import { currentLocale, m } from './i18n'

export type StepKey = 'folder' | 'started' | 'found' | 'connecting' | 'drawing'
export type StepState = 'open' | 'running' | 'done' | 'failed'

export interface Step {
  key: StepKey
  state: StepState
  startedAt?: number
  endedAt?: number
}

export interface Build {
  steps: Step[]
  /** Seit dem Klick oder dem Öffnen: „Das dauert länger als üblich.“ zählt ab hier. */
  startedAt: number
  /** Eine neue Session: Sie heißt bis zum ersten Bild „startet“. */
  fresh: boolean
  /** Der gewünschte Name einer neuen Session. Er gilt, bis sie einen Titel hat. */
  name?: string
  /** Claude Code weckt eine ruhende Session („Session is starting“). */
  waking: boolean
  /** Der Hintergrund-Dienst von Claude Code startet erst („Starting background service…“). */
  service?: boolean
  /** Vor dem ersten Bild Getipptes. Es kommt danach als Eingefügtes an. */
  typed: string
  /** Warum der laufende Schritt scheiterte. */
  failure?: string
}

/** Ab dann zeigt ein Schritt, wie lange er schon läuft. */
export const SHOW_DURATION_MS = 1_000
/** Ab dann kommt „Das dauert länger als üblich.“ */
export const SLOW_MS = 8_000

/** Was ein Fortschritt aus dem Hauptprozess beginnen lässt. */
export const stepOfPhase: Record<StartPhase, StepKey> = {
  preparing: 'folder',
  launching: 'started',
  discovering: 'found'
}

function build(keys: StepKey[], fresh: boolean, now: number): Build {
  const steps = keys.map((key, index): Step =>
    index === 0 ? { key, state: 'running', startedAt: now } : { key, state: 'open' })
  return { steps, startedAt: now, fresh, waking: false, typed: '' }
}

/** Eine neue Session ab dem Klick: alle Schritte, der erste läuft. */
export function startBuild(now: number, name?: string): Build {
  const started = build(['folder', 'started', 'found', 'connecting', 'drawing'], true, now)
  return name ? { ...started, name } : started
}

/** Eine vorhandene Session öffnen: nur die beiden Schritte des Terminals. */
export function attachBuild(now: number): Build {
  return build(['connecting', 'drawing'], false, now)
}

/** `key` läuft, alle Schritte davor sind fertig. Ein Schritt geht nie zurück. */
export function reach(current: Build, key: StepKey, now: number): Build {
  const index = current.steps.findIndex((step) => step.key === key)
  if (index < 0 || current.failure !== undefined) return current
  if (current.steps[index]!.state !== 'open') return current
  const steps = current.steps.map((step, at): Step => {
    if (at < index) {
      return step.state === 'done' ? step : { ...step, state: 'done', startedAt: step.startedAt ?? now, endedAt: now }
    }
    return at === index ? { key, state: 'running', startedAt: now } : step
  })
  return { ...current, steps }
}

/**
 * Der Start hat die ID. Hängt das Fenster die Session schon an, weil sie im
 * Hintergrund läuft, gehen die Schritte des Starts mit dem Stand dieses
 * Terminals weiter. Das Getippte beider bleibt.
 */
export function continueWith(start: Build, attach: Build | undefined, now: number): Build {
  const connecting = reach(start, 'connecting', now)
  if (!attach) return connecting
  const merged: Build = {
    ...connecting,
    waking: attach.waking,
    ...(attach.service ? { service: true } : {}),
    typed: start.typed + attach.typed
  }
  if (isComplete(attach)) return finish(merged, now)
  const drawing = attach.steps.find((step) => step.key === 'drawing')
  return drawing?.state === 'running' ? reach(merged, 'drawing', now) : merged
}

/** Das Bild steht: alles fertig. */
export function finish(current: Build, now: number): Build {
  if (current.failure !== undefined) return current
  const steps = current.steps.map((step): Step =>
    step.state === 'done' ? step : { ...step, state: 'done', startedAt: step.startedAt ?? now, endedAt: now })
  return { ...current, steps }
}

/** Der laufende Schritt scheitert mit `message`. */
export function fail(current: Build, message: string, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.state === 'running' ? { ...step, state: 'failed', endedAt: now } : step)
  return { ...current, steps, failure: message }
}

export function isComplete(current: Build): boolean {
  return current.steps.every((step) => step.state === 'done')
}

/**
 * Der Text eines Schritts in seiner Form: laufend (auch noch offen), fertig
 * oder gescheitert. Wartet `claude` beim Zeichnen auf den Dienst oder weckt die
 * Session, sagt der laufende Schritt das.
 */
export function stepLabel(step: Step, current: Pick<Build, 'waking' | 'service'>): string {
  const steps = m().start.steps
  if (step.key === 'drawing' && step.state === 'running') {
    if (current.service) return steps.service
    if (current.waking) return steps.waking
  }
  const forms = steps[step.key]
  return step.state === 'done' ? forms.done : step.state === 'failed' ? forms.failed : forms.running
}

/** Die eine Zeile für den laufenden oder gescheiterten Schritt, wie sie Kachel und Ansage zeigen. */
export function stepLine(current: Build): string {
  const step = currentStep(current)
  if (!step) return ''
  const label = stepLabel(step, current)
  return step.state === 'failed' ? label : `${label} …`
}

/** Der Schritt bekommt seinen Zug in der Schlange: Seine Uhr beginnt jetzt. */
export function startClock(current: Build, key: StepKey, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.key === key && step.state === 'running' ? { ...step, startedAt: now } : step)
  return { ...current, steps }
}

/** Der Schritt, der gerade läuft oder scheiterte. */
export function currentStep(current: Build): Step | undefined {
  return current.steps.find((step) => step.state === 'running' || step.state === 'failed')
}

/**
 * Die Schritte, die zu sehen sind: alle, von Anfang an. Keine Zeile kommt
 * oder geht während des Aufbaus, keine darunter springt (T6).
 */
export function shownSteps(current: Build): Step[] {
  return current.steps
}

const secondsFormats = new Map<string, Intl.NumberFormat>()

/** Sekunden mit einer Nachkommastelle in der Sprache der App: „1,5“ / „1.5“. */
function seconds(value: number): string {
  const locale = currentLocale()
  let format = secondsFormats.get(locale)
  if (!format) {
    format = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    secondsFormats.set(locale, format)
  }
  return format.format(value)
}

/** Die Dauer, sobald ein Schritt länger als 1 s läuft oder lief. */
export function stepDuration(step: Step, now: number): string | undefined {
  if (step.startedAt === undefined || step.state === 'open') return undefined
  const ms = (step.endedAt ?? now) - step.startedAt
  return ms > SHOW_DURATION_MS ? `${seconds(ms / 1_000)} s` : undefined
}

/** Der Aufbau läuft seit dem Klick schon länger als 8 s und ist nicht fertig. */
export function isSlow(current: Build, now: number): boolean {
  return currentStep(current)?.state === 'running' && now - current.startedAt > SLOW_MS
}

/**
 * Eine Taste, solange das Terminal noch nicht steht: druckbare Zeichen und
 * Enter sammeln, Rücktaste nimmt das letzte weg. Alles andere bleibt, wie es
 * ist; auch Esc bricht nichts ab.
 */
export function typeAhead(typed: string, key: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): string {
  // Strg+Alt zusammen ist AltGr unter Windows: `@ { } [ ] \ | ~ €`.
  if (key.metaKey || (key.ctrlKey !== key.altKey)) return typed
  if (key.key === 'Backspace') return [...typed].slice(0, -1).join('')
  if (key.key === 'Enter') return `${typed}\n`
  return [...key.key].length === 1 ? typed + key.key : typed
}
