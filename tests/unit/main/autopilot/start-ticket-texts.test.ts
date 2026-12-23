/**
 * Der Start ohne Klick nimmt Bausteine der Vorlage aus dem einen Dienst der Prompttexte (cli-aufrufe/23): ein
 * überschriebener Baustein wirkt auch in den Vorlagen des Autopiloten, in der Sprache des Starts.
 */
import { jsonCallFiles } from '@src/main/adapters/app-data/call-files'
import { expect, it, vi } from 'vitest'
import { startTicketUnattended } from '@src/main/autopilot/start-ticket'
import { createPrompts } from '@src/main/prompts'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { PROMPT_CATALOGUE } from '@src/shared/prompts/catalogue'
import { fakeAppData } from '@tests/fakes/app-data'
import {
  environment,
  launchOf,
  put,
  started,
  startDependencies,
  TICKET,
  ticketText,
  useStartWorld
} from './start-ticket-world'

useStartWorld()

const base = PROMPT_CATALOGUE.texts.de['block.autopilot-worktree']
const stored = { texts: { 'block.autopilot-worktree': { de: { text: 'Arbeite allein im Worktree.', base } } } }

it('setzt einen im Dienst überschriebenen Baustein in die Vorlage des Autopiloten ein', async () => {
  await put(environment, TICKET, ticketText('task'))
  const runClaude = vi.fn<ClaudeProcess['runClaude']>(started)
  const { deps } = startDependencies(runClaude)
  // Die App steht auf Englisch; der Start fragt den Dienst in seiner eigenen Sprache.
  const prompts = createPrompts({
    file: jsonCallFiles(fakeAppData({ readChecked: () => ({ ok: true, value: stored }) })).prompts,
    language: () => 'en',
    log: { info: vi.fn(), warn: vi.fn() }
  })
  await startTicketUnattended({ ...deps, language: () => 'de', prompts }, environment, TICKET)
  const { prompt } = launchOf(runClaude)
  expect(prompt).toContain('\n\nArbeite allein im Worktree.\n\n')
  expect(prompt).not.toContain('Du arbeitest ohne mich')
  expect(prompt).not.toContain('{{baustein:')
})
