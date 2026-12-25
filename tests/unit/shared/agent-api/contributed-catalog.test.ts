/**
 * Der vereinigte Katalog (agenten-zugriff/24): Aus der Operation einer Erweiterung folgen Werkzeug, Exitcode, Wort und
 * der Grund in der Überwachung, ohne dass eine Datei des Kerns sie nennt.
 */
import { describe, expect, it, vi } from 'vitest'
import { AGENT_OPERATIONS, unitedOperations } from '@src/shared/agent-api/catalog'
import { cliOutput, cliWordsOf } from '@src/shared/agent-api/cli-face'
import { defineOperation, reasonClass } from '@src/shared/agent-api/define-operation'
import { refusedReply } from '@src/shared/agent-api/door-frames'
import { KERNEL_OPERATIONS } from '@src/shared/agent-api/kernel-operations'
import { agentApiTools } from '@src/shared/agent-api/mcp-face'
import { reasonWords } from '@src/shared/agent-api/reason-words'
import { messagesFor } from '@src/shared/i18n'
import { MCP_CALL_REASONS } from '@src/shared/mcp/monitor'
import { definePlugin } from '@src/shared/plugins/define'
import { look, operationProbe } from '@tests/support/operation-probe'

vi.mock('@src/shared/plugins', async (original) => {
  const { corePlugins } = await original<typeof import('@src/shared/plugins')>()
  const { operationProbe: probe } = await import('@tests/support/operation-probe')
  return { corePlugins: [...corePlugins, probe] }
})
vi.mock('@src/shared/plugins/contracts', async (original) => {
  const { corePluginsWithContract } = await original<typeof import('@src/shared/plugins/contracts')>()
  const { operationProbe: probe } = await import('@tests/support/operation-probe')
  return { corePluginsWithContract: [...corePluginsWithContract, probe] }
})
vi.mock('@src/shared/plugins/messages', async (original) => {
  const actual = await original<typeof import('@src/shared/plugins/messages')>()
  const { operationProbeMessages: probe } = await import('@tests/support/operation-probe')
  return { ...actual, coreMessages: { ...actual.coreMessages, probe } }
})

describe('Katalog mit den Operationen der Erweiterungen', () => {
  it('nennt erst den Kern, dann die Erweiterungen, auch als Werkzeug', () => {
    expect(AGENT_OPERATIONS.slice(0, KERNEL_OPERATIONS.length)).toEqual(KERNEL_OPERATIONS)
    expect(AGENT_OPERATIONS.at(-1)).toBe(look)
    expect(agentApiTools(AGENT_OPERATIONS).map(({ name }) => name)).toContain('probe_look')
  })

  it('eine doppelte Kennung oder ein Grund mit zwei Klassen scheitert beim Laden', () => {
    expect(() => unitedOperations([look], [operationProbe])).toThrow('plugin-duplicate:operation:probe.look')
    const twin = { operations: [defineOperation({ ...look, id: 'twin.look', reasons: { 'probe-gone': 'conflict' } })] }
    expect(() => unitedOperations([], [operationProbe, twin])).toThrow('operation-reason-class:probe-gone')
  })

  it('der eigene Grund hat Exitcode und Wort in beiden Sprachen und steht in der Überwachung', () => {
    expect(reasonClass(AGENT_OPERATIONS, 'probe-gone')).toBe('absent')
    expect(cliOutput(refusedReply('probe-gone'), false, cliWordsOf('de'))).toMatchObject({
      exitCode: 4,
      stderr: 'Probe fehlt (probe-gone)\n'
    })
    expect(cliOutput(refusedReply('extension-off'), false, cliWordsOf('en'))).toMatchObject({
      exitCode: 5,
      stderr: 'extension off (extension-off)\n'
    })
    expect(reasonWords(messagesFor('en'))['probe-gone']).toBe('probe is gone')
    expect(MCP_CALL_REASONS).toEqual(expect.arrayContaining(['probe-gone', 'no-window', 'extension-off']))
  })

  it('jeder Grund des Katalogs hat ein Wort in beiden Sprachen', () => {
    for (const language of ['de', 'en'] as const) {
      const words = reasonWords(messagesFor(language))
      for (const { reasons } of AGENT_OPERATIONS)
        for (const reason of Object.keys(reasons)) expect(words[reason], `${language}: ${reason}`).toBeTruthy()
    }
  })

  it('Typen: Die Kennung beginnt mit der id der Erweiterung', () => {
    const data = { messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
    // @ts-expect-error `probe.look` gehört nicht zu `other`
    definePlugin({ ...data, id: 'other', operations: [look] })
  })
})
