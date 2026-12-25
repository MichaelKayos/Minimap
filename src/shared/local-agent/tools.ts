/**
 * Das Werkzeugregister der eigenen Schleife (ollama-integration/05, G8, G13, G14): Quellen, Gründe, die Eingaben der
 * eigenen Werkzeuge als Valibot-Schemas und die Sätze, mit denen ein Grund ans Modell zurückgeht. Rein, ohne
 * Dateisystem; die Werkzeuge selbst stehen in `src/main/local-agent/`.
 *
 * Die Sätze für das Modell stehen im Katalog der Prompttexte (`ollama.result.*`, cli-aufrufe/42), in der Sprache, die
 * der Aufrufer als `PromptTextOf` gibt; ohne die englischen Vorgaben.
 */
import * as v from 'valibot'
import { catalogueTexts, fillPlaceholders, type PromptTextOf } from '../prompts/text-of'
import type { PromptTextId } from '../prompts/texts/ids'
import { FILE_REASONS } from '../file-problem'
import { MCP_REASONS } from './mcp-servers'

/**
 * Woher ein Werkzeug kommt (G8, G12): `own` die eigenen Werkzeuge der Schleife; Minimaps eigene MCP-Werkzeuge direkt
 * im Prozess (ollama-integration/10): `extensions` (Werkzeugsatz „extensions“), `studio` (`report_result`) und
 * `mail` (Inbox-Mail über `bindMail`); `inbox` die Werkzeuge der Inbox in einem Agenten-Turn (agent-inbox/61); `foreign-mcp` die eines fremden MCP-Servers (ollama-integration/11, G13).
 */
export type ToolSource = 'own' | 'extensions' | 'studio' | 'mail' | 'inbox' | 'foreign-mcp'

/** Ob ein Aufruf vor dem Ausführen eine Freigabe braucht. Ein fremdes MCP-Werkzeug fragt immer (G13). */
export type ToolApproval = 'none' | 'required'

/**
 * Minimaps eigene Werkzeuge. Der Chat lokaler Modelle bekommt die ersten fünf (`ownTools`); `find_files`, `grep` und
 * `view_image` gehören zu den Ordnerwerkzeugen der Agenten-Turns (`folderTools`, agent-inbox/17).
 */
export const OWN_TOOL_NAMES = [
  'read_file',
  'list_dir',
  'search',
  'edit_file',
  'write_file',
  'find_files',
  'grep',
  'view_image'
] as const
export type OwnToolName = (typeof OWN_TOOL_NAMES)[number]

/**
 * Warum ein Werkzeug nichts lieferte; die Gründe des Datei-Ports (`FileReason`) und dazu:
 * - `unknown-tool`: Das Register kennt den Namen nicht.
 * - `invalid-input`: Die Eingabe passt nicht zum Schema des Werkzeugs.
 * - `not-a-folder`: `list_dir` oder `search` an einer Datei bzw. etwas anderem.
 * - `offset-out-of-range`: `read_file` mit `offset` hinter der letzten Zeile.
 * - `old-not-found`, `old-ambiguous`: `old` kommt in der Datei nicht oder mehr als einmal vor.
 * - `no-change`: `old` und `new` sind gleich.
 * - `search-unavailable`: Die Textsuche läuft auf diesem Rechner nicht (kein ripgrep).
 * - `not-granted`: Die Session hat das Recht des Werkzeugs (nicht mehr), etwa keine Erweiterung im Arbeitsordner
 *   oder kein Grant des Studios (G28: wirksam ist die Schnittmenge aus Werkzeug und Session).
 * - `protected`: Ein Agenten-Turn wollte etwas ändern, das ohne Aufsicht niemand ändert (`protected-entries.ts`).
 * - `not-an-image`: `view_image` an einer Datei, die kein Bild ist.
 * - die Gründe eines fremden MCP-Servers (`MCP_REASONS`, ollama-integration/11).
 */
export const TOOL_REASONS = [
  ...FILE_REASONS,
  'unknown-tool',
  'invalid-input',
  'not-a-folder',
  'offset-out-of-range',
  'old-not-found',
  'old-ambiguous',
  'no-change',
  'search-unavailable',
  'not-granted',
  'protected',
  'not-an-image',
  ...MCP_REASONS
] as const
export type ToolReason = (typeof TOOL_REASONS)[number]

/**
 * Diese Gründe heißen in einem Agenten-Turn: Das Profil deckt den Aufruf nicht, der Turn braucht einen Menschen. Alles
 * andere, auch eine Datei ohne Leserecht des Systems (`denied`), ist ein gewöhnlicher Fehler des Werkzeugs.
 */
export const FORBIDDEN_REASONS = ['outside', 'protected'] as const satisfies readonly ToolReason[]

/** Die Grenzen der eigenen Werkzeuge (G14): knappe Ausgaben für kleine Modelle. */
export const OWN_TOOL_LIMITS = {
  /** So viele Zeilen liest `read_file` ohne `limit`, und höchstens so viele mit. */
  readLines: 200,
  /** Längere Zeilen kürzt `read_file`. */
  lineLength: 1000,
  /** So viele Einträge nennt `list_dir` höchstens. */
  listEntries: 300,
  /** So viele Treffer nennt `search` höchstens; danach bricht die Suche ab. */
  searchMatches: 50,
  /** So viele Treffer je Datei. */
  searchPerFile: 5,
  /** So lang ist eine Trefferzeile höchstens. */
  searchLineLength: 200,
  /** Längste Eingabe für `pattern`, `old`, `new` und `content` (Zeichen). */
  patternLength: 200,
  textLength: 200_000,
  /** So viele unveränderte Zeilen stehen im Diff der Freigabe vor und nach der Änderung. */
  diffContext: 3
} as const

/** Die Grenzen der Ordnerwerkzeuge (agent-inbox/17): so weit wie Read, Glob und Grep von Claude Code. */
export const FOLDER_TOOL_LIMITS = {
  readLines: 2000,
  /** So viele Dateien nennt `find_files` höchstens. */
  files: 200,
  matches: 250,
  matchesPerFile: 50,
  matchLineLength: 500,
  patternLength: 1000,
  /** So groß darf ein Bild sein; in base64 bleibt die Antwort unter `MCP_REPLY_MAX_BYTES`. */
  imageBytes: 2_900_000
} as const

const path = (what: string) => v.pipe(v.string(), v.maxLength(1024), v.description(what))
const text = (what: string) => v.pipe(v.string(), v.maxLength(OWN_TOOL_LIMITS.textLength), v.description(what))
const lineNumber = (what: string) => v.pipe(v.number(), v.integer(), v.minValue(1), v.description(what))

const readFileInput = (lines: number) =>
  v.strictObject({
    path: path('File path relative to the working folder.'),
    offset: v.optional(lineNumber('First line to read, starting at 1. Default 1.')),
    limit: v.optional(lineNumber(`Number of lines to read, at most ${lines}.`))
  })
const readFileDescription = (lines: number): string =>
  `Read a text file. Returns up to ${lines} lines, each prefixed with its line number. Use offset and limit to read further.`

const pattern = (what: string) =>
  v.pipe(v.string(), v.minLength(1), v.maxLength(FOLDER_TOOL_LIMITS.patternLength), v.description(what))

const writeFileInput = (what: string) =>
  v.strictObject({ path: path(what), content: text('Full content of the new file.') })

/** Die Eingaben der eigenen Werkzeuge (G14). Pfade relativ zum Arbeitsordner, mit `/`. */
export const ownToolInputs = {
  read_file: readFileInput(OWN_TOOL_LIMITS.readLines),
  list_dir: v.strictObject({
    path: v.optional(path('Folder path relative to the working folder. Default: the working folder itself.'))
  }),
  search: v.strictObject({
    pattern: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(OWN_TOOL_LIMITS.patternLength),
      v.description('Exact text to find, case-insensitive. Not a regular expression.')
    ),
    path: v.optional(path('Only search in this folder or file, relative to the working folder.'))
  }),
  edit_file: v.strictObject({
    path: path('File path relative to the working folder.'),
    old: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(OWN_TOOL_LIMITS.textLength),
      v.description('Exact text to replace. It must occur exactly once in the file.')
    ),
    new: text('Replacement text.')
  }),
  write_file: writeFileInput('Path of the new file relative to the working folder. Its folder must exist.'),
  find_files: v.strictObject({
    pattern: pattern('Glob pattern such as **/*.ts or src/**/*.{js,json}.'),
    path: v.optional(path('Only look in this folder, relative to the working folder.'))
  }),
  grep: v.strictObject({
    pattern: pattern('Regular expression (Rust syntax) to find in the lines of the files.'),
    path: v.optional(path('Only search in this folder or file, relative to the working folder.')),
    glob: v.optional(pattern('Only search in files that match this glob pattern, such as *.ts.')),
    ignore_case: v.optional(v.pipe(v.boolean(), v.description('Match upper and lower case alike. Default false.')))
  }),
  view_image: v.strictObject({
    path: path('Path of a PNG, JPEG, GIF or WebP file relative to the working folder.')
  })
} as const satisfies Readonly<Record<OwnToolName, v.GenericSchema>>

export type OwnToolInput<N extends OwnToolName> = v.InferOutput<(typeof ownToolInputs)[N]>

/** Was die eigenen Werkzeuge dem Modell über sich sagen. */
export const ownToolDescriptions: Readonly<Record<OwnToolName, string>> = {
  read_file: readFileDescription(OWN_TOOL_LIMITS.readLines),
  list_dir: 'List the entries of one folder (one level, folders end with /). Files ignored by .gitignore are left out.',
  search: `Find an exact text (case-insensitive, not a regular expression) in the files of the working folder. Returns at most ${OWN_TOOL_LIMITS.searchMatches} matches as path:line: text.`,
  edit_file:
    'Replace text in an existing file. old must occur exactly once; include enough surrounding lines to make it unique. The user approves the change first.',
  write_file:
    'Create a new file with the given content. Fails if the file exists; use edit_file to change it. The user approves the file first.',
  find_files: `Find files by name with a glob pattern. Returns at most ${FOLDER_TOOL_LIMITS.files} paths. Leaves out .git and node_modules unless path names them.`,
  grep: `Find lines with a regular expression in the files of the working folder. Returns at most ${FOLDER_TOOL_LIMITS.matches} matches as path:line: text. Leaves out what .gitignore excludes unless path names it.`,
  view_image: 'Look at an image file of the working folder.'
}

/** `read_file` für einen Agenten-Turn: dasselbe Werkzeug mit weiterer Grenze. */
export const folderReadTool = {
  input: readFileInput(FOLDER_TOOL_LIMITS.readLines),
  description: readFileDescription(FOLDER_TOOL_LIMITS.readLines)
}

/** Der Satz eines Grunds im Katalog; ein neuer Grund ohne Text fällt beim Typprüfen auf. */
const reasonText = (reason: ToolReason): PromptTextId => `ollama.result.reason.${reason}`

/** Der Satz, mit dem ein Grund ans Modell zurückgeht (G14); der Satz geht als Wert in den Rahmen, nie als Vorlage. */
export const toolReasonMessage = (reason: ToolReason, text: PromptTextOf = catalogueTexts('en')): string =>
  fillPlaceholders(text('ollama.result.error'), { message: text(reasonText(reason)) })

/** Der Text für das Modell zu einem Ergebnis eines Werkzeugs; ein Grund als kurzer Satz (G14). */
export const toolResultText = (
  result: { text: string } | { reason: ToolReason },
  text: PromptTextOf = catalogueTexts('en')
): string => ('reason' in result ? toolReasonMessage(result.reason, text) : result.text)

/** Die Schreibwerkzeuge eines Agenten-Turns, ohne den Satz von der Freigabe (agent-inbox/61). */
export const folderWriteDescriptions = {
  edit_file:
    'Replace text in an existing file. old must occur exactly once; include enough surrounding lines to make it unique.',
  write_file:
    'Create a new file with the given content, along with missing folders. Fails if the file exists; use edit_file to change it.'
} as const

/** `write_file` eines Agenten-Turns legt fehlende Ordner mit an; im Chat muss der Ordner da sein. */
export const folderWriteFileInput = writeFileInput('Path of the new file relative to the working folder.')
