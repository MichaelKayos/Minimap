/**
 * Was Rechner und Handyseite verabreden: Adressen, Kopfzeilen und Schemas. Der lokale Server
 * (`src/main/adapters/remote-control`), die Seite (`src/renderer/src/phone/api`) und ihr nachgestellter Rechner in den
 * Tests lesen dieselben; Pull Requests stehen in `./pulls`.
 */
import { MAX_ORIGINS } from '../sessions/native-branch'
import * as v from 'valibot'
import { remoteDraft } from './draft'
import { remoteFiles, remoteImages } from './images'
import { remotePublication } from './publish'
import { remotePull } from './pulls'
import { sessionHistorySchema } from '../contract/session-history'
import { sessionStatuses } from '../session'
import { handoverParts } from '../sessions/session-handover'

/** Feste Adressen. `health` und `pair` gelten vor der Kopplung, alle anderen brauchen den Zugang eines Geräts. */
export const remotePaths = {
  health: '/health',
  pair: '/pair',
  sessions: '/sessions',
  projects: '/projects',
  /** Alle Projekte zur Wahl lesen; ein geschlossenes öffnen geht an dieselbe Adresse. */
  switcher: '/switcher',
  pulls: '/pulls',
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
  handover: '/handover',
  /** Die Unterhaltungen lesen; was jemand darin tut, geht an dieselbe Adresse. */
  inbox: '/inbox',
  /** Ebenso die Agenten der Projekte. */
  agents: '/agents'
} as const

/** Adressen, denen eine Kennung folgt; `events` ohne Kennung meldet Änderungen der Liste. */
export const remoteItems = {
  events: '/events/',
  chat: '/chat/',
  history: '/history/',
  offer: '/offer/',
  /** Wohin der Draft-PR einer Idee ginge. */
  place: '/place/',
  pull: '/pull/',
  pullSessions: '/pull-sessions/',
  inboxChat: '/inbox-chat/',
  /** Projekt und Agent, wie `agentPath` sie schreibt. */
  agent: '/agent/'
} as const

/** Was im Verlauf der Session `id` vor dem Eintrag `before` steht. */
export const historyPath = (id: string, before: number): string => `${remoteItems.history}${id}/${before}`

/** Die Kennung hinter `item`, wenn die Adresse dazu gehört. */
export const idIn = (item: string, url: string): string | undefined =>
  url.startsWith(item) ? url.slice(item.length) : undefined

/** Was der Strom der Änderungen beim Öffnen über das Gerät und den Rechner sagt. */
export const remoteHeaders = {
  device: 'X-Minimap-Device',
  control: 'X-Minimap-Control',
  start: 'X-Minimap-Start',
  /** Ob der Rechner Pull Requests anbietet. */
  pulls: 'X-Minimap-Pulls',
  /** Ob er eine Inbox und ihre Agenten anbietet. */
  inbox: 'X-Minimap-Inbox'
} as const

const uuid = v.pipe(v.string(), v.uuid())
const device = v.strictObject({
  id: uuid,
  name: v.string(),
  until: v.number(),
  control: v.boolean(),
  start: v.boolean()
})
export const remoteSettings = v.strictObject({
  enabled: v.boolean(),
  inspect: v.optional(v.boolean()),
  forget: v.optional(v.boolean()),
  invite: v.optional(v.boolean()),
  /** Schreibt den Entzug, der noch nicht gespeichert ist, und ändert sonst nichts; geht auch ohne laufende Freigabe. */
  save: v.optional(v.boolean()),
  /** Ohne `control` und `start` entfernt es das Gerät, sonst ändert es nur das genannte Recht. */
  device: v.optional(uuid),
  control: v.optional(v.boolean()),
  start: v.optional(v.boolean())
})
export type RemoteSettings = v.InferOutput<typeof remoteSettings>
const remoteDetails = v.strictObject({
  devices: v.array(device),
  fingerprint: v.string(),
  custom: v.boolean(),
  firewall: v.picklist(['blocked', 'unknown', 'no-match']),
  checked: v.boolean()
})
export type RemoteDetails = v.InferOutput<typeof remoteDetails>

/**
 * Ein Entzug, der gilt, sich aber nicht speichern ließ: Nach einem Neustart gälte wieder, was in der Datei steht.
 * `removal-unsaved`: Das Gerät oder alle Geräte sind getrennt. `right-unsaved`: Nur ein Recht ist weg.
 */
const withdrawal = v.picklist(['removal-unsaved', 'right-unsaved'])
/**
 * In jeder Antwort der Freigabe: der Entzug, der noch nicht in der Datei steht, auch ein früherer und auch ohne laufende
 * Freigabe. Fehlt er, ist alles gespeichert.
 */
export const remotePending = { unsaved: v.optional(withdrawal) }
/**
 * Wie es um das Einschalten mit der App steht (`remoteControlAutoStart`), solange die Freigabe aus ist: Sie wartet auf das
 * Netzwerk, oder der Grund, aus dem sie nicht begann. Fehlt, sobald jemand selbst ein- oder ausschaltet.
 */
const remoteLaunch = v.picklist(['waiting', 'certificate', 'network', 'unbuilt', 'unavailable'])
export type RemoteLaunch = v.InferOutput<typeof remoteLaunch>
export const remoteLaunching = { launch: v.optional(remoteLaunch) }
export const remoteInfo = v.strictObject({
  ...remotePending,
  url: v.string(),
  code: v.string(),
  remembered: v.boolean(),
  details: v.optional(remoteDetails)
})
export type RemoteInfo = v.InferOutput<typeof remoteInfo>
/** Die Antwort auf einen Entzug, der gilt, aber nicht gespeichert ist. */
export const remoteUnsaved = v.strictObject({ ...remotePending, reason: withdrawal })
export type RemoteUnsaved = v.InferOutput<typeof remoteUnsaved>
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
  files: remoteFiles
})
export const remoteOutcome = v.strictObject({ request: v.pipe(v.string(), v.uuid()) })
const request = { ...target, requestId: v.string(), actionId: v.string(), runId: v.string() }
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
  /** Legt den Chat mit seinen Zweigen am Rechner ins Archiv (remote-control/67). */
  v.strictObject({ ...target, decision: v.literal('archive') }),
  v.strictObject({
    ...target,
    decision: v.literal('key'),
    key: v.picklist(['up', 'down', 'left', 'right', 'enter', 'escape', 'tab', 'backspace', 'interrupt'])
  }),
  v.strictObject({
    ...target,
    decision: v.literal('type'),
    text: v.pipe(
      v.string(),
      v.nonEmpty(),
      v.maxLength(1000),
      v.check((value) => !/[\p{Cc}]/u.test(value))
    )
  })
])
export type RemoteAction = v.InferOutput<typeof remoteAction>

/**
 * Warum eine Nachricht oder Aktion nicht ankam. `gone`: Session, Recht oder Verbindung ist weg. `closed`: Ihr Projekt
 * hat kein Fenster mehr. `changed`: Der Stand, auf den sie sich bezog, gilt nicht mehr. `busy`: Dort gibt gerade
 * jemand anderes etwas ein. `unsuited`: So etwas nimmt die Session gerade nicht an. `command`: So, wie der
 * Auftrag beginnt, läse der Anbieter ihn als Befehl. `handed`: Der Autopilot arbeitet in ihrem Pull Request. `failed`: Beim Übergeben scheiterte es.
 */
export const remoteRefused = v.object({
  reason: v.picklist(['gone', 'closed', 'changed', 'busy', 'unsuited', 'command', 'handed', 'failed'])
})
export type RemoteInputRefusal = v.InferOutput<typeof remoteRefused>['reason']
export type RemoteReceipt = { value: true } | { reason: RemoteInputRefusal }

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
const requestKind = v.picklist(['question', 'command', 'file', 'tool'])
export const remoteRow = v.object({
  id: v.string(),
  title: v.string(),
  project: v.string(),
  provider: v.string(),
  status,
  kind: v.picklist(['native', 'terminal']),
  ...sessionState,
  /** Aus ihr entsteht ein Draft-PR (remote-control/20); `question`: was als Nächstes zu klären ist, `complete`: nichts mehr. */
  idea: v.optional(
    v.object({
      question: v.optional(v.string()),
      complete: v.optional(v.literal(true))
    })
  ),
  /** Die Anfrage, die gerade offen ist, in einer Zeile; nur für Geräte, die sie beantworten dürfen. */
  asks: v.optional(v.object({ kind: requestKind, subject: v.string() })),
  /** Der offene Pull Request, zu dem sie gehört. */
  pull: v.optional(remotePull),
  /** Ein nativer Chat eines offenen Projekts: dessen Kennung (`RemoteProject`). Aus ihm lässt sich abzweigen. */
  projectId: v.optional(v.string()),
  /** Woraus er entstand, soweit das Handy es sieht: beim Abzweigen eines, beim Zusammenführen mehrere. */
  origins: v.optional(v.array(remoteOrigin)),
  /** Der wievielte seines Projekts er ist: Danach ordnet die Mindmap, damit sie beim Arbeiten nicht springt. */
  nth: v.optional(v.number()),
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
  choices: v.optional(v.array(v.string()))
})
export type RemoteRequest = v.InferOutput<typeof remoteRequest>

/** Ein Ausschnitt des Verlaufs. `from` ist die Stelle des ersten Eintrags; davor steht Älteres, wenn sie nicht 0 ist. */
export const remoteHistory = v.object({
  from: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  entries: sessionHistorySchema,
  /** Wo in diesem Ausschnitt fertige Aufträge enden: `at` zählt wie `from`. Hier lässt sich abzweigen. */
  turns: v.optional(v.array(v.object({ at: v.number(), turn: v.string() }))),
  /** Bei einem Zweig: Bis hierher ist der Verlauf der seines Vorgängers, ab hier sein eigener. */
  own: v.optional(v.number())
})
export type RemoteHistory = v.InferOutput<typeof remoteHistory>

export const endingReasons = ['rate-limited', 'signed-out', 'step-limit', 'context-full', 'server-crashed'] as const

/** `reason` nur, wo sich daraus etwas tun lässt. `unknown`: Die Verbindung zum Anbieter riss ab. */
const remoteEnding = v.object({
  kind: v.picklist(['failed', 'interrupted', 'unknown']),
  reason: v.optional(v.picklist(endingReasons))
})
export type RemoteEnding = v.InferOutput<typeof remoteEnding>

/** `fraction` nur aus gemeldeten Werten; ohne `current` der zuletzt bekannte Stand. `level` wie am Rechner (`contextView`). */
const remoteContext = v.object({
  used: v.number(),
  limit: v.number(),
  fraction: v.optional(v.number()),
  current: v.boolean(),
  level: v.picklist([0, 1, 2, 3])
})
export type RemoteContext = v.InferOutput<typeof remoteContext>

/** Nachrichten, die auf das Ende des Laufs warten (remote-control/64). `unclear`: Ob die erste ankam, ist offen. */
const remoteWaiting = v.object({
  messages: v.array(
    v.object({
      id: v.string(),
      text: v.string(),
      images: v.optional(v.number()),
      files: v.optional(v.array(v.string()))
    })
  ),
  paused: v.optional(v.literal(true)),
  unclear: v.optional(v.literal(true))
})
export type RemoteQueued = v.InferOutput<typeof remoteWaiting>

export const remoteView = v.object({
  sequence: v.number(),
  status,
  writable: v.boolean(),
  /** Der Anbieter nimmt im Lauf nichts an; eine Nachricht wartet am Rechner auf sein Ende. */
  queues: v.optional(v.literal(true)),
  waiting: v.optional(remoteWaiting),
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
  requests: v.optional(v.array(remoteRequest)),
  /** Ob der Chat ohne Freigaben arbeitet; fehlt, wo es nichts zu erlauben gibt oder dieses Gerät es nicht darf. */
  allowsAll: v.optional(v.boolean()),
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
  /** Setzt diese Session fort: ihre Kennung und die Teile ihres Verlaufs. Den Text dazu liest nur der Rechner. */
  source: v.optional(v.strictObject({ session: uuid, parts: handoverParts })),
  /** Zweigt aus diesem Chat ab oder führt mehrere zusammen (remote-control/67, 68); das Gespräch liest der Rechner. */
  branches: v.optional(
    v.pipe(v.array(v.strictObject({ session: uuid, turn: v.optional(name) })), v.minLength(1), v.maxLength(MAX_ORIGINS))
  )
})
export type RemoteStart = v.InferOutput<typeof remoteStart>

/**
 * Warum keine Session begann. `changed`: Anbieter, Modell, Aufwand oder Berechtigung stehen nicht mehr zur Wahl.
 * `busy`: Im Ordner schreibt schon jemand. `setup`: Die Befehle des neuen Worktrees brauchen eine Zustimmung am Rechner.
 * `no-pull`: Den Pull Request gibt es nicht mehr. `no-worktree`: Sein Branch liegt hier in keinem
 * Worktree und kommt aus einem Fork. `handed`: Der Pull Request ist beim Autopiloten, oder der fragt nicht mehr dasselbe.
 * `diverged`: Der Worktree lässt sich nicht auf den Stand von GitHub bringen.
 * `empty`, `too-large`, `no-history`: Aus der Session, die der neue Chat fortsetzt, entsteht keine erste Nachricht.
 */
const startRefusal = v.object({
  reason: v.picklist([
    'right',
    'closed',
    'changed',
    'signed-out',
    'unavailable',
    'busy',
    'setup',
    'worktree',
    'failed',
    'empty',
    'too-large',
    'no-history',
    'no-pull',
    'no-worktree',
    'handed',
    'diverged',
    'github'
  ]),
  /** Der Branch eines Worktrees, der dabei entstand und bleibt. */
  worktree: v.optional(v.string())
})
export type RemoteStartRefusal = v.InferOutput<typeof startRefusal>
export const remoteStarted = v.union([
  /** `unlinked`: Die Session läuft, ließ sich aber nicht mit ihrem Pull Request verknüpfen. */
  v.object({ row: remoteRow, unlinked: v.optional(v.literal(true)) }),
  startRefusal
])
export type RemoteStarted = v.InferOutput<typeof remoteStarted>
