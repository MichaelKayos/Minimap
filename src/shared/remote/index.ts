/**
 * Was Rechner und Handyseite verabreden: Adressen, Kopfzeilen und Schemas. Der lokale Server
 * (`src/main/adapters/remote-control`), die Seite (`src/renderer/src/phone/api`) und ihr nachgestellter Rechner in den
 * Tests lesen dieselben; Pull Requests stehen in `./pulls`.
 */
import { MAX_ORIGINS } from '../sessions/native-branch'
import * as v from 'valibot'
import { remoteDraft } from './draft'
import { remotePageLinks } from './page-link'
import { remotePageRow } from './page-row'
import { remoteFiles, remoteImages } from './images'
import { type FindScope, remoteMention, remoteMentionRefs } from './mentions'
import { remotePublication } from './publish'
import { remoteQuestion } from './question'
import { remotePull } from './pulls'
import { startRefusal } from './start-refusal'
import { startStep } from './start-steps'
import { sessionHistorySchema } from '../contract/session-history'
import { linkRef } from '../sessions/chat-links'
import { whereSchema } from '../contract/events/where'
import { MAX_NAME } from '../contract/values'
import { sessionStatuses } from '../session'
import { handoverParts } from '../sessions/session-handover'

/** Feste Adressen. `health` und `pair` gelten vor der Kopplung, alle anderen brauchen den Zugang eines Geräts. */
export const remotePaths = {
  health: '/health',
  pair: '/pair',
  sessions: '/sessions',
  /** Die eigenen Gruppen lesen; ändern geht an dieselbe Adresse. */
  groups: '/groups',
  projects: '/projects',
  /** Alle Projekte zur Wahl lesen; ein geschlossenes öffnen geht an dieselbe Adresse. */
  switcher: '/switcher',
  /** Was zum letzten Update der App zu sagen ist. */
  update: '/update',
  pulls: '/pulls',
  /** Bitten um eine Freigabe: GET liest sie, POST entscheidet eine (`./grants`). */
  grants: '/grants',
  /** Die Checks der Projekte lesen; ein Auftrag dazu geht an dieselbe Adresse (`./checks`). */
  checks: '/checks',
  /** Bitten der Agenten um Zugriff: GET liest sie, POST entscheidet eine (`./checks`). */
  access: '/access',
  /** Dieselbe Liste, dazu Epics und Features. */
  pullFeatures: '/pull-features',
  /** Welche Pull Requests auf eine Antwort warten, für die Zahl am Reiter. */
  waiting: '/waiting',
  /** Gleicht das Backlog sofort mit GitHub ab. */
  sync: '/sync',
  prompt: '/prompt',
  action: '/action',
  start: '/start',
  /** Wie ein Auftrag mit dieser Kennung ausging. */
  outcome: '/outcome',
  publish: '/publish',
  /** Der Draft-PR aus den Änderungen eines Chats. */
  publishWork: '/publish-work',
  handover: '/handover',
  /** Ein Pull Request kommt im Backlog an eine andere Stelle. */
  arrange: '/arrange',
  /** Tickets mit einem Pull Request verknüpfen oder lösen (`./pull-tickets`) und ein eigener Check (`./pull-checks`); eine offene Gruppe (`./checks`). */
  ...{ pullTickets: '/pull-tickets', pullChecks: '/pull-checks', checkGroups: '/check-groups' },
  /** Ein Epic oder ein Feature kommt in der Rangfolge des Boards an eine andere Stelle. */
  rank: '/rank',
  /** Welche Session das Handy gerade zeigt (`./sight`). */
  sight: '/sight',
  /** Bis wohin ein Chat zu sehen war (`./seen`). */
  seen: '/seen',
  /** Die Antwort auf die Frage eines Agenten (`./question`); Sessions an einen Agenten hängen oder lösen (`./agent-sessions`). */
  ...{ answer: '/answer', assign: '/assign' },
  /** Die Unterhaltungen lesen; was jemand darin tut, geht an dieselbe Adresse. */
  inbox: '/inbox',
  /** Agenten und Routinen der Projekte. */
  ...{ agents: '/agents', routines: '/routines' },
  /** Die Berichte der Projekte lesen (`./pages`); ob ihre Chats welche anlegen dürfen, geht an dieselbe Adresse. */
  pages: '/pages'
} as const

/** Adressen, denen eine Kennung folgt; `events` ohne Kennung meldet Änderungen der Liste. */
export const remoteItems = {
  events: '/events/',
  chat: '/chat/',
  history: '/history/',
  /** Angaben zu einem Chat (`./about`); `aboutAtOnce` wartet nicht auf das Kontingent. */
  about: '/about/',
  aboutAtOnce: '/about-at-once/',
  offer: '/offer/',
  /** Wohin der Draft-PR eines Chats ginge. */
  place: '/place/',
  /** Was aus den Änderungen eines Chats hineinkäme. */
  work: '/work/',
  /** Erledigte Pull Requests, ab dieser Stelle. */
  pastPulls: '/past-pulls/',
  pull: '/pull/',
  /** Derselbe Pull Request, ohne auf die Plattform zu warten. */
  pullAtOnce: '/pull-at-once/',
  /** Seine Sessions, und ein verknüpftes Ticket zum Lesen, wie `pullTicketPath` es schreibt (`./pull-tickets`). */
  ...{ pullSessions: '/pull-sessions/', pullTicket: '/pull-ticket/' },
  /** Projekt und Check, bei einem eigenen auch der Pull Request, wie `checkContentPath` sie schreibt. */
  checkContent: '/check-content/',
  /** Projekt und Pull Request: seine eigenen Checks, wie `pullChecksPath` es schreibt (`./checks`). */
  checksOfPull: '/checks-of-pull/',
  /** Projekt, Commit und Check, bei einem eigenen auch der Pull Request, wie `checkDocumentPath` sie schreibt. */
  checkDocument: '/check-document/',
  inboxChat: '/inbox-chat/',
  /** Projekt und Agent, wie `agentPath` sie schreibt. */
  agent: '/agent/',
  page: '/page/',
  /** Eine eigene Seite eines Agenten in ihrem Rahmen (remote-control/144): Karte und Datei, ohne Zugang im Kopf. */
  draft: '/draft/',
  /** Ein Ticket, das ein Bericht nennt, wie `pageTicketPath` es schreibt. */
  pageTicket: '/page-ticket/',
  /** Ein gesendetes Bild, wie `imagePath` es schreibt (`./images`). */
  image: '/image/',
  /** Ein verknüpftes Ziel zum Lesen und die Ziele der Sessions eines Agenten, wie `./about` sie schreibt. */
  ...{ linked: '/linked/', agentLinks: '/agent-links/' },
  /** Einträge aus Minimap suchen, wie `findPath` es schreibt (`./mentions`). */
  find: '/find/'
} as const

/** Was im Verlauf der Session `id` vor dem Eintrag `before` steht. */
export const historyPath = (id: string, before: number): string => `${remoteItems.history}${id}/${before}`

/** Das Bild `index` (ab 0) an der Nachricht, mit der der Auftrag `turn` begann. */
export const imagePath = (id: string, turn: string, index: number): string =>
  `${remoteItems.image}${id}/${turn}/${index}`

/** Sucht im Projekt eines Chats oder in dem, wo einer beginnen soll. */
export const findPath = (scope: FindScope, query: string): string => {
  const [kind, id] = 'session' in scope ? ['session', scope.session] : ['project', scope.project]
  return `${remoteItems.find}${kind}/${id}/${encodeURIComponent(query)}`
}

/** Die Kennung hinter `item`, wenn die Adresse dazu gehört. */
export const idIn = (item: string, url: string): string | undefined =>
  url.startsWith(item) ? url.slice(item.length) : undefined

const uuid = v.pipe(v.string(), v.uuid())
const target = { id: uuid, sequence: v.pipe(v.number(), v.safeInteger(), v.minValue(0)) }
/** So viele Zeichen nimmt der Rechner in einer Nachricht oder Antwort an. */
export const MESSAGE_LIMIT = 4000
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(MESSAGE_LIMIT))
/** `request`: dieselbe Kennung, dieselbe Nachricht; ein zweites Mal kommt sie nicht an. */
export const remoteCommand = v.strictObject({
  ...target,
  request: v.optional(v.pipe(v.string(), v.uuid())),
  prompt: text,
  images: remoteImages,
  files: remoteFiles,
  mentions: remoteMentionRefs
})
/** `seen`: der Schritt eines Starts, den das Handy schon zeigt; beginnt der nächste, kommt die Antwort sofort. */
export const remoteOutcome = v.strictObject({
  request: v.pipe(v.string(), v.uuid()),
  seen: v.optional(startStep),
  /** Bricht den eigenen Start ab, solange der Auftrag noch nicht beim Agenten ist; danach geht er weiter. */
  cancel: v.optional(v.literal(true))
})
/** Eine Uhrzeit, `HH:MM` in 24 Stunden. */
export const wakeTime = v.pipe(v.string(), v.regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/))
const wakeFile = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(1000))
const request = { ...target, requestId: v.string(), actionId: v.string(), runId: v.string() }
export const remoteTerminalKey = v.picklist([
  'up',
  'down',
  'left',
  'right',
  'enter',
  'escape',
  'tab',
  'backspace',
  'interrupt'
])
export const remoteTerminalText = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(1000),
  v.check((value) => !/[\p{Cc}]/u.test(value))
)
export const remoteAction = v.variant('decision', [
  /** Hält genau diesen Lauf eines nativen Chats an. */
  v.strictObject({ ...target, decision: v.literal('interrupt'), runId: v.string() }),
  /** `approve-session`: dieselbe Aktion ohne weitere Rückfrage, bis der Chat schließt. */
  v.strictObject({ ...request, decision: v.picklist(['approve', 'approve-session', 'deny']) }),
  v.strictObject({ ...request, decision: v.literal('reply'), text }),
  /** Ob ein nativer Chat ab jetzt alles ohne Freigabe tut, bis jemand es zurücknimmt. */
  v.strictObject({ ...target, decision: v.literal('allow-all'), on: v.boolean() }),
  /** Nimmt eine wartende Nachricht zurück (`RemoteView.waiting`). */
  v.strictObject({ ...target, decision: v.literal('withdraw'), message: uuid }),
  /** Setzt pausierte Nachrichten fort. */
  v.strictObject({ ...target, decision: v.literal('go-on') }),
  /** Weckt einen nativen Chat, sobald sich die Datei seines Projekts ändert, mit diesem festen Text; ohne `on` nicht mehr. */
  v.strictObject({ ...target, decision: v.literal('wake'), on: v.optional(v.strictObject({ file: wakeFile, text })) }),
  /** Weckt ihn jeden Tag um diese Uhrzeit des Rechners mit diesem Text (remote-control/139); ohne `on` nicht mehr. */
  v.strictObject({ ...target, decision: v.literal('daily'), on: v.optional(v.strictObject({ time: wakeTime, text })) }),
  /**
   * Was sein Agent abonniert hat (remote-control/138): `end` beendet eines oder ohne `subscription` alle, `forbid` alle und
   * nimmt ihm die Erlaubnis, `allow` gibt sie zurück.
   */
  v.strictObject({
    ...target,
    decision: v.literal('events'),
    change: v.picklist(['allow', 'forbid', 'end']),
    subscription: v.optional(v.pipe(v.string(), v.maxLength(100)))
  }),
  /** Löst eine Verknüpfung des Chats, gleich wer sie setzte (remote-control/238). */
  v.strictObject({ ...target, decision: v.literal('unlink'), link: v.strictObject(linkRef) }),
  /** Gibt genau diesem nativen Chat einen anderen Namen, auch während er arbeitet (remote-control/204). */
  v.strictObject({ ...target, decision: v.literal('rename'), name: v.pipe(v.string(), v.maxLength(MAX_NAME)) }),
  /** Legt den Chat mit seinen Zweigen am Rechner ins Archiv (remote-control/67). */
  v.strictObject({ ...target, decision: v.literal('archive') }),
  /** Macht die Session zum Favoriten oder nimmt es zurück; hängt nicht am gezeigten Stand (remote-control/96). */
  v.strictObject({ id: uuid, decision: v.literal('favorite'), on: v.boolean() }),
  /** Stellt das Gespräch in der eigenen Reihenfolge direkt vor oder hinter ein anderes (remote-control/210). */
  v.strictObject({ id: uuid, decision: v.literal('move'), beside: uuid, side: v.picklist(['before', 'after']) }),
  v.strictObject({
    ...target,
    decision: v.literal('key'),
    key: remoteTerminalKey
  }),
  v.strictObject({
    ...target,
    decision: v.literal('type'),
    text: remoteTerminalText
  })
])
export type RemoteAction = v.InferOutput<typeof remoteAction>
/** Was die Session selbst tun soll; Favorit und Platz sind nur Angaben der Übersicht. */
export type RemoteSessionAction = Exclude<RemoteAction, { decision: 'favorite' | 'move' }>

export {
  remoteRefused,
  type RemoteInputRefusal,
  type RemoteReceipt,
  type TerminalRefusal,
  type TerminalReceipt
} from './receipts'

// Was der Rechner dem Handy zeigt. Die Handyseite liest es mit diesen Schemas; mehr Felder lässt sie fallen.
const status = v.picklist(sessionStatuses)
/** Was Zeile und geöffnete Session teilen. */
const sessionState = {
  /** Wo sie läuft; fehlt, solange es nicht feststeht. */
  place: v.optional(v.picklist(['chat', 'terminal', 'external', 'background', 'vscode', 'desktop'])),
  /** Ihr Projekt ist in keinem Fenster offen: Der Rechner nimmt für sie nichts an. */
  closed: v.optional(v.literal(true)),
  /** Worauf sie wartet und bis wann ihr Limit gilt, wie in `Session`. */
  waitingFor: v.optional(v.string()),
  limitUntil: v.optional(v.number())
}
/** Eine Stelle in einem Chat: nach dem Auftrag `turn` (`RemoteHistory.turns`), ohne ihn nach dem letzten fertigen. */
const remoteOrigin = v.object({ session: v.string(), turn: v.optional(v.string()) })
export type RemoteOrigin = v.InferOutput<typeof remoteOrigin>
const requestKind = v.picklist(['question', 'command', 'file', 'tool', 'branch', 'events', 'pages', 'links'])
export const remoteRow = v.object({
  unclear: v.optional(v.literal(true)),
  id: v.string(),
  title: v.string(),
  project: v.string(),
  provider: v.string(),
  status,
  kind: v.picklist(['native', 'terminal']),
  ...sessionState,
  /** Aus ihr entsteht ein Draft-PR (remote-control/20); `question`: was als Nächstes zu klären ist, `complete`: nichts mehr. */
  idea: v.optional(v.object({ question: v.optional(v.string()), complete: v.optional(v.literal(true)) })),
  /** Die Anfrage, die gerade offen ist, in einer Zeile; nur für Geräte, die sie beantworten dürfen. */
  asks: v.optional(v.object({ kind: requestKind, subject: v.string() })),
  /** So viele Nachrichten vom Handy warten noch; bei `needs-you` hängen sie fest (remote-control/245). */
  waits: v.optional(v.number()),
  /** So viele sind verfallen, bevor sie hinausgingen (remote-control/157). */
  lapsed: v.optional(v.number()),
  /** Ein Favorit; er steht in der Übersicht oben. */
  favorite: v.optional(v.literal(true)),
  /** Die eigene Gruppe, in der sie liegt (`RemoteGroup`), die Adresse ihres Agenten (`./agent-sessions`), den es nicht mehr geben muss, und das offene Projekt einer Session ohne `projectId`. */
  ...{ group: v.optional(v.string()), agent: v.optional(v.string()), home: v.optional(v.string()) },
  /** Der Agent schrieb oder fragte, seit zuletzt jemand das Ende sah (remote-control/294). */
  unread: v.optional(v.literal(true)),
  /** Der offene Pull Request, zu dem sie gehört. */
  pull: v.optional(remotePull),
  /** Der Ordnername ihres Worktrees, nie sein Pfad; fehlt im Hauptordner (remote-control/237). */
  worktree: v.optional(v.string()),
  /** Ein nativer Chat eines offenen Projekts: dessen Kennung (`RemoteProject`). Aus ihm lässt sich abzweigen. */
  projectId: v.optional(v.string()),
  /** Woraus er entstand, soweit das Handy es sieht: beim Abzweigen eines, beim Zusammenführen mehrere. */
  origins: v.optional(v.array(remoteOrigin)),
  /** Der wievielte seines Projekts er ist: Danach ordnet die Mindmap, damit sie beim Arbeiten nicht springt. */
  nth: v.optional(v.number()),
  /** Ihr Platz in der eigenen Reihenfolge; kleiner steht weiter oben. Ein Zweig steht unter seinem Ursprung. */
  rank: v.optional(v.number()),
  /** Der erste Satz seiner letzten Antwort. */
  gist: v.optional(v.string()),
  /** So lange liegt ihre letzte Aktivität zurück, in Millisekunden. */
  quietMs: v.optional(v.pipe(v.number(), v.minValue(0)))
})
export type RemoteRow = v.InferOutput<typeof remoteRow>
export const remoteRows = v.array(remoteRow)

/** Der sichtbare Bildschirm eines verbundenen Terminals mit der Schreibmarke. */
const remoteFrame = v.object({
  lines: v.array(v.string()),
  row: v.number(),
  column: v.number(),
  interactive: v.boolean()
})
export type RemoteFrame = v.InferOutput<typeof remoteFrame>

/**
 * Warum eine Anfrage ohne Inhalt ankommt und nur am Rechner freizugeben ist (agenten-zugriff/73): `files` stehen in der
 * Liste „Dateien mit Zugangsdaten“ (`credential-file`), oder der Rechner kann nicht sagen, welche Dateien es sind.
 */
const remoteHeld = v.object({ reason: v.picklist(['credential-file', 'unclear-files']), files: v.array(v.string()) })
export type RemoteHeld = v.InferOutput<typeof remoteHeld>

/** Eine offene Anfrage des Agenten. `preview`: der neue Inhalt (`write`) oder „- alt“ und „+ neu“ je Zeile. */
const remoteRequest = v.object({
  requestId: v.string(),
  actionId: v.string(),
  runId: v.string(),
  kind: requestKind,
  subject: v.string(),
  canApprove: v.boolean(),
  /** Ob sich die Aktion auch für die ganze Session erlauben lässt. */
  forSession: v.optional(v.boolean()),
  change: v.optional(v.object({ operation: v.picklist(['write', 'edit', 'replaceAll']), preview: v.string() })),
  choices: v.optional(v.array(v.string())),
  /** Ein älterer Rechner nennt keinen Grund, ein neuerer vielleicht einen fremden: Beides ist hier keiner. */
  held: v.fallback(v.optional(remoteHeld), undefined)
})
export type RemoteRequest = v.InferOutput<typeof remoteRequest>

/** Ein Ausschnitt des Verlaufs. `from` ist die Stelle des ersten Eintrags; davor steht Älteres, wenn sie nicht 0 ist. */
export const remoteHistory = v.object({
  from: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  entries: sessionHistorySchema,
  /** Wo in diesem Ausschnitt fertige Aufträge enden: `at` zählt wie `from`. Hier lässt sich abzweigen. */
  turns: v.optional(v.array(v.object({ at: v.number(), turn: v.string() }))),
  /** Die Einträge des Aufrufs, auf dessen Freigabe der Chat gerade wartet; sie zählen wie `from` (remote-control/235). */
  waits: v.optional(v.array(v.number())),
  /** Bei einem Zweig: Bis hierher ist der Verlauf der seines Vorgängers, ab hier sein eigener. */
  own: v.optional(v.number()),
  /** Berichte und Fragen, die sein Agent angelegt hat (remote-control/143): Die Karte steht nach dem Eintrag `at`. */
  pages: v.optional(v.array(v.object({ at: v.number(), page: remotePageRow }))),
  /** Was sein Agent in einem Auftrag anlegte oder änderte (remote-control/254); der Auftrag endet nach dem Eintrag `at`. */
  made: v.optional(v.array(v.object({ at: v.number(), pages: v.array(remotePageRow) }))),
  /** Welche Verweise auf Tickets und Pull Requests im Text der Nachrichten antippbar sind (remote-control/275). */
  links: v.optional(remotePageLinks),
  /** Nachrichten, deren Bilder der Rechner noch zeigen kann (remote-control/227): der Eintrag und sein Auftrag. */
  pictures: v.optional(v.array(v.object({ at: v.number(), turn: v.string() }))),
  /** Am Ende des Verlaufs: die Kennungen der letzten Aufträge, die darin stehen (remote-control/207). */
  arrived: v.optional(v.array(v.string()))
})
export type RemoteHistory = v.InferOutput<typeof remoteHistory>

export const endingReasons = [
  'rate-limited',
  'signed-out',
  'step-limit',
  'context-full',
  'output-limit',
  // Der Agent rührte sich zu lange nicht (remote-control/445).
  'timeout',
  'server-crashed'
] as const

/** `reason` nur, wo sich daraus etwas tun lässt. `unknown`: Die Verbindung zum Anbieter riss ab. */
const remoteEnding = v.object({
  kind: v.picklist(['failed', 'interrupted', 'unknown']),
  reason: v.optional(v.picklist(endingReasons))
})
export type RemoteEnding = v.InferOutput<typeof remoteEnding>

/**
 * Wie voll der Kontext ist. Anders als am Rechner nennt das Handy den Anteil auch, wenn er berechnet und nicht gemeldet
 * ist (`estimated`, remote-control/241). Ohne `current` der zuletzt bekannte Stand; `level` wie dort (`contextView`).
 */
const remoteContext = v.object({
  used: v.number(),
  limit: v.number(),
  fraction: v.number(),
  estimated: v.optional(v.literal(true)),
  current: v.boolean(),
  level: v.picklist([0, 1, 2, 3])
})
export type RemoteContext = v.InferOutput<typeof remoteContext>

/**
 * Warum wartende Nachrichten pausieren (remote-control/244, 251). `failed`: Zwei Läufe scheiterten nacheinander.
 * `blocked`: Der Chat nimmt sie gerade nicht an; sobald er es wieder kann, geht es von selbst weiter. `missing`: Ein
 * Eintrag, der mitgehen soll, ist nicht mehr da. `right`: Der Chat handelt ohne Rückfrage, und dem Gerät fehlt das Recht
 * für Freigaben.
 */
const remotePause = v.picklist(['failed', 'blocked', 'missing', 'right'])
export type RemotePause = v.InferOutput<typeof remotePause>

const waitingMessage = v.object({
  id: v.string(),
  text: v.string(),
  images: v.optional(v.number()),
  files: v.optional(v.array(v.string())),
  mentions: v.optional(v.array(v.object({ ...remoteMention.entries, gone: v.optional(v.literal(true)) })))
})

/**
 * Nachrichten, die auf das Ende des Laufs warten (remote-control/64). `folder`: Sie warten nur noch darauf, dass der Ordner
 * frei wird (330). `unclear`: Ob die erste ankam, ist offen.
 */
const remoteWaiting = v.object({
  messages: v.array(waitingMessage),
  paused: v.optional(v.literal(true)),
  why: v.optional(remotePause),
  folder: v.optional(v.literal(true)),
  unclear: v.optional(v.literal(true))
})
export type RemoteQueued = v.InferOutput<typeof remoteWaiting>

/**
 * Eine Nachricht, die nicht mehr von selbst hinausgeht (remote-control/157). `off`: Die Freigabe endete. `restart`: Minimap
 * startete neu. `unclear`: Dabei ging sie gerade hinaus. `bare`: Ihre Bilder und Dateien sind weg, nur der Text ist noch da.
 */
const remoteLapsed = v.object({
  ...waitingMessage.entries,
  why: v.picklist(['off', 'restart', 'unclear']),
  bare: v.optional(v.literal(true))
})
export type RemoteLapsed = v.InferOutput<typeof remoteLapsed>

export const remoteView = v.object({
  sequence: v.number(),
  status,
  writable: v.boolean(),
  /** Der Anbieter nimmt im Lauf nichts an; eine Nachricht wartet am Rechner auf sein Ende. */
  queues: v.optional(v.literal(true)),
  waiting: v.optional(remoteWaiting),
  lapsed: v.optional(v.array(remoteLapsed)),
  /**
   * Minimap weckt den Chat, wenn sich `file` ändert (remote-control/124). `limit`: zu oft in Folge ohne Nachricht eines
   * Menschen. `run`: Der letzte Lauf endete nicht mit einer Antwort. Beides endet mit der nächsten Nachricht.
   * `right`: Der Chat handelt ohne Rückfrage, und dem Gerät, das ihn wecken lässt, fehlt inzwischen das Recht (368).
   */
  wake: v.optional(
    v.object({ file: v.string(), text: v.string(), halted: v.optional(v.picklist(['limit', 'run', 'right'])) })
  ),
  /** Die tägliche Uhrzeit, zu der Minimap ihn weckt (139); `halted` wie bei `events`. */
  daily: v.optional(
    v.object({ time: v.string(), text: v.string(), halted: v.optional(v.picklist(['day', 'run', 'right'])) })
  ),
  /**
   * Was der Agent dieses Chats abonniert hat (remote-control/138); fehlt, solange er nie durfte. `day`: Die Tagesgrenze ist
   * erreicht, bis ein Mensch schreibt oder sie abläuft. `run`: wie bei `wake`.
   */
  events: v.optional(
    v.object({
      allowed: v.boolean(),
      halted: v.optional(v.picklist(['day', 'run', 'right'])),
      /** Seine offene Wiedervorlage (139). */
      again: v.optional(v.object({ id: v.string(), at: v.number(), reason: v.string() })),
      items: v.array(
        v.object({
          id: v.string(),
          event: v.optional(v.string()),
          where: v.optional(whereSchema),
          file: v.optional(v.string()),
          /** Ein Abo auf eine Verknüpfung oder alle (239); `hears` sind die Ziele, die es gerade hört. */
          links: v.optional(v.union([v.literal('all'), v.object(linkRef)])),
          only: v.optional(v.array(v.string())),
          hears: v.optional(v.array(v.object(linkRef))),
          once: v.boolean(),
          until: v.number()
        })
      )
    })
  ),
  /** Die nächste Nachricht beginnt einen neuen Lauf; dafür braucht ein Gerät das Recht zu starten. */
  restarts: v.optional(v.literal(true)),
  // Wie in der Zeile; gilt, auch wenn die Liste gerade nicht mitliest.
  ...sessionState,
  /** Das Ende des Verlaufs; fehlt bei einem Terminal und wo er sich nicht lesen ließ. */
  history: v.optional(remoteHistory),
  terminal: v.optional(remoteFrame),
  /** Ob die nächste Nachricht Bilder tragen kann. */
  images: v.optional(v.boolean()),
  /** Wie voll der Kontext eines nativen Chats ist (remote-control/60). */
  context: v.optional(remoteContext),
  /** So lange läuft der Auftrag eines nativen Chats schon, in Millisekunden. */
  runMs: v.optional(v.pipe(v.number(), v.minValue(0))),
  /** Wie der letzte Auftrag eines nativen Chats endete, wenn nicht mit einer Antwort. */
  ending: v.optional(remoteEnding),
  /** Im letzten Auftrag lehnte Minimap eine Rückfrage ab, weil die Freigabe am Server geendet hatte (151). */
  unanswered: v.optional(v.literal(true)),
  requests: v.optional(v.array(remoteRequest)),
  /** Die Fragen, die sein Agent als eigene Ansicht stellt (431), offene zuerst; auch beantwortete, damit jedes Gerät die Antwort zeigt. */
  questions: v.optional(v.array(remoteQuestion)),
  /** Ob der Chat ohne Freigaben arbeitet; fehlt, wo es nichts zu erlauben gibt oder dieses Gerät es nicht darf. */
  allowsAll: v.optional(v.boolean()),
  /** In diesem Chat geht etwas ohne Rückfrage; ein Gerät ohne das Recht für Freigaben schreibt dort nicht (368). */
  unasked: v.optional(v.literal(true)),
  /** Der Entwurf, wenn die Session eine Idee ist (remote-control/21). */
  draft: v.optional(remoteDraft),
  /** Der Draft-PR dieser Idee (remote-control/22). */
  publication: v.optional(remotePublication),
  /** Der laufende Lauf eines nativen Chats, wenn dieses Gerät ihn unterbrechen darf. */
  runId: v.optional(v.string()),
  /** Das Projekt (`RemoteProject`), in dem ein neuer Chat diese Session fortsetzen kann, wenn dieses Gerät starten darf. */
  continueIn: v.optional(v.string()),
  /** Ob dieses Gerät Freigaben erteilen und Terminals bedienen darf; der Server setzt es je Gerät. */
  control: v.optional(v.boolean())
})
export type RemoteView = v.InferOutput<typeof remoteView>

/**
 * Mit welchen Berechtigungen eine Session vom Handy beginnt; die weiteren vergibt nur der Rechner. `ask-first` ist die
 * Einzelfreigabe samt Befehlen, `approval` ohne sie. Der Rechner bietet nur eines von beiden an. `allow-all` ist
 * „Erst fragen“, bei dem Minimap jede Freigabe selbst erteilt; dafür braucht das Gerät auch das Recht für Freigaben.
 */
export const remoteProfile = v.picklist(['read-only', 'approval', 'ask-first', 'allow-all'])

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Die offenen Projekte, in denen eine Session beginnen kann; ohne Pfade. */
export const remoteProjects = v.array(v.object({ id: v.string(), name: v.string() }))
export type RemoteProject = v.InferOutput<typeof remoteProjects>[number]

const remoteProvider = v.object({
  id: v.string(),
  state: v.picklist(['ready', 'signed-out', 'unavailable']),
  models: v.array(
    v.object({
      id: v.string(),
      efforts: v.array(v.string()),
      defaultEffort: v.nullable(v.string()),
      images: v.optional(v.literal(true))
    })
  ),
  profiles: v.array(remoteProfile)
})
export type RemoteProvider = v.InferOutput<typeof remoteProvider>

/** Was der Rechner in einem Projekt zum Start anbietet. */
export const remoteOffer = v.object({
  /** Ob sich hier ein neuer Worktree anlegen lässt. */
  worktree: v.boolean(),
  /** Im Arbeitsordner arbeitet schon jemand; ein Start teilt ihn (ADR 0024). */
  shared: v.optional(v.literal(true)),
  providers: v.array(remoteProvider)
})
export type RemoteOffer = v.InferOutput<typeof remoteOffer>

/** Ein Start vom Handy. `request` nennt den Aufruf: Derselbe startet nie zweimal, auch nach einer Netzstörung. */
export const remoteStart = v.strictObject({
  request: uuid,
  project: uuid,
  provider: name,
  model: name,
  effort: v.nullable(name),
  profile: remoteProfile,
  /**
   * `branch`: im Ordner des Chats, aus dem er abzweigt. `idea`: `prompt` ist eine Idee; sie bekommt einen eigenen Worktree vom Hauptbranch. `pull`: im Worktree dieses Pull
   * Requests und mit ihm verknüpft. Den Ordner findet der Rechner. Mit `question` ist `prompt` die Antwort auf diese
   * Frage des Autopiloten, wie das Handy sie zeigte; leer, wenn er keine nannte.
   */
  folder: v.union([
    v.picklist(['branch', 'main', 'worktree', 'idea']),
    v.strictObject({ pull: uuid, question: v.optional(v.pipe(v.string(), v.maxLength(4000))) })
  ]),
  prompt: text,
  images: remoteImages,
  files: remoteFiles,
  mentions: remoteMentionRefs,
  /** Setzt diese Session fort: ihre Kennung und die Teile ihres Verlaufs. Den Text dazu liest nur der Rechner. */
  source: v.optional(v.strictObject({ session: uuid, parts: handoverParts })),
  /** Zweigt aus diesem Chat ab oder führt mehrere zusammen (remote-control/67, 68); das Gespräch liest der Rechner. */
  branches: v.optional(
    v.pipe(v.array(v.strictObject({ session: uuid, turn: v.optional(name) })), v.minLength(1), v.maxLength(MAX_ORIGINS))
  )
})
export type RemoteStart = v.InferOutput<typeof remoteStart>

export const remoteStarted = v.union([
  /** `unlinked`: Die Session läuft, ließ sich aber nicht mit ihrem Pull Request verknüpfen. */
  v.object({ row: remoteRow, unlinked: v.optional(v.literal(true)) }),
  startRefusal
])
export type RemoteStarted = v.InferOutput<typeof remoteStarted>
