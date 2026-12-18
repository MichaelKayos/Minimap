import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { autopilot as autopilotContract } from '@src/shared/contract/autopilot'
import { DEFAULT_AUTOPILOT, readAutopilotConfig, startSettingsOf } from '@src/shared/autopilot/config'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { environment, started, startDependencies, TICKET, useStartWorld, worktree } from './start-ticket-world'

useStartWorld()

describe('Autopilot-Konfiguration mit Anbieter-Wahl', () => {
  it('liest provider aus gespeicherter Konfiguration und fällt bei fehlendem oder ungültigem Wert sauber zurück', () => {
    expect(readAutopilotConfig({ provider: 'gemini' }).provider).toBe('gemini')
    expect(readAutopilotConfig({ provider: 'claude' }).provider).toBe('claude')
    expect(readAutopilotConfig({ provider: 'unbekannt' }).provider).toBeUndefined()
    expect(readAutopilotConfig({}).provider).toBeUndefined()
    expect(DEFAULT_AUTOPILOT.provider).toBeUndefined()
  })

  it('reicht provider über startSettingsOf weiter', () => {
    const settings = startSettingsOf({ ...DEFAULT_AUTOPILOT, provider: 'gemini' })
    expect(settings.provider).toBe('gemini')

    const defaultSettings = startSettingsOf(DEFAULT_AUTOPILOT)
    expect(defaultSettings.provider).toBeUndefined()
  })

  it('weicht bei fehlenden Turns nie auf Claude aus', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    const result = await startTicketUnattended(deps, environment, TICKET, { provider: 'gemini' })
    expect(result).toMatchObject({ reason: 'start-failed' })
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('akzeptiert Gemini-Modell-IDs in readAutopilotConfig und im Autopilot-Vertrag', () => {
    const config = readAutopilotConfig({ provider: 'gemini', model: 'gemini-4-neon-high' })
    expect(config.provider).toBe('gemini')
    expect(config.model).toBe('gemini-4-neon-high')

    const parsed = v.safeParse(autopilotContract.saveConfig.input, config)
    expect(parsed.success).toBe(true)
  })

  it('verknüpft die bestätigte Gesprächs-ID des Gemini-Turns ohne Terminal', async () => {
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    const sessionId = sid('55555555-ffdc-450c-b141-053dd203c54b')
    const dispose = vi.fn()
    deps.reserveTurn = vi.fn(() => ({ dispose }))
    deps.turnsFor = (id) =>
      id === 'gemini'
        ? {
            async *startTurn(input) {
              expect(input).toMatchObject({ cwd: worktree, model: 'gemini-4-neon-high', capabilityProfile: 'edit' })
              yield { kind: 'session-bound', sessionId }
              yield { kind: 'result', decision: { kind: 'no_reply' } }
            }
          }
        : undefined
    const result = await startTicketUnattended(deps, environment, TICKET, {
      provider: 'gemini',
      model: 'gemini-4-neon-high'
    })
    expect(result).toEqual({ sessionId, worktree })
    expect(deps.reserveTurn).toHaveBeenCalledWith(sessionId)
    expect(dispose).toHaveBeenCalledOnce()
    expect(runClaude).not.toHaveBeenCalled()
  })

  it('bricht bei einer bereits belegten Gesprächs-ID ab und verknüpft das Ticket nicht', async () => {
    const { deps } = startDependencies(vi.fn<ClaudeProcess['runClaude']>(started))
    deps.reserveTurn = () => undefined
    let aborted = false
    deps.turnsFor = () => ({
      async *startTurn(_input, signal) {
        yield { kind: 'session-bound', sessionId: sid('belegt') }
        aborted = signal.aborted
        yield { kind: 'result', decision: { kind: 'no_reply' } }
      }
    })
    const result = await startTicketUnattended(deps, environment, TICKET, { provider: 'gemini' })
    expect(aborted).toBe(true)
    expect(result).toMatchObject({ reason: 'start-failed' })
    expect(result).not.toHaveProperty('sessionId')
  })
})
