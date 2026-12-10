import { expect, it, vi } from 'vitest'
import { shell } from '../../../../../src/shared/contract/shell'
import type { Page } from '../../../../../src/main/ports/page'
import type { Environment } from '../../../../../src/shared/environment'
import { routeShell } from '../../../../../src/main/ipc/routes/shell'
import type { Terminals } from '../../../../../src/main/terminal'
import { routeHarness } from '../../../../support/route-harness'

const command = { file: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe', args: [], env: {}, name: 'pwsh' }
const environment = { name: 'Nordlicht', path: 'D:\\nordlicht' } as Environment

function harness(environmentOf: (page: Page) => Environment | null) {
  const terminals = {
    openShell: vi.fn(),
    writeShell: vi.fn(),
    resizeShell: vi.fn(),
    ackShell: vi.fn(),
    shellPrograms: vi.fn<Terminals['shellPrograms']>(async () => [])
  }
  const route = routeHarness<Page>((router) =>
    routeShell(router, { platform: { shellTerminal: () => command }, terminals, registry: { environmentOf } })
  )
  return { route, terminals }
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
