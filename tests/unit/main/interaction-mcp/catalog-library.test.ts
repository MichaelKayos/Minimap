// Ticket 23 (Q43, Q48): Import mit Agentenverbindung. Über den echten MCP-Prozess sieht der Agent eigene Vorlagen
// nach denen der App, nach Herkunft filterbar; eine importierte Teamvorlage aus dem Repository geht bei jedem Lesen
// durch die Prüfung, eine manipulierte bleibt unsichtbar und ist nicht verwendbar. Eine Anlage daraus geht durch
// dieselben Regeln wie create_interaction.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createCatalog,
  createStoredController,
  createTemplateLibrary,
  type StoredController
} from '@src/main/interaction-mcp'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { cleanTemplate } from '@src/shared/interactions/templates/clean'
import type { UserTemplateScope } from '@src/shared/interactions/templates'
import { memoryAppData } from '../../../fakes/app-data'
import { memoryFiles } from '../../../fakes/memory-files'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { opened } from '../../shared/interactions/interactions.testutil'
import { startHarness, type Harness } from './harness'
import { interactionProfileOf } from '@tests/fakes/interaction-profile'

const T0 = Date.parse('2026-12-20T10:00:00Z')
let controller: StoredController
let harness: Harness
let repository: Record<string, string>

const made = (origin: UserTemplateScope, name: string) => {
  const template = cleanTemplate(opened(), { origin, name, version: 1 })
  if ('reason' in template) throw new Error(template.reason)
  return template
}

beforeEach(async () => {
  let ids = 0
  controller = createStoredController(
    { now: () => T0, newId: () => interactionIdFrom(`i${++ids}`)!, newEventId: () => eventIdFrom(`e${ids}`)! },
    memoryInteractionStore(() => T0).store
  )
  repository = {
    '.minimap/templates/pilot-v1.json': JSON.stringify(made('team', 'Pilot')),
    '.minimap/templates/boese-v1.json': JSON.stringify({ ...made('team', 'Boese'), content: { type: 'choice' } })
  }
  const { appData } = memoryAppData()
  // Jedes Lesen geht an den aktuellen Stand des Repositorys: Eine geänderte Datei gilt sofort.
  const files = {
    list: (...args: Parameters<EnvironmentFiles['list']>) => memoryFiles(repository).list(...args),
    readText: (...args: Parameters<EnvironmentFiles['readText']>) => memoryFiles(repository).readText(...args)
  } as Pick<EnvironmentFiles, 'list' | 'readText' | 'makeFolder' | 'createExclusive' | 'remove'>
  const library = createTemplateLibrary({
    stored: interactionProfileOf(appData).templates,
    files,
    sameEnvironment: () => true
  })
  await library.save('/egal', made('personal', 'Rollout'))
  harness = await startHarness(createCatalog({ controller, library }))
})

afterEach(async () => {
  controller.dispose()
  await harness.dispose()
})

describe('Eigene Vorlagen über MCP (Ticket 23)', () => {
  it('listet sie nach denen der App mit Herkunft und filtert nach scope', async () => {
    const agent = await harness.agent()
    const all = (await agent.call('list_templates', {})).structured['templates'] as Record<string, unknown>[]
    expect(all.slice(-2).map((entry) => [entry['id'], entry['origin'], entry['available']])).toEqual([
      ['personal.rollout', 'personal', true],
      ['team.pilot', 'team', true]
    ])
    expect(all.some((entry) => entry['id'] === 'team.boese')).toBe(false)
    const team = await agent.call('list_templates', { scope: 'team' })
    expect((team.structured['templates'] as Record<string, unknown>[]).map((entry) => entry['id'])).toEqual([
      'team.pilot'
    ])
  })

  it('liest und verwendet eine importierte Teamvorlage wie eine der App', async () => {
    const agent = await harness.agent()
    const read = await agent.call('get_template', { id: 'team.pilot', version: 1 })
    expect(read.structured).toMatchObject({ id: 'team.pilot', origin: 'team', content: { type: 'choice' } })
    const call = read.structured['call'] as { arguments: Record<string, unknown> }
    const created = await agent.call('create_from_template', call.arguments)
    expect(created.isError).toBe(false)
    expect(created.structured).toMatchObject({ template: { id: 'team.pilot', version: 1 } })
  })

  it('eine manipulierte oder geänderte Datei ist nicht verwendbar', async () => {
    const agent = await harness.agent()
    expect((await agent.call('get_template', { id: 'team.boese', version: 1 })).structured).toEqual({
      reason: 'unsupported',
      path: '/id'
    })
    repository['.minimap/templates/pilot-v1.json'] = JSON.stringify({ ...made('team', 'Pilot'), origin: 'personal' })
    const args = { requestKey: 'p-1', id: 'team.pilot', version: 1 }
    expect((await agent.call('create_from_template', args)).structured).toEqual({ reason: 'unsupported', path: '/id' })
    expect((await agent.call('get_template', { id: 'personal.rollout', version: 2 })).structured).toEqual({
      reason: 'unsupported',
      path: '/version'
    })
  })
})
