import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createTicketClaims, workflowTicketClaim } from '@src/main/app/ticket-claims'
import type { Disposable } from '@src/main/ports/disposable'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { ClaudeStatus } from '@src/shared/claude-check'
import type { EngineEvent } from '@src/shared/workflows/engine'
import type { WorkflowProfile } from '@src/main/ports/workflow-profile'
import { definition, ok } from '../workflows/triggers/trigger-harness'

/** Die gemeinsame Reservierung je Ticket (workflows/28): reservieren, ablehnen, freigeben. */

const root = absolutePath('/a')
const path = '.scratch/f/issues/01-t.md'
const held = { reason: 'held' }

type Activations = Extract<ReturnType<WorkflowProfile['triggers']['read']>, { value: unknown }>['value']
/** Ein Ereignis ohne Lauf und Fassung; beides ergänzt der Test. */
type Step = EngineEvent extends infer E ? (E extends unknown ? Omit<E, 'runId' | 'revision'> : never) : never

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'ticket-claims-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const profile = () => jsonWorkflows(createAppData((name) => join(directory, name)))
const granted = (claim: Disposable | { reason: string }): Disposable => {
  if ('reason' in claim) throw new Error(claim.reason)
  return claim
}

describe('createTicketClaims', () => {
  it('lehnt den zweiten Anspruch ab, bis der erste freigibt', () => {
    const claims = createTicketClaims(profile(), 'posix')
    const first = granted(claims.claim(root, path))
    expect(claims.claim(root, path)).toEqual(held)
    expect(claims.claim(root, `./${path}`)).toEqual(held)
    first.dispose()
    const second = granted(claims.claim(root, path))
    // Ein verspätetes zweites Freigeben löst nicht die Reservierung des Nächsten.
    first.dispose()
    expect(claims.claim(root, path)).toEqual(held)
    second.dispose()
  })

  it('trennt Tickets und Umgebungen', () => {
    const claims = createTicketClaims(profile(), 'posix')
    granted(claims.claim(root, path))
    granted(claims.claim(root, '.scratch/f/issues/02-t.md'))
    granted(claims.claim(absolutePath('/b'), path))
  })

  it('erkennt denselben Ordner unter Windows in anderer Schreibung', () => {
    const claims = createTicketClaims(profile(), 'win32')
    granted(claims.claim(absolutePath('C:\\Repo'), path))
    expect(claims.claim(absolutePath('c:/repo'), path.replaceAll('/', '\\'))).toEqual(held)
  })

  /** Ein Lauf auf das Ticket, mit einem Schritt je Ereignis; die Aufgabe trägt die Nummer 3. */
  function run() {
    const runs = createWorkflowRuns(profile(), root)
    ok(runs.start(definition({ kind: 'ticket', path }), 'run-1'))
    const last = () => ok(runs.get('run-1')).run.checkpoints.at(-1)!
    const task = () => last().state.pending[0]!.invocationId
    const step = (event: Step) => {
      const { sequence, state } = last()
      ok(runs.apply({ ...event, runId: 'run-1', revision: state.revision } as EngineEvent, sequence))
    }
    const holder = () => {
      const claim = createTicketClaims(profile(), 'posix').claim(root, path)
      return 'reason' in claim ? claim.reason : undefined
    }
    return { runs, last, task, step, holder }
  }

  it('hält das Ticket mit dem Workflow-Lauf, auch nach einem Neustart, bis der Lauf endet', () => {
    const { step, task, holder } = run()
    expect(holder()).toBe('held')
    granted(createTicketClaims(profile(), 'posix').claim(absolutePath('/b'), path)).dispose()
    step({ kind: 'complete', invocationId: task() })
    expect(holder()).toBeUndefined()
  })

  it.each(['stop', 'cancel'] as const)('hält das Ticket nach %s, bis die offene Aufgabe abgeglichen ist', (kind) => {
    const { step, task, holder } = run()
    step({ kind })
    expect(holder()).toBe('held')
    step({ kind: 'reconcile', invocationId: task(), outcome: 'failed' })
    expect(holder()).toBeUndefined()
  })

  it('gibt das Ticket nach einem Fehlschlag ohne offene Aufgabe frei, bei einer unklaren nicht', () => {
    const failed = run()
    failed.step({ kind: 'fail', invocationId: failed.task() })
    expect(failed.last().state.status).toBe('failed')
    expect(failed.holder()).toBeUndefined()
    failed.step({ kind: 'retry', invocationId: failed.task(), safeToRepeat: true })
    expect(failed.holder()).toBe('held')
    failed.step({ kind: 'unknown', invocationId: failed.task() })
    expect(failed.last().state.status).toBe('blocked')
    expect(failed.holder()).toBe('held')
  })

  it('hält das Ticket, solange neben einer gescheiterten Aufgabe eine läuft', () => {
    const { runs, holder } = run()
    // Der Zustand eines Laufs mit zwei Zweigen: einer gescheitert, einer läuft noch.
    const data = profile()
    data.runs.change((current) => {
      const point = current!.runs[0]!.run.checkpoints.at(-1)!
      const [task] = point.state.pending
      const token = point.state.tokens[0]!
      point.state.status = 'failed'
      point.state.sequence = 90
      point.state.tokens.push({ ...token, id: 80 })
      point.state.pending = [
        { ...task!, status: 'failed' },
        { ...task!, status: 'running', tokenId: 80, invocationId: 81 }
      ]
      point.issued = []
      return current
    })
    expect(ok(runs.get('run-1')).run.checkpoints.at(-1)!.state.status).toBe('failed')
    expect(holder()).toBe('held')
  })

  it('gibt das Ticket frei, wenn der Lauf ohne Aufgabe in einer Sackgasse steht', () => {
    const { holder } = run()
    profile().runs.change((current) => {
      const point = current!.runs[0]!.run.checkpoints.at(-1)!
      Object.assign(point, { issued: [] })
      Object.assign(point.state, { status: 'blocked', pending: [] })
      return current
    })
    expect(holder()).toBeUndefined()
  })

  it('hält kein Ticket für einen Lauf mit anderem Auslöser', () => {
    ok(createWorkflowRuns(profile(), root).start(definition({ kind: 'file', path }), 'run-1'))
    granted(createTicketClaims(profile(), 'posix').claim(root, path))
  })

  describe('mit nicht lesbarem Laufjournal', () => {
    const corrupt = () => ({ reason: 'corrupt' as const })
    function unreadable(kind: 'ticket' | 'file', triggers?: () => { reason: 'corrupt' }) {
      const entry = { environment: root, trigger: { kind, path } }
      const value = { actor: 'human:x', entries: [entry] } as unknown as Activations
      const data = profile()
      const read = triggers ?? (() => ({ value }))
      const workflows = { ...data, runs: { ...data.runs, read: corrupt }, triggers: { ...data.triggers, read } }
      return createTicketClaims(workflows, 'posix')
    }

    it('sperrt die Umgebung mit einem Auslöser auf ein Ticket, mit eigenem Grund', () => {
      const claims = unreadable('ticket')
      expect(claims.claim(root, path)).toEqual({ reason: 'journal' })
      granted(claims.claim(absolutePath('/b'), path))
    })

    it('sperrt keine Umgebung ohne Auslöser auf ein Ticket', () => {
      granted(unreadable('file').claim(root, path))
    })

    it('sperrt, wenn auch die Aktivierungen nicht lesbar sind', () => {
      expect(unreadable('file', corrupt).claim(root, path)).toEqual({ reason: 'journal' })
    })
  })
})

describe('workflowTicketClaim', () => {
  const found: ClaudeStatus = { state: 'ok' }
  const missing: ClaudeStatus = { state: 'failed', missing: '', details: '', fix: { kind: 'install', command: '' } }
  function claude(now: ClaudeStatus, checked = now) {
    return { status: () => now, recheck: vi.fn(async () => checked) }
  }

  it('gibt die Reservierung zurück, wenn der Autopilot oder eine Session das Ticket hält', async () => {
    const claims = createTicketClaims(profile(), 'posix')
    const ticketHeld = vi.fn(async (): Promise<'free' | 'held' | 'unknown'> => 'held')
    const claim = workflowTicketClaim(claims, { ticketHeld }, claude(found))
    expect(await claim(root, path)).toEqual(held)
    ticketHeld.mockResolvedValue('unknown')
    expect(await claim(root, path)).toEqual({ reason: 'unknown' })
    ticketHeld.mockRejectedValueOnce(new Error('Sessions nicht lesbar'))
    expect(await claim(root, path)).toEqual({ reason: 'unknown' })
    ticketHeld.mockResolvedValue('free')
    granted(await claim(root, path))
    expect(claims.claim(root, path)).toEqual(held)
  })

  it.each([
    ['gefunden', claude(found), false],
    ['zu alt', claude({ ...missing, fix: { kind: 'update', command: '' } }), false],
    ['nicht gefunden', claude(missing), true],
    ['erst nach der Prüfung nicht gefunden', claude({ state: 'checking' }, missing), true]
  ])('sagt dem Autopiloten, ob Claude fehlt: %s', async (_when, status, expected) => {
    const answers: boolean[] = []
    const ticketHeld = async (_root: string, _ticket: string, withoutClaude: () => Promise<boolean>) => {
      answers.push(await withoutClaude())
      return 'free' as const
    }
    granted(await workflowTicketClaim(createTicketClaims(profile(), 'posix'), { ticketHeld }, status)(root, path))
    expect(answers).toEqual([expected])
  })
})
