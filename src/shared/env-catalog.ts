/**
 * Der Katalog der Umgebungsvariablen `MINIMAP_*` (architecture/119, Faktor III in `docs/twelve-factor.md`, Regel Q32).
 * Umgebungsvariablen gibt es nur für Entwicklung, Tests und Diagnose, nie als zweiten Weg für Einstellungen von
 * Nutzern; die stehen in `SETTINGS` (`settings.ts`).
 *
 * Gelesen wird einmal am Start am Rand (`main/index.ts`, `main/app/host-parts.ts`, der PTY-Helfer unter Windows): Der
 * Aufrufer gibt `process.env` als Objekt hinein, hier gibt es kein Node. Ein ungültiger Wert gilt als die Vorgabe und
 * steht als Zeile im Protokoll, eine unbekannte `MINIMAP_*`-Variable als Warnzeile (`reportEnvNotes`). Werte von
 * Geheimnissen und von unbekannten Variablen stehen nie im Protokoll, nur ihre Namen.
 *
 * Drei Listen: `ENV_CATALOG` liest die App; `ENV_HANDOFFS` setzt Minimap selbst für einen Kindprozess (keine
 * Konfiguration); `TOOL_VARIABLES` und `TOOL_PREFIXES` lesen nur Skripte und Testtreiber. Die beiden letzten kennt der
 * Leser nur, damit sie keine Warnung geben. Die Tabelle für Menschen steht in `docs/twelve-factor.md`.
 */
import * as v from 'valibot'

/** Wofür eine Variable da ist (Q32). */
type EnvKind = 'development' | 'test' | 'diagnostics'

/** Ein Eintrag des Katalogs: `schema` prüft den Text, sonst gilt `fallback`. */
export interface EnvEntry<T, F> {
  readonly schema: v.GenericSchema<string, T>
  readonly fallback: F
  readonly kind: EnvKind
  /** Der Wert steht nie im Protokoll, auch nicht, wenn er ungültig ist. */
  readonly secret: boolean
}

type Catalog = Readonly<Record<string, EnvEntry<unknown, unknown>>>

/** `0` oder `1`; ohne Wert `false`. */
const flag = v.pipe(
  v.picklist(['0', '1']),
  v.transform((value) => value === '1')
)

export const ENV_CATALOG = {
  /**
   * Nagelt die Sprache für Tests und Screenshots fest; schlägt die Wahl im Menü (`resolveLanguage`). Ohne: die
   * Wahl im Menü, sonst das System. Die E2E-Suite setzt und löscht sie im laufenden Hauptprozess
   * (`tests/e2e/support/driver.mjs`); darum fragt die Sprache sie bei jedem Mal (`envValue` in `host-parts.ts`).
   */
  MINIMAP_LANGUAGE: { schema: v.picklist(['de', 'en']), fallback: undefined, kind: 'test', secret: false },
  /** Name des Prüfprofils im Temp-Ordner für die Paketprobe `--qualify-session-storage` (`qualifyStorage`). */
  MINIMAP_QUALIFICATION: { schema: v.string(), fallback: undefined, kind: 'test', secret: false },
  /** Wie viel das Protokoll schreibt; `debug` nur zur Diagnose (Q33, architecture/120, `folderLog`). */
  MINIMAP_LOG_LEVEL: {
    schema: v.picklist(['error', 'warn', 'info', 'debug']),
    fallback: 'info',
    kind: 'diagnostics',
    secret: false
  },
  /** `1`: Der PTY-Helfer unter Windows tut so, als fehle ConPTY; wirkt nur im E2E-Build (reliability/15). */
  MINIMAP_E2E_HIDE_CONPTY: { schema: flag, fallback: false, kind: 'test', secret: false },
  /** `1`: Fenster öffnen im Hintergrund, ohne unter macOS den Fokus zu nehmen; wirkt nur im E2E-Build (`tests/e2e/run.mjs`). */
  MINIMAP_E2E_BACKGROUND: { schema: flag, fallback: false, kind: 'test', secret: false }
} as const satisfies Catalog

/**
 * Was Minimap einem Kindprozess setzt. Die App liest sie nicht als Konfiguration; stehen sie in ihrer eigenen
 * Umgebung (etwa eine App, die im Terminal eines Worktrees gestartet wird), sind sie bekannt und bleiben still.
 */
export const ENV_HANDOFFS = {
  /** Kanal des Postfachs für das Einzelprogramm `inbox` (`adapters/inbox-stdio/launch.ts`). */
  MINIMAP_INBOX_CLIENT: { secret: true },
  /** Kennung des Turns, den `claude -p` an den MCP-Server `inbox` gibt (`claude-print-process.ts`). */
  MINIMAP_INBOX_TURN: { secret: true },
  /** Pipe des Studio-Werkzeugs `report_result` (`shared/studio/studio-tool.ts`). */
  MINIMAP_STUDIO_PIPE: { secret: false },
  /** Token des Studio-Werkzeugs; der MCP-Prozess löscht es nach dem Lesen. */
  MINIMAP_STUDIO_TOKEN: { secret: true },
  /** Ordner der einen Erweiterung, Vorlage und Datei des Grants für den MCP-Server „extensions“ (`shared/extension-tools/tools.ts`). */
  MINIMAP_EXTENSION_FOLDER: { secret: false },
  MINIMAP_EXTENSION_TEMPLATE: { secret: false },
  MINIMAP_EXTENSION_GRANT: { secret: false },
  /** Name, Branch, Basis und Portblock eines Worktrees für Agenten und Skripte darin (`shared/git/worktree-agent.ts`). */
  MINIMAP_WORKTREE: { secret: false },
  MINIMAP_WORKTREE_BRANCH: { secret: false },
  MINIMAP_WORKTREE_BASE: { secret: false },
  MINIMAP_PORT_BASE: { secret: false },
  /** Eingaben eines Workflow-Skripts als JSON (`workflows/services/local.ts`). */
  MINIMAP_INPUTS: { secret: false },
  /** Token und Port des MCP-Endpunkts für jede PTY und jeden Agenten (`shared/mcp/endpoint.ts`). */
  MINIMAP_MCP_TOKEN: { secret: true },
  MINIMAP_MCP_PORT: { secret: false },
  /** Adresse der lokalen Tür der Agenten-API für die CLI `minimap` (`shared/agent-api/door-frames.ts`). */
  MINIMAP_AGENT_DOOR: { secret: false },
  /** Token je Session der Agenten-API für Sessions, die Minimap startet (`shared/agent-api/caller-tokens.ts`). */
  MINIMAP_AGENT_TOKEN: { secret: true },
  /** Client-Token eines fremden Clients; der Nutzer trägt es dort ein, die CLI und der stdio-Server `minimap` lesen es. */
  MINIMAP_CLIENT_TOKEN: { secret: true }
} as const satisfies Readonly<Record<string, { secret: boolean }>>

/** Geheimnisse eines Workflow-Skripts, je Name ein Eintrag (`workflows/services/local.ts`). */
const SECRET_PREFIX = 'MINIMAP_SECRET_'

/** Was nur Skripte (`scripts/`) und Testtreiber (`tests/`, `vitest.config.ts`) lesen. */
export const TOOL_VARIABLES: readonly string[] = [
  'MINIMAP_TEST_WORKERS',
  'MINIMAP_SERIAL_IO',
  'MINIMAP_SMOKE_XVFB',
  'MINIMAP_SCREENSHOT_OUTPUT_DIR',
  'MINIMAP_WORKSPACE_LAYOUT_SHOTS',
  'MINIMAP_FAKE_CLAUDE_ECHO',
  'MINIMAP_MANIFEST',
  'MINIMAP_LOCAL_CLAUDE',
  'MINIMAP_LOCAL_CODEX',
  'MINIMAP_REAL_CLAUDE_TURN',
  'MINIMAP_MEASURE_MIGRATION'
]

/** Ganze Familien der Testtreiber und Messungen (`tests/e2e/`, `scripts/measure/`). */
const TOOL_PREFIXES = ['MINIMAP_E2E_', 'MINIMAP_LATENZ_']

/** Die Werte eines Katalogs: je Eintrag die Ausgabe des Schemas oder die Vorgabe. */
export type EnvValues<C extends Catalog = typeof ENV_CATALOG> = {
  -readonly [K in keyof C]: C[K] extends EnvEntry<infer T, infer F> ? T | F : never
}

/** `process.env` oder ein Objekt wie es. */
type EnvSource = Readonly<Record<string, string | undefined>>

/** Was ins Protokoll gehört. `value` fehlt bei Geheimnissen; unbekannte Variablen tragen nie einen Wert. */
type EnvNote = { kind: 'invalid'; name: string; value?: string; fallback: unknown } | { kind: 'unknown'; name: string }

export interface EnvReading<C extends Catalog = typeof ENV_CATALOG> {
  values: EnvValues<C>
  notes: readonly EnvNote[]
}

/** So viel von einem ungültigen Wert steht im Protokoll. */
const VALUE_LIMIT = 80

/** Ein leerer Text gilt wie kein Wert (`VAR=` in der Shell). */
function parse(entry: EnvEntry<unknown, unknown>, raw: string | undefined) {
  if (raw === undefined || raw === '') return { value: entry.fallback, valid: true }
  const parsed = v.safeParse(entry.schema, raw)
  return parsed.success ? { value: parsed.output, valid: true } : { value: entry.fallback, valid: false }
}

function isKnown(name: string, catalog: Catalog): boolean {
  return (
    Object.hasOwn(catalog, name) ||
    Object.hasOwn(ENV_CATALOG, name) ||
    Object.hasOwn(ENV_HANDOFFS, name) ||
    TOOL_VARIABLES.includes(name) ||
    [SECRET_PREFIX, ...TOOL_PREFIXES].some((prefix) => name.startsWith(prefix))
  )
}

/** Liest alle Einträge von `catalog` aus `source`; Tests geben einen eigenen Katalog. */
export function readEnv(source: EnvSource): EnvReading
export function readEnv<C extends Catalog>(source: EnvSource, catalog: C): EnvReading<C>
export function readEnv(source: EnvSource, catalog: Catalog = ENV_CATALOG): EnvReading<Catalog> {
  const values: Record<string, unknown> = {}
  const notes: EnvNote[] = []
  for (const [name, entry] of Object.entries(catalog)) {
    const raw = source[name]
    const { value, valid } = parse(entry, raw)
    values[name] = value
    if (!valid)
      notes.push({
        kind: 'invalid',
        name,
        ...(!entry.secret && raw !== undefined && { value: raw.slice(0, VALUE_LIMIT) }),
        fallback: entry.fallback
      })
  }
  const unknown = Object.keys(source).filter((name) => name.startsWith('MINIMAP_') && !isKnown(name, catalog))
  for (const name of unknown.sort()) notes.push({ kind: 'unknown', name })
  return { values: values as EnvValues<Catalog>, notes }
}

/** Ein Eintrag allein, ohne Zeile im Protokoll; für die Sprache, die die E2E-Suite im laufenden Prozess ändert. */
export function envValue<K extends keyof typeof ENV_CATALOG>(source: EnvSource, name: K): EnvValues[K] {
  return parse(ENV_CATALOG[name], source[name]).value as EnvValues[K]
}

/** Schreibt die Befunde ins Protokoll: je ungültigem Wert eine Zeile, die unbekannten Namen in einer Warnzeile. */
export function reportEnvNotes(
  log: {
    info(operation: string, details: Record<string, unknown>): void
    warn(operation: string, details: Record<string, unknown>): void
  },
  notes: readonly EnvNote[]
): void {
  const unknown: string[] = []
  for (const note of notes) {
    if (note.kind === 'unknown') unknown.push(note.name)
    else
      log.info('env.invalid', {
        name: note.name,
        ...(note.value !== undefined && { value: note.value }),
        fallback: note.fallback
      })
  }
  if (unknown.length > 0) log.warn('env.unknown', { names: unknown })
}
