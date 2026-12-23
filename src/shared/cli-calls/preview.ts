/**
 * Die Vorschau eines Aufrufs (cli-aufrufe/08, ADR 0045): dieselbe Zusammensetzung wie der Start (`composeCall`), mit
 * zwei Ausnahmen von „gezeigt = gestartet“: Werte je Aufruf stehen als Platzhalter `<kennung>` (die Eingabe als
 * `<prompt>`), und geheime Werte (Tokens, als geheim markierte Zusatzvariablen) stehen gekürzt. Ohne Beispiel steht
 * jeder Eintrag je Aufruf mit Platzhalter da; mit einem Beispiel (`sample`) nur die, die dieser Aufruf setzt, in seiner
 * Form, so dass Einsetzen der Werte den gestarteten Aufruf ergibt. Mit einem Profil (cli-aufrufe/29) setzt seine
 * Abbildung mit ihren Abweichungen die Werte, die sie nennt; Nutzerregeln stehen als Platzhalter.
 */
import type { Refused } from '../file-problem'
import { cliCallPath } from './catalog'
import { composeFilled } from './compose'
import { PATH_CALLS } from './path-calls'
import { fillExtras, type UnavailableExtras } from './template'
import { effectiveProfile } from './profile-overrides'
import { AUTOPILOT_PATH, unattendedMode } from '../autopilot/autopilot-profile'
import type {
  CallEntry,
  CallPath,
  CallValue,
  CallValues,
  ChosenProfile,
  CliCallReason,
  PathOverrides,
  PerCall
} from './types'

interface PreviewVariable {
  name: string
  value: string
  /** Gekürzt gezeigt. */
  secret: boolean
  /** Setzt Minimap selbst; keine Zusatzvariable darf sie setzen. */
  fixed: boolean
}

interface CallPreview {
  readonly path: string
  readonly args: string[]
  /** Zusatzvariablen des Nutzers, dann Minimaps eigene. */
  readonly env: PreviewVariable[]
  /** Was der Prozess von der Umgebung erbt: alles oder nur diese Namen (Allowlist). */
  readonly inherits: 'all' | 'none' | string[]
  /** `<prompt>`, wenn die Eingabe auf stdin geht; sonst leer. */
  readonly stdin: string
  readonly rpc?: Readonly<Record<string, string>>
  /**
   * Zusätze mit einer Vorlagenvariable, die der Weg nicht kennt (Q26): Der Start lehnt mit `reason` ab; die Vorschau
   * zeigt sie nicht gefüllt, sondern nennt sie hier (Zusatzargumente nach Stelle, Zusatzvariablen nach Namen).
   */
  readonly unavailable?: UnavailableExtras
}

/** Ein Platzhalter für den Wert je Aufruf mit dieser Kennung. */
export const placeholder = (id: string) => '<' + id + '>'

/** Ein geheimer Wert Minimaps, gekürzt: lange zeigen ihren Anfang, kurze nichts. */
const shortSecret = (value: string) => (value.length >= 16 ? value.slice(0, 4) + '…' : '…')

/** In `--settings`, `-c` und RPC steht der Wert als JSON-Text; dort ist der Platzhalter ein JSON-Text. */
const asJson = (entry: CallEntry) => entry.kind === 'settings-key' || entry.kind === 'config' || entry.kind === 'rpc'

function masked(entry: CallEntry, value: CallValue): CallValue {
  if (value === 'present' || value === 'absent') return value
  const shown = asJson(entry) ? JSON.stringify(placeholder(entry.id)) : placeholder(entry.id)
  return typeof value.value === 'string' ? { value: shown } : { value: [shown] }
}

const settable = (entry: CallEntry) =>
  entry.kind !== 'env' && !entry.takes && (entry.role === 'call' || (entry.role === 'protocol' && entry.perCall))

/**
 * Die Werte je Aufruf als Platzhalter: aus dem Beispiel in seiner Form, ohne Beispiel jeder Eintrag als Wert; ohne die
 * Einträge, die das gewählte Profil setzt (die Werte je Aufruf kämen sonst nach ihm).
 */
function placeholderValues(path: CallPath, sample: CallValues | undefined, profile?: ChosenProfile): CallValues {
  const mapped = new Set(profile ? (path.profiles ?? []).map((row) => row.entry) : [])
  const values: Record<string, CallValue> = {}
  for (const entry of path.entries.filter((candidate) => settable(candidate) && !mapped.has(candidate.id))) {
    const value = sample ? sample[entry.id] : { value: '' }
    if (value !== undefined) values[entry.id] = masked(entry, value)
  }
  return values
}

function inherits(path: CallPath): CallPreview['inherits'] {
  const inherit = path.entries.find((entry) => entry.kind === 'env' && entry.name === '*')?.default
  if (inherit === 'present') return 'all'
  return typeof inherit === 'object' ? [inherit.value].flat() : 'none'
}

function variables(path: CallPath, filled: PathOverrides, sample: PerCall['env']): PreviewVariable[] {
  const own = path.entries.filter((entry) => entry.kind === 'env' && entry.name !== '*')
  const extra = (filled.env ?? []).map(({ name, value, secret }) => ({
    name,
    // Geheime Zusatzvariablen kommen nie ins Fenster, auch nicht ihr Anfang (cli-aufrufe/10, Q22).
    value: secret ? '…' : value,
    secret: !!secret,
    fixed: false
  }))
  const fixed = own.flatMap((entry) => {
    const value = sample ? sample[entry.name] : placeholder(entry.id)
    if (value === undefined) return []
    return [{ name: entry.name, value: entry.secret ? shortSecret(value) : value, secret: !!entry.secret, fixed: true }]
  })
  return [...extra, ...fixed]
}

/**
 * Die Vorschau eines Wegs mit den Abweichungen `overrides`; `sample`: ein Aufruf, dessen Werte als Platzhalter
 * erscheinen; `template`: der Kontext, mit dem Zusatzargumente und Zusatzvariablen ihre Vorlagenvariablen gefüllt
 * zeigen, wie der Start sie nimmt (cli-aufrufe/35, Q26). Ohne Hilfe der CLI: `flag-unknown` gibt es erst beim Start.
 */
export function previewCall(
  pathId: string,
  overrides: PathOverrides,
  sample?: PerCall,
  profile?: Pick<ChosenProfile, 'id' | 'shell'>,
  template = sample?.template
): CallPreview | Refused<CliCallReason> {
  const path = cliCallPath(pathId)
  if (!path) return { reason: 'path-unsupported' }
  const values = {
    ...placeholderValues(path, sample?.values, profile),
    ...unattendedValues(pathId, overrides, profile)
  }
  return previewWith(path, overrides, values, sample?.env, profile, template)
}

/**
 * Der Modus des Autopiloten, wie ihn der Start ohne Klick setzt (Q49, `unattendedMode`): `bypassPermissions` aus einer
 * Abweichung wird `auto`, damit die Vorschau dem Start gleicht. Ob Claude `auto` ausblendet, weiß nur der Start.
 */
function unattendedValues(pathId: string, overrides: PathOverrides, profile: ChosenProfile | undefined): CallValues {
  if (pathId !== AUTOPILOT_PATH || !profile) return {}
  const effective = effectiveProfile(pathId, profile, overrides)?.['permission-mode']
  const mode = unattendedMode(typeof effective === 'object' ? [effective.value].flat()[0] : undefined, false)
  return mode ? { 'permission-mode': { value: mode } } : {}
}

function previewWith(
  path: CallPath,
  overrides: PathOverrides,
  values: CallValues,
  env: PerCall['env'],
  profile: Pick<ChosenProfile, 'id' | 'shell'> | undefined,
  template: PerCall['template']
): CallPreview | Refused<CliCallReason> {
  const input = path.input && { kind: path.input, value: placeholder('prompt'), schema: placeholder('schema') }
  const system = path.systems?.[0]
  const chosen = profile && { ...profile, userRules: JSON.stringify(placeholder('permissions')) }
  const perCall = {
    values,
    ...(input && { input }),
    ...(system && { system }),
    ...(chosen && { profile: chosen }),
    ...(template && { template })
  }
  const filled = fillExtras(path, overrides, template, values)
  const plan = composeFilled(path.id, filled.overrides, perCall)
  if ('reason' in plan) return plan
  return {
    path: path.id,
    args: [...plan.args],
    env: variables(path, filled.overrides, env),
    inherits: inherits(path),
    stdin: plan.stdin,
    ...(plan.rpc && { rpc: plan.rpc }),
    ...(filled.unavailable && { unavailable: filled.unavailable })
  }
}

/**
 * Je Aufruf eines Wegs mit festen Aufrufen (Proben, Befehle der Sessions, `PATH_CALLS`) eine eigene Vorschau mit den
 * Wörtern, die der Start nimmt (Q19); `undefined` für Wege ohne solche Liste. Ein Aufruf, der sich nicht
 * zusammensetzen lässt, fehlt.
 */
export function previewCalls(
  pathId: string,
  overrides: PathOverrides,
  template?: PerCall['template']
): { call: string; preview: CallPreview }[] | undefined {
  const path = cliCallPath(pathId)
  const calls = PATH_CALLS[pathId]
  if (!path || !calls) return undefined
  return calls.flatMap(({ call, values }) => {
    const preview = previewWith(path, overrides, values, undefined, undefined, template)
    return 'reason' in preview ? [] : [{ call, preview }]
  })
}
