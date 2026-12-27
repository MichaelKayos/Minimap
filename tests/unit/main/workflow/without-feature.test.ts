/** Ein Ticket mit und ohne Feature (releases/09, D26), gegen Dateien im Speicher, und ein Import danach. */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { Language } from '@src/shared/i18n'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { createSerially, type BoardWrite } from '@src/main/workflow/board'
import { createWorkflowReader } from '@src/main/workflow/read'
import { importTexts } from '@src/main/workflow/import-texts'
import { writeImport } from '@src/main/workflow/requirements-import'
import { createTicket } from '@src/main/workflow/write-ticket'
import { planImport } from '@src/shared/workflow/import/plan'
import type { ImportPlan } from '@src/shared/workflow/import/plan-model'
import { surveyImport } from '@src/shared/workflow/import/survey'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sourceFile } from '../../shared/workflow/import/files.testutil'
import { readExisting } from './import-existing.testutil'
import { config } from './workflow.testutil'

const spec = (title: string): string =>
  `---\ntitle: "${title}"\ndescription: ""\nimported_bucket: "without-feature"\n---\n\n# ${title}\n`

const loose = { feature: null, title: 'Lose Schraube', type: 'task', description: '' }

function setup(initial: Record<string, string>, language: Language = 'de', overrides: Partial<EnvironmentFiles> = {}) {
  const memory = memoryFiles(initial)
  const readWorkflow = createWorkflowReader()
  const write: BoardWrite = {
    state: { readWorkflow, serially: createSerially() },
    files: { ...memory, ...overrides },
    environmentPath: absolutePath('/projekt'),
    config,
    language
  }
  const paths = (): string[] => [...memory.contents().keys()].sort()
  const text = (path: string): string => new TextDecoder().decode(memory.contents().get(path))
  const board = () => readWorkflow(memory, write.environmentPath, '.scratch')
  /** Importiert ein Ticket ohne Feature und dazu `more`, geplant gegen `against`, sonst gegen den jetzigen Stand. */
  const plan = async (more: ReturnType<typeof sourceFile>[] = []): Promise<ImportPlan> => {
    const files = [sourceFile('Einzeln.md', { type: 'PBI' }, 'Text.'), ...more]
    const labels = { withoutFeature: importTexts(language).withoutFeature }
    const mapping = defaultImportMapping(surveyImport(files))
    return planImport({ files, mapping, existing: await readExisting(write), labels }) as ImportPlan
  }
  const progress = vi.fn()
  const runImport = (planned: ImportPlan) =>
    writeImport(write, planned, importTexts(language).file, {
      saveEpics: async () => ({ added: [], full: [] }),
      progress
    })
  return { memory, write, paths, text, board, plan, runImport, progress }
}

describe('Ticket mit Feature', () => {
  it('schreibt die nächste freie Nummer mit needs-triage im Format des Trackers', async () => {
    const { write, text, paths } = setup({
      '.scratch/alpha/spec.md': '# Alpha\n',
      '.scratch/alpha/issues/03-alt.md': '# 03: Alt\n'
    })
    expect(await createTicket(write, { ...loose, feature: 'alpha' })).toEqual({
      kind: 'created',
      path: '.scratch/alpha/issues/04-lose-schraube.md'
    })
    expect(text('.scratch/alpha/issues/04-lose-schraube.md')).toBe(
      '# 04: Lose Schraube\n\n**What to build:** \n\n**Type:** task\n\n**Status:** needs-triage\n\n## Abnahmekriterien\n\n## Comments\n'
    )
    expect(paths()).toHaveLength(3)
  })
})

describe('Ticket ohne Feature', () => {
  it.each([
    ['de', 'ohne-feature', 'Ohne Feature'],
    ['en', 'without-feature', 'Without feature']
  ] as const)(
    'legt den fehlenden Ordner mit Namen und spec.md des Imports an (%s)',
    async (language, folder, title) => {
      const { write, text, paths, board } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' }, language)
      const path = `.scratch/${folder}/issues/01-lose-schraube.md`
      expect(await createTicket(write, loose)).toEqual({ kind: 'created', path })
      expect(paths()).toEqual(['.scratch/alpha/spec.md', path, `.scratch/${folder}/spec.md`])
      expect(text(`.scratch/${folder}/spec.md`)).toBe(spec(title))
      const { features, tickets } = await board()
      expect(features.find(({ id }) => id === folder)).toMatchObject({ title, epic: '', withoutFeature: true })
      expect(features.find(({ id }) => id === 'alpha')).not.toHaveProperty('withoutFeature')
      expect(tickets).toMatchObject([{ path, feature: folder, number: '01', status: 'needs-triage' }])
    }
  )

  it.each([
    ['ohne-feature', 'Ohne Feature'],
    ['without-feature', 'Without feature'],
    ['loses', 'Umbenannt']
  ])('findet den vorhandenen Ordner %s am Marker', async (folder, title) => {
    const { write, paths } = setup({
      [`.scratch/${folder}/spec.md`]: spec(title),
      [`.scratch/${folder}/issues/02-alt.md`]: '# 02: Alt\n'
    })
    expect(await createTicket(write, loose)).toEqual({
      kind: 'created',
      path: `.scratch/${folder}/issues/03-lose-schraube.md`
    })
    expect(paths()).toHaveLength(3)
  })

  it('lässt einen fremden Ordner gleichen Namens in Ruhe', async () => {
    const { write, text } = setup({ '.scratch/Ohne-Feature/spec.md': '# Etwas anderes\n' })
    expect(await createTicket(write, loose)).toMatchObject({
      path: '.scratch/ohne-feature-2/issues/01-lose-schraube.md'
    })
    expect(text('.scratch/Ohne-Feature/spec.md')).toBe('# Etwas anderes\n')
  })

  it('sucht und legt im Basisordner der Prüfung an, nicht im offenen Ordner', async () => {
    const makeFolder = vi.fn<EnvironmentFiles['makeFolder']>(async () => ({ reason: 'denied' }))
    const { write } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' }, 'de', { makeFolder })
    const base = absolutePath('/pruefung')
    await createTicket(write, loose, { base, origin: {} as never, current: async () => true })
    expect(makeFolder).toHaveBeenCalledWith(base, '.scratch/ohne-feature')
  })

  it('legt bei zwei Tickets zugleich nur einen Ordner an', async () => {
    const { write, board } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' })
    await Promise.all([createTicket(write, loose), createTicket(write, loose)])
    const { features, tickets } = await board()
    expect(features.map(({ id }) => id)).toEqual(['alpha', 'ohne-feature'])
    expect(tickets.map(({ number }) => number)).toEqual(['01', '02'])
  })

  it('nennt den Grund, wenn spec.md nicht entsteht, und lässt keinen leeren Ordner zurück', async () => {
    const { write, memory } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' }, 'de', {
      createExclusive: async () => ({ reason: 'no-space' })
    })
    expect(await createTicket(write, loose)).toEqual({
      kind: 'failed',
      reason: 'no-space',
      entry: '.scratch/ohne-feature/spec.md',
      created: []
    })
    expect(memory.folders().has('.scratch/ohne-feature')).toBe(false)
  })

  it('nennt den Grund, wenn der Ordner nicht entsteht', async () => {
    const { write } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' }, 'de', {
      makeFolder: async () => ({ reason: 'denied' })
    })
    expect(await createTicket(write, loose)).toMatchObject({ kind: 'failed', reason: 'denied', created: [] })
  })

  it('legt nichts an, wenn das Feature „Ohne Feature“ eingestellt ist', async () => {
    const { write, paths } = setup({ '.scratch/ohne-feature/spec.md': `${spec('Ohne Feature')}\n**Status:** sunset\n` })
    expect(await createTicket(write, loose)).toEqual({ kind: 'invalid', reason: 'sunset' })
    expect(paths()).toHaveLength(1)
  })
})

describe('Import danach', () => {
  it.each(['de', 'en'] as const)(
    'nimmt denselben Ordner und legt keinen zweiten an (App danach: %s)',
    async (language) => {
      const first = setup({ '.scratch/alpha/spec.md': '# Alpha\n' })
      await createTicket(first.write, loose)
      const files = Object.fromEntries(first.paths().map((path) => [path, first.text(path)]))
      const { runImport, plan, board } = setup(files, language)
      expect((await runImport(await plan())).failed).toEqual([])
      const { features, tickets } = await board()
      expect(features.map(({ id }) => id)).toEqual(['alpha', 'ohne-feature'])
      expect(tickets.map(({ path }) => path)).toEqual([
        '.scratch/ohne-feature/issues/01-lose-schraube.md',
        '.scratch/ohne-feature/issues/02-einzeln.md'
      ])
    }
  )

  it('nimmt auch einen Ordner, der erst nach dem Plan entstand', async () => {
    const { write, plan, runImport, board, progress } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' })
    const planned = await plan()
    await createTicket(write, loose)
    expect((await runImport(planned)).failed).toEqual([])
    expect((await board()).tickets.map(({ number }) => number)).toEqual(['01', '02'])
    expect(progress).toHaveBeenLastCalledWith(2, 2)
  })

  it('überlässt einem Feature gleichen Titels seinen geplanten Ordner', async () => {
    const { plan, runImport, board } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' })
    const result = await runImport(await plan([sourceFile('Ohne Feature.md', { type: 'Feature' })]))
    expect(result.failed).toEqual([])
    const { features } = await board()
    expect(features.map(({ id, withoutFeature }) => [id, withoutFeature])).toEqual([
      ['alpha', undefined],
      ['ohne-feature', undefined],
      ['ohne-feature-2', true]
    ])
  })

  it('nennt den Grund an jeder Datei, wenn der Ordner nicht entsteht', async () => {
    const { plan, runImport } = setup({ '.scratch/alpha/spec.md': '# Alpha\n' }, 'de', {
      makeFolder: async () => ({ reason: 'denied' })
    })
    expect((await runImport(await plan())).failed).toEqual([
      { reason: 'denied', entry: '.scratch/ohne-feature/spec.md' },
      { reason: 'denied', entry: '.scratch/ohne-feature/issues/01-einzeln.md' }
    ])
  })
})
