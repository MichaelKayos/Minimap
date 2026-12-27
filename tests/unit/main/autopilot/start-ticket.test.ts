import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { memoryAppData } from '@tests/fakes/app-data'
import { createAssignments } from '@src/main/workflow/assignment'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { messagesFor } from '@src/shared/i18n'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { AutopilotStartSettings } from '@src/shared/autopilot/unattended-start'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import {
  counter,
  environment,
  launchOf,
  put,
  read,
  started,
  startDependencies,
  temp,
  TICKET,
  ticketText,
  useStartWorld,
  worktree
} from './start-ticket-world'

useStartWorld()

describe('Start ohne Klick (always-on-agents/03)', () => {
  it('legt zuerst den Worktree an (Basis HEAD), bereitet ihn vor und startet claude --bg darin mit Vorlage, Modell, Effort und Modus', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create, form, prepare } = startDependencies(runClaude)
    deps.board.assignments = createAssignments(deps.files, jsonReviews(memoryAppData().appData), {
      head: async () => ({ reason: 'missing' })
    })
    const capture = vi.spyOn(deps.board.assignments, 'capture')
    const settings: AutopilotStartSettings = { model: 'opus', effort: 'high' }

    const result = await startTicketUnattended(deps, environment, TICKET, settings)

    expect(result).toEqual({ sessionId: 'volle-id', worktree })
    expect(capture).toHaveBeenCalledBefore(create)
    expect(deps.board.assignments.read(environment, TICKET)?.criteria).toEqual(['a'])
    expect(form).toHaveBeenCalledWith(environment, { ticket: TICKET, feature: 'board' })
    expect(create).toHaveBeenCalledExactlyOnceWith(
      environment,
      {
        kind: 'new',
        base: 'main',
        ticket: TICKET,
        feature: 'board',
        short: '7f3a'
      },
      undefined,
      'autopilot'
    )
    expect(prepare).toHaveBeenCalledOnce()
    expect(prepare.mock.calls[0]![1]).toBe(worktree)
    // Erst der Worktree, dann die Vorbereitung, dann claude.
    expect(create.mock.invocationCallOrder[0]).toBeLessThan(prepare.mock.invocationCallOrder[0]!)
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(runClaude.mock.invocationCallOrder[0]!)
    const launch = launchOf(runClaude)
    expect(launch.args).toEqual(
      expect.arrayContaining(['--bg', '--model=opus', '--effort=high', '--permission-mode=auto', '--name=#12 Karte'])
    )
    expect(launch.cwd).toBe(worktree)
    expect(launch.env).toMatchObject({
      MINIMAP_WORKTREE: 'board-12',
      MINIMAP_WORKTREE_BRANCH: 'minimap/board/12-karte'
    })
    // Die eingebaute Vorlage „Automatisch umsetzen“, gefüllt wie ein Start am Ticket, mit dem Absatz für den Agenten.
    expect(launch.prompt).toContain(`Setze ${TICKET} test-first um.`)
    expect(launch.prompt).toContain('Du arbeitest im Worktree board-12 (Branch minimap/board/12-karte, Basis main).')
    expect(launch.prompt).not.toContain('{{')
  })

  it('gibt ohne Fenster die feste Fragezeile auch in der englischen Vorlage mit', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    await startTicketUnattended({ ...deps, withoutWindow: true, language: () => 'en' }, environment, TICKET)
    expect(launchOf(runClaude).prompt).toContain('**Frage:**')
  })

  it('sagt mit Fenster in beiden Sprachen, wie der Agent den Nutzer fragt (agent-inbox/13)', async () => {
    for (const language of ['de', 'en'] as const) {
      const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
      const { deps } = startDependencies(runClaude)
      await startTicketUnattended({ ...deps, language: () => language }, environment, TICKET)
      const { prompt } = launchOf(runClaude)
      expect(prompt.split('**Frage:**')).toHaveLength(2)
      expect(prompt).toContain('## Comments')
      expect(prompt).toContain(messagesFor(language).autopilot.questionNote('**Frage:**'))
      expect(prompt).not.toContain(messagesFor(language).autopilot.headlessNote('**Frage:**'))
    }
  })

  it('schreibt stage (Zielspalte) und sessions: in die Kopie im Worktree, der Hauptordner bleibt Byte für Byte', async () => {
    const before = await read(environment)
    const { deps } = startDependencies(vi.fn<ClaudeProcess['runClaude']>(started))

    await startTicketUnattended(deps, environment, TICKET)

    const copy = await read(worktree)
    expect(copy).toMatch(/^stage: build$/m)
    expect(copy).toContain('volle-id')
    expect(await read(environment)).toBe(before)
  })

  it('hat das Ticket schon einen Worktree, startet die Session darin, ohne neuen und ohne Vorbereitung (Q24)', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    await put(existing, TICKET, ticketText())
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create, form, prepare } = startDependencies(runClaude, { existing })

    const result = await startTicketUnattended(deps, environment, TICKET)

    expect(result).toEqual({ sessionId: 'volle-id', worktree: existing })
    expect(form).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()
    expect(prepare).not.toHaveBeenCalled()
    expect(launchOf(runClaude).cwd).toBe(existing)
    expect(await read(existing)).toMatch(/^stage: build$/m)
  })

  it('bereitet mit prepare auch den vorhandenen Worktree vor, vor dem Start (Erneut starten nach Vorbereitung gescheitert)', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    await put(existing, TICKET, ticketText())
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create, prepare } = startDependencies(runClaude, { existing })

    const result = await startTicketUnattended(deps, environment, TICKET, { prepare: true })

    expect(result).toEqual({ sessionId: 'volle-id', worktree: existing })
    expect(create).not.toHaveBeenCalled()
    expect(prepare).toHaveBeenCalledOnce()
    expect(prepare.mock.calls[0]![1]).toBe(existing)
    expect(prepare.mock.invocationCallOrder[0]).toBeLessThan(runClaude.mock.invocationCallOrder[0]!)
  })

  it('scheitert die erneute Vorbereitung, startet keine Session, der Worktree bleibt', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    await put(existing, TICKET, ticketText())
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, {
      existing,
      prepare: async () => ({ ok: false, step: 'setup', approval: ['npm ci'] })
    })

    expect(await startTicketUnattended(deps, environment, TICKET, { prepare: true })).toEqual({
      reason: 'prepare-failed',
      worktree: existing,
      affected: ['npm ci'],
      failure: 'setup-approval'
    })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('liest das Ticket aus der Kopie im vorhandenen Worktree', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    // Im Worktree ist es ein Bug geworden: Es gilt die Vorlage für Bugs.
    await put(existing, TICKET, ticketText('bug'))
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { existing })

    await startTicketUnattended(deps, environment, TICKET)

    expect(launchOf(runClaude).prompt).toContain(`Behebe den Bug in ${TICKET}.`)
  })

  it('blendet die Claude-Konfiguration auto aus, startet er mit „Änderungen annehmen“', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, autoModeHidden } = startDependencies(runClaude, { autoModeHidden: true })

    await startTicketUnattended(deps, environment, TICKET)

    expect(autoModeHidden).toHaveBeenCalledWith(worktree, undefined)
    expect(launchOf(runClaude).args).toContain('--permission-mode=acceptEdits')
  })

  it('„Alles erlauben“ setzt er nie, auch nicht aus ungültigen Einstellungen', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    const settings = { profile: 'full' } as unknown as AutopilotStartSettings

    await startTicketUnattended(deps, environment, TICKET, settings)

    expect(launchOf(runClaude).args).toContain('--permission-mode=auto')
    expect(launchOf(runClaude).args).not.toContain('--permission-mode=bypassPermissions')
  })

  it('startet mit dem gewählten Profil über die Abbildung seines Wegs (cli-aufrufe Q45)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)

    await startTicketUnattended(deps, environment, TICKET, { profile: 'approval' })

    expect(launchOf(runClaude).args).toContain('--permission-mode=manual')
  })

  it('nimmt die Abweichungen von claude.autopilot, nicht die des Terminals (Q44, Q45)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const mode = (value: string) => ({ profiles: { workspace: { 'permission-mode': { value } } } })
    const stored = (path: string) =>
      path === 'claude.autopilot' ? mode('dontAsk') : path === 'claude.terminal' ? mode('plan') : {}
    const { deps } = startDependencies(runClaude, { stored })

    await startTicketUnattended(deps, environment, TICKET)

    expect(launchOf(runClaude).args).toContain('--permission-mode=dontAsk')
  })

  it('eine Abweichung auf bypassPermissions setzt er nicht, sondern auto', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const stored = (path: string) =>
      path === 'claude.autopilot'
        ? { profiles: { workspace: { 'permission-mode': { value: 'bypassPermissions' } } } }
        : {}
    const { deps } = startDependencies(runClaude, { stored })

    await startTicketUnattended(deps, environment, TICKET)

    expect(launchOf(runClaude).args).toContain('--permission-mode=auto')
  })

  it('nimmt die in den Einstellungen gewählte Vorlage des Einstiegs', async () => {
    await put(environment, TICKET, ticketText('bug'))
    const chosen: SessionTemplate = {
      id: 'eigener-bug',
      origin: 'repo',
      name: 'Eigener Bug',
      description: '',
      prompt: 'Eigene Vorlage für {{datei}}',
      entries: ['auto-bug-ticket'],
      defaults: []
    }
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { templates: { repo: [chosen] } })

    await startTicketUnattended(deps, environment, TICKET, { templates: { 'auto-bug-ticket': 'eigener-bug' } })

    expect(launchOf(runClaude).prompt).toContain(`Eigene Vorlage für ${TICKET}`)
  })
})

describe('Scheitert ein Schritt, bleibt der Worktree, und es startet keine Session (Q14, Q33)', () => {
  it('Vorbereitung gescheitert: Grund und die Ausgabe des Befehls, das Ticket bleibt unverändert', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, {
      prepare: async (_environment, _path, _worktree, report) => {
        report.output('> npm ci\n')
        report.output('npm ERR! kaputt\n')
        return { ok: false, step: 'setup', command: 'npm ci', exitCode: 1 }
      }
    })

    const result = await startTicketUnattended(deps, environment, TICKET)

    expect(result).toEqual({
      reason: 'prepare-failed',
      worktree,
      output: '> npm ci\nnpm ERR! kaputt',
      failure: 'preparation-failed'
    })
    expect(runClaude).not.toHaveBeenCalled()
    expect(await read(worktree)).toBe(ticketText())
    expect(await read(environment)).toBe(ticketText())
  })

  it('Befehle der Vorbereitung noch nicht zugelassen (Q34): Vorbereitung gescheitert mit setup-approval, die Befehle als eigenes Feld, nicht als Ausgabe (Q78, Q82)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, {
      prepare: async () => ({ ok: false, step: 'setup', approval: ['npm ci', 'npm run build'] })
    })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      reason: 'prepare-failed',
      worktree,
      affected: ['npm ci', 'npm run build'],
      failure: 'setup-approval'
    })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('Dateien ließen sich nicht in den Worktree kopieren: Vorbereitung gescheitert, die Dateien als eigenes Feld (Q82)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, {
      prepare: async () => ({ ok: false, step: 'copy', files: ['.env', 'config/local.json'] })
    })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      reason: 'prepare-failed',
      worktree,
      affected: ['.env', 'config/local.json'],
      failure: 'preparation-failed'
    })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('Start gescheitert: Grund und nur die Ausgabe von claude, ohne Satz der App (Q78); das Ticket bleibt unverändert', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({
      stdout: '',
      stderr: 'Error: model not available',
      exitCode: 2
    }))
    const { deps } = startDependencies(runClaude)

    const result = await startTicketUnattended(deps, environment, TICKET)

    expect(result).toMatchObject({ reason: 'start-failed', worktree, failure: 'cli-failed' })
    expect('output' in result && result.output).toBe('Error: model not available')
    expect(result).not.toHaveProperty('launched')
    expect(await read(worktree)).toBe(ticketText())
  })

  it('verlangt Claude Code die Bestätigung des neuen Ordners: Start gescheitert mit der Art workspace-trust, ohne Satz der App als Ausgabe (Q78)', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({
      stdout: '',
      stderr: 'Workspace not trusted. Run `claude` once and accept the trust prompt.',
      exitCode: 1
    }))
    const { deps } = startDependencies(runClaude)

    const result = await startTicketUnattended(deps, environment, TICKET)

    expect(result).toMatchObject({ reason: 'start-failed', worktree, failure: 'workspace-trust' })
    expect(result).not.toHaveProperty('output')
    expect(await read(worktree)).toBe(ticketText())
  })

  it('lief claude --bg, findet die App die Session aber nicht: Start gescheitert mit launched', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(async () => ({
      stdout: 'backgrounded · unbekannt1',
      stderr: '',
      exitCode: 0
    }))
    const { deps } = startDependencies(runClaude)

    const result = await startTicketUnattended(deps, environment, TICKET)
    expect(result).toMatchObject({ reason: 'start-failed', worktree, launched: true })
    // Was claude --bg schrieb, nicht der Satz der App, dass sie die Session nicht fand.
    expect('output' in result && result.output).toBe('backgrounded · unbekannt1')
  })

  it('Anlegen gescheitert: Grund von Git als Feld, keine Kennung als Ausgabe (Q78), kein Worktree', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    deps.worktrees.create = vi.fn(async () => ({ reason: 'exit' as const }))

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      reason: 'worktree-failed',
      worktreeReason: 'exit'
    })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('Git taugt hier nicht: kein Worktree, kein Start', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create } = startDependencies(runClaude, { unavailable: true })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({ reason: 'worktree-unavailable' })
    expect(create).not.toHaveBeenCalled()
  })
})

describe('Was vor dem Worktree feststehen muss', () => {
  it.each([
    ['ein Wayfinding-Ticket', 'research', 'wrong-type'],
    ['ein Review', 'review', 'wrong-type']
  ])('%s startet nicht', async (_name, type, reason) => {
    await put(environment, TICKET, ticketText(type))
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps, create } = startDependencies(runClaude)

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({ reason })
    expect(create).not.toHaveBeenCalled()
  })

  it('ein fehlendes Ticket oder ein Pfad außerhalb des Boards: ticket-unreadable', async () => {
    const { deps, create } = startDependencies(vi.fn<ClaudeProcess['runClaude']>(started))

    expect(await startTicketUnattended(deps, environment, '.scratch/board/issues/99-fehlt.md')).toEqual({
      reason: 'ticket-unreadable'
    })
    expect(await startTicketUnattended(deps, environment, '../draussen/issues/01-x.md')).toEqual({
      reason: 'ticket-unreadable'
    })
    expect(create).not.toHaveBeenCalled()
  })

  it('ohne offenes Fenster der Umgebung: no-window, kein Worktree', async () => {
    const { deps, create } = startDependencies(vi.fn<ClaudeProcess['runClaude']>(started), { owner: undefined })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({ reason: 'no-window' })
    expect(create).not.toHaveBeenCalled()
  })
})

describe('Fehlt das Ticket im Worktree', () => {
  it('kopiert die Fassung des Hauptordners hinein, vor dem Start; stage und sessions: stehen dort, der Hauptordner bleibt', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { copyTicket: false })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      sessionId: 'volle-id',
      worktree
    })
    expect(await read(worktree)).toMatch(/^stage: build$/m)
    expect(await read(worktree, '.scratch/board/spec.md')).toBe('# Board\n')
    expect(await read(environment)).toBe(ticketText())
  })

  it('auch in einem vorhandenen Worktree ohne die Datei (zurück nach „Bereit“, Q24)', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    await mkdir(existing, { recursive: true })
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { existing })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      sessionId: 'volle-id',
      worktree: existing
    })
    expect(await read(existing)).toMatch(/^stage: build$/m)
    expect(await read(environment)).toBe(ticketText())
  })

  it('lässt es sich nicht kopieren: ticket-copy-failed ohne Ausgabe (Q78), mit der Datei (Q82), kein claude, der Worktree bleibt', async () => {
    const existing = join(temp, `app-${counter}.worktrees`, 'board-12-alt')
    // Wo der Ordner des Tickets hin müsste, liegt eine Datei.
    await put(existing, '.scratch/board/issues', 'keine Ordner')
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude, { existing })

    expect(await startTicketUnattended(deps, environment, TICKET)).toEqual({
      reason: 'ticket-copy-failed',
      worktree: existing,
      affected: [TICKET]
    })
    expect(runClaude).not.toHaveBeenCalled()
    expect(await read(environment)).toBe(ticketText())
  })
})
