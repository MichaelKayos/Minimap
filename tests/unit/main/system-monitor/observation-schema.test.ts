import { expect, it } from 'vitest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'

import * as v from 'valibot'
import { monitor } from '@src/shared/contract/monitor'

it('prüft Beobachtungen an der Grenze zum Systemmonitor', async () => {
  const trace = createTraceStore().ports.openMonitor().start('measure')
  await trace.child('processTrees', async () => 1)
  await trace.child('systemList', async () => 2)
  const { observations = [] } = trace.finish('ok')
  expect(observations).toHaveLength(3)
  const base = { app: [], terminals: [], claudeCode: { state: 'none' } }
  expect(v.safeParse(monitor.snapshot.value, { ...base, observations }).success).toBe(true)
  expect(
    v.safeParse(monitor.snapshot.value, { ...base, observations: [...observations, observations[0]] }).success
  ).toBe(false)
  for (const invalid of [
    { operation: '/secret' },
    { source: '/secret' },
    { traceId: '/secret' },
    { message: '/secret' },
    { timestamp: -1 },
    { durationMs: -1 }
  ]) {
    expect(
      v.safeParse(monitor.snapshot.value, { ...base, observations: [{ ...observations[0], ...invalid }] }).success
    ).toBe(false)
  }
})
