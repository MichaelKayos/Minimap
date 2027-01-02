/**
 * Die Bestände der App-Daten: Welche Datei gehört wozu, wie heißt das in Messung und Protokoll, und welche Eigenschaften
 * hat sie (remote-control/381)? Ein Bestand ist eine Datei oder eine Reihe gleichartiger, etwa die Kostenbücher aller
 * Umgebungen. Wie lange seine Einträge bleiben, sagen `FOLDER_RULES` (`adapters/app-data/folder-rules.ts`) je Ordner.
 */
import { APP_FILES, type AppFile } from './app-data'

interface Store {
  /**
   * Womit er wächst. `choices`: mit dem, was jemand einstellt, also kaum. `folders`: mit den Umgebungen. `sessions`: mit
   * jeder Session. `content`: mit der Arbeit, etwa Entwürfen, Prüfungen und Läufen. `nothing`: Nur ältere Fassungen
   * schrieben ihn.
   */
  grows: 'choices' | 'folders' | 'sessions' | 'content' | 'nothing'
  /**
   * Mehrere Prozesse ändern ihn zugleich: App und Autopilot ohne Fenster. Der Adapter sperrt die Datei vom Lesen bis zum
   * Schreiben; ist sie zu lange vergeben, antwortet er mit `io`, statt den Wert des anderen zu überschreiben.
   */
  shared?: true
  /** Er wird groß, und niemand liest ihn von Hand: Einrückung wäre rund die Hälfte der Datei. */
  compact?: true
  /** Fassung 1 war eine Liste; gelesen steht sie unter diesem Schlüssel. */
  listAs?: string
  chat: ChatRule
}

/**
 * Was mit den Einträgen eines Chats geschieht, den jemand löscht (remote-control/382). `none`: Der Bestand nennt keine Chats.
 * `key`: Die Schlüssel ganz oben sind Kennungen von Sessions; der Eintrag geht, und unter einer gelöschten Kennung entsteht
 * keiner mehr. `rows`: Er nennt Chats anders und hat einen eigenen Schritt (`adapters/app-data/session-remains.ts`). `by`:
 * Jemand anderes räumt auf. `stays`: Es bleibt, und warum. Für alle gilt: Eine kaputte Datei und ihre beiseitegelegte Kopie
 * (`….corrupt-<Zeit>`) bleiben, denn sie sind vielleicht das Einzige, woraus sich noch etwas retten lässt.
 */
type ChatRule = 'none' | 'key' | 'rows' | { by: string } | { stays: string }

const RECORD = { stays: 'belegt Arbeit, die auch ohne ihren Chat gilt, und geht mit ihr' } as const
const ORIGIN = { stays: 'begrenzte Liste; sagt, woher andere Sessions kommen, und löst nichts aus' } as const
const VIEW = {
  stays: 'eine Ansicht des Nutzers; an der Stelle des Chats steht dann, dass es ihn nicht mehr gibt'
} as const
const TERMINAL = { stays: 'nur Sessions im Terminal; endet mit ihnen' } as const
const WITH_CHAT = { by: 'der Speicher der Chats, mit dem alten Bestand' } as const

/** Eine neue Datei in `APP_FILES` ohne Zeile ist ein Typfehler. */
const FILES = {
  settings: { grows: 'choices', chat: 'none' },
  settingValues: { grows: 'choices', shared: true, chat: 'none' },
  folderSettings: { grows: 'folders', shared: true, chat: 'none' },
  secrets: { grows: 'choices', shared: true, chat: 'none' },
  windowState: { grows: 'folders', chat: 'none' },
  environments: { grows: 'folders', listAs: 'entries', chat: 'none' },
  openProjects: { grows: 'folders', chat: 'none' },
  lastStand: { grows: 'choices', chat: 'none' },
  newSession: { grows: 'folders', chat: 'none' },
  workflow: { grows: 'folders', chat: 'none' },
  feedbackDrafts: { grows: 'content', chat: 'none' },
  reviewHistory: { grows: 'content', chat: 'none' },
  reviewHistoryOff: { grows: 'folders', chat: 'none' },
  reviewTimes: { grows: 'content', chat: 'none' },
  assignments: { grows: 'content', chat: RECORD },
  independentReviews: { grows: 'content', chat: RECORD },
  reviewChatLinks: { grows: 'sessions', chat: RECORD },
  pointEvidence: { grows: 'content', chat: 'none' },
  reviewNotes: { grows: 'content', chat: 'none' },
  workflowWorkspaces: { grows: 'folders', chat: 'none' },
  workflowPolicy: { grows: 'folders', chat: 'none' },
  workflowRuns: { grows: 'content', chat: RECORD },
  startedFrom: { grows: 'sessions', chat: ORIGIN },
  sessionRegister: { grows: 'sessions', shared: true, chat: { by: '`forget` des Registers' } },
  nativeSessions: { grows: 'nothing', compact: true, chat: WITH_CHAT },
  nativeSessionsTail: { grows: 'nothing', compact: true, chat: WITH_CHAT },
  nativeDrafts: { shared: true, grows: 'content', chat: 'key' },
  nativeOwnerOptions: { grows: 'sessions', chat: 'rows' },
  nativeAllowedBy: { grows: 'sessions', chat: 'rows' },
  nativeCommandReceipts: { grows: 'nothing', compact: true, chat: 'rows' },
  routines: { grows: 'content', chat: RECORD, compact: true },
  nativeAutomations: { grows: 'sessions', chat: 'rows' },
  automaticSessions: { grows: 'sessions', chat: ORIGIN },
  agentSessions: { grows: 'sessions', chat: ORIGIN },
  epicSessions: { grows: 'sessions', chat: ORIGIN },
  chatList: { grows: 'sessions', chat: 'rows' },
  sessionFavorites: { grows: 'nothing', chat: 'rows' },
  chatReads: { grows: 'nothing', chat: 'rows' },
  chatGroups: { grows: 'nothing', chat: 'rows' },
  chatOrder: { grows: 'nothing', chat: 'rows' },
  pullOrder: { grows: 'content', chat: 'none' },
  remoteIds: { grows: 'choices', chat: 'none' },
  heldMessages: { grows: 'sessions', chat: 'key' },
  answerSenders: { grows: 'sessions', chat: 'key' },
  chatWakes: { grows: 'sessions', chat: 'key' },
  chatLinks: { grows: 'sessions', chat: 'key' },
  boardSessions: { grows: 'sessions', chat: 'rows' },
  prices: { grows: 'choices', chat: 'none' },
  machineLabel: { grows: 'choices', chat: 'none' },
  layouts: { grows: 'folders', chat: VIEW },
  rightSidebar: { grows: 'folders', chat: VIEW },
  workspaceLibrary: { grows: 'folders', chat: VIEW },
  pullRequestWatch: { grows: 'folders', chat: 'none' },
  worktrees: { grows: 'folders', shared: true, chat: 'none' },
  worktreeSetup: { grows: 'folders', chat: 'none' },
  extraChoices: { grows: 'folders', chat: 'none' },
  fileReviews: { grows: 'content', chat: 'none' },
  reviewCompletions: { grows: 'content', chat: 'none' },
  markdownDrafts: { grows: 'content', chat: 'none' },
  directAliases: { grows: 'sessions', chat: ORIGIN },
  providerPolicy: { grows: 'folders', chat: 'none' },
  providerSettings: { grows: 'folders', chat: 'none' },
  workflowTriggers: { grows: 'folders', chat: 'none' },
  workflowProposals: { grows: 'content', chat: 'none' },
  workflowGrantRequests: { grows: 'content', chat: 'none' },
  autopilot: { grows: 'folders', shared: true, chat: 'none' },
  autopilotRuns: { grows: 'content', shared: true, chat: RECORD },
  autopilotRunCounts: { grows: 'content', shared: true, chat: 'none' },
  autopilotDecisions: { grows: 'content', chat: RECORD },
  autopilotQuestions: { grows: 'content', chat: RECORD },
  inboxDeferrals: { grows: 'content', chat: 'none' },
  inboxBackground: { grows: 'choices', chat: 'none' },
  inboxView: { grows: 'folders', chat: 'none' },
  inboxTemplates: { grows: 'choices', chat: 'none' },
  inboxDrafts: { grows: 'content', chat: 'none' },
  browserTabs: { grows: 'folders', chat: 'none' },
  studio: { grows: 'sessions', chat: RECORD },
  personaEvidence: { grows: 'content', chat: 'none' },
  personaDrafts: { grows: 'content', chat: 'none' },
  interviews: { grows: 'content', chat: 'none' },
  researchPool: { grows: 'content', chat: 'none' },
  studioHandoffs: { grows: 'sessions', chat: RECORD },
  studioTool: { grows: 'sessions', chat: 'key' },
  studioRules: { grows: 'folders', chat: 'none' },
  interactionSettings: { grows: 'folders', chat: 'none' },
  sessionServerFiles: { grows: 'sessions', chat: TERMINAL },
  interactionSessions: { grows: 'sessions', chat: TERMINAL },
  recentItems: { grows: 'folders', chat: 'none' },
  interactions: {
    grows: 'content',
    compact: true,
    chat: { by: 'die Frist der Seiten: Offenes geht sofort, Erledigtes nach 30 Tagen' }
  },
  interactionLinks: { grows: 'content', chat: 'none' },
  interactionPins: { grows: 'choices', chat: 'none' },
  interactionTemplates: { grows: 'content', chat: 'none' },
  interactionComponents: { grows: 'content', chat: 'none' },
  extensionTrust: { grows: 'folders', chat: 'none' },
  extensionTools: { grows: 'sessions', chat: 'none' },
  extensionDevelopment: { grows: 'choices', chat: 'none' },
  prompts: { grows: 'choices', chat: 'none' },
  cliCalls: { grows: 'choices', chat: 'none' },
  accounts: { grows: 'choices', chat: 'none' },
  sessionAccounts: { grows: 'sessions', chat: ORIGIN },
  whiteboardsPersonal: { grows: 'choices', chat: 'none' },
  whiteboardViews: { grows: 'folders', chat: 'none' }
} as const satisfies Readonly<Record<keyof typeof APP_FILES, Store>>
type Files = typeof FILES
/** Die Bestände, für die `rule` gilt. */
export type StoresWith<Rule extends ChatRule> = {
  [Name in keyof Files]: Files[Name]['chat'] extends Rule ? Name : never
}[keyof Files]

/** Die Bestände mit einem Schlüssel je Chat. */
export const STORES_BY_CHAT = (Object.keys(FILES) as (keyof Files)[]).filter(
  (name): name is StoresWith<'key'> => FILES[name].chat === 'key'
)

/** Reihen von Dateien: Was nach dem Namen kommt, ist eine Kennung und steht nirgends im Protokoll. */
const SERIES = {
  'inbox-roles': { grows: 'choices', chat: 'none' },
  'inbox-access': { grows: 'choices', chat: 'none' },
  'inbox-setup': { grows: 'choices', chat: 'none' },
  'inbox-stop': { grows: 'choices', chat: 'none' },
  'inbox-history': { grows: 'content', chat: 'none' },
  'cost-book': {
    grows: 'sessions',
    compact: true,
    chat: { stays: 'was die Umgebung kostete, gilt auch ohne ihre Chats' }
  },
  'settings-before': { grows: 'nothing', chat: 'none' },
  'markdown-history': { grows: 'content', chat: 'none' },
  'extension-data': { grows: 'content', chat: 'none' }
} as const satisfies Readonly<Record<string, Store>>
type Series = keyof typeof SERIES

/** Eine neue Reihe in `AppFile`, die hier fehlt, ist an jedem Aufruf ein Typfehler. */
type StoreFile = (typeof APP_FILES)[keyof typeof APP_FILES] | `${Series}-${string}` | `${Series}/${string}`

/**
 * So groß darf ein Bestand werden, bevor er auffällt: Er wird im Ganzen gelesen und geschrieben, und Einstellungen von
 * mehreren hundert Kilobyte sind ein Fehler, auch wenn sie noch schnell genug sind.
 */
const EXPECTED_BYTES: Readonly<Record<Store['grows'], number>> = {
  choices: 250_000,
  folders: 1_000_000,
  sessions: 4_000_000,
  content: 4_000_000,
  nothing: 4_000_000
}

interface NamedStore extends Store {
  /** Nur Wörter aus dem Code, nie Pfad, Kennung oder Inhalt. */
  name: string
}
const NAMED: Readonly<Record<string, NamedStore>> = Object.fromEntries(
  (Object.keys(FILES) as (keyof typeof APP_FILES)[]).map((key) => [
    APP_FILES[key],
    { ...FILES[key], name: APP_FILES[key].slice(0, -'.json'.length) }
  ])
)
const ROWS: readonly NamedStore[] = Object.entries(SERIES).map(([name, store]) => ({ ...store, name }))
const UNKNOWN: NamedStore = { name: 'unknown', grows: 'content', chat: 'none' }

/** Ab dieser Größe meldet der Adapter den Bestand. */
export const expectedBytes = ({ grows }: Pick<Store, 'grows'>): number => EXPECTED_BYTES[grows]

/** Der Bestand, zu dem die Datei gehört. */
export const storeOf = (file: StoreFile & AppFile): NamedStore =>
  NAMED[file] ?? ROWS.find(({ name }) => file.startsWith(`${name}-`) || file.startsWith(`${name}/`)) ?? UNKNOWN
