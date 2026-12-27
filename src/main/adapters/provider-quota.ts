import * as v from 'valibot'
import { quotaWindow, type LimitReport, type QuotaWindow } from '../../shared/provider-quota'

const reset = v.nullish(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(253402300799)))
const claude = v.object({
  rate_limit_info: v.object({
    rateLimitType: v.picklist(['five_hour', 'seven_day']),
    utilization: v.number(),
    resetsAt: reset
  })
})
/** Alles außer dem Status darf fehlen oder neu sein: Eine Ablehnung geht nie verloren (mehrere-konten/10). */
const claudeStatus = v.object({
  rate_limit_info: v.object({
    status: v.picklist(['allowed', 'allowed_warning', 'rejected']),
    rateLimitType: v.optional(v.unknown()),
    resetsAt: v.fallback(reset, undefined),
    isUsingOverage: v.optional(v.unknown()),
    overageInUse: v.optional(v.unknown())
  })
})
/** Fenster eines einzelnen Modells: Sie halten den Turn an, sperren aber nicht das ganze Konto. */
const modelWindows: readonly unknown[] = ['seven_day_opus', 'seven_day_sonnet']
const codex = v.object({
  rateLimits: v.object({
    limitId: v.nullish(v.literal('codex')),
    primary: v.optional(v.unknown()),
    secondary: v.optional(v.unknown())
  })
})
const period = v.object({ windowDurationMins: v.number(), usedPercent: v.number(), resetsAt: reset })

/**
 * Was ein `rate_limit_event` von Claude Code über das Limit sagt; `model`: Es gilt nur für ein Modell. Läuft der Turn
 * über zusätzlich gekauftes Kontingent weiter, ist er trotz `rejected` zugelassen. Ein Zeitpunkt, der beim Melden schon
 * vorbei ist, etwa bei falsch gehender Uhr, gilt als unbekannt.
 */
export function claudeLimit(data: unknown): (LimitReport & { model?: true }) | undefined {
  const read = v.safeParse(claudeStatus, data)
  if (!read.success) return undefined
  const { status, rateLimitType, resetsAt, isUsingOverage, overageInUse } = read.output.rate_limit_info
  const at = Date.now()
  if (status !== 'rejected' || isUsingOverage === true || overageInUse === true) return { limited: false, at }
  const until = (resetsAt ?? 0) * 1000
  const model = modelWindows.includes(rateLimitType)
  return { limited: true, at, ...(until > at && { until }), ...(model && { model }) }
}

// Ausschließlich Meldungen der laufenden Chats. Kein CLI-Start beim Öffnen der Statusleiste.
export function quotaReports() {
  const windows = new Map<number, QuotaWindow>()
  let limit: LimitReport | undefined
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
    const reported = claudeLimit(data)
    if (reported && !reported.model) limit = reported
    const result = v.safeParse(claude, data)
    if (!result.success) return
    const info = result.output.rate_limit_info
    // Mit der Ablehnung meldet der Anbieter auch etwas mehr als 100 %.
    const used = reported?.limited ? Math.min(100, info.utilization * 100) : info.utilization * 100
    record(info.rateLimitType === 'five_hour' ? 300 : 10080, used, info.resetsAt)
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
  return {
    read,
    /** Die jüngste Meldung über Zulassen oder Ablehnen; ob sie noch gilt, entscheidet `reachedLimit`. */
    limit: () => limit,
    fromClaude,
    fromCodex,
    clear() {
      windows.clear()
      limit = undefined
    }
  }
}
