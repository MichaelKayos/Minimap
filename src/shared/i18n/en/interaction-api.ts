import type { InteractionApiMessages } from '../de/interaction-api'

export const interactionApi: InteractionApiMessages = {
  endpoint: 'Endpoint',
  changes: 'Contract changes',
  change: 'Change',
  before: 'Before',
  after: 'After',
  clients: 'Consumers',
  noClients: 'No known consumers',
  policy: 'Approach',
  policies: {
    preserve: 'Keep the existing contract',
    version: 'Introduce a new version',
    defer: 'Defer the changes'
  },
  note: 'Migration note',
  noNote: 'No note'
}
