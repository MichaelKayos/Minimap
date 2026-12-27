import { expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import {
  environment,
  put,
  started,
  startDependencies,
  TICKET,
  ticketText,
  useStartWorld,
  worktree
} from './start-ticket-world'

useStartWorld()

const denied = { reason: 'start-failed', failure: 'invalid-input' }

it('prüft Modell und Ordner vor dem Anlegen des Worktrees', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, create, form } = startDependencies(cli)
  const allowed = vi.fn(
    (root: string, cwd?: string, model?: string) => root === environment && cwd === environment && model === 'sonnet'
  )
  deps.terminalAllowed = allowed
  expect(await startTicketUnattended(deps, environment, TICKET, { model: 'opus' })).toEqual(denied)
  expect(form).not.toHaveBeenCalled()
  expect(await startTicketUnattended(deps, environment, TICKET, { model: 'sonnet' })).toEqual(denied)
  expect(allowed).toHaveBeenCalledWith(environment, worktree, 'sonnet', undefined)
  expect(create).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
})

it('verweigert den Hauptordner auch bei fehlerhafter Zuordnung zu einem Ticket', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, prepare } = startDependencies(cli, { existing: environment })
  expect(await startTicketUnattended(deps, environment, TICKET, { prepare: true })).toEqual(denied)
  expect(prepare).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
})

it('sperrt den erneuten Start vor der Vorbereitung, wenn ein anderer Agent bereits schreibt', async () => {
  await put(worktree, TICKET, ticketText())
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, prepare } = startDependencies(cli, { existing: worktree })
  const claim = vi.fn(async () => undefined)
  deps.claimAutomationFolder = claim
  expect(await startTicketUnattended(deps, environment, TICKET, { prepare: true })).toEqual({
    reason: 'start-failed',
    failure: 'busy',
    worktree
  })
  expect(claim).toHaveBeenCalledWith(environment, worktree)
  expect(prepare).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
})

it('hält die Schreibreservierung vor der Vorbereitung bis nach dem CLI-Aufruf', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, prepare } = startDependencies(cli)
  const dispose = vi.fn()
  const claim = vi.fn(async () => ({ dispose }))
  deps.claimAutomationFolder = claim
  expect(await startTicketUnattended(deps, environment, TICKET)).toHaveProperty('sessionId')
  expect(claim.mock.invocationCallOrder[0]).toBeLessThan(prepare.mock.invocationCallOrder[0]!)
  expect(dispose).toHaveBeenCalledOnce()
  expect(dispose.mock.invocationCallOrder[0]).toBeGreaterThan(cli.mock.invocationCallOrder[0]!)
})

it('prüft die Rechte während der Vorbereitung und nach der letzten Freigabe erneut', async () => {
  let allowed = true
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(cli, {
    prepare: async (_, path, __, report) => {
      expect(report.permitted?.(path)).toBe(true)
      allowed = false
      expect(report.permitted?.(path)).toBe(false)
      return { ok: true }
    }
  })
  const dispose = vi.fn()
  deps.terminalAllowed = () => allowed
  deps.claimAutomationFolder = async () => ({ dispose })
  expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({ ...denied, worktree })
  expect(dispose).toHaveBeenCalledOnce()
  expect(cli).not.toHaveBeenCalled()
})

it('beendet bei einem Widerruf unmittelbar vor dem CLI-Aufruf die Reservierung', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(cli)
  const dispose = vi.fn()
  let allowed = true
  deps.claimAutomationFolder = async () => ({ dispose })
  deps.terminalAllowed = () => allowed
  deps.canLaunch = async () => {
    allowed = false
    return true
  }
  expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
    reason: 'start-failed',
    failure: 'gone',
    worktree
  })
  expect(cli).not.toHaveBeenCalled()
  expect(dispose).toHaveBeenCalledOnce()
})

it('prüft Gemini vor dem Worktree und weicht bei einer Ablehnung nicht auf Claude aus', async () => {
  const cli = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps, form } = startDependencies(cli)
  const allowed = vi.fn((_root: string, _cwd?: string, _model?: string, id?: string) => id !== 'gemini')
  deps.terminalAllowed = allowed
  expect(await startTicketUnattended(deps, environment, TICKET, { provider: 'gemini', model: 'gemini-demo' })).toEqual(
    denied
  )
  expect(allowed).toHaveBeenCalledWith(environment, environment, 'gemini-demo', 'gemini')
  expect(form).not.toHaveBeenCalled()
  expect(cli).not.toHaveBeenCalled()
})
