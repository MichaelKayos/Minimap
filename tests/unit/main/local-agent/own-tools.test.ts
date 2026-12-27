import { describe, expect, it } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import { createToolRegistry, ownTools, type ToolResult, type ToolStep } from '@src/main/local-agent'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeTextSearch, lineMatch } from '@tests/fakes/text-search'

const folder = '/arbeit' as AbsolutePath
const decoder = new TextDecoder()

function setup(entries: Record<string, string> = {}) {
  const files = memoryFiles(entries)
  const search = fakeTextSearch()
  const registry = createToolRegistry(ownTools({ files, search }))
  const call = (name: string, input: unknown): Promise<ToolStep> => registry.call(name, input, { folder })
  const content = (path: string): string | undefined => {
    const data = files.contents().get(path)
    return data && decoder.decode(data)
  }
  return { files, search, call, content }
}

const result = (step: ToolStep): ToolResult => {
  if (step.kind !== 'result') throw new Error(`erwartet ein Ergebnis, kam ${step.kind}`)
  return step.result
}

const approval = (step: ToolStep) => {
  if (step.kind !== 'approval') throw new Error(`erwartet eine Freigabe, kam ${JSON.stringify(step.result)}`)
  return step
}

describe('read_file (G14)', () => {
  it('liest mit Zeilennummern, auch über einen absoluten Pfad im Arbeitsordner', async () => {
    const { call } = setup({ 'src/a.ts': 'eins\nzwei\n' })
    expect(result(await call('read_file', { path: 'src/a.ts' }))).toEqual({ text: '1\teins\n2\tzwei' })
    expect(result(await call('read_file', { path: './src/a.ts', offset: 2 }))).toEqual({ text: '2\tzwei' })
    expect(result(await call('read_file', { path: '/arbeit/src/a.ts', limit: 1 }))).toMatchObject({
      text: expect.stringMatching(/^1\teins\n\(lines 1-1 of 2/)
    })
  })

  it('liest einen Ausschnitt einer Datei über 1 MB und sagt, dass mehr folgt', async () => {
    const big = Array.from({ length: 80_000 }, (_, index) => `z${index + 1} ${'x'.repeat(20)}`).join('\n')
    const { call } = setup({ 'gross.txt': big })
    const shown = result(await call('read_file', { path: 'gross.txt', offset: 70_000, limit: 2 })) as { text: string }
    expect(shown.text.split('\n')).toEqual([
      `70000\tz70000 ${'x'.repeat(20)}`,
      `70001\tz70001 ${'x'.repeat(20)}`,
      '(lines 70000-70001 of 80000; read on with offset=70002)'
    ])
  })

  it('weist Pfade außerhalb ab, ohne den Port zu fragen', async () => {
    const { call } = setup({ 'a.txt': 'x' })
    for (const path of ['../a.txt', 'src/../../a.txt', '/etc/passwd', 'C:\\Windows\\win.ini']) {
      expect(result(await call('read_file', { path }))).toEqual({ reason: 'outside' })
    }
  })

  it('gibt die Gründe des Ports weiter', async () => {
    const { call } = setup({ 'src/a.ts': 'x' })
    expect(result(await call('read_file', { path: 'fehlt.ts' }))).toEqual({ reason: 'missing' })
    expect(result(await call('read_file', { path: 'src' }))).toEqual({ reason: 'not-a-file' })
    expect(result(await call('read_file', { path: '.' }))).toEqual({ reason: 'not-a-file' })
    expect(result(await call('read_file', { path: 'src/a.ts', offset: 5 }))).toEqual({
      reason: 'offset-out-of-range'
    })
  })
})

describe('list_dir (G14)', () => {
  it('nennt eine Ebene, Ordner zuerst und mit /, ohne .git und was .gitignore ausschließt', async () => {
    const { call } = setup({
      '.gitignore': 'dist/\n*.log\n',
      'src/.gitignore': 'gen/\n!keep.log\n',
      'README.md': '',
      'debug.log': '',
      '.git/HEAD': '',
      'dist/out.js': '',
      'src/a.ts': '',
      'src/gen/x.ts': '',
      'src/keep.log': '',
      'src/drop.log': '',
      'src/deep/b.ts': ''
    })
    expect(result(await call('list_dir', {}))).toEqual({ text: 'src/\n.gitignore\nREADME.md' })
    expect(result(await call('list_dir', { path: 'src' }))).toEqual({
      text: 'deep/\n.gitignore\na.ts\nkeep.log'
    })
  })

  it('zeigt einen ausdrücklich genannten ignorierten Ordner ganz', async () => {
    const { call } = setup({ '.gitignore': 'dist/\n', 'dist/out.js': '' })
    expect(result(await call('list_dir', { path: 'dist' }))).toEqual({ text: 'out.js' })
  })

  it('kürzt lange Ordner und meldet Dateien und Fehlendes als Grund', async () => {
    const many = Object.fromEntries(Array.from({ length: 320 }, (_, index) => [`f${index}.txt`, '']))
    const { call } = setup({ ...many, 'leer/.gitkeep': '' })
    const text = (result(await call('list_dir', { path: '' })) as { text: string }).text.split('\n')
    expect(text).toHaveLength(301)
    expect(text.at(-1)).toBe('(21 more entries not shown)')
    expect(result(await call('list_dir', { path: 'f1.txt' }))).toEqual({ reason: 'not-a-folder' })
    expect(result(await call('list_dir', { path: 'nichts' }))).toEqual({ reason: 'missing' })
    expect(result(await call('list_dir', { path: '..' }))).toEqual({ reason: 'outside' })
  })
})

describe('search (G14)', () => {
  it('sucht im Arbeitsordner und nennt Datei und Zeile', async () => {
    const { call, search } = setup()
    const pending = call('search', { pattern: 'todo' })
    await Promise.resolve()
    const run = search.runs[0]!
    expect(run.run).toMatchObject({ root: folder, query: 'todo', perFile: 5 })
    run.emit(lineMatch('src/a.ts', 3, '  // TODO aufräumen', 'todo'))
    run.end()
    expect(result(await pending)).toEqual({ text: 'src/a.ts:3: // TODO aufräumen' })
  })

  it('hört nach 50 Treffern auf und sagt es', async () => {
    const { call, search } = setup()
    const pending = call('search', { pattern: 'x' })
    await Promise.resolve()
    const run = search.runs[0]!
    for (let file = 0; file < 20; file++) {
      run.emit(...Array.from({ length: 3 }, (_, line) => lineMatch(`f${file}.ts`, line + 1, 'x', 'x')))
    }
    const lines = (result(await pending) as { text: string }).text.split('\n')
    expect(run.run.signal.aborted).toBe(true)
    expect(lines).toHaveLength(51)
    expect(lines.at(-1)).toMatch(/^\(stopped after 50 matches/)
  })

  it('behält mit path nur Treffer darunter', async () => {
    const { call, search } = setup({ 'src/a.ts': 'x', 'srcx/b.ts': 'x' })
    const pending = call('search', { pattern: 'x', path: 'src' })
    await new Promise((resolve) => setTimeout(resolve, 0))
    const run = search.runs[0]!
    run.emit(lineMatch('srcx/b.ts', 1, 'x', 'x'), lineMatch('src/a.ts', 1, 'x', 'x'), lineMatch('b.ts', 1, 'x', 'x'))
    run.end()
    expect(result(await pending)).toEqual({ text: 'src/a.ts:1: x' })
  })

  it('meldet keine Treffer, fehlendes ripgrep und einen fehlenden path', async () => {
    const { call, search } = setup()
    const none = call('search', { pattern: 'x' })
    await Promise.resolve()
    search.runs[0]!.end()
    expect(result(await none)).toEqual({ text: 'No matches.' })
    const missing = call('search', { pattern: 'x' })
    await Promise.resolve()
    search.runs[1]!.end({ reason: 'rg-missing' })
    expect(result(await missing)).toEqual({ reason: 'search-unavailable' })
    expect(result(await call('search', { pattern: 'x', path: 'nichts' }))).toEqual({ reason: 'missing' })
    expect(result(await call('search', { pattern: 'x', path: '../x' }))).toEqual({ reason: 'outside' })
  })
})

describe('edit_file (G14, G16)', () => {
  it('zeigt erst den Diff und schreibt erst mit apply', async () => {
    const { call, content } = setup({ 'a.txt': 'eins\nzwei\ndrei\n' })
    const step = approval(await call('edit_file', { path: 'a.txt', old: 'zwei', new: '2' }))
    expect(step.preview).toEqual({
      entry: 'a.txt',
      diff: '--- a/a.txt\n+++ b/a.txt\n@@ -1,3 +1,3 @@\n eins\n-zwei\n+2\n drei'
    })
    expect(content('a.txt')).toBe('eins\nzwei\ndrei\n')
    expect(await step.apply()).toEqual({ text: 'Edited a.txt.' })
    expect(content('a.txt')).toBe('eins\n2\ndrei\n')
  })

  it('weist mehrdeutiges und fehlendes old ab, ohne Freigabe', async () => {
    const { call } = setup({ 'a.txt': 'x x' })
    expect(result(await call('edit_file', { path: 'a.txt', old: 'x', new: 'y' }))).toEqual({
      reason: 'old-ambiguous'
    })
    expect(result(await call('edit_file', { path: 'a.txt', old: 'z', new: 'y' }))).toEqual({
      reason: 'old-not-found'
    })
    expect(result(await call('edit_file', { path: 'b.txt', old: 'z', new: 'y' }))).toEqual({ reason: 'missing' })
  })

  it('schreibt nicht, wenn sich die Datei seit der Vorschau geändert hat', async () => {
    const { call, files, content } = setup({ 'a.txt': 'alt' })
    const step = approval(await call('edit_file', { path: 'a.txt', old: 'alt', new: 'neu' }))
    await files.writeText(folder, 'a.txt' as never, 'fremd', 'any')
    expect(await step.apply()).toEqual({ reason: 'changed' })
    expect(content('a.txt')).toBe('fremd')
  })

  it('bearbeitet Dateien bis 10 MiB; darüber `too-large`', async () => {
    const mib = 1024 * 1024
    const { call, content } = setup({
      'gross.txt': 'x'.repeat(2 * mib) + '\nalt\n',
      'riesig.txt': 'x'.repeat(10 * mib + 1)
    })
    const step = approval(await call('edit_file', { path: 'gross.txt', old: 'alt', new: 'neu' }))
    expect(await step.apply()).toEqual({ text: 'Edited gross.txt.' })
    expect(content('gross.txt')?.endsWith('\nneu\n')).toBe(true)
    expect(result(await call('edit_file', { path: 'riesig.txt', old: 'x', new: 'y' }))).toEqual({ reason: 'too-large' })
  })
})

describe('write_file (G14, G16)', () => {
  it('legt eine neue Datei erst mit apply an', async () => {
    const { call, content } = setup({ 'src/a.ts': '' })
    const step = approval(await call('write_file', { path: 'src/neu.ts', content: 'export {}\n' }))
    expect(step.preview?.diff).toBe('--- /dev/null\n+++ b/src/neu.ts\n@@ -0,0 +1,1 @@\n+export {}')
    expect(content('src/neu.ts')).toBeUndefined()
    expect(await step.apply()).toEqual({ text: 'Created src/neu.ts.' })
    expect(content('src/neu.ts')).toBe('export {}\n')
  })

  it('weist eine vorhandene Datei und einen fehlenden Ordner ab', async () => {
    const { call } = setup({ 'a.txt': 'x', 'src/b.ts': '' })
    expect(result(await call('write_file', { path: 'a.txt', content: 'y' }))).toEqual({ reason: 'exists' })
    expect(result(await call('write_file', { path: 'src', content: 'y' }))).toEqual({ reason: 'exists' })
    expect(result(await call('write_file', { path: 'neu/c.ts', content: 'y' }))).toEqual({ reason: 'missing' })
    expect(result(await call('write_file', { path: 'a.txt/c.ts', content: 'y' }))).toEqual({
      reason: 'not-a-folder'
    })
  })

  it('überschreibt nicht, was zwischen Vorschau und apply entstand', async () => {
    const { call, files, content } = setup()
    const step = approval(await call('write_file', { path: 'neu.txt', content: 'meins' }))
    await files.writeText(folder, 'neu.txt' as never, 'fremd', 'absent')
    expect(await step.apply()).toEqual({ reason: 'exists' })
    expect(content('neu.txt')).toBe('fremd')
  })
})
