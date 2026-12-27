type BlockTarget = { sessionId: string; runId: string; block: { blockId: string; version: number; status: string } }
type BlockBinding = { sessionId: string; runId: string; blockId: string; version: number }
type BlockRefusal = { reason: 'inactive' | 'other-session' | 'other-run' | 'stale' }
/** Der Stand der Session aus Sicht des Renderers; beobachtende Ansichten geben keinen an. */
type Live = { phase: 'free' | 'active' | 'ended'; sessionId: string; runId?: string }

/**
 * Bindet eine Nutzerabsicht an einen Block. Nur der Block des laufenden Auftrags in der erwarteten Fassung
 * darf handeln; ein historischer Beitrag löst nie eine Aktion eines anderen Laufs aus. Der Host prüft die
 * Bindung im Moment der Aktion erneut.
 */
export function bindBlockAction(
  target: BlockTarget,
  live: Live | undefined,
  expected: number
): BlockBinding | BlockRefusal {
  const { block } = target
  if (live?.phase !== 'active' || (block.status !== 'streaming' && block.status !== 'complete'))
    return { reason: 'inactive' }
  if (live.sessionId !== target.sessionId) return { reason: 'other-session' }
  if (live.runId !== target.runId) return { reason: 'other-run' }
  if (block.version !== expected) return { reason: 'stale' }
  return { sessionId: target.sessionId, runId: target.runId, blockId: block.blockId, version: block.version }
}
