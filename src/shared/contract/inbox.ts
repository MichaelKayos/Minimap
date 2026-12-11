import * as v from 'valibot'
import {
  deliveryCommandResultSchema,
  deliveryControlSchema,
  deliverySettingsSchema,
  deliverySnapshotSchema,
  pauseThreadSchema
} from '../agent-inbox/delivery'
import { inboxSnapshotSchema } from '../agent-inbox/model'
import { event, none, request } from './define'

export const inbox = {
  list: request('inbox.list', { in: none, out: inboxSnapshotSchema, reads: true }),
  changed: event('inbox.changed', inboxSnapshotSchema),
  deliveries: request('inbox.deliveries', { in: none, out: deliverySnapshotSchema, reads: true }),
  deliveriesChanged: event('inbox.deliveries-changed', deliverySnapshotSchema),
  controlDelivery: request('inbox.control-delivery', { in: deliveryControlSchema, out: deliveryCommandResultSchema }),
  configureDelivery: request('inbox.configure-delivery', {
    in: v.object({ settings: deliverySettingsSchema }),
    out: deliveryCommandResultSchema
  }),
  pauseThread: request('inbox.pause-thread', { in: pauseThreadSchema, out: deliveryCommandResultSchema })
}
