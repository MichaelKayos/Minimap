/** Ein Workflow verwendet einen Chat weiter und achtet auf den im Chatfeld gewählten Zugriff (remote-control/546). */
import { describe, expect, it } from 'vitest'
import { nativePrompts } from '@src/main/app/workflow-native-delivery'
import type { SavedDraft } from '@src/shared/sessions/native-draft'
import type { NativeProfile } from '@src/shared/sessions/native-values'
import { fakePage } from '@tests/fakes/connection'
import { testSessions } from '@tests/fakes/native-app-data'
import { draftBefore, draftChosen, draftPreset } from '@tests/fakes/saved-draft'
import { chat } from '../sessions/device-chat'

/** Ein Workflow verwendet diesen Chat weiter; `confirm`: die Rückfrage beim Nutzer. */
function reuseChat({ item, registry, sessionId }: Awaited<ReturnType<typeof chat>>, confirm = async () => true) {
  const request = {
    environment: item.entry.environment,
    page: fakePage(1),
    prompt: 'Weiter',
    target: 'selected:' + sessionId,
    readOnly: false,
    reuse: { level: 'full' as const, nodeId: 'task', runId: 'run', invocationId: 1 },
    stillAllowed: async () => true
  }
  return nativePrompts(registry, 'posix').reuse(item, request, request.prompt, () => true, confirm)
}

it('übernimmt für den bestätigten Workflow die Wahl am Rechner auch nach der Begrenzung am Gerät', async () => {
  const world = await chat()
  const { begin, finish, start, phone, sessionId } = world
  await begin('workspace')
  finish()
  expect(await phone.send('Lies', (await phone.read())!.sequence)).toEqual({ value: true })
  expect(start.mock.calls[1]![0].config.profile).toBe('read-only')
  finish()
  expect(await reuseChat(world)).toEqual({ sessionId })
  expect(start.mock.calls[2]![0].config.profile).toBe('workspace')
})

describe('achtet im weiterverwendeten Chat auf die Wahl im Chatfeld (remote-control/546)', () => {
  const wide = { model: 'm', effort: null, profile: 'workspace' as const }
  const reading = { model: 'm', effort: null, profile: 'read-only' as const }
  /** Der letzte Lauf durfte den Ordner bearbeiten. */
  async function worked() {
    const world = await chat()
    await world.begin('workspace')
    world.finish()
    return world
  }

  it.each([
    ['„Nur lesen“', reading, 'read-only'],
    ['dasselbe', wide, 'workspace']
  ])('dort steht %s', async (_, options, profile) => {
    const world = await worked()
    world.item.entry.draft = draftChosen(options)
    expect(await reuseChat(world)).toEqual({ sessionId: world.sessionId })
    expect(world.start.mock.calls[1]![0].config.profile).toBe(profile)
  })

  /** Sichert wie das Chatfeld, startet Minimap neu und verwendet den Chat weiter. */
  async function afterRestart(draft: SavedDraft, last: NativeProfile = 'workspace') {
    const world = await chat()
    await world.begin(last)
    world.finish()
    const { registry, provider, folders, readText, data, sessionId, item, start } = world
    const { environment } = item.entry
    expect(registry.saveDraft(environment, { sessionId, previous: null, draft })).toEqual({ value: true })
    await item.close()
    registry.flushHistory(environment)
    const next = testSessions(data, provider, folders, { readText })
    const found = next.find(environment, sessionId)
    if ('reason' in found) throw Error(found.reason)
    expect(found.value.entry.draft).toEqual(draft)
    const result = await reuseChat({ ...world, registry: next, item: found.value })
    return { result, sessionId, profile: start.mock.calls[1]?.[0].config.profile }
  }
  it.each<[string, SavedDraft, NativeProfile, NativeProfile]>([
    ['„Arbeitsordner“ gewählt', draftChosen(wide), 'workspace', 'workspace'],
    [
      'nach dem Lauf von selbst zurückgestellt',
      draftChosen(reading, { profile: 'workspace' }),
      'workspace',
      'workspace'
    ],
    ['nichts gewählt', draftPreset(reading), 'workspace', 'workspace'],
    ['„Nur lesen“ gewählt', draftChosen(reading), 'workspace', 'read-only'],
    ['enger als der letzte Lauf', draftChosen(wide), 'full', 'workspace'],
    ['weiter als der letzte Lauf', draftChosen(wide), 'read-only', 'read-only']
  ])('gesichert und neu geladen: %s', async (_, draft, last, expected) => {
    // Auf der Platte steht für ein Profil ohne Einzelfreigabe immer „Nur lesen“.
    expect(draft.options?.profile).toBe('read-only')
    const { result, sessionId, profile } = await afterRestart(draft, last)
    expect({ result, profile }).toEqual({ result: { sessionId }, profile: expected })
  })

  it('ein alter Entwurf mit „Nur lesen“ sagt nicht, ob es gewählt war: Der Schritt beginnt nicht', async () => {
    const old = draftBefore(wide)
    expect(await afterRestart(old)).toMatchObject({ result: { reason: 'fail' }, profile: undefined })
  })

  it('las schon der letzte Lauf nur, ist auch der alte Entwurf eindeutig', async () => {
    const old = draftBefore(reading)
    expect((await afterRestart(old, 'read-only')).profile).toBe('read-only')
  })

  it('ein weiterer Zugriff, nur gewählt und nie gesendet, weitet nichts', async () => {
    const world = await chat()
    await world.begin('read-only')
    world.finish()
    world.item.entry.draft = draftChosen(wide)
    await reuseChat(world)
    expect(world.start.mock.calls[1]![0].config.profile).toBe('read-only')
  })

  it('auch wenn der Nutzer erst während der Rückfrage „Nur lesen“ wählt', async () => {
    const world = await worked()
    await reuseChat(world, async () => {
      world.item.entry.draft = draftChosen(reading)
      return true
    })
    expect(world.start.mock.calls[1]![0].config.profile).toBe('read-only')
  })

  it('der Nutzer behält seine Wahl: Danach gilt wieder, was er selbst sendet', async () => {
    const world = await worked()
    world.item.entry.draft = draftChosen(reading)
    await reuseChat(world)
    world.finish()
    world.item.entry.draft = draftChosen(wide)
    await reuseChat(world)
    expect(world.start.mock.calls[2]![0].config.profile).toBe('workspace')
  })
})
