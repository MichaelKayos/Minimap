/**
 * Der Import schreibt Features, Tickets und Epics in den Basisordner
 * (workflow-board/60), gegen echte Ordner mit dem Datei-Port der Umgebung.
 */
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { writeImport } from '@src/main/workflow/requirements-import'
import { readExisting } from './import-existing.testutil'
import { messagesFor } from '@src/shared/i18n'
import { fileHeadings } from '@src/shared/workflow/prompt'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan } from '@src/shared/workflow/import/plan-model'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { fixtureFiles } from '../../shared/workflow/import/fixture-files.testutil'
import { config, environment, put, readWorkflow, useWorkflowEnvironment, write } from './workflow.testutil'

useWorkflowEnvironment()

const texts = messagesFor('de').workflow.requirementsImport
const labels = { criteria: fileHeadings.de.criteria, ...texts.file }
const mapping = defaultImportMapping(surveyImport(fixtureFiles))
const noSession = { ...config, featureSession: false }

async function plan(files = fixtureFiles, files2: EnvironmentFiles = environmentFiles): Promise<ImportPlan> {
  const existing = await readExisting(write({ config: noSession, files: files2 }))
  return planImport({ files, mapping, existing, labels: { withoutFeature: texts.withoutFeature } }) as ImportPlan
}

const hooks = () => ({
  saveEpics: vi.fn(async (epics: readonly { id: string }[]) => ({ added: epics.map(({ id }) => id), full: [] })),
  progress: vi.fn()
})

// Schreibt die Fixture echt auf die Platte: unter Last länger als die 5 s der Vorgabe.
describe('Import schreiben', { timeout: 30_000 }, () => {
  it('legt Features und Tickets an, die das Board mit Status, Typ, Kriterien und Epic liest', async () => {
    const first = await plan()
    const calls = hooks()
    const result = await writeImport(write({ config: noSession }), first, labels, calls)
    const tickets = first.features.reduce((sum, one) => sum + one.tickets.length, 0)
    expect(result.failed).toEqual([])
    expect(result.created).toHaveLength(first.features.length + tickets)
    expect(result.epics).toEqual(['ausleihe-digital', 'bestand-und-katalog', 'veranstaltungen'])
    expect(calls.saveEpics).toHaveBeenCalledWith([
      { id: 'ausleihe-digital', title: 'Ausleihe digital', description: expect.any(String), features: [] },
      { id: 'bestand-und-katalog', title: 'Bestand und Katalog', description: expect.any(String), features: [] },
      { id: 'veranstaltungen', title: 'Veranstaltungen', description: expect.any(String), features: [] }
    ])
    expect(calls.progress).toHaveBeenLastCalledWith(result.created.length, result.created.length)

    const board = await readWorkflow(environmentFiles, environment, '.scratch')
    expect(board.unreadable).toEqual([])
    expect(board.features.map(({ id, epic, sunset }) => [id, epic, sunset])).toEqual([
      ['kinderecke', '', false],
      ['lesungen-planen', 'veranstaltungen', false],
      ['mahnwesen-alt', 'ausleihe-digital', true],
      ['medienrueckgabe-automat', 'bestand-und-katalog', false],
      ['ohne-feature', '', false],
      ['online-verlaengerung', 'ausleihe-digital', false],
      ['vormerkungen', 'ausleihe-digital', false]
    ])
    expect(board.tickets).toHaveLength(tickets)
    const pbi = board.tickets.find(({ title }) => title === 'PBI-101 Verlängerung im Konto')
    expect(pbi).toMatchObject({ feature: 'online-verlaengerung', number: '02', status: 'claimed', type: 'task' })
    expect(pbi?.criteria.map(({ checked }) => checked)).toEqual([false, true])
    const planned = first.features.flatMap((feature) => feature.tickets.map((one) => [feature.folder, one]))
    for (const [folder, ticket] of planned as [string, ImportPlan['features'][number]['tickets'][number]][]) {
      expect(board.tickets.find((one) => one.feature === folder && one.number === ticket.number)?.status).toBe(
        ticket.status
      )
    }
  })

  it('ein zweiter Import derselben Quelle legt nichts doppelt an und lässt die Konfiguration in Ruhe', async () => {
    const first = await plan()
    await writeImport(write({ config: noSession }), first, labels, hooks())
    const before = await readdir(join(environment, '.scratch'), { recursive: true })
    const known = {
      ...noSession,
      epics: first.epics.map(({ id, title }) => ({ id, title, description: '', features: [] }))
    }
    const existing = await readExisting(write({ config: known }))
    const second = planImport({
      files: fixtureFiles,
      mapping,
      existing,
      labels: { withoutFeature: texts.withoutFeature }
    }) as ImportPlan
    const calls = hooks()
    const result = await writeImport(write({ config: known }), second, labels, calls)
    expect(result).toEqual({ epics: [], created: [], failed: [] })
    expect(calls.saveEpics).not.toHaveBeenCalled()
    expect(await readdir(join(environment, '.scratch'), { recursive: true })).toEqual(before)
  })

  it('eine verweigerte Datei bricht nicht ab und steht mit Grund im Ergebnis', async () => {
    const first = await plan()
    const refusing: EnvironmentFiles = {
      ...environmentFiles,
      createExclusive: (env, entry, ...rest) =>
        entry.endsWith('02-pbi-101-verlaengerung-im-konto.md')
          ? Promise.resolve({ reason: 'denied' })
          : environmentFiles.createExclusive(env, entry, ...rest)
    }
    const result = await writeImport(write({ config: noSession, files: refusing }), first, labels, hooks())
    expect(result.failed).toEqual([
      { reason: 'denied', entry: '.scratch/online-verlaengerung/issues/02-pbi-101-verlaengerung-im-konto.md' }
    ])
    expect(result.created).toContain('.scratch/online-verlaengerung/issues/03-userstory-erinnerung-per-mail.md')
  })

  it('scheitern die Epics, entstehen die Features trotzdem; das Problem steht im Ergebnis', async () => {
    const calls = {
      saveEpics: async () => ({ reason: 'changed' as const, entry: '.minimap/workflow.json' }),
      progress() {}
    }
    const result = await writeImport(write({ config: noSession }), await plan(), labels, calls)
    expect(result.epics).toEqual([])
    expect(result.failed).toEqual([{ reason: 'changed', entry: '.minimap/workflow.json' }])
    expect(result.created.length).toBeGreaterThan(0)
  })

  it('ein inzwischen angelegter Feature-Ordner wird nicht überschrieben; seine Dateien scheitern mit exists', async () => {
    const first = await plan()
    await put('.scratch/online-verlaengerung/issues/03-fremd.md', '# 03: fremd\n\n**Status:** needs-triage\n')
    await put('.scratch/online-verlaengerung/spec.md', '---\ntitle: "Schon da"\n---\n')
    const result = await writeImport(write({ config: noSession }), first, labels, hooks())
    expect(result.failed.filter(({ entry }) => entry.includes('online-verlaengerung'))).toHaveLength(5)
    expect(result.failed.every(({ reason }) => reason === 'exists')).toBe(true)
  })

  it('Tickets eines Teil-Imports kommen hinter die vorhandenen Nummern', async () => {
    const first = await plan()
    await writeImport(write({ config: noSession }), first, labels, hooks())
    await put('.scratch/vormerkungen/issues/04-eigenes.md', '# 04: eigenes\n\n**Status:** needs-triage\n')
    const more = [
      ...fixtureFiles,
      { path: 'Neu/Mehr.md', text: '---\ntype: PBI\nparent: "[[Vormerkungen]]"\n---\nMehr.' }
    ]
    const known = {
      ...noSession,
      epics: first.epics.map(({ id, title }) => ({ id, title, description: '', features: [] }))
    }
    const existing = await readExisting(write({ config: known }))
    const second = planImport({ files: more, mapping, existing, labels: { withoutFeature: texts.withoutFeature } })
    expect((second as ImportPlan).features[0]?.tickets[0]?.number).toBe('05')
    // Zwischen Plan und Schreiben legt jemand 05 an: Das neue Ticket rückt nach.
    await put('.scratch/vormerkungen/issues/05-dazwischen.md', '# 05: dazwischen\n\n**Status:** needs-triage\n')
    const result = await writeImport(write({ config: known }), second as ImportPlan, labels, hooks())
    expect(result.created).toEqual(['.scratch/vormerkungen/issues/06-mehr.md'])
  })
})
