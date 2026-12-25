/**
 * Die Teams des Projekts (azure-devops/14): Ein Abruf liest sie neben den Work Items und merkt sie sich je Ordner auf
 * diesem Rechner, dazu die Wahl des Nutzers. Was dabei nicht geht, lässt den Abruf nicht scheitern.
 */
import * as v from 'valibot'
import { azureConnectionSchema, sameConnection, type AzureConnection } from '../../shared/azure-devops/connection'
import {
  azureTeamSchema,
  TEAM_LIMIT,
  teamIdSchema,
  teamsReasons,
  type AzureTeam,
  type TeamsReason,
  type TeamsState
} from '../../shared/azure-devops/teams'
import type { AzureDevOps } from '../ports/azure-devops'
import type { FolderRecords } from './folder-records'
import { oneLine } from './outside-text'

interface Reading {
  azure: AzureDevOps
  connection: AzureConnection
  signal: AbortSignal
  /** Ob die Verbindung noch bestätigt ist: Sonst geht kein weiterer Aufruf an den Dienst. */
  allowed(): Promise<boolean>
}
export type TeamsRead = { value: AzureTeam[] } | { reason: TeamsReason }

/** `undefined`: Die Verbindung gilt nicht mehr. */
export async function readTeams({ azure, connection, signal, allowed }: Reading): Promise<TeamsRead | undefined> {
  if (!(await allowed())) return undefined
  const list = await azure.teams(connection, TEAM_LIMIT + 1, signal)
  if ('reason' in list) return list
  if (list.value.length > TEAM_LIMIT) return { reason: 'too-many-teams' }
  const teams: AzureTeam[] = []
  // Eins nach dem anderen: Daneben liest derselbe Abruf die Work Items.
  for (const { id, name } of list.value) {
    if (!(await allowed())) return undefined
    const read = await azure.teamScope(connection, id, signal)
    if (signal.aborted) return { reason: 'cancelled' }
    const scope = 'value' in read && read.value
    teams.push({
      id,
      name: oneLine(name),
      // In den Dateien stehen Pfade in einer Zeile.
      ...(scope && {
        scope: {
          areas: scope.areas.map(({ path, children }) => ({ path: oneLine(path), children })),
          iteration: oneLine(scope.iteration)
        }
      })
    })
  }
  return { value: teams.sort((one, other) => one.name.localeCompare(other.name, 'de')) }
}

const listSchema = v.object({
  connection: azureConnectionSchema,
  teams: v.array(azureTeamSchema),
  reason: v.optional(v.picklist(teamsReasons))
})
const choiceSchema = v.object({ connection: azureConnectionSchema, id: teamIdSchema })

export type TeamRecords = ReturnType<typeof createTeamRecords>

export function createTeamRecords(records: FolderRecords) {
  async function of(root: string, connection: AzureConnection): Promise<TeamsState> {
    const [stored, choice] = await Promise.all([records.of('teams', root), records.of('team', root)])
    const list = v.safeParse(listSchema, stored)
    const chosen = v.safeParse(choiceSchema, choice)
    const known = list.success && sameConnection(connection, list.output.connection) ? list.output : undefined
    return {
      teams: known?.teams ?? [],
      ...(known?.reason && { reason: known.reason }),
      ...(chosen.success && sameConnection(connection, chosen.output.connection) && { chosen: chosen.output.id })
    }
  }

  return {
    of,
    /** Nach einem Fehler bleibt der Stand davor, mit dem Grund. */
    async save(root: string, connection: AzureConnection, read: TeamsRead): Promise<void> {
      const next = 'value' in read ? { teams: read.value } : { teams: (await of(root, connection)).teams, ...read }
      await records.set('teams', root, { connection, ...next })
    },
    /** Ohne `id` wieder alle Teams. */
    async choose(root: string, connection: AzureConnection, id: string | undefined): Promise<void> {
      await records.set('team', root, id === undefined ? undefined : { connection, id })
    }
  }
}
