import { expect, it, vi } from 'vitest'
import { shell } from '../../../../../src/shared/contract/shell'
import type { Page } from '../../../../../src/main/ports/page'
import type { Environment } from '../../../../../src/shared/environment'
import { routeShell } from '../../../../../src/main/ipc/routes/shell'
import { routeHarness } from '../../../../support/route-harness'

const command = { file: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe', args: [], env: {}, name: 'pwsh' }
const environment = { name: 'Nordlicht', path: 'D:\\nordlicht' } as Environment

function harness(environmentOf: (page: Page) => Environment | null) {
  const terminals = {
    openShell: vi.fn((_page: Page, _id: string, _size: unknown, { command: chosen, cwd }) => ({
      shell: chosen.name as string,
      folder: cwd as string
    })),
    writeShell: vi.fn(),
    resizeShell: vi.fn(),
    ackShell: vi.fn(),
    shellsOf: vi.fn(() => [{ shellId: '2', shell: 'zsh', folder: '/u/src', ended: true }]),
    forgetShell: vi.fn()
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
