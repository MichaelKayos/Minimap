/**
 * Wo in den Dateien der App ein Ordner steht (ADR 0048) und was mit seinen Einträgen geschieht, wenn er verschwindet
 * oder umzieht. Jede Datei aus `APP_FILES` hat hier eine Zeile: Eine neue ohne Zeile ist ein Typfehler.
 */
import { APP_FILES, type AppFile } from '../../ports/app-data'
import type { Place } from './folder-match'
import {
  anyContent,
  evidenceTexts,
  lengthOf,
  one,
  openAnswers,
  openInterviews,
  openNotes,
  personaAssessment,
  previewComment,
  rows,
  texts,
  type Count
} from './folder-texts'

/**
 * Beim Löschen geht jeder Eintrag, außer bei `kept`. Was `count` zählt, ist eine Änderung der Sandbox: Ohne Frage
 * verschwindet es nicht mit ihr. Beim Behalten:
 * - `text`: Was zählt, zieht mit um, der Rest geht.
 * - `whole`: Jeder Eintrag zieht mit um, auch einer, der nicht zählt.
 * - `left`: Der Eintrag zählt, bleibt aber unter dem alten Pfad stehen.
 * - `dropped`: Er geht. `setting`: Einstellung, Ansicht oder zuletzt Benutztes; `trace`: schreibt die App selbst mit,
 *   etwa Kennungen, Stände und Verlauf; `agent-made`: Definitionen, die ein Agent speichert.
 */
type Rule =
  | { fate: 'text' | 'left'; places: readonly Place[]; count: Count }
  | { fate: 'whole'; places: readonly Place[]; count?: Count }
  | { fate: 'dropped'; places: readonly Place[]; because: 'setting' | 'trace' | 'agent-made' }
  | { fate: 'kept'; because: string }

/** Die Schlüssel ganz oben in der Datei. */
const TOP: readonly Place[] = [{ at: [] }]
const listOf = (at: string, ...owner: string[]): readonly Place[] => [{ at: [at], owner }]

const text = (count: Count, places = TOP): Rule => ({ fate: 'text', places, count })
const setting = (places = TOP): Rule => ({ fate: 'dropped', places, because: 'setting' })
const trace = (places = TOP): Rule => ({ fate: 'dropped', places, because: 'trace' })

const GLOBAL: Rule = { fate: 'kept', because: 'gilt für die ganze App, nennt keinen Ordner' }
const BY_SESSION: Rule = { fate: 'kept', because: 'nur Kennungen von Sessions oder Fragen, kein Ordner' }

export const FOLDER_RULES: Record<keyof typeof APP_FILES, Rule> = {
  settings: GLOBAL,
  feedbackDrafts: GLOBAL,
  settingValues: GLOBAL,
  /** Nur Verweise und verschlüsselte Werte; was zu einem verschwundenen Ordner gehört, bleibt verschlüsselt liegen. */
  secrets: GLOBAL,
  prices: GLOBAL,
  machineLabel: GLOBAL,
  lastStand: GLOBAL,
  cliCalls: GLOBAL,
  prompts: GLOBAL,
  inboxTemplates: GLOBAL,
  /** Gruppen, Archiv und Vorlagen der persönlichen Whiteboards; ihre Pfade gelten ab dem Ordner im Profil. */
  whiteboardsPersonal: GLOBAL,
  accounts: {
    fate: 'kept',
    because: 'nennt nur Konfigurationsordner der Anbieter; ein Konto entfernt nur der Nutzer (ADR 0037)'
  },
  startedFrom: BY_SESSION,
  automaticSessions: BY_SESSION,
  chatList: BY_SESSION,
  sessionFavorites: BY_SESSION,
  chatReads: BY_SESSION,
  chatGroups: BY_SESSION,
  chatOrder: BY_SESSION,
  pullOrder: { fate: 'kept', because: 'nur Kennungen von Projekten und Pull Requests, kein Ordner' },
  remoteIds: GLOBAL,
  heldMessages: BY_SESSION,
  answerSenders: BY_SESSION,
  /** Die Datei darin steht ab dem Projekt des Chats. */
  chatWakes: BY_SESSION,
  agentSessions: BY_SESSION,
  chatLinks: BY_SESSION,
  directAliases: BY_SESSION,
  sessionAccounts: BY_SESSION,
  interactionLinks: BY_SESSION,
  interactionPins: BY_SESSION,
  inboxBackground: {
    fate: 'kept',
    because: 'nach Kennung der Inbox; `folder-data.ts` entfernt sie mit der Inbox'
  },
  sessionRegister: trace([
    { at: ['byEnvironment'] },
    { at: ['turnOwners'] },
    { at: ['links', APP_FILES.epicSessions] }
  ]),
  nativeSessions: {
    fate: 'kept',
    because: 'das Register im Speicher zählt und vergisst sie selbst (`inFolders`); hier steht der alte Bestand'
  },
  nativeSessionsTail: {
    fate: 'kept',
    because: 'das Ende von `nativeSessions`, ebenso alter Bestand'
  },
  nativeDrafts: text(one, [{ at: [], owner: ['environment', 'cwd'] }]),
  /** Alter Bestand wie `nativeSessions`; die Wahl steht seit dem Umzug am Chat. */
  nativeOwnerOptions: BY_SESSION,
  nativeAllowedBy: BY_SESSION,
  nativeCommandReceipts: BY_SESSION,

  markdownDrafts: text(one),
  inboxDrafts: text(texts('title', 'body')),
  browserTabs: text(previewComment),
  reviewNotes: text(openNotes),
  pointEvidence: text(evidenceTexts),
  personaDrafts: text(one, listOf('entries', 'path')),
  personaEvidence: text(personaAssessment, listOf('entries', 'path')),
  interviews: text(openInterviews, listOf('folders', 'path')),
  researchPool: text(rows('notes', 'insights'), listOf('environments', 'path')),
  interactions: text(openAnswers, [{ at: ['environments'], nested: ['environmentId', 'workdir'] }]),
  interactionTemplates: text(lengthOf, listOf('projects')),
  /** Ein Auftrag gilt nur mit seiner Session und der Kennung ihres Ordners. */
  routines: { fate: 'left', places: listOf('rows', 'root'), count: one },
  nativeAutomations: { fate: 'left', places: listOf('jobs', 'root', 'cwd'), count: one },

  windowState: setting(),
  newSession: setting(),
  folderSettings: setting(),
  workflow: setting(),
  layouts: setting(),
  rightSidebar: setting(),
  workspaceLibrary: setting(),
  providerPolicy: setting(),
  providerSettings: setting(),
  recentItems: setting(),
  studioRules: setting(),
  extensionTrust: setting(),
  inboxView: setting(),
  inboxDeferrals: setting(),
  reviewHistoryOff: setting(),
  worktreeSetup: setting(),
  interactionSettings: setting(),
  environments: setting(listOf('entries', 'path')),
  openProjects: setting(listOf('entries', 'path')),
  workflowTriggers: setting(listOf('entries', 'environment')),
  workflowPolicy: setting(listOf('projects', 'environment')),
  /** Je Umgebung ihr Pfad als Schlüssel; was unter `personal` steht, gehört keinem Ordner. */
  whiteboardViews: setting(listOf('project')),
  extensionTools: setting(listOf('grants', 'environment')),
  /** Der Entwicklungsordner einer Erweiterung kann in einer Sandbox liegen. */
  extensionDevelopment: setting([{ at: [], isPath: true }]),

  studio: trace(),
  studioHandoffs: trace(),
  reviewHistory: trace(),
  reviewTimes: trace(),
  assignments: trace(),
  independentReviews: trace(),
  reviewChatLinks: trace(),
  reviewCompletions: trace(),
  extraChoices: trace(),
  fileReviews: trace(),
  epicSessions: trace(),
  boardSessions: trace(),
  worktrees: trace(),
  autopilot: trace(),
  autopilotRuns: trace(),
  autopilotRunCounts: trace(),
  autopilotDecisions: trace(),
  pullRequestWatch: trace(),
  autopilotQuestions: trace(),
  studioTool: trace([{ at: [], owner: ['environment', 'root'] }]),
  sessionServerFiles: trace([{ at: [], owner: ['cwd'] }]),
  interactionSessions: trace([{ at: [], owner: ['cwd'] }]),
  workflowRuns: trace(listOf('runs', 'environment')),
  workflowWorkspaces: trace([{ at: ['slots'], owner: ['path'], empties: true }]),
  interactionComponents: { fate: 'dropped', places: listOf('environments'), because: 'agent-made' },
  workflowProposals: { fate: 'dropped', places: listOf('entries', 'environment'), because: 'agent-made' },
  workflowGrantRequests: trace([...listOf('requests', 'environment'), ...listOf('approvals', 'environment')])
}

/** Eine Datei mit ihrer Zeile. */
export type Row = readonly [AppFile, Rule]
export const APP_ROWS: readonly Row[] = (Object.keys(FOLDER_RULES) as (keyof typeof APP_FILES)[]).map((key) => [
  APP_FILES[key],
  FOLDER_RULES[key]
])

/**
 * Erweiterungen von Minimap, die in ihre Daten nur ihre eigene Buchführung schreiben: Sie zählen nicht. Jede andere zählt.
 * - `pull-requests`: Stände, Reihenfolge und Abgleich mit GitHub. Ihr Schlüssel ist die Kennung des Projekts, kein
 *   Ordner; auch Befunde des Nutzers darin gehen darum nicht mit der Sandbox.
 * - `azure-devops`: je Ordner die bestätigte Verbindung, die Zeit des letzten Abrufs und zu welchem Stand der Nutzer von
 *   Hand geänderte Dateien behalten hat. Ohne den Ordner ist nichts davon etwas wert: Es gilt nur für die Datei der
 *   Verbindung und die Dateien des Backlogs darin. Was der Nutzer schrieb, steht in diesen Dateien und zählt dort.
 */
const AUTOMATIC_DATA: ReadonlySet<string> = new Set(['pull-requests', 'azure-devops'])

/** Einstellungen und Daten einer Erweiterung, mit und ohne Hülle. Was darin steht, bestimmt sie. */
const EXTENSION_PLACES: readonly Place[] = [...TOP, { at: ['data'], loose: true }, { at: ['settings'], loose: true }]

export const extensionRows = (id: string): Row[] => [
  [
    `extension-data/${id}/data.json`,
    { fate: 'whole', places: EXTENSION_PLACES, ...(!AUTOMATIC_DATA.has(id) && { count: anyContent }) }
  ],
  [`extension-data/${id}/settings.json`, { fate: 'whole', places: EXTENSION_PLACES }]
]
