import * as v from 'valibot'
import { mapDataSchema } from '../project-map'
import { event, none, nothing, request } from './define'

export const projectMap = {
  show: request('project-map.show', {
    in: v.object({ days: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(36500)) }),
    out: v.union([mapDataSchema, v.object({ reason: v.picklist(['unavailable', 'no-environment']) })]),
    reads: true
  }),
  hide: request('project-map.hide', { in: none, out: nothing, reads: true }),
  snapshot: event('project-map.snapshot', mapDataSchema, { role: 'state' })
}
