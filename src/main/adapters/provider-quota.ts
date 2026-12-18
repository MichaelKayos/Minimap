import * as v from 'valibot'
import { quotaWindow, type QuotaWindow } from '../../shared/provider-quota'

const reset = v.nullish(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(253402300799)))
const claude = v.object({
  rate_limit_info: v.object({
    rateLimitType: v.picklist(['five_hour', 'seven_day']),
    utilization: v.number(),
    resetsAt: reset
  })
})
const codex = v.object({
  rateLimits: v.object({
    limitId: v.nullish(v.literal('codex')),
    primary: v.optional(v.unknown()),
    secondary: v.optional(v.unknown())
  })
})
const period = v.object({ windowDurationMins: v.number(), usedPercent: v.number(), resetsAt: reset })

// Ausschließlich Meldungen der laufenden Chats. Kein CLI-Start beim Öffnen der Statusleiste.
export function quotaReports() {
  const windows = new Map<number, QuotaWindow>()
  function record(minutes: number, used: number, seconds?: number | null) {
    const result = v.safeParse(quotaWindow, {
      minutes,
      used,
      resetsAt: seconds ? seconds * 1000 : null,
      reportedAt: Date.now()
    })
    if (result.success) windows.set(minutes, result.output)
  }
  function fromClaude(data: unknown) {
    const result = v.safeParse(claude, data)
    if (!result.success) return
    const info = result.output.rate_limit_info
    record(info.rateLimitType === 'five_hour' ? 300 : 10080, info.utilization * 100, info.resetsAt)
  }
  function fromCodex(data: unknown) {
    const result = v.safeParse(codex, data)
    if (!result.success) return
    const { primary, secondary } = result.output.rateLimits
    windows.clear()
    for (const raw of [primary, secondary]) {
      const parsed = v.safeParse(period, raw)
      if (parsed.success) {
        const item = parsed.output
        record(item.windowDurationMins, item.usedPercent, item.resetsAt)
      }
    }
  }
  function read() {
    const now = Date.now()
    return [...windows.values()]
      .filter((item) => now < (item.resetsAt ?? item.reportedAt + item.minutes * 60000))
      .sort((a, b) => a.minutes - b.minutes)
  }
  return { read, fromClaude, fromCodex, clear: () => windows.clear() }
}
