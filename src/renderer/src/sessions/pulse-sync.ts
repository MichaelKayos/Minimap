/**
 * Hält die pulsierenden Statuspunkte im selben Takt: Jede Animation beginnt
 * sonst beim Einhängen ihres Punkts. Setzt die Startzeit jeder neuen
 * Punkt-Animation auf den Anfang der Zeitleiste des Dokuments.
 */
export const DOT_PULSE = 'status-dot-pulse'

export function keepDotPulsesInStep(root: Document): void {
  root.addEventListener('animationstart', (event) => {
    if (event.animationName !== DOT_PULSE || !(event.target instanceof Element)) return
    for (const animation of event.target.getAnimations()) {
      if ('animationName' in animation && animation.animationName === DOT_PULSE) animation.startTime = 0
    }
  })
}
