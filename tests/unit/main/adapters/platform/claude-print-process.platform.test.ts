import { describe, expect, it, vi } from 'vitest'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { printInput, runClaudePrint } from '@src/main/adapters/platform/claude-print-process'
import { createWindowsPlatform } from '@src/main/adapters/platform/win32'

type Print = NonNullable<ClaudeProcess['printClaude']>
type Write = (line: string | null) => boolean
const windows = process.platform === 'win32'
const direct: Print = (args, options, output) =>
  runClaudePrint(process.execPath, args, process.env, options, output, windows)

// Für beide Wege steht der Testprozess an Stelle der CLI. Es wird keine Installation gesucht.
const worker = createWindowsPlatform({
  find: () => ({ found: process.execPath, file: process.execPath, prefixArgs: [] }),
  exists: () => true,
  run: vi.fn(),
  findGit: () => undefined,
  runGit: vi.fn()
}).printClaude!

const initial = '{"message":"Grüße"}\n'
const answer = '{"answer":"✓"}\n'
const echo = 'process.stdin.pipe(process.stdout)'

it('meldet ein defektes Eingaberohr genau einmal und wiederholt keine abgelehnte Zeile', () => {
  const closed = vi.fn()
  const send = vi.fn(() => {
    throw new Error('EPIPE')
  })
  const input = printInput(send, closed)
  expect(input.write(answer)).toBe(false)
  expect(input.write(answer)).toBe(false)
  input.close()
  expect(send).toHaveBeenCalledOnce()
  expect(closed).toHaveBeenCalledOnce()
})

function options(controller = new AbortController()) {
  return { stdin: initial, signal: controller.signal, deadline: Date.now() + 10_000 }
}

describe.each([{ name: 'Direkt', print: direct }, ...(windows ? [{ name: 'Windows-Worker', print: worker }] : [])])(
  '$name',
  ({ print }) => {
    it('sendet ohne bestätigte Prozessbelegung weder den Auftrag noch eine Antwort', async () => {
      const onInput = vi.fn((send: Write) => send(null))
      const output = vi.fn()
      const beforeInput = vi.fn(async () => false)
      const result = await print(['-e', echo], { ...options(), onInput, beforeInput }, output)
      expect(beforeInput).toHaveBeenCalledOnce()
      expect(onInput).not.toHaveBeenCalled()
      expect(output).not.toHaveBeenCalled()
      expect(result).toHaveProperty('reason')
    })

    it('belegt die tatsächliche CLI-PID vor dem Auftrag bis zum bestätigten Ende', async () => {
      const events: string[] = []
      let actual = ''
      let claimed: number | undefined
      const result = await print(
        ['-e', 'process.stdin.once("data", () => console.log(process.pid))'],
        {
          ...options(),
          beforeInput: async (pid, exited) => {
            claimed = pid
            void exited.then(() => events.push('Ende'))
            events.push('belegt')
            return true
          },
          onInput: (send) => {
            events.push('gesendet')
            send(null)
          }
        },
        (text) => {
          actual += text
        }
      )
      expect(result).toHaveProperty('exitCode', 0)
      expect(Number(actual)).toBe(claimed)
      expect(events).toEqual(['belegt', 'gesendet', 'Ende'])
    })

    it('sendet die erste Zeile vor der Antwort und schließt die Eingabe erst ausdrücklich', async () => {
      let write: Write | undefined
      let output = ''
      const accepted: boolean[] = []
      const result = await print(
        ['-e', echo],
        {
          ...options(),
          onInput: (send) => {
            write = send
          }
        },
        (text) => {
          output += text
          if (output === initial && write) {
            accepted.push(write(answer), write(null), write(answer))
          }
        }
      )
      expect(result).toEqual({ exitCode: 0, stderr: '' })
      expect(output).toBe(initial + answer)
      expect(accepted).toEqual([true, true, false])
      expect(write?.(null)).toBe(false)
    })

    it('verwirft nach dem Prozessende jede weitere Eingabe', async () => {
      let write: Write | undefined
      const result = await print(
        ['-e', "process.stdin.once('data',()=>process.exit(0))"],
        {
          ...options(),
          onInput: (send) => {
            write = send
          }
        },
        vi.fn()
      )
      expect(result).toEqual({ exitCode: 0, stderr: '' })
      expect(write?.(answer)).toBe(false)
    })

    it('sperrt den Schreiber bereits beim Abbruch des laufenden Prozesses', async () => {
      let write: Write | undefined
      const controller = new AbortController()
      let accepted: boolean | undefined
      const result = await print(
        ['-e', echo],
        {
          ...options(controller),
          onInput: (send) => {
            write = send
          }
        },
        () => {
          controller.abort()
          accepted = write?.(answer)
        }
      )
      expect(result).toEqual({ reason: 'canceled' })
      expect(accepted).toBe(false)
      expect(write?.(null)).toBe(false)
    })

    it('meldet keine Eingabe für einen schon abgebrochenen Auftrag', async () => {
      const controller = new AbortController()
      controller.abort()
      const onInput = vi.fn()
      expect(await print(['-e', echo], { ...options(controller), onInput }, vi.fn())).toEqual({ reason: 'canceled' })
      expect(onInput).not.toHaveBeenCalled()
    })

    it('reicht die Variablen des MCP-Endpunkts am Filter vorbei, sonst nichts Eigenes (mcp-server/03)', async () => {
      let printed = ''
      const result = await print(
        ['-e', 'console.log(JSON.stringify([process.env.MINIMAP_MCP_TOKEN, process.env.MINIMAP_FREMD ?? null]))'],
        { ...options(), env: { MINIMAP_MCP_TOKEN: 'mm_test' } },
        (text) => {
          printed += text
        }
      )
      expect(result).toEqual({ exitCode: 0, stderr: '' })
      expect(JSON.parse(printed)).toEqual(['mm_test', null])
    })
  }
)
