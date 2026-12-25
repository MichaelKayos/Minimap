import * as v from 'valibot'
import { bugRequest, reviewBugs, type BugRequest, type BugOrigin } from '../../shared/workflow/review-bug'
import { samePoint } from '../../shared/workflow/point-evidence'
import { ticketLocation } from '../../shared/workflow/markdown'
import { ticketTarget } from '../../shared/workflow/board-folders'
import type { ReviewProfile } from '../ports/review-profile'
import type { BoardWrite } from './board'
import { createPointEvidence } from './point-evidence'
import { copyOfTicket } from './worktree-board'
import { createTicket } from './write-ticket'

const changed = { reason: 'changed' } as const
const invalid = { reason: 'invalid' } as const
const failed = { reason: 'failed' } as const
const assetFailure = { reason: 'asset' } as const

async function attachments(write: BoardWrite, data: ReviewProfile, input: BugRequest) {
  const evidence = createPointEvidence(data, write.files, write.state, write.environmentPath, write.config.root)
  const result = evidence.read(input.path)
  if ('reason' in result) return
  const entries = result.entries.filter((item) => samePoint(item, input))
  const assets = entries.flatMap((item) => item.files)
  for (const asset of assets) if ('reason' in (await evidence.asset(input.path, asset.id))) return
  return assets
}

async function create(write: BoardWrite, data: ReviewProfile, input: BugRequest) {
  const { state, files, environmentPath, config } = write
  const { path, hash, pointId, revision, anchorKey, requestId, pointTitle } = input
  const entry = ticketTarget(config.root, path)
  const location = ticketLocation(path)
  if (!entry || entry !== path || !location) return invalid
  const base = (await copyOfTicket(state, files, environmentPath, entry)) ?? environmentPath
  const current = async () => {
    const source = await files.readText(base, entry)
    return 'version' in source && source.version === hash
  }
  if (!(await current())) return changed
  const board = await state.readWorkflow(files, base, config.root)
  const existing = reviewBugs(board.tickets, path).find((bug) => bug.origin.requestId === requestId)
  if (existing) return { path: existing.ticket.path }
  const assets = await attachments(write, data, input)
  if (!assets) return assetFailure
  const origin: BugOrigin = {
    path,
    pointId,
    revision,
    anchorKey,
    requestId,
    pointTitle,
    assets: assets.map((asset) => asset.src)
  }
  const links = assets.map(
    (asset) => (asset.mime ? '!' : '') + '[' + asset.name.replace(/[[\]\\]/g, '') + '](' + asset.src + ')'
  )
  const created = await createTicket(
    write,
    {
      feature: location.feature,
      type: 'bug',
      title: input.title,
      description:
        '[#' + location.number + '](' + encodeURIComponent(location.file) + ') · ' + pointTitle + ' · ' + revision,
      bug: { actual: [input.actual, ...links].join('\n\n'), expected: input.expected, steps: input.steps }
    },
    { base, origin, current }
  )
  if (created.kind === 'created') return { path: created.path }
  return (await current()) ? failed : changed
}

export function reportReviewBug(write: BoardWrite, data: ReviewProfile, input: BugRequest) {
  const parsed = v.safeParse(bugRequest, input)
  if (!parsed.success) return Promise.resolve(invalid)
  return write.state.serially('bug:' + input.requestId, () => create(write, data, parsed.output))
}
