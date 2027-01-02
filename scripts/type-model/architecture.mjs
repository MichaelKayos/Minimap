/** Liest den versionierten Soll-Ist-Bericht einschließlich der dokumentierten Nachprüfung. */
import { readFileSync, existsSync } from 'node:fs'

export function architecture() {
  const path = 'docs/review/architektur-soll-ist-2026-12-23.md'
  if (!existsSync(path)) return null
  const md = readFileSync(path, 'utf8')
  const rows = (section, pattern = /^\| \d+ \|/) =>
    md
      .split('## ' + section)[1]
      ?.split('\n## ')[0]
      ?.split('\n')
      .filter((line) => pattern.test(line))
      .map((line) =>
        line
          .slice(1, -1)
          .split('|')
          .map((v) =>
            v
              .trim()
              .replaceAll('`', '')
              .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          )
      ) ?? []
  const updates = rows('Stand 24. Dezember 2026')
  const findings = rows('Hotzones').map(([id, kind, goal, actual, tickets]) => {
    const update = updates.find((row) => row[0] === id)
    return { id, kind, goal, actual, tickets, update: update?.[1], open: update?.[2] }
  })
  const churn = rows('Meistgeänderte Dateien', /^\| `src\//).map(([file, n, zone]) => ({
    file,
    commits: Number(n),
    zone
  }))
  return { path, churn, commit: '914837243', date: '23.12.2026', update: '24.12.2026', findings }
}
