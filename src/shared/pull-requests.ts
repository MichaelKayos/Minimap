import * as v from 'valibot'
import type { Refused } from './file-problem'
import { prDependencySchema } from './pr-dependencies'
import { platformCheckSchema, prCheckSchema } from './pr-checks'
import { prPlatformSchema, reviewSignals } from './pr-platform'
import { prSourceReasons } from './pr-source'
import { prDiscussionSchema, prRemoteSchema, writesRemote } from './pr-remote'

export const prStages = ['ideation', 'design', 'refinement', 'in-development', 'in-review'] as const

export const prReasons = [
  'unavailable',
  'conflict',
  'missing',
  'invalid',
  'busy',
  'offline',
  'signed-out',
  'rate-limit',
  'dirty',
  'blocked',
  /** Die Git-Konfiguration des Projekts startet beim Auschecken Programme oder verlegt den Ordner. */
  'unsafe-config',
  'unapproved',
  'stale',
  'forbidden',
  'unsupported',
  ...prSourceReasons,
  'switched-off',
  'too-long',
  'title-too-long',
  'maybe-written',
  'merge-pending',
  'no-diff'
] as const
export type PrReason = (typeof prReasons)[number]
export type PrResult<T> = { value: T } | Refused<PrReason>

const evidence = {
  base: v.exactOptional(v.string()),
  excerpt: v.exactOptional(v.pipe(v.string(), v.maxLength(4000))),
  verdict: v.exactOptional(v.picklist(['accept', 'question', 'correction', 'followUp', 'skip']))
}
const noteSchema = v.object({
  ...evidence,
  text: v.string(),
  head: v.string(),
  createdAt: v.number(),
  resolved: v.boolean(),
  replies: v.exactOptional(v.array(v.object({ text: v.string(), at: v.number() })))
})

const optionalText = v.nullable(v.string())
export const pullRequestSchema = v.object({
  id: v.string(),
  title: v.string(),
  description: v.string(),
  stage: v.nullable(v.picklist(prStages)),
  assignees: v.optional(v.array(v.string()), []),
  branch: optionalText,
  base: optionalText,
  worktree: optionalText,
  contextId: optionalText,
  platform: v.nullable(prPlatformSchema),
  merged: v.boolean(),
  closed: v.boolean(),
  /** Zeit des Merges laut Plattform (ISO 8601); bisher nennt sie nur Azure DevOps. */
  mergedAt: v.exactOptional(v.string()),
  blockers: v.array(v.string()),
  tickets: v.array(v.string()),
  scheduledTickets: v.exactOptional(v.array(v.string())),
  favorite: v.boolean(),
  notes: v.array(noteSchema),
  sessions: v.exactOptional(v.array(v.string())),
  contributors: v.exactOptional(v.array(v.string())),
  approval: optionalText,
  approvedAt: v.exactOptional(v.nullable(v.number())),
  assignments: v.exactOptional(v.array(v.object({ from: optionalText, to: optionalText, at: v.number() }))),
  /** Sein Datensatz liegt in einer Arbeitskopie und lässt sich dort ändern. */
  local: v.boolean(),
  /** Der Commit seines Branches, wenn er hier in keiner Arbeitskopie liegt oder die zurückliegt (ADR 0061). */
  commit: v.exactOptional(v.string()),
  /** Letzte bekannte Änderung (ms seit 1970), aus dem Datensatz oder von der Plattform. */
  updatedAt: v.exactOptional(v.number())
})
export type PullRequest = v.InferOutput<typeof pullRequestSchema>
export const personalTargetSchema = v.object({
  pr: pullRequestSchema,
  username: v.string(),
  sync: v.picklist(['current', 'advanced', 'ahead', 'diverged', 'dirty', 'busy'])
})
/** Was die Labels der Plattform sagen, und was ein PR von dort erst durch einen lokalen Datensatz bekommt. */
export function fromPlatform(labels: readonly string[]) {
  return {
    stage: prStages.find((stage) => labels.includes('stage:' + stage)) ?? null,
    blockers: labels.includes('blocked') ? ['blocked'] : [],
    contextId: null,
    worktree: null,
    tickets: [],
    favorite: false,
    notes: [],
    approval: null,
    local: false
  } satisfies Partial<PullRequest>
}
export type PersonalTarget = v.InferOutput<typeof personalTargetSchema>
export const prSnapshotSchema = v.object({
  items: v.array(pullRequestSchema),
  favoriteOrder: v.exactOptional(v.array(v.string())),
  revision: v.number(),
  syncedAt: v.nullable(v.number()),
  invalid: v.number(),
  /** Die Plattform, zu der `origin` gehört; fehlt sie, gibt es keine oder sie ist nicht ermittelt. */
  platform: v.exactOptional(prPlatformSchema.entries.kind),
  login: optionalText
})
export type PrSnapshot = v.InferOutput<typeof prSnapshotSchema>
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
/** Eine Datei aus GitHub in der Folge von `diff`: dort erst ihr Pfad, dann `lines` Zeilen Patch. */
const prFileSchema = v.object({
  path: v.string(),
  added: count,
  removed: count,
  lines: count,
  /** Der Patch ist da und passt zu den Zeilenzahlen; sonst ist es ein Bild oder die Plattform hat ihn gekürzt. */
  complete: v.boolean()
})
export type PrFile = v.InferOutput<typeof prFileSchema>
/** `result`: Ergebnis oder Zustand im Wort von GitHub; `ms` nur bei bekanntem Beginn und Ende. */
const prRunSchema = v.object({ name: v.string(), result: v.string(), ms: v.exactOptional(count) })
export type PrRun = v.InferOutput<typeof prRunSchema>
/** Ein Kommentar der Plattform; `place` ist `Datei:Zeile` bei einem Kommentar am Code. */
export const prMessageSchema = v.object({
  author: v.string(),
  body: v.string(),
  at: v.exactOptional(v.number()),
  place: v.exactOptional(v.string())
})
export type PrMessage = v.InferOutput<typeof prMessageSchema>
const remoteProblems = v.picklist(['offline', 'unavailable', 'stale', 'differs', 'switched-off', ...prSourceReasons])
export const prInspectionSchema = v.object({
  head: v.string(),
  base: v.string(),
  diff: v.string(),
  /** Commits fehlen lokal, und die Plattform liefert keinen Diff. Ohne Diff gibt es keine Freigabe. */
  diffMissing: v.exactOptional(v.literal(true)),
  /** Nur der Vergleich aus lokalen Commits; die Angaben der Plattform fehlen noch. */
  onlyLocal: v.exactOptional(v.literal(true)),
  /** Die volle Beschreibung bei der Plattform, wenn die Liste sie kürzt. */
  description: v.exactOptional(v.string()),
  dirty: v.boolean(),
  integrated: v.exactOptional(v.boolean()),
  login: v.exactOptional(v.string()),
  /** Die Kennung des Kontos, wo `login` nur ein Anzeigename ist; der Schreibvorgang nennt sie mit. */
  account: v.exactOptional(v.string()),
  /** Fehlt, wenn die Checks nicht oder nicht vollständig zu lesen waren. */
  checksPassed: v.exactOptional(v.boolean()),
  commits: v.array(v.string()),
  checks: v.array(platformCheckSchema),
  workflows: v.exactOptional(v.array(prCheckSchema)),
  discussion: v.exactOptional(prDiscussionSchema),
  comments: v.array(v.string()),
  /** Was die Liste nicht wusste, etwa offene Threads; gilt danach auch dort. */
  signals: v.exactOptional(reviewSignals),
  repository: v.exactOptional(v.string()),
  /** `diff` zeigt nicht alles, was die Plattform nennt. Auf diesem Stand gibt es keine Freigabe. */
  incomplete: v.exactOptional(v.literal(true)),
  files: v.exactOptional(v.array(prFileSchema)),
  runs: v.exactOptional(v.array(prRunSchema)),
  messages: v.exactOptional(v.array(prMessageSchema)),
  /** Warum nur der lokale Vergleich da ist; `differs`: Auf der Plattform steht ein anderer Stand. */
  remoteProblem: v.exactOptional(remoteProblems)
})
export type PrInspection = v.InferOutput<typeof prInspectionSchema>
/** Fehlt die Plattform oder weicht sie ab, bleibt der lokale Vergleich sichtbar und nennt den Grund. */
export function onlyLocal(problem: PrReason | 'differs', local?: PrInspection): PrResult<PrInspection> {
  if (local && problem !== 'cancelled')
    return { value: { ...local, remoteProblem: v.is(remoteProblems, problem) ? problem : 'unavailable' } }
  return { reason: problem === 'differs' ? 'stale' : problem }
}

const short = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
const text = v.pipe(v.string(), v.maxLength(100000))
const tickets = v.pipe(v.array(short), v.maxLength(2000))
const fields = {
  title: short,
  description: text,
  tickets,
  copyPackageTickets: v.exactOptional(v.pipe(v.array(short), v.maxLength(100)))
}
export const prCreateSchema = v.object({
  contextId: short,
  ...fields,
  base: short,
  branch: short,
  reuse: v.exactOptional(v.boolean())
})
export type PrCreate = v.InferOutput<typeof prCreateSchema>
export const prActionSchema = v.union([
  v.object({ kind: v.literal('schedule'), id: short, tickets }),
  v.object({ kind: v.literal('dependencies'), id: short, request: prDependencySchema }),
  v.object({ kind: v.literal('remote'), id: short, request: prRemoteSchema }),
  v.object({ kind: v.literal('favorite-order'), ids: v.pipe(v.array(short), v.maxLength(50000)) }),
  v.object({ kind: v.literal('rank'), ids: v.pipe(v.array(short), v.maxLength(50000)) }),
  v.object({ kind: v.literal('favorite'), id: short }),
  v.object({ kind: v.literal('link-session'), id: short, session: short }),
  v.object({
    ...evidence,
    kind: v.literal('note'),
    id: short,
    head: v.string(),
    text: v.pipe(text, v.nonEmpty()),
    resolved: v.exactOptional(v.boolean())
  }),
  v.object({
    kind: v.literal('reply'),
    id: short,
    index: v.pipe(v.number(), v.integer(), v.minValue(0)),
    text: v.pipe(text, v.nonEmpty())
  }),
  v.object({ kind: v.literal('resolve'), id: short, index: v.pipe(v.number(), v.integer(), v.minValue(0)) }),
  v.object({ kind: v.literal('integrated'), id: short, head: short, base: short }),
  v.object({ kind: v.literal('approve'), id: short, head: short, base: short }),
  /** Das Label der Fastlane auf GitHub (workflows/87). */
  v.object({ kind: v.literal('fastlane'), id: short, on: v.boolean() }),
  v.object({ kind: v.literal('stage'), id: short, stage: v.picklist(prStages) }),
  v.object({
    kind: v.picklist(['push', 'publish', 'merge']),
    id: short,
    head: short,
    base: short,
    repository: v.exactOptional(short),
    login: v.exactOptional(short),
    account: v.exactOptional(short),
    strategy: v.exactOptional(v.picklist(['squash', 'merge']))
  }),
  v.object({ kind: v.literal('assign'), id: short, contextId: v.nullable(short) }),
  v.object({ kind: v.literal('edit'), id: short, ...fields })
])
export type PrAction = v.InferOutput<typeof prActionSchema>

/**
 * Ob ein zweiter Versuch zuerst nachsieht, was schon ankam: nur, wo die Aktion die Kennung des Kontos nennt (Azure
 * DevOps, ADR 0058). Nur dann darf nach einem Schreiben `maybe-written` stehen, denn dessen Text verspricht es.
 */
export function checksBeforeResend(action: PrAction): boolean {
  if (action.kind === 'remote') return writesRemote(action.request) && 'account' in action.request
  return (action.kind === 'publish' || action.kind === 'merge') && action.account !== undefined
}
