import { absolutePath, entryPath } from '@src/shared/brands'
import { beforeEach, describe, expect, it } from 'vitest'
import { createWorkflowReader, type ReadWorkflow } from '@src/main/workflow/read'
import { memoryFiles } from '../../../fakes/memory-files'

/** Je Fall ein neuer Leser: Das Gedächtnis gehört zu ihm, nicht zum Modul (architecture/94). */
let readWorkflow: ReadWorkflow
beforeEach(() => {
  readWorkflow = createWorkflowReader()
})

describe('Board einlesen gegen Dateien im Speicher (architecture/53)', () => {
  it('liest Features und Tickets ohne Dateisystem', async () => {
    const files = memoryFiles({
      '.scratch/a/spec.md': '---\ntitle: Alpha\n---\n# Egal\n',
      '.scratch/a/issues/01-eins.md': '# 01: Eins\n\n**What to build:** Etwas.\n\n**Status:** ready-for-agent\n',
      '.scratch/a/issues/notiz.md': '# keine Nummer',
      '.scratch/c/readme.md': '# kein Feature'
    })
    const snapshot = await readWorkflow(files, absolutePath('/gibt/es/nicht'), '.scratch')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.features.map(({ id, title }) => ({ id, title }))).toEqual([{ id: 'a', title: 'Alpha' }])
    expect(snapshot.tickets.map(({ path, status }) => ({ path, status }))).toEqual([
      { path: '.scratch/a/issues/01-eins.md', status: 'ready-for-agent' }
    ])
  })

  it('meldet einen fehlenden Basisordner', async () => {
    expect((await readWorkflow(memoryFiles({}), absolutePath('/x'), '.scratch')).problem).toBe('missing')
  })

  it('erkennt Änderungen von außen trotz des Gedächtnisses: geändert, gelöscht, neu, Spezifikation (workflow-board/54)', async () => {
    const ticket = (title: string): string =>
      `# 01: ${title}\n\n**What to build:** Etwas.\n\n**Status:** ready-for-agent\n`
    const files = memoryFiles({
      '.scratch/a/spec.md': '---\ntitle: Alpha\n---\n',
      '.scratch/a/issues/01-eins.md': ticket('Eins'),
      '.scratch/a/issues/02-zwei.md': ticket('Zwei')
    })
    const read = (): ReturnType<ReadWorkflow> => readWorkflow(files, absolutePath('/env'), '.scratch')
    const titles = async (): Promise<string[]> => (await read()).tickets.map(({ title }) => title)
    expect(await titles()).toEqual(['Eins', 'Zwei'])

    await files.writeText(absolutePath('/env'), entryPath('.scratch/a/issues/01-eins.md'), ticket('Neu'), 'any')
    await files.writeText(absolutePath('/env'), entryPath('.scratch/a/issues/03-drei.md'), ticket('Drei'), 'absent')
    expect(await titles()).toEqual(['Neu', 'Zwei', 'Drei'])

    await files.writeText(absolutePath('/env'), entryPath('.scratch/a/spec.md'), '---\ntitle: Beta\n---\n', 'any')
    expect((await read()).features[0]?.title).toBe('Beta')
  })
})
