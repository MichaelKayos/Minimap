/**
 * Der Port `AppData` als Fakes für Unit-Tests ohne Platte (always-on-agents/16).
 * `fakeAppData`: leer, `setKey` und `update` merken sich nichts; ein Test
 * überschreibt, was er braucht. `memoryAppData`: die Dateien im Speicher, mit
 * dem Verhalten des Adapters (`adapters/app-data/`), das die Aufrufer sehen:
 * `read` und `update` geben Kopien, `setKey` mit `undefined` entfernt den
 * Schlüssel; mit denselben Fällen wie der Adapter geprüft in
 * `tests/unit/main/adapters/app-data/memory.fake.test.ts`. `failingAppData`:
 * Lesen oder Schreiben wirft, wie eine nicht lesbare Datei oder eine volle Platte.
 */
import { vi } from 'vitest'
import type { AppData, AppFile } from '@src/main/ports/app-data'
import { asObject } from '@src/shared/util/as-object'

/** Die App-Daten ohne Inhalt; `parts` ersetzt einzelne Methoden. */
export function fakeAppData(parts: Partial<AppData> = {}): AppData {
  return {
    read: () => undefined,
    inspect: () => ({ kind: 'missing' }),
    removeHistoryVersion: vi.fn(),
    readChecked: () => ({ ok: true, value: undefined }),
    setKey: vi.fn(),
    update: vi.fn(),
    ...parts
  }
}

/** Die App-Daten im Speicher, je Datei ihr Inhalt ohne `version`. `setKey` und `update` zählen ihre Aufrufe. */
export function memoryAppData(initial: Partial<Record<AppFile, unknown>> = {}): {
  appData: AppData
  files: Map<AppFile, unknown>
} {
  const files = new Map<AppFile, unknown>(Object.entries(initial) as [AppFile, unknown][])
  const appData: AppData = {
    inspect: (file) =>
      files.has(file) ? { kind: 'read', value: structuredClone(asObject(files.get(file))) } : { kind: 'missing' },
    removeHistoryVersion(file) {
      files.delete(file)
      return undefined
    },
    read: (file) => structuredClone(files.get(file)),
    readChecked: (file) => {
      const value = files.get(file)
      return { ok: true, value: value === undefined ? undefined : structuredClone(asObject(value)) }
    },
    setKey: vi.fn((file: AppFile, key: string, value: unknown) => {
      const next = { ...asObject(files.get(file)) }
      if (value === undefined) delete next[key]
      else next[key] = structuredClone(value)
      files.set(file, next)
    }),
    update: vi.fn((file: AppFile, change: (current: unknown) => unknown) => {
      const next = change(structuredClone(files.get(file)))
      if (next !== undefined) files.set(file, structuredClone(next))
    })
  }
  return { appData, files }
}

/** App-Daten, deren Lesen (`read`) oder Schreiben (`write`: `setKey`, `update`) mit dem Fehler wirft. */
export function failingAppData({ read, write }: { read?: Error; write?: Error }): AppData {
  const fail = (error: Error): never => {
    throw error
  }
  return fakeAppData({
    ...(read && {
      read: () => fail(read),
      inspect: () => ({ kind: 'unavailable' }),
      readChecked: () => ({ ok: false, reason: 'io' })
    }),
    ...(write && { setKey: () => fail(write), update: () => fail(write) })
  })
}
