/**
 * Der Aufbau einer Session, vom Klick auf „Neue Session“ oder vom Öffnen bis
 * zum ersten ruhigen Bild des Terminals: Schritte mit Zustand und Zeiten.
 * Reine Funktionen, die Zeit kommt von außen.
 */
import type { HostInfo } from '../../../shared/host'
import type { SessionStatus } from '../../../shared/session'
import type { CopyNote, StartPhase } from '../../../shared/session-progress'
import type { SetupOrigin } from '../../../shared/git/worktree-setup'
import { currentLocale, m } from '../composables/use-i18n'

export type StepKey = 'worktree' | 'copying' | 'setup' | 'folder' | 'started' | 'found' | 'connecting' | 'drawing'
/**
 * `skipped`: gescheitert, mit „Trotzdem starten“ übergangen (worktree-management/06).
 * `asking`: Die Befehle der Vorbereitung warten auf Zustimmung; `declined`: mit
 * „Ohne Vorbereitung starten“ übergangen (Spec Q34). `incomplete`: Anlegen
 * scheiterte, der Worktree steht aber halb; „Entfernen“ oder „Erneut anlegen“
 * (worktree-management/17). `cancelled`: mit „Abbrechen“ beendet (worktree-management/19, `start-cancel.ts`).
 */
export type StepState =
  | 'open'
  | 'running'
  | 'done'
  | 'failed'
  | 'skipped'
  | 'asking'
  | 'declined'
  | 'incomplete'
  | 'cancelled'

export interface StartStep {
  key: StepKey
  state: StepState
  startedAt?: number
  endedAt?: number
}

type Step = StartStep

export interface Build {
  /** Bis zum ausdrücklichen „Neu verbinden“ bleibt der Helfer aus (terminal/39). */
  restartBlocked?: true
  steps: Step[]
  /** Seit dem Klick oder dem Öffnen: „Das dauert länger als üblich.“ zählt ab hier. */
  startedAt: number
  /** Eine neue Session: Sie heißt bis zum ersten Bild „startet“. */
  fresh: boolean
  /** Der gewünschte Name einer neuen Session. Er gilt, bis sie einen Titel hat. */
  name?: string
  /** Der Status, den eine neue Session wohl bekommt: Bis sie einen hat, steht ihre Kachel dort. */
  expected?: SessionStatus
  /** Claude Code weckt eine ruhende Session („Session is starting“). */
  waking: boolean
  /** Der Hintergrund-Dienst von Claude Code startet erst („Starting background service…“). */
  service?: boolean
  /** Vor dem ersten Bild Getipptes. Es kommt danach als Eingefügtes an. */
  typed: string
  /** Warum der laufende Schritt scheiterte; bei `asking` die Befehle, zeilenweise. */
  failure?: string
  /** Die Ausgabe der Befehle, die den neuen Worktree vorbereiten (worktree-management/06); das Ende zählt. */
  output?: string
  /** Nach der Vorbereitung eines Worktrees zählt „Das dauert länger als üblich.“ erst ab hier. */
  slowSince?: number
  /** Git's erste Zeile, als Anlegen scheiterte (worktree-management/17); zugeklappt unter dem Schritt. */
  gitMessage?: string
  /** „Abbrechen“ ist geklickt, der Hauptprozess bricht gerade ab (worktree-management/19). */
  cancelling?: true
  /** Bei `asking`: woher die Befehle kommen, als Beschriftung über ihnen (worktree-management/19). */
  setupOrigins?: SetupOrigin[]
  /** Es gab nichts zu kopieren: „Nichts zu kopieren“ statt „Dateien kopiert“ (worktree-management/25). */
  nothingToCopy?: true
  /** Die Datei des Tickets ließ sich nicht kopieren (worktree-management/25); „Dateien kopieren“ endet übergangen. */
  notCopied?: string
}

/** Ab dann zeigt ein Schritt, wie lange er schon läuft. */
const SHOW_DURATION_MS = 1_000
/** Ab dann kommt „Das dauert länger als üblich.“ */
const SLOW_MS = 8_000

/** Die Schritte der Vorbereitung; nur sie lassen sich mit „Trotzdem starten“ übergehen. */
const PREPARATION: readonly StepKey[] = ['copying', 'setup']

/** Was ein Fortschritt aus dem Hauptprozess beginnen lässt. */
export const stepOfPhase: Record<StartPhase, StepKey> = {
  worktree: 'worktree',
  copying: 'copying',
  setup: 'setup',
  preparing: 'folder',
  launching: 'started',
  discovering: 'found'
}

function build(keys: StepKey[], fresh: boolean, now: number): Build {
  const steps = keys.map((key, index): Step =>
    index === 0 ? { key, state: 'running', startedAt: now } : { key, state: 'open' }
  )
  return { steps, startedAt: now, fresh, waking: false, typed: '' }
}

/**
 * Die Schritte vor dem Start in einem neuen Worktree: anlegen
 * (worktree-management/04), Dateien kopieren und, wenn es Befehle gibt,
 * vorbereiten (worktree-management/06).
 */
function worktreeKeys(worktree: { kind: string; prepares?: boolean | undefined } | undefined): StepKey[] {
  if (worktree?.kind !== 'new') return []
  return worktree.prepares ? ['worktree', 'copying', 'setup'] : ['worktree', 'copying']
}

/**
 * Eine neue Session ab dem Klick: alle Schritte, der erste läuft. Mit erstem
 * Auftrag wird sie wohl „läuft“, sonst „frei“: Dort steht ihre Kachel. In
 * einem neuen Worktree stehen seine Schritte vorn.
 */
export function startBuild(
  now: number,
  request?: {
    name?: string
    prompt?: string
    worktree?: { kind: string; prepares?: boolean | undefined } | undefined
  }
): Build {
  const keys: StepKey[] = ['folder', 'started', 'found', 'connecting', 'drawing']
  const started: Build = {
    ...build([...worktreeKeys(request?.worktree), ...keys], true, now),
    expected: request?.prompt?.trim() ? 'running' : 'free'
  }
  return request?.name ? { ...started, name: request.name } : started
}

/** Eine vorhandene Session öffnen: nur die beiden Schritte des Terminals. */
export function attachBuild(now: number): Build {
  return build(['connecting', 'drawing'], false, now)
}

/**
 * Die Schritte, wie der Hauptprozess die Vorbereitung tatsächlich fand
 * (worktree-management/06): Die Vorhersage kommt aus dem Hauptordner, die
 * Befehle aus dem Worktree. Beginnt „Worktree wird vorbereitet“ ohne
 * Vorhersage, steht der Schritt vor dem Startordner; kam er nie, fällt er weg,
 * statt als „Worktree vorbereitet“ dazustehen.
 */
function actualSteps(steps: Step[], key: StepKey): Step[] {
  if (key === 'setup' && !steps.some((step) => step.key === 'setup')) {
    const folder = steps.findIndex((step) => step.key === 'folder')
    return folder < 0 ? steps : [...steps.slice(0, folder), { key: 'setup', state: 'open' }, ...steps.slice(folder)]
  }
  if (key === 'folder') return steps.filter((step) => step.key !== 'setup' || step.state !== 'open')
  return steps
}

/** `key` läuft, alle Schritte davor sind fertig. Ein Schritt geht nie zurück. */
export function reach(base: Build, key: StepKey, now: number): Build {
  if (base.failure !== undefined) return base
  const current = { ...base, steps: actualSteps(base.steps, key) }
  const index = current.steps.findIndex((step) => step.key === key)
  if (index < 0 || current.steps[index]!.state !== 'open') return base
  const steps = current.steps.map((step, at): Step => {
    if (at < index) return isSettled(step) ? step : settle(step, current, now)
    return at === index ? { key, state: 'running', startedAt: now } : step
  })
  // Die Vorbereitung darf dauern: Danach zählt der Rest des Aufbaus von vorn.
  const prepared = key === 'folder' && current.steps.some((step) => PREPARATION.includes(step.key))
  return prepared ? { ...current, steps, slowSince: now } : { ...current, steps }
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
    ...(attach.restartBlocked && { restartBlocked: true }),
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
  const steps = current.steps.map((step): Step => (isSettled(step) ? step : settle(step, current, now)))
  return { ...current, steps }
}

/**
 * Ein Schritt ist fertig. „Dateien kopieren“ ohne die Datei des Tickets gilt
 * als gescheitert und übergangen: Der Start ging weiter (worktree-management/25).
 */
function settle(step: Step, current: Pick<Build, 'notCopied'>, now: number): Step {
  const state = step.key === 'copying' && current.notCopied !== undefined ? 'skipped' : 'done'
  return { ...step, state, startedAt: step.startedAt ?? now, endedAt: now }
}

/**
 * Was beim Kopieren herauskam (worktree-management/25), in beliebiger
 * Reihenfolge zu den Schritten: Ist „Dateien kopieren“ schon fertig und fehlt
 * die Datei des Tickets, gilt der Schritt nachträglich als übergangen.
 */
export function noteCopy(current: Build, note: CopyNote, now: number): Build {
  if (note === 'nothing') return { ...current, nothingToCopy: true }
  const steps = current.steps.map((step): Step =>
    step.key === 'copying' && step.state === 'done' ? settle(step, note, step.endedAt ?? now) : step
  )
  return { ...current, steps, notCopied: note.notCopied }
}

/** Fertig, übergangen oder abgebrochen: Ein solcher Schritt ändert sich nicht mehr. */
const isSettled = (step: Pick<Step, 'state'>): boolean =>
  step.state === 'done' || step.state === 'skipped' || step.state === 'declined' || step.state === 'cancelled'

/**
 * „Trotzdem starten“ nach einer gescheiterten Vorbereitung (worktree-management/06)
 * oder „Ohne Vorbereitung starten“ vor nicht zugelassenen Befehlen (Q34): Der
 * Schritt und die Vorbereitung danach gelten als übergangen, der Start geht
 * mit „Startordner wird geprüft“ weiter. Die Ausgabe bleibt.
 */
export function startAnyway(current: Build, now: number): Build {
  const failed = current.steps.findIndex(
    (step) => step.state === 'failed' || step.state === 'asking' || step.state === 'cancelled'
  )
  if (failed < 0 || !PREPARATION.includes(current.steps[failed]!.key)) return current
  const stopped = current.steps[failed]!.state
  // Abgebrochen (worktree-management/19): Der Schritt bleibt so, die Vorbereitung danach gilt als übergangen.
  const state: StepState = stopped === 'failed' ? 'skipped' : 'declined'
  const steps = current.steps.map((step, at): Step =>
    (at > failed || (at === failed && stopped !== 'cancelled')) && PREPARATION.includes(step.key)
      ? { ...step, state, startedAt: step.startedAt ?? now, endedAt: step.endedAt ?? now }
      : step
  )
  const next: Build = { ...current, steps }
  delete next.failure
  return reach(next, 'folder', now)
}

/** So viel Ausgabe der Vorbereitung behält die Oberfläche höchstens (Zeichen, das Ende zählt). */
const OUTPUT_LIMIT = 64_000

/** Ausgabe der Vorbereitung dazu; die Oberfläche behält nur das Ende. */
export function addOutput(current: Build, text: string, limit = OUTPUT_LIMIT): Build {
  const output = (current.output ?? '') + text
  return { ...current, output: output.length > limit ? output.slice(output.length - limit) : output }
}

/**
 * Anlegen scheiterte, der Worktree steht aber halb (worktree-management/17):
 * „Worktree anlegen“ heißt „Worktree unvollständig“, der Grund darunter.
 */
export function incomplete(current: Build, message: string, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.key === 'worktree' && step.state === 'running' ? { ...step, state: 'incomplete', endedAt: now } : step
  )
  if (!steps.some((step) => step.state === 'incomplete')) return fail(current, message, now)
  return { ...current, steps, failure: message }
}

/** Git's erste Zeile zum gescheiterten Schritt (worktree-management/17); ohne Zeile bleibt alles. */
export function withGitMessage(current: Build, gitMessage: string | undefined): Build {
  return gitMessage === undefined ? current : { ...current, gitMessage }
}

/** Zeigt der Schritt die zugeklappte Zeile von Git? Ein gescheitertes oder halbes Anlegen, wenn Git eine gab. */
export function showsGitMessage(step: Pick<Step, 'key' | 'state'>, current: Pick<Build, 'gitMessage'>): boolean {
  return (step.state === 'failed' || step.state === 'incomplete') && !!current.gitMessage
}

/** Der laufende Schritt scheitert mit `message`. */
export function fail(current: Build, message: string, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.state === 'running' ? { ...step, state: 'failed', endedAt: now } : step
  )
  return { ...current, steps, failure: message }
}

/**
 * Die Vorbereitung fragt nach ihren Befehlen (Q34): „Worktree wird
 * vorbereitet“ wartet auf den Nutzer, die Befehle stehen zeilenweise darunter.
 */
export function ask(current: Build, commands: readonly string[], now: number): Build {
  const asking = reach(current, 'setup', now)
  const steps = asking.steps.map((step): Step => (step.key === 'setup' ? { ...step, state: 'asking' } : step))
  return { ...asking, steps, failure: commands.join('\n') }
}

/** „Ausführen“ (Q34): Die Vorbereitung läuft jetzt, ihre Uhr beginnt neu. */
export function runSetup(current: Build, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.key === 'setup' && step.state === 'asking' ? { key: 'setup', state: 'running', startedAt: now } : step
  )
  const next: Build = { ...current, steps, slowSince: now }
  delete next.failure
  return next
}

export function isComplete(current: Build): boolean {
  return current.steps.every(isSettled)
}

/**
 * Das Terminal einer Session ist erst zu sehen, wenn sein Bild steht; ohne Aufbau gleich. Bis
 * dahin zeigt die Ansicht die Schritte des Aufbaus (`StartSteps.vue`).
 */
export function isShown(build: Build | undefined): boolean {
  return !build || isComplete(build)
}

/**
 * Der Text eines Schritts in seiner Form: laufend (auch noch offen), fertig
 * oder gescheitert. Wartet `claude` beim Zeichnen auf den Dienst oder weckt die
 * Session, sagt der laufende Schritt das.
 */
export function stepLabel(
  step: Pick<Step, 'key' | 'state'>,
  current: Pick<Build, 'waking' | 'service' | 'nothingToCopy' | 'notCopied'>
): string {
  const steps = m().start.steps
  if (step.key === 'drawing' && step.state === 'running') {
    if (current.service) return steps.service
    if (current.waking) return steps.waking
  }
  if (step.state === 'asking') return steps.setupAsking
  if (step.state === 'declined') return steps.setupDeclined
  if (step.state === 'incomplete') return steps.worktreeIncomplete
  if (step.state === 'cancelled') return cancelledLabel(step.key)
  const copied = copyLabel(step, current)
  if (copied !== undefined) return copied
  const forms = steps[step.key]
  if (step.state === 'done') return forms.done
  return step.state === 'failed' || step.state === 'skipped' ? forms.failed : forms.running
}

/** „Dateien kopieren“, wenn nichts zu kopieren war oder die Datei des Tickets fehlt (worktree-management/25). */
function copyLabel(step: Pick<Step, 'key' | 'state'>, current: Pick<Build, 'nothingToCopy' | 'notCopied'>) {
  if (step.key !== 'copying') return undefined
  if (step.state === 'skipped' && current.notCopied !== undefined)
    return m().start.steps.copying.notCopied(current.notCopied)
  return step.state === 'done' && current.nothingToCopy ? m().start.steps.copying.nothing : undefined
}

/** Ein abgebrochener Schritt (worktree-management/19); abbrechen lassen sich nur Anlegen, Kopieren, Vorbereiten. */
function cancelledLabel(key: StepKey): string {
  const { cancelled } = m().start.steps
  return key === 'worktree' || key === 'copying' || key === 'setup' ? cancelled[key] : m().start.steps.state.cancelled
}

/**
 * Die Zeile eines Schritts, wie Liste, Kachel und Ansage sie zeigen: Ein
 * laufender endet auf „…“. Nur hier wird sie formatiert.
 */
export function stepText(
  step: Pick<Step, 'key' | 'state'>,
  current: Pick<Build, 'waking' | 'service' | 'nothingToCopy' | 'notCopied'>
): string {
  const label = stepLabel(step, current)
  return step.state === 'running' ? `${label} …` : label
}

/** Die eine Zeile für den laufenden oder gescheiterten Schritt, wie sie Kachel und Ansage zeigen. */
export function stepLine(current: Build): string {
  const step = currentStep(current)
  return step ? stepText(step, current) : ''
}

/** Ohne Aufbau: Das Terminal verbindet sich gerade. */
export function connectingLine(): string {
  return stepText({ key: 'connecting', state: 'running' }, { waking: false })
}

/**
 * Was die Kachel nach einem gescheiterten Aufbau zeigt. Scheiterte das
 * Anhängen (Verbinden oder Laden), steht dort kurz „Verbinden gescheitert“,
 * sonst der gescheiterte Schritt. Die einzige Stelle, die das unterscheidet.
 */
export function failureLine(current: Build): string {
  const key = currentStep(current)?.key
  return key === 'connecting' || key === 'drawing' ? m().environment.tile.connectFailed : stepLine(current)
}

/** Der Schritt bekommt seinen Zug in der Schlange: Seine Uhr beginnt jetzt. */
export function startClock(current: Build, key: StepKey, now: number): Build {
  const steps = current.steps.map((step): Step =>
    step.key === key && step.state === 'running' ? { ...step, startedAt: now } : step
  )
  return { ...current, steps }
}

/** Der Schritt, der gerade läuft, scheiterte oder auf den Nutzer wartet. */
export function currentStep(current: Build): Step | undefined {
  return current.steps.find(
    (step) =>
      step.state === 'running' ||
      step.state === 'failed' ||
      step.state === 'asking' ||
      step.state === 'incomplete' ||
      step.state === 'cancelled'
  )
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

/**
 * Der Aufbau läuft seit dem Klick schon länger als 8 s und ist nicht fertig.
 * Die Vorbereitung eines Worktrees darf dauern: Eine Installation braucht Minuten.
 */
export function isSlow(current: Build, now: number): boolean {
  const step = currentStep(current)
  return step?.state === 'running' && step.key !== 'setup' && now - (current.slowSince ?? current.startedAt) > SLOW_MS
}

/** Zeigt der Schritt die aufklappbare Ausgabe? Die Vorbereitung, sobald sie begann. */
export function showsOutput(step: Pick<Step, 'key' | 'state'>, current: Pick<Build, 'output'>): boolean {
  return step.key === 'setup' && step.state !== 'open' && !!current.output
}

/** Was sich unter einem Schritt aufklappen lässt (höchstens eins): die Ausgabe der Vorbereitung oder Git's Zeile. */
export function stepDetails(
  step: Pick<Step, 'key' | 'state'>,
  current: Pick<Build, 'output' | 'gitMessage'>
): { key: 'output' | 'gitMessage'; text: string }[] {
  if (showsOutput(step, current)) return [{ key: 'output', text: current.output ?? '' }]
  if (showsGitMessage(step, current)) return [{ key: 'gitMessage', text: current.gitMessage ?? '' }]
  return []
}

type KeyPress = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }

/** Wie die Tastatur des Systems vor dem ersten Bild zählt: Werte, keine Abfragen je System. */
interface TypeAheadKeys {
  /** Die Wahltaste allein gibt Zeichen (macOS, deutsche Tastatur: `@ [ ] { } |`). */
  optionComposes: boolean
  /** Mit welcher Taste „V“ einfügt. */
  pasteWith: 'metaKey' | 'ctrlKey'
}

export function typeAheadKeysFor(host: Pick<HostInfo, 'id'>): TypeAheadKeys {
  return host.id === 'darwin'
    ? { optionComposes: true, pasteWith: 'metaKey' }
    : { optionComposes: false, pasteWith: 'ctrlKey' }
}

const OTHER_KEYS = typeAheadKeysFor({ id: 'win32' })

/**
 * Eine Taste, solange das Terminal noch nicht steht: druckbare Zeichen und
 * Enter sammeln, Rücktaste nimmt das letzte weg. Alles andere bleibt, wie es
 * ist; auch Esc bricht nichts ab.
 */
export function typeAhead(typed: string, key: KeyPress, keys: TypeAheadKeys = OTHER_KEYS): string {
  if (key.metaKey) return typed
  // Strg+Alt zusammen ist AltGr unter Windows: `@ { } [ ] \ | ~ €`.
  if (key.ctrlKey && !key.altKey) return typed
  if (key.altKey && !key.ctrlKey && !keys.optionComposes) return typed
  if (key.key === 'Backspace') return [...typed].slice(0, -1).join('')
  if (key.key === 'Enter') return `${typed}\n`
  return [...key.key].length === 1 ? typed + key.key : typed
}

/** Fügt diese Taste ein (Strg+V, unter macOS Cmd+V)? */
export function isPasteKey(key: KeyPress, keys: TypeAheadKeys): boolean {
  const other = keys.pasteWith === 'metaKey' ? key.ctrlKey : key.metaKey
  return key[keys.pasteWith] && !other && !key.altKey && key.key.toLowerCase() === 'v'
}

/* oxlint-disable no-control-regex -- Steuerzeichen und Antworten des Terminals */
/** Zeilenenden werden `\n`, andere Steuerzeichen fallen weg, Tab bleibt. */
export function addTyped(typed: string, text: string): string {
  return typed + text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
}

/**
 * Antworten des Terminals auf Anfragen von `claude`: DA1/DA2, DSR und
 * Cursorposition, Fokus, Modusabfrage, Farben (OSC) und DCS. Nur sie gehen
 * vor dem ersten Bild sofort durch.
 */
const TERMINAL_ANSWER =
  /^(?:\u001b\[[?>]?[\d;]*c|\u001b\[\d+(?:;\d+)?R|\u001b\[\d*n|\u001b\[[IO]|\u001b\[\??[\d;]*\$y|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001bP[^\u001b]*\u001b\\)+$/
/** Tasten als Folgen: CSI und SS3, etwa Pfeile und Funktionstasten. Sie fallen weg. */
const KEY_SEQUENCE = /\u001b(?:\[[0-?]*[ -/]*[@-~]|O.|.)?/g
const PASTE_MARK = /\u001b\[20[01]~/g
/* oxlint-enable no-control-regex */

/**
 * Was das Terminal vor dem ersten Bild schickt. Antworten des Terminals gehen
 * sofort an die Session (`send`), alles andere kommt in der Reihenfolge in den
 * Puffer: Rücktaste löscht dort, Enter wird eine Zeile, Tastenfolgen und
 * andere Steuerzeichen fallen weg. Eingefügtes bleibt mit seinen Zeilen.
 */
export function earlyInput(typed: string, data: string): { typed: string; send?: string } {
  return routeInput(false, typed, data)
}

/** Nach dem ersten Bild geht jede Eingabe unverändert zur Session, auf jedem System. */
export function routeInput(shown: boolean, typed: string, data: string): { typed: string; send?: string } {
  if (shown) return { typed, send: data }
  if (TERMINAL_ANSWER.test(data)) return { typed, send: data }
  const text = data.replace(PASTE_MARK, '').replace(KEY_SEQUENCE, '').replace(/\r\n?/g, '\n')
  let next = typed
  for (const char of text) {
    if (char === '\u007f' || char === '\b') next = [...next].slice(0, -1).join('')
    else next = addTyped(next, char)
  }
  return { typed: next }
}
