/**
 * Ein Handler, zwei Wege, für Konfiguration, Session-Vorlagen und Prüfverlauf (workflow-board/81): Fenster und CLI
 * hinterlassen dasselbe, geschrieben wird nur über den gelesenen Stand, Vorlagen im Profil bleiben beim Menschen, und wer
 * folgt, erfährt jede Änderung.
 */
import { noCredentials } from '@tests/fakes/no-credentials'
import { describe, expect, it, vi } from 'vitest'
import { sha256OfText } from '@src/main/adapters/node-hash'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { workflow } from '@src/shared/contract/workflow'
import { processLanguage, useLanguage } from '@src/shared/i18n/current'
import type { WorkflowConfig } from '@src/shared/workflow/model'
import { codex, ownAgent } from '@tests/support/agent-api-example'
import { boardWriters } from '@tests/support/board-writers'
import { gateOfBoard } from '@tests/support/window-operations'

type World = Awaited<ReturnType<typeof boardWriters>>
interface Read {
  config: WorkflowConfig
  source: string
  revision: string
}

const FILE = '.minimap/workflow.json'
const OWN = '.minimap/templates/eigen.md'
const TEXT = '---\nname: Eigen\nentries: [ticket]\n---\n\nText\n'
const FILES = { '.scratch/alpha/spec.md': '# Alpha\n', [OWN]: TEXT }
const REPO = { ...FILES, [FILE]: '{ "version": 1, "root": ".scratch", "eigenes": 1 }' }
const template = {
  name: 'Neu',
  description: 'Kurz',
  entries: ['ticket' as const],
  defaults: [],
  prompt: 'Baue {{file}}.'
}
const readConfig = (world: World) => world.window('board.watch-config', {}) as Promise<Read>
/** Der Datei-Port liest ein Profil unter `/profil` aus demselben Speicher; hier stehen nur die Dateien des Projekts. */
const inProject = (world: World) =>
  Object.fromEntries(Object.entries(world.contents()).filter(([path]) => !path.startsWith('templates/')))

describe('Konfiguration', () => {
  it.each([
    ['lokal', FILES, 'local'],
    ['im Repository', REPO, 'repo']
  ])('%s: Fenster und CLI speichern dasselbe und nennen Ort und Stand', async (_name, files, source) => {
    const [byWindow, byCli] = [await boardWriters(files), await boardWriters(files)]
    const { config, revision } = await readConfig(byCli)
    expect(revision).toMatch(/^[0-9a-f]{64}$/)
    const wanted = { ...config, root: 'plan', epics: [{ id: 'welt', title: 'Welt', description: '', features: [] }] }
    const shown = await byWindow.ask(workflow.saveConfig, { config: wanted, hash: revision })
    const told = await byCli.cli('board.save-config', { config: wanted, revision })
    const after = await readConfig(byCli)
    expect(after).toMatchObject({ source, config: { root: 'plan', epics: [{ id: 'welt' }] } })
    expect(shown).toEqual({ kind: 'saved', state: await readConfig(byWindow) })
    expect(await readConfig(byWindow)).toEqual(after)
    expect(told).toEqual({ source, revision: after.revision })
    expect(byCli.contents()).toEqual(byWindow.contents())
    if (source === 'repo') expect(byCli.text(FILE)).toContain('"eigenes": 1')
  })

  it.each([
    ['lokal', FILES],
    ['im Repository', REPO]
  ])('%s: Mit veraltetem Stand schreibt keiner; das Fenster bekommt den neuen dazu', async (_name, files) => {
    const world = await boardWriters(files)
    const { config, revision } = await readConfig(world)
    expect(await world.cli('board.save-config', { config: { ...config, root: 'plan' }, revision })).toMatchObject({
      revision: expect.any(String)
    })
    const [state, before] = [await readConfig(world), world.contents()]
    const late = { ...config, root: 'spaet' }
    expect(await world.cli('board.save-config', { config: late, revision })).toEqual({ reason: 'revision-changed' })
    expect(await world.ask(workflow.saveConfig, { config: late, hash: revision })).toEqual({ kind: 'changed', state })
    expect(await world.ask(workflow.saveConfig, { config: late })).toEqual({ kind: 'changed', state })
    expect(world.contents()).toEqual(before)
    expect(await readConfig(world)).toEqual(state)
  })

  it('ein Sprachwechsel dazwischen ist keine Änderung, auch wenn noch nichts gespeichert ist', async () => {
    const [world, before] = [await boardWriters(FILES), processLanguage()]
    try {
      useLanguage('de')
      const { config, revision } = await readConfig(world)
      useLanguage('en')
      const wanted = { ...config, root: 'plan' }
      expect(await world.ask(workflow.saveConfig, { config: wanted, hash: revision })).toMatchObject({ kind: 'saved' })
      const saved = await readConfig(world)
      useLanguage('de')
      expect((await readConfig(world)).revision).toBe(saved.revision)
    } finally {
      useLanguage(before)
    }
  })

  it('zwei Schreiber desselben Stands zugleich, auch lokal: Einer gewinnt, der andere erfährt es', async () => {
    for (const files of [FILES, REPO]) {
      const world = await boardWriters(files)
      const { config, revision } = await readConfig(world)
      const [shown, told] = await Promise.all([
        world.ask(workflow.saveConfig, { config: { ...config, root: 'fenster' }, hash: revision }),
        world.cli('board.save-config', { config: { ...config, root: 'cli' }, revision })
      ])
      const late = [shown.kind === 'changed', (told as { reason?: string }).reason === 'revision-changed']
      expect(late.filter(Boolean)).toHaveLength(1)
      expect((await readConfig(world)).config.root).toBe(late[0] ? 'cli' : 'fenster')
    }
  })

  it('legt die Datei im Repository gleich an; eine vorhandene bleibt, auch eine unlesbare', async () => {
    const [byWindow, byCli] = [await boardWriters(FILES), await boardWriters(FILES)]
    const shown = await byWindow.ask(workflow.storeConfigInRepo, undefined)
    const after = await readConfig(byWindow)
    expect(shown).toEqual({ kind: 'saved', state: after })
    expect(await byCli.cli('board.store-config-in-repo', {})).toEqual({ source: 'repo', revision: after.revision })
    expect(byCli.contents()).toEqual(byWindow.contents())
    for (const content of [REPO[FILE], 'kein JSON']) {
      const world = await boardWriters({ ...FILES, [FILE]: content })
      expect(await world.cli('board.store-config-in-repo', {})).toEqual({ reason: 'config-exists' })
      expect(await world.ask(workflow.storeConfigInRepo, undefined)).toMatchObject({ kind: 'exists' })
      expect(world.text(FILE)).toBe(content)
    }
  })

  it('ein Ordner, der nicht taugt, schreibt nichts; das Fenster nennt weiter den Grund', async () => {
    const world = await boardWriters({ ...FILES, 'datei.md': 'x' })
    const { config, revision } = await readConfig(world)
    for (const [root, reason, problem] of [
      ['datei.md', 'root-invalid', 'not-folder'],
      ['../draussen', 'root-invalid', 'invalid']
    ] as const) {
      const wanted = { ...config, root }
      expect(await world.cli('board.save-config', { config: wanted, revision }), root).toEqual({ reason })
      expect(await world.ask(workflow.saveConfig, { config: wanted, hash: revision })).toEqual({
        ...{ kind: 'invalid', problem }
      })
    }
    expect(await readConfig(world)).toMatchObject({ revision })
  })

  it('lässt sich das Profil nicht schreiben, sagen es beide', async () => {
    const world = await boardWriters(FILES)
    const { config, revision } = await readConfig(world)
    world.parts.boardConfig.save = () => ({ reason: 'io' })
    expect(await world.cli('board.save-config', { config, revision })).toEqual({ reason: 'write-failed' })
    await expect(world.ask(workflow.saveConfig, { config, hash: revision })).rejects.toThrow()
  })
})

describe('ein Ordner der Tickets in Minimaps Datenordner', () => {
  /** Nur der Besitzer sieht `geheim`. */
  const hiding = (files: EnvironmentFiles): EnvironmentFiles => {
    const closed = async (path: string, caller: { kind: string }) => caller.kind !== 'owner' && path.includes('geheim')
    const personal = async () => false
    const dataFolder = {
      ...{
        closed,
        confirmedFinds: async () => [],
        closedInRepository: async () => false,
        closedInRepositoryFolder: async () => () => false,
        closedUnder: async () => () => false,
        namedIn: async () => () => false
      },
      ...noCredentials,
      ...{ personalWhiteboard: personal, view: <F extends object>(port: F) => port }
    }
    return { ...files, dataFolder }
  }

  it('bleibt, wenn ein anderer als der Besitzer speichert, und kommt nicht ins Repository', async () => {
    const world = await boardWriters({ ...FILES, 'geheim/alpha/spec.md': '# A\n' }, { wrap: hiding })
    const own = await readConfig(world)
    await world.ask(workflow.saveConfig, { config: { ...own.config, root: 'geheim' }, hash: own.revision })
    const seen = (await world.cli('board.watch-config', {})) as Read
    expect(seen.config.root).toBe('')
    const input = { config: { ...seen.config, featureSession: false }, revision: seen.revision }
    expect(await world.cli('board.save-config', input)).toMatchObject({ source: 'local' })
    expect((await readConfig(world)).config).toMatchObject({ root: 'geheim', featureSession: false })
    expect(await world.cli('board.store-config-in-repo', {})).toEqual({ reason: 'outside-scope' })
    expect(world.text(FILE)).toBeUndefined()
  })

  it('gilt ebenso für den Ort der Worktrees', async () => {
    const world = await boardWriters(FILES, { wrap: hiding })
    const own = await readConfig(world)
    const worktreeLocation = 'geheim'
    await world.ask(workflow.saveConfig, { config: { ...own.config, worktreeLocation }, hash: own.revision })
    expect((await readConfig(world)).config).toMatchObject({ worktreeLocation })
    const seen = (await world.cli('board.watch-config', {})) as Read
    expect(seen.config.worktreeLocation).toBe('')
    const input = { config: { ...seen.config, featureSession: false }, revision: seen.revision }
    expect(await world.cli('board.save-config', input)).toMatchObject({ source: 'local' })
    expect((await readConfig(world)).config).toMatchObject({ worktreeLocation, featureSession: false })
    expect(await world.cli('board.store-config-in-repo', {})).toEqual({ reason: 'outside-scope' })
    expect(world.text(FILE)).toBeUndefined()
  })
})

describe('Session-Vorlagen des Projekts', () => {
  it('Fenster und CLI schreiben, ändern und löschen dieselbe Datei', async () => {
    const [byWindow, byCli] = [await boardWriters(FILES), await boardWriters(FILES)]
    const at = { origin: 'repo', id: 'neu' } as const
    const made = await byWindow.ask(workflow.saveTemplate, { ...at, template, hash: null })
    const told = await byCli.cli('board.save-template', { id: 'neu', template })
    const revision = byCli.revision('.minimap/templates/neu.md')
    expect(told).toEqual({ id: 'neu', revision })
    expect(made).toEqual({ kind: 'saved', template: { ...at, ...template, hash: revision } })
    expect(byCli.contents()).toEqual(byWindow.contents())

    const changed = { ...template, prompt: 'Anders' }
    await byWindow.ask(workflow.saveTemplate, { ...at, template: changed, hash: revision })
    const next = (await byCli.cli('board.save-template', { id: 'neu', template: changed, revision })) as Read
    expect(byCli.text('.minimap/templates/neu.md')).toContain('Anders')
    expect(byCli.contents()).toEqual(byWindow.contents())

    expect(await byWindow.ask(workflow.deleteTemplate, { ...at, hash: next.revision })).toEqual({ kind: 'deleted' })
    expect(await byCli.cli('board.delete-template', { id: 'neu', revision: next.revision })).toEqual({ id: 'neu' })
    expect(byCli.contents()).toEqual(byWindow.contents())
    expect(byCli.text('.minimap/templates/neu.md')).toBeUndefined()
  })

  it('legt die eingebauten gleich an und lässt vorhandene stehen', async () => {
    const [byWindow, byCli] = [await boardWriters(FILES), await boardWriters(FILES)]
    const entries = await byWindow.ask(workflow.seedTemplates, { origin: 'repo' })
    expect(entries.length).toBeGreaterThan(0)
    expect(await byCli.cli('board.seed-templates', {})).toEqual({ entries })
    expect(byCli.contents()).toEqual(byWindow.contents())
    expect(byCli.text(OWN)).toBe(TEXT)
    const again = (await byCli.cli('board.seed-templates', {})) as { entries: object[] }
    for (const one of again.entries) expect(one).toMatchObject({ action: 'skip', reason: 'exists' })
  })

  it('jede Ablehnung hat ihren Grund und im Fenster ihr altes Wort, und nichts ändert sich', async () => {
    const world = await boardWriters(FILES)
    const before = world.contents()
    const save = (hash: string | null, id = 'eigen') =>
      world.ask(workflow.saveTemplate, { origin: 'repo', id, template, hash })
    const told = (revision?: string, id = 'eigen') => world.cli('board.save-template', { id, template, revision })
    expect(await told()).toEqual({ reason: 'name-taken' })
    expect(await save(null)).toEqual({ kind: 'exists' })
    expect(await told('alt')).toEqual({ reason: 'revision-changed' })
    expect(await save('alt')).toEqual({ kind: 'changed' })
    expect(await told(undefined, '../x')).toEqual({ reason: 'invalid-input' })
    const remove = (id: string) => world.ask(workflow.deleteTemplate, { origin: 'repo', id, hash: 'alt' })
    expect(await world.cli('board.delete-template', { id: 'eigen', revision: 'alt' })).toEqual({
      reason: 'revision-changed'
    })
    expect(await remove('eigen')).toEqual({ kind: 'changed' })
    expect(await world.cli('board.delete-template', { id: 'fehlt', revision: 'alt' })).toEqual({ reason: 'not-found' })
    expect(await remove('fehlt')).toEqual({ kind: 'missing' })
    expect(world.contents()).toEqual(before)
  })

  it('zwei legen dieselbe Vorlage zugleich an: Eine entsteht, der andere erfährt es', async () => {
    const world = await boardWriters(FILES)
    const answers = await Promise.all(
      ['Eins', 'Zwei'].map((name) => world.cli('board.save-template', { id: 'neu', template: { ...template, name } }))
    )
    expect(answers.filter((one) => (one as { reason?: string }).reason === 'name-taken')).toHaveLength(1)
  })
})

describe('Session-Vorlagen im Profil', () => {
  const LOCAL: [string, object][] = [
    ['board.save-local-template', { id: 'neu', template }],
    ['board.delete-local-template', { id: 'eigen', revision: 'a' }],
    ['board.seed-local-templates', {}]
  ]

  it.each(LOCAL)('%s löst nur der Mensch aus, jeder andere bekommt human-only', async (operation, input) => {
    const world = await boardWriters(FILES)
    const before = world.contents()
    expect(await world.cli(operation, input)).toEqual({ reason: 'human-only' })
    const gate = gateOfBoard(world.services)
    for (const caller of [codex, ownAgent])
      expect(await gate.answer({ operation, caller: { ...caller, environment: world.environment }, input })).toEqual({
        reason: 'human-only'
      })
    expect(world.contents()).toEqual(before)
  })

  it('das Fenster schreibt, liest und löscht sie wie vorher, und das Projekt bleibt, wie es ist', async () => {
    const world = await boardWriters(FILES)
    const before = inProject(world)
    const at = { origin: 'local', id: 'neu' } as const
    const made = await world.ask(workflow.saveTemplate, { ...at, template, hash: null })
    if (made.kind !== 'saved') throw new Error(made.kind)
    expect(await world.window('board.watch-templates', {})).toMatchObject({ local: [{ id: 'neu', name: 'Neu' }] })
    // Einer CLI sagt der Strom davon nichts.
    expect(await world.cli('board.watch-templates', {})).toMatchObject({ repo: [{ id: 'eigen' }] })
    expect(await world.ask(workflow.deleteTemplate, { ...at, hash: made.template.hash })).toEqual({ kind: 'deleted' })
    expect(await world.ask(workflow.seedTemplates, { origin: 'local' })).toContainEqual({
      ...{ id: 'review' },
      action: 'create'
    })
    expect(inProject(world)).toEqual(before)
  })
})

describe('Prüfverlauf', () => {
  it('Fenster und CLI schalten ihn ein und aus und nennen denselben Stand', async () => {
    const world = await boardWriters(FILES)
    expect(await world.cli('board.set-review-history', { enabled: true })).toEqual({ enabled: true, events: [] })
    expect(await world.ask(workflow.reviewHistory, undefined)).toEqual({ enabled: true, events: [] })
    world.parts.reviewProfile.history.record(world.environment, 'a.md', 'reopened')
    expect(await world.ask(workflow.setReviewHistory, true)).toMatchObject({ events: [{ kind: 'reopened' }] })
    expect(await world.ask(workflow.setReviewHistory, false)).toEqual({ enabled: false, events: [] })
    expect(await world.cli('board.review-history', {})).toEqual({ enabled: false, events: [] })
  })

  it('lässt er sich nicht speichern, sagen es beide', async () => {
    const world = await boardWriters(FILES)
    world.parts.reviewProfile.history.set = () => ({ reason: 'unavailable' })
    expect(await world.cli('board.set-review-history', { enabled: true })).toEqual({ reason: 'unavailable' })
    expect(await world.ask(workflow.setReviewHistory, true)).toEqual({ reason: 'unavailable' })
  })
})

it('unter „Steuern“ ändert die CLI nichts', async () => {
  for (const level of [null, 'view', 'see'] as const) {
    const world = await boardWriters(FILES, { level })
    const [before, state] = [world.contents(), await readConfig(world)]
    const inputs: [string, object][] = [
      ['set-review-history', { enabled: true }],
      ['save-config', { config: { ...state.config, root: 'plan' }, revision: state.revision }],
      ['store-config-in-repo', {}],
      ['save-template', { id: 'neu', template }],
      ['delete-template', { id: 'eigen', revision: sha256OfText(TEXT) }],
      ['seed-templates', {}]
    ]
    for (const [verb, input] of inputs)
      expect(await world.cli(`board.${verb}`, input), verb).toEqual({ reason: 'access-pending' })
    expect(world.contents()).toEqual(before)
    expect(await readConfig(world)).toEqual(state)
    expect(await world.window('board.review-history', {})).toMatchObject({ enabled: false })
  }
})

describe('scheitert das Schreiben mittendrin', () => {
  const full = { reason: 'no-space' } as const
  /** Der neue Text ist schon berechnet, wenn der Platz ausgeht. */
  const wrap = (files: EnvironmentFiles): EnvironmentFiles => ({
    ...files,
    update: vi.fn(async (...[environment, entry, change]: Parameters<EnvironmentFiles['update']>) => {
      const read = await files.readText(environment, entry)
      if ('text' in read) await change(read.text, read.version)
      return full
    }) as EnvironmentFiles['update']
  })

  it('bleibt alles, wie es war; beide nennen Datei und Grund', async () => {
    const world = await boardWriters(REPO, { wrap })
    const { config, revision } = await readConfig(world)
    const before = world.contents()
    const file = { ...full, entry: FILE }
    const wanted = { ...config, root: 'plan' }
    expect(await world.window('board.save-config', { config: wanted, revision })).toEqual({
      ...{ reason: 'write-failed', detail: { file } }
    })
    expect(await world.ask(workflow.saveConfig, { config: wanted, hash: revision })).toEqual({
      kind: 'failed',
      ...file
    })
    const at = { id: 'eigen', template, revision: sha256OfText(TEXT) }
    expect(await world.cli('board.save-template', at)).toEqual({ reason: 'write-failed' })
    expect(
      await world.ask(workflow.saveTemplate, { origin: 'repo', id: 'eigen', template, hash: at.revision })
    ).toEqual({
      ...{ kind: 'failed', ...full, entry: OWN }
    })
    expect(world.contents()).toEqual(before)
  })
})
