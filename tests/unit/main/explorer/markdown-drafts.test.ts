import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { readMarkdownDraft, writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'

const folder = absolutePath('/projekt')
const path = 'Plan.md'
const draft = { text: 'Ungespeichert', baseHash: 'h1' }
let home: string
const data = () => createAppData((file) => join(home, file))
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'minimap-drafts-'))
})
afterEach(() => rmSync(home, { recursive: true, force: true }))

describe('Lokale Markdown-Entwürfe', () => {
  it('behält nach Neustart den Stand getrennt je Umgebung und Datei', () => {
    const result = writeMarkdownDraft(data(), folder, { path, draft, expected: null })
    expect(result).toHaveProperty('revision')
    expect(readMarkdownDraft(data(), folder, path)).toEqual({ draft: { ...draft, ...result } })
    expect(readMarkdownDraft(data(), absolutePath('/zweites'), path)).toEqual({ draft: null })
    expect(readMarkdownDraft(data(), folder, 'Zwei.md')).toEqual({ draft: null })
  })

  it('verweigert konkurrierendes Ersetzen und Löschen ohne passenden Stand', () => {
    const first = writeMarkdownDraft(data(), folder, { path, draft, expected: null })
    if ('reason' in first) throw new Error('Sichern fehlgeschlagen')
    const second = writeMarkdownDraft(data(), folder, {
      path,
      draft: { ...draft, text: 'Neu' },
      expected: first.revision
    })
    expect(writeMarkdownDraft(data(), folder, { path, draft: null, expected: first.revision })).toEqual({
      reason: 'changed'
    })
    expect(writeMarkdownDraft(data(), folder, { path, draft, expected: null })).toEqual({ reason: 'changed' })
    expect(readMarkdownDraft(data(), folder, path)).toMatchObject({ draft: { text: 'Neu' } })
    if ('reason' in second) throw new Error('Sichern fehlgeschlagen')
    expect(writeMarkdownDraft(data(), folder, { path, draft: null, expected: second.revision })).toEqual({
      revision: null
    })
    expect(readMarkdownDraft(data(), folder, path)).toEqual({ draft: null })
  })

  it.each(['{', '{"version":999}', JSON.stringify({ [JSON.stringify([folder, path])]: { text: 3 } })])(
    'lässt unlesbare Daten unverändert: %s',
    (content) => {
      const file = join(home, APP_FILES.markdownDrafts)
      writeFileSync(file, content)
      expect(readMarkdownDraft(data(), folder, path)).toEqual({ reason: 'unavailable' })
      expect(writeMarkdownDraft(data(), folder, { path, draft, expected: null })).toEqual({ reason: 'unavailable' })
      expect(readFileSync(file, 'utf8')).toBe(content)
    }
  )

  it('meldet fehlenden Speicherplatz und behält die letzte Sicherung', () => {
    const failed = data()
    const first = writeMarkdownDraft(failed, folder, { path, draft, expected: null })
    if ('reason' in first) throw new Error('Sichern fehlgeschlagen')
    vi.spyOn(failed, 'setKey').mockImplementation(() => {
      throw new Error('ENOSPC')
    })
    expect(writeMarkdownDraft(failed, folder, { path, draft: null, expected: first.revision })).toEqual({
      reason: 'unavailable'
    })
    expect(readMarkdownDraft(data(), folder, path)).toMatchObject({ draft })
  })
})
