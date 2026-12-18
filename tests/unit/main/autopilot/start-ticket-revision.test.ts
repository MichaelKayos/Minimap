import { rm } from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { retrySettings } from '@src/main/autopilot/start-selection'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { afterStart, readAutopilotMemory, type AutopilotMemory } from '@src/shared/autopilot/watch'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { entryPath } from '@src/shared/brands'
import { ENV, path, settled, ticket, worktreeOf, world } from './watcher-world'
import {
  environment,
  launchOf,
  put,
  read,
  started,
  startDependencies,
  TICKET,
  ticketText,
  useStartWorld,
  worktree
} from './start-ticket-world'

useStartWorld()

it('IR-03: stoppt bei Kopierfehler trotz lesbarer HEAD-Fassung und startet nach Korrektur genau einmal', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, create, prepare } = startDependencies(cli, { copyTicket: false })
  deps.worktrees.create = async () => {
    const result = await create()
    await put(worktree, TICKET, ticketText('bug'))
    return { ...result, ticket: { path: TICKET, copied: false } }
  }
  const failure = { reason: 'ticket-copy-failed', worktree, affected: [TICKET] }
  expect(await startTicketUnattended(deps, environment, TICKET)).toEqual(failure)
  expect(prepare).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
  expect(await read(worktree)).toBe(ticketText('bug'))
  deps.worktrees.ticketWorktree = async () => worktree
  const retry = { verifyCopy: true, prepare: true } as const
  expect(await startTicketUnattended(deps, environment, TICKET, retry)).toEqual(failure)
  expect(cli).not.toHaveBeenCalled()
  expect(prepare).not.toHaveBeenCalled()
  await put(worktree, TICKET, ticketText())
  expect(await startTicketUnattended(deps, environment, TICKET, retry)).toHaveProperty('sessionId')
  expect(prepare).toHaveBeenCalledOnce()
  expect(cli).toHaveBeenCalledOnce()
  expect(launchOf(cli).prompt).toContain(`Setze ${TICKET} test-first um.`)
  expect(await read(environment)).toBe(ticketText())
})

it('der Wächter bindet den Start an die Auswahl und prüft Spalte, Blocker und Schalter erneut', async () => {
  const w = world()
  const original = ticket('01', { hash: 'gewählt' })
  w.board.tickets = [original]
  w.configure({ on: true })
  w.open()
  await settled()
  const selection = w.pending[0]!.settings.selection!
  expect(selection.hash).toBe(original.hash)
  expect(await selection.eligible()).toBe(true)
  w.board.tickets = [{ ...original, hash: 'neu' }]
  expect(await selection.eligible()).toBe(false)
  w.board.tickets = [{ ...original, stage: 'build' }]
  expect(await selection.eligible()).toBe(false)
  w.board.tickets = [{ ...original, blockedBy: ['02'] }]
  expect(await selection.eligible()).toBe(false)
  w.board.tickets = [original]
  w.configure({ on: false })
  expect(await selection.eligible()).toBe(false)
  w.worktrees.push(worktreeOf('01'))
  w.pending.shift()!.finish({ reason: 'ticket-copy-failed', worktree: '/wt/f-01', affected: [path('01')] })
  await settled()
  void w.autopilot.retry(ENV, path('01'))
  await settled()
  expect(w.pending[0]!.settings).toMatchObject({ verifyCopy: true, prepare: true })
})

it('behält nach Rechteentzug und Neustart die ausstehende Übernahme bis zur bestätigten Fassung', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  await put(worktree, TICKET, ticketText('bug'))
  const { deps, prepare } = startDependencies(cli, { existing: worktree })
  const failure = { reason: 'ticket-copy-failed' as const, worktree, affected: [TICKET] }
  let memory = afterStart(readAutopilotMemory({}), TICKET, failure, { now: 1, manual: false })
  async function retry(now: number) {
    const settings = retrySettings(DEFAULT_AUTOPILOT, memory.failures[0])
    const result = await startTicketUnattended(deps, environment, TICKET, settings)
    memory = readAutopilotMemory(afterStart(memory, TICKET, result, { now, manual: true }))
    return result
  }
  deps.terminalAllowed = () => false
  expect(await retry(2)).toMatchObject({ reason: 'start-failed', failure: 'invalid-input' })
  expect(memory.failures[0]).toMatchObject({ worktree, reason: 'start-failed', copyPending: true })
  deps.terminalAllowed = () => true
  expect(await retry(3)).toEqual(failure)
  expect(cli).not.toHaveBeenCalled()
  expect(prepare).not.toHaveBeenCalled()
  expect(await read(worktree)).toBe(ticketText('bug'))
  await put(worktree, TICKET, ticketText())
  expect(await retry(4)).toHaveProperty('sessionId')
  expect(memory.failures).toEqual([])
  expect(cli).toHaveBeenCalledOnce()
  expect(prepare).toHaveBeenCalledOnce()
})

it('gibt eine bestätigte Kopie auch bei späterem CLI-Fehler für eigene Bearbeitungen frei (Q24)', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  cli.mockResolvedValueOnce({ stdout: '', stderr: 'Fehler', exitCode: 2 })
  await put(worktree, TICKET, ticketText())
  const { deps } = startDependencies(cli, { existing: worktree })
  const before: AutopilotMemory = {
    streak: 1,
    failures: [{ ticket: TICKET, worktree, reason: 'start-failed', at: 1, copyPending: true }]
  }
  const start = (memory: AutopilotMemory) =>
    startTicketUnattended(deps, environment, TICKET, retrySettings(DEFAULT_AUTOPILOT, memory.failures[0]))
  const failed = await start(before)
  expect(failed).toMatchObject({ failure: 'cli-failed', copyVerified: true })
  const after = afterStart(before, TICKET, failed, { now: 2, manual: true })
  expect(after.failures[0]).not.toHaveProperty('copyPending')
  await put(worktree, TICKET, ticketText('bug'))
  expect(await start(after)).toHaveProperty('sessionId')
  expect(cli).toHaveBeenCalledTimes(2)
})

it('verwirft eine veraltete Auswahl vor dem Anlegen des Worktrees', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, create } = startDependencies(cli)
  const selection = { hash: 'alt', eligible: async () => true }
  expect(await startTicketUnattended(deps, environment, TICKET, { selection })).toHaveProperty('reason')
  expect(create).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
})

it('prüft die Auswahl nach der Vorbereitung im letzten Freigabeschritt', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, prepare } = startDependencies(cli)
  const source = await deps.files.readText(environment, entryPath(TICKET))
  if ('reason' in source) throw new Error(source.reason)
  const eligible = vi.fn(async () => false)
  const selection = { hash: source.version, eligible }
  expect(await startTicketUnattended(deps, environment, TICKET, { selection })).toMatchObject({
    reason: 'start-failed',
    failure: 'gone'
  })
  expect(eligible).toHaveBeenCalledAfter(prepare)
  expect(cli).not.toHaveBeenCalled()
})

it.each(['Hauptordner', 'Worktree'])('stoppt bei neuer Fassung in %s während der Vorbereitung', async (where) => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(cli, {
    prepare: async () => {
      await put(where === 'Hauptordner' ? environment : worktree, TICKET, ticketText('bug'))
      return { ok: true }
    }
  })
  expect(await startTicketUnattended(deps, environment, TICKET)).toMatchObject({
    reason: 'ticket-copy-failed',
    worktree,
    affected: [TICKET]
  })
  expect(cli).not.toHaveBeenCalled()
  expect(await read(worktree)).toBe(where === 'Worktree' ? ticketText('bug') : ticketText())
})

it('stoppt bei wieder offenem Blocker im Hauptordner trotz unveränderter Ticketfassung', async () => {
  const blocker = '.scratch/board/issues/11-basis.md'
  await put(environment, TICKET, ticketText().replace('## Comments', '**Blocked by:** 11\n\n## Comments'))
  const completed = ticketText().replace('12: Karte', '11: Basis').replace('ready-for-agent', 'resolved')
  await put(environment, blocker, completed)
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(cli, {
    prepare: async () => {
      await put(environment, blocker, completed.replace('resolved', 'ready-for-agent'))
      return { ok: true }
    }
  })
  expect(await startTicketUnattended(deps, environment, TICKET)).toHaveProperty('reason')
  expect(cli).not.toHaveBeenCalled()
  await put(environment, blocker, completed)
  deps.worktrees.ticketWorktree = async () => worktree
  expect(await startTicketUnattended(deps, environment, TICKET)).toHaveProperty('sessionId')
  expect(cli).toHaveBeenCalledOnce()
})

it('legt einen während der Vorbereitung verschwundenen Worktree nicht erneut an', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(cli, {
    prepare: async () => {
      await rm(worktree, { recursive: true })
      return { ok: true }
    }
  })
  expect(await startTicketUnattended(deps, environment, TICKET)).toMatchObject({ reason: 'worktree-missing' })
  expect(cli).not.toHaveBeenCalled()
  await expect(read(worktree)).rejects.toMatchObject({ code: 'ENOENT' })
})
