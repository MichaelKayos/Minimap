/** Was die Auslöser einer Umgebung von der Fastlane des Rechners brauchen (workflows/88); umgesetzt in `../fastlane`. */
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { Deferred } from './deferred'
import type { Activation } from './storage'

/**
 * Ob ein Wartendes jetzt darf. `first`: Es gehört zur Fastlane. `later`: Erst ist die Fastlane dran, oder an demselben Pull Request arbeitet eine andere Umgebung. `done`: Dort hat ihn derselbe
 * Autopilot schon übernommen.
 */
export type Turn = 'first' | 'later' | 'free' | 'done'

export interface LaneSource {
  /** Der Platz dieser Umgebung; ohne ihn gibt es keine Fastlane. */
  lane?:
    | {
        turnOf(row: Activation, item: Deferred): Turn
        /** Die Läufe an etwas anderem: Sie halten für die Fastlane an und belegen ihr keinen Platz. */
        beside(row: Activation, item: Deferred): string[]
        /** Ob es an einer Fastlane arbeiten will: am Pull Request oder an einem Feature, zu dem er oder der Auslöser gehört. */
        leads(row: Pick<Activation, 'trigger'>, item: Deferred): boolean
        /** Ob gerade nur an der Fastlane etwas startet. */
        holds(): boolean
        /** Ein Lauf steht im Journal: Ab jetzt zählt er, und die übrigen halten an, ohne auf den Takt zu warten. */
        started(run: WorkflowRun): void
      }
    | undefined
}
