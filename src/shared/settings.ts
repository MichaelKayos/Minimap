/**
 * Die Einstellungen der App an einer Stelle (Politur 4.2, app-rahmen/50): je
 * Schlüssel ein Schema aus Valibot mit seiner Vorgabe. Sie stehen in
 * `userData/settings.json`, ein Schlüssel je Einstellung; die des Kerns führt
 * seit app-rahmen/120 und 133 die Einstellungsschicht nach ihrer Definition
 * (`setting-definitions/core.ts`), hier stehen sie weiter für den Vertrag der
 * Fenster und für das Lesen alter Profile. Die Schlüssel sind
 * stabil (`docs/breaking-changes.md`): Ein neuer Name wäre eine neue Einstellung.
 *
 * Dieselben Schemas prüfen die Eingabe über den Vertrag (`contract/settings.ts`);
 * darum ohne `v.transform`, sie gehen ins Manifest des Vertrags. Gelesen wird nach
 * dem Muster aus 2.12 (`readSettings`): Ein Wert, der nicht zum Schema passt, gilt
 * als die Vorgabe, nie als Absturz. Listen und Objekte je Ordner behalten dabei
 * ihre gültigen Einträge, wie vor app-rahmen/50.
 *
 * Eine neue Einstellung: ein Eintrag hier, dann `settings.get`/`settings.set` im
 * Hauptprozess oder `useSettingsStore` in der Oberfläche (`docs/howto/gespeicherte-einstellung.md`).
 */
import * as v from 'valibot'
import { ACCESS_LEVELS } from './agent-api/access'
import { holderKeySchema } from './agent-api/caller'
import { agentProviderIdSchema, DEFAULT_PROVIDER_ID } from './agent-provider'
import {
  CREDENTIAL_PATTERN,
  CREDENTIAL_PATTERN_MAX,
  CREDENTIAL_PATTERNS_MAX,
  credentialFilesDefault
} from './credential-files'
import { historyPolicy } from './markdown-history-policy'
import {
  LISTED_RIBBON_AREAS,
  STORED_RIBBON_AREAS,
  USER_AREA,
  type ListedRibbonArea,
  type UserRibbonArea
} from './ribbon-areas'
import { GIT_BAR_MAX_WIDTH, GIT_BAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from './sidebar-width'
import { isRecord } from './util/as-object'
import { providerTarget } from './sessions/provider-target'
import { contextThresholdSchema, defaultContextThresholds } from './sessions/native-context-usage'
import { BACKLOG_SECTIONS } from './workflow/backlog-sections'
import { MCP_ENDPOINT_DEFAULT_PORT, MCP_ENDPOINT_MAX_PORT, MCP_ENDPOINT_MIN_PORT } from './mcp/endpoint'
import {
  OLLAMA_DEFAULT_PORT,
  OLLAMA_MAX_CONTEXT,
  OLLAMA_MAX_PORT,
  OLLAMA_MIN_CONTEXT,
  OLLAMA_MODEL_NAME_MAX
} from './sessions/ollama'
import { mcpServerList } from './local-agent/mcp-servers'
import { boundedImportMappingSchema } from './workflow/import/mapping'
import { corePlugins } from './plugins'
import { CLI_NAME } from './plugins/define'
import { settingsOf, withPlugins } from './plugins/registry'

/** Ein Ordner als Schlüssel eines Objekts je Ordner. */
const folder = v.pipe(v.string(), v.minLength(1), v.maxLength(1000))
/** Grenze für Listen und Objekte je Ordner, auch für die Eingabe über den Vertrag. */
const MAX_ENTRIES = 10_000

/** So viele zugeklappte Zeilen des Session-Baums merkt sich eine Umgebung; ältere fallen weg. */
export const SESSION_TREE_COLLAPSED_MAX = 300

/** Die Wahlen für den Knopf Schließen (app-rahmen/80): in den Tray oder beenden. */
export const CLOSE_BUTTONS = ['tray', 'quit'] as const
export type CloseButton = (typeof CLOSE_BUTTONS)[number]

/** Die Anzeige des Session-Baums (app-rahmen/73): gruppiert oder ohne Gruppierung. */
const SESSION_TREE_GROUPINGS = ['grouped', 'flat'] as const
export type SessionTreeGrouping = (typeof SESSION_TREE_GROUPINGS)[number]

/** Die `id` einer Erweiterung im Schalter. */
const pluginId = v.pipe(v.string(), v.maxLength(100), v.regex(CLI_NAME))
/** Dazu `*` für jede Nutzer-Erweiterung ohne eigenen Eintrag (`USER_EXTENSIONS` in `./plugins/order.ts`). */
const pluginSwitchName = v.pipe(v.string(), v.maxLength(100), v.regex(/^(?:\*|[a-z][a-z0-9-]*)$/))
/** So viele Erweiterungen merkt sich der Schalter. */
export const MAX_PLUGIN_SWITCHES = 200

const listOf = <S extends v.GenericSchema>(entry: S) => v.pipe(v.array(entry), v.maxLength(MAX_ENTRIES))
const perFolder = <S extends v.GenericSchema>(entry: S) => v.pipe(v.record(folder, entry), v.maxEntries(MAX_ENTRIES))

/**
 * Ein gemerktes `sessions` aus der Zeit vor dem Workspace mit Session-Baum fällt beim Lesen weg (`salvage`).
 * Ein gemerktes `worktrees` bleibt und gilt als Arbeitsstände (`storedRibbonAreas`, M15 Ticket 74).
 */
/**
 * Ein Bereich einer Nutzer-Erweiterung, `<id>.<bereich>` (erweiterungen/29): Das Schema kennt die installierten
 * Erweiterungen nicht (es gilt auch im Hauptprozess), darum nimmt es jeden Wert dieser Form. Fehlt die Erweiterung,
 * bleibt der Wert gemerkt, und beim Gebrauch gilt die Vorgabe (`areaRuns`, `orderedAreas`).
 */
const userArea = v.pipe(v.string(), v.maxLength(200), v.regex(USER_AREA)) as v.GenericSchema<UserRibbonArea>
/** So viele Bereiche von Nutzer-Erweiterungen merken Reihenfolge und Ausblenden des Ribbons. */
export const MAX_USER_AREAS = 100
const ribbonAreaList = v.pipe(
  v.array(v.union([v.picklist(LISTED_RIBBON_AREAS), userArea])),
  v.maxLength(LISTED_RIBBON_AREAS.length + MAX_USER_AREAS)
)

const sidebarWidth = v.optional(
  v.nullable(v.pipe(v.number(), v.integer(), v.minValue(SIDEBAR_MIN_WIDTH), v.maxValue(SIDEBAR_MAX_WIDTH))),
  null
)

/** Die Abschnitte der Git-Leiste, die sich zuklappen lassen (git/06, „Stashes“ git-integration/10). */
export const GIT_BAR_SECTIONS = ['changes', 'stashes', 'history'] as const

/** Die Abschnitte der Ansicht eines Worktrees, die sich zuklappen lassen (worktree-management/29, Q48). */
export type WorktreeSectionId = 'commits' | 'files' | 'uncommitted' | 'ended'
/** Offen (`true`) oder zu; ein fremder Wert kostet nur die Wahl dieses Abschnitts. */
const sectionOpen = v.fallback(v.optional(v.boolean()), undefined)
const worktreeSections = v.object({
  commits: sectionOpen,
  files: sectionOpen,
  uncommitted: sectionOpen,
  ended: sectionOpen
} satisfies Record<WorktreeSectionId, unknown>)

/**
 * Die Git-Leiste einer Umgebung (git/06): offen, gezogene Breite (`null`: keine
 * gewählt), „Nur Branch-Linie“ und die zugeklappten Abschnitte.
 */
const gitBar = v.object({
  open: v.optional(v.boolean(), false),
  width: v.optional(
    v.nullable(v.pipe(v.number(), v.integer(), v.minValue(GIT_BAR_MIN_WIDTH), v.maxValue(GIT_BAR_MAX_WIDTH))),
    null
  ),
  firstParent: v.optional(v.boolean(), false),
  // Ein unbekannter Abschnitt (etwa aus einer anderen Version) klappt nur die Liste auf, nicht die ganze Leiste zurück.
  collapsed: v.fallback(
    v.optional(
      v.pipe(v.array(v.picklist(GIT_BAR_SECTIONS)), v.maxLength(GIT_BAR_SECTIONS.length)),
      (): (typeof GIT_BAR_SECTIONS)[number][] => []
    ),
    (): (typeof GIT_BAR_SECTIONS)[number][] => []
  )
})

export const providerSlots = ['provider-first', 'provider-second', 'provider-third'] as const
const providerActions = v.partial(
  v.strictObject(v.entriesFromList(providerSlots, v.union([providerTarget, v.picklist(['settings', 'dialog'])])))
)
/** Ein Modell von Ollama, wie es `/api/tags` nennt (ollama-integration/09). */
const ollamaModelName = v.pipe(v.string(), v.minLength(1), v.maxLength(OLLAMA_MODEL_NAME_MAX))
const ollamaContext = v.pipe(v.number(), v.integer(), v.minValue(OLLAMA_MIN_CONTEXT), v.maxValue(OLLAMA_MAX_CONTEXT))

/** Zuletzt gefaltete Dokumente. Der Schlüssel enthält Umgebung und relativen Dateinamen. */
export const MARKDOWN_FOLD_FILES = 100
export const MARKDOWN_POSITION_FILES = 100

const readerSchema = v.object({
  font: v.picklist(['sans', 'serif', 'mono']),
  size: v.pipe(v.number(), v.integer(), v.minValue(13), v.maxValue(22)),
  width: v.picklist(['narrow', 'normal', 'full']),
  leading: v.picklist(['workspace', 'compact', 'normal', 'relaxed']),
  metadata: v.boolean(),
  theme: v.picklist(['minimap', 'light', 'paper'])
})

export type ReaderSettings = v.InferOutput<typeof readerSchema>

/** Workspace ist der Ausgangspunkt der Dateivorschau und das Ziel von „Zurücksetzen“. */
export function readerDefaults(): ReaderSettings {
  return { font: 'sans', size: 15, leading: 'workspace', width: 'full', metadata: false, theme: 'minimap' }
}

const credentialNames = v.pipe(
  v.array(v.pipe(v.string(), v.maxLength(CREDENTIAL_PATTERN_MAX), v.regex(CREDENTIAL_PATTERN))),
  v.maxLength(CREDENTIAL_PATTERNS_MAX)
)

/** Die Liste: Schlüssel in `settings.json` → Schema mit Vorgabe (`v.optional(schema, vorgabe)`). */
const CORE_SETTINGS = {
  /** Je Umgebung nur die ausdrücklich gewählten Hostnamen. Keine URLs, Pfade oder Einmalfreigaben. */
  markdownImageAccess: v.optional(
    perFolder(
      v.pipe(v.record(v.pipe(v.string(), v.maxLength(253)), v.picklist(['allow', 'block'])), v.maxEntries(1000))
    ),
    () => ({})
  ),
  markdownSelection: v.optional(v.boolean(), true),
  markdownLinkPreview: v.optional(v.boolean(), true),
  markdownShortCode: v.optional(v.boolean(), true),
  markdownShare: v.optional(v.pipe(v.number(), v.integer(), v.minValue(20), v.maxValue(80)), 50),
  markdownMode: v.optional(v.picklist(['read', 'split', 'source']), 'read'),
  markdownDoubleClick: v.optional(v.boolean(), true),
  markdownPositions: v.optional(
    v.pipe(v.record(v.string(), v.pipe(v.number(), v.minValue(0))), v.maxEntries(MARKDOWN_POSITION_FILES)),
    () => ({})
  ),
  markdownHistory: v.optional(historyPolicy, () => ({ enabled: true, days: 30, perFile: 50, mib: 250 })),
  markdownFolds: v.optional(
    v.pipe(v.record(v.string(), listOf(v.string())), v.maxEntries(MARKDOWN_FOLD_FILES)),
    () => ({})
  ),
  markdownReader: v.optional(readerSchema, readerDefaults),
  /** „Automatisch speichern“ (Menü Datei). */
  autoSave: v.optional(v.boolean(), false),
  /** Die Sprache aus dem Menü; `system`: wie das System. */
  language: v.optional(v.picklist(['system', 'de', 'en']), 'system'),
  /** Die gezogene Breite der Seitenleiste in ganzen Pixeln; `null`: keine gewählt. */
  sidebarWidth,
  rightSidebarWidth: sidebarWidth,
  /** Seitenleiste im breiten Fenster eingeklappt (app-rahmen/31). */
  sidebarCollapsed: v.optional(v.boolean(), false),
  /** Das Ribbon zeigt Symbol und Beschriftung statt nur Symbole, für alle Ordner (app-rahmen/65). */
  ribbonExpanded: v.optional(v.boolean(), false),
  /**
   * Die Reihenfolge der Ribbon-Bereiche und die ausgeblendeten, für alle Ordner
   * (app-rahmen/77). Leer: die Vorgabe; fehlt ein Bereich in der Reihenfolge, steht er am Ende.
   */
  ribbonOrder: v.optional(ribbonAreaList, (): (ListedRibbonArea | UserRibbonArea)[] => []),
  ribbonHidden: v.optional(ribbonAreaList, (): (ListedRibbonArea | UserRibbonArea)[] => []),
  /**
   * Der zuletzt gewählte Ribbon-Bereich je Ordner (user-interface/07, app-rahmen/64). Der
   * Schlüssel bleibt aus der Zeit der Reiter; deren Werte gelten weiter (Entscheidung 14),
   * auch das frühere `sessions`, das die Oberfläche als Workspace liest (`ribbonAreaOf`).
   */
  projectMapView: v.optional(
    perFolder(
      v.object({
        list: v.boolean(),
        overview: v.boolean(),
        days: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(3650)), 30)
      })
    ),
    () => ({})
  ),
  sidebarTabs: v.optional(perFolder(v.union([v.picklist(STORED_RIBBON_AREAS), userArea])), () => ({})),
  /** Die Git-Leiste je Umgebung (git/06). */
  gitBar: v.optional(perFolder(gitBar), () => ({})),
  nativeCompanions: v.optional(
    perFolder(v.picklist(['preview', 'team', 'changes', 'environment', 'plan'])),
    () => ({})
  ),
  /** Globaler Standard-Anbieter für neue Sessions (gemini-integration/06). */
  defaultProvider: v.optional(agentProviderIdSchema, DEFAULT_PROVIDER_ID),
  preferredSessionKind: v.optional(v.picklist(['terminal', 'native']), 'terminal'),
  providerActions: v.optional(providerActions, () => ({})),
  /**
   * Claude nativ startet seine Turns mit `--safe-mode` (agenten-zugriff/11, Entscheidung vom 2026-12-21): Vorgabe aus,
   * denn der Schalter nimmt auch den Server `minimap` aus `--mcp-config` (keine Ansicht, kein Blick).
   */
  claudeSafeMode: v.optional(v.boolean(), false),
  recentSessionTemplates: v.optional(v.pipe(v.array(v.pipe(v.string(), v.maxLength(60))), v.maxLength(3)), () => []),
  /** Die Darstellung der Übersicht „Alle Sessions“. */
  sessionsLayout: v.optional(v.picklist(['cards', 'table']), 'cards'),
  /** Die zuletzt gewählte Zuordnung von „Anforderungen importieren“ (workflow-board/62, Spec Entscheidung 11), ohne Umformung; getrimmt wird beim Lesen. */
  requirementsImport: v.optional(perFolder(boundedImportMappingSchema), () => ({})),
  /** Die eingeklappten Abschnitte des Feature Backlogs je Umgebung (workflow-board/49). */
  backlogCollapsed: v.optional(
    perFolder(v.pipe(v.array(v.picklist(BACKLOG_SECTIONS)), v.maxLength(BACKLOG_SECTIONS.length))),
    () => ({})
  ),
  /**
   * Die zugeklappten Zeilen des Session-Baums je Umgebung, als Schlüssel der Zeile
   * (`f:…`, `t:…`, `s:…`). Höchstens `SESSION_TREE_COLLAPSED_MAX`, die jüngsten zuletzt.
   */
  sessionTreeCollapsed: v.optional(
    perFolder(v.pipe(v.array(v.pipe(v.string(), v.maxLength(2000))), v.maxLength(SESSION_TREE_COLLAPSED_MAX))),
    () => ({})
  ),
  /**
   * Der Session-Baum je Umgebung gruppiert (Feature › Ticket › Session) oder ohne
   * Gruppierung als flache Liste (app-rahmen/73); ohne Wahl gruppiert.
   */
  sessionTreeGrouping: v.optional(perFolder(v.picklist(SESSION_TREE_GROUPINGS)), () => ({})),
  /** Der Abschnitt „Designsysteme“ im Studio je Ordner eingeklappt (design-systems/05, D31); ohne Wahl offen. */
  studioDesignSystemsCollapsed: v.optional(perFolder(v.boolean()), () => ({})),
  /**
   * Die Abschnitte der Ansicht eines Worktrees, für alle Worktrees gemeinsam (worktree-management/29):
   * je Abschnitt offen (`true`) oder zu, nur was man selbst gewählt hat.
   */
  worktreeSections: v.optional(worktreeSections, () => ({})),
  /** Board: „Nur offene“. */
  workflowOpenOnly: v.optional(v.boolean(), false),
  /** Board: Spalten oder Liste. */
  workflowLibraryLayout: v.optional(v.picklist(['gallery', 'list']), 'gallery'),
  workflowLayout: v.optional(v.picklist(['board', 'list']), 'board'),
  /** Letzte Wahl „Danach gleich eine Session starten“ in „Neues Ticket“; ohne Wahl gilt die Konfiguration. */
  workflowTicketSession: v.optional(v.boolean()),
  /** Dasselbe in „Neuer Bug“. */
  workflowBugSession: v.optional(v.boolean()),
  /** Ordner, in denen der Hinweis „Projekt einrichten“ ausgeblendet ist. */
  setupHintDismissed: v.optional(listOf(v.string()), (): string[] => []),
  /** Ordner, denen der Dialog „Projekt einrichten“ schon von selbst angeboten wurde. */
  setupOffered: v.optional(listOf(v.string()), (): string[] => []),
  /** `false`: Der Dialog geht nie von selbst auf (etwa in den Testprofilen der E2E-Tests). Kein Menü. */
  setupAutoOffer: v.optional(v.boolean(), true),
  updateAutomatically: v.optional(v.boolean(), true),
  updatePrereleases: v.optional(v.boolean(), false),
  /** Hinweise zur Kontextbelegung im nativen Chat in Prozent (M15, D41). */
  contextThresholds: v.optional(contextThresholdSchema, defaultContextThresholds),
  /** Der Hinweis beim ersten Verbergen eines Fensters kam schon (ADR 0025, app-rahmen/79). Kein Menü. */
  closeHintShown: v.optional(v.boolean(), false),
  /** Was der Knopf zum Schließen tut: das Fenster in den Tray verbergen oder wie vor 79 schließen (ADR 0025, app-rahmen/80). */
  closeButton: v.optional(v.picklist(CLOSE_BUTTONS), 'tray'),
  /** Remote Control beginnt mit der App, ohne Klick (remote-control/78). Vorgabe aus: Es öffnet einen Port im WLAN. */
  remoteControlAutoStart: v.optional(v.boolean(), false),
  /**
   * Der Schalter je Erweiterung, Kern wie Nutzer, mit ihrer `id` (erweiterungen/37, Q11): ausdrücklich `'on'` oder
   * `'off'`; ohne Eintrag gilt die Vorgabe aus den Daten (`defaultSwitch`, sonst an). Gelesen nur über `switchedOff`.
   * Eine Kennung ohne Erweiterung bleibt stehen und zählt nicht; eine, die keine sein kann, fällt weg.
   */
  pluginSwitches: v.optional(
    v.pipe(v.record(pluginSwitchName, v.picklist(['on', 'off'])), v.maxEntries(MAX_PLUGIN_SWITCHES)),
    () => ({})
  ),
  /** „Mit der App starten“ für den MCP-Endpunkt (mcp-server/03, Q3): ab Werk aus. */
  mcpEndpointAutoStart: v.optional(v.boolean(), false),
  /** Der feste Port des MCP-Endpunkts (Q10); die Oberfläche ändert ihn nur im gestoppten Zustand (Q26). */
  mcpEndpointPort: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(MCP_ENDPOINT_MIN_PORT), v.maxValue(MCP_ENDPOINT_MAX_PORT)),
    MCP_ENDPOINT_DEFAULT_PORT
  ),
  /**
   * Der Schalter des Servers „extensions“ am MCP-Endpunkt (mcp-server/04, Q5): an ab Werk, wirkt nur, solange der
   * Endpunkt läuft. Aus antwortet `/mcp/extensions` mit `server-disabled`, und seine Verbindungen enden. Sessions, die
   * Minimap startet, bekommen den Server weiter über stdio (Q6).
   */
  mcpServerExtensions: v.optional(v.boolean(), true),
  /**
   * Der Schalter der Inbox am MCP-Endpunkt (mcp-server/05, Q5): an ab Werk wie „extensions“, wirkt nur, solange der
   * Endpunkt läuft. Aus antwortet `/mcp/inbox` mit `server-disabled`, und seine Verbindungen enden. Der stdio-Weg
   * `minimap-inbox` bleibt davon unberührt (Q12, Q15).
   */
  mcpServerInbox: v.optional(v.boolean(), true),
  /**
   * Der Schalter des Servers `minimap` (Agenten-API, agenten-zugriff/14) am MCP-Endpunkt: an ab Werk wie die anderen,
   * wirkt nur, solange der Endpunkt läuft. Aus antwortet `/mcp/minimap` mit `server-disabled`, und seine Verbindungen
   * enden; über die lokale Tür (CLI, `minimap` über stdio) antwortet jeder Aufruf `server-disabled`, auch in
   * laufenden Sessions. Zugriff gibt der Schalter nicht: Den prüft das Tor je Aufrufer.
   */
  mcpServerMinimap: v.optional(v.boolean(), true),
  /**
   * Vorab erteilte Zugriffe der Agenten-API (agenten-zugriff/07, Q9): je Umgebung Halter (`agent:<id>` oder
   * `client:<id>`) → Stufe; sie gelten ohne Frist, bis der Nutzer sie hier ändert. Ein ungültiger Halter oder eine
   * unbekannte Stufe fällt beim Lesen weg und gilt damit als „Aus“.
   */
  agentApiAccess: v.optional(
    perFolder(v.pipe(v.record(holderKeySchema, v.picklist(ACCESS_LEVELS)), v.maxEntries(1000))),
    () => ({})
  ),
  /**
   * Welche Dateien Zugangsdaten enthalten (agenten-zugriff/73, E331): Muster und Ausnahmen (`./credential-files.ts`). Ihren
   * Inhalt bekommt nur der Besitzer. Ist die Liste unlesbar, gilt die Vorgabe.
   */
  credentialFiles: v.optional(
    v.object({ patterns: credentialNames, exceptions: credentialNames }),
    credentialFilesDefault
  ),
  /** Der Port des lokalen Ollama-Servers auf `127.0.0.1` (G5, ollama-integration/09), nur für alle Ordner. */
  ollamaPort: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(OLLAMA_MAX_PORT)),
    OLLAMA_DEFAULT_PORT
  ),
  /** Das Standardmodell für neue Ollama-Sessions, für alle Ordner (G23); `null`: keines gewählt. */
  ollamaModel: v.optional(v.nullable(ollamaModelName), null),
  /** Das Standardmodell je Ordner; vor `ollamaModel` (G23, `ollamaModelOf`). Ohne Eintrag gilt die globale Wahl. */
  ollamaFolderModels: v.optional(perFolder(ollamaModelName), () => ({})),
  /** `num_ctx` je Modell, nur für alle Ordner (G7, G23); ohne Eintrag 8192 (`ollamaContextOf`). */
  ollamaContexts: v.optional(v.pipe(v.record(ollamaModelName, ollamaContext), v.maxEntries(1000)), () => ({})),
  /**
   * Eigene MCP-Server für die Schleife von Ollama (ollama-integration/11, G12), für alle Ordner; nur von hier, nie aus
   * `.mcp.json`. Je Variable steht der Verweis auf ihren Wert (app-rahmen/133).
   */
  ollamaMcpServers: v.optional(mcpServerList, () => []),
  /** Die Server je Ordner; vor denen für alle Ordner, ein gleicher Name verdeckt (`mcpServersFor`, G23). */
  ollamaFolderMcpServers: v.optional(perFolder(mcpServerList), () => ({}))
}

/**
 * Der Kern und die Einstellungen der Kern-Erweiterungen (erweiterungen/03). Kern-Erweiterungen behalten ihre
 * Schlüssel, Nutzer-Erweiterungen speichern unter `<id>.<schlüssel>`; ein Schlüssel beider scheitert beim Übersetzen.
 */
export const SETTINGS = withPlugins(CORE_SETTINGS, settingsOf(corePlugins))

export type SettingKey = keyof typeof SETTINGS
export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[]

/** Alle Einstellungen mit Wert, Vorgabe für alles, was nicht gesetzt ist. */
export const settingsSchema = v.object(SETTINGS)
export type SettingValues = v.InferOutput<typeof settingsSchema>
export type SettingValue<K extends SettingKey> = SettingValues[K]

/** Eine Änderung: Schlüssel und neuer Wert, über den Vertrag und im Hauptprozess. */
export type SettingChange = { [K in SettingKey]: { key: K; value: SettingValues[K] } }[SettingKey]

/**
 * Erweiterungen schaltet nur der PluginService nach den Rückfragen zu offenen Arbeiten.
 * Was der allgemeine Kanal `settings.set` nicht annimmt: `agentApiAccess`, denn wer dort eine Stufe einträgt, gibt einem
 * Agenten Rechte in jedem Ordner; das geht nur durch das Tor (`access.pre-grant`, agenten-zugriff/44). Und die MCP-Server
 * von Ollama: Ihre Variablen gehen in den Schlüsselbund, und das kann scheitern (`settings.saveServers`, app-rahmen/133).
 */
const NOT_BY_WINDOW = ['pluginSwitches', 'agentApiAccess', 'ollamaMcpServers', 'ollamaFolderMcpServers'] as const
type NotByWindow = (typeof NOT_BY_WINDOW)[number]

export const isWindowKey = (key: SettingKey): key is WindowSettingKey =>
  !(NOT_BY_WINDOW as readonly SettingKey[]).includes(key)

/** Was ein Fenster über den allgemeinen Kanal `settings.set` setzen darf. */
export type WindowSettingChange = Exclude<SettingChange, { key: NotByWindow }>
export type WindowSettingKey = WindowSettingChange['key']

/** Eine Einstellung mit Rechten, deren gespeicherter Wert unlesbar ist: Es gilt der strengste. Ohne `folder` überall. */
export interface UnreadableSetting {
  readonly key: SettingKey
  readonly folder?: string | undefined
}

/**
 * Eine Änderung aus einem Feld, das den Typ nicht kennt (Einstellungen einer Erweiterung, erweiterungen/07, Q18):
 * nur ein bekannter Schlüssel mit einem Wert nach seinem Schema, sonst `undefined`, und nichts wird gespeichert. Was der
 * Kanal nicht annimmt (`isWindowKey`), setzt auch dieser Weg nicht.
 */
export function settingChange(key: string, value: unknown): WindowSettingChange | undefined {
  if (!Object.hasOwn(SETTINGS, key) || !isWindowKey(key as SettingKey)) return undefined
  const read = v.safeParse(SETTINGS[key as SettingKey], value)
  return read.success ? ({ key, value: read.output } as WindowSettingChange) : undefined
}

/** Die Vorgaben aller Einstellungen. */
export function settingDefaults(): SettingValues {
  return v.getDefaults(settingsSchema)
}

/**
 * Aus einer Liste oder einem Objekt je Ordner die passenden Einträge, auch
 * tiefer; anderes bleibt, wie es ist. So kostet ein einzelner fremder Eintrag
 * nicht die ganze Einstellung. Liest dafür die Teile des Schemas: `wrapped`
 * (optional), `item` (Liste), `key` und `value` (Objekt je Ordner).
 */
function salvage(schema: v.GenericSchema, raw: unknown): unknown {
  const inner = 'wrapped' in schema ? (schema.wrapped as v.GenericSchema) : schema
  if ('item' in inner && Array.isArray(raw)) {
    const item = inner.item as v.GenericSchema
    return raw.map((one) => salvage(item, one)).filter((one) => v.is(item, one))
  }
  if ('key' in inner && 'value' in inner && isRecord(raw)) {
    const key = inner.key as v.GenericSchema
    const value = inner.value as v.GenericSchema
    return Object.fromEntries(
      Object.entries(raw)
        .map(([name, one]) => [name, salvage(value, one)] as const)
        .filter(([name, one]) => v.is(key, name) && v.is(value, one))
    )
  }
  return raw
}

/** Der Schlüssel des Schalters vor erweiterungen/37: die Liste der abgeschalteten. */
const legacyDisabled = listOf(pluginId)

/**
 * Ein gespeichertes `disabledPlugins` (vor erweiterungen/37) als Schalter: jede gültige `id` wird `'off'`. Der
 * Aufrufer legt `pluginSwitches` darüber, ein ausdrücklicher Eintrag gewinnt. Der alte Schlüssel bleibt in der Datei;
 * so bleibt eine, die einmal aus war und eingeschaltet wurde (`'on'`), auch nach erneutem Lesen an.
 */
function legacySwitches(stored: Readonly<Record<string, unknown>>): Record<string, 'off'> {
  const read = v.safeParse(legacyDisabled, salvage(legacyDisabled, stored['disabledPlugins']))
  const ids = read.success ? read.output.slice(0, MAX_PLUGIN_SWITCHES) : []
  return Object.fromEntries(ids.map((id) => [id, 'off'] as const))
}

/**
 * Liest den Inhalt von `settings.json`: je Schlüssel der Wert nach seinem Schema,
 * sonst die Vorgabe. `invalid` nennt die Schlüssel, deren Wert nicht passte, fürs
 * Protokoll; fehlende Schlüssel zählen nicht, eine Liste, aus der nur einzelne
 * Einträge fielen, auch nicht. Unbekannte Schlüssel bleiben in der Datei. Ein altes
 * `disabledPlugins` geht in `pluginSwitches` ein (`legacySwitches`).
 */
export function readSettings(stored: Readonly<Record<string, unknown>>): {
  values: SettingValues
  invalid: SettingKey[]
} {
  const values: Record<string, unknown> = settingDefaults()
  const invalid: SettingKey[] = []
  for (const key of SETTING_KEYS) {
    if (stored[key] === undefined) continue
    const read = v.safeParse(SETTINGS[key], salvage(SETTINGS[key], stored[key]))
    if (read.success) values[key] = read.output
    else invalid.push(key)
  }
  const read = values as SettingValues
  // Ausdrückliche zuerst, dann die alten bis zur Grenze: So gewinnt ein ausdrücklicher Eintrag auch am Rand.
  const explicit = read.pluginSwitches
  const legacy = Object.entries(legacySwitches(stored)).filter(([id]) => explicit[id] === undefined)
  const switches = [...Object.entries(explicit), ...legacy]
  return { values: { ...read, pluginSwitches: Object.fromEntries(switches.slice(0, MAX_PLUGIN_SWITCHES)) }, invalid }
}
