import { describe, expect, it, vi } from 'vitest'
import { explorer } from '@src/shared/contract/explorer'
import { showEntryMenu } from '@src/main/explorer/context-menu'
import type { SystemHost } from '@src/main/host'
import type { EntryKind, EnvironmentFiles, Resolved } from '@src/main/ports/environment-files'
import type { Page } from '@src/main/ports/page'
import { absolutePath, entryPath } from '@src/shared/brands'
import type { MenuHost, PopupEntry } from '@src/main/ports/menu-host'

/** Die Umgebung: Ordner `src`, Datei `a.md`. */
const kinds: Record<string, EntryKind> = { src: 'folder', 'a.md': 'file' }
const files = {
  resolve: async (_environment: string, entry: unknown): Promise<Resolved> => {
    const path = absolutePath(`/u/${entry as string}`)
    return kinds[entry as string]
      ? { kind: 'entry', path, target: path, entry: entryPath(entry as string) }
      : { kind: 'absent', path }
  },
  kind: async (_environment: string, entry: string) => kinds[entry] ?? { reason: 'missing' as const }
} as unknown as EnvironmentFiles

const offer = { canInsert: false, canOpenBeside: true, inPane: false, newSession: false, newSessionFiles: 1 }

/** Zeigt das Menü, wählt `choose` (wenn es dasteht) und nennt die Kennungen und was die Seite bekam. */
async function menuFor(entry: string, choose?: string) {
  const page = { id: 1, isDestroyed: () => false, send: vi.fn() } as unknown as Page
  let ids: string[] = []
  const menus: Pick<MenuHost, 'popup'> = {
    popup: async <Id extends string>(_page: unknown, entries: readonly PopupEntry<Id>[]) => {
      ids = entries.map(({ id }) => id)
      return entries.find(({ id }) => id === choose)?.id
    }
  }
  const parts = { files, host: 'win32' as const, system: {} as SystemHost, menus, claudeReady: () => false }
  await showEntryMenu(parts, absolutePath('/u'), entryPath(entry), offer, page)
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
  })
})
