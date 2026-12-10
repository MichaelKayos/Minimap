/**
 * Was die Statusleiste zum Checkout zeigt (app-rahmen/38, ADR 0017): in dieser
 * Reihenfolge, jeweils nur, was zutrifft. Voraus und zurück stehen als Pfeile,
 * ihre Bedeutung als Wort im Tooltip.
 */
import type { CheckoutStatus } from '../../../shared/git/checkout-status'
import type { Messages } from '../../../shared/i18n'

type CheckoutTexts = Messages['environment']['view']['checkout']

/** `kind` wählt die Farbe (EnvironmentStatusBar.vue); jeder Teil hat seine eigene. */
interface CheckoutPart {
  kind: 'operation' | 'conflicts' | 'changes' | 'clean' | 'ahead' | 'behind'
  text: string
  title?: string
}

export function checkoutParts(status: CheckoutStatus, texts: CheckoutTexts): CheckoutPart[] {
  const parts: CheckoutPart[] = []
  if (status.operation) parts.push({ kind: 'operation', text: texts.operation[status.operation] })
  if (status.conflicts > 0) parts.push({ kind: 'conflicts', text: texts.conflicts(status.conflicts) })
  if (status.changes > 0) parts.push({ kind: 'changes', text: texts.changes(status.changes) })
  else if (status.conflicts === 0) parts.push({ kind: 'clean', text: texts.clean })
  if (status.ahead) parts.push({ kind: 'ahead', text: `↑${status.ahead}`, title: texts.ahead(status.ahead) })
  if (status.behind) parts.push({ kind: 'behind', text: `↓${status.behind}`, title: texts.behind(status.behind) })
  return parts
}
