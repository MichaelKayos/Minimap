/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): der Auftrag eines Starts durch den Autopiloten, abgegriffen am
 * Ersatz für `claude --bg` in der Welt von `autopilot/start-ticket*.test.ts`: `startTicketUnattended` füllt die
 * eingebaute Vorlage des Einstiegs, hängt den Absatz für den Worktree an und setzt dessen Platzhalter ein.
 * Der Prompt ist das letzte Argument nach `--`. In de und en, für ein Ticket vom Typ task und bug.
 */
import { describe, expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { Language } from '@src/shared/i18n'
import { expectGolden } from '@tests/unit/shared/prompts/golden'
import {
  environment,
  launchOf,
  put,
  started,
  startDependencies,
  temp,
  TICKET,
  ticketText,
  useStartWorld
} from '../../autopilot/start-ticket-world'

useStartWorld()

describe.each<Language>(['de', 'en'])('Autopilot (%s)', (language) => {
  it.each(['task', 'bug'])('Ticket vom Typ %s', async (type) => {
    await put(environment, TICKET, ticketText(type))
    const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
    const { deps } = startDependencies(runClaude)
    await startTicketUnattended({ ...deps, language: () => language }, environment, TICKET)
    const { args, prompt } = launchOf(runClaude)
    expect(args.at(-2)).toBe('--')
    // Der Ordner der Welt liegt im Temp-Ordner; im Prompt darf er nicht stehen, sonst hinge die Aufzeichnung am Rechner.
    expect(prompt).not.toContain(temp)
    expectGolden(`autopilot/${type}.${language}.txt`, prompt)
  })
})
