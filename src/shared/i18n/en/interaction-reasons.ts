import type { interactionReasons as de } from '../de/interaction-reasons'

export const interactionReasons: typeof de = {
  unsupported: 'not supported',
  unauthorized: 'not allowed',
  unavailable: 'not available',
  conflict: 'conflict',
  expired: 'expired',
  closed: 'closed',
  limit_exceeded: 'limit exceeded',
  check_failed: 'check failed'
}
