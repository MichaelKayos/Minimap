/**
 * Aufzeichnung des heutigen Texts (cli-aufrufe/14): PTY-Übergabe aus Workflows. Zwei Stellen:
 * - `instruction` (`main/app/workflow-session-delivery.ts`): der Text mit Präfix `Skill <name>`, wie `createPromptPort`
 *   ihn einer neuen Session als Startprompt gibt (abgefangen an `start`).
 * - `deliverPrompt` (`main/app/workflow-prompt.ts`): was an eine bestehende Session in die PTY geht, Bracketed Paste
 *   und Enter (abgefangen an der Verbindung, Ersatz wie in `tests/unit/main/app/workflow-prompt.test.ts`).
 * Ohne eigenen Wortlaut, darum nur `.en`.
 */
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { deliverPrompt } from '@src/main/app/workflow-prompt'
import { promptReaderOf } from '@src/shared/rename/prompt-screen'
import { createPromptPort } from '@src/main/app/workflow-session-delivery'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import { targets } from '@src/shared/provider-settings'
import { expectGolden } from '@tests/unit/shared/prompts/golden'

async function startPrompt(prompt: string, skill?: string) {
  const environment = absolutePath('/projekt')
  const page = fakePage(1)
  const start = vi.fn(async (_request: unknown, input: { prompt?: string }) => {
    void input
    return { ok: true as const, sessionId: sid('abc') }
  })
  const port = createPromptPort({
    permitted: () => true,
    accepts: async () => true,
    platform: 'posix',
    dialog: { message: async () => 1 },
    start,
    resume: async () => ({ outcome: 'resumed' as const }),
    scopeOf: () => ({ alive: true }),
    project: () => environment,
    terminals: {
      terminalOwner: () => page,
      beginPrompt: () => true,
      endPrompt: () => {},
      isStopping: () => false,
      terminalForInput: () => undefined
    },
    list: {
      environmentSessions: async () => [],
      isHiddenSession: async () => false,
      listedAfresh: async () => undefined,
      schedulePush: () => {}
    }
  } as unknown as Parameters<typeof createPromptPort>[0])
  await port.send({
    environment,
    page,
    prompt,
    ...(skill ? { skill } : {}),
    target: 'new',
    provider: targets.background,
    readOnly: false,
    stillAllowed: async () => true
  } as unknown as Parameters<ReturnType<typeof createPromptPort>['send']>[0])
  expect(start).toHaveBeenCalledTimes(1)
  return start.mock.calls[0]![1].prompt!
}

it('Startprompt einer neuen Session, mehrzeilig mit Windows-Zeilenenden', async () => {
  expectGolden('pty-delivery/start.en.txt', await startPrompt('  Lies README.md.\r\nDann prüfe\tsrc/.  '))
})

it('Startprompt mit Skill', async () => {
  expectGolden('pty-delivery/start-skill.en.txt', await startPrompt('Prüfe das Ticket.', 'review'))
})

it('Einfügen in eine bestehende Session: Bracketed Paste, dann Enter', async () => {
  let value = ''
  const write = vi.fn((data: string) => {
    value = data === '\r' ? '' : data.slice(6, -6)
    return true
  })
  const screen = async () => {
    const line = '─'.repeat(30)
    const rows = [line, '❯ ' + value, line].map((text) => ({ text, solid: text }))
    return { rows, cursorRow: 1, cursorColumn: 2 + value.length }
  }
  const delivered = await deliverPrompt(
    {
      input: promptReaderOf('claude')!,
      current: () => true,
      stillAllowed: async () => true,
      connection: () => ({ screen, write }),
      listed: async () => ({ location: 'background' as const, status: 'free' as const }),
      pause: async () => {}
    } as unknown as Parameters<typeof deliverPrompt>[0],
    'Prüfe das Ticket.'
  )
  expect(delivered).toBe(true)
  expectGolden(
    'pty-delivery/einfuegen.en.json',
    write.mock.calls.map(([data]) => data)
  )
})
