import { inboxSnapshotSchema } from '../agent-inbox/model'
import { event, none, request } from './define'

export const inbox = {
  list: request('inbox.list', { in: none, out: inboxSnapshotSchema, reads: true }),
  changed: event('inbox.changed', inboxSnapshotSchema)
}
