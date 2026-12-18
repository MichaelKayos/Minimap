/**
 * Die Tasten einer Reiterleiste (`role="tablist"`): Pfeile links und rechts
 * reihum, Pos1 und Ende zum ersten und letzten Reiter. Für „Workflow
 * konfigurieren“ und den Dialog „Autopilot“.
 */

/** Der Reiter, den eine Pfeil-, Pos1- oder Ende-Taste meint; `undefined`: keine Reiter-Taste. */
export function tabAfterKey<T extends string>(key: string, current: T, tabs: readonly T[]): T | undefined {
  const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0
  if (!step && key !== 'Home' && key !== 'End') return undefined
  const at =
    key === 'Home' ? 0 : key === 'End' ? tabs.length - 1 : (tabs.indexOf(current) + step + tabs.length) % tabs.length
  return tabs[at]
}
