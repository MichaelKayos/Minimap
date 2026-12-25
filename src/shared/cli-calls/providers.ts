/**
 * Die Tabelle der Anbieter für CLI-Aufrufe (cli-aufrufe/54, ADR 0045): was einen Anbieter ausmacht, einmal je Anbieter.
 * Auswahllisten, Vereinigungstypen, Programmsuche, Probe, Startwege, Aliasse und die Ordnung der Modi leiten sich daraus
 * ab; seine Wege stehen in `catalog.ts`. Reine Daten ohne Importe: Die Formen der Wege (`types.ts`) nehmen von hier die
 * Kennung des Anbieters.
 */

/** Wo die Programmsuche nach dem Programm eines Anbieters schaut (`adapters/agent-programs/`). */
export interface ProgramSearchFacts {
  /** Die Dateinamen in ihrer Folge; eine `.cmd` darunter heißt: Der Anbieter startet auch über eine Batch-Datei. */
  readonly files: { readonly win32: readonly string[]; readonly posix: readonly string[] }
  /** Die Ordner der Installation; `~` ist der Ordner des Nutzers, `%NAME%` am Anfang eine Variable der Umgebung. */
  readonly folders: { readonly win32: readonly string[]; readonly posix: readonly string[] }
  /** Diese Ordner vor dem PATH statt danach. */
  readonly foldersFirst?: true
}

interface ProgramFacts {
  /** Der Name der CLI, solange kein Programm gefunden ist. */
  readonly name: string
  /** `platform`: Die Plattform findet das Programm und legt beim Start die Grundumgebung darunter (ADR 0007). */
  readonly search: 'platform' | ProgramSearchFacts
  /** Der Weg der Proben; sein Aufruf `version` fragt `--version`. */
  readonly probe: string
  /** Der Aufruf dieses Wegs, der `--help` fragt; ein Weg mit eigener Hilfe nennt seinen in `helpCall`. */
  readonly help: string
  /** Die Version in der Ausgabe von `--version`, als erste Gruppe; passt es nicht, ist es ein anderes Programm. */
  readonly version: RegExp
  /** Die Mindestversion, nie eine genaue; fehlt sie, gilt jede. */
  readonly minVersion?: string
}

/**
 * Eine Liste in einem Profil: `grows`: mehr Namen lockern, sonst weniger; `json`: als JSON statt mit Komma;
 * `absentIsAll`: Ohne den Eintrag bietet die CLI alles an.
 */
interface ListFacts {
  readonly json: boolean
  readonly grows: boolean
  readonly absentIsAll?: true
  readonly consequence: 'tools' | 'asks'
}

export interface CliProvider {
  /** Der Anbieter der Sessions, dem er entspricht (`agy` startet Sessions von `gemini`); fehlt ohne Sessions. */
  readonly session?: string
  /** Fehlt bei Minimaps eigenen Prozessen: kein Programm zu suchen, keine Hilfe, kein Teil „Aufruf“. */
  readonly program?: ProgramFacts
  /** Der Weg des Starts im Terminal, dessen Profile der Dialog „Neue Session“ anbietet. */
  readonly start?: string
  /** Namen desselben Flags in `--help`: Ist einer fest, sind es alle. */
  readonly aliases?: readonly (readonly string[])[]
  /**
   * Der Eintrag des Freigabemodus und wie viel jeder Modus ohne Rückfrage erlaubt; ein unbekannter gilt als der
   * freieste. `unlock`: der Schalter, der den freiesten erst wählbar macht.
   */
  readonly modes?: {
    readonly entry: string
    readonly freedom: Readonly<Record<string, number>>
    readonly unlock?: string
  }
  /** Die Einträge der Profile, die Listen von Werkzeugen oder Regeln sind. */
  readonly lists?: Readonly<Record<string, ListFacts>>
  /** Der Eintrag mit Regeln als JSON-Objekt und seine Schalter, die auf den Arbeitsordner begrenzen. */
  readonly folders?: { readonly entry: string; readonly limits: readonly string[] }
}

const table = {
  claude: {
    session: 'claude',
    program: {
      name: 'claude',
      search: 'platform',
      probe: 'claude.probe',
      help: 'help',
      version: /^(\d+\.\d+\.\d+) \(Claude Code\)/
    },
    start: 'claude.terminal',
    // Wie `claude --help` sie nennt (`-p, --print`, `-r, --resume`, `--allowedTools, --allowed-tools`).
    aliases: [
      ['-p', '--print'],
      ['-r', '--resume'],
      ['-v', '--version'],
      ['-h', '--help'],
      ['--allowedTools', '--allowed-tools'],
      ['--disallowedTools', '--disallowed-tools']
    ],
    modes: {
      entry: 'permission-mode',
      freedom: { plan: 0, default: 1, manual: 1, acceptEdits: 2, auto: 3, dontAsk: 3, bypassPermissions: 4 },
      unlock: 'allow-dangerously-skip-permissions'
    },
    lists: {
      tools: { json: false, grows: true, absentIsAll: true, consequence: 'tools' },
      'disallowed-tools': { json: false, grows: false, consequence: 'tools' },
      'permissions-deny': { json: true, grows: false, consequence: 'tools' },
      'permissions-allow': { json: true, grows: true, consequence: 'asks' },
      'permissions-ask': { json: true, grows: false, consequence: 'asks' }
    },
    folders: {
      entry: 'permissions',
      limits: ['blockReadsOutsideWorkingDirectories', 'blockWritesOutsideWorkingDirectories']
    }
  },
  codex: {
    session: 'codex',
    program: {
      name: 'codex',
      search: {
        // Nur die `codex.exe`, kein Shim: Die Wege von Codex kennen keine Batch-Datei.
        files: { win32: ['codex.exe'], posix: ['codex'] },
        folders: {
          win32: [
            '%APPDATA%/npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin'
          ],
          posix: ['~/.local/bin', '/opt/homebrew/bin', '/usr/local/bin']
        },
        foldersFirst: true
      },
      probe: 'codex.probe',
      help: 'chat-help',
      version: /^codex-cli (\d{1,5}\.\d{1,5}\.\d{1,5})$/,
      // Die erste mit dem geprüften App Server.
      minVersion: '0.175'
    }
  },
  antigravity: {
    session: 'gemini',
    program: {
      name: 'agy',
      search: {
        files: { win32: ['agy.exe', 'agy.cmd'], posix: ['agy'] },
        folders: {
          win32: ['~/.gemini/antigravity-cli/bin', '~/.agy/bin', '%LOCALAPPDATA%/agy/bin'],
          posix: ['~/.gemini/antigravity-cli/bin', '~/.agy/bin', '/opt/homebrew/bin', '~/.local/bin', '/usr/local/bin']
        }
      },
      probe: 'antigravity.probe',
      help: 'help',
      version: /^(?:agy\s+)?v?(\d+\.\d+(?:\.\d+)?)\b/i
    },
    start: 'antigravity.terminal',
    modes: { entry: 'mode', freedom: { plan: 0, 'accept-edits': 2, auto: 3 } }
  },
  minimap: {}
} as const satisfies Readonly<Record<string, CliProvider>>

type Table = typeof table
export type CliProviderId = keyof Table
type Having<Field extends keyof CliProvider> = {
  [Id in CliProviderId]: Table[Id] extends Readonly<Record<Field, unknown>> ? Id : never
}[CliProviderId]

/** Die Anbieter mit eigenem Programm; Minimaps eigene Prozesse startet die App selbst. */
export type ProgramProvider = Having<'program'>
/** Die Anbieter mit einem Freigabemodus in ihren Profilen (`modes`). */
export type ModeProvider = Having<'modes'>
/** Die Anbieter der Sessions, die im Terminal mit einem Profil starten. */
export type StartingSession = Table[Having<'start'>]['session']

export const CLI_PROVIDERS: Readonly<
  Record<CliProviderId, CliProvider> & Record<ProgramProvider, CliProvider & { readonly program: ProgramFacts }>
> = table
