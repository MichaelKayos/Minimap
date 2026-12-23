/**
 * Erreichbarkeit eines Elements in beiden Richtungen (agent-driven-interactions/52, specs/gestaltung-c4.md: „Der
 * Nutzer kann die erreichbaren Elemente in beiden Richtungen verfolgen“). Dieselbe Breitensuche wie die Auswirkungen
 * (`graph-reach.ts`), einmal entlang der Beziehungen und einmal gegen sie. Grundlage ist allein das Modell
 * (`basis: 'model'`): Ein erreichbares Element ist eine mögliche Verbindung, kein Nachweis eines Aufrufs zur Laufzeit.
 */
import { reachFrom, type Reached } from '../graph-reach'
import type { C4Model } from './model'

interface C4Reach {
  /** Was das Element über Beziehungen erreicht, ohne es selbst. */
  downstream: Reached[]
  /** Was das Element über Beziehungen erreicht, die zu ihm führen, ohne es selbst. */
  upstream: Reached[]
  basis: 'model'
}

/** Erreichbares vorwärts und rückwärts; ein unbekanntes Element erreicht nichts. */
export function c4Reach(model: C4Model, elementId: string): C4Reach {
  if (!model.elements.some((element) => element.id === elementId))
    return { downstream: [], upstream: [], basis: 'model' }
  const forward = model.relations.map(({ from, to }) => ({ from, to }))
  const backward = model.relations.map(({ from, to }) => ({ from: to, to: from }))
  return {
    downstream: reachFrom(elementId, forward).slice(1),
    upstream: reachFrom(elementId, backward).slice(1),
    basis: 'model'
  }
}
