import { describe, expect, it, vi } from 'vitest'
import { explorer } from '@src/shared/contract/explorer'
import { showEntryMenu } from '@src/main/explorer/context-menu'
import type { EntryMenuOffer } from '@src/shared/entry-menu-commands'
import type { SystemHost } from '@src/main/host'
import type { EntryKind, EnvironmentFiles, Resolved } from '@src/main/ports/environment-files'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { absolutePath, entryPath } from '@src/shared/brands'
import type { MenuHost, PopupEntry } from '@src/main/ports/menu-host'
import { fakePage } from '@tests/fakes/connection'

/** Die Umgebung: Ordner `src` und `web.html`, Dateien `a.md` und `b.html`. */
const kinds: Record<string, EntryKind> = { src: 'folder', 'a.md': 'file', 'b.html': 'file', 'web.html': 'folder' }
const files = {
  resolve: async (_environment: string, entry: unknown): Promise<Resolved> => {
    const path = absolutePath(`/u/${entry as string}`)
    return kinds[entry as string]
      ? { kind: 'entry', path, target: path, entry: entryPath(entry as string) }
      : { kind: 'absent', path }
  },
  kind: async (_environment: string, entry: string) => kinds[entry] ?? { reason: 'missing' as const }
} as unknown as EnvironmentFiles

it('öffnet die Importansicht am Ordner', async () => {
  expect((await menuFor('src', 'entry-import')).sent).toEqual([[explorer.importChosen.channel, 'src']])
})
const offer = { canInsert: false, canOpenBeside: true, inPane: false, newSession: false, newSessionFiles: 1 }

/** Zeigt das Menü, wählt `choose` (wenn es dasteht) und nennt die Kennungen und was die Seite bekam. */
async function menuFor(
  entry: string,
  choose?: string,
  paneLayout?: EntryMenuOffer['paneLayout'],
  paneTab?: EntryMenuOffer['paneTab']
) {
  const page = { ...fakePage(1), isClosed: () => false, send: vi.fn() } as unknown as Page
  let ids: string[] = []
  const menus: Pick<MenuHost, 'popup'> = {
    popup: async <Id extends string>(_page: unknown, entries: readonly PopupEntry<Id>[]) => {
      ids = entries.map(({ id }) => id)
      return entries.find(({ id }) => id === choose)?.id
    }
  }
  const parts = { files, host: 'win32' as const, system: {} as SystemHost, menus, claudeReady: () => false }
  await showEntryMenu(parts, absolutePath('/u'), entryPath(entry), { ...offer, paneLayout, paneTab }, page)
  await new Promise((resolve) => setTimeout(resolve, 0))
  return { ids, sent: vi.mocked(page.send).mock.calls }
}

describe('Rechtsklick-Menü im Explorer: „Terminal hier öffnen“ (terminal/46)', () => {
  it('steht an einem Ordner, auch ohne Claude Code, und schickt seinen Pfad zurück', async () => {
    const { ids, sent } = await menuFor('src', 'entry-terminal-here')
    expect(ids).toContain('entry-terminal-here')
    expect(sent).toEqual([[explorer.terminalChosen.channel, 'src']])
  })

  it('fehlt an einer Datei', async () => {
    const { ids } = await menuFor('a.md')
    expect(ids).not.toContain('entry-terminal-here')
    expect(ids).toContain('entry-copy-path')
    expect(ids).not.toContain('entry-move-pane')
    expect(ids).not.toContain('entry-balance-panes')
  })
})

describe('Rechtsklick-Menü im Explorer: „Im Studio öffnen“ (design-studio/08)', () => {
  it('steht an einer HTML-Datei und schickt ihren Pfad zurück', async () => {
    const { ids, sent } = await menuFor('b.html', 'entry-studio')
    expect(ids).toContain('entry-studio')
    expect(sent).toEqual([[explorer.studioChosen.channel, 'b.html']])
  })

  it('fehlt an anderen Dateien und an einem Ordner mit .html im Namen', async () => {
    expect((await menuFor('a.md')).ids).not.toContain('entry-studio')
    expect((await menuFor('web.html')).ids).not.toContain('entry-studio')
  })
})

describe('Feldaktionen im Dateikopf (app-rahmen/45)', () => {
  it('schickt die Verschiebeaktion mit dem Dateipfad an die Oberfläche', async () => {
    const { ids, sent } = await menuFor('a.md', 'entry-move-pane', 'free')
    expect(ids).toContain('entry-balance-panes')
    expect(sent).toEqual([[explorer.paneLayoutChosen.channel, { path: 'a.md', action: 'move' }]])
  })

  it('„In Tab verschieben …“ steht nur mit `paneTab` da und schickt die Aktion `tab` (app-rahmen/100)', async () => {
    expect((await menuFor('a.md')).ids).not.toContain('entry-move-tab')
    const { ids, sent } = await menuFor('a.md', 'entry-move-tab', undefined, true)
    expect(ids).toContain('entry-move-tab')
    expect(sent).toEqual([[explorer.paneLayoutChosen.channel, { path: 'a.md', action: 'tab' }]])
  })
})
