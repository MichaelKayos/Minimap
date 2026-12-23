/**
 * Der Start ohne Klick merkt jede gestartete Session als „automatisch“
 * (always-on-agents/06, Q17). Was ein Start tut, prüft
 * tests/unit/main/autopilot/start-ticket.test.ts; hier nur das Merken.
 */
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { UnattendedStartOutcome } from '@src/shared/autopilot/unattended-start'
import { unattendedStartOf } from '@src/main/app/unattended-start-parts'
import { sid } from '@tests/fakes/session-id'

const started = vi.hoisted(() => ({ result: undefined as unknown, deps: undefined as unknown }))

vi.mock('@src/main/autopilot', () => ({
  createUnattendedStart: (deps: unknown) => {
    started.deps = deps
    return { start: async () => started.result }
  }
}))

/** Der Start mit den Teilen, die das Merken braucht; die übrigen ruft der ersetzte Start nie. */
function startWith(result: UnattendedStartOutcome, more: Record<string, unknown> = {}) {
  started.result = result
  const markAutomatic = vi.fn()
  const parts = { markAutomatic, platform: { id: 'linux' }, ...more } as unknown as Parameters<
    typeof unattendedStartOf
  >[0]
  return { unattended: unattendedStartOf(parts), markAutomatic }
}

describe('Das Fenster der Umgebung für den Start', () => {
  it('findet es auch, wenn Fenster und Wächter den Ordner verschieden schreiben (Windows)', () => {
    const page = { id: 7 }
    startWith(
      { reason: 'no-window' },
      {
        platform: { id: 'win32' },
        registry: { environmentPages: () => [{ environment: { path: 'C:\\Demo' }, page }] }
      }
    )
    const { ownerOf } = started.deps as { ownerOf(path: string): unknown }
    expect(ownerOf('c:/demo')).toBe(page)
    expect(ownerOf('c:/anders')).toBeUndefined()
  })
})

it('gibt den Dienst der Prompttexte aus dem Zusammenbau an den Start weiter (cli-aufrufe/23)', () => {
  const prompts = { filled: vi.fn() }
  startWith({ reason: 'no-window' }, { prompts })
  expect((started.deps as { prompts: unknown }).prompts).toBe(prompts)
})

describe('Start ohne Klick: Kennzeichnung „automatisch“', () => {
  const environment = absolutePath('/demo')

  it('merkt die Session eines gelungenen Starts und gibt das Ergebnis unverändert zurück', async () => {
    const result = { sessionId: sid('auto'), worktree: '/demo.worktrees/a' }
    const { unattended, markAutomatic } = startWith(result)
    expect(await unattended.start(environment, '.scratch/a/issues/01.md')).toBe(result)
    expect(markAutomatic).toHaveBeenCalledWith(sid('auto'))
  })

  it('merkt nichts, wenn der Start scheitert', async () => {
    const { unattended, markAutomatic } = startWith({ reason: 'start-failed', launched: true })
    expect(await unattended.start(environment, '.scratch/a/issues/01.md')).toEqual({
      reason: 'start-failed',
      launched: true
    })
    expect(markAutomatic).not.toHaveBeenCalled()
  })

  it('merkt die Session auch, wenn nur der Eintrag ins Ticket scheiterte: Sie läuft für den Autopiloten (Q76)', async () => {
    const { unattended, markAutomatic } = startWith({ reason: 'link-failed', sessionId: sid('auto'), launched: true })
    await unattended.start(environment, '.scratch/a/issues/01.md')
    expect(markAutomatic).toHaveBeenCalledWith(sid('auto'))
  })
})
