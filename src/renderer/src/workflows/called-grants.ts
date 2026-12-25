import type { CalledWorkflow, RunStart } from '../../../shared/contract/workflow-runs'

/** Die ausgewählten Rechte je Datei eines aufgerufenen Workflows (workflows/64). */
export type CalledKeys = Record<string, string[]>

export function complete({ plan, granted }: CalledWorkflow, chosen: CalledKeys) {
  return granted || plan.permissions.every((p) => chosen[plan.file]?.includes(p.key))
}

export function missingCalls(calls: CalledWorkflow[], chosen: CalledKeys) {
  return calls.some((item) => !complete(item, chosen))
}

/** Was der Start mitschickt: nur, was auf diesem Gerät noch nicht freigegeben ist. */
export function grantsOf(calls: CalledWorkflow[], chosen: CalledKeys): NonNullable<RunStart['calls']> {
  return calls.filter((item) => !item.granted).map(({ plan }) => ({ plan, keys: [...(chosen[plan.file] ?? [])] }))
}
