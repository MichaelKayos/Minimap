import type { RemoteClaim } from '../../shared/autopilot/queue'
import type { AutopilotState } from '../../shared/autopilot/watch'

export interface SyncState {
  advanced?: boolean
  remote?: string
  claims?: RemoteClaim[]
  problem?: AutopilotState['syncProblem']
}
