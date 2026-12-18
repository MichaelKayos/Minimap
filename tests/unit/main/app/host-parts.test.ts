/**
 * Die plattformabhängigen Bausteine des Zusammenbaus (`host-parts.ts`): Codex im
 * Terminal nur unter Windows x64, die DBus-Prüfung des Trays nur unter Linux
 * (app-rahmen/81), PTY und Systemmonitor mit derselben Prozessliste.
 */
import { describe, expect, it, vi } from 'vitest'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { AppFiles } from '@src/main/host'
import type { Logger } from '@src/main/ports/logger'

const fake = vi.hoisted(() => ({
  appTray: vi.fn((_system: string, statusArea?: () => Promise<boolean>) => ({ statusArea })),
  watched: vi.fn(async () => true),
  unixPty: vi.fn((..._args: unknown[]) => ({ kind: 'unix' })),
  windowsPty: vi.fn((..._args: unknown[]) => ({ kind: 'windows' })),
  jobObjectAddon: vi.fn(() => '/addon.node'),
  codexTerminal: vi.fn((..._args: unknown[]) => ({ kind: 'codex' }))
}))
// Electron gibt es im Test nicht; die Bausteine fassen es beim Laden nicht an.
vi.mock('electron', () =>
  Object.fromEntries(
    [
      'app',
      'clipboard',
      'dialog',
      'ipcMain',
      'Menu',
      'nativeImage',
      'net',
      'protocol',
      'safeStorage',
      'session',
      'shell'
    ].map((name) => [name, {}])
  )
)
vi.mock('@src/main/adapters/electron/app-tray', () => ({ appTray: fake.appTray }))
vi.mock('@src/main/adapters/platform/status-notifier', () => ({ statusNotifierWatched: fake.watched }))
vi.mock('@src/main/adapters/node-pty/unix', () => ({ unixPty: fake.unixPty }))
vi.mock('@src/main/adapters/node-pty/win32/pty', () => ({
  windowsPty: fake.windowsPty,
  jobObjectAddon: fake.jobObjectAddon
}))
vi.mock('@src/main/adapters/codex/terminal', () => ({
  codexTerminal: fake.codexTerminal,
  resolveCodex: vi.fn()
}))

const { directTerminalOn, ptyOn, systemProcessesOn, trayOn } = await import('@src/main/app/host-parts')
const { noSystemProcesses } = await import('@src/main/adapters/node-pty/process-list')

const log = {} as Logger
const appFiles = { info: () => ({ packaged: true }), bundled: vi.fn() } as unknown as AppFiles
const platformOf = (id: HostPlatform['id']) =>
  ({ id, shellTerminal: () => ({ env: { PATH: '/bin' } }) }) as unknown as HostPlatform

describe('Bausteine je Plattform', () => {
  it('Codex im Terminal gibt es nur unter Windows x64', () => {
    const executable = vi.fn()
    expect(directTerminalOn(platformOf('win32'), executable, 'arm64')).toEqual({})
    expect(directTerminalOn(platformOf('linux'), executable, 'x64')).toEqual({})
    const parts = directTerminalOn(platformOf('win32'), executable, 'x64')
    const settings = () => ({ enabled: true })
    expect(parts.directTerminal?.(settings)).toEqual({ kind: 'codex' })
    const env = fake.codexTerminal.mock.calls[0]?.[2] as () => unknown
    expect(fake.codexTerminal.mock.calls[0]?.slice(0, 2)).toEqual([settings, executable])
    expect(env()).toEqual({ PATH: '/bin' })
  })

  it('fragt nur unter Linux den StatusNotifierWatcher am DBus', async () => {
    trayOn('darwin')
    expect(fake.appTray).toHaveBeenLastCalledWith('darwin', undefined)
    trayOn('win32')
    expect(fake.appTray).toHaveBeenLastCalledWith('win32', undefined)
    const tray = trayOn('linux') as unknown as { statusArea: () => Promise<boolean> }
    expect(fake.appTray).toHaveBeenLastCalledWith('linux', expect.any(Function))
    await expect(tray.statusArea()).resolves.toBe(true)
    expect(fake.watched).toHaveBeenCalledOnce()
  })

  it('Terminals laufen unter Windows im PTY-Helfer, sonst mit der geteilten Prozessliste', () => {
    const processList = vi.fn()
    expect(ptyOn('win32', processList)(log, appFiles)).toEqual({ kind: 'windows' })
    expect(fake.jobObjectAddon).toHaveBeenCalledWith({ packaged: true, bundled: appFiles.bundled })
    expect(fake.windowsPty).toHaveBeenCalledWith(log, '/addon.node')
    expect(ptyOn('linux', processList)(log, appFiles)).toEqual({ kind: 'unix' })
    expect(fake.unixPty).toHaveBeenCalledWith(log, undefined, undefined, processList)
  })

  it('der Systemmonitor liest unter Windows nichts, sonst dieselbe Prozessliste', async () => {
    expect(systemProcessesOn('win32', vi.fn())).toBe(noSystemProcesses)
    const processList = vi.fn(async () => undefined)
    await systemProcessesOn('darwin', processList).list()
    expect(processList).toHaveBeenCalledWith('recent')
  })
})
