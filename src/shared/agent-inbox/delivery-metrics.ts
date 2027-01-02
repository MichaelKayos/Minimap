/** Ein Messpunkt für den Inspector. Keine Namen, Kennungen, Texte oder Einzelzeiten übernehmen. */
import type { DeliverySnapshot, DeliveryStatus } from './delivery'

export function deliveryMetrics(snapshot: DeliverySnapshot, capturedAt: string) {
  if (!snapshot.journalAvailable) return null
  const counts: Record<DeliveryStatus, number> = {
    queued: 0,
    awaiting_approval: 0,
    running: 0,
    completed: 0,
    failed: 0,
    uncertain: 0,
    blocked: 0,
    canceled: 0
  }
  let started = 0,
    retried = 0,
    stuck = 0
  const durations: number[] = []
  for (const row of snapshot.deliveries) {
    counts[row.status]++
    if (row.attempt > 0) started++
    if (row.attempt > 1) retried++
    if (row.stuck) stuck++
    if (row.status === 'completed' && row.startedAt !== undefined && row.updatedAt >= row.startedAt)
      durations.push(row.updatedAt - row.startedAt)
  }
  durations.sort((a, b) => a - b)
  const percentile = (q: number) => durations[Math.ceil(durations.length * q) - 1] ?? null
  return {
    format: 'minimap-delivery/1',
    capturedAt,
    revision: snapshot.revision,
    total: snapshot.deliveries.length,
    counts,
    started,
    retried,
    stuck,
    timed: durations.length,
    median: percentile(0.5),
    p95: percentile(0.95)
  }
}
