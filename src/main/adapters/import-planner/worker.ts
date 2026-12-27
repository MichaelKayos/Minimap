/**
 * Der Worker des Import-Planers (`ports/import-planner.ts`): hält je geöffneter
 * Quelle eine `importSession` und rechnet darauf Übersicht, Vorschau und Plan,
 * außerhalb der Ereignisschleife des Hauptprozesses. `plannerHandler` ist die
 * ganze Logik, ohne Thread; Tests rufen sie direkt.
 */
import { parentPort } from 'node:worker_threads'
import { importSession, type ImportSession } from '../../../shared/workflow/import/session'
import type { ImportSourceFile } from '../../../shared/workflow/import/source'
import { splitPlan, type PlannerAnswer, type PlannerReply, type PlannerRequest } from './protocol'

interface Sources {
  sessions: Map<number, ImportSession>
  /** Dateien je Quelle, die noch in Teilen kommen (`add`). */
  adding: Map<number, ImportSourceFile[]>
}

function answer(
  sources: Sources,
  request: Exclude<PlannerRequest, { op: 'release' | 'add' }>
): PlannerAnswer | undefined {
  if (request.op === 'open') {
    sources.sessions.set(request.source, importSession(sources.adding.get(request.source) ?? []))
    sources.adding.delete(request.source)
    return { op: 'open', value: true }
  }
  const session = sources.sessions.get(request.source)
  if (!session) return undefined
  if (request.op === 'survey') return { op: 'survey', value: session.survey(request.fields) }
  if (request.op === 'preview') return { op: 'preview', value: session.preview(request.args) }
  return { op: 'plan', value: session.plan(request.args) }
}

/** Der Plan mit seinen Tickets in Teilen davor (`splitPlan`). */
function replies(id: number, answered: PlannerAnswer): PlannerReply[] {
  if (answered.op !== 'plan' || 'reason' in answered.value) return [{ id, ...answered }]
  const { parts, rest } = splitPlan(answered.value)
  return [...parts.map((part) => ({ id, ...part })), { id, op: 'plan', value: rest }]
}

/** Beantwortet eine Anfrage; keine Antwort auf `add` und `release`. Eine unbekannte Quelle oder ein Fehler ergibt `failed`. */
export function plannerHandler(): (request: PlannerRequest) => PlannerReply[] {
  const sources: Sources = { sessions: new Map(), adding: new Map() }
  return (request) => {
    if (request.op === 'release') {
      sources.sessions.delete(request.source)
      sources.adding.delete(request.source)
      return []
    }
    if (request.op === 'add') {
      sources.adding.set(request.source, [...(sources.adding.get(request.source) ?? []), ...request.files])
      return []
    }
    try {
      const answered = answer(sources, request)
      return answered ? replies(request.id, answered) : [{ id: request.id, reason: 'failed' }]
    } catch {
      return [{ id: request.id, reason: 'failed' }]
    }
  }
}

const port = parentPort
if (port) {
  const handle = plannerHandler()
  port.on('message', (request: PlannerRequest) => {
    for (const reply of handle(request)) port.postMessage(reply)
  })
}
