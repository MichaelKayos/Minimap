/** Release-Dateien im Hauptprozess (releases/03): Lesen, Beobachten, Anlegen und Schreiben über Fakes der Ports. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath, entryPath, type AbsolutePath } from '@src/shared/brands'
import type { ReleaseChange, ReleaseFolder } from '@src/shared/releases/change'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createStateSource } from '@src/main/page/state-source'
import type { Connection } from '@src/main/ports/connection'
import { createReleases } from '@src/main/releases'
import { createWorkflowReader } from '@src/main/workflow/read'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { memoryFiles } from '@tests/fakes/memory-files'

const ROOT = absolutePath('/projekte/nordlicht')
const PLAN = '.scratch/releases/plan'
const settle = { timeout: 5_000 }
const decoder = new TextDecoder()

const file = (version: string, more = ''): string =>
  `---\nschema_version: 1\nversion: "${version}"\nname: "Alt" # Name\n${more}---\n\n# ${version}\n`

const scopes = createConnectionScopes(vi.fn())
let page: FakePage = fakePage(1)
afterEach(() => {
  scopes.endScopeOf(page)
  page = fakePage(1)
})

type State = ReleaseFolder & { revision: number }

/** Ohne `ready` schweigt der Wächter, bis der Test ihn meldet. */
function setUp(entries: Record<string, string | Uint8Array>, { ready = true } = {}) {
  const files = memoryFiles(entries)
  const watcher = fakeFileWatcher({ ready })
  const log = { error: vi.fn() }
  const boards = createStateSource<[AbsolutePath, Connection, { root: string }]>()
  const board = { root: '.scratch' }
  const releases = createReleases({
    files,
    watcher,
    log,
    scopeOf: scopes.scopeOf,
    rootOf: async () => board.root,
    onBoard: boards.on
  })
  const states = (): State[] => page.send.mock.calls.map(([, state]) => state as State)
  const text = (path: string): string | undefined => {
    const data = files.contents().get(path)
    return data && decoder.decode(data)
  }
  const put = (path: string, next: string) => files.writeText(ROOT, entryPath(path), next, 'any')
  const hashOf = async (version: string): Promise<string> => {
    const read = await files.readText(ROOT, entryPath(PLAN, `${version}.md`))
    return 'version' in read ? read.version : ''
  }
  const change = async (version: string, fields: ReleaseChange['fields']): Promise<ReleaseChange> => ({
    fileName: `${version}.md`,
    hash: await hashOf(version),
    fields
  })
  /** Beobachtet und wartet auf den ersten Stand. */
  const watched = async (): Promise<State> => {
    releases.watch(ROOT, page)
    await vi.waitFor(() => expect(states()).toHaveLength(1), settle)
    return states()[0]!
  }
  return { files, watcher, log, boards, board, releases, states, text, put, hashOf, change, watched }
}

describe('Release-Dateien lesen', () => {
  it('ein fehlender Ordner ergibt eine leere Liste, keinen Fehler', async () => {
    const parts = setUp({})
    expect(await parts.watched()).toEqual({ revision: 1, files: [], problem: null })
    expect(parts.log.error).not.toHaveBeenCalled()
  })

  it('je Datei Name, Pfad, Kennung und Stand, nach SemVer geordnet; nur *.md direkt im Ordner', async () => {
    const parts = setUp({
      [`${PLAN}/0.10.0.md`]: file('0.10.0'),
      [`${PLAN}/0.2.0.md`]: file('0.2.0', 'status: "fertig"\n'),
      [`${PLAN}/0.2.0-beta.1.md`]: file('0.2.0'),
      [`${PLAN}/notizen.md`]: '# Notizen\n',
      [`${PLAN}/0.3.0.md`]: new Uint8Array([0xff, 0xfe, 0]),
      [`${PLAN}/.versteckt.md`]: '',
      [`${PLAN}/bild.png`]: '',
      [`${PLAN}/alt/0.1.0.md`]: file('0.1.0')
    })
    const { files } = await parts.watched()
    expect(files.map(({ fileName, read }) => [fileName, read.state === 'invalid' ? read.reason : read.state])).toEqual([
      ['0.2.0-beta.1.md', 'version-mismatch'],
      ['0.2.0.md', 'partly-invalid'],
      ['0.3.0.md', 'unreadable'],
      ['0.10.0.md', 'valid'],
      ['notizen.md', 'no-frontmatter']
    ])
    expect(files[1]).toMatchObject({
      path: `${PLAN}/0.2.0.md`,
      hash: (await parts.change('0.2.0', {})).hash,
      read: { release: { version: '0.2.0', name: 'Alt' }, problems: [{ field: 'status', problem: 'invalid' }] }
    })
    expect(files[2]?.hash).toBeNull()
  })

  it('über 500 Dateien: liest die größten Versionen und sagt, dass welche fehlen', async () => {
    const versions = Array.from({ length: 502 }, (_, at) => `0.${at + 1}.0`)
    const parts = setUp({
      ...Object.fromEntries(versions.map((version) => [`${PLAN}/${version}.md`, file(version)])),
      [`${PLAN}/notizen.md`]: '# Notizen\n'
    })
    const { files, problem } = await parts.watched()
    expect(files).toHaveLength(500)
    expect([files[0]?.fileName, files.at(-1)?.fileName]).toEqual(['0.3.0.md', '0.502.0.md'])
    expect(problem).toBe('truncated')
  })

  it('über 500 Dateien: fehlt nur eine ohne Version im Namen, ist es dasselbe Problem', async () => {
    const versions = Array.from({ length: 500 }, (_, at) => `0.${at + 1}.0`)
    const parts = setUp({
      ...Object.fromEntries(versions.map((version) => [`${PLAN}/${version}.md`, file(version)])),
      [`${PLAN}/notizen.md`]: '# Notizen\n'
    })
    const { files, problem } = await parts.watched()
    expect(files.map(({ fileName }) => fileName)).toEqual(versions.map((version) => `${version}.md`))
    expect(problem).toBe('truncated')
  })

  it('ein Basisordner außerhalb der Umgebung und eine Datei an der Stelle des Ordners sind ein Problem', async () => {
    const outside = setUp({})
    outside.board.root = '../fremd'
    expect(await outside.watched()).toMatchObject({ files: [], problem: 'outside' })
    expect(outside.watcher.watches).toEqual([])
    scopes.endScopeOf(page)
    page = fakePage(1)
    expect(await setUp({ [PLAN]: 'Datei' }).watched()).toMatchObject({ files: [], problem: 'unreadable' })
  })
})

describe('Release-Dateien beobachten', () => {
  it('beobachtet nur den Ordner, Tiefe 0, nur *.md, und meldet eine Änderung mit höherem Zähler', async () => {
    const parts = setUp({ [`${PLAN}/0.1.0.md`]: file('0.1.0') })
    await parts.watched()
    const watch = parts.watcher.at(`${ROOT}/${PLAN}`)
    expect(watch?.rule).toEqual({ depth: 0, keep: [{ depth: 0, suffix: '.md' }] })
    await parts.put(`${PLAN}/0.2.0.md`, file('0.2.0'))
    watch?.touch('0.2.0.md')
    await vi.waitFor(() => expect(parts.states()).toHaveLength(2), settle)
    expect(parts.states()[1]).toMatchObject({
      revision: 2,
      files: [{ fileName: '0.1.0.md' }, { fileName: '0.2.0.md' }]
    })
  })

  it('ein zweites watch beendet das erste; der Zähler läuft weiter, ein älterer Stand kommt nicht mehr', async () => {
    const parts = setUp({})
    await parts.watched()
    parts.releases.watch(ROOT, page)
    await vi.waitFor(() => expect(parts.states()).toHaveLength(2), settle)
    expect(parts.states()[1]?.revision).toBe(2)
    expect(parts.watcher.watches.map(({ closed }) => closed)).toEqual([true, false])
  })

  it('endet ein watch noch vor dem ersten Lesen, bleibt kein Wächter und kein Stand übrig', async () => {
    const parts = setUp({})
    parts.releases.watch(ROOT, page)
    parts.releases.watch(ROOT, page)
    await vi.waitFor(() => expect(parts.states()).toHaveLength(1), settle)
    expect(parts.watcher.watches.filter(({ closed }) => !closed)).toHaveLength(1)
    parts.releases.unwatch(page)
    expect(parts.watcher.watches.every(({ closed }) => closed)).toBe(true)
  })

  it('zeigt das Board einen anderen Basisordner, ziehen Lesen und Wächter um', async () => {
    const parts = setUp({ [`${PLAN}/0.1.0.md`]: file('0.1.0'), 'docs/plan/releases/plan/0.9.0.md': file('0.9.0') })
    await parts.watched()
    parts.board.root = 'docs/plan'
    parts.boards.emit(ROOT, page, { root: 'docs/plan' })
    await vi.waitFor(() => expect(parts.states()).toHaveLength(2), settle)
    expect(parts.states()[1]?.files.map(({ fileName }) => fileName)).toEqual(['0.9.0.md'])
    expect(parts.watcher.at(`${ROOT}/${PLAN}`)).toBeUndefined()
    expect(parts.watcher.at(`${ROOT}/docs/plan/releases/plan`)).toBeDefined()
  })

  it('ein Fehler des Wächters steht im Protokoll', async () => {
    const parts = setUp({})
    await parts.watched()
    parts.watcher.watches[0]?.emit({ kind: 'error', message: 'kaputt' })
    expect(parts.log.error).toHaveBeenCalledTimes(1)
  })
})

describe('Nach eigenem Schreiben', () => {
  const release = { version: '0.1.0', name: 'Erstes', plannedReleaseDate: null }

  it('meldet jedes Fenster dieser Umgebung den neuen Stand, ohne auf den Wächter zu warten', async () => {
    const parts = setUp({}, { ready: false })
    const [second, other] = [fakePage(2), fakePage(3)]
    parts.releases.watch(ROOT, page)
    parts.releases.watch(ROOT, second)
    parts.releases.watch(absolutePath('/projekte/suedlicht'), other)
    await vi.waitFor(() => {
      for (const one of [page, second, other]) expect(one.send).toHaveBeenCalledTimes(1)
    }, settle)
    await parts.releases.create(ROOT, release)
    const names = (one: FakePage) =>
      (one.send.mock.lastCall?.[1] as State | undefined)?.files.map(({ fileName }) => fileName)
    await vi.waitFor(() => expect([names(page), names(second)]).toEqual([['0.1.0.md'], ['0.1.0.md']]), settle)

    await parts.releases.save(ROOT, [await parts.change('0.1.0', { name: 'Zweites' })])
    const renamed = { read: { release: { name: 'Zweites' } } }
    await vi.waitFor(() => expect(parts.states().at(-1)?.files[0]).toMatchObject(renamed), settle)
    expect(other.send).toHaveBeenCalledTimes(1)
    for (const one of [second, other]) scopes.endScopeOf(one)
  })

  it('liest auch nach `changed` neu; das Echo des Wächters meldet nichts Weiteres', async () => {
    const parts = setUp({ [`${PLAN}/0.1.0.md`]: file('0.1.0') }, { ready: false })
    await parts.watched()
    const change = await parts.change('0.1.0', { name: 'Eins' })
    await parts.put(`${PLAN}/0.1.0.md`, file('0.1.0', 'wiki: eigen\n'))
    expect(await parts.releases.save(ROOT, [change])).toMatchObject({ reason: 'changed' })
    const hash = await parts.hashOf('0.1.0')
    await vi.waitFor(() => expect(parts.states().at(-1)?.files[0]?.hash).toBe(hash), settle)
    const [count, list] = [parts.states().length, vi.spyOn(parts.files, 'list')]
    parts.watcher.at(`${ROOT}/${PLAN}`)?.touch('0.1.0.md')
    await vi.waitFor(() => expect(list).toHaveBeenCalled(), settle)
    await new Promise((done) => setTimeout(done, 20))
    expect(parts.states()).toHaveLength(count)
  })
})

describe('Release anlegen', () => {
  const release = { version: '0.1.0', name: 'Erstes', plannedReleaseDate: null }

  it('zeigt erst den Diff, legt dann Ordner und Datei an; releases/ ist danach kein Feature', async () => {
    const parts = setUp({ '.scratch/updates/spec.md': '# Updates\n' })
    const preview = await parts.releases.previewCreate(ROOT, release)
    expect('diff' in preview && preview.diff.hunks[0]?.lines.every(({ kind }) => kind === 'added')).toBe(true)
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBeUndefined()

    expect(await parts.releases.create(ROOT, release)).toEqual({ ok: true, fileName: '0.1.0.md' })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toMatch(/^---\nschema_version: 1\nversion: "0\.1\.0"\nname: "Erstes"\n/)
    const board = await createWorkflowReader()(parts.files, ROOT, '.scratch')
    expect(board.features.map(({ id }) => id)).toEqual(['updates'])
  })

  it('eine vorhandene Version ergibt exists und bleibt, wie sie ist', async () => {
    const parts = setUp({ [`${PLAN}/0.1.0.md`]: 'von Hand' })
    expect(await parts.releases.previewCreate(ROOT, release)).toEqual({ reason: 'exists' })
    expect(await parts.releases.create(ROOT, release)).toEqual({ reason: 'exists' })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe('von Hand')
  })

  it('zwei gleichzeitige Anlagen: eine gewinnt, die andere bekommt exists', async () => {
    const parts = setUp({})
    const both = await Promise.all([parts.releases.create(ROOT, release), parts.releases.create(ROOT, release)])
    expect(both).toEqual([{ ok: true, fileName: '0.1.0.md' }, { reason: 'exists' }])
  })

  it('ungültige Version, ungültiges Datum und ein Basisordner draußen schreiben nichts', async () => {
    const parts = setUp({})
    expect(await parts.releases.create(ROOT, { ...release, version: 'v1' })).toEqual({ reason: 'invalid-version' })
    expect(await parts.releases.create(ROOT, { ...release, plannedReleaseDate: 'bald' })).toEqual({
      reason: 'invalid-fields'
    })
    parts.board.root = '../fremd'
    expect(await parts.releases.create(ROOT, release)).toEqual({ reason: 'refused' })
    expect(parts.files.contents().size).toBe(0)
    expect(parts.files.folders().size).toBe(0)
  })
})

describe('Releases schreiben', () => {
  const two = { [`${PLAN}/0.1.0.md`]: file('0.1.0'), [`${PLAN}/0.2.0.md`]: file('0.2.0') }

  it('mehrere Dateien: je Datei ein Diff, dann geschrieben in der Reihenfolge des Aufrufers', async () => {
    const parts = setUp(two)
    const changes = [await parts.change('0.2.0', { name: 'Zwei' }), await parts.change('0.1.0', { name: 'Eins' })]
    const preview = await parts.releases.preview(ROOT, changes)
    const changed = ('diffs' in preview ? preview.diffs : []).map(({ fileName, diff }) => [
      fileName,
      ...diff.hunks.flatMap(({ lines }) => lines.filter(({ kind }) => kind !== 'context').map(({ text }) => text))
    ])
    expect(changed).toEqual([
      ['0.2.0.md', 'name: "Alt" # Name', 'name: "Zwei" # Name'],
      ['0.1.0.md', 'name: "Alt" # Name', 'name: "Eins" # Name']
    ])
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(file('0.1.0'))

    const update = vi.spyOn(parts.files, 'update')
    expect(await parts.releases.save(ROOT, changes)).toEqual({ ok: true })
    expect(update.mock.calls.map(([, entry]) => entry)).toEqual([`${PLAN}/0.2.0.md`, `${PLAN}/0.1.0.md`])
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(file('0.1.0').replace('Alt', 'Eins'))
  })

  it('hat sich eine von zwei Dateien geändert, schreibt es keine (changed)', async () => {
    const parts = setUp(two)
    const changes = [await parts.change('0.1.0', { name: 'Eins' }), await parts.change('0.2.0', { name: 'Zwei' })]
    await parts.put(`${PLAN}/0.2.0.md`, file('0.2.0', 'wiki: eigen\n'))
    expect(await parts.releases.preview(ROOT, changes)).toEqual({ reason: 'changed', fileName: '0.2.0.md' })
    expect(await parts.releases.save(ROOT, changes)).toEqual({ reason: 'changed', fileName: '0.2.0.md', written: [] })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(file('0.1.0'))
  })

  it('eine gelöschte Datei ergibt changed', async () => {
    const parts = setUp(two)
    const change = await parts.change('0.1.0', { name: 'Eins' })
    await parts.files.remove(ROOT, entryPath(PLAN, '0.1.0.md'))
    expect(await parts.releases.save(ROOT, [change])).toMatchObject({ reason: 'changed' })
  })

  it('taugt eine von zwei Änderungen nicht, schreibt es keine', async () => {
    const parts = setUp(two)
    const good = await parts.change('0.1.0', { name: 'Eins' })
    const bad = await parts.change('0.2.0', { releaseDate: '2027-02-30' })
    expect(await parts.releases.save(ROOT, [good, bad])).toEqual({
      reason: 'invalid-fields',
      fileName: '0.2.0.md',
      written: []
    })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(file('0.1.0'))
  })

  it('veröffentlicht, ungültig, doppelt genannt oder außerhalb des Ordners: je ein Grund', async () => {
    const released = 'status: "released"\nrelease_date: "2027-01-20"\n'
    const parts = setUp({
      ...{ [`${PLAN}/0.1.0.md`]: file('0.1.0', released), [`${PLAN}/0.2.0.md`]: '# Text\n' },
      [`${PLAN}/0.3.0.md`]: file('0.3.0')
    })
    const reason = async (...changes: ReleaseChange[]) => {
      const saved = await parts.releases.save(ROOT, changes)
      return 'reason' in saved ? saved.reason : 'ok'
    }
    expect(await reason(await parts.change('0.1.0', { name: 'Neu' }))).toBe('released')
    expect(await reason(await parts.change('0.1.0', { followUps: ['updates/07'] }))).toBe('ok')
    expect(await reason(await parts.change('0.2.0', { name: 'Neu' }))).toBe('invalid-file')
    const third = await parts.change('0.3.0', { name: 'Neu' })
    expect(await reason(third, third)).toBe('invalid-fields')
    expect(await reason({ ...third, fileName: '../../updates/spec.md' })).toBe('invalid-fields')
    parts.board.root = '../fremd'
    expect(await reason(third)).toBe('refused')
  })

  /** Das Schreiben von 0.2.0 scheitert; `meanwhile` läuft davor. */
  function failSecond(
    parts: ReturnType<typeof setUp>,
    meanwhile: () => Promise<unknown> = async () => undefined
  ): void {
    const { update } = parts.files
    vi.spyOn(parts.files, 'update').mockImplementation(async (environment, entry, ...rest) => {
      if (!entry.endsWith('0.2.0.md')) return update(environment, entry, ...(rest as unknown as [never, never]))
      await meanwhile()
      return { reason: 'locked' }
    })
  }

  it('scheitert bei einem Tausch die zweite Datei, steht die erste wieder da wie zuvor, und kein Eintrag fehlt', async () => {
    const scope = (id: string): string => `scope:\n  - ticket: "${id}"\n`
    const before = { a: file('0.1.0', scope('farm/01')), b: file('0.2.0', scope('farm/02')) }
    const parts = setUp({ [`${PLAN}/0.1.0.md`]: before.a, [`${PLAN}/0.2.0.md`]: before.b })
    const swapped = [
      await parts.change('0.1.0', { scope: [{ kind: 'ticket', id: 'farm/02' }] }),
      await parts.change('0.2.0', { scope: [{ kind: 'ticket', id: 'farm/01' }] })
    ]
    failSecond(parts)
    expect(await parts.releases.save(ROOT, swapped)).toEqual({ reason: 'failed', fileName: '0.2.0.md', written: [] })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(before.a)
    expect(parts.text(`${PLAN}/0.2.0.md`)).toBe(before.b)
  })

  it('nennt eine geschriebene Datei, die sich nicht zurücknehmen lässt, und überschreibt sie nicht', async () => {
    const parts = setUp(two)
    const changes = [await parts.change('0.1.0', { name: 'Eins' }), await parts.change('0.2.0', { name: 'Zwei' })]
    const foreign = file('0.1.0', 'wiki: eigen\n')
    failSecond(parts, () => parts.put(`${PLAN}/0.1.0.md`, foreign))
    expect(await parts.releases.save(ROOT, changes)).toEqual({
      reason: 'failed',
      fileName: '0.2.0.md',
      written: ['0.1.0.md']
    })
    expect(parts.text(`${PLAN}/0.1.0.md`)).toBe(foreign)
  })
})
