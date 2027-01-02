/** Die Dateioperationen prüfen die Stufe am Tor, auch vor der ersten Meldung eines Stroms. */
import { expect, it } from 'vitest'
import { createAccessRegister, createAgentApiGate } from '@src/main/agent-api'
import { fileReadHandlers } from '@src/main/agent-api/files/read-handlers'
import { fileWatchHandlers } from '@src/main/agent-api/files/watch-handlers'
import { holderOf } from '@src/shared/agent-api/caller'
import { isStream } from '@src/shared/agent-api/define-operation'
import { fileReads } from '@src/shared/agent-api/operations/read-files'
import { fileWatches } from '@src/shared/agent-api/operations/watch-files'
import { noServices } from '@tests/fakes/agent-board'
import { recordingEvents } from '@tests/fakes/event-sink'
import { readingOver } from '@tests/fakes/file-reading'
import { memoryFiles } from '@tests/fakes/memory-files'
import { codex, ownAgent, U } from '@tests/support/agent-api-example'
import { fileExamples } from '@tests/support/file-examples'
import { firstOf } from '@tests/support/stream-reader'

const operations = [...fileReads, ...fileWatches] as const
const inputs = fileExamples('artikel.md', 'a'.repeat(64))

it.each([codex, ownAgent])(
  'weist $kind unter der Stufe ab und lässt keine einmalige Bildfreigabe zu',
  async (caller) => {
    const files = memoryFiles({})
    const access = createAccessRegister({
      now: () => 1000,
      timer: () => ({ dispose() {} }),
      events: recordingEvents(),
      platform: 'posix',
      preGranted: () => ({})
    })
    const gate = createAgentApiGate({
      operations,
      handlers: {
        ...fileReadHandlers({ services: noServices, fileReading: readingOver(files) }),
        ...fileWatchHandlers({ services: noServices, files })
      },
      access
    })
    const holder = holderOf(caller)
    const show = { caller, operation: 'files.show-preview', input: inputs['files.show-preview'] }
    // Eigene Agenten haben bereits Ansicht, externe Clients beginnen ohne Stufe.
    expect(await gate.answer(show)).toMatchObject({
      reason: caller.kind === 'external' ? 'access-pending' : 'no-window'
    })
    access.grant(holder, U, 'view')
    expect(await gate.answer(show)).toMatchObject({ reason: 'no-window' })
    for (const op of operations) {
      if (op.id === show.operation) continue
      const request = { caller, operation: op.id, input: inputs[op.id] }
      const result = isStream(op)
        ? await firstOf((signal) => gate.subscribe({ ...request, signal }))
        : await gate.answer(request)
      expect(result, op.id).toMatchObject({ reason: 'access-pending' })
    }
    for (const level of ['see', 'control'] as const) {
      access.grant(holder, U, level)
      expect(
        await gate.answer({
          caller,
          operation: 'files.external-image',
          input: { address: 'https://example.org/a.png', once: true }
        })
      ).toMatchObject({ reason: 'human-only' })
    }
  }
)
