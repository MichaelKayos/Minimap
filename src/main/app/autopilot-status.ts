import { messages } from '../../shared/i18n/current'
import { runsView, type AutopilotRun } from '../../shared/autopilot/runs'
import { runWord } from '../../shared/autopilot/run-word'
import { limitMinutes } from '../../shared/autopilot/run-limit'
import { DEFAULT_REVIEW_LIMIT, type AutopilotConfig } from '../../shared/autopilot/config'
import type { AutopilotLocks } from '../ports/autopilot-locks'

export function statusLine(
  root: string,
  config: AutopilotConfig,
  history: readonly AutopilotRun[],
  locks: AutopilotLocks | undefined,
  json: boolean
) {
  const singleLine = (value: string) => value.replace(/[\r\n]/g, ' ')
  const locked = locks?.busy(root) ?? false
  const runs = runsView(history)
  if (json) return JSON.stringify({ version: 1, root, config, locked, runs })
  const { status } = messages()
  const words = status.autopilotCli
  const options = optionLine(config)
  return [
    [config.on ? words.on : words.off, locked ? words.locked : words.free, singleLine(root)].join(' · '),
    options,
    ...runs.map((run) =>
      [new Date(run.start).toJSON(), singleLine(run.ticket), runWord(status, run), run.cleanedAt && words.cleaned]
        .filter(Boolean)
        .join(' · ')
    )
  ].join('\n')
}

function optionLine(config: AutopilotConfig) {
  return [
    '--concurrency',
    config.concurrency,
    '--review-limit',
    config.reviewLimit ?? DEFAULT_REVIEW_LIMIT,
    '--time-limit',
    limitMinutes(config) + 'm',
    config.fetchMinutes && '--fetch ' + config.fetchMinutes + 'm',
    config.model && '--model ' + config.model,
    config.effort && '--effort ' + config.effort,
    config.profile && '--profile ' + config.profile,
    config.cleanupMerged && '--cleanup-merged'
  ]
    .filter((item) => item === 0 || !!item)
    .join(' ')
}
