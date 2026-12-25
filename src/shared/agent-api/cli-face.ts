/**
 * Das CLI-Gesicht der Agenten-API (agenten-zugriff/16, Spec „CLI-Gesicht“): Befehle, Flags und Hilfe des Programms
 * `minimap`, abgeleitet aus dem Katalog, wie das MCP-Gesicht (`./mcp-face.ts`). Keine Operation ist hier von Hand
 * gepflegt. Rein: kein Node, kein Electron; das Programm dazu steht in `src/main/app/minimap-cli.ts`.
 *
 * - **Befehl:** die Kennung, Punkt wird Leerzeichen (`view.show` → `minimap view show`).
 * - **Flags:** je Feld der Eingabe ein Flag in Kebab-Schreibweise (`windowId` → `--window-id`), Art aus dem
 *   JSON-Schema: Text, Zahl, ganze Zahl, Schalter ohne Wert; alles andere als JSON-Text. Dazu die festen Flags
 *   `--json`, `--folder`, `--out` und `--help`; kein Feld darf so heißen.
 * - **Bild** (agenten-zugriff/09): Eine Operation mit Bild (`image: true`) verlangt `--out <datei>|-`, eine ohne nimmt
 *   es nicht an; beides ist `invalid-input` vor jeder Frage an die App. Geschrieben wird in `minimap-cli.ts`.
 * - **Ausgabe:** `--json` gibt eine Zeile `{ apiVersion, ok, result | reason }` auf stdout; ohne die Textfassung auf
 *   stdout, einen Grund als Wort aus dem Katalog `src/shared/i18n/` auf stderr.
 * - **Exitcode:** 0 bei Erfolg, sonst nach der Klasse des Grundes (`REASON_EXIT_CODES`).
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import { messagesFor, systemLanguage, type Language } from '../i18n'
import { isRecord } from '../util/as-object'
import { AGENT_OPERATIONS } from './catalog'
import { REASON_EXIT_CODES, reasonClass, type AgentOperation, type OperationCatalog } from './define-operation'
import { envelopeOfReply, type DoorReply } from './door-frames'
import { reasonWords } from './reason-words'
import type { RefusalDetail } from './refusal-detail'

/** Die festen Flags des Programms; ein Feld einer Eingabe darf nicht so heißen. */
export const CLI_FIXED_FLAGS = ['json', 'folder', 'out', 'help'] as const

/** Wie ein Flag seinen Wert liest. */
type CliFlagKind = 'string' | 'number' | 'integer' | 'boolean' | 'json'

interface CliFlag {
  /** Der Name ohne `--`, in Kebab-Schreibweise. */
  readonly name: string
  /** Das Feld der Eingabe. */
  readonly key: string
  readonly kind: CliFlagKind
  readonly required: boolean
  /** Die erlaubten Werte, wenn das Schema sie nennt. */
  readonly choices?: readonly string[]
}

interface CliCommand {
  readonly words: readonly [string, string]
  readonly operation: AgentOperation
  readonly flags: readonly CliFlag[]
}

/** Die Wörter eines Befehls: `view.show` → `['view', 'show']`. */
function commandWordsOf(id: string): [string, string] {
  const [area = '', verb = ''] = id.split('.')
  return [area, verb]
}

/** `windowId` → `window-id`. */
export const kebabOf = (key: string): string => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

const KINDS: readonly CliFlagKind[] = ['string', 'number', 'integer', 'boolean']

function flagOf(key: string, schema: unknown, required: boolean): CliFlag {
  const type = isRecord(schema) ? schema['type'] : undefined
  const kind = KINDS.find((known) => known === type) ?? 'json'
  const choices = isRecord(schema) && Array.isArray(schema['enum']) ? schema['enum'].map(String) : undefined
  return { name: kebabOf(key), key, kind, required, ...(choices && { choices }) }
}

/** Die Flags einer Operation aus ihrem Eingabeschema. */
function flagsOf(operation: AgentOperation): CliFlag[] {
  const schema = toJsonSchema(operation.input, { errorMode: 'ignore' })
  const properties = isRecord(schema.properties) ? schema.properties : {}
  const required = new Set(Array.isArray(schema.required) ? schema.required : [])
  return Object.entries(properties).map(([key, property]) => flagOf(key, property, required.has(key)))
}

/** Je Operation des Katalogs ein Befehl, in der Reihenfolge des Katalogs. */
export function cliCommands(catalog: OperationCatalog): CliCommand[] {
  return catalog.map((operation) => ({
    words: commandWordsOf(operation.id),
    operation,
    flags: flagsOf(operation)
  }))
}

/** Was eine Kommandozeile verlangt. */
type CliRequest =
  | { kind: 'help'; command?: CliCommand }
  | { kind: 'run'; command: CliCommand; input: Record<string, unknown>; json: boolean; folder?: string; out?: string }
  | { kind: 'refused'; reason: 'unknown-operation' | 'invalid-input'; json: boolean }

interface Scanned {
  words: string[]
  options: Map<string, string | true>
  broken: boolean
}

/** Ein Flag ab der Stelle `at`: Name, Wert und wie viele Argumente es belegt (`--name wert` belegt zwei). */
function flagAt(
  argv: readonly string[],
  at: number,
  booleans: (name: string) => boolean
): { name: string; value: string | true; used: number } {
  const [name = '', value] = (argv[at] ?? '').slice(2).split(/=(.*)/s, 2)
  if (value !== undefined) return { name, value, used: 1 }
  const next = argv[at + 1]
  if (booleans(name) || next === undefined || next.startsWith('--')) return { name, value: true, used: 1 }
  return { name, value: next, used: 2 }
}

/** Trennt Wörter und Flags; `--name wert`, `--name=wert` und Schalter ohne Wert. */
function scan(argv: readonly string[], booleans: (name: string) => boolean): Scanned {
  const scanned: Scanned = { words: [], options: new Map(), broken: false }
  for (let at = 0; at < argv.length;) {
    const argument = argv[at] ?? ''
    if (!argument.startsWith('--')) {
      if (argument === '-h') scanned.options.set('help', true)
      else scanned.words.push(argument)
      at += 1
      continue
    }
    const flag = flagAt(argv, at, booleans)
    if (scanned.options.has(flag.name)) scanned.broken = true
    scanned.options.set(flag.name, flag.value)
    at += flag.used
  }
  return scanned
}

const SWITCHES = new Set(['json', 'help'])

function booleanOf(raw: string | true): boolean | undefined {
  if (raw === true || raw === 'true') return true
  return raw === 'false' ? false : undefined
}

function numberOf(raw: string): number | undefined {
  const number = raw.trim() === '' ? Number.NaN : Number(raw)
  return Number.isFinite(number) ? number : undefined
}

function jsonOf(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

/** Wie ein Flag mit Wert seinen Text liest, je Art. */
const TEXT_VALUES: Record<Exclude<CliFlagKind, 'boolean'>, (raw: string) => unknown> = {
  string: (raw) => raw,
  number: numberOf,
  integer: numberOf,
  json: jsonOf
}

/** Der Wert eines Flags nach seiner Art, oder `undefined`, wenn er nicht passt. */
function valueOf(flag: CliFlag, raw: string | true): unknown {
  if (flag.kind === 'boolean') return booleanOf(raw)
  return raw === true ? undefined : TEXT_VALUES[flag.kind](raw)
}

function inputOf(command: CliCommand, options: Map<string, string | true>): Record<string, unknown> | undefined {
  const input: Record<string, unknown> = {}
  for (const [name, raw] of options) {
    if ((CLI_FIXED_FLAGS as readonly string[]).includes(name)) continue
    const flag = command.flags.find((candidate) => candidate.name === name)
    const value = flag && valueOf(flag, raw)
    if (!flag || value === undefined) return undefined
    input[flag.key] = value
  }
  return v.safeParse(command.operation.input, input).success ? input : undefined
}

const textOption = (raw: string | true | undefined): string | undefined => (typeof raw === 'string' ? raw : undefined)

/**
 * Die Kommandozeile ohne den Programmnamen. Reihenfolge: Hilfe, unbekannter Befehl (`unknown-operation`), dann die
 * Eingabe nach dem Schema (`invalid-input`); beides vor jeder Frage an die App.
 */
export function parseCli(catalog: OperationCatalog, argv: readonly string[]): CliRequest {
  const commands = cliCommands(catalog)
  const find = (words: readonly string[]) =>
    commands.find((command) => command.words[0] === words[0] && command.words[1] === words[1])
  // Vor dem Scannen ist offen, welche Wörter Werte von Flags sind (`--folder sub`): Der Befehl ist das erste Paar
  // nebeneinander stehender Wörter, das einer ist. Erst mit ihm sind seine Schalter bekannt, die keinen Wert nehmen.
  const bare = argv.filter((argument) => !argument.startsWith('-'))
  const guess = bare.map((_word, at) => find(bare.slice(at, at + 2))).find((command) => command !== undefined)
  const booleans = (name: string) =>
    SWITCHES.has(name) || guess?.flags.some((flag) => flag.name === name && flag.kind === 'boolean') === true
  const { words, options, broken } = scan(argv, booleans)
  const json = options.get('json') === true
  const command = find(words)
  if (options.get('help') === true || words.length === 0) return command ? { kind: 'help', command } : { kind: 'help' }
  if (!command || words.length > 2) return { kind: 'refused', reason: 'unknown-operation', json }
  const input = broken || (options.has('json') && !json) ? undefined : inputOf(command, options)
  const folder = textOption(options.get('folder'))
  const out = textOption(options.get('out'))
  const image = command.operation.image === true
  if (!input || (options.has('folder') && !folder) || (options.has('out') && !out) || image !== (out !== undefined)) {
    return { kind: 'refused', reason: 'invalid-input', json }
  }
  return { kind: 'run', command, input, json, ...(folder && { folder }), ...(out && { out }) }
}

/** Die Wörter der CLI: Hilfe aus `agentCli`, Gründe aus der einen Tabelle (`./reason-words.ts`). */
interface CliWords {
  readonly usage: string
  readonly commands: string
  readonly options: string
  readonly none: string
  readonly fixed: { readonly json: string; readonly folder: string; readonly out: string; readonly help: string }
  readonly reasons: Readonly<Partial<Record<string, string>>>
}

export function cliWordsOf(language: Language): CliWords {
  const messages = messagesFor(language)
  return { ...messages.agentCli, reasons: { ...reasonWords(messages), ...messages.agentCli.reasons } }
}

/** Der Exitcode einer Antwort: 0, sonst nach der Klasse des Grundes. */
export function exitCodeOf(reply: DoorReply, catalog: OperationCatalog = AGENT_OPERATIONS): number {
  return reply.ok ? 0 : REASON_EXIT_CODES[reasonClass(catalog, reply.reason)]
}

/** Was das Programm ausgibt; mit `--out -` stehen auf stdout die Bytes des Bildes. */
export interface CliOutput {
  stdout: string | Uint8Array
  stderr: string
  exitCode: number
}

/** Ein Grund als Wort; fehlt eines im Katalog, die Kennung selbst. */
const reasonWord = (words: CliWords, reason: string): string => words.reasons[reason] ?? reason

/** Die Einzelheit, je Feld eine Zeile mit seinem Namen; der Bericht als JSON. */
const detailLines = (detail: RefusalDetail = {}): string[] =>
  Object.entries(detail).map(
    ([name, value]) => `  ${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`
  )

/** Die Ausgabe einer Antwort: mit `--json` die Hülle als eine Zeile, sonst die Textfassung oder das Wort. */
export function cliOutput(
  reply: DoorReply,
  json: boolean,
  words: CliWords,
  catalog: OperationCatalog = AGENT_OPERATIONS
): CliOutput {
  const exitCode = exitCodeOf(reply, catalog)
  if (json) return { stdout: `${JSON.stringify(envelopeOfReply(reply))}\n`, stderr: '', exitCode }
  if (!reply.ok) {
    const lines = [`${reasonWord(words, reply.reason)} (${reply.reason})`, ...detailLines(reply.detail)]
    return { stdout: '', stderr: `${lines.join('\n')}\n`, exitCode }
  }
  return { stdout: `${reply.text ?? JSON.stringify(reply.result)}\n`, stderr: '', exitCode }
}

function flagUsage(flag: CliFlag): string {
  const value = flag.kind === 'boolean' ? '' : ` <${flag.choices?.join('|') ?? flag.kind}>`
  return flag.required ? `--${flag.name}${value}` : `[--${flag.name}${value}]`
}

function fixedLines(words: CliWords, image = false): string[] {
  return [
    `  --json           ${words.fixed.json}`,
    `  --folder <path>  ${words.fixed.folder}`,
    ...(image ? [`  --out <file|->   ${words.fixed.out}`] : []),
    `  --help           ${words.fixed.help}`
  ]
}

/** Die Hilfe: alle Befehle, oder ein Befehl mit seinen Flags. */
export function cliHelp(catalog: OperationCatalog, words: CliWords, command?: CliCommand): string {
  if (command) {
    const image = command.operation.image === true
    const usage = [
      'minimap',
      ...command.words,
      ...command.flags.map(flagUsage),
      ...(image ? ['--out <file|->'] : [])
    ].join(' ')
    return [
      `${words.usage}: ${usage}`,
      '',
      command.operation.description,
      '',
      `${words.options}:`,
      ...fixedLines(words, image)
    ]
      .join('\n')
      .concat('\n')
  }
  const commands = cliCommands(catalog)
  const width = Math.max(0, ...commands.map((entry) => entry.words.join(' ').length))
  const list = commands.map((entry) => `  ${entry.words.join(' ').padEnd(width)}  ${entry.operation.description}`)
  return [
    `${words.usage}: minimap <area> <verb> [--json] [--folder <path>]`,
    '',
    `${words.commands}:`,
    ...(list.length > 0 ? list : [`  ${words.none}`]),
    '',
    `${words.options}:`,
    ...fixedLines(words)
  ]
    .join('\n')
    .concat('\n')
}

/** `de_DE.UTF-8` → `de-DE`; `C` und `POSIX` nennen keine Sprache. */
function localeOfVariable(value: string | undefined): string | undefined {
  const locale = value?.split(/[.:@]/)[0]?.replace('_', '-')
  return locale && locale !== 'C' && locale !== 'POSIX' ? locale : undefined
}

/**
 * Die Sprache der CLI: `MINIMAP_LANGUAGE` (Tests), sonst die Sprache des Systems aus `LC_ALL`, `LC_MESSAGES`,
 * `LANG` oder der Vorgabe von `Intl` (`systemLocale`), Deutsch nur, wenn sie Deutsch ist.
 */
export function cliLanguage(env: Readonly<Record<string, string | undefined>>, systemLocale: string): Language {
  const fixed = env['MINIMAP_LANGUAGE']
  if (fixed === 'de' || fixed === 'en') return fixed
  const locale = [env['LC_ALL'], env['LC_MESSAGES'], env['LANG']].map(localeOfVariable).find(Boolean)
  return systemLanguage([locale ?? systemLocale])
}
