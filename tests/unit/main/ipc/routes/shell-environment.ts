import { vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import type { EntryKind, Resolved } from '@src/main/ports/environment-files'

export const command = { file: 'C:\\Program Files\\PowerShell\\7\\pwsh.exe', args: [], env: {}, name: 'pwsh' }
export const environment = { name: 'Nordlicht', path: absolutePath('D:\\nordlicht') } as OpenEnvironment

/** Die Umgebung `D:\nordlicht`: Ordner `src` und `docs`, Datei `README.md`, Verweis `nach-src` auf `src`, `raus` nach draußen. */
const entries: Record<string, { kind: EntryKind; target?: string }> = {
  '': { kind: 'folder' },
  src: { kind: 'folder' },
  docs: { kind: 'folder' },
  'README.md': { kind: 'file' },
  'nach-src': { kind: 'folder', target: 'D:\\nordlicht\\src' }
}
export const files = {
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
