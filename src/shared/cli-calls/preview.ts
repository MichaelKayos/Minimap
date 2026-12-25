/**
 * Die Vorschau eines Aufrufs (cli-aufrufe/08, ADR 0045): dieselbe Zusammensetzung wie der Start (`composeCall`), mit
 * zwei Ausnahmen von „gezeigt = gestartet“: Jeder Wert je Aufruf steht als Platzhalter `<kennung>` da (die Eingabe als
 * `<prompt>`), so dass Einsetzen der Werte den gestarteten Aufruf ergibt, und geheime Werte (Tokens, als geheim
 * markierte Zusatzvariablen) stehen nie da. Mit einem Profil (cli-aufrufe/29) setzt seine
 * Abbildung mit ihren Abweichungen die Werte, die sie nennt; Nutzerregeln stehen als Platzhalter.
 */
import type { Refused } from '../file-problem'
import { cliCallPath } from './catalog'
import { composeFilled } from './compose'
import { inheritance } from './environment'
import { fillExtras, type UnavailableExtras } from './template'
import { placeholder } from './values'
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
  /** Ohne Wert gezeigt. */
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
  /** `<prompt>`, wenn die Eingabe auf stdin geht, davor je Zeile der Einträge `stdin` ihr Platzhalter; sonst leer. */
  readonly stdin: string
  readonly rpc?: Readonly<Record<string, string>>
  /**
   * Zusätze mit einer Vorlagenvariable, die der Weg nicht kennt (Q26): Der Start lehnt mit `reason` ab; die Vorschau
   * zeigt sie nicht gefüllt, sondern nennt sie hier (Zusatzargumente nach Stelle, Zusatzvariablen nach Namen).
   */
  readonly unavailable?: UnavailableExtras
}

/** In `--settings`, `-c` und RPC steht der Wert als JSON-Text; dort ist der Platzhalter ein JSON-Text. */
const asJson = (entry: CallEntry) => entry.kind === 'settings-key' || entry.kind === 'config' || entry.kind === 'rpc'

const masked = (entry: CallEntry): CallValue => ({
  value: asJson(entry) ? JSON.stringify(placeholder(entry.id)) : placeholder(entry.id)
})

const settable = (entry: CallEntry) =>
  entry.kind !== 'env' && !entry.takes && (entry.role === 'call' || (entry.role === 'protocol' && entry.perCall))

/**
 * Die Werte je Aufruf als Platzhalter, ohne die Einträge, die das gewählte Profil setzt (die Werte je Aufruf kämen
 * sonst nach ihm). Ein Eintrag mit `bars` fehlt auch: Ihn setzt nur ein besonderer Start (workflows/74).
 */
function placeholderValues(path: CallPath, profile?: ChosenProfile): CallValues {
  const mapped = new Set(profile ? (path.profiles ?? []).map((row) => row.entry) : [])
  const shown = path.entries.filter((entry) => settable(entry) && !entry.bars && !mapped.has(entry.id))
  return Object.fromEntries(shown.map((entry) => [entry.id, masked(entry)]))
}

function inherits(path: CallPath): CallPreview['inherits'] {
  const inherit = inheritance(path.id)
  if (inherit === 'present') return 'all'
  return typeof inherit === 'object' ? [inherit.value].flat() : 'none'
}

function variables(path: CallPath, filled: PathOverrides): PreviewVariable[] {
  const own = path.entries.filter((entry) => entry.kind === 'env' && entry.name !== '*')
  const extra = (filled.env ?? []).map(({ name, value, secret }) => ({
    name,
    // Geheime Zusatzvariablen kommen nie ins Fenster, auch nicht ihr Anfang (cli-aufrufe/10, Q22).
    value: secret ? '…' : value,
    secret: !!secret,
    fixed: false
  }))
  const fixed = own.map((entry) => ({
    name: entry.name,
    value: entry.secret ? '…' : placeholder(entry.id),
    secret: !!entry.secret,
    fixed: true
  }))
  return [...extra, ...fixed]
}

/**
 * Die Vorschau eines Wegs mit den Abweichungen `overrides`; `template`: der Kontext, mit dem Zusatzargumente und Zusatzvariablen ihre Vorlagenvariablen gefüllt
 * zeigen, wie der Start sie nimmt (cli-aufrufe/35, Q26). Ohne Hilfe der CLI: `flag-unknown` gibt es erst beim Start.
 */
export function previewCall(
  pathId: string,
  overrides: PathOverrides,
  profile?: Pick<ChosenProfile, 'id' | 'shell'>,
  template?: PerCall['template']
): CallPreview | Refused<CliCallReason> {
  const path = cliCallPath(pathId)
  if (!path) return { reason: 'path-unsupported' }
  return previewWith(path, overrides, placeholderValues(path, profile), profile, template)
}

function previewWith(
  path: CallPath,
  overrides: PathOverrides,
  values: CallValues,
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
    env: variables(path, filled.overrides),
    inherits: inherits(path),
    stdin: plan.stdin,
    ...(plan.rpc && { rpc: plan.rpc }),
    ...(filled.unavailable && { unavailable: filled.unavailable })
  }
}

/**
 * Je Aufruf eines Wegs mit festen Aufrufen (Proben, Befehle der Sessions, `CallPath.calls`) eine eigene Vorschau mit den
 * Wörtern, die der Start nimmt (Q19); `undefined` für Wege ohne solche Liste. Ein Aufruf, der sich nicht
 * zusammensetzen lässt, fehlt.
 */
export function previewCalls(
  pathId: string,
  overrides: PathOverrides,
  template?: PerCall['template']
): { call: string; preview: CallPreview }[] | undefined {
  const path = cliCallPath(pathId)
  if (!path || path.calls === 'single') return undefined
  return path.calls.flatMap(({ call, values }) => {
    const preview = previewWith(path, overrides, values, undefined, template)
    return 'reason' in preview ? [] : [{ call, preview }]
  })
}
