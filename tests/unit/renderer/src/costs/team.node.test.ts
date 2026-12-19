/**
 * „Nur ich“ oder „Team“ (kosten/09): Im Team kommen die fremden Sessions mit Zuordnung und Namen über alle dazu,
 * jede Session einmal; ohne Momentaufnahmen anderer bleibt der Stoff, wie er ist. Dazu das ruhige Wort nach dem
 * Speichern, deutsch und englisch.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import { costContext, totalOf } from '@src/renderer/src/costs/cost-totals'
import { shownData, teamMachines, teamNoticeText } from '@src/renderer/src/costs/team'
import { folderData, teamFolderData } from '@tests/fakes/cost-folder'
import { sid } from '@tests/fakes/session-id'

afterEach(() => setLanguage('de'))

describe('Stoff im Team (kosten/09)', () => {
  it('zeigt im Team die fremden Sessions mit, jede einmal, nur ich ohne sie', () => {
    const data = teamFolderData()
    const team = shownData(data, 'team')!
    expect(team.sessions.map(({ sessionId }) => sessionId)).toEqual(['a', 'b', 'c', 'd', 't'].map(sid))
    expect(team.assignment.tickets['kosten/06.md']?.sessions).toEqual([sid('a'), sid('b'), sid('t')])
    expect(team).not.toHaveProperty('team')
    expect(shownData(data, 'me')).toBe(data)
    const own = folderData()
    expect(shownData(own, 'team')).toBe(own)
  })

  it('zählt im Team jede Session einmal in der Summe', () => {
    const data = teamFolderData()
    const me = totalOf(costContext(shownData(data, 'me')!, 'all'), data.assignment.folder)
    const team = shownData(data, 'team')!
    const all = totalOf(costContext(team, 'all'), team.assignment.folder)
    expect(all.ids).toHaveLength(5)
    expect(all.money.usd - me.money.usd).toBeCloseTo(14)
    expect(all.sum.metrics.unlisted).toEqual({ changedFiles: 5, prs: 1 })
  })

  it('nennt die Rechner nur im Team, diesen mitgezählt', () => {
    expect(teamMachines(teamFolderData(), 'team')).toBe(2)
    expect(teamMachines(teamFolderData(), 'me')).toBe(0)
    expect(teamMachines(folderData(), 'team')).toBe(0)
  })

  it('sagt nach dem Speichern ruhig, wo die Datei liegt oder warum nicht', () => {
    expect(teamNoticeText({ kind: 'saved', file: '.minimap/usage/rechner.json' })).toBe(
      'Für das Team gespeichert unter .minimap/usage/rechner.json. Mit Git teilen, damit andere es sehen.'
    )
    expect(teamNoticeText({ kind: 'failed', reason: 'read-only' })).toBe('Der Ordner ist nur lesbar.')
    setLanguage('en')
    expect(teamNoticeText({ kind: 'failed', reason: 'unknown' })).toBe('Saving for the team failed.')
  })
})
