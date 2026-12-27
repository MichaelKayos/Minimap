import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import {
  counter,
  environment,
  put,
  read,
  started,
  startDependencies,
  temp,
  TICKET,
  ticketText,
  useStartWorld
} from './start-ticket-world'

/** Ein Start, der das Ticket nicht aus der Auslöserspalte bewegt (Q76), und ein fehlender Worktree-Ordner (Q77). */

useStartWorld()

/** Eine Vorlage für Aufgaben mit diesem Ziel. */
const withTarget = (target: string): SessionTemplate => ({
  id: 'eigene',
  origin: 'repo',
  name: 'Eigene',
  description: '',
  prompt: 'Setze {{datei}} um.',
  entries: ['auto-ticket'],
  defaults: [],
  target
})

const chosen = { templates: { 'auto-ticket': 'eigene' }, trigger: 'ready' }

describe('Das Ticket bliebe in der Auslöserspalte (Q76)', () => {
  it.each([
    ['leerem Ziel', ''],
    ['Ziel links der Auslöserspalte', 'inbox'],
    ['der Auslöserspalte als Ziel', 'ready']
  ])('mit %s: Start gescheitert (no-move), kein Worktree, kein claude', async (_name, target) => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create } = startDependencies(runClaude, { templates: { repo: [withTarget(target)] } })

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toEqual({ reason: 'no-move' })
    expect(create).not.toHaveBeenCalled()
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('ein hängengebliebenes Ticket in „Bauen“ startet „Erneut starten“ auch mit leerem Ziel', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    await put(existing, TICKET, `---\nstage: build\n---\n\n${ticketText()}`)
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { existing, templates: { repo: [withTarget('')] } })

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toEqual({
      sessionId: 'volle-id',
      worktree: existing
    })
  })

  it('lässt sich stage und sessions: nicht ins Ticket schreiben: link-failed mit der laufenden Session', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    deps.files = { ...deps.files, update: vi.fn(async () => ({ reason: 'locked' as const })) }

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toMatchObject({
      reason: 'link-failed',
      sessionId: 'volle-id',
      launched: true
    })
  })

  it('wirft das Schreiben ins Ticket, ebenso link-failed statt eines Wurfs (Ergebnisse, keine Ausnahmen)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    deps.files = {
      ...deps.files,
      update: vi.fn(async () => {
        throw new Error('kaputt')
      })
    }

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toMatchObject({
      reason: 'link-failed',
      sessionId: 'volle-id'
    })
    expect(await read(environment)).toBe(ticketText())
  })
})

describe('Fehlender Worktree-Ordner (Q77)', () => {
  it('legt keinen zweiten Worktree an und startet nichts: worktree-missing', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create } = startDependencies(runClaude)
    deps.worktrees.ticketWorktree = vi.fn(async () => ({ reason: 'worktree-missing' as const }))

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toEqual({ reason: 'worktree-missing' })
    expect(create).not.toHaveBeenCalled()
    expect(runClaude).not.toHaveBeenCalled()
  })
  it('scheitert die Frage an Git, legt es auch keinen an: worktree-unavailable (Q84)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create } = startDependencies(runClaude)
    deps.worktrees.ticketWorktree = vi.fn(async () => ({ reason: 'git-unavailable' as const }))

    expect(await startTicketUnattended(deps, environment, TICKET, chosen)).toEqual({ reason: 'worktree-unavailable' })
    expect(create).not.toHaveBeenCalled()
    expect(runClaude).not.toHaveBeenCalled()
  })
})
