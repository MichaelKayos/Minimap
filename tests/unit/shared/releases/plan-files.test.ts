/** Die Release-Dateien dieses Repositorys: gültig, und jeder Eintrag zeigt auf ein Ticket, Feature oder Epic. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import type { Release } from '@src/shared/releases/model'
import { readRelease } from '@src/shared/releases/read'
import { resolveEntries, resolveTickets, type ReleaseBoard } from '@src/shared/releases/scope'
import { featureInfo, readTicket, ticketLocation } from '@src/shared/workflow/markdown'

const root = join(__dirname, '../../../..')
const read = (path: string): string => readFileSync(join(root, path), 'utf8')
const names = (path: string): string[] => readdirSync(join(root, path))
const folders = (path: string): string[] =>
  readdirSync(join(root, path), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)

const Workflow = v.object({ epics: v.array(v.object({ id: v.string() })) })

/** Die Ticket-Kennungen, die ein Release nennt. */
const ticketIds = ({ scope, criteria, shipped, followUps }: Release): string[] => [
  ...scope.flatMap(({ kind, id }) => (kind === 'ticket' ? [id] : [])),
  ...criteria.flatMap((one) => ('ticket' in one ? [one.ticket] : [])),
  ...shipped,
  ...followUps
]

/** Die genannten Tickets eines Bereichs; nur ihre Dateien werden gelesen. */
function ticketsIn(area: string, named: ReadonlySet<string>): ReleaseBoard['tickets'] {
  if (!folders(`.scratch/${area}`).includes('issues')) return []
  return names(`.scratch/${area}/issues`).flatMap((file) => {
    const path = `.scratch/${area}/issues/${file}`
    const location = ticketLocation(path)
    if (!location || !named.has(`${area}/${location.number}`)) return []
    return readTicket(entryPath(path), read(path), '') ?? []
  })
}

/** Das Board, soweit das Release es braucht: alle Features und Epics, nur die genannten Tickets. */
function boardFor(release: Release): ReleaseBoard {
  const areas = folders('.scratch')
  const named = new Set(ticketIds(release))
  return {
    features: areas.map((id) => {
      const spec = names(`.scratch/${id}`).includes('spec.md') ? read(`.scratch/${id}/spec.md`) : undefined
      return { id, ...featureInfo(id, spec) }
    }),
    tickets: areas.flatMap((area) => ticketsIn(area, named)),
    epics: v.parse(Workflow, JSON.parse(read('.minimap/workflow.json'))).epics
  }
}

const files = names('.scratch/releases/plan').filter((file) => file.endsWith('.md'))

describe('Release-Dateien des Repositorys', () => {
  it('enthalten das erste Release 0.1.0', () => {
    expect(files).toContain('0.1.0.md')
  })

  it.each(files)('%s ist gültig, und kein Eintrag ist „nicht gefunden“', (file) => {
    const result = readRelease(file, read(`.scratch/releases/plan/${file}`))
    if (result.state !== 'valid') expect.fail(JSON.stringify(result))
    const { release } = result
    expect(release.scope.length).toBeGreaterThan(0)
    const board = boardFor(release)
    const tickets = ticketIds(release)
    const entries = [...resolveEntries(release.scope, board), ...resolveTickets(tickets, board)]
    expect(entries.filter(({ found }) => !found).map(({ id }) => id)).toEqual([])
  })
})
