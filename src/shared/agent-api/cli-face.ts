/**
 * Das CLI-Gesicht der Agenten-API (agenten-zugriff/16, Spec „CLI-Gesicht“): Befehle, Flags und Hilfe des Programms
 * `minimap`, abgeleitet aus dem Katalog, wie das MCP-Gesicht (`./mcp-face.ts`). Keine Operation ist hier von Hand
 * gepflegt. Rein: kein Node, kein Electron; das Programm dazu steht in `src/main/app/minimap-cli.ts`.
 *
 * - **Befehl:** die Kennung, Punkt wird Leerzeichen (`view.show` → `minimap view show`).
 * - **Flags:** je Feld der Eingabe ein Flag in Kebab-Schreibweise (`windowId` → `--window-id`), Art aus dem
 *   JSON-Schema: Text, Zahl, ganze Zahl, Schalter ohne Wert; alles andere als JSON-Text. Dazu die festen Flags
 *   `--json`, `--folder`, `--out` und `--help`; kein Feld darf so heißen.
 * - **JSON-Argument:** Statt der Flags nimmt jeder Befehl die ganze Eingabe als ein JSON-Objekt nach dem Verb
 *   (`minimap ecs list '{"version":1}'`): dieselben Felder, dasselbe Schema, danach derselbe Weg. Beides zugleich ist
 *   `invalid-input`.
 * - **Bild** (agenten-zugriff/09): Eine Operation mit Bild (`image: true`) verlangt `--out <datei>|-`, eine ohne nimmt
 *   es nicht an; beides ist `invalid-input` vor jeder Frage an die App. Geschrieben wird in `minimap-cli.ts`.
 * - **Ausgabe:** `--json` gibt eine Zeile `{ apiVersion, ok, result | reason, detail? }` auf stdout; ohne die
 *   Textfassung auf stdout, einen Grund als Wort aus dem Katalog `src/shared/i18n/` auf stderr, darunter je Feld der
 *   Einzelheit (`detail`) eine Zeile.
 * - **Hilfe:** Form und Grenzen je Feld aus dem JSON-Schema, das Beispiel aus `example` der Operation. Namen von
 *   MCP-Werkzeugen in der Beschreibung (`ecs_inspect`) werden zum Befehl (`minimap ecs inspect`).
 * - **Falsches Feld:** Ohne `--json` nennt `invalid-input` die Felder, die nicht passen, mit dem Namen aus dem Katalog.
 *   Werte und fremde Namen aus der Kommandozeile stehen nie im Text; die Hülle bleibt ohne sie. Lehnt erst das Tor der
 *   App die Eingabe nach dem Schema ab, nennt `detail` Feld und Regel (`path`, `rule`), auch in der Hülle.
 * - **Exitcode:** 0 bei Erfolg, sonst nach der Klasse des Grundes (`REASON_EXIT_CODES`).
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import { messagesFor, systemLanguage, type Language } from '../i18n'
import { isRecord } from '../util/as-object'
import { AGENT_OPERATIONS } from './catalog'
import { REASON_EXIT_CODES, reasonClass, type AgentOperation, type OperationCatalog } from './define-operation'
import { envelopeOfReply, type DoorReply } from './door-frames'
import { operationOfTool } from './mcp-face'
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

/** Die Felder eines JSON-Schemas mit Name, Schema und ob sie Pflicht sind. */
function fieldsOf(schema: unknown): { key: string; property: unknown; required: boolean }[] {
  if (!isRecord(schema) || !isRecord(schema['properties'])) return []
  const required = new Set<unknown>(Array.isArray(schema['required']) ? schema['required'] : [])
  return Object.entries(schema['properties']).map(([key, property]) => ({ key, property, required: required.has(key) }))
}

const inputFieldsOf = (operation: AgentOperation) => fieldsOf(toJsonSchema(operation.input, { errorMode: 'ignore' }))

/** Die Flags einer Operation aus ihrem Eingabeschema. */
const flagsOf = (operation: AgentOperation): CliFlag[] =>
  inputFieldsOf(operation).map(({ key, property, required }) => flagOf(key, property, required))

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
  | { kind: 'refused'; reason: 'unknown-operation'; json: boolean }
  /** `fields`: die Flags oder Felder, die nicht passen, mit Namen aus dem Katalog; leer, wenn es keinen gibt. */
  | { kind: 'refused'; reason: 'invalid-input'; json: boolean; fields: readonly string[] }

interface Scanned {
  words: string[]
  options: Map<string, string | true>
  /** Die ganze Eingabe als JSON-Objekt nach Bereich und Verb. */
  body?: string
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

/** Beginnt wie eine Eingabe als JSON, auch nach Leerraum. Eine Liste lehnt danach `jsonInputOf` ab. */
const JSON_INPUT = /^\s*[[{]/

/** Trennt Wörter und Flags; `--name wert`, `--name=wert` und Schalter ohne Wert. */
function scan(argv: readonly string[], booleans: (name: string) => boolean): Scanned {
  const scanned: Scanned = { words: [], options: new Map(), broken: false }
  for (let at = 0; at < argv.length;) {
    const argument = argv[at] ?? ''
    if (!argument.startsWith('--')) {
      if (argument === '-h') scanned.options.set('help', true)
      else if (scanned.words.length === 2 && scanned.body === undefined && JSON_INPUT.test(argument)) {
        scanned.body = argument
      } else scanned.words.push(argument)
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

/** Eine gelesene Eingabe, oder die Felder, die nicht passen. */
type InputRead = { input: Record<string, unknown> } | { wrong: readonly CliFlag[] }

/** Die Eingabe aus den Flags; ein fremdes passt nicht, sein Name bleibt ungenannt. */
function flagInputOf(command: CliCommand, flags: readonly (readonly [string, string | true])[]): InputRead {
  const input: Record<string, unknown> = {}
  for (const [name, raw] of flags) {
    const flag = command.flags.find((candidate) => candidate.name === name)
    if (!flag) return { wrong: [] }
    const value = valueOf(flag, raw)
    if (value === undefined) return { wrong: [flag] }
    input[flag.key] = value
  }
  return { input }
}

/** Die Eingabe aus dem JSON-Objekt; ein Feld, das es als Flag nicht gibt, passt auch hier nicht. */
function jsonInputOf(command: CliCommand, body: string): InputRead {
  const input = jsonOf(body)
  const known = (key: string) => command.flags.some((flag) => flag.key === key)
  return isRecord(input) && Object.keys(input).every(known) ? { input } : { wrong: [] }
}

/** Prüft die Eingabe nach dem Schema und nennt die Felder, an denen sie scheitert. */
function checked(command: CliCommand, input: Record<string, unknown>): InputRead {
  const { success, issues } = v.safeParse(command.operation.input, input)
  if (success) return { input }
  const keys = new Set(issues.map((issue) => issue.path?.[0]?.key))
  return { wrong: command.flags.filter((flag) => keys.has(flag.key)) }
}

/** Die Eingabe eines Befehls aus den Flags oder dem JSON-Objekt, nie aus beiden, geprüft nach dem Schema. */
function inputOf(command: CliCommand, { options, body, broken }: Scanned): InputRead {
  const flags = [...options].filter(([name]) => !(CLI_FIXED_FLAGS as readonly string[]).includes(name))
  if (broken || (body !== undefined && flags.length > 0)) return { wrong: [] }
  const read = body === undefined ? flagInputOf(command, flags) : jsonInputOf(command, body)
  return 'input' in read ? checked(command, read.input) : read
}

const textOption = (raw: string | true | undefined): string | undefined => (typeof raw === 'string' ? raw : undefined)

/** Die festen Flags, die nicht passen: `--json` mit Wert, `--folder` ohne, `--out` ohne Wert oder ohne Bild. */
function wrongFixedFlags(options: Scanned['options'], image: boolean): string[] {
  const outFits = image ? Boolean(textOption(options.get('out'))) : !options.has('out')
  return [
    ...(options.has('json') && options.get('json') !== true ? ['--json'] : []),
    ...(options.has('folder') && !textOption(options.get('folder')) ? ['--folder'] : []),
    ...(outFits ? [] : ['--out'])
  ]
}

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
  const scanned = scan(argv, booleans)
  const { words, options } = scanned
  const json = options.get('json') === true
  const command = find(words)
  if (options.get('help') === true || words.length === 0) return command ? { kind: 'help', command } : { kind: 'help' }
  if (!command || words.length > 2) return { kind: 'refused', reason: 'unknown-operation', json }
  const read = inputOf(command, scanned)
  const fixed = wrongFixedFlags(options, command.operation.image === true)
  if ('wrong' in read || fixed.length > 0) {
    const wrong = 'wrong' in read ? read.wrong : []
    const named = wrong.map((flag) => (scanned.body === undefined ? `--${flag.name}` : flag.key))
    return { kind: 'refused', reason: 'invalid-input', json, fields: [...named, ...fixed] }
  }
  const { input } = read
  const folder = textOption(options.get('folder'))
  const out = textOption(options.get('out'))
  return { kind: 'run', command, input, json, ...(folder && { folder }), ...(out && { out }) }
}

/** Die Wörter der CLI: Hilfe aus `agentCli`, Gründe aus der einen Tabelle (`./reason-words.ts`). */
interface CliWords {
  readonly usage: string
  readonly commands: string
  readonly options: string
  readonly none: string
  readonly input: string
  readonly example: string
  /** Für welche Shell die Anführungszeichen im Beispiel gelten und wie sie unter Windows heißen. */
  readonly quoting: string
  readonly fixed: Readonly<Record<'body' | 'json' | 'folder' | 'out' | 'help', string>>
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

/**
 * Die Ausgabe einer Antwort: mit `--json` die Hülle als eine Zeile, sonst die Textfassung oder das Wort, dahinter die
 * Felder, die nicht passen (`fields` aus `parseCli`), darunter die Einzelheit.
 */
export function cliOutput(
  reply: DoorReply,
  json: boolean,
  words: CliWords,
  fields: readonly string[] = [],
  catalog: OperationCatalog = AGENT_OPERATIONS
): CliOutput {
  const exitCode = exitCodeOf(reply, catalog)
  if (json) return { stdout: `${JSON.stringify(envelopeOfReply(reply))}\n`, stderr: '', exitCode }
  if (!reply.ok) {
    const word = [reasonWord(words, reply.reason), ...(fields.length > 0 ? [fields.join(', ')] : [])].join(': ')
    const lines = [`${word} (${reply.reason})`, ...detailLines(reply.detail)]
    return { stdout: '', stderr: `${lines.join('\n')}\n`, exitCode }
  }
  return { stdout: `${reply.text ?? JSON.stringify(reply.result)}\n`, stderr: '', exitCode }
}

/** Ein Flag im Aufruf; ein Schalter, der Pflicht ist, nimmt auch `false` an und steht darum mit Wert da. */
function flagUsage(flag: CliFlag): string {
  if (flag.kind === 'boolean') return flag.required ? `--${flag.name}=<true|false>` : `[--${flag.name}]`
  const usage = `--${flag.name} <${flag.choices?.join('|') ?? flag.kind}>`
  return flag.required ? usage : `[${usage}]`
}

/** Eine Grenze als ` 0..100`, ` 1..` oder ` ..64`; die größte sichere Ganzzahl ist keine, die jemand lesen will. */
function rangeOf(low: unknown, high: unknown): string {
  const from = typeof low === 'number' ? low : ''
  const to = typeof high === 'number' && high !== Number.MAX_SAFE_INTEGER ? high : ''
  return from === '' && to === '' ? '' : ` ${from}..${to}`
}

/** Ein Objekt mit seinen Feldern; eines, das fehlen darf, trägt ein `?`, freie Namen stehen als `"<key>"`. */
function objectForm(schema: Readonly<Record<string, unknown>>): string {
  const fields = fieldsOf(schema).map(
    ({ key, property, required }) => `"${key}"${required ? '' : '?'}: ${formOf(property)}`
  )
  const free = schema['additionalProperties']
  return `{${[...fields, ...(isRecord(free) ? [`"<key>": ${formOf(free)}`] : [])].join(', ')}}`
}

/** Die Form eines Werts je `type` des JSON-Schemas. */
const FORMS: Readonly<Record<string, (schema: Readonly<Record<string, unknown>>) => string>> = {
  boolean: () => 'true | false',
  null: () => 'null',
  integer: (schema) => `integer${rangeOf(schema['minimum'], schema['maximum'])}`,
  number: (schema) => `number${rangeOf(schema['minimum'], schema['maximum'])}`,
  string: (schema) => {
    const length = rangeOf(schema['minLength'], schema['maxLength'])
    return length ? `string (length${length})` : 'string'
  },
  array: (schema) => `[${formOf(schema['items'])}, ...]`,
  object: objectForm
}

/** Form und Grenzen eines Felds aus seinem JSON-Schema, etwa `integer 0..100` oder `number 0..100 | null`. */
function formOf(schema: unknown): string {
  if (!isRecord(schema)) return 'json'
  if (Array.isArray(schema['enum'])) return schema['enum'].map(String).join(' | ')
  if ('const' in schema) return JSON.stringify(schema['const'])
  if (Array.isArray(schema['anyOf'])) return schema['anyOf'].map(formOf).join(' | ')
  return FORMS[String(schema['type'])]?.(schema) ?? 'json'
}

/** Je Feld eine Zeile mit Form und Grenzen. */
function inputLines(operation: AgentOperation): string[] {
  const fields = inputFieldsOf(operation).map(({ key, property }) => [`--${kebabOf(key)}`, formOf(property)] as const)
  const width = Math.max(0, ...fields.map(([name]) => name.length))
  return fields.map(([name, form]) => `  ${name.padEnd(width)}  ${form}`)
}

/** Ein Wert für eine POSIX-Shell: ohne Sonderzeichen wie er ist, sonst in einfachen Anführungszeichen. */
const shellWord = (text: string): string => (/^[\w:./-]+$/.test(text) ? text : `'${text.replaceAll("'", `'\\''`)}'`)

/** Das Beispiel der Operation als Kommandozeile, oder `undefined`. */
function exampleOf({ words, flags, operation }: CliCommand): string | undefined {
  const { example } = operation
  if (!isRecord(example)) return undefined
  const given = flags.filter((flag) => example[flag.key] !== undefined)
  const parts = given.map((flag) => {
    const value = example[flag.key]
    const text = shellWord(flag.kind === 'string' ? String(value) : JSON.stringify(value))
    return `--${flag.name}${flag.kind === 'boolean' ? '=' : ' '}${text}`
  })
  return ['minimap', ...words, ...parts].join(' ')
}

/** Die Beschreibung für die CLI: Namen von MCP-Werkzeugen des Katalogs werden zum Befehl. */
const descriptionOf = (catalog: OperationCatalog, { description }: AgentOperation): string =>
  description.replace(/[a-z]+_[a-z-]+/g, (name) => {
    const operation = operationOfTool(catalog, name)
    return operation ? `\`minimap ${commandWordsOf(operation.id).join(' ')}\`` : name
  })

/** Die Zeilen, die nicht aus dem Schema kommen: das JSON-Argument bei einem Befehl mit Feldern, dann die festen Flags. */
function fixedLines(words: CliWords, { body = false, image = false } = {}): string[] {
  return [
    ...(body ? [`  <json>           ${words.fixed.body}`] : []),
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
    const fields = inputLines(command.operation)
    const example = exampleOf(command)
    const usage = [
      'minimap',
      ...command.words,
      ...command.flags.map(flagUsage),
      ...(image ? ['--out <file|->'] : [])
    ].join(' ')
    return [
      `${words.usage}: ${usage}`,
      '',
      descriptionOf(catalog, command.operation),
      '',
      ...(fields.length > 0 ? [`${words.input}:`, ...fields, ''] : []),
      ...(example
        ? [`${words.example}:`, `  ${example}`, ...(example.includes("'") ? [`  ${words.quoting}`] : []), '']
        : []),
      `${words.options}:`,
      ...fixedLines(words, { body: command.flags.length > 0, image })
    ]
      .join('\n')
      .concat('\n')
  }
  const commands = cliCommands(catalog)
  const width = Math.max(0, ...commands.map((entry) => entry.words.join(' ').length))
  const list = commands.map(
    (entry) => `  ${entry.words.join(' ').padEnd(width)}  ${descriptionOf(catalog, entry.operation)}`
  )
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
