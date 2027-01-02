/** Öffnungsgründe und Sichtbarkeit je Profil (ADR 0073). Rechte prüft weiterhin das Tor. */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { samePath, type PathPlatform } from '../../shared/path-containment'
import { createRetainedWork } from './retained-work'

/** Meldungen an den Auflöser und die Wiederherstellung sowie Abfrage der laufenden Arbeit. */
export interface EnvironmentLifecycle {
  pathPlatform: PathPlatform
  opened?(): void
  closed?(root: AbsolutePath): void
  visibilityChanged?(): void
  worksIn?(folder: AbsolutePath): Promise<boolean>
}

interface Opening {
  readonly folder: AbsolutePath
  gone(): Promise<boolean>
  windows: number
  chosen: boolean
  clients: Set<string>
  aliases: Set<string>
  pending?: AbortController | undefined
  revision: number
}

const visible = (entry: Opening): boolean => entry.windows > 0 || entry.chosen

/** Ein Bestand je Profil. Nur der Öffner prüft neue Ordner über `resolve`. */
export function createEnvironmentService(
  { pathPlatform, opened, closed, visibilityChanged, worksIn = async () => false }: EnvironmentLifecycle,
  resolve: (path: string) => Promise<AbsolutePath>,
  probe: (folder: AbsolutePath) => () => Promise<boolean>
) {
  const entries = new Set<Opening>()
  const checking = new Map<string, Promise<AbsolutePath | undefined>>()
  const retain = createRetainedWork(worksIn)
  let ended = false

  function close(entry: Opening): void {
    if (!entries.delete(entry)) return
    entry.pending?.abort()
    closed?.(entry.folder)
    if (visible(entry)) visibilityChanged?.()
  }

  function released(entry: Opening): void {
    if (visible(entry) || entry.clients.size || !entries.has(entry)) return
    const pending = new AbortController()
    entry.pending = pending
    retain(entry.folder, pending.signal, () => {
      if (entry.pending === pending) close(entry)
    })
  }

  function acquire(folder: AbsolutePath, add: (entry: Opening) => void): Opening {
    const known = [...entries].find((item) => samePath(item.folder, folder, pathPlatform))
    const entry: Opening = known ?? {
      folder,
      gone: probe(folder),
      windows: 0,
      chosen: false,
      clients: new Set(),
      aliases: new Set(),
      revision: 0
    }
    const before = visible(entry)
    entry.pending?.abort()
    entry.pending = undefined
    entry.revision++
    add(entry)
    entries.add(entry)
    if (!known) opened?.()
    if (before !== visible(entry)) visibilityChanged?.()
    return entry
  }

  function windowOpened(folder: AbsolutePath) {
    if (ended) return { dispose() {} }
    const entry = acquire(folder, (current) => {
      current.windows++
    })
    let active = true
    return {
      dispose() {
        if (!active || !entries.has(entry)) return
        active = false
        entry.windows--
        if (!visible(entry)) visibilityChanged?.()
        released(entry)
      }
    }
  }

  function clientRevoked(clientId: string): void {
    for (const entry of entries) {
      if (entry.clients.delete(clientId)) released(entry)
    }
  }

  /** Alle Namen eines fehlenden Ordners gemeinsam vergessen. Ein späterer Halter hat Vorrang. */
  async function previous(path: string): Promise<AbsolutePath | undefined> {
    const entry = [...entries].find((item) => item.aliases.has(path))
    if (!entry) return undefined
    const revision = entry.revision
    const gone = (await entry.gone()) && !(await worksIn(entry.folder))
    if (!entries.has(entry)) return undefined
    if (!gone || entry.windows || revision !== entry.revision) return entry.folder
    close(entry)
    return undefined
  }

  /** Auch ein langsames Netzlaufwerk nur einmal je genanntem Pfad prüfen. */
  function checked(path: string): Promise<AbsolutePath | undefined> {
    const check =
      checking.get(path) ??
      resolve(path)
        .catch(() => undefined)
        .finally(() => checking.delete(path))
    checking.set(path, check)
    return check
  }

  async function openWithoutWindow(
    path: string,
    stillWanted: () => boolean = () => true,
    by: 'user' | { clientId: string } = 'user'
  ): Promise<{ ok: true } | Refused<'folder-not-found'>> {
    const folder = (await previous(path)) ?? (await checked(path))
    if (!folder || ended || !stillWanted()) return { reason: 'folder-not-found' }
    acquire(folder, (entry) => {
      entry.aliases.add(path)
      if (by === 'user') entry.chosen = true
      else entry.clients.add(by.clientId)
    })
    return { ok: true }
  }

  /** Fenster zuerst, auch nach einer früheren Öffnung desselben Ordners ohne Fenster. */
  function ordered(): Opening[] {
    return [...entries].sort((a, b) => Number(b.windows > 0) - Number(a.windows > 0))
  }

  return {
    windowOpened,
    clientRevoked,
    openWithoutWindow,
    openEnvironments: () => ordered().map(({ folder }) => folder),
    chosenEnvironments: () =>
      ordered()
        .filter(visible)
        .map(({ folder }) => folder),
    dispose() {
      ended = true
      for (const entry of entries) entry.pending?.abort()
      entries.clear()
    }
  }
}
