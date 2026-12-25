import * as v from 'valibot'
const rules = v.pipe(v.array(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(1024))), v.maxLength(100))
const limit = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const local = {
  patterns: rules,
  days: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(36500)),
  bytes: limit
}
export const logPolicy = v.object({ ...local, global: rules })
export type LogPolicy = v.InferOutput<typeof logPolicy>
export const defaultPolicy = (): LogPolicy => ({ global: [], patterns: [], days: 0, bytes: 0 })
export const logRules = v.object({ global: rules, projects: v.array(v.object({ root: v.string(), ...local })) })
export type LogRules = v.InferOutput<typeof logRules>
export function policyFor(all: LogRules, root: string): LogPolicy {
  const project = all.projects.find((p) => p.root === root)
  if (!project) return { ...defaultPolicy(), global: all.global }
  return { global: all.global, patterns: project.patterns, bytes: project.bytes, days: project.days }
}
export function normalizePath(path: string, fold = true) {
  const value = path
    .replaceAll('\\', '/')
    .replace(/^(\.\/)+/, '')
    .replace(/\/{2,}/g, '/')
  return fold ? value.toLowerCase() : value
}
/** Stern steht für beliebige Zeichen einschließlich Trennzeichen. Keine regulären Ausdrücke aus den Einstellungen. */
function matches(raw: string, name: string) {
  const pattern = normalizePath(raw)
  const path = normalizePath(name)
  const target = pattern.includes('/') ? path : path.split('/').at(-1)!
  const parts = pattern.split('*')
  if (parts.length === 1) return target === pattern
  const first = parts.shift()!,
    last = parts.pop()!
  if (!target.startsWith(first) || !target.endsWith(last)) return false
  let pos = first.length
  for (const part of parts) {
    const at = target.indexOf(part, pos)
    if (at < 0) return false
    pos = at + part.length
  }
  return pos <= target.length - last.length
}
export function matching(policy: LogPolicy, path: string, previous?: string) {
  const match = (rule: string) => matches(rule, path) || (!!previous && matches(rule, previous))
  return { global: policy.global.filter(match), local: policy.patterns.filter(match) }
}
export function excluded(policy: LogPolicy, path: string, previous?: string) {
  const hits = matching(policy, path, previous)
  return !!(hits.global.length || hits.local.length)
}
