/**
 * Schema des Starts eines nativen Turns (cli-aufrufe/16, Kriterium 1): die Grenze von 50 Verweisen prüft
 * `nativeStart`, bevor ein Prompt entsteht; ein Start mit mehr Verweisen wird abgewiesen.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { nativeStart } from '@src/shared/sessions/native-provider'

const start = (count: number) => ({
  sessionId: 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072',
  runId: 'lauf-1',
  config: { cwd: '/repo', model: 'default', effort: null, profile: 'read-only' },
  prompt: 'Frage',
  references: Array.from({ length: count }, (_, index) => ({ kind: 'quote', text: `Zitat ${index + 1}` }))
})

describe('nativeStart', () => {
  it('nimmt einen Start mit 50 Verweisen an', () => {
    const parsed = v.safeParse(nativeStart, start(50))
    expect(parsed.success).toBe(true)
    expect(parsed.success && parsed.output.references).toHaveLength(50)
  })

  it('weist einen Start mit 51 Verweisen ab', () => {
    const parsed = v.safeParse(nativeStart, start(51))
    expect(parsed.success).toBe(false)
    expect(parsed.issues?.map((issue) => issue.type)).toEqual(['max_length'])
  })
})
