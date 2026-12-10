import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import type { FilePreview } from '../../../../src/shared/explorer'
import type { WebContents } from 'electron'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import { showPreview, watchPreview } from '../../../../src/main/explorer/preview-watch'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '../../../../src/main/ports/environment-files'

let environment: string
let seen: FilePreview[]
let close: (() => void) | undefined

beforeEach(async () => {
  environment = await realpath(await mkdtemp(join(tmpdir(), 'minimap-watch-')))
  seen = []
  close = undefined
})

afterEach(async () => {
  close?.()
  await rm(environment, { recursive: true, force: true })
})

/** Das Protokoll, das die Route sonst reicht. */
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())
const log = { error: vi.fn(), info: vi.fn() }

function watch(path: string): void {
  close = watchPreview(environmentFiles, environment, path, (preview) => seen.push(preview), log, 20)
}

/** Wartet, bis als Letztes dieser Text oder Grund kam. */
async function shows(expected: string): Promise<void> {
  await vi.waitFor(() => {
    const last = seen.at(-1)
    expect(last?.kind === 'text' ? last.text : last?.kind === 'unavailable' ? last.reason : last?.kind).toBe(expected)
  })
}

const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 100))

/**
 * Ersetzt eine Datei wie ein Editor. Unter Windows scheitert das mit EPERM, solange die Vorschau
 * das Ziel gerade liest; Editoren versuchen es dann kurz danach wieder.
 */
async function replace(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EPERM' || attempt === 10) throw error
      await new Promise((done) => setTimeout(done, 20))
    }
  }
}

describe('watchPreview', () => {
  it('meldet den Inhalt und jede Änderung, sonst nichts', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    watch('a.txt')
    await shows('eins')
    await pause()
    expect(seen).toHaveLength(1)

    // Gleiche Größe.
    await writeFile(join(environment, 'a.txt'), 'zwei')
    await shows('zwei')
  })

  it('folgt der Datei über Ersetzen, Löschen und Neuanlegen', async () => {
    const folder = join(environment, 'docs')
    await mkdir(folder)
    await writeFile(join(folder, 'a.txt'), 'alt')
    watch('docs/a.txt')
    await shows('alt')

    // So speichern viele Editoren.
    await writeFile(join(folder, 'entwurf'), 'neu')
    await replace(join(folder, 'entwurf'), join(folder, 'a.txt'))
    await shows('neu')

    await rm(folder, { recursive: true })
    await shows('missing')
    await mkdir(folder)
    await writeFile(join(folder, 'a.txt'), 'wieder da')
    await shows('wieder da')
  })

  it('merkt, wenn ein Verweis woanders hinzeigt', async ({ skip }) => {
    await writeFile(join(environment, 'eins.txt'), 'eins')
    await writeFile(join(environment, 'zwei.txt'), 'zwei')
    if (!(await tryFileSymlink(join(environment, 'eins.txt'), join(environment, 'verweis')))) {
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    }
    watch('verweis')
    await shows('eins')
    await rm(join(environment, 'verweis'))
    await symlink(join(environment, 'zwei.txt'), join(environment, 'verweis'))
    await shows('zwei')
    await rm(join(environment, 'verweis'))
    await symlink(tmpdir(), join(environment, 'verweis'))
    await shows('outside')
  })

  it('merkt, wenn das Ziel eines Verweises nach außen verschwindet', async ({ skip }) => {
    const away = await realpath(await mkdtemp(join(tmpdir(), 'minimap-away-')))
    try {
      await writeFile(join(away, 'ziel'), 'draußen')
      if (!(await tryFileSymlink(join(away, 'ziel'), join(environment, 'verweis')))) {
        skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
      }
      watch('verweis')
      await shows('outside')
      await rm(join(away, 'ziel'))
      await shows('missing')
      await writeFile(join(away, 'ziel'), 'wieder')
      await shows('outside')
    } finally {
      await rm(away, { recursive: true, force: true })
    }
  })

  it('meldet nach dem Schließen nichts mehr', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    watch('a.txt')
    await shows('eins')
    close?.()
    await writeFile(join(environment, 'a.txt'), 'zwei')
    await pause()
    expect(seen).toHaveLength(1)
  })
})

describe('showPreview', () => {
  it('sieht nach dem Ende des Fenster-Bereichs nicht mehr nach', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    const send = vi.fn()
    const contents = { isDestroyed: () => false, send } as unknown as WebContents
    showPreview(environmentFiles, environment, 'p1', 'a.txt', contents, scopes.scopeOf, log)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    scopes.endScopeOf(contents)
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    // Länger als ein Prüfabstand.
    await new Promise((done) => setTimeout(done, 700))

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('hält je Feld einen Wächter und räumt ihn ab, wenn das Feld schließt (app-rahmen/46)', async () => {
    await writeFile(join(environment, 'a.txt'), 'eins')
    await writeFile(join(environment, 'b.txt'), 'B')
    const send = vi.fn()
    const contents = { isDestroyed: () => false, send } as unknown as WebContents
    const slotsOf = (path: string): unknown[] =>
      send.mock.calls
        .filter(([, update]) => (update as { path: string }).path === path)
        .map(([, update]) => (update as { slot: string }).slot)
    showPreview(environmentFiles, environment, 'p1', 'a.txt', contents, scopes.scopeOf, log)
    showPreview(environmentFiles, environment, 'p7', 'b.txt', contents, scopes.scopeOf, log)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
    expect(slotsOf('a.txt')).toEqual(['p1'])
    expect(slotsOf('b.txt')).toEqual(['p7'])

    // Das Feld p7 schließt: Die Oberfläche meldet es ohne Pfad.
    showPreview(environmentFiles, environment, 'p7', undefined, contents, scopes.scopeOf, log)
    await writeFile(join(environment, 'b.txt'), 'B, länger')
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    await vi.waitFor(() => expect(slotsOf('a.txt')).toEqual(['p1', 'p1']))
    await new Promise((done) => setTimeout(done, 700))
    expect(slotsOf('b.txt')).toEqual(['p7'])
    scopes.endScopeOf(contents)
  })
})

/**
 * Leistungsvertrag (technik/167): So oft fragt eine offene Vorschau den Stand
 * einer unveränderten Datei ab. Gezählt mit falscher Uhr, ohne Zeit zu messen.
 * Vorher: 120 je Minute (alle 500 ms). Jetzt: 500 ms in den ersten 5 s nach
 * einer Änderung, 1 s bis 30 s, danach 2 s.
 */
describe('Leistungsvertrag: Abfragen je Minute einer unveränderten Vorschau', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('höchstens 50 in der ersten Minute, 30 in jeder weiteren; eine Änderung gilt sofort wieder im Grundabstand', async () => {
    vi.useFakeTimers()
    let stamp = 'eins'
    const stat = vi.fn(async () => ({ kind: 'file', identity: 'i', stamp, executable: false, writable: true }))
    const files = {
      stat,
      writing: () => ({ busy: false, stamp: 0 }),
      readBytes: async () => ({ reason: 'missing' })
    } as unknown as EnvironmentFiles
    const shown: FilePreview[] = []
    close = watchPreview(files, '/umgebung', 'a.txt', (preview) => shown.push(preview), log)

    await vi.advanceTimersByTimeAsync(60_000 - 1)
    expect(stat).toHaveBeenCalledTimes(50)
    expect(shown).toHaveLength(1)

    stat.mockClear()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(stat).toHaveBeenCalledTimes(30)

    // Nach einer Änderung kommt sie nach höchstens einem langen Abstand, danach wieder alle 500 ms.
    stamp = 'zwei'
    await vi.advanceTimersByTimeAsync(2_000)
    expect(shown).toHaveLength(2)
    stat.mockClear()
    await vi.advanceTimersByTimeAsync(2_000)
    expect(stat).toHaveBeenCalledTimes(4)
  })
})
