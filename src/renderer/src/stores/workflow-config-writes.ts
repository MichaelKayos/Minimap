/**
 * Die Workflow-Konfiguration schreiben, eins nach dem anderen (workflow-board/61):
 * Bewegungen der Priorität, Epics und „Workflow konfigurieren“ gehen durch dieselbe
 * Schlange. Jeder Schreibvorgang baut seine Konfiguration erst, wenn er dran ist,
 * aus dem Stand nach dem vorigen. Sonst ginge lokal (ohne Stand der Datei) eine
 * Änderung verloren, und mit `.minimap/workflow.json` käme die eigene Änderung als
 * „geändert“ zurück.
 */
import type { WorkflowConfig } from '../../../shared/workflow/model'

/** Baut die nächste Konfiguration aus der geltenden; `reason`: nichts schreiben. */
export type ConfigBuild<R extends string> = (current: WorkflowConfig | undefined) => WorkflowConfig | { reason: R }

/** Nichts geschrieben, aus einem Grund des Bauenden. */
type Refused<R extends string> = { kind: 'refused'; reason: R }

interface Deps<O> {
  config: () => WorkflowConfig | undefined
  /** Schreibt sofort, mit dem Stand der Datei, den der Store gerade kennt; Fehler kommen als Ergebnis. */
  save: (next: WorkflowConfig) => Promise<O>
}

export function configWrites<O>({ config, save }: Deps<O>) {
  let queue: Promise<unknown> = Promise.resolve()

  /** `task` nach allen Schreibvorgängen davor; ein gescheiterter hält die folgenden nicht auf. */
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task)
    queue = result.catch(() => undefined)
    return result
  }

  /**
   * Schreibt, was `build` aus der dann geltenden Konfiguration baut. `settled`
   * läuft mit dem Ergebnis (`undefined`: das Schreiben warf), bevor der nächste
   * Schreibvorgang baut.
   */
  function update(build: (current: WorkflowConfig | undefined) => WorkflowConfig): Promise<O>
  function update<R extends string>(
    build: ConfigBuild<R>,
    settled?: (outcome: O | Refused<R> | undefined) => void
  ): Promise<O | Refused<R>>
  function update<R extends string>(
    build: ConfigBuild<R>,
    settled?: (outcome: O | Refused<R> | undefined) => void
  ): Promise<O | Refused<R>> {
    return serial(async () => {
      let outcome: O | Refused<R> | undefined
      try {
        const next = build(config())
        outcome = 'reason' in next ? { kind: 'refused', reason: next.reason } : await save(next)
        return outcome
      } finally {
        settled?.(outcome)
      }
    })
  }

  return { serial, update }
}
