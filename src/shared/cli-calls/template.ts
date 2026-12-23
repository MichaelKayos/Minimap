/**
 * Vorlagenvariablen in Zusatzargumenten und Zusatzvariablen (cli-aufrufe/35, Q17, Q26): Sie nehmen nur die Variablen
 * ohne Ticketinhalt (`uses` `cli`: Projekt, Umgebung, Branch, Basis, Anbieter, Modell, Datum, Sprache) über die eine
 * Ersetzung; Variablen aus Ticket oder Feature bleiben als Text stehen, ebenso Unbekanntes. Start und Vorschau nehmen
 * dieselbe Funktion (`fillExtras` in `composeCall` und `previewCall`), auf jedem Weg.
 *
 * Was ein Weg kennen kann, steht fest je Weg (`PATH_KNOWS`): Wege einer Session (Chat, Turns, Hintergrund, Terminal,
 * Commit-Vorschlag) alle acht, das Modell nur mit einem Eintrag `model`; Proben, Kontingent, die Befehle der Sessions und der App Server von Codex (je Konto,
 * nicht je Umgebung) nur Anbieter, Datum und Sprache; Minimaps eigene Prozesse keine. Eine Variable, die der Weg nicht kennt, lehnt er ab (`value-invalid`); eine, die er
 * kennt, nimmt ihren Wert aus dem Kontext des Aufrufs (`PerCall.template`, im Hauptprozess `callTemplate`), den
 * Anbieter sonst aus dem Weg, das Modell aus dem Wert je Aufruf `model`. Eine bekannte Variable ohne Wert wird leer.
 * Ein Zusatzargument, das nur aus Variablen besteht und so leer wird (`{{branch}}` außerhalb von Git), fällt weg, und
 * eine Zusatzvariable, deren Wert so leer wird, wird nicht gesetzt: Der Aufruf läuft ohne sie.
 */
import { processLanguage } from '../i18n/current'
import { isoDay } from '../template-variables/app'
import { environmentContext } from '../template-variables/environment'
import { placeholderPattern } from '../template-variables/grammar'
import { cliCallPath } from './catalog'
import { substitute } from '../template-variables/substitute'
import type { TemplateContext } from '../template-variables/types'
import type { CallPath, CallRequest, CallValues, CliCallReason, PathOverrides } from './types'

/** Der Anbieter einer Session zum Anbieter eines Wegs (`agy` startet Sessions des Anbieters `gemini`). */
const SESSION_PROVIDER: Record<CallPath['provider'], string | undefined> = {
  claude: 'claude',
  codex: 'codex',
  antigravity: 'gemini',
  minimap: undefined
}

/** Die Variablen eines Wegs einer Session: alle acht mit `uses` `cli`. */
const SESSION_VARIABLES = ['project', 'environment', 'branch', 'base', 'provider', 'model', 'date', 'language'] as const
/** Die Variablen eines Wegs ohne Session und Ordner (Proben, Kontingent, Befehle der Sessions). */
const APP_VARIABLES = ['provider', 'date', 'language'] as const

/**
 * Was ein Weg kennen kann (Q26), je Weg des Katalogs; ein Weg, der hier fehlt (Minimaps eigene Prozesse), kennt keine.
 * Ein Test hält die Liste beim Katalog.
 */
export const PATH_KNOWS: Readonly<Record<string, 'session' | 'app'>> = {
  'claude.chat': 'session',
  'claude.sealed-review': 'session',
  'claude.turn': 'session',
  'claude.background': 'session',
  'claude.autopilot': 'session',
  'claude.background-answer': 'session',
  'claude.terminal': 'session',
  'claude.commit-suggestion': 'session',
  'claude.sessions': 'app',
  'claude.probe': 'app',
  'claude.quota': 'app',
  // Der App Server läuft je Konto, nicht je Umgebung; Ordner und Modell nennt erst der Thread (RPC).
  'codex.chat': 'app',
  'codex.terminal': 'session',
  'codex.probe': 'app',
  'codex.quota': 'app',
  'antigravity.turn': 'session',
  'antigravity.terminal': 'session',
  'antigravity.probe': 'app',
  'antigravity.quota': 'app'
}

/**
 * Die Kennungen der Variablen, die ein Weg kennt; das Modell nur ein Weg, der eines setzt (Eintrag `model`): Die
 * Antwort an eine Session im Hintergrund, der Commit-Vorschlag und das Terminal von Codex wählen keines.
 */
export function knownVariables(pathId: string): readonly string[] {
  const knows = PATH_KNOWS[pathId]
  if (knows === 'app') return APP_VARIABLES
  if (knows !== 'session') return []
  const model = cliCallPath(pathId)?.entries.some((entry) => entry.id === 'model')
  return model ? SESSION_VARIABLES : SESSION_VARIABLES.filter((id) => id !== 'model')
}

const hasPlaceholder = (text: string) => text.includes('{{')

/** Die Texte, die Vorlagenvariablen nehmen: Zusatzargumente und Werte der Zusatzvariablen. */
const texts = ({ extra, env }: PathOverrides): string[] => [...(extra ?? []), ...(env ?? []).map(({ value }) => value)]

/** Die Kennungen der Variablen mit `uses` `cli` in einem Text. */
const usedIn = (text: string): string[] => (hasPlaceholder(text) ? substitute(text, 'cli', {}).used : [])

/** Nennen Zusatzargumente oder Zusatzvariablen Branch oder Basis? Nur dann liest der Start dafür Git. */
export const overridesNeedGit = (overrides: PathOverrides): boolean =>
  texts(overrides).some((text) => usedIn(text).some((id) => id === 'branch' || id === 'base'))

/** Die Kennungen der Variablen, die Zusatzargumente und Zusatzvariablen eines Wegs nennen, je einmal (Q23). */
export const usedVariables = (overrides: PathOverrides): string[] => [...new Set(texts(overrides).flatMap(usedIn))]

/** Nennen Zusatzargumente oder Zusatzvariablen überhaupt eine Variable? Ohne braucht der Aufruf keinen Kontext. */
export const overridesNeedTemplate = (overrides: PathOverrides): boolean => texts(overrides).some(hasPlaceholder)

/** Zusätze mit einer Variable, die der Weg nicht kennt: Zusatzargumente nach Stelle, Zusatzvariablen nach Namen. */
export interface UnavailableExtras {
  readonly reason: CliCallReason
  readonly extra: number[]
  readonly env: string[]
}

interface FilledExtras {
  /** Gefüllt; leer gewordene und nicht verfügbare fallen weg. */
  readonly overrides: PathOverrides
  /** Fehlt, wenn der Weg jede genannte Variable kennt. */
  readonly unavailable?: UnavailableExtras
}

type Filled = { text: string } | 'dropped' | 'unavailable'

/** Ein Text, gefüllt: wörtlich ohne Variable, `unavailable` mit einer, die der Weg nicht kennt, `dropped`, wenn er nur aus Variablen bestand und leer wurde. */
function fillText(text: string, known: readonly string[], context: TemplateContext): Filled {
  if (!hasPlaceholder(text)) return { text }
  const { text: filled, used } = substitute(text, 'cli', context)
  if (used.some((id) => !known.includes(id))) return 'unavailable'
  const onlyVariables = used.length > 0 && text.replace(placeholderPattern(), '').trim() === ''
  return onlyVariables && filled.trim() === '' ? 'dropped' : { text: filled }
}

const valueOf = (values: CallValues | undefined, id: string): string | undefined => {
  const value = values?.[id]
  return typeof value === 'object' && typeof value.value === 'string' && value.value ? value.value : undefined
}

/**
 * Füllt jeden Text einer Liste: was der Weg nicht kennt, nennt `unavailable` (mit `key` des Elements), leer
 * gewordene fallen weg.
 */
function fillAll<T, K>(
  items: readonly T[],
  text: (item: T) => string,
  fill: (text: string) => Filled,
  key: (item: T, index: number) => K,
  rebuilt: (item: T, text: string) => T
): { kept: T[]; unavailable: K[] } {
  const kept: T[] = []
  const unavailable: K[] = []
  for (const [index, item] of items.entries()) {
    const filled = fill(text(item))
    if (filled === 'unavailable') unavailable.push(key(item, index))
    else if (filled !== 'dropped') kept.push(rebuilt(item, filled.text))
  }
  return { kept, unavailable }
}

/** Der Kontext des Füllens: der Anbieter sonst aus dem Weg, das Modell sonst aus dem Wert je Aufruf `model`. */
const fillContext = (
  path: Pick<CallPath, 'provider'>,
  given: TemplateContext | undefined,
  values: CallValues | undefined
): TemplateContext => ({
  ...given,
  provider: given?.provider ?? SESSION_PROVIDER[path.provider],
  model: given?.model ?? valueOf(values, 'model')
})

/**
 * Die Abweichungen mit gefüllten Zusatzargumenten und Werten der Zusatzvariablen (Q26); Namen und Einträge bleiben.
 * `values`: die Werte je Aufruf, für das Modell, wenn der Kontext keines nennt.
 */
export function fillExtras(
  path: Pick<CallPath, 'id' | 'provider'>,
  overrides: PathOverrides,
  given: TemplateContext | undefined,
  values?: CallValues
): FilledExtras {
  if (!overridesNeedTemplate(overrides)) return { overrides }
  const known = knownVariables(path.id)
  const context = fillContext(path, given, values)
  const fill = (text: string) => fillText(text, known, context)
  const extra = fillAll(
    overrides.extra ?? [],
    (arg) => arg,
    fill,
    (_arg, index) => index,
    (_arg, text) => text
  )
  const env = fillAll(
    overrides.env ?? [],
    (variable) => variable.value,
    fill,
    (variable) => variable.name,
    (variable, value) => ({ ...variable, value })
  )
  const filled = {
    ...overrides,
    ...(overrides.extra && { extra: extra.kept }),
    ...(overrides.env && { env: env.kept })
  }
  if (!extra.unavailable.length && !env.unavailable.length) return { overrides: filled }
  const unavailable = { reason: 'value-invalid' as const, extra: extra.unavailable, env: env.unavailable }
  return { overrides: filled, unavailable }
}

/** Die Felder, die einen Wert haben: Ein Feld ohne Wert verdeckt keinen anderen. */
const defined = (context: TemplateContext | undefined): TemplateContext =>
  Object.fromEntries(Object.entries(context ?? {}).filter(([, value]) => value !== undefined))

/**
 * Der Kontext eines Aufrufs (Q26), für jeden Weg gleich gebaut: Datum und Sprache der App, die Umgebung aus dem
 * Startordner (`cwd`), darüber, was der Aufrufer schon weiß (der Schritt des Starts, `fillStartInput`). Branch und
 * Basis liest der Startdienst dazu, wenn die Zusätze sie nennen.
 */
export function callTemplate(given: TemplateContext | undefined, cwd?: string, now = new Date()): TemplateContext {
  return {
    date: isoDay(now),
    language: processLanguage(),
    ...(cwd && { environment: environmentContext(cwd) }),
    ...defined(given)
  }
}

/** Braucht ein Aufruf dieses Wegs Git für seine Zusätze, weil der Kontext Branch und Basis noch nicht hat? */
const callNeedsGit = (pathId: string, overrides: PathOverrides, context: TemplateContext): boolean =>
  !context.git && !context.worktree && knownVariables(pathId).includes('branch') && overridesNeedGit(overrides)

/** Branch und Basis eines Ordners (`readBranchAndBase` im Zusammenbau); `undefined` ohne Repository. */
export type ReadBranches = (cwd: string) => Promise<{ branch: string; base: string } | undefined>

/** Der Aufruf mit dem Kontext seiner Vorlagenvariablen, wenn seine Zusätze welche nennen (Q26); ohne Git. */
export function withCallTemplate(request: CallRequest, cwd: string | undefined): CallRequest {
  if (!overridesNeedTemplate(request.overrides ?? {})) return request
  return { ...request, template: callTemplate(request.template, cwd) }
}

/**
 * Wie `withCallTemplate`, dazu Branch und Basis im Startordner über `branches`, wenn die Zusätze sie nennen, der Weg
 * sie kennt und der Aufrufer sie nicht gab. So bauen Startdienst und die Anbieter, die selbst zusammensetzen, den
 * Kontext gleich.
 */
export async function withGitTemplate(
  path: string,
  given: CallRequest,
  cwd: string | undefined,
  branches: ReadBranches | undefined
): Promise<CallRequest> {
  const request = withCallTemplate(given, cwd)
  const { template } = request
  if (!template || !cwd || !branches || !callNeedsGit(path, request.overrides ?? {}, template)) return request
  const git = await branches(cwd).catch(() => undefined)
  return git ? { ...request, template: { ...template, git } } : request
}

/**
 * Der Kontext der Vorschau in den Einstellungen: die Umgebung des Fensters, wo es eine hat; was erst der Start kennt
 * (Branch, Basis, Modell, ohne Fenster auch die Umgebung), steht als Platzhalter `<kennung>` wie die Werte je Aufruf.
 */
export function previewTemplate(
  environment: TemplateContext['environment'],
  app: Pick<TemplateContext, 'date' | 'language'>
): TemplateContext {
  return {
    ...app,
    environment: environment ?? { name: '<project>', path: '<environment>' },
    git: { branch: '<branch>', base: '<base>' },
    model: '<model>'
  }
}
