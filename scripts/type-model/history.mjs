/** Vollständige UTC-Stände archivieren und anhand von Datei und Typname vergleichen. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function snapshot(types, report, created = new Date().toISOString()) {
  return { format: 'minimap-types/1', created, types, report }
}

export function archive(directory, data) {
  mkdirSync(directory, { recursive: true })
  const base = 'Typen-' + data.created.replaceAll(':', '-')
  const json = JSON.stringify(data)
  for (let i = 0; ; i++) {
    const path = join(directory, base + (i ? '-' + i : '') + '.json')
    try {
      writeFileSync(path, json, { flag: 'wx' })
      return path
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
    }
  }
}

function summary({ created, types, report, suite, git, facts }) {
  const { analysis, rules } = report
  return {
    created,
    tests: suite?.totals,
    operations: facts?.operations,
    measurements: facts?.measurements,
    flaggedRules: Object.fromEntries(
      types.filter((t) => analysis[t.id].findings.length).map((t) => [t.path + '#' + t.name, analysis[t.id].findings])
    ),
    commit: git?.commit,
    counts: {
      types: types.length,
      links: types.reduce((sum, t) => sum + t.links.length, 0),
      flagged: analysis.filter((a) => a.findings.length).length,
      components: new Set(analysis.map((a) => a.component).filter((v) => v !== null)).size,
      ...Object.fromEntries(rules.map((r) => [r.key, analysis.filter((a) => a.findings.includes(r.key)).length]))
    }
  }
}

function index({ types, report }) {
  const keys = types.map((t) => t.path + '#' + t.name)
  const map = new Map()
  for (const t of types) {
    const links = t.links.map((l) => JSON.stringify([keys[l.to], l.label])).sort()
    const { metrics, findings } = report.analysis[t.id]
    const signature = JSON.stringify([t.kind, [...t.members].sort(), links, metrics, findings])
    map.set(keys[t.id], { id: t.id, signature })
  }
  return map
}

function compare(previous, current) {
  const changes = []
  for (const [name, entry] of current) {
    const old = previous.get(name)
    if (!old || old.signature !== entry.signature) changes.push({ id: entry.id, status: old ? 'changed' : 'added' })
  }
  for (const name of previous.keys()) if (!current.has(name)) changes.push({ name, status: 'removed' })
  return changes
}

function valid(data, current) {
  return (
    data?.format === current.format &&
    typeof data.created === 'string' &&
    new Date(data.created).toISOString() === data.created &&
    data.report.version === current.report.version &&
    JSON.stringify(data.report.rules) === JSON.stringify(current.report.rules) &&
    Array.isArray(data.types) &&
    data.types.length > 0 &&
    Array.isArray(data.report.analysis) &&
    data.types.length === data.report.analysis.length &&
    data.types.every(
      (t, id) =>
        t.id === id &&
        typeof t.name === 'string' &&
        typeof t.path === 'string' &&
        typeof t.kind === 'string' &&
        Array.isArray(t.members) &&
        t.members.every((m) => typeof m === 'string') &&
        Array.isArray(t.links) &&
        t.links.every((l) => Number.isInteger(l.to) && data.types[l.to] && typeof l.label === 'string') &&
        Array.isArray(data.report.analysis[id].findings) &&
        current.report.rules.every((r) => Number.isInteger(data.report.analysis[id].metrics[r.key]))
    )
  )
}

export function history(directory, current) {
  const base = index(current)
  const previous = []
  const skipped = []
  for (const file of readdirSync(directory).sort()) {
    if (!file.startsWith('Typen-') || !file.endsWith('.json')) continue
    try {
      const data = JSON.parse(readFileSync(join(directory, file), 'utf8'))
      if (!valid(data, current)) {
        skipped.push(file)
        continue
      }
      const old = index(data)
      if (data.created >= current.created || old.size !== data.types.length || base.size !== current.types.length) {
        skipped.push(file)
        continue
      }
      previous.push({ ...summary(data), changes: compare(old, base) })
    } catch {
      skipped.push(file)
    }
  }
  previous.sort((a, b) => b.created.localeCompare(a.created))
  return { now: summary(current), previous, skipped }
}
