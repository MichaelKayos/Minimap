import { mkdir, mkdtemp, realpath, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tryFileSymlink } from '../../../file-symlink'
import type { FilePreview } from '../../../../src/shared/explorer'
import type { WebContents } from 'electron'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import { framedUpdates, showPreview, watchPreview } from '../../../../src/main/explorer/preview-watch'
import { createPreviewTickets } from '../../../../src/main/explorer/preview-tickets'
import { frameAddressOf, frameUrl } from '../../../../src/shared/preview-frame'
import { environmentFiles } from '../../../../src/main/adapters/node-files/text-files'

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
const tickets = createPreviewTickets()
const { targetOf } = tickets

function watch(path: string): void {
  close = watchPreview(environmentFiles, environment, path, (preview) => seen.push(preview), log, 20)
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
    showPreview({ files: environmentFiles, environmentPath: environment, slot: 'primary', entry: 'a.txt', contents, scopeOf: scopes.scopeOf, log, tickets })
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))

    scopes.endScopeOf(contents)
    await writeFile(join(environment, 'a.txt'), 'zwei, länger')
    // Länger als ein Prüfabstand.
    await new Promise((done) => setTimeout(done, 700))

    expect(send).toHaveBeenCalledTimes(1)
  })

  /** Die Adresse des Rahmens im letzten Update an die Seite. */
  function lastFrameUrl(send: ReturnType<typeof vi.fn>): string | undefined {
    const update = send.mock.calls.at(-1)?.[1] as { preview: FilePreview } | undefined
    return update?.preview.kind === 'text' ? update.preview.frameUrl : undefined
  }

  it('beendet das Ticket einer HTML-Datei mit dem Wechsel der Datei und mit dem Fenster-Bereich', async () => {
    await writeFile(join(environment, 'a.html'), '<p>a</p>')
    await writeFile(join(environment, 'b.html'), '<p>b</p>')
    const send = vi.fn()
    const contents = { isDestroyed: () => false, send } as unknown as WebContents

    showPreview({ files: environmentFiles, environmentPath: environment, slot: 'primary', entry: 'a.html', contents, scopeOf: scopes.scopeOf, log, tickets })
    await vi.waitFor(() => expect(lastFrameUrl(send)).toBeDefined())
    const first = lastFrameUrl(send)!
    expect(targetOf(first)).toEqual({ environmentPath: environment, slot: 'primary', entry: 'a.html' })

    showPreview({ files: environmentFiles, environmentPath: environment, slot: 'primary', entry: 'b.html', contents, scopeOf: scopes.scopeOf, log, tickets })
    expect(targetOf(first)).toBeUndefined()
    await vi.waitFor(() => expect(lastFrameUrl(send)).not.toContain(frameAddressOf(first)!.ticket))
    const second = lastFrameUrl(send)!
    expect(targetOf(second)?.entry).toBe('b.html')

    scopes.endScopeOf(contents)
    expect(targetOf(second)).toBeUndefined()
  })
})

describe('framedUpdates', () => {
  const text = (body: string): FilePreview => ({ kind: 'text', text: body, truncated: false, hash: body })

  it('gibt Updates einer HTML-Datei mit derselben Adresse und steigender Version weiter', () => {
    const shown: FilePreview[] = []
    const updates = framedUpdates(tickets, { environmentPath: environment, slot: 'primary', entry: 'seite.html' }, (preview) => shown.push(preview))
    updates.show(text('eins'))
    updates.show({ kind: 'unavailable', reason: 'missing' })
    updates.show(text('zwei'))

    const [first, gone, again] = shown
    const urlOf = (preview: FilePreview | undefined): string | undefined => (preview?.kind === 'text' ? preview.frameUrl : undefined)
    const ticket = frameAddressOf(urlOf(first)!)!.ticket
    expect(urlOf(first)).toBe(frameUrl(ticket, 1))
    expect(gone).toEqual({ kind: 'unavailable', reason: 'missing' })
    expect(urlOf(again)).toBe(frameUrl(ticket, 3))
    expect(targetOf(urlOf(again)!)?.entry).toBe('seite.html')

    updates.dispose()
    expect(targetOf(urlOf(again)!)).toBeUndefined()
  })

  it('gibt Updates anderer Dateien unverändert weiter', () => {
    const shown: FilePreview[] = []
    const updates = framedUpdates(tickets, { environmentPath: environment, slot: 'primary', entry: 'notiz.md' }, (preview) => shown.push(preview))
    updates.show(text('# Notiz'))
    expect(shown).toEqual([text('# Notiz')])
    updates.dispose()
  })
})
