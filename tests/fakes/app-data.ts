/**
 * Der Port `AppData` als Fakes für Unit-Tests ohne Platte (always-on-agents/16).
 * `fakeAppData`: leer, `setKey` und `update` melden Erfolg und merken sich nichts;
 * ein Test überschreibt, was er braucht. `memoryAppData`: die Dateien im Speicher, mit
 * dem Verhalten des Adapters (`adapters/app-data/`), das die Aufrufer sehen:
 * `read` und `update` geben Kopien, `setKey` mit `undefined` entfernt den
 * Schlüssel; mit denselben Fällen wie der Adapter geprüft in
 * `tests/unit/main/adapters/app-data/memory.fake.test.ts`. `failingAppData`:
 * Lesen oder Schreiben scheitert mit einem Grund, etwa `io` für eine nicht lesbare Datei oder eine volle Platte.
 * `contentIn` liest den Inhalt für die Erwartung eines Tests.
 */
import { vi } from 'vitest'
import type { AppData, AppFile } from '@src/main/ports/app-data'
import { contentOf, type StoredFailure } from '@src/main/ports/stored-content'
import { asObject } from '@src/shared/util/as-object'

/** Der Inhalt einer Datei, `undefined` ohne lesbaren Inhalt. */
export const contentIn = (data: Pick<AppData, 'read'>, file: AppFile) => contentOf(data.read(file))

/** Die App-Daten ohne Inhalt; `parts` ersetzt einzelne Methoden. */
export function fakeAppData(parts: Partial<AppData> = {}): AppData {
  return {
    removeHistoryVersion: vi.fn(),
    read: () => ({ ok: true, value: undefined }),
    setKey: vi.fn(() => ({ ok: true }) as const),
    update: vi.fn(() => ({ ok: true }) as const),
    ...parts
  }
}

/** Die App-Daten im Speicher, je Datei ihr Inhalt ohne `version`. `setKey` und `update` zählen ihre Aufrufe. */
export function memoryAppData(initial: Partial<Record<AppFile, unknown>> = {}): {
  appData: AppData
  files: Map<AppFile, unknown>
} {
  const files = new Map<AppFile, unknown>(Object.entries(initial) as [AppFile, unknown][])
  const content = (file: AppFile): Record<string, unknown> | undefined => {
    const value = files.get(file)
    return value === undefined ? undefined : structuredClone(asObject(value))
  }
  const appData: AppData = {
    removeHistoryVersion(file) {
      files.delete(file)
      return undefined
    },
    read: (file) => ({ ok: true, value: content(file) }),
    setKey: vi.fn((file: AppFile, key: string, value: unknown) => {
      const next = { ...content(file) }
      if (value === undefined) delete next[key]
      else next[key] = structuredClone(value)
      files.set(file, next)
      return { ok: true } as const
    }),
    update: vi.fn((file: AppFile, change: (current: unknown) => unknown) => {
      const next = change(content(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' } as const
      files.set(file, structuredClone(next))
      return { ok: true } as const
    })
  }
  return { appData, files }
}

/** App-Daten, deren Lesen (`read`) oder Schreiben (`write`: `setKey`, `update`) mit dem Grund scheitert. */
export function failingAppData({ read, write }: { read?: StoredFailure; write?: StoredFailure }): AppData {
  return fakeAppData({
    ...(read && { read: () => ({ ok: false, reason: read }) }),
    ...(write && {
      setKey: () => ({ ok: false, reason: write }),
      update: () => ({ ok: false, reason: write })
    })
  })
}
