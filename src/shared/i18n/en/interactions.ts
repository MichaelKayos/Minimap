import type { InteractionMessages } from '../de/interactions'
import { interactionApi } from './interaction-api'
import { interactionDatabase } from './interaction-database'
import { interactionAccessMatrix } from './interaction-access-matrix'
import { interactionChat } from './interaction-chat'
import { interactionFeedback } from './interaction-feedback'
import { interactionLinks } from './interaction-links'
import { interactionHandover } from './interaction-handover'
import { interactionImpact } from './interaction-impact'
import { interactionArchitecture } from './interaction-architecture'
import { interactionC4Review } from './interaction-c4-review'
import { interactionC4Editor } from './interaction-c4-editor'
import { interactionQuiz } from './interaction-quiz'
import { interactionQuizKinds } from './interaction-quiz-kinds'
import { interactionQuizPool } from './interaction-quiz-pool'
import { interactionCompare } from './interaction-compare'
import { interactionReport } from './interaction-report'
import { interactionFailure } from './interaction-failure'
import { interactionAdr } from './interaction-adr'
import { interactionComponent } from './interaction-component'
import { interactionReview } from './interaction-review'
import { interactionStyle } from './interaction-style'
import { interactionStyleChecks } from './interaction-style-checks'
import { interactionGrilling } from './interaction-grilling'
import { interactionAdoption } from './interaction-adoption'
import { interactionVersions } from './interaction-versions'
import { interactionTemplates } from './interaction-templates'
import { interactionLibrary } from './interaction-library'

export const interactions: InteractionMessages = {
  heading: 'Decisions',
  open: (count) => (count ? `Decisions · ${count} open` : 'Decisions'),
  /** Vor dem Abschalten: verbundene Sessions, die getrennt werden (Satz der Rückfrage wie bei der Inbox). */
  closing: (count) =>
    count === 1
      ? '1 session will be disconnected from Decisions.'
      : `${count} sessions will be disconnected from Decisions.`,
  empty: 'No decisions',
  list: 'Questions',
  origin: 'Origin',
  unknownSession: 'Unknown session',
  version: (version) => `Version ${version}`,
  state: {
    pending: 'Open',
    published: 'Published',
    answered: 'Answered',
    declined: 'Declined',
    expired: 'Expired',
    closed: 'Closed'
  },
  delivery: { stored: 'Saved', delivered: 'Delivered' },
  questionName: (title, text) => title || text || 'Question',
  labelled: (label) => `${label}:`,
  page: 'Agent page',
  pageLoading: 'Loading …',
  pageUnavailable: 'Page unavailable',
  elsewhere: 'In another window',
  reopen: 'Open here',
  reload: 'Reload',
  preview: 'Answer preview',
  showPreview: 'Preview',
  technical: 'Technical data',
  recipient: (name) => `To ${name || 'Claude'}`,
  mainKey: { mac: 'Cmd+Enter', other: 'Ctrl+Enter' },
  noSelection: 'No selection',
  sentAnswer: (answer, delivery) => (answer ? `${answer} · ${delivery}` : delivery),
  send: 'Send',
  decline: 'Decline',
  own: 'Own answer',
  later: 'Later',
  request: 'Request',
  confirm: 'Confirm',
  field: (name, value) => `${name}: ${value}`,
  listed: (parts) => parts.join(' · '),
  sendOwn: 'Send own answer',
  cancel: 'Cancel',
  sent: 'Sent',
  notSent: 'Not sent',
  outdated: 'Outdated',
  limitReached: 'Limit reached',
  nextDecision: 'Next decision',
  search: 'Search title or session',
  searchLabel: 'Search',
  statusLabel: 'Status',
  periodLabel: 'Period',
  sessionLabel: 'Session',
  statusFilter: { all: 'All statuses', open: 'Open', learn: 'Quizzes and reports', done: 'Completed' },
  periodFilter: { all: 'Any time', day: 'Last 24 hours', week: 'Last 7 days' },
  allSessions: 'All sessions',
  section: {
    pinned: 'Pinned',
    open: 'Open',
    learn: 'Learn and check',
    info: 'Information',
    done: 'Completed'
  },
  purpose: { quiz: 'Quiz', report: 'Report' },
  noMatches: 'No matches',
  clearFilters: 'Clear filters',
  toSession: (name) => `Go to session ${name}`,
  components: 'Components',
  deliveryPending: 'Delivery pending',
  backToDecisions: 'Back to decisions',
  chat: interactionChat,
  /** Markierungen, Live-Übertragung und Kommunikationsleiste (Ticket 18). */
  feedback: interactionFeedback,
  /** Verknüpfungen mit Feature und Ticket (Ticket 19). */
  links: interactionLinks,
  /** Übergabe an einen Agenten der Inbox (Ticket 21). */
  handover: interactionHandover,
  /** Der Vergleich zweier Fassungen im Compose-Baum (Ticket 36). */
  compare: interactionCompare,
  review: interactionReview,
  api: interactionApi,
  database: interactionDatabase,
  impact: interactionImpact,
  accessMatrix: interactionAccessMatrix,
  style: interactionStyle,
  styleChecks: interactionStyleChecks,
  grilling: interactionGrilling,
  adoption: interactionAdoption,
  /** Versionshistorie und erneute Prüfung (Ticket 17). */
  versions: interactionVersions,
  templates: interactionTemplates,
  /** Anheften, Werkzeuge, eigene Vorlagen und der Katalog der Bausteine (Ticket 23). */
  library: interactionLibrary,
  architecture: interactionArchitecture,
  architectureReview: interactionC4Review,
  c4Editor: interactionC4Editor,
  /** Der Baustein `quiz` (Ticket 28): Lernmodus, Selbsttest und Auswertung. */
  quiz: interactionQuiz,
  /** Zuordnung, Reihenfolge, Lückentext und Bildmarkierung im Quiz (Ticket 39). */
  quizKinds: interactionQuizKinds,
  quizPool: interactionQuizPool,
  report: interactionReport,
  failure: interactionFailure,
  adr: interactionAdr,
  componentUse: interactionComponent,
  /** Der Eintrag im Kopf einer Terminal-Session nach der Art der Interaktion (Ticket 34). */
  terminalEntry: { decision: 'Decision', quiz: 'Quiz', report: 'Report', overview: 'Overview' },
  stopPage: 'Stop page',
  pageEnded: { crashed: 'Page crashed', stopped: 'Page stopped', unloaded: 'Page unloaded' },
  focusMode: 'Focus mode',
  focusModeEnd: 'Exit focus mode',
  notSentBecause: (reason) => `Not sent · ${reason}`,
  block: {
    choice: 'Choice',
    compose: 'Composition',
    budget: 'Day plan',
    scope: 'Task scope',
    sources: 'Sources',
    matrix: 'Decision matrix',
    batch: 'Batch review',
    bug: 'Bug report',
    handoff: 'Handoff',
    style: 'Style choice',
    architecture: 'Architecture',
    quiz: 'Quiz',
    api: 'API comparison',
    grilling: 'Question round',
    report: 'Report',
    database: 'Data model',
    failure: 'Failure simulation',
    impact: 'Change impact',
    access: 'Permissions',
    adr: 'Architecture decision',
    component: 'Own component'
  },
  recommended: 'Recommended',
  /** Datenknoten im Compose-Baum (agent-driven-interactions/37): Stelle öffnen und Kommentar mit Anker. */
  composeData: {
    openSource: 'Open location',
    notFound: 'File not in this environment',
    openCurrent: 'Open current version',
    openFailed: 'Location not opened',
    comment: 'Comment',
    commentLabel: (row: string) => `Comment on ${row}`,
    sendComment: 'Send comment',
    cancel: 'Cancel',
    commented: 'Comment sent'
  },
  compose: {
    amount: (value, unit) => (unit ? `${value} ${unit}` : String(value)),
    unset: 'Not set',
    step: (index, total) => `Step ${index} of ${total}`,
    back: 'Back',
    next: 'Next',
    place: (index) => `Rank ${index}`,
    up: (label) => `Move ${label} up`,
    down: (label) => `Move ${label} down`,
    keepOrder: 'Keep this order',
    orderOpen: 'Order not set',
    optional: 'Optional'
  },
  plan: {
    time: 'Available time',
    minutes: (value) => `${value} min`,
    changed: (value, original) => `${value} min instead of ${original}`,
    tasks: 'Tasks',
    used: (used, limit) => `${used} of ${limit} min`,
    left: (minutes) => `${minutes} min free`,
    over: (minutes) => `${minutes} min over`,
    numbered: (index, label) => `${index}. ${label}`,
    include: 'In scope',
    exclude: 'Leave unchanged',
    acceptance: 'Done when',
    noBounds: 'No limits'
  },
  nextVersion: { checking: 'Checking new version', blocked: 'New version blocked' },
  fields: {
    sourceIds: 'Sources',
    platformId: 'Platform',
    steps: 'Steps',
    expected: 'Expected',
    actual: 'Actual',
    result: 'Result',
    open: 'Open',
    next: 'Next step',
    owner: 'Owner',
    optionId: 'Decision',
    reason: 'Reason',
    revisit: 'Revisit',
    picked: (count, total) => `${count} of ${total} selected`
  }
}
