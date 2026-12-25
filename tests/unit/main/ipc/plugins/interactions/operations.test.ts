/**
 * Die Interaktionsseiten als Operationen (agenten-zugriff/26): der echte Haupt-Teil am echten Tor, mit Tokens je
 * Session und der lokalen Tür. Je Operation die Hülle, der Besitz der Fragen (auch gespeicherter), das Warten mit
 * Abbruch und die Schalter der Erweiterung, der Umgebung und des Skills.
 */
import { describe, expect, it, vi } from 'vitest'
import { doorListRequest, instructionsIn, offeredIn } from '@src/shared/agent-api/door-list'
import { doorReplyOfAsked, doorRequest } from '@src/shared/agent-api/door-frames'
import { agentApiReply } from '@src/shared/agent-api/mcp-face'
import { DOC_PATHS } from '@src/shared/interactions/docs/paths'
import { INTERACTION_TOOLS } from '@src/shared/interactions/mcp'
import { fakeInteractionPackages } from '@tests/fakes/interaction-packages'
import { fakePackageDrafts } from '@tests/fakes/package-drafts'

import { A, app, B, content, IDS, P, type Id } from './operations.testutil'

const OLD_NAMES = new RegExp(`\\b(${INTERACTION_TOOLS.join('|')})\\b`)

const definition = {
  id: 'temperatur',
  version: 1,
  title: 'Temperatur',
  fields: [{ id: 'wert', type: 'number', label: 'Wert' }]
}

/** Womit ein Test etwas ausschaltet. */
type Switches = Pick<ReturnType<typeof app>, 'settings' | 'profile'>

describe('je Operation die Hülle, am echten Controller', () => {
  it('legt an, liest, ändert, schließt und holt das Ereignis; weitere Felder bleiben', async () => {
    const { value } = app().run()
    const created = await value('interactions.create', { requestKey: 'k1', content })
    expect(created).toMatchObject({ state: 'pending', cursor: 0, link: expect.stringMatching(/^minimap:/) })
    const { interactionId } = created
    expect(await value('interactions.wait', { interactionId, afterSequence: 0 })).toMatchObject({ interactionId })
    const update = { requestKey: 'u1', interactionId, baseVersion: 1, content: { ...content, question: 'Wer?' } }
    expect(await value('interactions.update', update)).toMatchObject({ version: 2, purpose: 'decision' })
    const { revision } = await value('interactions.state', { interactionId })
    expect(await value('interactions.list')).toMatchObject({ interactions: [{ interactionId }] })
    const close = { requestKey: 'c1', interactionId, revision, reason: 'cancelled' }
    expect(await value('interactions.close', close)).toMatchObject({ state: 'closed' })
    const page = await value('interactions.responses', { interactionId, afterSequence: 0 })
    expect(page).toMatchObject({ interactionId, events: [{ kind: 'closed', sequence: 1 }], cursor: 1 })
  })

  it('Vorlagen und eigene Komponenten; der Beispielaufruf nennt den neuen Namen', async () => {
    const { value } = app().run()
    const { templates } = (await value('interactions.templates')) as { templates: { id: string; version: number }[] }
    expect(templates.length).toBeGreaterThan(0)
    for (const { id, version } of templates) {
      const template = await value('interactions.template', { id, version })
      const { name, arguments: input } = template['call'] as { name: string; arguments: object }
      expect(name).toBe('interactions_create-from-template')
      expect(await value('interactions.create-from-template', input)).toMatchObject({ template: { id, version } })
    }
    expect(await value('interactions.templates', { kind: 'component' })).toEqual({ components: [] })
  })

  it('Fähigkeiten und jeder Abschnitt der Doku nennen nur die neuen Namen und passen in eine Antwort', async () => {
    const { value } = app().run()
    const able = await value('interactions.capabilities')
    expect(able).toMatchObject({ server: 'minimap', limits: { maxWaitMs: 30_000 } })
    expect(able['tools']).toContain('interactions_create')
    for (const path of DOC_PATHS) {
      const text = JSON.stringify(await value('interactions.docs', { path }))
      expect(text, path).not.toMatch(OLD_NAMES)
      expect(text, path).not.toContain('invalid_input')
    }
  })

  it('eine Ablehnung nennt Feld, Regel und Abschnitt, aus dem Schema wie aus dem Controller', async () => {
    const { answer } = app().run()
    await expect(answer('interactions.create', { requestKey: 'k1' })).resolves.toMatchObject({
      reason: 'invalid-input',
      detail: { path: '/content', rule: 'required' }
    })
    await expect(
      answer('interactions.create', { requestKey: 'k1', content: { ...content, options: [] } })
    ).resolves.toEqual({
      reason: 'invalid-input',
      detail: { path: '/content/options', rule: expect.any(String), docs: 'quick/choice' }
    })
    await expect(
      answer('interactions.define-component', {
        requestKey: 'd1',
        action: 'save',
        definition: { ...definition, version: 0 }
      })
    ).resolves.toMatchObject({ reason: 'invalid-input', detail: { docs: 'definitions' } })
    const custom = {
      type: 'custom',
      package: 'fragen',
      answer: 'frame',
      question: { id: 'q', options: content.options }
    }
    await expect(answer('interactions.create', { requestKey: 'k2', content: custom })).resolves.toEqual({
      reason: 'unsupported',
      detail: { path: '/content/answer' }
    })
    await expect(answer('interactions.state', { interactionId: 'fremd' })).resolves.toEqual({
      reason: 'unauthorized',
      detail: { path: '/interactionId' }
    })
  })
})

describe('Veröffentlichungsprüfung', () => {
  it('eine gesperrte Seite nennt check_failed mit dem ganzen Prüfbericht, eine geprüfte trägt ihn im Wert', async () => {
    const page = (more: string) =>
      `<meta name="viewport" content="width=device-width"><script>minimap.select('q', ['pilot'])</script>${more}`
    const packages = {
      gut: { 'index.html': page('') },
      fremd: { 'index.html': page('<img src="https://example.com/a.png">') }
    }
    const interactionPackages = () => ({ ...fakeInteractionPackages(), ...fakePackageDrafts(packages) })
    const { answer, value } = app({ ports: { interactionPackages } }).run()
    const custom = (name: string) => ({
      requestKey: name,
      content: { type: 'custom', package: name, question: { id: 'q', options: content.options } }
    })
    const refused = agentApiReply(await answer('interactions.create', custom('fremd')))
    expect(refused.structured).toMatchObject({
      ok: false,
      reason: 'check_failed',
      detail: { path: '/content', check: { findings: [{ check: 'resources', kind: 'foreign_resource' }] } }
    })
    expect(await value('interactions.create', custom('gut'))).toMatchObject({ check: { findings: [] } })
  })
})

describe('Aufrufer und Besitz', () => {
  it('eine Frage gehört ihrer Session: Eine andere und ein anderer Anbieter lesen sie nicht', async () => {
    const { run } = app()
    const mine = run()
    const { interactionId } = await mine.value('interactions.create', { requestKey: 'k1', content })
    for (const provider of ['claude', 'codex'] as const)
      await expect(run(B, provider).answer('interactions.state', { interactionId })).resolves.toMatchObject({
        reason: 'unauthorized'
      })
    // Der nächste Turn derselben Session, mit neuem Token.
    expect(await run().value('interactions.state', { interactionId })).toMatchObject({ interactionId })
    await expect(mine.answer('interactions.state', { interactionId })).resolves.toEqual({ reason: 'access-revoked' })
  })

  it.each(['claude', 'codex'] as const)(
    'findet nach dem Neustart die gespeicherte Frage des Besitzers %s:<Session> und denselben requestKey',
    async (provider) => {
      const first = app()
      const { interactionId } = await first.run(A, provider).value('interactions.create', { requestKey: 'k1', content })
      const stored = JSON.stringify(first.profile.questions((one, two) => one === two).load('/projekt'))
      expect(stored).toContain(`"principal":"${provider}"`)
      const again = app({ files: Object.fromEntries(first.memory.files) })
      const run = again.run(A, provider)
      expect(await run.value('interactions.state', { interactionId })).toMatchObject({ interactionId })
      expect(await run.value('interactions.create', { requestKey: 'k1', content })).toMatchObject({ interactionId })
    }
  )

  it('fremde Clients und Sessions ohne Lauf (Gemini im Terminal) sehen keine und bekommen no-access, ohne Anfrage', async () => {
    const { run, gate, callerOf, check } = app()
    const terminal = run(B, null)
    expect(terminal.seen()).toEqual([])
    await expect(terminal.answer('interactions.list')).resolves.toEqual({ reason: 'no-access' })
    const caller = callerOf({ agentToken: 'fremd' })
    expect(gate.available(caller)).toEqual([])
    expect(gate.available({ reason: 'no-caller' })).toEqual([])
    expect(gate.available({ reason: 'access-revoked' })).toEqual([])
    await expect(gate.answer({ operation: 'interactions.list', caller, input: {} })).resolves.toEqual({
      reason: 'no-access'
    })
    expect(check).not.toHaveBeenCalled()
  })
})

describe('Codex: Die Werkzeuge stehen am Server, auch wenn der Adapter die Fähigkeit nicht anbietet (agenten-zugriff/29)', () => {
  const chat = (given: ReturnType<typeof app>) => given.run(A, 'codex')
  const terminal = (given: ReturnType<typeof app>) => given.run(A, 'codex', true)

  it.each([
    ['im Chat', chat],
    ['im Terminal', terminal]
  ])('%s gelingt ein Aufruf, und das Warten ohne Antwort endet mit seiner Frist', async (_name, start) => {
    const { value } = start(app())
    const { interactionId } = await value('interactions.create', { requestKey: 'k1', content })
    const wait = { interactionId, afterSequence: 0, waitMs: 20 }
    expect(await value('interactions.wait', wait)).toMatchObject({ interactionId, cursor: 0 })
  })

  it.each([
    ['im Chat', chat],
    ['im Terminal', terminal]
  ])('%s nennt jede Ablehnung sofort ihren Grund', async (_name, start) => {
    const given = app()
    const { answer, seen, end } = start(given)
    const list = (folder?: string) => answer('interactions.list', {}, undefined, folder)
    await expect(list('/anders')).resolves.toEqual({ reason: 'outside-scope' })
    given.profile.settings.update('/projekt', () => ({ enabled: false }))
    // Codex hält die Liste vom Start: Ein Werkzeug, das es noch nennt, antwortet mit dem Grund.
    expect(seen()).toEqual([])
    await expect(list()).resolves.toEqual({ reason: 'extension-off' })
    end()
    await expect(list()).resolves.toEqual({ reason: 'access-revoked' })
  })
})

describe('Warten über die lokale Tür', () => {
  async function waiting() {
    const given = app()
    const run = given.run()
    const door = await given.door()
    const { interactionId } = await run.value('interactions.create', { requestKey: 'k1', content })
    const ask = async (operation: Id, input: object, signal?: AbortSignal) => {
      const frame = doorRequest({ operation, input, tokens: { agent: run.agentToken }, folder: P })
      return doorReplyOfAsked(await door.ask(frame, { longestWaitMs: 30_000, ...(signal && { signal }) }))
    }
    const wait = (signal?: AbortSignal) =>
      ask('interactions.wait', { interactionId, afterSequence: 0, waitMs: 30_000 }, signal)
    const state = () => ask('interactions.state', { interactionId })
    return { ...given, run, wait, state }
  }

  it('hält andere Aufrufe derselben Session nicht auf und endet mit dem Abbruch des Clients', async () => {
    const { wait, state } = await waiting()
    const stop = new AbortController()
    const settled = vi.fn()
    const open = wait(stop.signal).finally(settled)
    await expect(state()).resolves.toMatchObject({ ok: true })
    expect(settled).not.toHaveBeenCalled()
    stop.abort()
    await expect(open).resolves.toMatchObject({ ok: false })
    await expect(state()).resolves.toMatchObject({ ok: true })
  })

  it('endet mit dem Lauf: access-revoked', async () => {
    const { wait, state, run } = await waiting()
    const open = wait()
    await state()
    run.end()
    await expect(open).resolves.toMatchObject({ ok: false, reason: 'access-revoked' })
  })

  it.each([
    ['die Erweiterung', (given: Switches) => given.settings.set('pluginSwitches', { interactions: 'off' })],
    ['die Umgebung', (given: Switches) => void given.profile.settings.update('/projekt', () => ({ enabled: false }))]
  ])('geht %s aus, endet es mit extension-off, und die Operationen fallen weg', async (_name, turnOff) => {
    const given = await waiting()
    expect(given.run.seen().map(({ id }) => id)).toEqual(IDS)
    const open = given.wait()
    await given.state()
    turnOff(given)
    await expect(open).resolves.toMatchObject({ ok: false, reason: 'extension-off' })
    expect(given.run.seen()).toEqual([])
  })
})

describe('Wahl je Umgebung und Skill', () => {
  it('ohne Wahl gilt die Vorgabe; jede Änderung meldet das Tor', () => {
    const { run, gate, settings, profile } = app({ choice: null })
    const { seen } = run()
    const changed = vi.fn()
    gate.onAvailableChange(changed)
    expect(seen()).toEqual([])
    settings.set('interactionsDefault', true)
    expect(changed).toHaveBeenCalledTimes(1)
    expect(seen()).toHaveLength(13)
    profile.settings.update('/projekt', () => ({ enabled: false }))
    expect(changed).toHaveBeenCalledTimes(2)
    expect(seen()).toEqual([])
  })

  it('die Anweisung nennt den Skill nur, wenn er an ist und die Erweiterung für den Ordner', async () => {
    const given = app()
    const door = await given.door()
    const told = async (agent: string) => {
      const reply = doorReplyOfAsked(await door.ask(doorListRequest({ agent })))
      return { instructions: instructionsIn(reply), operations: offeredIn(reply)?.length }
    }
    const { agentToken } = given.run()
    expect(await told(agentToken)).toEqual({ instructions: undefined, operations: 13 })
    given.settings.set('interactionsSkill', true)
    const { instructions } = await told(agentToken)
    expect(instructions).toContain('skill minimap-interactions')
    expect(instructions).toContain('interactions_docs {"path":"skill"}')
    expect(await told('fremd')).toEqual({ instructions: undefined, operations: 0 })
    given.profile.settings.update('/projekt', () => ({ enabled: false }))
    expect(await told(agentToken)).toEqual({ instructions: undefined, operations: 0 })
  })
})
