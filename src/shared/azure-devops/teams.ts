/**
 * Die Teams eines Projekts und welche Work Items zu ihrem Backlog gehören (azure-devops/14). Der Abruf liest sie mit; auf
 * diesem Rechner gemerkt schaltet die Seite damit ohne `az` zwischen den Backlogs um.
 */
import * as v from 'valibot'
import { azureReasons } from './reasons'

/** Höchstens so viele Teams liest ein Abruf: Jedes kostet zwei Aufrufe (Entscheidung 40 im Plan). */
export const TEAM_LIMIT = 50

/** Die Kennung eines Teams beim Dienst; nur sie geht an `az`, nie der Name. */
export const teamIdSchema = v.pipe(v.string(), v.uuid())

/** Was zum Backlog eines Teams gehört: Bereich und Iteration müssen beide passen. */
const teamScopeSchema = v.object({
  /** Volle Pfade, etwa `Projekt\Portal`; `children` schließt Unterbereiche ein. */
  areas: v.array(v.object({ path: v.string(), children: v.boolean() })),
  /** Die Backlog-Iteration ohne das Projekt davor, mit allem darunter; leer ist das ganze Projekt. */
  iteration: v.string()
})
export type TeamScope = v.InferOutput<typeof teamScopeSchema>

export const azureTeamSchema = v.object({
  id: teamIdSchema,
  name: v.string(),
  /** Fehlt, wenn sich das Backlog des Teams nicht lesen ließ oder es nicht nach Bereichen getrennt ist. */
  scope: v.optional(teamScopeSchema)
})
export type AzureTeam = v.InferOutput<typeof azureTeamSchema>

/** Warum die Teams nicht gelesen sind: die Gründe des Dienstes und `too-many-teams` über `TEAM_LIMIT`. */
export const teamsReasons = [...azureReasons, 'too-many-teams'] as const
export type TeamsReason = (typeof teamsReasons)[number]

export const teamsStateSchema = v.object({
  teams: v.array(azureTeamSchema),
  /** Der letzte Abruf hat sie nicht gelesen; `teams` ist dann der Stand davor. */
  reason: v.optional(v.picklist(teamsReasons)),
  /** Das gewählte Team, auch wenn es das nicht mehr gibt; fehlt bei „Alle“. */
  chosen: v.optional(teamIdSchema)
})
export type TeamsState = v.InferOutput<typeof teamsStateSchema>
