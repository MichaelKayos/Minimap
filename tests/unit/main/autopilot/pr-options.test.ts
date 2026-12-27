import { jsonPullRequests } from '@src/main/adapters/app-data/pull-request-profile'
import { describe, it, expect } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { readOptions, writeOptions, automaticLimit } from '@src/main/autopilot/pr-options'
import { effectiveOptions, prDefaults, type PrOptionReply } from '@src/shared/autopilot/pr-options'

function policy(result: PrOptionReply) {
  if ('reason' in result) throw Error(result.reason)
  return effectiveOptions(result.value)
}
describe('Lokale Vorgaben für die PR-Übergabe', () => {
  it('bewahrt die bisherigen Ticketläufe und aktiviert ohne Auswahl keinen PR-Schritt', () => {
    const { appData } = memoryAppData()
    expect(policy(readOptions(jsonPullRequests(appData), 'one', 'a', 'c'))).toEqual({
      mode: 'assisted',
      parallel: 4,
      startMinutes: 15,
      draft: false,
      description: false,
      request: false,
      agentReview: false
    })
  })
  it('trennt eine ausdrückliche Betriebsart von der Freigabe ohne eigene Richtlinie', () => {
    const profile = jsonPullRequests(memoryAppData().appData)
    const limit = () => automaticLimit(profile, 'one', 'a', 'work')
    expect(limit()).toBe(4)
    const input = { id: 'a', contextId: 'work', scope: 'project' as const }
    writeOptions(profile, 'one', { ...input, revision: 0, options: prDefaults })
    expect(limit()).toBe(0)
    writeOptions(profile, 'one', { ...input, revision: 1, options: { ...prDefaults, mode: 'automatic', parallel: 2 } })
    expect(limit()).toBe(2)
    writeOptions(profile, 'one', { ...input, scope: 'pr', revision: 2, options: { ...prDefaults, mode: 'manual' } })
    expect(limit()).toBe(0)
    expect(automaticLimit(profile, 'one', 'b', 'work')).toBe(2)
  })
  it('vererbt in den Stand und den PR und begrenzt Ressourcen mit der Projektvorgabe', () => {
    const { appData } = memoryAppData()
    const base = { contextId: 'work', id: 'a' }
    const project = { ...prDefaults, mode: 'automatic' as const, draft: true, startMinutes: 5 }
    const read = () => policy(readOptions(jsonPullRequests(appData), 'one', 'a', 'work'))
    writeOptions(jsonPullRequests(appData), 'one', { ...base, revision: 0, scope: 'project', options: project })
    expect(read()).toEqual(project)
    writeOptions(jsonPullRequests(appData), 'one', {
      ...base,
      revision: 1,
      scope: 'context',
      options: { ...project, parallel: 2 }
    })
    writeOptions(jsonPullRequests(appData), 'one', {
      ...base,
      revision: 2,
      scope: 'pr',
      options: { ...prDefaults, mode: 'review', agentReview: true }
    })
    expect(read()).toMatchObject({ parallel: 2, startMinutes: 5, mode: 'review', agentReview: true })
    expect(policy(readOptions(jsonPullRequests(appData), 'one', 'b', 'work'))).toMatchObject({
      parallel: 2,
      draft: true
    })
    expect(policy(readOptions(jsonPullRequests(appData), 'two', 'a', 'work'))).toEqual(prDefaults)
    writeOptions(jsonPullRequests(appData), 'one', { ...base, revision: 3, scope: 'pr', options: null })
    expect(read()).toMatchObject({ parallel: 2, mode: 'automatic', draft: true })
  })
  it('verweigert überholte Bearbeitungen und erhält beschädigte Daten', () => {
    const { appData, files } = memoryAppData()
    const input = { id: 'a', contextId: null, revision: 0, scope: 'pr' as const, options: prDefaults }
    writeOptions(jsonPullRequests(appData), 'one', input)
    expect(writeOptions(jsonPullRequests(appData), 'one', input)).toEqual({ reason: 'stale' })
    const path = 'extension-data/pull-requests/settings.json'
    files.set(path, { one: 'broken' })
    expect(writeOptions(jsonPullRequests(appData), 'one', input)).toEqual({ reason: 'unavailable' })
    expect(files.get(path)).toEqual({ one: 'broken' })
  })
})
