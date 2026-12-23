/**
 * Gründe des Startdiensts im nativen Chat (cli-aufrufe/08, Review): Lässt sich der Turn, die Probe oder die Anmeldung
 * nicht zusammensetzen, bleibt der Grund (`flag-locked` …) erhalten, statt `unsupported` oder ein verlorener Turn zu
 * werden; `program-missing` heißt `not-installed`.
 */
import { describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { probePrint } from '@src/main/adapters/claude-native/access'
import { readOutput } from '@src/main/adapters/claude-native/output'
import { startPrint } from '@src/main/adapters/claude-native/request'
import type { CliCalls } from '@src/main/ports/agent-cli'
import { nativeSessionId } from '@src/shared/sessions/native-values'

const refusing = (reason: string): Pick<CliCalls, 'start'> => ({ start: vi.fn(async () => ({ reason }) as never) })
const options = { deadline: 1, signal: new AbortController().signal }
const call = { path: 'claude.chat', request: { values: {} } }

describe('Gründe bleiben erhalten', () => {
  it('Turn und Probe behalten den Grund', async () => {
    expect(await startPrint(refusing('flag-locked'), call, options, vi.fn())).toEqual({ reason: 'flag-locked' })
    expect(await probePrint(refusing('flag-unknown'), {}, options, vi.fn())).toEqual({ reason: 'flag-unknown' })
    expect(await startPrint(refusing('program-missing'), call, options, vi.fn())).toEqual({ reason: 'not-installed' })
  })

  it('der Turn endet mit dem Grund, nicht als verlorene Verbindung', () => {
    const id = v.parse(nativeSessionId, '36aa5542-67da-4a14-9ee5-8e8a44ec4db9')
    const output = readOutput(id, vi.fn(), vi.fn())
    expect(output.end({ reason: 'flag-locked' })).toEqual({ kind: 'failed', reason: 'flag-locked', reusable: true })
  })
})
