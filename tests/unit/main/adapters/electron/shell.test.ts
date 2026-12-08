import { expect, it, vi } from 'vitest'

const openPath = vi.hoisted(() => vi.fn(async (_path: string) => ''))
vi.mock('electron', () => ({ shell: { openPath } }))

const { electronShell } = await import('../../../../../src/main/adapters/electron/shell')

it('meldet beim Öffnen null für Erfolg und sonst den Grund (technik/84)', async () => {
  expect(await electronShell.openPath('/a')).toBeNull()
  openPath.mockResolvedValueOnce('Kein Programm')
  expect(await electronShell.openPath('/b')).toBe('Kein Programm')
})
