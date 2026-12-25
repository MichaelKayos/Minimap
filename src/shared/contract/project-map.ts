import * as v from 'valibot'
import { featurePlansSchema, mapDataSchema } from '../project-map'
import { event, none, nothing, request } from './define'

const refused = v.object({ reason: v.picklist(['unavailable', 'no-environment']) })

export const projectMap = {
  show: request('project-map.show', {
    in: v.object({ days: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(36500)) }),
    out: v.union([mapDataSchema, refused]),
    reads: true
  }),
  plans: request('project-map.plans', {
    in: v.object({ feature: v.pipe(v.string(), v.nonEmpty(), v.maxLength(500)) }),
    out: v.union([featurePlansSchema, refused]),
    reads: true
  }),
  hide: request('project-map.hide', { in: none, out: nothing, reads: true }),
  snapshot: event('project-map.snapshot', mapDataSchema, { role: 'state' })
}
