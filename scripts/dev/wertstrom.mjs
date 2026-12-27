// npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md [--json] [--streng] [--belegt]
// --streng: Exit-Code 1 bei einer Lücke. --belegt: zusätzlich, solange ein Kriterium ohne Beleg ist (G8).
// Zeigt je Anforderung Tickets und Belege und nennt jede Lücke. Schreibt nichts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, posix, relative, resolve, sep } from 'node:path'
import { readPlan, readTicket, report, trace } from '../lib/wertstrom.mjs'

const args = process.argv.slice(2)
const wanted = args.find((a) => !a.startsWith('--'))
const root = process.cwd()

if (!wanted || !existsSync('.scratch') || !statSync(wanted, { throwIfNoEntry: false })?.isFile()) {
  console.error(
    wanted
      ? `Plan nicht gefunden: ${wanted} (Aufruf aus der Wurzel des Repos)`
      : 'Aufruf: npm run wertstrom:spur -- <plan.md> [--json] [--streng] [--belegt]'
  )
  process.exit(2)
}

const planFile = posix.normalize(relative(root, resolve(wanted)).split(sep).join('/'))
const tickets = readdirSync('.scratch', { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join('.scratch', d.name, 'issues')))
  .flatMap((d) =>
    readdirSync(join('.scratch', d.name, 'issues'))
      .filter((name) => name.endsWith('.md'))
      .map((name) => `.scratch/${d.name}/issues/${name}`)
  )
  .map((file) => readTicket(readFileSync(file, 'utf8'), file))

const result = trace(readPlan(readFileSync(wanted, 'utf8')), planFile, tickets)
console.log(args.includes('--json') ? JSON.stringify(result, null, 2) : report(result))
const { criteria } = result.coverage
const strict = args.includes('--streng') || args.includes('--belegt')
if (strict && result.gaps.length) process.exitCode = 1
if (args.includes('--belegt') && (!criteria.total || criteria.proven < criteria.total)) process.exitCode = 1
