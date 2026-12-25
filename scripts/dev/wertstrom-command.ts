// Der Befehl `npm run wertstrom:spur` ohne Prozess und Ausgabe. Liest nur.
import { readFileSync, statSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { trace, type PlanTrace } from '../../src/shared/workflow/plan-gaps.ts'
import { readPlan, traceTicket } from '../../src/shared/workflow/plan-trace.ts'
import { report, withTexts, type WordedGap } from '../lib/wertstrom.mjs'
import { readBoard } from '../project-kit/board.ts'
import { problemWords, projectFiles } from '../project-kit/files.ts'

const USAGE = 'Aufruf: npm run wertstrom:spur -- <plan.md> [--json] [--streng] [--belegt]'

/** Verfehlt der Plan, was `--streng` (keine Lücke) oder `--belegt` (dazu jedes Kriterium belegt) verlangt? */
function missesDemand(args: readonly string[], { coverage, gaps }: PlanTrace<WordedGap>): boolean {
  const { total, proven } = coverage.criteria
  const belegt = args.includes('--belegt')
  return ((belegt || args.includes('--streng')) && gaps.length > 0) || (belegt && (!total || proven < total))
}

/** Führt den Befehl im Ordner `root` aus. Exit-Code 2 bei falschem Aufruf, 1 bei Unlesbarem oder nach `--streng` und `--belegt`. */
export function wertstrom(args: readonly string[], root: string): { out: string; err: string; exitCode: 0 | 1 | 2 } {
  const wanted = args.find((arg) => !arg.startsWith('--'))
  if (!wanted) return { out: '', err: USAGE, exitCode: 2 }
  const file = resolve(root, wanted)
  if (!statSync(file, { throwIfNoEntry: false })?.isFile())
    return { out: '', err: `Plan nicht gefunden: ${wanted} (Aufruf aus der Wurzel des Repos)`, exitCode: 2 }

  const { tickets, problems } = readBoard(projectFiles(root))
  const planFile = relative(root, file).split(sep).join('/')
  const result = withTexts(trace(readPlan(readFileSync(file, 'utf8')), planFile, tickets.map(traceTicket)))
  return {
    out: args.includes('--json') ? JSON.stringify(result, null, 2) : report(result),
    err: problems.map((problem) => `${problem.file} ${problemWords[problem.reason]}`).join('\n'),
    exitCode: problems.length > 0 || missesDemand(args, result) ? 1 : 0
  }
}
