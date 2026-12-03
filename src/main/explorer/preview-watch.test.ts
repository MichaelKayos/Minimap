import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../tests/file-symlink'
import type { FilePreview } from '../../shared/explorer'
import type { WebContents } from 'electron'
import { endScopeOf } from '../ipc/window-scope'
import { showPreview, watchPreview } from './preview-watch'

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

function watch(path: string): void {
  close = watchPreview(environment, path, (preview) => seen.push(preview), 20)
}

/** Wartet, bis als Letztes dieser Text oder Grund kam. */
async function shows(expected: string): Promise<void> {
  await vi.waitFor(() => {
    const last = seen.at(-1)
    expect(
      last?.kind === 'text' ? last.text : last?.kind === 'unavailable' ? last.reason : last?.kind
    ).toBe(expected)
  })
}

const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 100))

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
    await rename(join(folder, 'entwurf'), join(folder, 'a.txt'))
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
    showPreview(environment, 'primary', 'a.txt', contents)
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    endScopeOf(contents)
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    // Länger als ein Prüfabstand.
    await new Promise((done) => setTimeout(done, 700))

    expect(send).toHaveBeenCalledTimes(1)
  })
})
