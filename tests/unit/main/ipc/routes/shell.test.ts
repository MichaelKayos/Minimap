import { describe, expect, it, vi } from 'vitest'
import { shell } from '@src/shared/contract/shell'
import type { Page } from '@src/main/ports/page'
import { absolutePath, entryPath } from '@src/shared/brands'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { routeShell } from '@src/main/ipc/routes/shell'
import type { Terminals } from '@src/main/terminal'
import { createWindowScopes } from '@src/main/page/window-scope'
import type { EntryKind, Resolved } from '@src/main/ports/environment-files'
import { routeHarness } from '@tests/support/route-harness'

const command = { file: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe', args: [], env: {}, name: 'pwsh' }
const environment = { name: 'Nordlicht', path: absolutePath('D:\\nordlicht') } as OpenEnvironment

/** Die Umgebung `D:\nordlicht`: Ordner `src` und `docs`, Datei `README.md`, Verweis `nach-src` auf `src`, `raus` nach draußen. */
const entries: Record<string, { kind: EntryKind; target?: string }> = {
  src: { kind: 'folder' },
  docs: { kind: 'folder' },
  'README.md': { kind: 'file' },
  'nach-src': { kind: 'folder', target: 'D:\\nordlicht\\src' }
}
const files = {
  resolve: vi.fn(async (_environment: string, entry: unknown): Promise<Resolved> => {
    if (entry === 'raus') return { kind: 'link', path: absolutePath('D:\\nordlicht\\raus'), to: 'outside' }
    if (entry === '../anderswo') return { kind: 'outside' }
    const found = entries[entry as string]
    const path = absolutePath(`D:\\nordlicht\\${entry as string}`)
    return found
      ? {
          kind: 'entry',
          path,
          target: found.target === undefined ? path : absolutePath(found.target),
          entry: entryPath(entry as string)
        }
      : { kind: 'absent', path }
  }),
  kind: vi.fn(async (_environment: string, entry: string) => entries[entry]?.kind ?? { reason: 'missing' as const })
}

/** Die Worktrees der Umgebung, wie Git sie nennt: einer neben dem Ordner, einer darin. */
const noteUsed = vi.fn()
const rootsOf = vi.fn((environmentPath: string): readonly string[] =>
  environmentPath === 'D:\\nordlicht'
    ? ['D:\\nordlicht.worktrees\\board-12', 'D:\\nordlicht\\.claude\\worktrees\\a']
    : []
)

function harness(environmentOf: (page: Page) => OpenEnvironment | null) {
  const terminals = {
    openShell: vi.fn((_page: Page, _id: string, _size: unknown, { command: chosen, cwd }) => ({
      shell: chosen.name as string,
      folder: cwd as string
    })),
    writeShell: vi.fn(),
    resizeShell: vi.fn(),
    ackShell: vi.fn(),
    shellPrograms: vi.fn<Terminals['shellPrograms']>(async () => []),
    shellsOf: vi.fn(() => [{ shellId: '2', shell: 'zsh', folder: '/u/src', ended: true }]),
    forgetShell: vi.fn(),
    closeShell: vi.fn(),
    numberShell: vi.fn(),
    renameShell: vi.fn()
  }
  const scopes = createWindowScopes(vi.fn())
  const route = routeHarness<Page>((router) =>
    routeShell(router, {
      platform: { shellTerminal: () => command },
      terminals,
      registry: { environmentOf },
      files,
      scopeOf: scopes.scopeOf,
      worktrees: { rootsOf, noteUsed },
      pathPlatform: 'win32'
    })
  )
  return { route, terminals, scopes }
}

const page = { id: 7, isDestroyed: () => false } as Page

it('öffnet die Shell im Wurzelordner der Umgebung des Fensters und nennt Shell und Ordner (terminal/42)', async () => {
  const { route, terminals } = harness(() => environment)
  const size = { cols: 90, rows: 30 }
  expect(await route.call(shell.open, { shellId: 's1', size }, page)).toEqual({
    ok: true,
    shell: 'pwsh',
    folder: 'D:\\nordlicht'
  })
  expect(terminals.openShell).toHaveBeenCalledExactlyOnceWith(page, 's1', size, { command, cwd: 'D:\\nordlicht' })
})

describe('„Terminal hier öffnen“: ein Ordner der Umgebung (terminal/46)', () => {
  const size = { cols: 80, rows: 24 }

  it('startet die Shell im Ordner und nennt ihn', async () => {
    const { route, terminals } = harness(() => environment)
    expect(await route.call(shell.open, { shellId: 's1', size, folder: 'src' }, page)).toEqual({
      ok: true,
      shell: 'pwsh',
      folder: 'D:\\nordlicht\\src'
    })
    expect(terminals.openShell).toHaveBeenCalledExactlyOnceWith(page, 's1', size, {
      command,
      cwd: 'D:\\nordlicht\\src'
    })
  })

  it('folgt einem Verweis auf einen Ordner drinnen', async () => {
    const { route, terminals } = harness(() => environment)
    await route.call(shell.open, { shellId: 's1', size, folder: 'nach-src' }, page)
    expect(terminals.openShell).toHaveBeenCalledExactlyOnceWith(page, 's1', size, {
      command,
      cwd: 'D:\\nordlicht\\src'
    })
  })

  it.each(['README.md', 'fehlt', 'raus', '../anderswo'])(
    'lehnt „%s“ ab, ohne eine Shell zu starten',
    async (folder) => {
      const { route, terminals } = harness(() => environment)
      expect(await route.call(shell.open, { shellId: 's1', size, folder }, page)).toEqual({
        ok: false,
        reason: 'no-folder'
      })
      expect(terminals.openShell).not.toHaveBeenCalled()
    }
  )

  it('lädt die Seite beim Prüfen neu, startet für sie keine Shell', async () => {
    const { route, terminals, scopes } = harness(() => environment)
    const call = route.call(shell.open, { shellId: 's1', size, folder: 'src' }, page)
    scopes.endScopeOf(page)
    expect(await call).toEqual({ ok: false, reason: 'no-environment' })
    expect(terminals.openShell).not.toHaveBeenCalled()
  })
})

describe('„Im Terminal öffnen“: ein Worktree der Umgebung (worktree-management/22)', () => {
  const size = { cols: 80, rows: 24 }

  it('startet die Shell im Ordner des Worktrees, wie Git ihn nennt', async () => {
    const { route, terminals } = harness(() => environment)
    expect(
      await route.call(shell.open, { shellId: 's1', size, worktree: 'D:\\nordlicht.worktrees\\board-12' }, page)
    ).toEqual({ ok: true, shell: 'pwsh', folder: 'D:\\nordlicht.worktrees\\board-12' })
    expect(terminals.openShell).toHaveBeenCalledExactlyOnceWith(page, 's1', size, {
      command,
      cwd: 'D:\\nordlicht.worktrees\\board-12'
    })
    expect(rootsOf).toHaveBeenCalledWith('D:\\nordlicht')
    // Ab jetzt nie mehr der halbe Worktree aus diesem Lauf (Q42).
    expect(noteUsed).toHaveBeenCalledWith('D:\\nordlicht', 'D:\\nordlicht.worktrees\\board-12')
  })

  it('erkennt denselben Ordner in anderer Schreibweise und startet in der Schreibweise von Git', async () => {
    const { route, terminals } = harness(() => environment)
    await route.call(shell.open, { shellId: 's1', size, worktree: 'd:/Nordlicht/.claude/worktrees/a/' }, page)
    expect(terminals.openShell).toHaveBeenCalledExactlyOnceWith(page, 's1', size, {
      command,
      cwd: 'D:\\nordlicht\\.claude\\worktrees\\a'
    })
  })

  it.each(['D:\\anderswo', 'D:\\nordlicht.worktrees', 'D:\\nordlicht.worktrees\\board-12\\src', 'D:\\nordlicht'])(
    'lehnt „%s“ ab, ohne eine Shell zu starten: kein Worktree der Umgebung',
    async (worktree) => {
      const { route, terminals } = harness(() => environment)
      expect(await route.call(shell.open, { shellId: 's1', size, worktree }, page)).toEqual({
        ok: false,
        reason: 'no-folder'
      })
      expect(terminals.openShell).not.toHaveBeenCalled()
    }
  )

  it('lehnt einen leeren Pfad schon am Vertrag ab', async () => {
    const { route, terminals } = harness(() => environment)
    await expect(route.call(shell.open, { shellId: 's1', size, worktree: '' }, page)).rejects.toThrow()
    expect(terminals.openShell).not.toHaveBeenCalled()
  })
})

it('ohne Umgebung startet keine Shell, das Ergebnis nennt den Grund', async () => {
  const { route, terminals } = harness(() => null)
  expect(await route.call(shell.open, { shellId: 's1', size: { cols: 80, rows: 24 } }, page)).toEqual({
    ok: false,
    reason: 'no-environment'
  })
  expect(terminals.openShell).not.toHaveBeenCalled()
})

it('reicht Tippen, Größe und Bestätigung mit dem Fenster weiter: Der Lebenszyklus prüft den Besitz', () => {
  const { route, terminals } = harness(() => environment)
  route.send(shell.write, { shellId: 's1', data: 'dir\r' }, page)
  route.send(shell.resize, { shellId: 's1', size: { cols: 100, rows: 40 } }, page)
  route.send(shell.ack, { shellId: 's1', chars: 5_000 }, page)
  expect(terminals.ackShell).toHaveBeenCalledExactlyOnceWith(page, 's1', 5_000)
  expect(terminals.writeShell).toHaveBeenCalledExactlyOnceWith(page, 's1', 'dir\r')
  expect(terminals.resizeShell).toHaveBeenCalledExactlyOnceWith(page, 's1', { cols: 100, rows: 40 })
})

it('lehnt eine leere oder zu lange Nummer ab', async () => {
  const { route, terminals } = harness(() => environment)
  await expect(route.call(shell.open, { shellId: '', size: { cols: 80, rows: 24 } }, page)).rejects.toThrow()
  await expect(
    route.call(shell.open, { shellId: 'x'.repeat(65), size: { cols: 80, rows: 24 } }, page)
  ).rejects.toThrow()
  expect(terminals.openShell).not.toHaveBeenCalled()
})

it('läuft ein Programm? fragt nur nach der Shell dieses Fensters (terminal/49)', async () => {
  const { route, terminals } = harness(() => environment)
  terminals.shellPrograms.mockResolvedValueOnce([
    { owner: page, shellId: 's1', program: { running: true, command: 'npm run dev' } }
  ])
  expect(await route.call(shell.program, { shellId: 's1' }, page)).toEqual({ running: true, command: 'npm run dev' })
  expect(terminals.shellPrograms).toHaveBeenCalledExactlyOnceWith({ owner: page, shellId: 's1' })
})

it('eine Shell, die nicht offen ist, hat kein Programm', async () => {
  const { route } = harness(() => environment)
  expect(await route.call(shell.program, { shellId: 'weg' }, page)).toEqual({ running: false })
})

it('eine Shell, die schon läuft, prüft ihren Ordner nicht noch einmal: Er kann inzwischen fehlen (terminal/46, 48)', async () => {
  const { route, terminals } = harness(() => environment)
  terminals.shellsOf.mockReturnValueOnce([{ shellId: '7', shell: 'pwsh', folder: 'D:\\nordlicht\\weg', ended: false }])
  terminals.openShell.mockReturnValueOnce({ shell: 'pwsh', folder: 'D:\\nordlicht\\weg' })
  const size = { cols: 80, rows: 24 }
  expect(await route.call(shell.open, { shellId: '7', size, folder: 'weg' }, page)).toEqual({
    ok: true,
    shell: 'pwsh',
    folder: 'D:\\nordlicht\\weg'
  })
  expect(files.resolve).not.toHaveBeenCalledWith(expect.anything(), 'weg')
})

it('nach dem Neuladen nennt das Öffnen Shell und Ordner der laufenden Shell, nicht die Wurzel von heute (terminal/48)', async () => {
  const { route, terminals } = harness(() => environment)
  terminals.openShell.mockReturnValueOnce({ shell: 'zsh', folder: 'D:\\nordlicht\\src' })
  expect(await route.call(shell.open, { shellId: '1', size: { cols: 80, rows: 24 } }, page)).toEqual({
    ok: true,
    shell: 'zsh',
    folder: 'D:\\nordlicht\\src'
  })
})

it('nennt die Shells, die das Neuladen überstanden, und vergisst eine beendete für das Fenster (terminal/48)', async () => {
  const { route, terminals } = harness(() => environment)
  expect(await route.call(shell.kept, undefined, page)).toEqual([
    { shellId: '2', shell: 'zsh', folder: '/u/src', ended: true }
  ])
  expect(terminals.shellsOf).toHaveBeenCalledExactlyOnceWith(page)
  expect(await route.call(shell.kept, undefined, { id: 8, isDestroyed: () => true } as Page)).toEqual([])
  route.send(shell.forget, { shellId: '2' }, page)
  expect(terminals.forgetShell).toHaveBeenCalledExactlyOnceWith(page, '2')
})

it('reicht die Nummer gleicher Titel an die Shell des Fensters, das sie meldet (Entscheidung 19)', () => {
  const { route, terminals } = harness(() => environment)
  route.send(shell.numbered, { shellId: '3', number: 2 }, page)
  expect(terminals.numberShell).toHaveBeenCalledExactlyOnceWith(page, '3', 2)
})

it('reicht den Namen an die Shell des Fensters, das sie umbenennt', () => {
  const { route, terminals } = harness(() => environment)
  route.send(shell.rename, { shellId: '3', name: 'Build' }, page)
  expect(terminals.renameShell).toHaveBeenCalledExactlyOnceWith(page, '3', 'Build')
})

it('schließt die Shell des Fensters, das fragt (terminal/43)', () => {
  const { route, terminals } = harness(() => environment)
  route.send(shell.close, { shellId: '3' }, page)
  expect(terminals.closeShell).toHaveBeenCalledExactlyOnceWith(page, '3')
})
