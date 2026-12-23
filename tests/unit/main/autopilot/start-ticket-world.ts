/**
 * Die Welt des Starts ohne Klick für seine Tests (`start-ticket*.test.ts`):
 * eine Umgebung im Temp-Ordner, `claude` und Git als Ersatz.
 */
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'
import type { UnattendedStartDependencies } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { claudeCli } from '@src/main/adapters/claude-cli'
import type { StoredOverrides } from '@src/shared/cli-calls/types'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { createSerially } from '@src/main/workflow/board'
import { createWorkflowReader } from '@src/main/workflow/read'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import type { PrepareResult } from '@src/shared/git/worktree-preparation'
import { defaultConfig } from '@src/shared/workflow/config'
import type { TemplateLists } from '@src/shared/workflow/templates'
import { fakePage, type FakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { dependencies, noWorktrees, pageId, releaseNewSessionsOf } from '../sessions/new-session-fakes'

export const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
export const TICKET = '.scratch/board/issues/12-karte.md'
export const ticketText = (type = 'task'): string =>
  `# 12: Karte\n\n**Status:** ready-for-agent\n\n**Type:** ${type}\n\n## Abnahmekriterien\n\n- [ ] a\n\n## Comments\n`

/** `claude --bg` gelingt mit der kurzen ID e122b841; `claude agents` nennt dazu die volle. */
export const started = async () => ({ stdout: 'backgrounded · e122b841', stderr: '', exitCode: 0 })
const lookup = async (attachId: string) => (attachId === 'e122b841' ? sid('volle-id') : undefined)

export let temp: string
export let counter = 0
export let environment: AbsolutePath
export let worktree: string
let owner: FakePage

/** Legt je Test eine Umgebung mit Ticket und Spec an, `worktree` ist der Ordner des neuen Worktrees. */
export function useStartWorld(): void {
  beforeAll(async () => {
    temp = await realpath(await mkdtemp(join(tmpdir(), 'minimap-autopilot-')))
  })
  afterAll(() => rm(temp, { recursive: true, force: true }))
  beforeEach(async () => {
    counter++
    environment = absolutePath(join(temp, `app-${counter}`))
    worktree = join(temp, `app-${counter}.worktrees`, 'board-12')
    await put(environment, '.scratch/board/spec.md', '# Board\n')
    await put(environment, TICKET, ticketText())
    owner = fakePage(pageId())
  })
  afterEach(() => releaseNewSessionsOf(owner))
}

export async function put(base: string, path: string, text: string): Promise<void> {
  await mkdir(join(base, path, '..'), { recursive: true })
  await writeFile(join(base, path), text)
}

export const read = (base: string, path = TICKET): Promise<string> => readFile(join(base, path), 'utf8')

/**
 * Die Teile des Starts: `claude` mit `runClaude`, Git als Ersatz. `create`
 * legt den Ordner des Worktrees an und kopiert das Ticket hinein, wie
 * `copyTicket` bei einer nicht committeten Datei; `prepare` gelingt ab Werk.
 */
export function startDependencies(
  runClaude: ClaudeProcess['runClaude'],
  more: {
    existing?: string
    prepare?: UnattendedStartDependencies['worktrees']['prepare']
    copyTicket?: boolean
    templates?: Partial<TemplateLists>
    autoModeHidden?: boolean
    owner?: FakePage | undefined
    unavailable?: boolean
    /** Gespeicherte Abweichungen je Weg (cli-aufrufe/08), wie der Startdienst sie nimmt. */
    stored?: StoredOverrides
  } = {}
) {
  const roots: string[] = more.existing ? [more.existing] : []
  const create = vi.fn(async () => {
    await mkdir(worktree, { recursive: true })
    if (more.copyTicket !== false) await put(worktree, TICKET, await read(environment))
    roots.push(worktree)
    return { path: worktree, branch: 'minimap/board/12-karte', base: 'main' }
  })
  const form = vi.fn(async () =>
    more.unavailable
      ? { unavailable: 'no-git' as const, bases: [], dirty: false, short: '7f3a' }
      : {
          base: 'main',
          bases: ['main'],
          dirty: false,
          short: '7f3a',
          names: { name: 'board-12', branch: 'minimap/board/12-karte', path: worktree }
        }
  )
  const prepare = vi.fn(more.prepare ?? (async (): Promise<PrepareResult> => ({ ok: true })))
  const autoModeHidden = vi.fn(async () => more.autoModeHidden ?? false)
  const deps: UnattendedStartDependencies = {
    ...dependencies(runClaude, lookup),
    ...(more.stored && { cli: claudeCli(cliCallsOn({ runClaude }, more.stored)) }),
    worktrees: {
      ...noWorktrees(),
      rootsOf: () => roots,
      create,
      prepare,
      agentWorktreeOf: async (_environment, path) => ({
        name: basename(path),
        branch: 'minimap/board/12-karte',
        base: 'main'
      }),
      form,
      ticketWorktree: vi.fn(async () => more.existing)
    },
    workflowConfigOf: async () => config,
    templatesOf: async () => ({ repo: [], local: [], invalid: [], ...more.templates }),
    board: { readWorkflow: createWorkflowReader(), serially: createSerially() },
    language: () => 'de',
    ownerOf: () => ('owner' in more ? more.owner : owner),
    autoModeHidden
  }
  return { deps, create, form, prepare, autoModeHidden }
}

/** Die Argumente des einen Aufrufs von `claude --bg` und sein Ordner. */
export function launchOf(runClaude: ReturnType<typeof vi.fn<ClaudeProcess['runClaude']>>) {
  const [args, options] = runClaude.mock.calls.find(([args]) => args[0] === '--bg')!
  return { args, prompt: args.at(-1) ?? '', cwd: options?.cwd, env: options?.env }
}
