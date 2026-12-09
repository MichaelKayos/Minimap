import { describe, expect, it } from 'vitest'
import { provideEnvironmentFiles } from '../../../../src/main/environment-files'
import { readWorkflow } from '../../../../src/main/workflow/read'
import { memoryFiles } from '../../../fakes/memory-files'

describe('Board einlesen gegen Dateien im Speicher (technik/110)', () => {
  it('liest Features und Tickets ohne Dateisystem', async () => {
    provideEnvironmentFiles(memoryFiles({
      '.scratch/a/spec.md': '---\ntitle: Alpha\n---\n# Egal\n',
      '.scratch/a/issues/01-eins.md': '# 01: Eins\n\n**What to build:** Etwas.\n\n**Status:** ready-for-agent\n',
      '.scratch/a/issues/notiz.md': '# keine Nummer',
      '.scratch/c/readme.md': '# kein Feature'
    }))
    const snapshot = await readWorkflow('/gibt/es/nicht', '.scratch')
    expect(snapshot.problem).toBeUndefined()
    expect(snapshot.features.map(({ id, title }) => ({ id, title }))).toEqual([{ id: 'a', title: 'Alpha' }])
    expect(snapshot.tickets.map(({ path, status }) => ({ path, status }))).toEqual([{ path: '.scratch/a/issues/01-eins.md', status: 'ready-for-agent' }])
  })

  it('meldet einen fehlenden Basisordner', async () => {
    provideEnvironmentFiles(memoryFiles({}))
    expect((await readWorkflow('/x', '.scratch')).problem).toBe('missing')
  })
})
