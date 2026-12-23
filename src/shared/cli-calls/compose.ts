/**
 * Die Zusammensetzung eines Aufrufs (cli-aufrufe/02, ADR 0045): rein, für Start und Vorschau dieselbe. Folge:
 * Protokolleinträge und Richtlinieneinträge (Vorgabe oder Abweichung), die Abbildung des gewählten Profils
 * (cli-aufrufe/28) und die Werte je Aufruf in der Folge des Katalogs, dann Zusatzargumente (mit gefüllten
 * Vorlagenvariablen auf jedem Weg, cli-aufrufe/35, Q26); Umgebung aus Zusatzvariablen und zuletzt Protokollvariablen, damit keine
 * Zusatzvariable sie verdeckt. Ergebnis `CallPlan` oder ein Grund, nie eine Ausnahme.
 */
import type { Refused } from '../file-problem'
import { CLI_CALL_PATHS, cliCallPath } from './catalog'
import { profileOverridesProblem, effectiveProfile } from './profile-overrides'
import { extraArgsProblem } from './extras'
import { fillExtras } from './template'
import { hasNul, valueProblem } from './values'
import { isRecord } from '../util/as-object'
import type { ComposedInput } from '../prompts/compose'
import type { CallEntry, CallPath, CallPlan, CallValue, CliCallReason, PathOverrides, PerCall } from './types'

export { extraProblems, extraStates } from './extras'

type Composed<T> = T | Refused<CliCallReason>
const refuse = (reason: CliCallReason): Refused<CliCallReason> => ({ reason })

/** Ein Variablenname, wie ihn jede Plattform nimmt. */
const VARIABLE_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
/** Minimaps eigene Variablen (`shared/env-catalog.ts`) setzt nur Minimap. */
const OWN_VARIABLE = /^MINIMAP_/i

/**
 * Variablen, die Minimap selbst setzt (Tokens, Tür, Endpunkt, `CODEX_HOME` …): die Variablen aller Wege, gleich
 * welcher Weg; keine Zusatzvariable darf sie setzen.
 */
const FIXED_VARIABLES = new Set(
  CLI_CALL_PATHS.flatMap((path) => path.entries)
    .filter((entry) => entry.kind === 'env' && entry.name !== '*')
    .map((entry) => entry.name.toUpperCase())
)

/** Wer einen Eintrag setzen darf: Abweichungen nur `policy`, Werte je Aufruf nur `call` und `perCall`. */
function checkSetter(entry: CallEntry | undefined, role: 'policy' | 'call'): CliCallReason | 'unknown' | undefined {
  if (!entry) return 'unknown'
  if (role === 'call' && entry.perCall) return undefined
  return entry.role === role ? undefined : 'flag-locked'
}

/** Der Wert eines Eintrags, der die Eingabe nimmt (`takes`): ihr Text oder ihr Schema; leer entfällt er. */
function takenValue(entry: CallEntry, input: ComposedInput | undefined): CallValue {
  const value = entry.takes === 'schema' ? input?.schema : input?.value
  return value ? { value } : 'absent'
}

type Effective = Map<string, CallValue>

/** Die Abweichungen (nur `policy`); eine für einen Eintrag, den der Katalog nicht mehr kennt, wirkt nicht. */
function applyOverrides(byId: Map<string, CallEntry>, effective: Effective, overrides: PathOverrides) {
  for (const [id, value] of Object.entries(overrides.entries ?? {})) {
    const problem = checkSetter(byId.get(id), 'policy')
    if (problem === 'flag-locked') return problem
    if (!problem) effective.set(id, value)
  }
  return undefined
}

/** Die Werte je Aufruf (nur `call` und `perCall`); ein unbekannter Eintrag ist ein ungültiger Wert. */
function applyValues(byId: Map<string, CallEntry>, effective: Effective, values: PerCall['values']) {
  for (const [id, value] of Object.entries(values)) {
    const problem = checkSetter(byId.get(id), 'call')
    if (problem) return problem === 'unknown' ? 'value-invalid' : problem
    effective.set(id, value)
  }
  return undefined
}

/**
 * Die Werte des gewählten Profils aus der Abbildung des Wegs mit ihren Abweichungen (cli-aufrufe/29); ein Profil, das
 * er nicht anbietet, ist ungültig, eine Abweichung auf einem festen Wert `flag-locked`.
 */
function applyProfile(
  byId: Map<string, CallEntry>,
  effective: Effective,
  path: CallPath,
  overrides: PathOverrides,
  profile: PerCall['profile']
) {
  if (!profile) return undefined
  const problem = profileOverridesProblem(path.id, profile.id, overrides)
  if (problem) return problem
  const values = effectiveProfile(path.id, profile, overrides)
  return values ? applyValues(byId, effective, values) : 'value-invalid'
}

/** Der wirksame Wert je Eintrag: Vorgabe, Abweichung (nur `policy`), Profil oder Wert je Aufruf (nur `call`). */
function effectiveValues(
  path: CallPath,
  overrides: PathOverrides,
  perCall: Pick<PerCall, 'values' | 'profile'>,
  input?: ComposedInput
): Composed<Effective> {
  const byId = new Map(path.entries.map((entry) => [entry.id, entry]))
  const effective: Effective = new Map(path.entries.map((entry) => [entry.id, entry.default]))
  const problem =
    applyOverrides(byId, effective, overrides) ??
    applyProfile(byId, effective, path, overrides, perCall.profile) ??
    applyValues(byId, effective, perCall.values)
  if (problem) return refuse(problem)
  for (const entry of path.entries) if (entry.takes) effective.set(entry.id, takenValue(entry, input))
  return [...effective.values()].some(hasNul) ? refuse('value-invalid') : effective
}

const text = (value: CallValue | undefined): string | undefined =>
  typeof value === 'object' && typeof value.value === 'string' ? value.value : undefined

/**
 * Legt einen Wert unter seinen Namen; ein Punkt trennt Ebenen (`permissions.ask`). Zwei Einträge mit demselben
 * Namen ergeben eine Liste aus beiden, in der Folge des Katalogs (die Werkzeuge des Servers in `permissions.allow`).
 */
function place(settings: Record<string, unknown>, name: string, value: unknown) {
  const [head, ...rest] = name.split('.')
  const key = head!
  if (rest.length) {
    const inner = settings[key]
    const level: Record<string, unknown> = isRecord(inner) ? inner : {}
    settings[key] = level
    place(level, rest.join('.'), value)
  } else settings[key] = key in settings ? [settings[key], value].flat() : value
}

/** Das JSON von `--settings` aus den Einträgen `settings-key`; ein Wert, der kein JSON ist, ist ungültig. */
function settingsJson(path: CallPath, effective: Map<string, CallValue>): Composed<string> {
  const settings: Record<string, unknown> = {}
  for (const entry of path.entries) {
    if (entry.kind !== 'settings-key') continue
    const value = text(effective.get(entry.id))
    if (value === undefined) continue
    try {
      place(settings, entry.name, JSON.parse(value))
    } catch {
      return refuse('value-invalid')
    }
  }
  return JSON.stringify(settings)
}

/** Ein Flag mit Wert in einem (`joined`) oder zwei Argumenten; Wörter (`argument`) ohne Namen. */
function flagArgs(entry: CallEntry, value: CallValue | undefined, settings: string): string[] {
  if (entry.gathers) return [entry.name, settings]
  if (value === undefined || value === 'absent') return []
  const words = value === 'present' ? [] : [value.value].flat()
  if (entry.kind === 'argument') return words
  if (entry.joined) return [entry.name + '=' + words.join(',')]
  return [entry.name, ...words]
}

/** Codex `-c name=wert`: der Wert steht schon als JSON-Text im Eintrag. */
function configArgs(entry: CallEntry, value: CallValue | undefined): string[] {
  const json = text(value)
  return json === undefined ? [] : ['-c', entry.name + '=' + json]
}

/** Die Einträge `rpc` mit ihrem Wert, nur lesend (Q7); `undefined` bei Wegen ohne solche Einträge. */
function rpcValues(path: CallPath, effective: Map<string, CallValue>): Record<string, string> | undefined {
  const entries = path.entries.filter((entry) => entry.kind === 'rpc')
  if (!entries.length) return undefined
  return Object.fromEntries(
    entries.flatMap((entry) => {
      const value = text(effective.get(entry.id))
      return value === undefined ? [] : [[entry.name, value]]
    })
  )
}

/** Die Argumente der Einträge; die Eingabe (`takes: 'input'`) steht hinten, nach den Zusatzargumenten. */
function entryArgs(path: CallPath, effective: Map<string, CallValue>): Composed<{ head: string[]; tail: string[] }> {
  const settings = settingsJson(path, effective)
  if (typeof settings !== 'string') return settings
  const head: string[] = []
  const tail: string[] = []
  for (const entry of path.entries) {
    if (entry.kind === 'config') head.push(...configArgs(entry, effective.get(entry.id)))
    if (entry.kind !== 'flag' && entry.kind !== 'argument') continue
    const drop = entry.dropWith
    if (drop && text(effective.get(drop.entry)) === drop.value) continue
    ;(entry.takes === 'input' ? tail : head).push(...flagArgs(entry, effective.get(entry.id), settings))
  }
  return { head, tail }
}

/**
 * Der Grund gegen eine Abweichung eines Eintrags: `unknown` für einen Eintrag, den der Weg nicht kennt, `flag-locked`
 * für einen festen oder je Aufruf gesetzten, sonst `valueProblem` (Form der Vorgabe, NUL, JSON).
 */
export function entryProblem(pathId: string, id: string, value: CallValue): CliCallReason | 'unknown' | undefined {
  const entry = cliCallPath(pathId)?.entries.find((candidate) => candidate.id === id)
  const setter = checkSetter(entry, 'policy')
  if (setter || !entry) return setter ?? 'unknown'
  return valueProblem(entry.kind, entry.default, value)
}

/** Zusatzvariablen: gültiger Name ohne NUL im Wert, nie eine Variable, die Minimap selbst setzt. */
export function variableProblem({ name, value }: { name: string; value: string }): CliCallReason | undefined {
  if (!VARIABLE_NAME.test(name) || value.includes('\0')) return 'value-invalid'
  if (FIXED_VARIABLES.has(name.toUpperCase()) || OWN_VARIABLE.test(name)) return 'flag-locked'
  return undefined
}

function environment(
  path: CallPath,
  overrides: PathOverrides,
  own: PerCall['env']
): Composed<{ env: Record<string, string> }> {
  const variables = path.entries.filter((entry) => entry.kind === 'env' && entry.name !== '*')
  const fixed = new Set(variables.map((entry) => entry.name.toUpperCase()))
  const env: Record<string, string> = {}
  for (const variable of overrides.env ?? []) {
    const problem = variableProblem(variable)
    if (problem) return refuse(problem)
    env[variable.name] = variable.value
  }
  // Protokollvariablen zuletzt: nur die, die der Weg nennt.
  const protocol = Object.entries(own ?? {})
  if (protocol.some(([name, value]) => !fixed.has(name.toUpperCase()) || value.includes('\0')))
    return refuse('value-invalid')
  return { env: { ...env, ...Object.fromEntries(protocol) } }
}

/** Ob es den Weg auf diesem System (`<plattform>-<arch>`) gibt; ohne `systems` überall. */
export function pathSupported(pathId: string, system: string | undefined): boolean {
  const path = cliCallPath(pathId)
  if (!path) return false
  return !path.systems || (system !== undefined && path.systems.includes(system))
}

/**
 * Setzt den Aufruf eines Wegs zusammen. Zuerst füllt er Vorlagenvariablen in Zusatzargumenten und Zusatzvariablen
 * (`fillExtras`, Q26): Eine, die der Weg nicht kennt, ergibt ihren Grund; leer gewordene fallen weg; geprüft wird
 * danach.
 */
export function composeCall(pathId: string, given: PathOverrides, perCall: PerCall): Composed<CallPlan> {
  const path = cliCallPath(pathId)
  if (!path || !pathSupported(pathId, perCall.system)) return refuse('path-unsupported')
  const filled = fillExtras(path, given, perCall.template, perCall.values)
  if (filled.unavailable) return refuse(filled.unavailable.reason)
  return composeFilled(pathId, filled.overrides, perCall)
}

/** Wie `composeCall`, mit schon gefüllten Zusätzen (die Vorschau füllt selbst, um Nicht-Verfügbares zu nennen). */
export function composeFilled(pathId: string, overrides: PathOverrides, perCall: PerCall): Composed<CallPlan> {
  const path = cliCallPath(pathId)
  if (!path || !pathSupported(pathId, perCall.system)) return refuse('path-unsupported')
  const { input } = perCall
  // Ein Weg mit Eingabe braucht eine, einer ohne nimmt keine; „kein Prompt“ ist ein leerer Wert.
  if (input?.kind !== path.input) return refuse('value-invalid')
  const effective = effectiveValues(path, overrides, perCall, input)
  if ('reason' in effective) return effective
  const args = entryArgs(path, effective)
  if ('reason' in args) return args
  const extra = overrides.extra ?? []
  const extraProblem = extraArgsProblem(path, extra, perCall.help)
  if (extraProblem) return refuse(extraProblem)
  const variables = environment(path, overrides, perCall.env)
  if ('reason' in variables) return variables
  const { id, provider, mode } = path
  // Nimmt ein Eintrag die Eingabe, geht nichts auf stdin.
  const stdin = path.entries.some((entry) => entry.takes === 'input') ? '' : (input?.value ?? '')
  const rpc = rpcValues(path, effective)
  const plan = { path: id, provider, mode, args: [...args.head, ...extra, ...args.tail], env: variables.env, stdin }
  return rpc ? { ...plan, rpc } : plan
}

/**
 * Die Pflichtliste für `--help` aus der wirksamen Zusammensetzung: alle Flags außer den entfernten Richtlinienwerten.
 * Werte je Aufruf gehören dazu, weil jeder Aufruf sie setzen kann; ein entferntes `--safe-mode` wird nicht verlangt.
 */
export function requiredFlags(pathId: string, overrides: PathOverrides): string[] | undefined {
  const path = cliCallPath(pathId)
  if (!path) return undefined
  const effective = effectiveValues(path, overrides, { values: {} })
  if ('reason' in effective) return undefined
  return path.entries.flatMap((entry) => {
    if (entry.kind !== 'flag' || entry.help === false) return []
    const perCall = entry.role === 'call' || entry.perCall || entry.takes
    if (!perCall && effective.get(entry.id) === 'absent') return []
    return [entry.help ?? entry.name]
  })
}
