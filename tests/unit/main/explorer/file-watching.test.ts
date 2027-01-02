/** Ordnern und Dateien einer Umgebung folgen, je Abonnent und ohne Fenster (dateien/95). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFileWatchings } from '@src/main/explorer'
import type { FolderListing, PreviewRead } from '@src/main/ports/file-watching'
import { absolutePath, entryPath } from '@src/shared/brands'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fileWatchingServices } from '@tests/fakes/file-watching-services'

const root = absolutePath('/u')
const docs = entryPath('docs')
const owner = { kind: 'owner' } as const

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())
/** Lässt alles Anstehende laufen, auch die Sammelzeit und den nächsten Blick auf eine Datei. */
const settle = () => vi.advanceTimersByTimeAsync(1_000)

/** Dateien im Speicher, in die Minimap gerade nicht selbst schreibt. */
const filesWith = (contents: Record<string, string>) =>
  Object.assign(memoryFiles(contents), { writing: () => ({ busy: false, stamp: 0 }) })

function setup(contents: Record<string, string> = { 'docs/a.md': '# A', 'docs/b.md': '# B', 'src/x.ts': 'x' }) {
  const files = filesWith(contents)
  const watcher = fakeFileWatcher()
  const log = { error: vi.fn() }
  const service = createFileWatchings({ files, watcher, log })(root)
  const open = () => watcher.watches.filter(({ closed }) => !closed).length
  const write = (path: string, text: string) => files.writeText(root, entryPath(path), text, 'any')
  return { files, watcher, service, open, write, log }
}
const names = (listings: FolderListing[]) => listings.map(({ entries }) => entries?.map(({ name }) => name))

describe('Ordner', () => {
  it('zwei Abonnenten teilen sich einen Wächter; nach dem letzten Abmelden bleibt keiner', async () => {
    const { service, watcher, open, write } = setup()
    const [first, second]: [FolderListing[], FolderListing[]] = [[], []]
    const one = service.for(owner).folder(docs, (listing) => first.push(listing))
    const two = service.for({ kind: 'external' }).folder(docs, (listing) => second.push(listing))
    const beside = service.for(owner).folder(entryPath('src'), () => {})
    await settle()
    expect(watcher.watches).toHaveLength(2)
    expect([names(first), names(second)]).toEqual([[['a.md', 'b.md']], [['a.md', 'b.md']]])

    await write('docs/c.md', '# C')
    watcher.at('/u/docs')?.touch('c.md')
    await settle()
    expect([names(first).at(-1), names(second).at(-1)]).toEqual([
      ['a.md', 'b.md', 'c.md'],
      ['a.md', 'b.md', 'c.md']
    ])

    one.dispose()
    one.dispose()
    expect(open()).toBe(2)
    await write('docs/d.md', '# D')
    watcher.at('/u/docs')?.touch('d.md')
    await settle()
    expect([first.length, second.length]).toEqual([2, 3])
    two.dispose()
    beside.dispose()
    expect(open()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    // Wer danach kommt, bekommt einen neuen Wächter.
    service.for(owner).folder(docs, () => {})
    expect(open()).toBe(1)
  })

  it('ein fehlender Ordner kommt ohne Einträge an, und ein werfender Abonnent hält den anderen nicht auf', async () => {
    const { service, log } = setup()
    const seen: FolderListing[] = []
    service.for(owner).folder(entryPath('fehlt'), () => {
      throw new Error('kaputt')
    })
    service.for(owner).folder(entryPath('fehlt'), (listing) => seen.push(listing))
    await settle()
    expect(seen).toEqual([{ folder: 'fehlt' }])
    expect(log.error).toHaveBeenCalled()
  })
})

describe('Datei', () => {
  it('kommt je Abonnent mit Inhalt und jeder Änderung, ohne ein Feld', async () => {
    const { service, write } = setup()
    const [first, second]: [PreviewRead[], PreviewRead[]] = [[], []]
    const one = service.for(owner).file(entryPath('docs/a.md'), (preview) => first.push(preview))
    service.for(owner).file(entryPath('docs/a.md'), (preview) => second.push(preview))
    await settle()
    expect(first).toMatchObject([{ kind: 'text', text: '# A' }])
    one.dispose()
    await write('docs/a.md', '# Neu')
    await settle()
    expect(first).toHaveLength(1)
    expect(second.at(-1)).toMatchObject({ kind: 'text', text: '# Neu' })
  })
})

it('endet die Umgebung, enden Wächter und Zeitgeber aller Abonnenten', async () => {
  let open = [root]
  const watcher = fakeFileWatcher()
  const services = fileWatchingServices({ files: filesWith({ 'docs/a.md': '# A' }), watcher }, () => open)
  const signal = new AbortController().signal
  const service = services.until(signal, 'fileWatching', { caller: { kind: 'external' }, environment: root })
  if ('reason' in service) throw new Error(service.reason)
  const heard = vi.fn()
  service.folder(docs, heard)
  service.file(entryPath('docs/a.md'), heard)
  await settle()
  expect(heard).toHaveBeenCalledTimes(2)
  expect(vi.getTimerCount()).toBe(1)
  open = []
  services.environmentClosed()
  expect(watcher.watches.map(({ closed }) => closed)).toEqual([true])
  expect(vi.getTimerCount()).toBe(0)
  await settle()
  expect(heard).toHaveBeenCalledTimes(2)
})

it('nach dem Ende der Umgebung beginnt kein Abonnement mehr, auch nicht über einen noch gehaltenen Dienst', async () => {
  let open = [root]
  const watcher = fakeFileWatcher()
  const services = fileWatchingServices({ files: filesWith({ 'docs/a.md': '# A' }), watcher }, () => open)
  const target = { caller: { kind: 'external' }, environment: root } as const
  const service = services.until(new AbortController().signal, 'fileWatching', target)
  if ('reason' in service) throw new Error(service.reason)
  open = []
  services.environmentClosed()
  const heard = vi.fn()
  service.folder(docs, heard).dispose()
  service.folder(docs, heard)
  service.file(entryPath('docs/a.md'), heard)
  await settle()
  expect(heard).not.toHaveBeenCalled()
  expect(watcher.watches).toEqual([])
  expect(vi.getTimerCount()).toBe(0)
})

it('eine Datei aus einem Worktree hängt an der Umgebung des Abonnenten, auch wenn der Worktree als eigene schließt', async () => {
  const tree = absolutePath('/u/baum')
  let open = [root, tree]
  const files = filesWith({ 'docs/a.md': '# A' })
  const services = fileWatchingServices({ files }, () => open)
  const until = (environment: typeof root) => {
    const service = services.until(new AbortController().signal, 'fileWatching', { caller: owner, environment })
    if ('reason' in service) throw new Error(service.reason)
    return service
  }
  const [seen, own]: [PreviewRead[], PreviewRead[]] = [[], []]
  until(root).file(entryPath('docs/a.md'), (preview) => seen.push(preview), tree)
  until(tree).file(entryPath('docs/a.md'), (preview) => own.push(preview))
  await settle()
  open = [root]
  services.environmentClosed()
  await files.writeText(tree, entryPath('docs/a.md'), '# Neu', 'any')
  await settle()
  expect(seen).toMatchObject([{ text: '# A' }, { text: '# Neu' }])
  expect(own).toHaveLength(1)
  open = []
  services.environmentClosed()
  expect(vi.getTimerCount()).toBe(0)
})
