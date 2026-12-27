/**
 * Nachrichten zwischen Hauptprozess und dem Worker des Import-Planers
 * (`ports/import-planner.ts`). Jede Anfrage trägt eine Nummer, die Antwort
 * dieselbe; `add` und `release` haben keine Antwort. Große Mengen gehen in
 * Teilen (`chunked`): die Dateien als mehrere `add` vor `open`, die Tickets
 * eines Plans als `plan-part` vor der Antwort. `postMessage` serialisiert im
 * sendenden Thread und liest im empfangenden, je Nachricht am Stück; in Teilen
 * steht der Hauptprozess nie lange (Lasttest `import-planner.load.test.ts`).
 */
import type { ImportFields } from '../../../shared/workflow/import/mapping'
import type {
  ImportPlan,
  ImportPlanArgs,
  PlannedImport,
  PlannedTicket
} from '../../../shared/workflow/import/plan-model'
import type { ImportSession } from '../../../shared/workflow/import/session'
import type { ImportSourceFile } from '../../../shared/workflow/import/source'
import type { ImportSurvey } from '../../../shared/workflow/import/survey-model'

export type PlannerRequest =
  | { id: number; op: 'add'; source: number; files: readonly ImportSourceFile[] }
  | { id: number; op: 'open'; source: number }
  | { id: number; op: 'survey'; source: number; fields?: ImportFields | undefined }
  | { id: number; op: 'preview' | 'plan'; source: number; args: ImportPlanArgs }
  | { id: number; op: 'release'; source: number }

/** Die Antwort je Art, mit der Art: So liest der Hauptprozess den Wert ohne Umwandlung. */
export type PlannerAnswer =
  | { op: 'open'; value: true }
  | { op: 'survey'; value: ImportSurvey }
  | { op: 'preview'; value: ReturnType<ImportSession['preview']> }
  | { op: 'plan'; value: PlannedImport }

/** Tickets des Features an Stelle `feature` im Plan, der danach als Antwort kommt. */
export interface PlanPart {
  op: 'plan-part'
  feature: number
  tickets: PlannedTicket[]
}

export type PlannerReply = ({ id: number } & (PlannerAnswer | PlanPart)) | { id: number; reason: 'failed' }

/** So viele Zeichen Text höchstens je Nachricht (rund 10 bis 20 ms Serialisieren). */
const CHUNK_CHARS = 1_000_000

/** Teilt `items` in Folgen, deren Gewicht zusammen `max` nicht übersteigt; ein schwereres steht allein. */
export function chunked<T>(items: readonly T[], weight: (item: T) => number, max = CHUNK_CHARS): T[][] {
  const chunks: T[][] = []
  let current: T[] = []
  let sum = 0
  for (const item of items) {
    const next = weight(item)
    if (current.length && sum + next > max) {
      chunks.push(current)
      current = []
      sum = 0
    }
    current.push(item)
    sum += next
  }
  if (current.length) chunks.push(current)
  return chunks
}

const ticketChars = (ticket: PlannedTicket): number =>
  ticket.body.length + ticket.origin.reduce((sum, { key, value }) => sum + key.length + value.length, 0) + 200

/** Der Plan ohne Tickets und die Tickets in Teilen; `joinPlan` setzt ihn wieder zusammen. */
export function splitPlan(plan: ImportPlan): { parts: PlanPart[]; rest: ImportPlan } {
  const parts = plan.features.flatMap((feature, index) =>
    chunked(feature.tickets, ticketChars).map((tickets): PlanPart => ({ op: 'plan-part', feature: index, tickets }))
  )
  return { parts, rest: { ...plan, features: plan.features.map((feature) => ({ ...feature, tickets: [] })) } }
}

export function joinPlan(rest: ImportPlan, parts: readonly PlanPart[]): ImportPlan {
  const features = rest.features.map((feature) => ({ ...feature, tickets: [...feature.tickets] }))
  for (const { feature, tickets } of parts) features[feature]?.tickets.push(...tickets)
  return { ...rest, features }
}
