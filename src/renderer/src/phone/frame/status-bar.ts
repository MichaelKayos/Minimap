/**
 * Der Platz, den eine auf iOS installierte Seite oben mindestens frei lässt (remote-control/39). Ab iOS 26.1 meldet
 * `env(safe-area-inset-top)` dort oft 0, obwohl die Statusleiste über der Seite liegt (WebKit 301994).
 */

/** Beginnt die Seite schon unter der Statusleiste, dunkelt iOS nur ihren ersten Streifen ab. */
const FADE = 16
/** Mit Home-Taste ist die Statusleiste so hoch. */
const HOME_BUTTON = 20
/** Um so viel niedriger als der Bildschirm ist die Seite mindestens, wenn sie erst unter der Statusleiste beginnt. */
const BELOW = 32
/** Die Statusleiste je Bildschirmhöhe: Neben der Kamera ist sie niedriger als neben der Dynamic Island. */
const BARS: Readonly<Record<number, number>> = { 812: 50, 844: 47, 852: 59, 896: 48, 912: 68, 926: 47, 932: 59 }
/** Die der neuesten Modelle, auch für unbekannte. */
const BAR = 62
/** Ab dieser Höhe hat ein iPhone eine Kamera im Bildschirm; darunter ist die Statusleiste kürzer als der Verlauf. */
const TALL = 812
/** Breiter ist es ein iPad; seine Statusleiste ist auch quer da. */
const PHONE = 500

interface Page {
  width: number
  height: number
  /** Die Höhe des ganzen Bildschirms; iOS nennt immer die im Hochformat. */
  screen: number
}

/** Quer hat ein iPhone keine Statusleiste. */
export function leastTop({ width, height, screen }: Page): number {
  if (width > height && height < PHONE) return 0
  const covered = width < PHONE && screen >= TALL && height > screen - BELOW
  if (covered) return BARS[screen] ?? BAR
  return width < PHONE && screen < TALL ? HOME_BUTTON : FADE
}

/** Ob die Seite vom Home-Bildschirm eines iPhones oder iPads läuft; nur dort gibt es diese Angabe. */
export const fromHomeScreen = (): boolean => 'standalone' in navigator && navigator.standalone === true

/** iPhone oder iPad: Safari am Mac kennt die Angabe auch, aber keine Finger. */
export const isAppleTouch = (): boolean => 'standalone' in navigator && navigator.maxTouchPoints > 1
