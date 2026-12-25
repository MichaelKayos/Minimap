/** Die Teams eines Abrufs (azure-devops/14): gelesen neben den Work Items, gemerkt je Ordner, ohne ihn scheitern zu lassen. */
import { describe, expect, it, vi } from 'vitest'
import { TEAM_LIMIT } from '@src/shared/azure-devops/teams'
import { complete, held, nord, root, setUp } from './backlog.testutil'

const idOf = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`
const portal = { id: idOf(1), name: 'Portal' }
const billing = { id: idOf(2), name: 'Abrechnung' }
const scope = { areas: [{ path: String.raw`Nordlicht App\Portal`, children: true }], iteration: '' }

async function withTeams(teams = [portal, billing]) {
  const setting = await setUp()
  setting.azure.teams.mockResolvedValue({ value: teams })
  setting.azure.teamScope.mockResolvedValue({ value: scope })
  return { ...setting, teams: () => setting.backlog.teams(root) }
}

describe('Teams im Abruf', () => {
  it('liest sie mit und merkt sie sich nach Namen; vor dem ersten Abruf gibt es keine', async () => {
    const { fetch, teams } = await withTeams()
    expect(await teams()).toEqual({ teams: [] })
    expect(await fetch()).toEqual(complete)
    expect(await teams()).toEqual({
      teams: [
        { ...billing, scope },
        { ...portal, scope }
      ]
    })
  })

  it.each([
    ['nicht lesbar', { reason: 'not-found-or-denied' } as const],
    ['über ein eigenes Feld getrennt', { value: null }]
  ])('ein Team, %s, steht ohne Backlog da; das andere gilt', async (_, answer) => {
    const { fetch, teams, azure } = await withTeams()
    azure.teamScope.mockImplementation(async (_connection, id) => (id === portal.id ? answer : { value: scope }))
    await fetch()
    expect((await teams()).teams).toEqual([{ ...billing, scope }, portal])
  })

  it('lassen sie sich nicht lesen, gelingt der Abruf; der Stand davor bleibt mit dem Grund, bis es wieder geht', async () => {
    const { fetch, teams, azure, contents } = await withTeams()
    await fetch()
    azure.teams.mockResolvedValueOnce({ reason: 'timeout' })
    expect(await fetch()).toEqual(complete)
    expect(contents().size).toBe(2)
    expect(await teams()).toMatchObject({ reason: 'timeout', teams: [billing, portal] })
    await fetch()
    expect(await teams()).not.toHaveProperty('reason')
  })

  it('über der Grenze liest er kein einzelnes Team', async () => {
    const many = Array.from({ length: TEAM_LIMIT + 1 }, (_, index) => ({ id: idOf(index), name: `Team ${index}` }))
    const { fetch, teams, azure } = await withTeams(many)
    expect(await fetch()).toEqual(complete)
    expect(azure.teams).toHaveBeenCalledWith(nord, TEAM_LIMIT + 1, expect.anything())
    expect(azure.teamScope).not.toHaveBeenCalled()
    expect(await teams()).toEqual({ teams: [], reason: 'too-many-teams' })
  })

  it('scheitert der Abruf, endet auch das Lesen der Teams, und nichts ist gemerkt', async () => {
    const { fetch, teams, azure } = await withTeams()
    azure.workItemTypes.mockResolvedValue({ reason: 'signed-out' })
    azure.teams.mockImplementation(
      (_connection, _limit, signal) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'cancelled' })))
    )
    expect(await fetch()).toEqual({ reason: 'signed-out' })
    expect(await teams()).toEqual({ teams: [] })
  })

  it('nach dem Trennen geht kein weiterer Aufruf an den Dienst', async () => {
    const setting = await withTeams()
    const { reached, go } = held(setting)
    let list!: () => void
    setting.azure.teams.mockImplementation(
      () => new Promise((resolve) => (list = () => resolve({ value: [portal, billing] })))
    )
    const running = setting.fetch()
    await reached()
    await vi.waitFor(() => expect(setting.azure.teams).toHaveBeenCalled())
    await setting.connections.disconnect(root, nord)
    list()
    go()
    expect(await running).toEqual({ reason: 'changed' })
    expect(setting.azure.teamScope).not.toHaveBeenCalled()
  })
})

describe('Gewähltes Team', () => {
  it('bleibt über einen Abruf, auch wenn es das Team nicht mehr gibt; ohne Team gelten wieder alle', async () => {
    const { fetch, teams, backlog, azure } = await withTeams()
    await fetch()
    await backlog.chooseTeam(root, portal.id)
    azure.teams.mockResolvedValue({ value: [billing] })
    await fetch()
    expect(await teams()).toEqual({ teams: [{ ...billing, scope }], chosen: portal.id })
    await backlog.chooseTeam(root, undefined)
    expect(await teams()).not.toHaveProperty('chosen')
  })

  it('Teams und Wahl gelten nur für ihre Verbindung', async () => {
    const { fetch, teams, backlog, connections } = await withTeams()
    await fetch()
    await backlog.chooseTeam(root, portal.id)
    await connections.disconnect(root, nord)
    expect(await teams()).toEqual({ teams: [] })
    await connections.connect(root, { ...nord, project: 'Anderes' }, new AbortController().signal)
    expect(await teams()).toEqual({ teams: [] })
  })
})
