import { absolutePath } from '@src/shared/brands'
import { createEnvironmentFile } from '@src/main/environment/environment-file'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection } from '@src/main/ports/connection'
import type { EnvironmentFileState } from '@src/shared/environment-file/model'
import { EMPTY_FIELDS } from '@src/shared/environment-file/model'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeFileWatcher } from '../../../fakes/file-watcher'
import { memoryFiles } from '../../../fakes/memory-files'

const ROOT = absolutePath('/projekte/nordlicht')
const scopes = createConnectionScopes(vi.fn())
const log = { error: vi.fn() }
const settle = { timeout: 5_000 }
const decoder = new TextDecoder()

const FILE = '---\nversion: 1\nname: Nordlicht # Name\nwiki: eigen\n---\n\nText bleibt.\n'

function setUp(entries: Record<string, string>) {
  const files = memoryFiles(entries)
  const watcher = fakeFileWatcher()
  const states: { revision: number; state: EnvironmentFileState }[] = []
  const page = {
    id: 'window-1',
    kind: 'window',
    isClosed: () => false,
    send: (_channel: string, value: { revision: number; state: EnvironmentFileState }) => states.push(value)
  } as unknown as WindowConnection
  const environmentFile = createEnvironmentFile({ files, watcher, scopeOf: scopes.scopeOf, log })
  const text = (): string | undefined => {
    const data = files.contents().get('ENVIRONMENT.md')
    return data && decoder.decode(data)
  }
  return { files, watcher, states, page, environmentFile, text }
}

let ended: WindowConnection | undefined
afterEach(() => {
  if (ended) scopes.endScopeOf(ended)
  ended = undefined
})

describe('ENVIRONMENT.md beobachten', () => {
  it('meldet den Stand sofort und nach einer Änderung, beobachtet nur die Datei im Wurzelordner', async () => {
    const parts = setUp({ 'ENVIRONMENT.md': FILE })
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    expect(parts.states[0]?.state).toMatchObject({ state: 'valid', fields: { name: 'Nordlicht' }, invalid: [] })
    const watch = parts.watcher.at(ROOT)
    expect(watch?.rule).toEqual({ depth: 0, keep: [{ depth: 0, name: 'ENVIRONMENT.md' }] })

    await parts.files.writeText(ROOT, 'ENVIRONMENT.md' as never, '# ohne Kopf\n', 'any')
    watch?.touch('ENVIRONMENT.md')
    await vi.waitFor(() => expect(parts.states).toHaveLength(2), settle)
    expect(parts.states[1]).toMatchObject({ revision: 2, state: { state: 'invalid', problem: 'no-head' } })
  })

  it('ein zweites watch beendet die erste Beobachtung des Fensters', async () => {
    const parts = setUp({})
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    parts.environmentFile.watch(ROOT, parts.page)
    expect(parts.watcher.watches.map((watch) => watch.closed)).toEqual([true, false])
    await vi.waitFor(() => expect(parts.states.at(-1)?.state).toEqual({ state: 'missing' }), settle)
  })

  it('unwatch beendet Wächter und Lesen des Fensters', async () => {
    const parts = setUp({})
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    parts.environmentFile.unwatch(parts.page)
    expect(parts.watcher.watches.map((watch) => watch.closed)).toEqual([true])
  })
})

describe('ENVIRONMENT.md schreiben', () => {
  it('schlägt Felder aus dem Ordner vor', async () => {
    const parts = setUp({ 'PRODUCT.md': '#', 'docs/adr/0001.md': '#', '.scratch/a/issues/1.md': '#' })
    expect(await parts.environmentFile.proposal(ROOT)).toEqual({
      name: 'nordlicht',
      docs: { product: 'PRODUCT.md', decisions: 'docs/adr' },
      backlog: '.scratch',
      whiteboards: null,
      setup: []
    })
  })

  it('legt an, nach Vorschau; ein zweites Anlegen überschreibt nicht', async () => {
    const parts = setUp({})
    const change = { fields: { ...EMPTY_FIELDS, name: 'Nordlicht' }, version: null }
    const preview = await parts.environmentFile.preview(ROOT, change)
    expect('diff' in preview && preview.diff.hunks[0]?.lines.every((line) => line.kind === 'added')).toBe(true)
    expect(await parts.environmentFile.save(ROOT, change)).toEqual({ ok: true })
    expect(parts.text()).toBe('---\nversion: 1\nname: Nordlicht\n---\n\n# Nordlicht\n')
    expect(await parts.environmentFile.save(ROOT, change)).toEqual({ reason: 'exists' })
  })

  it('ändert nur die Felder gegen den gelesenen Stand; ein anderer Stand bleibt', async () => {
    const parts = setUp({ 'ENVIRONMENT.md': FILE })
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    const read = parts.states[0]?.state
    const version = read?.state === 'valid' ? read.version : ''
    const change = {
      fields: { ...EMPTY_FIELDS, name: 'Polarlicht', backlog: '.scratch', whiteboards: 'docs/Skizzen' },
      version
    }
    const preview = await parts.environmentFile.preview(ROOT, change)
    expect(
      'diff' in preview && preview.diff.hunks.flatMap((hunk) => hunk.lines.filter((l) => l.kind !== 'context'))
    ).toEqual([
      expect.objectContaining({ kind: 'removed', text: 'name: Nordlicht # Name' }),
      expect.objectContaining({ kind: 'added', text: 'name: Polarlicht # Name' }),
      expect.objectContaining({ kind: 'added', text: 'backlog: .scratch' }),
      expect.objectContaining({ kind: 'added', text: 'whiteboards: docs/Skizzen' })
    ])
    expect(await parts.environmentFile.save(ROOT, change)).toEqual({ ok: true })
    expect(parts.text()).toBe(
      '---\nversion: 1\nname: Polarlicht # Name\nwiki: eigen\nbacklog: .scratch\nwhiteboards: docs/Skizzen\n---\n\nText bleibt.\n'
    )
    expect(await parts.environmentFile.save(ROOT, change)).toEqual({ reason: 'changed' })
    expect(await parts.environmentFile.preview(ROOT, change)).toEqual({ reason: 'changed' })
  })

  it('schreibt keinen Kopf, der danach zu lang zum Lesen wäre', async () => {
    const long = FILE.replace('eigen', 'x'.repeat(32_000))
    const parts = setUp({ 'ENVIRONMENT.md': long })
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    const read = parts.states[0]?.state
    const version = read?.state === 'valid' ? read.version : ''
    const fields = { ...EMPTY_FIELDS, setup: Array.from({ length: 30 }, () => 'y'.repeat(200)) }
    expect(await parts.environmentFile.save(ROOT, { fields, version })).toEqual({ reason: 'invalid-head' })
    expect(parts.text()).toBe(long)
  })

  it('ungültige Felder und eine Datei ohne Kopf schreibt es nicht', async () => {
    const parts = setUp({ 'ENVIRONMENT.md': '# Nur Text\n' })
    const fields = { ...EMPTY_FIELDS, backlog: '../draußen' }
    expect(await parts.environmentFile.save(ROOT, { fields, version: null })).toEqual({ reason: 'invalid-fields' })
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    const read = parts.states[0]?.state
    const version = read?.state === 'invalid' ? read.version : null
    expect(await parts.environmentFile.save(ROOT, { fields: EMPTY_FIELDS, version })).toEqual({
      reason: 'invalid-head'
    })
    expect(parts.text()).toBe('# Nur Text\n')
  })

  /** Liest den Stand des Fensters und gibt seine Fassung. */
  async function versionOf(parts: ReturnType<typeof setUp>): Promise<string | null> {
    ended = parts.page
    parts.environmentFile.watch(ROOT, parts.page)
    await vi.waitFor(() => expect(parts.states).toHaveLength(1), settle)
    const read = parts.states[0]?.state
    return read && read.state !== 'missing' ? read.version : null
  }

  it('eine ungültige Datei (Alias, andere Fassung) schreibt es nicht, auch mit ihrer Fassung', async () => {
    for (const head of ['name: &a Nord\nbacklog: *a\n', 'version: 2\nname: Nord\n']) {
      const file = '---\n' + head + '---\n'
      const parts = setUp({ 'ENVIRONMENT.md': file })
      const version = await versionOf(parts)
      const change = { fields: { ...EMPTY_FIELDS, name: 'Süd' }, version }
      expect(await parts.environmentFile.save(ROOT, change)).toEqual({ reason: 'invalid-head' })
      expect(parts.text()).toBe(file)
      scopes.endScopeOf(parts.page)
    }
  })

  it('ein ungültig gelesenes Feld, das der Entwurf leer lässt, bleibt in der Datei', async () => {
    const long = 'x'.repeat(250)
    const parts = setUp({ 'ENVIRONMENT.md': '---\nversion: 1\nname: ' + long + '\n---\n' })
    const version = await versionOf(parts)
    const change = { fields: { ...EMPTY_FIELDS, setup: ['npm install'] }, version }
    expect(await parts.environmentFile.save(ROOT, change)).toEqual({ ok: true })
    expect(parts.text()).toBe('---\nversion: 1\nname: ' + long + '\nsetup:\n  - npm install\n---\n')
  })
})
