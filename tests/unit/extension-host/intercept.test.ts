/**
 * Eingriffe einer Nutzer-Erweiterung im Erweiterungs-Host (architecture/136), über die Frame-Verbindung: Ihr
 * Haupt-Teil meldet mit `api.workflows.intercept` einen Handler je erklärter Ebene an; fragt der Kern
 * (`extension-host.intercept`), antwortet der Host mit `reply`. Ein Handler, der wirft, stört weder andere
 * Erweiterungen noch den Host.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { extensionHost } from '@src/shared/contract/extension-host'
import { events } from '@src/shared/contract/events/subscribe'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
import { runHost } from '@src/extension-host/run'
import type { ExtensionContext } from '@src/shared/extension-api/api'
import { fakeCore } from '@tests/connection-ipc/fake-core'
import { channelMain } from '@tests/connection-ipc/node-port'

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

const manifest = (id: string) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  intercepts: { task: { reasons: ['gesperrt'] } },
  messages: { en: {} }
})

/** `start`: Der Kern lässt die Instanzen gleich starten (`parts`, erweiterungen/19); ohne starten sie beim ersten Gebrauch. */
async function hosted(modules: Record<string, { activate?: (context: ExtensionContext) => unknown }>, start = true) {
  const { port1, port2 } = channelMain()
  cleanups.push(() => (port1.close(), port2.close()))
  const core = fakeCore(portStream(port1), {
    [extensionHost.parts.channel]: () =>
      Object.keys(modules).map((key) => ({ key, manifest: manifest(key), code: key, start })),
    [events.subscribe.channel]: () => ({ refused: [] })
  })
  const connected = await connectFrames(portStream(port2), { build: 'build-1' })
  if ('reason' in connected) throw new Error(connected.reason)
  void runHost(connected, async ({ code }) => ({ default: modules[code] }))
  const said = (channel: string) => core.messages.filter((one) => one.channel === channel).map(({ input }) => input)
  const ask = (call: number, key: string, level: 'run' | 'task' = 'task') =>
    core.send(extensionHost.intercept.channel, { call, key, level, step: { level, task: 't', fields: {} } })
  return {
    core,
    ask,
    replies: () => said(extensionHost.reply.channel),
    entered: () => said(extensionHost.enter.channel)
  }
}

describe('Eingreifer im Erweiterungs-Host', () => {
  it('beantwortet die Frage des Kerns mit der Antwort des Handlers; vorher sagt er, wem ein Absturz gälte', async () => {
    const refused: unknown[] = []
    const { ask, replies, entered } = await hosted({
      wache: {
        activate: ({ api }) => {
          api.workflows.intercept('task', (step) => (step.task === 't' ? { reject: 'gesperrt' } : { allow: true }))
          refused.push(api.workflows.intercept('run', () => ({ allow: true })))
        }
      },
      still: {}
    })
    await vi.waitFor(() => expect(entered()).toEqual([{ key: 'wache' }, { key: 'still' }]))
    ask(1, 'wache')
    ask(2, 'still')
    ask(3, 'fremd')
    await vi.waitFor(() =>
      expect(replies()).toEqual(
        expect.arrayContaining([
          { call: 1, answer: { output: { reject: 'gesperrt' } } },
          // Erklärt, aber ohne Handler: Sie hat nichts einzuwenden.
          { call: 2, answer: { output: { allow: true } } },
          { call: 3, answer: { reason: 'not-running' } }
        ])
      )
    )
    expect(entered()).toContainEqual({ key: 'wache' })
    expect(refused).toEqual([{ reason: 'not-declared' }])
  })

  it('ein Handler, der wirft, ist ein Fehler dieses Aufrufs; andere Erweiterungen antworten weiter', async () => {
    const { ask, replies, entered } = await hosted({
      kaputt: {
        activate: ({ api }) =>
          void api.workflows.intercept('task', () => {
            throw new Error('kaputt')
          })
      },
      heil: { activate: ({ api }) => void api.workflows.intercept('task', () => ({ allow: true })) }
    })
    await vi.waitFor(() => expect(entered()).toHaveLength(2))
    ask(1, 'kaputt')
    ask(2, 'heil')
    await vi.waitFor(() =>
      expect(replies()).toEqual(
        expect.arrayContaining([
          { call: 1, answer: { reason: 'failed' } },
          { call: 2, answer: { output: { allow: true } } }
        ])
      )
    )
    ask(3, 'heil')
    await vi.waitFor(() => expect(replies()).toContainEqual({ call: 3, answer: { output: { allow: true } } }))
  })

  it('abgemeldet antwortet die Instanz wieder mit erlauben', async () => {
    let off: (() => void) | undefined
    const { ask, replies, entered } = await hosted({
      wache: {
        activate: ({ api }) => {
          const added = api.workflows.intercept('task', () => ({ reject: 'gesperrt' }))
          if (typeof added === 'function') off = added
        }
      }
    })
    await vi.waitFor(() => expect(entered()).toHaveLength(1))
    off?.()
    ask(1, 'wache')
    await vi.waitFor(() => expect(replies()).toEqual([{ call: 1, answer: { output: { allow: true } } }]))
  })

  it('noch nicht gestartet, startet die Frage die Instanz und beantwortet sie dann (erweiterungen/19)', async () => {
    const { ask, replies, entered } = await hosted(
      { wache: { activate: ({ api }) => void api.workflows.intercept('task', () => ({ reject: 'gesperrt' })) } },
      false
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(entered()).toEqual([])
    ask(1, 'wache')
    await vi.waitFor(() => expect(replies()).toEqual([{ call: 1, answer: { output: { reject: 'gesperrt' } } }]))
    // Vor `activate` und vor dem Handler sagt er, wem ein Absturz gälte.
    expect(entered()).toEqual([{ key: 'wache' }, { key: 'wache' }])
  })

  it('während activate noch läuft, wartet die Antwort auf die Anmeldung, statt zu erlauben', async () => {
    let ready: () => void = () => {}
    const { ask, replies, entered } = await hosted({
      wache: {
        activate: async ({ api }) => {
          await new Promise<void>((resolve) => (ready = resolve))
          api.workflows.intercept('task', () => ({ reject: 'gesperrt' }))
        }
      }
    })
    await vi.waitFor(() => expect(entered()).toHaveLength(1))
    ask(1, 'wache')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(replies()).toEqual([])
    ready()
    await vi.waitFor(() => expect(replies()).toEqual([{ call: 1, answer: { output: { reject: 'gesperrt' } } }]))
  })
})
