import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
/**
 * Überschneidung von Quelle und Basisordner (Spec anforderungen-importieren,
 * Entscheidung 9) auf echten Ordnern: aufgelöst über Verweise und, wo das
 * System sie nicht unterscheidet, über Groß- und Kleinschreibung.
 */
import { mkdir, symlink } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nodeMarkdownSource } from '@src/main/adapters/node-files/markdown-source'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { importOverlap } from '@src/main/workflow/import-overlap'
import { pathPlatformFor } from '@src/shared/path-containment'
import { memoryAppData } from '@tests/fakes/app-data'
import { memoryMarkdownSource } from '@tests/fakes/markdown-source'
import { environment, temp, useWorkflowEnvironment } from './workflow.testutil'

useWorkflowEnvironment()

const platform = pathPlatformFor(process.platform)
const parts = (markdownSource = nodeMarkdownSource) => ({
  boardConfig: jsonBoardConfig(memoryAppData().appData),
  files: environmentFiles,
  markdownSource
})

describe('importOverlap', () => {
  it('eine Junction auf den Basisordner oder die Umgebung überschneidet sich, auch wenn der Basisordner noch fehlt', async () => {
    const link = join(temp, `link-${Date.now()}`)
    await symlink(environment, link, 'junction')
    expect(await importOverlap(parts(), environment, link, platform)).toBe('overlaps')
    expect(await importOverlap(parts(), environment, join(link, '.scratch'), platform)).toBe('overlaps')
  })

  it('ein Ordner neben der Umgebung überschneidet sich nicht', async () => {
    const beside = join(temp, `daneben-${Date.now()}`)
    await mkdir(beside)
    expect(await importOverlap(parts(), environment, beside, platform)).toBeUndefined()
  })

  it.runIf(process.platform === 'win32')('andere Schreibweise desselben Ordners überschneidet sich', async () => {
    expect(await importOverlap(parts(), environment, environment.toUpperCase(), platform)).toBe('overlaps')
    expect(await importOverlap(parts(), environment, join(environment, '.SCRATCH'), platform)).toBe('overlaps')
  })

  it('lässt sich eine Seite nicht auflösen, lehnt die Prüfung ab, statt „außerhalb“ zu sagen', async () => {
    const source = memoryMarkdownSource({}, { '/quelle': null })
    expect(await importOverlap(parts(source), environment, '/quelle', platform)).toBe('unresolved')
    expect(await importOverlap(parts(nodeMarkdownSource), environment, 'relativ', platform)).toBe('unresolved')
  })
})
