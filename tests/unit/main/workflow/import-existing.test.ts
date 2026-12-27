/**
 * Der Bestand für einen Import (workflow-board/60, Spec Entscheidung 1),
 * vollständig gelesen: auch hinter den Grenzen des Boards und in Tickets, die
 * das Board nicht lesen kann. Eine eigene Grenze oder ein unlesbarer Ordner
 * lehnt ab, statt still weniger zu kennen.
 */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { EXISTING_LIMITS, readImportExisting } from '@src/main/workflow/import-existing'
import { put, useWorkflowEnvironment, write, environment } from './workflow.testutil'

useWorkflowEnvironment()

const ticket = (source: string) => `---\nimported_from: "${source}"\n---\n\n# Titel\n\n**Status:** needs-triage\n`
const limits = { ...EXISTING_LIMITS }
afterEach(() => Object.assign(EXISTING_LIMITS, limits))

describe('readImportExisting', { timeout: 60_000 }, () => {
  it('liest alle Tickets, auch mehr als das Board (2000) und mehr als 500 Features', async () => {
    const writes: Promise<void>[] = []
    for (let feature = 0; feature < 501; feature++) {
      writes.push(put(`.scratch/f${feature}/spec.md`, `---\ntitle: "F${feature}"\n---\n`))
    }
    await Promise.all(writes)
    const tickets: Promise<void>[] = []
    for (let index = 0; index < 2001; index++) {
      const number = String((index % 4) + 1).padStart(2, '0')
      tickets.push(put(`.scratch/f${Math.floor(index / 4)}/issues/${number}-t.md`, ticket(`q/${index}.md`)))
    }
    await Promise.all(tickets)
    const existing = await readImportExisting(write())
    if ('reason' in existing) throw new Error(existing.reason)
    expect(existing.importedFrom).toHaveLength(2001)
    expect(existing.featureFolders).toHaveLength(501)
  })

  it('ein unlesbares Ticket zählt mit seiner Nummer, ohne Herkunft', async () => {
    await put('.scratch/f/spec.md', '---\ntitle: "F"\n---\n')
    await put('.scratch/f/issues/01-a.md', ticket('q/a.md'))
    await put('.scratch/f/issues/07-kaputt.md', '')
    await writeFile(join(environment, '.scratch/f/issues/07-kaputt.md'), Buffer.from([0xff, 0x00, 0xfe]))
    const existing = await readImportExisting(write())
    if ('reason' in existing) throw new Error(existing.reason)
    expect(existing.lastNumbers).toEqual({ f: 7 })
    expect(existing.importedFrom).toEqual(['q/a.md'])
  })

  it('über der eigenen Grenze: too-many-existing statt eines Teils', async () => {
    await put('.scratch/f/issues/01-a.md', ticket('q/a.md'))
    await put('.scratch/f/issues/02-b.md', ticket('q/b.md'))
    EXISTING_LIMITS.tickets = 1
    expect(await readImportExisting(write())).toEqual({ reason: 'too-many-existing' })
  })

  it('ein Ordner, der sich nicht lesen lässt: existing-unreadable', async () => {
    await put('.scratch/f/issues/01-a.md', ticket('q/a.md'))
    const files: EnvironmentFiles = {
      ...environmentFiles,
      list: async (env, folder, options) =>
        folder.endsWith('issues') ? { reason: 'failed' } : environmentFiles.list(env, folder, options)
    }
    expect(await readImportExisting(write({ files }))).toEqual({ reason: 'existing-unreadable' })
  })

  it('ohne Basisordner: nichts, kein Grund', async () => {
    const existing = await readImportExisting(write())
    expect(existing).toMatchObject({ featureFolders: [], importedFrom: [] })
  })
})
