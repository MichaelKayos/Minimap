import * as v from 'valibot'
import {
  personalTargetSchema,
  prActionSchema,
  prCreateSchema,
  prInspectionSchema,
  prReasons,
  prSnapshotSchema,
  pullRequestSchema
} from '../pull-requests'
import { none, request } from './define'

const refusal = v.object({ reason: v.picklist(prReasons) })
const snapshot = v.union([v.object({ value: prSnapshotSchema }), refusal])
export const pullRequests = {
  personal: request('pull-requests.personal', {
    in: none,
    out: v.union([v.object({ value: personalTargetSchema }), refusal])
  }),
  list: request('pull-requests.list', { in: none, out: snapshot, reads: true }),
  create: request('pull-requests.create', {
    in: prCreateSchema,
    out: v.union([v.object({ value: pullRequestSchema }), refusal])
  }),
  inspect: request('pull-requests.inspect', {
    in: v.object({ id: v.string() }),
    out: v.union([v.object({ value: prInspectionSchema }), refusal]),
    reads: true
  }),
  change: request('pull-requests.change', {
    in: v.object({ revision: v.pipe(v.number(), v.integer(), v.minValue(0)), action: prActionSchema }),
    out: snapshot
  })
}
