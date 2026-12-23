import type { InteractionFailureMessages } from '../de/interaction-failure'

export const interactionFailure: InteractionFailureMessages = {
  service: 'Service',
  attempt: 'Attempt duration',
  recovery: 'Available from',
  ms: (value) => `${value.toLocaleString('en-US')} ms`,
  strategy: 'On failure',
  strategies: { retry: 'Retry', abort: 'Abort', cache: 'Local copy' },
  retries: 'Additional attempts',
  pause: 'Pause in ms',
  timeline: 'Timeline · simulated',
  number: 'Attempt',
  start: 'Start',
  end: 'End',
  status: 'Result',
  ok: 'Succeeded',
  timeout: 'Timed out',
  outcome: {
    recovered: (ms) => `Recovered after ${ms}`,
    aborted: (ms) => `Aborted after ${ms}`,
    cached: (ms) => `Local copy after ${ms} · possibly stale`
  }
}
