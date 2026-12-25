/** `spur`: von den Anforderungen eines Plans zu Tickets und Belegen, mit demselben Bericht wie `npm run wertstrom:spur`. */
import { relativePath } from '../../../src/shared/workflow/paths'
import { trace } from '../../../src/shared/workflow/plan-gaps'
import { readPlan, traceTicket } from '../../../src/shared/workflow/plan-trace'
import { report, withTexts } from '../../lib/wertstrom.mjs'
import { readBoard } from '../board'
import type { Command } from '../command'
import { isListed } from '../folder'

export const traceCommand: Command = {
  name: 'spur',
  usage: '<plan.md> [--streng]',
  purpose: 'Anforderungen eines Plans mit Tickets, Belegen und Lücken; --streng endet bei Lücken mit 1',
  arguments: [1, 1],
  options: { streng: { type: 'boolean' } },
  run(call, { files }) {
    const asked = call.args[0] ?? ''
    const plan = relativePath(asked)
    if (plan === undefined) return { misuse: 'Der Plan ist ein Pfad ab dem Projektordner, etwa docs/plan.md.' }
    const read = files.text(plan)
    if ('reason' in read) {
      const wrong = read.reason === 'not-file' || (read.reason === 'missing' && !isListed(files, plan))
      if (wrong) return { misuse: `Den Plan „${asked}“ gibt es nicht.` }
      const error = 'Der Plan ließ sich nicht lesen.'
      return { data: { error }, text: error, problems: [{ file: plan, reason: read.reason }] }
    }
    const board = readBoard(files)
    const result = withTexts(trace(readPlan(read.text), plan, board.tickets.map(traceTicket)))
    return {
      data: { ...result },
      text: report(result),
      problems: board.problems,
      needsMinimap: board.needsMinimap,
      failed: call.has('streng') && result.gaps.length > 0
    }
  }
}
