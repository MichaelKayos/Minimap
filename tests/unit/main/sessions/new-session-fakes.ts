/** Gemeinsame Ersatzteile der Tests von `startNewSession` (new-session*.test.ts). */
import { absolutePath, type SessionId } from '@src/shared/brands'
import { basename } from 'node:path'
import { vi } from 'vitest'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { claudeData } from '@src/main/adapters/claude-data'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { type NewSessionDependencies } from '@src/main/sessions/new-session'
import { testPreparation, testTerminals as createTerminals } from '@tests/fakes/terminal-registry'
import { fakePtyPort } from '../../../fakes/pty'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { fakeFileWatcher } from '../../../fakes/file-watcher'
import { cliCallsOn } from '@tests/fakes/cli-calls'

/** Der Ordner dieser Datei: eine Umgebung, die es gibt. */
export const folder = absolutePath(import.meta.dirname)

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
export const pageId = (): number => ++lastPageId

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createConnectionScopes(vi.fn())

/** Der Zugang zu den Sessions, einer für alle Fälle wie im Zusammenbau (sessions/48). */
export const terminals = createTerminals({
  attachSession: ({ attachId }) => ({ file: 'claude', args: ['attach', attachId!], env: {}, startMarker: null }),
  pty: fakePtyPort().port,
  log: { info: vi.fn() },
  scopeOf: scopes.scopeOf
})

/**
 * Was ein Anhängen von `asking` aus dem Start bekäme: `false`, wenn ein anderes
 * Fenster die Session reserviert hat; sonst die kurze ID aus dem eigenen Start.
 * Es wartet wie die Route auf offene Starts und hängt nicht wirklich an.
 */
export async function mayAttach(
  sessionId: SessionId,
  asking: Page,
  environment?: string
): Promise<false | { attachId?: string | undefined }> {
  let found: { attachId?: string | undefined } | undefined
  await terminals.attachSession(sessionId, { cols: 80, rows: 24 }, asking, {
    environment,
    lookUp: async () => undefined,
    check: async ({ attachId }) => {
      found = { attachId }
      return false
    }
  })
  return found ?? false
}

/** Gibt frei, was das Fenster noch nicht angehängt hat: Sein Bereich endet. */
export const releaseNewSessionsOf = (owner: Page): void => scopes.endScopeOf(owner)

/** Wie auf dem System, auf dem der Test läuft. */
const host: 'win32' | 'darwin' = process.platform === 'win32' ? 'win32' : 'darwin'

/**
 * Worktrees wie in einem Ordner ohne Git: keine vorhandenen, kein neuer.
 * Was der Agent über einen Worktree erfährt, nennt nur seinen Namen.
 */
export function noWorktrees(): NewSessionDependencies['worktrees'] {
  return {
    rootsOf: () => [],
    noteUsed: vi.fn(),
    reserveWorktreeShell: async () => ({ dispose: vi.fn() }),
    locationFolderOf: () => undefined,
    create: vi.fn(async () => ({ reason: 'unavailable' as const })),
    prepare: vi.fn(async () => ({ ok: true as const })),
    markPrepared: vi.fn(),
    agentWorktreeOf: async (_environment, path) => ({ name: basename(path), branch: '', base: '' })
  }
}

/** Ein Start mit diesem `runClaude`. Die Jobs von `claude --bg` liegen unter `claudeDir`. */
export function dependencies(
  runClaude: ClaudeProcess['runClaude'],
  sessionIdOf: NewSessionDependencies['sessionIdOf'] = async () => undefined,
  claudeDir = import.meta.dirname
): NewSessionDependencies {
  const places = {
    claudeDir: () => claudeDir,
    desktopSessionsDirs: () => [],
    managedSettingsDir: () => claudeDir,
    readsLocalSettingsAtRepositoryRoot: false
  }
  return {
    platform: { id: host },
    cli: claudeCli(cliCallsOn({ runClaude })),
    data: claudeData(places, { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }, fakeFileWatcher()),
    files: environmentFiles,
    sessionIdOf,
    terminals: { ...terminals, prepareSession: testPreparation() },
    worktrees: noWorktrees()
  }
}
