import { parseCondition } from '../bindings'
import type { WorkflowField } from '../settings'
import type { Target } from './plan'
import { code } from './text'
import { skillPath, type Render } from './types'

export function field(r: Render, item: WorkflowField): string {
  const parts: string[] = [r.t.types[item.type]]
  if (item.required) parts.push(r.t.required)
  if (item.default !== undefined) parts.push(r.t.defaultValue(code(JSON.stringify(item.default) ?? '')))
  return code(item.name) + ' (' + parts.join(', ') + ')'
}

/** Bedingungen sind `Bezug Operator Wert` (`parseCondition`); unlesbare stehen als Code da. */
export function condition(r: Render, text: string): string {
  const parsed = parseCondition(text)
  if (!parsed) return code(text)
  return r.t.compare[parsed.operator](code(parsed.reference), code(JSON.stringify(parsed.value)))
}

/** „Weiter mit Schritt k“, „Geh zurück zu Schritt k“ (mit „Grenze setzen“, S21) oder das Ende. */
export function targetPhrase(r: Render, target: Target): string {
  if (target.kind === 'end') {
    const parent = target.parentId === undefined ? undefined : r.plan.numberOf(target.parentId)
    return parent === undefined ? r.t.finished : r.t.finishedPart(parent)
  }
  if (target.back) return r.t.back(target.number) + ' ' + r.t.loopLimit
  return target.joins ? r.t.nextJoin(target.number) : r.t.next(target.number)
}

export function skillLine(r: Render, name: string): string {
  return r.t.skill(code(name), code(skillPath(name)))
}

export function stepList(r: Render, numbers: readonly number[]): string {
  return r.t.and(numbers.map(String))
}
