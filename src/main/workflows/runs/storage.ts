import { hasCredentials } from '../../../shared/util/credentials'
import { caller, inheritedEnd, interruptChildren } from './family'
import * as v from 'valibot'
import { isRecord } from '../../../shared/util/as-object'
import type { AbsolutePath } from '../../../shared/brands'
import type { EngineCommand, EngineReason } from '../../../shared/workflows/engine'
import { restartedFrom, workflowRunSchema, type WorkflowRun } from '../../../shared/workflows/journal'
import { APP_FILES, type AppData } from '../../ports/app-data'

const journal = v.strictObject({ runs: v.array(v.strictObject({ environment: v.string(), run: workflowRunSchema })) })
const file = APP_FILES.workflowRuns
export type Problem = {
  reason: EngineReason | 'conflict' | 'duplicate' | 'missing' | 'exists' | 'unavailable' | 'corrupt' | 'sensitive'
}
export type Change = { run: WorkflowRun; commands: EngineCommand[]; interrupted?: string[] } | Problem
export type ContainsSecret = (text: string) => boolean

// Benannte Referenzen bleiben im Modell. Aufgelöste Werte dürfen nie in eine Datei.
// Die lokale Geheimnisverwaltung erkennt ihre Werte auch in freien Texten.
const privateField =
  /(^|[.\-_])(authorization|password|passwd|secret|credentials?|(?:api|private)[_-]?key|(?:access|refresh|auth|bearer)?[_-]?token|cookie)$/i
export function sensitive(input: unknown, containsSecret: ContainsSecret): boolean {
  if (typeof input === 'string') return hasCredentials(input) || containsSecret(input)
  if (Array.isArray(input)) return input.some((value) => sensitive(value, containsSecret))
  if (!isRecord(input)) return false
  const label = input['name'] ?? input['key']
  if (typeof label === 'string' && privateField.test(label) && ('value' in input || 'default' in input)) return true
  return Object.entries(input).some(
    ([key, value]) => privateField.test(key) || containsSecret(key) || sensitive(value, containsSecret)
  )
}

function decode(value: unknown) {
  const read = v.safeParse(journal, value === undefined ? { runs: [] } : value)
  if (!read.success) return undefined
  const keys = read.output.runs.map(({ environment, run }) => JSON.stringify([environment, run.runId]))
  return keys.length === new Set(keys).size ? read.output.runs : undefined
}

function allowed(run: WorkflowRun, all: WorkflowRun[]) {
  const point = run.checkpoints.at(-1)
  if (!point) return false
  if (['stopped', 'cancelled'].includes(point.state.status)) return true
  return !caller(run) || !inheritedEnd(run, all)
}

export function createRunStorage(data: AppData, environment: AbsolutePath, containsSecret: ContainsSecret) {
  function list(): { runs: WorkflowRun[] } | Problem {
    const read = data.readChecked(file)
    if (!read.ok) return { reason: 'unavailable' }
    const entries = decode(read.value)
    if (!entries) return { reason: 'corrupt' }
    const runs = entries.filter((item) => item.environment === environment).map((item) => item.run)
    if (sensitive(runs, containsSecret)) return { reason: 'sensitive' }
    return { runs }
  }
  function get(runId: string): { run: WorkflowRun } | Problem {
    const result = list()
    if ('reason' in result) return result
    const run = result.runs.find((r) => r.runId === runId)
    return run ? { run } : { reason: 'missing' }
  }

  // AppData.update liest und ersetzt in einem Zug. Erst nach erfolgreichem Ersetzen
  // erhält der Aufrufer die freizugebenden Aufträge. Ein neuerer Stand gewinnt immer.
  function commit(change: Change, expected: number): Change {
    if ('reason' in change) return change
    let result: Change = { reason: 'unavailable' }
    try {
      if (sensitive(change.run, containsSecret)) return { reason: 'sensitive' }
      const parsed = v.safeParse(workflowRunSchema, change.run)
      if (!parsed.success) return { reason: 'invalidState' }
      const run = parsed.output
      if (!data.readChecked(file).ok) return result
      data.update(file, (current) => {
        const entries = decode(current)
        if (!entries) {
          result = { reason: 'corrupt' }
          return undefined
        }
        const index = entries.findIndex((item) => item.environment === environment && item.run.runId === run.runId)
        const prior = entries[index]?.run.checkpoints.length ?? 0
        if (prior !== expected) {
          result = { reason: expected === 0 ? 'exists' : 'conflict' }
          return undefined
        }
        const local = entries.filter((item) => item.environment === environment).map((item) => item.run)
        // Der alte Prüfpunkt bleibt unverändert. Nur der neue Lauf belegt, dass
        // der Auftrag schon angenommen wurde, auch nach einem App-Neustart.
        const source = run.source
        if (expected === 0 && source?.kind === 'restart' && local.some((item) => restartedFrom(item, source))) {
          result = { reason: 'duplicate' }
          return undefined
        }
        if (!allowed(run, local)) {
          result = { reason: 'invalidTransition' }
          return undefined
        }
        const interrupted = interruptChildren(run, local)
        if (!interrupted) {
          result = { reason: 'invalidState' }
          return undefined
        }
        const entry = { environment, run }
        if (index < 0) entries.push(entry)
        else entries[index] = entry
        result = { run, commands: change.commands, ...(interrupted.length ? { interrupted } : {}) }
        return { runs: entries }
      })
      return result
    } catch {
      return { reason: 'unavailable' }
    }
  }
  return { list, get, commit }
}
