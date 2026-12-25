import * as v from 'valibot'
import {
  MAX_CONCURRENCY,
  fetchMinutesSchema,
  reviewLimitSchema,
  timeLimitSchema,
  type AutopilotConfig
} from '../../shared/autopilot/config'
import { autopilotProfileOfMode, autopilotProfiles } from '../../shared/autopilot/autopilot-profile'
import { efforts, sessionModelSchema } from '../../shared/new-session'

const options = v.strictObject({
  concurrency: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_CONCURRENCY))),
  fetchMinutes: v.optional(fetchMinutesSchema),
  reviewLimit: v.optional(reviewLimitSchema),
  timeLimit: v.optional(timeLimitSchema),
  model: v.optional(sessionModelSchema),
  profile: v.optional(v.picklist(autopilotProfiles)),
  effort: v.optional(v.picklist(efforts)),
  cleanupMerged: v.optional(v.boolean())
})
interface Command {
  folder: string
  json: boolean
  save: boolean
  check: boolean
  status: boolean
  overrides: v.InferOutput<typeof options>
}
const invalid = { reason: 'invalid' } as const
const decimal = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : NaN)

function assign(flags: Record<string, unknown>, name: string, value: string) {
  switch (name) {
    case '--concurrency':
      flags['concurrency'] = decimal(value)
      break
    case '--review-limit':
      flags['reviewLimit'] = decimal(value)
      break
    case '--fetch':
      flags['fetchMinutes'] = decimal(value.replace(/m$/, ''))
      break
    case '--time-limit':
      flags['timeLimit'] = decimal(value.replace(/m$/, ''))
      break
    case '--model':
      flags['model'] = value
      break
    case '--effort':
      flags['effort'] = value
      break
    case '--profile':
      flags['profile'] = value
      break
    // Das Wort von vor cli-aufrufe Q45, gelesen als Profil wie in der gespeicherten Konfiguration.
    case '--permission-mode':
      flags['profile'] = autopilotProfileOfMode(value) ?? value
      break
    default:
      return false
  }
  return true
}

function collect(args: readonly string[], status: boolean) {
  const values = [...args]
  const flags: Record<string, unknown> = {}
  const seen = new Set<string>()
  const folders: string[] = []
  while (values.length) {
    const arg = values.shift()!
    if (!arg.startsWith('-')) {
      folders.push(arg)
      continue
    }
    if (seen.has(arg)) return
    seen.add(arg)
    if (status && arg !== '--json') return
    if (['--json', '--check', '--save'].includes(arg)) continue
    if (arg === '--cleanup-merged') {
      flags['cleanupMerged'] = true
      continue
    }
    if (!assign(flags, arg, values.shift() ?? '')) return
  }
  return { flags, folders, seen }
}

export function parseCommand(args: readonly string[]): Command | typeof invalid {
  const status = args[0] === 'status'
  const collected = collect(args.slice(Number(status)), status)
  if (!collected) return invalid
  const { flags, folders, seen } = collected
  const result = v.safeParse(options, flags)
  const check = seen.has('--check')
  const save = seen.has('--save')
  if (!result.success || folders.length > 1) return invalid
  if (check ? save : !folders[0]) return invalid
  return { folder: folders[0] ?? '.', json: seen.has('--json'), save, check, status, overrides: result.output }
}

export function commandConfig(command: Command, stored: AutopilotConfig): AutopilotConfig {
  return { ...stored, ...command.overrides, concurrency: command.overrides.concurrency ?? stored.concurrency }
}
