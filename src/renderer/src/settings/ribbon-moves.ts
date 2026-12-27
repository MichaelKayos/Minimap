/**
 * „Nach oben“ und „nach unten“ der Ribbon-Bereiche auf der Seite Einstellungen (app-rahmen/85, Entscheidung 10): die
 * Lücken der sichtbaren Bereiche, an die `place` (`placeArea` in `frame/ribbon-order.ts`) einen Bereich setzt, wie
 * das Ziehen im Ribbon. Lücke `n` liegt vor dem n-ten sichtbaren Bereich. Ein ausgeblendeter Bereich und einer am
 * Rand hat in diese Richtung keine Lücke. Reine Logik ohne Vue.
 */
import type { RibbonArea } from '../../../shared/ribbon-areas'

interface RibbonMoves {
  up: number | undefined
  down: number | undefined
}

export function ribbonMoves(visible: readonly RibbonArea[], area: RibbonArea): RibbonMoves {
  const slot = visible.indexOf(area)
  if (slot < 0) return { up: undefined, down: undefined }
  return {
    // Vor den Bereich darüber.
    up: slot > 0 ? slot - 1 : undefined,
    // Hinter den Bereich darunter: Die Lücke nach ihm liegt zwei weiter.
    down: slot < visible.length - 1 ? slot + 2 : undefined
  }
}
