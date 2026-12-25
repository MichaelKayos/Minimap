/**
 * Was Rechner und Handyseite verabreden: Adressen, Kopfzeilen und Schemas. Der lokale Server
 * (`src/main/adapters/remote-control`), die Seite (`src/renderer/src/phone/api`) und ihr nachgestellter Rechner in den
 * Tests lesen dieselben; Pull Requests stehen in `./pulls`.
 */
import * as v from 'valibot'
import { sessionHistorySchema } from '../contract/session-history'
import { sessionStatuses } from '../session'
import { handoverParts } from '../sessions/session-handover'

/** Feste Adressen. `health` und `pair` gelten vor der Kopplung, alle anderen brauchen den Zugang eines Geräts. */
export const remotePaths = {
  health: '/health',
  pair: '/pair',
  sessions: '/sessions',
  projects: '/projects',
  pulls: '/pulls',
  prompt: '/prompt',
  action: '/action',
  start: '/start'
} as const

/** Adressen, denen eine Kennung folgt; `events` ohne Kennung meldet Änderungen der Liste. */
export const remoteItems = {
  events: '/events/',
  chat: '/chat/',
  history: '/history/',
  offer: '/offer/',
  pull: '/pull/',
  pullSessions: '/pull-sessions/'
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
  pulls: 'X-Minimap-Pulls'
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
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000))
export const remoteCommand = v.strictObject({ ...target, prompt: text })
const request = { ...target, requestId: v.string(), actionId: v.string(), runId: v.string() }
export const remoteAction = v.variant('decision', [
  /** Hält genau diesen Lauf eines nativen Chats an. */
  v.strictObject({ ...target, decision: v.literal('interrupt'), runId: v.string() }),
  v.strictObject({ ...request, decision: v.picklist(['approve', 'deny']) }),
  v.strictObject({ ...request, decision: v.literal('reply'), text }),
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
 * Auftrag beginnt, läse der Anbieter ihn als Befehl. `failed`: Beim Übergeben scheiterte es.
 */
export const remoteRefused = v.object({
  reason: v.picklist(['gone', 'closed', 'changed', 'busy', 'unsuited', 'command', 'failed'])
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
const remoteRow = v.object({
  id: v.string(),
  title: v.string(),
  project: v.string(),
  provider: v.string(),
  status,
  kind: v.picklist(['native', 'terminal']),
  ...sessionState,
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
  kind: v.picklist(['question', 'command', 'file', 'tool']),
  subject: v.string(),
  canApprove: v.boolean(),
  change: v.optional(v.object({ operation: v.picklist(['write', 'edit', 'replaceAll']), preview: v.string() })),
  choices: v.optional(v.array(v.string()))
})
export type RemoteRequest = v.InferOutput<typeof remoteRequest>

const remoteTurn = v.object({ prompt: v.string(), answer: v.string() })
export type RemoteTurn = v.InferOutput<typeof remoteTurn>

/** Ein Ausschnitt des Verlaufs. `from` ist die Stelle des ersten Eintrags; davor steht Älteres, wenn sie nicht 0 ist. */
export const remoteHistory = v.object({
  from: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  entries: sessionHistorySchema
})
export type RemoteHistory = v.InferOutput<typeof remoteHistory>

export const remoteView = v.object({
  sequence: v.number(),
  status,
  turns: v.array(remoteTurn),
  writable: v.boolean(),
  // Wie in der Zeile; gilt, auch wenn die Liste gerade nicht mitliest.
  ...sessionState,
  /** Das Ende des Verlaufs, wenn das Handy die Session nur liest; `turns` ist dann leer. */
  history: v.optional(remoteHistory),
  terminal: v.optional(remoteFrame),
  requests: v.optional(v.array(remoteRequest)),
  /** Der laufende Lauf eines nativen Chats, wenn dieses Gerät ihn unterbrechen darf. */
  runId: v.optional(v.string()),
  /** Das Projekt (`RemoteProject`), in dem ein neuer Chat diese Session fortsetzen kann, wenn dieses Gerät starten darf. */
  continueIn: v.optional(v.string()),
  /** Ob dieses Gerät Freigaben erteilen und Terminals bedienen darf; der Server setzt es je Gerät. */
  control: v.optional(v.boolean())
})
export type RemoteView = v.InferOutput<typeof remoteView>

/** Mit welchen Berechtigungen eine Session vom Handy beginnt; die weiteren vergibt nur der Rechner. */
export const remoteProfiles = ['read-only', 'approval'] as const
const remoteProfile = v.picklist(remoteProfiles)

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Die offenen Projekte, in denen eine Session beginnen kann; ohne Pfade. */
export const remoteProjects = v.array(v.object({ id: v.string(), name: v.string() }))
export type RemoteProject = v.InferOutput<typeof remoteProjects>[number]

const remoteProvider = v.object({
  id: v.string(),
  state: v.picklist(['ready', 'signed-out', 'unavailable']),
  models: v.array(v.object({ id: v.string(), efforts: v.array(v.string()), defaultEffort: v.nullable(v.string()) })),
  profiles: v.array(remoteProfile)
})
export type RemoteProvider = v.InferOutput<typeof remoteProvider>

/** Was der Rechner in einem Projekt zum Start anbietet. */
export const remoteOffer = v.object({
  /** Ob sich hier ein neuer Worktree anlegen lässt. */
  worktree: v.boolean(),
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
  /** `pull`: im Worktree dieses Pull Requests und mit ihm verknüpft. Den Ordner findet der Rechner. */
  folder: v.union([v.picklist(['main', 'worktree']), v.strictObject({ pull: uuid })]),
  prompt: text,
  /** Setzt diese Session fort: ihre Kennung und die Teile ihres Verlaufs. Den Text dazu liest nur der Rechner. */
  source: v.optional(v.strictObject({ session: uuid, parts: handoverParts }))
})
export type RemoteStart = v.InferOutput<typeof remoteStart>

/**
 * Warum keine Session begann. `changed`: Anbieter, Modell, Aufwand oder Berechtigung stehen nicht mehr zur Wahl.
 * `busy`: Im Ordner schreibt schon jemand. `setup`: Die Befehle des neuen Worktrees brauchen eine Zustimmung am Rechner.
 * `no-pull`: Den Pull Request gibt es nicht mehr. `no-worktree`: Sein Branch liegt in keinem Worktree.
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
    'no-worktree'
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
