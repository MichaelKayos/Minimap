// Der Port der Interaktionsseiten für Workflows (agent-driven-interactions/22): liest nur die Entscheidungen der
// eigenen Umgebung, über die abgelaufenen Stände, und beschreibt nichts.
import { describe, expect, it, vi } from 'vitest'
import { createWorkflowDecisions } from '@src/main/interaction-frame'
import { absolutePath } from '@src/shared/brands'
import type { Interaction } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { choiceArgs, ok, opened, owner, T0 } from '../../shared/interactions/interactions.testutil'

const ENV = absolutePath('/projekt')
const release = { field: 'optionId', values: ['pilot'] }
const inEnv = (interaction: Interaction, environmentId: string = ENV): Interaction => ({
  ...interaction,
  owner: { ...owner, environmentId }
})
const approved = () =>
  ok(submitResponse(opened(), { eventId: 'e1', version: 1, kind: 'answer', payload: { optionId: 'pilot' } }, T0))
    .interaction

describe('Entscheidungen für Workflows', () => {
  it('meldet die Freigabe einer Entscheidung der Umgebung', async () => {
    const interactionsOf = vi.fn(() => [inEnv(approved())])
    const decisions = createWorkflowDecisions({ interactionsOf, now: () => T0 })
    expect(await decisions.verdict(ENV, 'i7', release)).toEqual({ kind: 'released', eventId: 'e1', version: 1 })
    expect(interactionsOf).toHaveBeenCalledWith(ENV)
  })

  it('kennt keine Entscheidung einer anderen Umgebung und keine unbekannte ID', async () => {
    const decisions = createWorkflowDecisions({ interactionsOf: () => [inEnv(approved(), '/anderes')], now: () => T0 })
    expect(await decisions.verdict(ENV, 'i7', release)).toEqual({ kind: 'open', cause: 'missing' })
    expect(await decisions.verdict(ENV, 'i8', release)).toEqual({ kind: 'open', cause: 'missing' })
  })

  it('liest das Ablaufdatum mit der Uhr des Ports', async () => {
    const due = inEnv(opened({ ...choiceArgs, expiresAt: new Date(T0 + 5).toISOString() }))
    const decisions = createWorkflowDecisions({ interactionsOf: () => [due], now: () => T0 + 5 })
    expect(await decisions.verdict(ENV, 'i7', release)).toEqual({ kind: 'refused', cause: 'expired' })
  })
})
