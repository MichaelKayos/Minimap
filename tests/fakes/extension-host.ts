/**
 * Die Aufsicht über den Erweiterungs-Host (`createExtensionHost`, erweiterungen/12) mit Ersatzteilen für Prozess und
 * Verbindung: Haupt-Teile aus Kurzschreibweisen, ein Host-Prozess zum Nachspielen von Abstürzen und eine Verbindung,
 * die `connect` öffnet. Genutzt von `extension-host.test.ts` und den Fähigkeiten über den Host (erweiterungen/35).
 */
import { vi } from 'vitest'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { createExtensionHost } from '@src/main/ipc/plugins/extension-host'
import { readManifest } from '@src/shared/extension-api/manifest'
import { fakeConnection, type FakeConnection } from '@tests/fakes/connection'
import { probeManifest } from '@tests/support/user-probe'

/** Ein Haupt-Teil; `nutzer>basis` nutzt `basis` (Manifest `uses`). */
export const part = (spec: string, code?: string, extra: Record<string, unknown> = {}): MainPart => {
  const [key = spec, uses = ''] = spec.split('>')
  const id = key.split('.')[0] ?? key
  // Ein gültiges Manifest: Die Aufsicht trägt es in das Register ein (erweiterungen/19).
  const read = readManifest(probeManifest(id, { uses: uses ? uses.split(',') : [], ...extra }))
  if ('reason' in read) throw new Error(`manifest:${read.issues.join(',')}`)
  const { manifest } = read
  return { key, id, manifest, code: code ?? `code ${key}` }
}

/** Ein Host-Prozess zum Nachspielen: `exit` beendet ihn von selbst, wie ein Absturz. */
export function fakeHosts() {
  const started: Array<{ dispose: ReturnType<typeof vi.fn>; exit(code: number): void }> = []
  const start = vi.fn(() => {
    let listener: ((code: number, stderr: string) => void) | undefined
    const handle = {
      dispose: vi.fn(),
      onExit: (next: (code: number, stderr: string) => void) => void (listener = next),
      exit: (code: number) => listener?.(code, 'stderr am Ende')
    }
    started.push(handle)
    return handle
  })
  return { start, started }
}

export function supervised(
  keys: string[],
  {
    safeMode = false,
    disabled = [] as string[],
    core = [] as string[],
    environmentOpen = (_key: string): boolean => false
  } = {}
) {
  let off = disabled
  const hosts = fakeHosts()
  const notify = vi.fn()
  const log = { error: vi.fn(), info: vi.fn() }
  let parts = keys.map((key) => part(key))
  let reads = async (): Promise<readonly MainPart[]> => parts
  const finish = vi.fn()
  const runtime = vi.fn(() => finish)
  const host = createExtensionHost({
    runtime,
    start: hosts.start,
    parts: () => reads(),
    disabled: () => off,
    safeMode,
    core: () => core,
    environmentOpen,
    notify,
    log
  })
  let connection: FakeConnection | undefined
  /** Der zuletzt gestartete Host verbindet sich. */
  const connect = () => {
    connection = fakeConnection(`extension-host:${hosts.started.length}`, 'extension-host')
    host.opened(connection)
    return connection
  }
  return {
    host,
    hosts,
    runtime,
    finish,
    notify,
    log,
    connect,
    connection: () => connection,
    setParts: (next: string[]) => void (parts = next.map((key) => part(key))),
    setCode: (key: string, code: string) =>
      void (parts = parts.map((one) => (one.key === key ? part(key, code) : one))),
    setDisabled: (next: string[]) => void (off = next),
    /** Die Haupt-Teile liefert ab jetzt `read`, etwa ein Versprechen, das der Test später erfüllt. */
    setRead: (read: () => Promise<readonly MainPart[]>) => void (reads = read)
  }
}
