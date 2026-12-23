import type { InteractionAccessMatrixMessages } from '../de/interaction-access-matrix'

export const interactionAccessMatrix: InteractionAccessMatrixMessages = {
  matrix: 'Permissions',
  resource: 'Resource',
  cell: (role, resource) => `${role} · ${resource}`,
  cellWithIds: (role, resource, roleId, resourceId) => `${role} · ${resource} (${roleId} · ${resourceId})`,
  levels: { none: 'No access', read: 'Read', write: 'Edit' },
  counted: (level, count) => `${level} ${count}`,
  order: 'Order',
  orders: { given: 'As proposed', name: 'By name' },
  reason: 'Reason',
  reasonStates: { needed: 'Reason needed', given: 'Reason given' },
  proposal: 'Proposal · not applied'
}
