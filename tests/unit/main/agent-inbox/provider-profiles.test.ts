/**
 * Dieselben Rechte bei jedem Anbieter (agent-inbox/17): jedes Profil, in V1 und mit den Werkzeugen der Inbox in V2,
 * ergibt mit dem echten Adapter jedes Anbieters denselben Ausgang.
 */
import { describe, expect, it } from 'vitest'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath, sessionIdFrom } from '@src/shared/brands'
import { inboxProviders, type ModelStep } from '@tests/fakes/provider-turns'

const base: TurnInput = {
  cwd: absolutePath('C:/Repo/Projekt'),
  threadId: 'thread',
  agentId: 'agent',
  deliveryId: 'delivery',
  runId: 'run',
  session: { kind: 'new', id: sessionIdFrom('00000000-0000-4000-8000-000000000001')! },
  prompt: 'Prüfe das.',
  capabilityProfile: 'read-only',
  deadline: 0
}
const versions = [
  ['V1', {}],
  ['V2', { managedMcp: { handle: 'a'.repeat(64) } }]
] as const
const profiles = ['read-only', 'workspace', 'full'] as const
const casesOf = (offered: readonly string[]) =>
  versions.flatMap(([version, managed]) =>
    profiles.filter((profile) => offered.includes(profile)).map((profile) => ({ version, managed, profile }))
  )

describe.each(inboxProviders)('Rechte über $provider', ({ bench, profiles: offered, denies }) => {
  const cases = casesOf(offered)
  const without = profiles.filter((profile) => !cases.some((item) => item.profile === profile))

  async function last(step: ModelStep, change: Partial<TurnInput>) {
    const { turns, alive } = bench(() => step)
    const events: TurnEvent[] = []
    const input = { ...base, ...change, deadline: Date.now() + 60_000 }
    for await (const event of turns.startTurn(input, new AbortController().signal)) events.push(event)
    expect(alive()).toBe(0)
    return events
  }

  it.each(cases)('$version, $profile: eine Entscheidung kommt an', async ({ managed, profile }) => {
    const events = await last({ kind: 'reply', body: 'Fertig' }, { ...managed, capabilityProfile: profile })
    expect(events.at(-1)).toMatchObject({ kind: 'result', decision: { kind: 'reply', body: 'Fertig' } })
  })

  it.runIf(denies).each(cases)(
    '$version, $profile: was nicht erlaubt ist, fragt den Menschen',
    async ({ managed, profile }) => {
      const events = await last('permission', { ...managed, capabilityProfile: profile })
      expect(events).toContainEqual({ kind: 'permission-required' })
      expect(events.at(-1)).toMatchObject({ kind: 'failure', reason: 'permission-required' })
    }
  )

  it.runIf(without.length)('startet mit einem Profil, das es dort nicht gibt, keinen Turn', async () => {
    for (const capabilityProfile of without)
      expect(await last({ kind: 'no_reply' }, { capabilityProfile })).toEqual([
        { kind: 'failure', reason: 'value-invalid' }
      ])
  })
})
