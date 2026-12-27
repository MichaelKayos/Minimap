/**
 * Der Import-Planer im selben Prozess (Port `ImportPlanner`, workflow-board/60):
 * rechnet mit `importSession` ohne Worker. Dieselben Fälle wie der Adapter in
 * `tests/import-planner/conformance.ts`. Was zum Worker ginge, geht wie dort
 * durch `structuredClone`: Eine Funktion in den Argumenten scheitert auch hier. `released` zählt freigegebene Quellen,
 * `opened` die noch offenen; `fail()` lässt jede weitere Anfrage scheitern.
 */
import type { ImportPlanner, PlannerSource } from '@src/main/ports/import-planner'
import { importSession } from '@src/shared/workflow/import/session'

export interface MemoryImportPlanner extends ImportPlanner {
  readonly opened: number
  readonly released: number
  fail(): void
}

export function memoryImportPlanner(): MemoryImportPlanner {
  let opened = 0
  let released = 0
  let broken = false
  const failed = { reason: 'failed' } as const
  return {
    get opened() {
      return opened
    },
    get released() {
      return released
    },
    fail: () => void (broken = true),
    async open(files) {
      if (broken) return failed
      const session = importSession(structuredClone(files))
      let open = true
      opened++
      const live = () => open && !broken
      const source: PlannerSource = {
        survey: async (fields) => (live() ? session.survey(structuredClone(fields)) : failed),
        preview: async (args) => (live() ? session.preview(structuredClone(args)) : failed),
        plan: async (args) => (live() ? session.plan(structuredClone(args)) : failed),
        release() {
          if (!open) return
          open = false
          opened--
          released++
        }
      }
      return source
    }
  }
}
