/**
 * Vertrag der Erweiterung `harness-details`: die Turns der Sessions lesen und durchsuchen (`turns`, `search`) und
 * den Platz ihres Protokolls ansehen und freigeben (`storage`).
 */
import { storageReply, storageRequest } from '../harness/storage'
import { turnQuery, searchPage } from '../harness/search'
import * as v from 'valibot'
import { request } from './define'
import { turnSnapshot } from '../harness/turns'
export const harnessDetails = {
  storage: request('harness-details.storage', { in: storageRequest, out: storageReply }),
  search: request('harness-details.search', { in: turnQuery, out: v.nullable(searchPage), reads: true }),
  turns: request('harness-details.turns', {
    reads: true,
    in: v.object({
      session: v.exactOptional(v.string()),
      key: v.exactOptional(v.string()),
      through: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
      rowsOnly: v.exactOptional(v.boolean())
    }),
    out: v.nullable(turnSnapshot)
  })
}
