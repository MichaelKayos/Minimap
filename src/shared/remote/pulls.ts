/**
 * Pull Requests auf dem Handy (remote-control/12): was der Rechner schickt und die Handyseite mit diesen Schemas liest.
 * Zeiten sind Dauern statt Zeitpunkte, denn die Uhr des Handys kann anders gehen.
 */
import * as v from 'valibot'
import { handoverMoves, handoverRefusals } from '../pull-request-handover'
import { branchGlance, prGlance, prView, syncProblems } from '../pull-request-view'

const ago = v.optional(v.pipe(v.number(), v.minValue(0)))
const { updatedAt: _updatedAt, ...glance } = prGlance.entries

export const remotePull = v.object({
  ...glance,
  /** Name des offenen Projekts. */
  project: v.string(),
  /** Seine CI ist rot, und eine Session arbeitet daran. */
  worked: v.exactOptional(v.literal(true)),
  /** So lange liegt seine letzte bekannte Änderung zurück, in Millisekunden. */
  quietMs: ago
})
export type RemotePull = v.InferOutput<typeof remotePull>

const { updatedAt: _branchAt, ...branch } = branchGlance.entries
const remoteBranch = v.object({ ...branch, project: v.string(), quietMs: ago })
export type RemoteBranch = v.InferOutput<typeof remoteBranch>

export const remotePullList = v.object({
  rows: v.array(remotePull),
  /** Branches ohne Pull Request (remote-control/34). */
  branches: v.optional(v.array(remoteBranch), []),
  /** Je offenem Projekt, wie alt sein Abgleich mit der Plattform ist; ohne `syncedMs` gab es noch keinen. `problem`: warum kein neuerer da ist. `fetchedMs` und `fetchFailed`: dasselbe für den Git-Server. */
  projects: v.array(
    v.object({
      name: v.string(),
      syncedMs: ago,
      problem: v.optional(v.picklist(['busy', ...syncProblems])),
      fetchedMs: ago,
      fetchFailed: v.optional(v.literal(true))
    })
  )
})
export type RemotePullList = v.InferOutput<typeof remotePullList>

const { comments: _comments, ...view } = prView.entries
const remoteComment = v.object({
  author: v.string(),
  body: v.string(),
  cut: v.optional(v.literal(true)),
  place: v.optional(v.string()),
  agoMs: ago
})
const remotePullView = v.object({
  row: remotePull,
  view: v.object({
    ...view,
    comments: v.optional(v.object({ items: v.array(remoteComment), total: v.number() }))
  })
})
export type RemotePullView = v.InferOutput<typeof remotePullView>

/** Ob er auf dich wartet: Der Autopilot fragt, oder seine CI ist rot und niemand arbeitet daran. */
export const pullNeedsYou = ({ handover, ci, worked }: Pick<RemotePull, 'handover' | 'ci' | 'worked'>): boolean =>
  handover === 'question' || (handover === undefined && ci === 'failed' && !worked)

/** Die Kennungen der Pull Requests, die auf dich warten: an denen der Autopilot fragt, und die mit roter CI. */
export const remoteWaiting = v.object({ pulls: v.array(v.string()), red: v.optional(v.array(v.string()), []) })
export type RemoteWaiting = v.InferOutput<typeof remoteWaiting>

/** Die laufenden Sessions eines Pull Requests als Kennungen aus der Liste der Sessions (`RemoteRow`). */
export const remotePullSessions = v.object({
  sessions: v.array(v.string()),
  /** Ob sein Branch auf dem Rechner in einem Worktree liegt; fehlt, wenn sich das gerade nicht lesen lässt. */
  worktree: v.optional(v.boolean()),
  /** Das Projekt (`RemoteProject`), in dem zu ihm eine neue Session beginnen kann, notfalls in einem neuen Worktree, wenn dieses Gerät starten darf. */
  startIn: v.optional(v.string())
})
export type RemotePullSessions = v.InferOutput<typeof remotePullSessions>

/** Dem Autopiloten übergeben, zurücknehmen (remote-control/23) oder ihn nach einer Antwort weiterarbeiten lassen (25). */
export const remoteHandover = v.strictObject({ pull: v.pipe(v.string(), v.uuid()), move: v.picklist(handoverMoves) })
export type RemoteHandover = v.InferOutput<typeof remoteHandover>
/** Ohne `reason` steht es auf GitHub. */
export const remoteHanded = v.object({ reason: v.optional(v.picklist(handoverRefusals)) })
export type RemoteHanded = v.InferOutput<typeof remoteHanded>

/** Mit `reason` ließ sich der Pull Request gerade nicht lesen; seine Zeile aus der Liste gilt weiter. */
export const remotePullAnswer = v.union([remotePullView, v.object({ reason: v.picklist(['busy', 'unavailable']) })])
export type RemotePullAnswer = v.InferOutput<typeof remotePullAnswer>
