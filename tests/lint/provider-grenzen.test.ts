import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const registry = 'src/main/providers/probe.ts'
const shared = 'src/shared/sessions/probe.ts'

describe('Gemeinsamer Anbieterzugriff', { timeout: 30_000 }, () => {
  it.each([
    ["export { listSessions } from '@anthropic-ai/claude-agent-sdk'", /ClaudeData/],
    ["export const load = () => import('@tanstack/ai-openai')", /TanStack AI/],
    ["export type Event = import('@tanstack/ai').StreamChunk", /TanStack AI/]
  ])('hält das SDK im Adapter bei %s', async (code, message) => {
    expect(await findings(registry, code)).toContainEqual(expect.stringMatching(message))
  })

  it.each([
    "export { createCodex } from '../adapters/codex/provider'",
    "export type { Pipe } from '../adapters/codex/process'",
    "export const load = () => import('../adapters/codex/provider')",
    "export type Pipe = import('../adapters/codex/process').Pipe"
  ])('sperrt den Adapter im Register bei %s', async (code) => {
    expect(await findings(registry, code)).toContainEqual(expect.stringMatching(/Anbieterregister/))
  })

  it.each([
    "export const allow = (id: string) => id === 'codex'",
    "export function allow(id: string) { switch (id) { case 'claude': return true } return false }",
    "export const allow = (id: string) => ['claude-code', 'codex'].includes(id)"
  ])('entscheidet ohne Anbieternamen bei %s', async (code) => {
    for (const file of [shared, probe.main, registry]) {
      expect(await findings(file, code)).toContainEqual(expect.stringMatching(/Anbieternamen/))
    }
    expect(await findings(probe.app, code)).toEqual([])
  })

  it('erlaubt den Port im Register und die Auswahl nach Fähigkeit', async () => {
    expect(await findings(registry, "export type { AgentTurns } from '../ports/agent-provider'")).toEqual([])
    expect(await findings(shared, "export const allow = (strategy: string) => strategy === 'direct'")).toEqual([])
  })
})
