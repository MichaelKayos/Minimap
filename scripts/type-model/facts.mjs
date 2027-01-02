/** Verknüpft bestehende Messergebnisse, ohne fehlende Werte durch Nullen zu ersetzen. */
import { priorities } from './priorities.mjs'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { stageSpecs, e2eChunks } from '../lib/e2e-plan.mjs'
import { parseTimings } from '../lib/e2e-timings.mjs'
import { entryBudgetProblems } from '../lib/entry-budget.mjs'

function json(path) {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    console.warn('Unlesbarer Bericht:', path)
    return null
  }
}

export function e2ePlan(specs, timings) {
  const measured = specs.filter((p) => Object.hasOwn(timings, p))
  const missing = specs.filter((p) => !Object.hasOwn(timings, p))
  const groups = e2eChunks(specs, timings, 3)?.map((c) => ({ files: c.files.length, seconds: c.seconds })) ?? []
  return { measured: measured.length, files: specs.length, missing, groups }
}

function entry() {
  const path = 'out/renderer/.vite/entry-report-index.json'
  const input = json(path),
    budget = json('scripts/quality/entry-budget.json')
  if (!input || !budget || !Number.isFinite(input.eagerBytes)) return null
  const limit = Math.floor(budget.eagerBytes * (1 + budget.tolerance))
  return {
    path,
    stamp: statSync(path).mtime.toISOString(),
    bytes: input.eagerBytes,
    limit,
    remaining: limit - input.eagerBytes,
    problems: entryBudgetProblems(input, budget)
  }
}

export function maintenance(result) {
  if (result?.kind !== 'health' || !Array.isArray(result.hotspots) || !result.change_coupling) return null
  const coupling = result.change_coupling
  const files = result.hotspots
    .filter((h) => h.path.startsWith('src/'))
    .map(({ path, score, commits, fan_in }) => ({ path, score, commits, fan_in }))
  const pairs = coupling.pairs
    .filter((p) => [p.path_a, p.path_b].every((path) => path.startsWith('src/') && !path.includes('/i18n/')))
    .sort((a, b) => b.shared_revisions - a.shared_revisions)
    .map(({ path_a, path_b, shared_revisions, degree }) => ({ path_a, path_b, shared_revisions, degree }))
  const { max_cognitive_threshold: cognitive, max_cyclomatic_threshold: cyclomatic } = result.summary
  const complex = result.findings
    .filter((f) => f.cognitive > cognitive || f.cyclomatic > cyclomatic)
    .map(({ path, line, name, cognitive, cyclomatic }) => ({ path, line, name, cognitive, cyclomatic }))
  return {
    files,
    pairs,
    complex,
    cognitive,
    cyclomatic,
    version: result.version,
    commits: coupling.commits_analyzed,
    skipped: coupling.commits_skipped,
    estimated: result.findings.filter((f) => f.coverage_source === 'estimated' && f.exceeded === 'crap').length
  }
}

export function facts(output, types, analysis) {
  const measured = json(join(output, 'Projektlage.json'))
  const health = measured?.health
  if (health) {
    const hints = new Map()
    for (const t of types) if (analysis[t.id].findings.length) hints.set(t.path, (hints.get(t.path) ?? 0) + 1)
    for (const file of health.files) file.flagged = hints.get(file.path) ?? 0
  }
  const metrics = json('artifacts/metriken/metriken.json')
  const jobData = json(join(output, 'CI-Jobs.json'))
  const jobs =
    metrics?.schemaVersion === 1 && jobData?.repo === metrics.repo && jobData?.generatedAt === metrics.generatedAt
      ? jobData
      : null
  const raw = json('eslint-suppressions.json')
  const suppressions = raw
    ? Object.entries(raw).flatMap(([path, rules]) =>
        Object.entries(rules).map(([rule, value]) => ({ path, rule, count: value.count }))
      )
    : null
  return {
    measured,
    priorities: health ? priorities(health.files, types, analysis) : null,
    jobs,
    metrics: metrics?.schemaVersion === 1 ? metrics : null,
    suppressions,
    build: entry(),
    plan: e2ePlan(stageSpecs('tests/e2e'), parseTimings(json('tests/e2e/timings.json')))
  }
}

/** Ausführungsargumente aus CI-Schrittnamen entfernen. */
export function jobStep(job) {
  return {
    job: job.name,
    step: job.step?.startsWith('Run ')
      ? (job.step.match(/^Run npm run [\w:-]+/)?.[0] ?? 'Befehl')
      : (job.step ?? 'Unbekannt')
  }
}

/** Ein roter Testlauf oder Architekturverstoß kann trotzdem einen gültigen Bericht liefern. */
export function reportFailed(result, proc) {
  if (result.error || proc.error) return true
  return proc.status !== 0 && result.kind !== 'architecture' && !result.testResults
}
