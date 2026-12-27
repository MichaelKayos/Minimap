import * as v from 'valibot'
import { quotaWindow, type QuotaWindow } from '../../../shared/provider-quota'
import { quotaReports } from '../provider-quota'

const timestamp = v.nullish(v.string())
const limit = v.object({ utilization: v.number(), resets_at: timestamp })
const response = v.object({
  type: v.literal('control_response'),
  response: v.object({
    request_id: v.literal('quota'),
    subtype: v.literal('success'),
    response: v.object({
      rate_limits: v.object({ five_hour: v.optional(v.unknown()), seven_day: v.optional(v.unknown()) })
    })
  })
})
function windowOf(minutes: number, used: number, reset: string | null | undefined, group?: string): QuotaWindow[] {
  const resetsAt = reset ? Date.parse(reset) : null
  if (resetsAt !== null && !Number.isFinite(resetsAt)) return []
  const result = v.safeParse(quotaWindow, { minutes, used, resetsAt, reportedAt: Date.now(), ...(group && { group }) })
  return result.success ? [result.output] : []
}
export function claudeWindows(data: unknown) {
  const result = v.safeParse(response, data)
  if (!result.success) return []
  const limits = result.output.response.response.rate_limits
  return [limits.five_hour, limits.seven_day].flatMap((raw, index) => {
    const parsed = v.safeParse(limit, raw)
    if (!parsed.success) return []
    return windowOf(index === 0 ? 300 : 10080, parsed.output.utilization, parsed.output.resets_at)
  })
}
const codex = v.object({ id: v.literal(2), result: v.unknown() })
export function codexWindows(data: unknown) {
  const result = v.safeParse(codex, data)
  if (!result.success) return
  const reports = quotaReports()
  reports.fromCodex(result.output.result)
  return reports.read()
}
const usage = v.object({ command: v.object({ data: v.object({ groups: v.array(v.unknown()) }) }) })
const group = v.object({
  name: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100), v.regex(/^[^\p{Cc}\p{Cf}]+$/u)),
  buckets: v.array(v.unknown())
})
const bucket = v.object({ window: v.string(), remaining_fraction: v.number(), reset_time: timestamp })
function duration(label: string) {
  const key = label.toLowerCase().replaceAll(/[-_ ]/g, '')
  if (['weekly', 'week', '7d', 'sevenday'].includes(key)) return 10080
  if (['5h', '5hour', '5hours', 'fivehour', 'fivehours'].includes(key)) return 300
  return 0
}
export function antigravityWindows(data: unknown) {
  const result = v.safeParse(usage, data)
  if (!result.success) return []
  return result.output.command.data.groups.flatMap((raw) => {
    const entry = v.safeParse(group, raw)
    if (!entry.success) return []
    return entry.output.buckets.flatMap((value) => {
      const parsed = v.safeParse(bucket, value)
      if (!parsed.success) return []
      const item = parsed.output
      return windowOf(duration(item.window), (1 - item.remaining_fraction) * 100, item.reset_time, entry.output.name)
    })
  })
}
