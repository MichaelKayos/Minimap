/**
 * Pull Requests auf dem Handy (remote-control/12): was der Rechner schickt und die Handyseite mit diesen Schemas liest.
 * Zeiten sind Dauern statt Zeitpunkte, denn die Uhr des Handys kann anders gehen.
 */
import * as v from 'valibot'
import { prGlance, prView } from '../pull-request-view'

const ago = v.optional(v.pipe(v.number(), v.minValue(0)))
const { updatedAt: _updatedAt, ...glance } = prGlance.entries

const remotePull = v.object({
  ...glance,
  /** Name des offenen Projekts. */
  project: v.string(),
  /** So lange liegt seine letzte bekannte Änderung zurück, in Millisekunden. */
  quietMs: ago
})
export type RemotePull = v.InferOutput<typeof remotePull>

export const remotePullList = v.object({
  rows: v.array(remotePull),
  /** Je offenem Projekt, wie alt sein Abgleich mit der Plattform ist; ohne `syncedMs` gab es noch keinen. */
  projects: v.array(
    v.object({ name: v.string(), syncedMs: ago, problem: v.optional(v.picklist(['busy', 'unavailable'])) })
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

/** Die laufenden Sessions eines Pull Requests als Kennungen aus der Liste der Sessions (`RemoteRow`). */
export const remotePullSessions = v.object({
  sessions: v.array(v.string()),
  /** Ob sein Branch auf dem Rechner in einem Worktree liegt; fehlt, wenn sich das gerade nicht lesen lässt. */
  worktree: v.optional(v.boolean()),
  /** Das Projekt (`RemoteProject`), in dem dort eine neue Session beginnen kann, wenn dieses Gerät starten darf. */
  startIn: v.optional(v.string())
})
export type RemotePullSessions = v.InferOutput<typeof remotePullSessions>

/** Mit `reason` ließ sich der Pull Request gerade nicht lesen; seine Zeile aus der Liste gilt weiter. */
export const remotePullAnswer = v.union([remotePullView, v.object({ reason: v.picklist(['busy', 'unavailable']) })])
export type RemotePullAnswer = v.InferOutput<typeof remotePullAnswer>
