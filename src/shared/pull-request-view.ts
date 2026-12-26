/**
 * Was andere Teile von einem Pull Request zu sehen bekommen (remote-control/12): eine Zeile und die Einzelheiten zum
 * Lesen, mit begrenzter Größe und ohne Pfade des Rechners. Die Erweiterung Pull Requests baut beides, die Fernsteuerung
 * reicht es ans Handy.
 */
import * as v from 'valibot'
import { prPlatformSchema } from './pr-platform'
import { handovers } from './pull-request-handover'
import { prStages } from './pull-requests'
import type { PullRequest } from './pull-requests'

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Warum sich der Stand nicht mit GitHub abgleichen ließ. `limited`: Das Kontingent der Abfragen ist verbraucht. */
export const syncProblems = ['offline', 'signed-out', 'limited', 'unsupported', 'unavailable'] as const
export type SyncProblem = (typeof syncProblems)[number]

export const prGlance = v.object({
  id: v.string(),
  /** Fehlt, solange der PR nur auf dem Rechner liegt. */
  number: v.exactOptional(count),
  /** Wo er liegt; bestimmt, wie die Nummer aussieht. Ältere Fassungen schicken es nicht. */
  platform: v.exactOptional(prPlatformSchema.entries.kind),
  title: v.string(),
  stage: v.nullable(v.picklist(prStages)),
  draft: v.boolean(),
  review: v.boolean(),
  blocked: v.boolean(),
  /** Worauf er wartet, etwa `#12`. Leer, wenn nur das Label ihn als blockiert nennt. */
  blockers: v.array(v.string()),
  ci: v.exactOptional(v.picklist(['failed', 'pending', 'passed'])),
  /** Tickets in der Prüfspalte oder geschlossen, von allen. Fehlt ohne Tickets. */
  progress: v.exactOptional(v.object({ built: count, total: count })),
  /** Wie weit der Autopilot mit ihm ist, wenn er ihm übergeben wurde. */
  handover: v.exactOptional(v.picklist(handovers)),
  /** Was der Autopilot wissen will, wie es im Ticket steht; fehlt, wenn dort nichts steht. */
  question: v.exactOptional(v.string()),
  /** Er lässt sich dem Autopiloten übergeben (`mayHandOver`). */
  ready: v.exactOptional(v.literal(true)),
  updatedAt: v.exactOptional(v.number())
})
export type PrGlance = v.InferOutput<typeof prGlance>

/** Ein Branch ohne Pull Request (remote-control/34): sein letzter Commit und sein Abstand zu main. */
export const branchGlance = v.object({ name: v.string(), updatedAt: v.number(), ahead: count, behind: count })
export type BranchGlance = v.InferOutput<typeof branchGlance>

const checkStates = ['passed', 'failed', 'running', 'skipped', 'cancelled', 'unknown'] as const
export type PrCheckState = (typeof checkStates)[number]

/** Warum Angaben fehlen; `differs`: Auf der Plattform steht ein anderer Stand als auf dem Rechner. */
const problems = [
  'offline',
  'signed-out',
  'unavailable',
  'stale',
  'differs',
  'missing',
  'conflict',
  'busy',
  'unsupported'
] as const
export type PrViewProblem = (typeof problems)[number]

/** `none`: kein Diff (Bild, bei der Plattform zu groß). `cut`: gekürzt. `large`: weggelassen, weil es insgesamt zu viel ist. */
const prFileView = v.object({
  path: v.string(),
  added: count,
  removed: count,
  patch: v.string(),
  gap: v.exactOptional(v.picklist(['none', 'cut', 'large']))
})
export type PrFileView = v.InferOutput<typeof prFileView>

const comment = v.object({
  author: v.string(),
  body: v.string(),
  cut: v.exactOptional(v.literal(true)),
  at: v.exactOptional(v.number()),
  place: v.exactOptional(v.string())
})

export const prView = v.object({
  description: v.string(),
  descriptionCut: v.exactOptional(v.literal(true)),
  author: v.string(),
  assignees: v.array(v.string()),
  branch: v.nullable(v.string()),
  base: v.nullable(v.string()),
  /** `state`: der Titel der Spalte; fehlt, wenn sich das Ticket auf dem Rechner nicht lesen lässt. */
  tickets: v.object({
    items: v.array(v.object({ name: v.string(), state: v.exactOptional(v.string()) })),
    total: count
  }),
  problem: v.exactOptional(v.picklist(problems)),
  /** `more`: Es sind mindestens so viele. */
  commits: v.exactOptional(v.object({ count, more: v.boolean() })),
  /** Fehlt, wenn sich kein Diff lesen ließ. `total`, `added` und `removed` zählen auch, was in `items` fehlt. */
  files: v.exactOptional(v.object({ items: v.array(prFileView), total: count, added: count, removed: count })),
  /** Fehlt ohne Stand der Plattform, ebenso `comments`. */
  checks: v.exactOptional(
    v.array(v.object({ name: v.string(), state: v.picklist(checkStates), ms: v.exactOptional(count) }))
  ),
  /** Die jüngsten; `total` zählt alle. */
  comments: v.exactOptional(v.object({ items: v.array(comment), total: count }))
})
export type PrView = v.InferOutput<typeof prView>

type Ownable = Pick<PullRequest, 'assignees' | 'platform' | 'stage' | 'blockers'>

export const isMine = (pr: Ownable, login: string | null): boolean =>
  login !== null && (pr.assignees.includes(login) || (pr.platform?.own ?? pr.platform?.author === login))
export const isInReview = (pr: Ownable): boolean =>
  pr.stage === 'in-review' || !!pr.platform?.labels.includes('ready-for-feedback')
export const isBlocked = (pr: Ownable): boolean => pr.blockers.length > 0 || !!pr.platform?.labels.includes('blocked')
