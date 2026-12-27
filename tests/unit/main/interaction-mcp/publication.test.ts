// Die Veröffentlichungsprüfung vor dem Controller (agent-driven-interactions/12; Q30, Q62–Q64): geprüft wird der
// eingefrorene Entwurf, Funktions- und Sicherheitsfehler sperren, die bisherige Fassung bleibt bis zum Wechsel
// bedienbar, und gebunden wird genau der geprüfte Entwurf.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { createBookController, createPublication, repeatsInController } from '@src/main/interaction-mcp'
import type { PackageTrial } from '@src/main/ports/package-trial'
import { interactionIdFrom, eventIdFrom } from '@src/shared/interactions/ids'
import { interactionRequestSchema } from '@src/shared/interactions/mcp'
import type { TrialOutcome } from '@src/shared/interactions/publication-trial'
import { fakePackageDrafts } from '../../../fakes/package-drafts'
import { sessionA, sessionB } from './harness'

const PAGE = '<!doctype html><meta name="viewport" content="width=device-width"><script src="app.js"></script>'
const APP = "minimap.select('layout', ['top'])"
const INLINE = `<meta name="viewport" content="width=device-width"><script>${APP}</script>`
const question = {
  id: 'layout',
  options: [
    { id: 'side', label: 'Seitenleiste' },
    { id: 'top', label: 'Kopfleiste' }
  ]
}
const custom = (more: object = { package: 'fragen' }) => ({ type: 'custom', question, ...more })
const caller = (sessionId = sessionA) => ({ environmentId: '/projekt', principal: 'claude', sessionId, runId: 'r' })
const CLEAN: TrialOutcome = {
  loaded: true,
  errors: 0,
  blocked: 0,
  answerPath: true,
  widths: [{ width: 360, overflow: false }]
}

function setup(packages: Record<string, Record<string, string>> = {}, trial?: PackageTrial) {
  let ids = 0
  let events = 0
  const controller = createBookController({
    now: Date.now,
    newId: () => interactionIdFrom(`i${++ids}`)!,
    newEventId: () => eventIdFrom(`e${++events}`)!
  })
  const drafts = fakePackageDrafts({ fragen: { 'index.html': PAGE, 'app.js': APP }, ...packages })
  const repeats = repeatsInController(controller)
  const publication = createPublication({ controller, drafts, repeats, ...(trial && { trial }) })
  const call = (tool: string, input: object, sessionId = sessionA) =>
    publication.call(
      caller(sessionId),
      v.parse(interactionRequestSchema, { tool, input }),
      new AbortController().signal
    )
  return { controller, drafts, publication, call }
}

const valueOf = (answer: object): Record<string, unknown> => {
  if ('reason' in answer) throw new Error(`abgewiesen: ${String(answer.reason)}`)
  return (answer as { value: Record<string, unknown> }).value
}

describe('Veröffentlichungsprüfung bei der Anlage', () => {
  it('bindet den geprüften Entwurf an die erste Fassung und meldet den Bericht mit ausgelassenen Prüfungen', async () => {
    const { call, drafts } = setup()
    const value = valueOf(await call('create_interaction', { requestKey: 'k1', content: custom() }))
    expect(value).toMatchObject({ interactionId: 'i1', version: 1 })
    expect(drafts.bound).toEqual([{ draftId: 'entwurf-1', interactionId: 'i1', version: 1 }])
    expect(value['check']).toEqual({
      checks: [
        { check: 'paths', status: 'passed' },
        { check: 'resources', status: 'passed' },
        { check: 'answer', status: 'passed' },
        { check: 'model', status: 'skipped', skipped: 'not_applicable' },
        { check: 'render', status: 'skipped', skipped: 'unavailable' }
      ],
      findings: []
    })
  })

  it('sperrt eine fremde Ressource: nichts angelegt, Entwurf verworfen', async () => {
    const { call, drafts } = setup({
      fremd: { 'index.html': `${PAGE}<img src="https://example.com/a.png">`, 'app.js': APP }
    })
    const refused = await call('create_interaction', { requestKey: 'k1', content: custom({ package: 'fremd' }) })
    expect(refused).toMatchObject({ reason: 'check_failed', path: '/content' })
    expect('check' in refused && refused.check?.findings).toEqual([
      { check: 'resources', kind: 'foreign_resource', severity: 'security', file: 'index.html' }
    ])
    expect(drafts.discarded).toEqual(['entwurf-1'])
    expect(drafts.bound).toEqual([])
    expect(valueOf(await call('list_interactions', {}))).toEqual({ interactions: [] })
  })

  it('sperrt einen Ausbruch des Pakets und einen Verweis im Paket, ohne weitere Prüfungen zu zählen', async () => {
    const { call, drafts } = setup()
    drafts.refuse('outside')
    const outside = await call('create_interaction', { requestKey: 'k1', content: custom() })
    expect('check' in outside && outside.check).toMatchObject({
      checks: [
        { check: 'paths', status: 'failed' },
        { check: 'resources', status: 'skipped', skipped: 'prerequisite_failed' },
        { check: 'answer', status: 'skipped', skipped: 'prerequisite_failed' },
        { check: 'model', status: 'skipped', skipped: 'prerequisite_failed' },
        { check: 'render', status: 'skipped', skipped: 'prerequisite_failed' }
      ],
      findings: [{ check: 'paths', kind: 'path_escape', severity: 'security', target: 'fragen' }]
    })
    drafts.skip([
      { path: 'bild.png', cause: 'link' },
      { path: 'notiz.unbekannt', cause: 'name' }
    ])
    const linked = await call('create_interaction', { requestKey: 'k2', content: custom() })
    expect(linked).toMatchObject({ reason: 'check_failed' })
    expect('check' in linked && linked.check?.findings.map((finding) => [finding.kind, finding.severity])).toEqual([
      ['linked_file', 'security'],
      ['unserved_file', 'design']
    ])
  })

  it('prüft Inline-HTML wie ein Paket mit derselben Seite', async () => {
    const { call } = setup({ inline: { 'index.html': INLINE } })
    const fromPackage = valueOf(
      await call('create_interaction', { requestKey: 'k1', content: custom({ package: 'inline' }) })
    )
    const inline = valueOf(
      await call('create_interaction', {
        requestKey: 'k2',
        content: custom({ html: INLINE })
      })
    )
    expect(inline['check']).toEqual(fromPackage['check'])
  })

  it('lässt Kurztypen und ungültige Inhalte unverändert zum Controller durch', async () => {
    const { call, drafts } = setup()
    const quick = {
      type: 'choice',
      question: 'Welche?',
      options: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }
    expect(valueOf(await call('create_interaction', { requestKey: 'k1', content: quick }))).not.toHaveProperty('check')
    // Ohne Paket und ohne HTML ist es keine Seite: Den Inhalt prüft der Controller selbst.
    await call('create_interaction', { requestKey: 'k2', content: { type: 'custom', question } })
    expect(drafts.staged).toEqual([])
  })

  it('gibt eine Wiederholung mit demselben requestKey ohne neue Prüfung wie der Controller zurück', async () => {
    const files: Record<string, string> = { 'index.html': PAGE, 'app.js': APP }
    const { call, drafts } = setup({ weg: files })
    const input = { requestKey: 'k1', content: custom({ package: 'weg' }) }
    const first = valueOf(await call('create_interaction', input))
    delete files['index.html']
    const again = valueOf(await call('create_interaction', input))
    expect(again).toMatchObject({ interactionId: first['interactionId'], version: 1 })
    expect(drafts.staged).toHaveLength(1)
    const revised = { requestKey: 'k2', interactionId: first['interactionId'], baseVersion: 1, content: custom() }
    valueOf(await call('update_interaction', revised))
    expect(valueOf(await call('update_interaction', revised))).toMatchObject({ version: 2 })
    expect(drafts.staged).toHaveLength(2)
  })

  it('wartet mit waitMs erst nach dem Binden', async () => {
    const { call, drafts } = setup()
    const value = valueOf(await call('create_interaction', { requestKey: 'k1', content: custom(), waitMs: 20 }))
    expect(drafts.bound).toHaveLength(1)
    expect(value).toMatchObject({ interactionId: 'i1', version: 1, cursor: 0 })
    expect(value).toHaveProperty('check')
  })
})

describe('Veröffentlichungsprüfung bei einer neuen Fassung', () => {
  it('lässt die bisherige Fassung bei einer Sperre stehen und zeigt den Fortschritt', async () => {
    const gate: { closed?: Promise<void> } = {}
    let release = () => undefined as void
    const trial: PackageTrial = {
      run: async () => {
        await gate.closed
        return CLEAN
      }
    }
    const { call, publication } = setup({ kaputt: { 'index.html': '<p>ohne Antwortweg</p>' } }, trial)
    valueOf(await call('create_interaction', { requestKey: 'k1', content: custom() }))
    const id = interactionIdFrom('i1')!
    const broken = await call('update_interaction', {
      requestKey: 'k2',
      interactionId: 'i1',
      baseVersion: 1,
      content: custom({ package: 'kaputt' })
    })
    expect(broken).toMatchObject({ reason: 'check_failed' })
    expect(publication.progressOf(id)).toBe('blocked')
    expect(valueOf(await call('get_state', { interactionId: 'i1' }))).toMatchObject({ version: 1, state: 'pending' })

    const changes = vi.fn()
    publication.onChange(changes)
    gate.closed = new Promise<void>((done) => (release = done))
    const pending = call('update_interaction', {
      requestKey: 'k3',
      interactionId: 'i1',
      baseVersion: 1,
      content: custom()
    })
    await vi.waitFor(() => expect(publication.progressOf(id)).toBe('checking'))
    expect(valueOf(await call('get_state', { interactionId: 'i1' }))).toMatchObject({ version: 1 })
    release()
    expect(valueOf(await pending)).toMatchObject({ version: 2 })
    expect(publication.progressOf(id)).toBeUndefined()
    expect(changes).toHaveBeenCalled()
  })

  it('prüft keine fremde Seite und zeigt für sie keinen Fortschritt', async () => {
    const { call, drafts, publication } = setup()
    valueOf(await call('create_interaction', { requestKey: 'k1', content: custom() }))
    const foreign = await call(
      'update_interaction',
      { requestKey: 'k2', interactionId: 'i1', baseVersion: 1, content: custom() },
      sessionB
    )
    expect(foreign).toMatchObject({ reason: 'unauthorized' })
    expect(drafts.staged).toEqual(['entwurf-1'])
    expect(publication.progressOf(interactionIdFrom('i1')!)).toBeUndefined()
  })
})

describe('Prüflauf', () => {
  it('gibt Überlauf als Hinweis, sperrt bei Skriptfehlern und läuft nicht nach einer statischen Sperre', async () => {
    const outcomes: TrialOutcome[] = [
      {
        ...CLEAN,
        widths: [
          { width: 360, overflow: true },
          { width: 1280, overflow: false }
        ]
      },
      { ...CLEAN, errors: 2 }
    ]
    const run = vi.fn<PackageTrial['run']>(async () => outcomes.shift() ?? CLEAN)
    const { call } = setup(
      { fremd: { 'index.html': `${PAGE}<script src="//cdn.example.com/x.js"></script>`, 'app.js': APP } },
      { run }
    )
    const hinted = valueOf(await call('create_interaction', { requestKey: 'k1', content: custom() }))
    expect(hinted['check']).toMatchObject({
      checks: expect.arrayContaining([{ check: 'render', status: 'passed' }]),
      findings: [{ check: 'render', kind: 'overflow', severity: 'design', width: 360 }]
    })
    expect(await call('create_interaction', { requestKey: 'k2', content: custom() })).toMatchObject({
      reason: 'check_failed'
    })
    expect(await call('create_interaction', { requestKey: 'k3', content: custom({ package: 'fremd' }) })).toMatchObject(
      {
        reason: 'check_failed',
        check: {
          checks: expect.arrayContaining([{ check: 'render', status: 'skipped', skipped: 'prerequisite_failed' }])
        }
      }
    )
    expect(run).toHaveBeenCalledTimes(2)
    expect(run.mock.calls[0]?.[0]).toMatchObject({
      root: '/entwuerfe/entwurf-1',
      entry: 'index.html',
      widths: [360, 768, 1280]
    })
  })

  it('steht als ausgelassen im Bericht, wenn der Lauf hier nicht möglich ist', async () => {
    const { call } = setup({}, { run: async () => ({ reason: 'unavailable' }) })
    const value = valueOf(await call('create_interaction', { requestKey: 'k1', content: custom() }))
    expect(value['check']).toMatchObject({
      checks: expect.arrayContaining([{ check: 'render', status: 'skipped', skipped: 'unavailable' }])
    })
  })
})
