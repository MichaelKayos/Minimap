/** Was zum Backlog eines Teams gehört (azure-devops/14), nach den Regeln aus Azure DevOps für Bereich und Iteration. */
import { describe, expect, it } from 'vitest'
import { inTeam } from '@src/renderer/src/azure-devops/team-scope'
import type { TeamScope } from '@src/shared/azure-devops/teams'

const at = (area?: string, iteration?: string) => ({
  id: 1,
  edited: false,
  ...(area !== undefined && { area }),
  ...(iteration !== undefined && { iteration })
})
const team = (areas: [string, boolean][], iteration = ''): TeamScope => ({
  areas: areas.map(([path, children]) => ({ path, children })),
  iteration
})

describe('Backlog eines Teams', () => {
  it.each([
    [String.raw`Nord\Portal`, true, true],
    [String.raw`nord\PORTAL`, true, true],
    [String.raw`Nord\Portal\Suche`, true, false],
    [String.raw`Nord\Portalseite`, false, false],
    ['Nord', false, false]
  ])('Bereich %s: mit Unterbereichen %s, ohne %s', (area, withChildren, without) => {
    expect(inTeam(team([[String.raw`Nord\Portal`, true]]))(at(area, 'Nord'))).toBe(withChildren)
    expect(inTeam(team([[String.raw`Nord\Portal`, false]]))(at(area, 'Nord'))).toBe(without)
  })

  it.each([
    ['', 'Nord', true],
    ['', String.raw`Nord\Sprint 1`, true],
    ['Sprint 1', String.raw`Nord\sprint 1\Woche 2`, true],
    ['Sprint 1', String.raw`Nord\Sprint 10`, false],
    ['Sprint 1', 'Nord', false]
  ])('Backlog-Iteration „%s“, Work Item in %s: %s', (top, iteration, expected) => {
    expect(inTeam(team([['Nord', true]], top))(at('Nord', iteration))).toBe(expected)
  })

  it('einer von mehreren Bereichen genügt; ohne Bereich oder Iteration gehört es zu keinem', () => {
    const both = inTeam(
      team([
        [String.raw`Nord\A`, false],
        [String.raw`Nord\B`, false]
      ])
    )
    expect(both(at(String.raw`Nord\B`, 'Nord'))).toBe(true)
    expect(both(at(undefined, 'Nord'))).toBe(false)
    expect(both(at(String.raw`Nord\B`))).toBe(false)
    expect(inTeam(team([]))(at('Nord', 'Nord'))).toBe(false)
  })
})
