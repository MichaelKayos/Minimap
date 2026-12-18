import { parsedJson } from '../workflow/repo-config'
import { isRecord } from '../util/as-object'
const hidden =
  /(?:password|authorization|cookie|secret|token|api[_-]?key|private[_-]?key|__proto__|prototype|constructor)/i
const credentials = /(?:bearer\s+\S+|(?:sk-|github_pat_|gh[pousr]_|xox[baprs]-)[\w-]{8,})/i
function safe(value: unknown, depth: number): boolean {
  if (depth > 12) return false
  if (typeof value === 'number') return Number.isFinite(value)
  if (typeof value === 'string') return !credentials.test(value) && !/\p{Cf}/u.test(value)
  if (Array.isArray(value)) return value.every((item) => safe(item, depth + 1))
  if (!isRecord(value)) return true
  return Object.entries(value).every(([key, input]) => !hidden.test(key) && safe(input, depth + 1))
}

export function extensionArguments(json: string) {
  if (json.length > 8192) return
  const args = parsedJson(json)
  if (!isRecord(args) || !safe(args, 0)) return
  const text = JSON.stringify(args)
  if (text.length <= 8192) return text
}
